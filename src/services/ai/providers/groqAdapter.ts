import { GROQ_CONFIG } from '../../../config/ai.ts';
import { CHAT_PRIMARY } from '../../../config/aiModels.ts';
import { markModelFailedInSession } from '../../aiModelResolver.ts';
import { getModelConfig } from '../modelRegistry.ts';
import {
  AIProviderError,
  type AIProvider,
  type AIRequest,
  type AIResponse,
  type AIStreamEvent,
} from '../types.ts';
import {
  computeBackoffMs,
  formatAiError,
  parseSseChunkBuffer,
  stripUrls,
} from '../errors.ts';

function buildGroqMessages(request: AIRequest) {
  return request.messages.map((m) => {
    if (Array.isArray(m.images) && m.images.length > 0) {
      const textPrompt = typeof m.content === 'string' && m.content
        ? m.content
        : 'Analyze the attached image(s), identify language, transcribe content, categorize by LifeOS module, and provide action proposals.';
      return {
        role: m.role,
        content: [
          { type: 'text', text: textPrompt },
          ...m.images.map((url) => ({
            type: 'image_url',
            image_url: { url },
          })),
        ],
      };
    }
    return {
      role: m.role,
      content: m.content,
    };
  });
}

function isModelError(status: number, errMessage: string): boolean {
  const lower = errMessage.toLowerCase();
  return (
    status === 404 ||
    status === 422 ||
    (status === 400 &&
      (lower.includes('model') ||
        lower.includes('decommissioned') ||
        lower.includes('deprecated') ||
        lower.includes('does not exist') ||
        lower.includes('not found')))
  );
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

async function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export class GroqProviderAdapter implements AIProvider {
  readonly id = 'groq' as const;

  async complete(request: AIRequest): Promise<AIResponse> {
    return this.executeInternal({ ...request, stream: false });
  }

  async stream(request: AIRequest, onEvent: (event: AIStreamEvent) => void): Promise<AIResponse> {
    return this.executeInternal({ ...request, stream: true }, onEvent);
  }

  private async executeInternal(
    request: AIRequest,
    onEvent?: (event: AIStreamEvent) => void
  ): Promise<AIResponse> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const payload = formatAiError('Offline');
      throw new AIProviderError(payload);
    }

    const proxyUrl = request.proxyUrl?.trim();
    const apiKey = request.apiKey?.trim();
    if (!proxyUrl && !apiKey) {
      throw new AIProviderError({
        code: 'auth_invalid',
        friendlyMessage: 'Groq API Key is missing. Please enter your API key in Settings > AI.',
        statusCode: 401,
        retryable: false,
      });
    }

    const targetUrl = proxyUrl
      ? `${proxyUrl.replace(/\/$/, '')}/v1/chat/completions`
      : GROQ_CONFIG.CHAT_COMPLETIONS_ENDPOINT;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (proxyUrl) {
      if (request.firebaseIdToken) {
        headers['Authorization'] = `Bearer ${request.firebaseIdToken}`;
      }
      if (apiKey) {
        headers['X-Provider-Key'] = apiKey;
      }
    } else if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const candidates =
      request.candidateModels && request.candidateModels.length > 0
        ? request.candidateModels
        : [request.model || CHAT_PRIMARY];

    const formattedMessages = buildGroqMessages(request);
    const totalTimeoutMs = request.timeoutMs ?? 22000;
    const defaultTtftMs = (request.maxTokens ?? 1536) <= 960 ? 6500 : 10500;
    const ttftTimeoutMs = request.ttftTimeoutMs ?? defaultTtftMs;
    const maxLastModelRetries = Math.min(request.maxRetries ?? 1, 1);
    let lastError: AIProviderError | null = null;

    for (let modelIdx = 0; modelIdx < candidates.length; modelIdx++) {
      const modelId = candidates[modelIdx];
      const hasBackupModel = modelIdx < candidates.length - 1;
      const config = getModelConfig(modelId);
      const shouldStream = Boolean(request.stream && (config ? config.supportsStreaming : true));
      const attemptsAllowed = hasBackupModel ? 0 : maxLastModelRetries;

      for (let attempt = 0; attempt <= attemptsAllowed; attempt++) {
        const startedAt = Date.now();
        const attemptController = new AbortController();
        const abortState: { reason: 'none' | 'timeout' | 'ttft' | 'external' } = { reason: 'none' };
        let receivedAnyChunk = false;
        let notifiedReasoning = false;

        const totalTimer = setTimeout(() => {
          abortState.reason = 'timeout';
          attemptController.abort();
        }, totalTimeoutMs);

        const ttftTimer = setTimeout(() => {
          if (!receivedAnyChunk) {
            abortState.reason = 'ttft';
            attemptController.abort();
          }
        }, ttftTimeoutMs);

        const clearTimers = () => {
          clearTimeout(totalTimer);
          clearTimeout(ttftTimer);
        };

        const onExternalAbort = () => {
          abortState.reason = 'external';
          attemptController.abort();
        };
        if (request.signal) {
          if (request.signal.aborted) {
            clearTimers();
            throw new AIProviderError(formatAiError(Object.assign(new Error('Aborted'), { name: 'AbortError' })));
          }
          request.signal.addEventListener('abort', onExternalAbort, { once: true });
        }

        try {
          const payload: Record<string, any> = {
            model: modelId,
            messages: formattedMessages,
            temperature: request.temperature ?? 0.3,
            max_completion_tokens: Math.min(
              request.maxTokens ?? 1280,
              config?.maxOutputTokens ?? 4096
            ),
            stream: shouldStream,
          };

          if (config?.supportsReasoningEffort || modelId.includes('gpt-oss')) {
            payload.reasoning_effort = 'low';
          }
          if (request.responseFormat === 'json' && (config?.supportsJsonMode ?? true) && !shouldStream) {
            payload.response_format = { type: 'json_object' };
          }

          if (shouldStream) {
            onEvent?.({ type: 'start', model: modelId, provider: this.id });
          }

          const res = await fetch(targetUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
            signal: attemptController.signal,
          });

          if (!res.ok) {
            const errText = await res.text();
            let cleanErr = errText;
            try {
              cleanErr = JSON.parse(errText)?.error?.message || errText;
            } catch {}

            const errPayload = formatAiError(cleanErr, res.status, res.headers);
            const providerErr = new AIProviderError(errPayload);
            lastError = providerErr;

            if (isModelError(res.status, cleanErr)) {
              markModelFailedInSession(modelId);
              if (hasBackupModel) {
                onEvent?.({ type: 'status', phase: 'failover', model: candidates[modelIdx + 1] });
              }
              break;
            }

            if (!isRetryableStatus(res.status)) {
              throw providerErr;
            }

            // Immediate failover to backup candidate on 429 / 5xx instead of sleeping on saturated model
            if (hasBackupModel) {
              onEvent?.({ type: 'status', phase: 'failover', model: candidates[modelIdx + 1] });
              break;
            }

            if (attempt < attemptsAllowed) {
              const delayMs = errPayload.retryAfterSeconds
                ? Math.min(errPayload.retryAfterSeconds * 1000, 1500)
                : computeBackoffMs(attempt);
              await sleepWithAbort(delayMs, request.signal);
              continue;
            }
            throw providerErr;
          }

          if (!shouldStream) {
            receivedAnyChunk = true;
            clearTimeout(ttftTimer);
            const data = await res.json();
            let text = data?.choices?.[0]?.message?.content || data?.choices?.[0]?.message?.reasoning || '';
            text = stripUrls(text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim());
            if (!text) {
              const emptyErr = new AIProviderError({
                code: 'empty_response',
                friendlyMessage: 'The AI returned an empty answer. Try again.',
                statusCode: 200,
              });
              lastError = emptyErr;
              if (hasBackupModel) {
                onEvent?.({ type: 'status', phase: 'failover', model: candidates[modelIdx + 1] });
                break;
              }
              throw emptyErr;
            }
            const usage = data?.usage
              ? {
                  promptTokens: data.usage.prompt_tokens,
                  completionTokens: data.usage.completion_tokens,
                  totalTokens: data.usage.total_tokens,
                }
              : undefined;
            const aiResp: AIResponse = {
              text,
              model: modelId,
              provider: this.id,
              usage,
              latencyMs: Date.now() - startedAt,
            };
            if (usage) onEvent?.({ type: 'usage', usage });
            onEvent?.({ type: 'complete', response: aiResp });
            return aiResp;
          }

          if (!res.body) {
            throw new AIProviderError({
              code: 'malformed_stream',
              friendlyMessage: 'Response body is unavailable for streaming.',
              statusCode: 502,
            });
          }

          const reader = res.body.getReader();
          const decoder = new TextDecoder('utf-8');
          let accumulatedVisible = '';
          let buffer = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!receivedAnyChunk) {
              receivedAnyChunk = true;
              clearTimeout(ttftTimer);
            }
            buffer += decoder.decode(value, { stream: true });
            const parsedBatch = parseSseChunkBuffer(buffer);
            buffer = parsedBatch.remainder;

            if (parsedBatch.hasReasoning && !accumulatedVisible && !notifiedReasoning) {
              notifiedReasoning = true;
              onEvent?.({ type: 'status', phase: 'reasoning', model: modelId });
            }

            if (parsedBatch.deltas.length > 0) {
              const delta = stripUrls(parsedBatch.deltas.join(''));
              accumulatedVisible += delta;
              onEvent?.({
                type: 'token',
                delta,
                accumulated: accumulatedVisible,
                model: modelId,
              });
            }

            if (parsedBatch.done) break;
          }

          buffer += decoder.decode();
          if (buffer.trim()) {
            const tailBatch = parseSseChunkBuffer(buffer + '\n');
            if (tailBatch.deltas.length > 0) {
              accumulatedVisible += stripUrls(tailBatch.deltas.join(''));
            }
          }

          const cleanFinal = stripUrls(accumulatedVisible.replace(/<think>[\s\S]*?<\/think>/gi, '').trim());
          if (!cleanFinal) {
            const emptyErr = new AIProviderError({
              code: 'empty_response',
              friendlyMessage: 'The AI returned an empty answer. Try again.',
              statusCode: 200,
              retryable: true,
            });
            lastError = emptyErr;
            if (hasBackupModel) {
              onEvent?.({ type: 'status', phase: 'failover', model: candidates[modelIdx + 1] });
              break;
            }
            throw emptyErr;
          }

          const aiResp: AIResponse = {
            text: cleanFinal,
            model: modelId,
            provider: this.id,
            latencyMs: Date.now() - startedAt,
          };
          onEvent?.({ type: 'complete', response: aiResp });
          return aiResp;
        } catch (err: any) {
          if (err?.name === 'AbortError') {
            if (abortState.reason === 'timeout' || abortState.reason === 'ttft') {
              const timeoutErr = new AIProviderError(formatAiError('Request timeout', 408));
              lastError = timeoutErr;
              if (hasBackupModel) {
                onEvent?.({ type: 'status', phase: 'failover', model: candidates[modelIdx + 1] });
                break;
              }
              if (attempt < attemptsAllowed) {
                await sleepWithAbort(computeBackoffMs(attempt), request.signal);
                continue;
              }
              throw timeoutErr;
            }
            throw new AIProviderError(formatAiError(err));
          }
          if (err instanceof AIProviderError) {
            lastError = err;
            if (hasBackupModel && err.retryable) {
              onEvent?.({ type: 'status', phase: 'failover', model: candidates[modelIdx + 1] });
              break;
            }
            if (!err.retryable || attempt >= attemptsAllowed) {
              throw err;
            }
            await sleepWithAbort(computeBackoffMs(attempt), request.signal);
            continue;
          }
          const wrapped = new AIProviderError(formatAiError(err));
          lastError = wrapped;
          if (hasBackupModel && wrapped.retryable) {
            onEvent?.({ type: 'status', phase: 'failover', model: candidates[modelIdx + 1] });
            break;
          }
          if (!wrapped.retryable || attempt >= attemptsAllowed) {
            throw wrapped;
          }
          await sleepWithAbort(computeBackoffMs(attempt), request.signal);
        } finally {
          clearTimers();
          if (request.signal) {
            request.signal.removeEventListener('abort', onExternalAbort);
          }
        }
      }
    }

    throw lastError || new AIProviderError(formatAiError('All candidate models failed.'));
  }
}

export const groqAdapter = new GroqProviderAdapter();

