import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  ALL_BACKEND_VIDEOS,
  CDN_MP4_BASE,
  getBackendVideoSpec,
} from './gymVideoRegistry.ts';

const DEFAULT_CACHE_HEADER = 'public, max-age=86400, s-maxage=2592000';

function setCommonHeaders(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  setCommonHeaders(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function resolveLocalVideoPath(fileName: string): string | null {
  const safeName = path.basename(fileName);
  const candidates = [
    path.resolve(process.cwd(), 'backend-media', 'gym', safeName),
  ];
  try {
    const moduleDir = path.dirname(fileURLToPath(import.meta.url));
    candidates.push(path.resolve(moduleDir, '..', '..', 'backend-media', 'gym', safeName));
  } catch {
    // Ignore when bundled without file:// import.meta.url
  }
  for (const p of candidates) {
    if (fs.existsSync(p) && fs.statSync(p).isFile()) {
      return p;
    }
  }
  return null;
}

export async function handleGymVideoRequest(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  if (req.method === 'OPTIONS') {
    setCommonHeaders(res);
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const host = req.headers.host || 'localhost';
  const reqUrl = new URL(req.url || '/api/gym-video', `http://${host}`);
  const id = reqUrl.searchParams.get('id') || '';
  const spec = getBackendVideoSpec(id);

  if (!spec) {
    sendJson(res, 404, { error: 'Unknown gym activity video id', id });
    return;
  }

  if (spec.source === 'local') {
    const filePath = resolveLocalVideoPath(spec.fileName);
    if (!filePath) {
      sendJson(res, 404, { error: 'Backend MP4 clip not found on disk', id: spec.id });
      return;
    }

    const stat = fs.statSync(filePath);
    const total = stat.size;
    const rangeHeader = req.headers.range;

    setCommonHeaders(res);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', DEFAULT_CACHE_HEADER);

    if (rangeHeader && rangeHeader.startsWith('bytes=')) {
      const [startStr, endStr] = rangeHeader.replace('bytes=', '').split('-');
      const start = startStr ? parseInt(startStr, 10) : 0;
      const end = endStr ? Math.min(total - 1, parseInt(endStr, 10)) : total - 1;

      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
        res.statusCode = 416;
        res.setHeader('Content-Range', `bytes */${total}`);
        res.end();
        return;
      }

      const chunkSize = end - start + 1;
      res.statusCode = 206;
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', String(chunkSize));

      if (req.method === 'HEAD') {
        res.end();
        return;
      }

      const stream = fs.createReadStream(filePath, { start, end });
      stream.on('error', () => {
        if (!res.headersSent) res.statusCode = 500;
        res.end();
      });
      stream.pipe(res);
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Length', String(total));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) res.statusCode = 500;
      res.end();
    });
    stream.pipe(res);
    return;
  }

  // Stream verified immutable HD MP4 cleanly through backend proxy with Range passthrough
  const upstreamUrl = `${CDN_MP4_BASE}/${encodeURIComponent(spec.fileName)}`;
  const forwardHeaders: Record<string, string> = {};
  if (typeof req.headers.range === 'string' && req.headers.range.startsWith('bytes=')) {
    forwardHeaders.Range = req.headers.range;
  }

  try {
    const upstream = await fetch(upstreamUrl, {
      method: req.method,
      headers: forwardHeaders,
    });

    if (!upstream.ok && upstream.status !== 206) {
      sendJson(res, 502, {
        error: 'Upstream backend MP4 stream unavailable',
        status: upstream.status,
      });
      return;
    }

    setCommonHeaders(res);
    res.statusCode = upstream.status;
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
    res.setHeader('Cache-Control', DEFAULT_CACHE_HEADER);

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);

    if (req.method === 'HEAD' || !upstream.body) {
      res.end();
      return;
    }

    const arrayBuf = await upstream.arrayBuffer();
    res.end(Buffer.from(arrayBuf));
  } catch (err) {
    sendJson(res, 502, {
      error: 'Failed to stream backend gym video',
      detail: err instanceof Error ? err.message : String(err),
    });
  }
}

export function handleGymVideosManifestRequest(
  req: IncomingMessage,
  res: ServerResponse
): void {
  if (req.method === 'OPTIONS') {
    setCommonHeaders(res);
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const videos = Object.values(ALL_BACKEND_VIDEOS).map((v) => ({
    id: v.id,
    mimeType: v.mimeType,
    width: v.width,
    height: v.height,
    durationSec: v.durationSec,
    endpoint: `/api/gym-video?id=${encodeURIComponent(v.id)}`,
  }));

  setCommonHeaders(res);
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(
    JSON.stringify({
      count: videos.length,
      format: 'video/mp4',
      resolution: '720x900',
      aspectRatio: '4:5',
      videos,
    })
  );
}

