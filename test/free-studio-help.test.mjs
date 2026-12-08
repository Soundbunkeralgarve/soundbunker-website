import test from 'node:test';
import assert from 'node:assert/strict';
import { studioHelpReply, studioHelpTopics } from '../studio-help.js';
import webHelp from '../api/ask-studio.js';
import whatsapp from '../api/whatsapp-webhook.js';

const response = () => ({ statusCode: 0, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(body) { this.body = body; } });

test('FAQ topics link to published services in all four website languages', () => {
  for (const language of ['en', 'pt', 'fr', 'de']) {
    const topics = studioHelpTopics(language);
    assert.equal(topics.length, 7);
    for (const { id, label } of topics) {
      assert.ok(label);
      const answer = studioHelpReply(label, language, id);
      assert.ok(answer.reply && !answer.reply.includes('undefined'));
      if (id === 'contact') assert.equal(answer.whatsappUrl, 'https://wa.me/351964895908');
      else assert.match(answer.reply, /https:\/\/www\.soundbunker\.pt\//);
    }
  }
  assert.match(studioHelpReply('Quanto custa a mistura?', 'pt').reply, /preços atuais/);
  assert.match(studioHelpReply('online lessons', 'en').reply, /Zoom/);
  assert.match(studioHelpReply('recording address', 'en').reply, /relocating/);
  assert.match(studioHelpReply('voucher', 'en').reply, /\/redeem/);
});

test('unknown questions and booking changes lead to a person without claiming delivery', () => {
  for (const message of ['cancel my booking', 'refund please', 'speak to Steve', 'what is the weather?', '<img src=x onerror=alert(1)>']) {
    const answer = studioHelpReply(message, 'en');
    assert.match(answer.reply, /bookings@soundbunker\.pt/);
    assert.equal(answer.whatsappUrl, 'https://wa.me/351964895908');
    assert.doesNotMatch(answer.reply, /passed|sent|confirmed|<img/);
  }
  assert.deepEqual(studioHelpTopics('es'), studioHelpTopics('en'));
});

test('cached web clients get free answers even with paid credentials configured; WhatsApp stays silent', async () => {
  const originalFetch = globalThis.fetch;
  const keys = ['ANTHROPIC_API_KEY', 'D360_API_KEY', 'WHATSAPP_TOKEN'];
  const previous = keys.map(key => process.env[key]);
  keys.forEach(key => { process.env[key] = 'test-configured-but-unused'; });
  let calls = 0;
  globalThis.fetch = () => { calls++; throw new Error('Paid or network call attempted'); };
  try {
    const r = response();
    await webHelp({ method: 'POST', headers: { origin: 'https://www.soundbunker.pt' }, body: { chatId: 'old-cached-client-id', message: 'mixing prices' } }, r);
    assert.equal(r.statusCode, 200);
    assert.match(JSON.parse(r.body).reply, /mixing-mastering\.html#book/);
    const delivery = response();
    whatsapp({ method: 'POST', get body() { throw new Error('Must not process customer messages'); } }, delivery);
    assert.equal(delivery.statusCode, 200);
    assert.equal(delivery.body, 'Automation disabled');
    const resume = response();
    whatsapp({ method: 'GET', url: '/api/whatsapp-webhook?resume=old-link&sig=old-signature' }, resume);
    assert.equal(resume.statusCode, 410);
    const verification = response();
    whatsapp({ method: 'GET', url: '/api/whatsapp-webhook?hub.mode=subscribe&hub.challenge=42' }, verification);
    assert.equal(verification.statusCode, 410);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    keys.forEach((key, index) => { if (previous[index] === undefined) delete process.env[key]; else process.env[key] = previous[index]; });
  }
});

test('legacy endpoint rejects malformed requests, other origins and unsupported methods', async () => {
  for (const [request, status] of [
    [{ method: 'GET', headers: {} }, 405],
    [{ method: 'POST', headers: { origin: 'https://other.example' }, body: { message: 'mixing' } }, 403],
    [{ method: 'POST', headers: {}, body: '{invalid' }, 400],
    [{ method: 'POST', headers: {}, body: 'null' }, 400],
    [{ method: 'POST', headers: {}, body: { message: '' } }, 400],
  ]) {
    const r = response();
    await webHelp(request, r);
    assert.equal(r.statusCode, status);
    assert.equal(r.headers['cache-control'], 'no-store');
  }
});
