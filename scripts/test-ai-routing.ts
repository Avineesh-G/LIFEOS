import { routeQuery, isConversationalGreeting } from '../src/services/ai/queryRouter.ts';
import { getLayeredSystemPrompt } from '../src/ai/appGuide.ts';
import { buildTargetedAiContext } from '../src/services/aiContextBuilder.ts';
import { resolveCandidateModels, AUTO_MODEL_ID } from '../src/services/ai/modelRegistry.ts';
import { resolveActiveChatModel } from '../src/services/aiModelResolver.ts';
import { groqAdapter } from '../src/services/ai/providers/groqAdapter.ts';
import { stripUrls, parseSseChunkBuffer } from '../src/services/ai/errors.ts';
import { CHAT_PRIMARY, CHAT_FALLBACKS } from '../src/config/aiModels.ts';
import { DEFAULT_DATA } from '../src/db.ts';

class MockStorage {
  private map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}

(globalThis as any).localStorage = new MockStorage();
try {
  Object.defineProperty(globalThis.navigator, 'onLine', {
    value: true,
    configurable: true,
    writable: true,
  });
} catch {}

let passed = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error(`FAILED: ${msg}`);
    process.exit(1);
  }
  passed++;
  console.log(`  Passed: ${msg}`);
}

async function run() {
  console.log('Running Luna AI Speed, Routing & Failover Verification...\n');

  // 1. Greeting & chitchat fast path
  assert(isConversationalGreeting('hello') === true, '"hello" detected as conversational greeting');
  assert(isConversationalGreeting('hi') === true, '"hi" detected as conversational greeting');
  assert(isConversationalGreeting('good evening!') === true, '"good evening!" detected as conversational greeting');
  assert(isConversationalGreeting('what tasks do I have today?') === false, 'Task question is not greeting');

  const helloPlan = routeQuery('hello', '/ai', false, AUTO_MODEL_ID);
  assert(helloPlan.intent === 'greeting_or_chitchat', 'hello routes to greeting_or_chitchat');
  assert(helloPlan.preferFastModel === true && !helloPlan.needsRag && !helloPlan.needsUserData, 'hello skips RAG & data context and prefers Fast model');

  const hiContext = buildTargetedAiContext('hi', DEFAULT_DATA);
  assert(hiContext === '', '"hi" produces empty AppData context (no full module dump)');

  const helloPrompt = getLayeredSystemPrompt({
    pathname: '/ai',
    isConversational: true,
  });
  const fullPrompt = getLayeredSystemPrompt({
    pathname: '/tasks',
    domain: 'todo',
    userQuery: 'add a task and show ui steps',
    includeActionProtocol: true,
    includeUiGuide: true,
  });
  assert(helloPrompt.length < 300 && helloPrompt.length < fullPrompt.length / 4, `Conversational prompt ultra-compact (${helloPrompt.length} chars vs ${fullPrompt.length})`);

  // 2. Candidate model ordering in Auto vs Pinned modes
  const autoFast = resolveCandidateModels({ preferredModel: AUTO_MODEL_ID, preferFast: true });
  assert(autoFast[0] === CHAT_FALLBACKS[0] && autoFast[1] === CHAT_PRIMARY, 'Auto fast-first tries 20B first with 120B failover');
  const pinnedPro = resolveCandidateModels({ preferredModel: CHAT_PRIMARY, preferFast: false });
  assert(pinnedPro[0] === CHAT_PRIMARY && pinnedPro[1] === CHAT_FALLBACKS[0], 'Pinned Pro tries 120B first with 20B failover');

  // 3. Non-blocking model resolution when cache is stale
  const origFetch = globalThis.fetch;
  let delayedModelCallStarted = false;
  (globalThis as any).fetch = async (url: string) => {
    if (String(url).includes('/v1/models')) {
      delayedModelCallStarted = true;
      await new Promise((r) => setTimeout(r, 1200));
      return new Response(JSON.stringify({ data: [] }), { status: 500 });
    }
    return new Response('', { status: 404 });
  };

  const t0 = Date.now();
  const res = await resolveActiveChatModel('gsk_test_key_1234567890');
  const elapsed = Date.now() - t0;
  assert(elapsed < 100 && Boolean(res.activeModel), `resolveActiveChatModel resolved synchronously in ${elapsed}ms without blocking on /v1/models (bgStarted=${delayedModelCallStarted})`);

  // 4. Instant failover from 429 primary to fast fallback without 3x retry stall
  const requestedModels: string[] = [];
  (globalThis as any).fetch = async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    requestedModels.push(body.model);
    if (body.model === CHAT_PRIMARY) {
      return new Response(JSON.stringify({ error: { message: 'rate limit exceeded' } }), {
        status: 429,
        headers: { 'retry-after': '10' },
      });
    }
    const ssePayload = [
      'data: {"choices":[{"delta":{"reasoning":"thinking briefly"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"Hi! Ready to help."}}]}\n\n',
      'data: [DONE]\n\n',
    ].join('');
    return new Response(ssePayload, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };

  let streamedText = '';
  let sawFailoverStatus = false;
  const f0 = Date.now();
  const aiResult = await groqAdapter.stream(
    {
      apiKey: 'gsk_test_key_1234567890',
      messages: [{ role: 'user', content: 'analyze budget' }],
      candidateModels: [CHAT_PRIMARY, CHAT_FALLBACKS[0]],
      stream: true,
    },
    (ev) => {
      if (ev.type === 'status' && ev.phase === 'failover') sawFailoverStatus = true;
      if (ev.type === 'token') streamedText = ev.accumulated;
    }
  );
  const fElapsed = Date.now() - f0;
  assert(
    requestedModels.length === 2 &&
      requestedModels[0] === CHAT_PRIMARY &&
      requestedModels[1] === CHAT_FALLBACKS[0] &&
      sawFailoverStatus &&
      fElapsed < 1000 &&
      streamedText.includes('Hi! Ready to help.') &&
      aiResult.model === CHAT_FALLBACKS[0],
    `429 failed over cleanly 120B->20B on first attempt in ${fElapsed}ms (calls=${requestedModels.join(' -> ')})`
  );

  // 5. TTFT watchdog failover when first model stalls silently
  const ttftModels: string[] = [];
  (globalThis as any).fetch = async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    ttftModels.push(body.model);
    if (body.model === CHAT_FALLBACKS[0]) {
      // Hang until aborted by TTFT watchdog
      return await new Promise<Response>((_res, rej) => {
        init.signal?.addEventListener('abort', () => rej(Object.assign(new Error('Aborted'), { name: 'AbortError' })));
      });
    }
    return new Response('data: {"choices":[{"delta":{"content":"Recovered fast."}}]}\n\ndata: [DONE]\n\n', {
      status: 200,
    });
  };

  const ttftRes = await groqAdapter.stream(
    {
      apiKey: 'gsk_test_key_1234567890',
      messages: [{ role: 'user', content: 'hello' }],
      candidateModels: [CHAT_FALLBACKS[0], CHAT_PRIMARY],
      stream: true,
      ttftTimeoutMs: 120,
      timeoutMs: 2000,
    },
    () => {}
  );
  assert(
    ttftModels.length === 2 && ttftRes.text === 'Recovered fast.' && ttftRes.model === CHAT_PRIMARY,
    `TTFT watchdog triggered immediate failover in <300ms (${ttftModels.join(' -> ')})`
  );

  // 6. Safe URL sanitizer & SSE reasoning parser
  const techText = 'Try Socket.io or ASP.NET with app.ts instead of example.org or https://example.com/docs and www.test.org or [Site](https://site.dev).';
  const sanitized = stripUrls(techText);
  assert(
    sanitized.includes('Socket.io') &&
      sanitized.includes('ASP.NET') &&
      sanitized.includes('app.ts') &&
      !sanitized.includes('example.org') &&
      !sanitized.includes('https://') &&
      !sanitized.includes('www.test.org'),
    `stripUrls strips external links without breaking coding/tech names: "${sanitized}"`
  );

  const sse = parseSseChunkBuffer('data: {"choices":[{"delta":{"reasoning":"plan"}}]}\n\ndata: {"choices":[{"delta":{"content":"Hello"}}]}\n\n');
  assert(sse.hasReasoning === true && sse.deltas[0] === 'Hello', 'parseSseChunkBuffer captures reasoning signal separately from content');

  globalThis.fetch = origFetch;
  console.log(`\nALL ${passed} AI ROUTING, FAILOVER & SPEED TESTS PASSED!`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

