import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
async function load(file, mocks, env = {}) {
  const context = vm.createContext({ console: { error() {}, warn() {} }, URL, URLSearchParams, AbortSignal, Buffer, Date, Intl, JSON, Math, Promise, process: { env }, setTimeout, fetch: (...args) => globalThis.fetch(...args) });
  const module = new vm.SourceTextModule(source(file), { context });
  await module.link(async spec => {
    if (spec.startsWith('node:')) {
      const real = await import(spec);
      return new vm.SyntheticModule(Object.keys(real), function () { for (const name of Object.keys(real)) this.setExport(name, real[name]); }, { context });
    }
    const key = Object.keys(mocks).find(name => spec.includes(name));
    if (!key) throw new Error(`Unexpected import ${spec}`);
    const values = mocks[key];
    const synthetic = new vm.SyntheticModule(Object.keys(values), function () { for (const [name, value] of Object.entries(values)) this.setExport(name, value); }, { context });
    return synthetic;
  });
  await module.evaluate();
  return module.namespace;
}

// A fake Anthropic client that replays scripted responses and records each request.
function fakeAnthropic(responses) {
  const requests = [];
  class Anthropic { constructor() { this.beta = { messages: { create: async params => { requests.push(structuredClone(params)); return responses.shift(); } } }; } }
  Anthropic.RateLimitError = class extends Error {};
  return { Anthropic, requests };
}
const agentMocks = Anthropic => ({
  '@anthropic-ai/sdk': { default: Anthropic },
  '@supabase/supabase-js': { createClient: () => null },
  './catalog.js': { TIME_ZONE: 'Europe/Lisbon' },
  './site-services.js': { serviceList: () => [{ id: 'mix-12' }], effectiveBookableSession: async id => id === 'mix-12' ? { name: 'Mixing', price: 125 } : null },
  './plugin-licences.js': { listProducts: async () => [{ id: 'nuclear', name: 'NUCLEAR', price_eur: 25 }] },
  './studio-knowledge.js': { studioKnowledge: 'STUDIO COPY' },
});

test('answers from live prices, sending tool results back in one turn with caching and fallbacks', async () => {
  const { Anthropic, requests } = fakeAnthropic([
    { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'list_services', input: {} }] },
    { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Online mixing starts at €125.' }] },
  ]);
  const { askStudio } = await load('api/lib/studio-agent.js', agentMocks(Anthropic));
  const result = await askStudio([{ role: 'user', content: 'Quanto custa a mistura?' }], { channel: 'web' });
  assert.equal(result.reply, 'Online mixing starts at €125.');
  assert.equal(result.handoff, null);
  const first = requests[0];
  assert.equal(first.model, 'claude-opus-5-5');
  assert.equal(first.fallbacks, 'default');
  assert.deepEqual(first.betas, ['server-side-fallback-2026-07-01']);
  assert.deepEqual(first.system[0].cache_control, { type: 'ephemeral', ttl: '1h' });
  assert.match(first.system[0].text, /STUDIO COPY/);
  assert.match(first.system[0].text, /currently takes orders for online mixing/);
  assert.ok(!first.tools.some(tool => tool.name === 'check_availability'));
  assert.doesNotMatch(first.system[0].text, /Today is/);
  const results = requests[1].messages.at(-1);
  assert.equal(results.role, 'user');
  assert.equal(results.content.length, 1);
  assert.deepEqual(JSON.parse(results.content[0].content), [{ id: 'mix-12', name: 'Mixing', price_eur: 125 }]);
});

test('request_human returns the handover and refusals fall back to a safe reply', async () => {
  const handoff = { summary: 'Wants a quote for a 10-piece band.', client_name: 'Ana', contact: 'ana@example.org', language: 'Portuguese', urgent: false };
  let fake = fakeAnthropic([
    { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'h', name: 'request_human', input: handoff }] },
    { stop_reason: 'end_turn', content: [{ type: 'text', text: 'A equipa vai responder em breve.' }] },
  ]);
  let agent = await load('api/lib/studio-agent.js', agentMocks(fake.Anthropic));
  assert.deepEqual(JSON.parse(JSON.stringify(await agent.askStudio([{ role: 'user', content: 'Orçamento?' }], { channel: 'whatsapp' }))), { reply: 'A equipa vai responder em breve.', handoff });
  fake = fakeAnthropic([{ stop_reason: 'refusal', content: [] }]);
  agent = await load('api/lib/studio-agent.js', agentMocks(fake.Anthropic));
  const refused = await agent.askStudio([{ role: 'user', content: '…' }], { channel: 'web' });
  assert.match(refused.reply, /bookings@soundbunker\.pt/);
  assert.ok(refused.handoff);
});

test('handover emails lead with English and keep the original chat on both channels', async () => {
  const message = 'Olá, podem enviar um orçamento até sexta-feira?';
  const handoff = { summary: 'Pede um orçamento até sexta-feira.', client_name: 'Ana', contact: 'ana@example.org', language: 'Portuguese' };
  const translation = { summary: 'Asks for a quote by Friday.', message: 'Hello, can you send a quote by Friday?' };
  const replies = [
    { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(translation) }] },
    { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(translation) }] },
    { stop_reason: 'refusal', content: [] },
  ];
  const { Anthropic, requests } = fakeAnthropic(replies);
  const emails = [], updates = [];
  const { notifyHandoff } = await load('api/lib/studio-chat-store.js', {
    '@anthropic-ai/sdk': { default: Anthropic },
    '@supabase/supabase-js': { createClient: () => null },
    './notify.js': { sendStudioEmail: async (to, subject, body) => emails.push(body) },
    './studio-agent.js': { STUDIO_MODEL: 'studio-model' },
  });
  const db = { from: () => ({
    update: values => ({ eq: () => updates.push(values) }),
    select: () => ({ eq: () => ({ order: () => ({ limit: () => ({ data: [{ role: 'client', body: message }] }) }) }) }),
  }) };
  for (const channel of ['web', 'whatsapp']) {
    const summary = await notifyHandoff(db, { id: 'thread', channel }, handoff, { message, whatsappNumber: channel === 'whatsapp' ? '351910000000' : undefined });
    assert.equal(summary, translation.summary);
    assert.equal(updates.at(-1).handoff_summary, translation.summary);
    assert.deepEqual(JSON.parse(requests.at(-1).messages[0].content), { summary: handoff.summary, message });
    const email = emails.at(-1);
    assert.ok(email.includes(`Latest customer message in English:\n${translation.message}`));
    assert.ok(email.includes(`Client: ${message}`));
    assert.ok(email.includes(channel === 'whatsapp' ? 'https://wa.me/351910000000' : 'Reply to: ana@example.org'));
  }
  await notifyHandoff(db, { id: 'thread', channel: 'web' }, handoff, { message });
  assert.ok(emails.at(-1).includes(`English translation unavailable):\n${message}`));
});

test('translation uses customer language context, skips same-language replies and rejects incomplete output', async () => {
  const fake = fakeAnthropic([
    { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ needed: true, text: 'Tradução: Olá!' }) }] },
    { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ needed: false, text: '' }) }] },
    { stop_reason: 'max_tokens', content: [] },
  ]);
  const { translateTeamReply } = await load('api/lib/studio-chat-store.js', {
    '@anthropic-ai/sdk': { default: fake.Anthropic },
    '@supabase/supabase-js': { createClient: () => null },
    './notify.js': { sendStudioEmail: async () => {} },
    './studio-agent.js': { STUDIO_MODEL: 'studio-model' },
  });
  const history = [{ role: 'user', content: 'Olá, preciso de ajuda.' }, { role: 'assistant', content: 'Hello' }];
  assert.equal(await translateTeamReply(history, 'Hello!'), 'Tradução: Olá!');
  assert.deepEqual(JSON.parse(fake.requests[0].messages[0].content), { customerMessages: ['Olá, preciso de ajuda.'], reply: 'Hello!' });
  assert.equal(await translateTeamReply(history, 'Olá!'), null);
  await assert.rejects(translateTeamReply(history, 'Hello!'), /unavailable/);
});
