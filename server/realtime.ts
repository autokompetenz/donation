import type { Response } from 'express';

const clientStreams = new Map<string, Set<Response>>();
const advisorStreams = new Map<string, Set<Response>>();

const HEARTBEAT_MS = 25000;

function writeSseEvent(res: Response, event: string, data: unknown): void {
  if (res.writableEnded || res.destroyed) return;
  try {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Socket closed between check and write; cleanup runs on close event.
  }
}

export function initSseHeaders(res: Response): void {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
}

export function subscribeClientStream(trackingCode: string, res: Response): () => void {
  const key = trackingCode.toUpperCase();
  initSseHeaders(res);

  let set = clientStreams.get(key);
  if (!set) {
    set = new Set();
    clientStreams.set(key, set);
  }
  set.add(res);

  writeSseEvent(res, 'connected', { ok: true, ts: Date.now() });

  const timer = setInterval(() => {
    if (res.writableEnded || res.destroyed) {
      clearInterval(timer);
      return;
    }
    res.write(': heartbeat\n\n');
  }, HEARTBEAT_MS);

  const cleanup = () => {
    clearInterval(timer);
    const current = clientStreams.get(key);
    if (current) {
      current.delete(res);
      if (current.size === 0) clientStreams.delete(key);
    }
  };

  res.on('close', cleanup);
  res.on('error', cleanup);
  return cleanup;
}

export function subscribeAdvisorStream(advisorId: string, res: Response): () => void {
  initSseHeaders(res);

  let set = advisorStreams.get(advisorId);
  if (!set) {
    set = new Set();
    advisorStreams.set(advisorId, set);
  }
  set.add(res);

  writeSseEvent(res, 'connected', { ok: true, ts: Date.now() });

  const timer = setInterval(() => {
    if (res.writableEnded || res.destroyed) {
      clearInterval(timer);
      return;
    }
    res.write(': heartbeat\n\n');
  }, HEARTBEAT_MS);

  const cleanup = () => {
    clearInterval(timer);
    const current = advisorStreams.get(advisorId);
    if (current) {
      current.delete(res);
      if (current.size === 0) advisorStreams.delete(advisorId);
    }
  };

  res.on('close', cleanup);
  res.on('error', cleanup);
  return cleanup;
}

export function broadcastDossierChange(
  trackingCode: string,
  advisorId: string,
  reason: string,
): void {
  const payload = { trackingCode: trackingCode.toUpperCase(), reason, ts: Date.now() };
  const clients = clientStreams.get(payload.trackingCode);
  if (clients) {
    for (const res of clients) {
      writeSseEvent(res, 'dossier-updated', payload);
    }
  }
  const advisors = advisorStreams.get(advisorId);
  if (advisors) {
    for (const res of advisors) {
      writeSseEvent(res, 'dossier-updated', payload);
    }
  }
}
