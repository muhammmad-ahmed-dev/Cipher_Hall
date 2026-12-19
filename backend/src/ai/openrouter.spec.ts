import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { askOpenRouter, OPENROUTER_DEFAULT_MODELS, openRouterModels } from './openrouter.js';

let server: Server | undefined;
afterEach(() => server?.close());

/** A local stand-in for OpenRouter that records the request and gives a fixed reply. */
async function fake(status: number, reply: unknown) {
  const seen: { auth?: string; url?: string; body?: any } = {};
  server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      Object.assign(seen, { auth: req.headers.authorization, url: req.url, body: JSON.parse(raw) });
      res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(reply));
    });
  });
  await new Promise<void>((r) => server!.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const ask = () => askOpenRouter({ apiKey: 'test-key', models: ['a:free', 'b:free'], messages: [{ role: 'user', content: 'What is XSS?' }], baseUrl });
  return { seen, ask };
}

describe('OpenRouter', () => {
  it('sends the key and models, and returns the answer with the model that wrote it', async () => {
    const { seen, ask } = await fake(200, { model: 'b:free', choices: [{ message: { content: ' Script injection. ' } }] });
    expect(await ask()).toEqual({ text: 'Script injection.', model: 'b:free' });
    expect(seen.auth).toBe('Bearer test-key');
    expect(seen.url).toBe('/chat/completions');
    expect(seen.body.models).toEqual(['a:free', 'b:free']);
  });

  it('throws when the free limit is used up, also when the error comes in a 200 response', async () => {
    const limited = await fake(429, { error: { code: 429, message: 'Rate limit exceeded' } });
    await expect(limited.ask()).rejects.toThrow('OpenRouter 429: Rate limit exceeded');
    server?.close();
    const inside = await fake(200, { error: { code: 502, message: 'Provider down' } });
    await expect(inside.ask()).rejects.toThrow('502');
  });

  it('treats an empty answer as no answer', async () => {
    const { ask } = await fake(200, { choices: [{ message: { content: null } }] });
    expect(await ask()).toBeNull();
  });

  it('reads the model list from the setting', () => {
    expect(openRouterModels('')).toEqual(OPENROUTER_DEFAULT_MODELS);
    expect(openRouterModels('x:free, y:free')).toEqual(['x:free', 'y:free']);
  });
});
