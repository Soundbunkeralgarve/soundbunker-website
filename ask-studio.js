// Free website FAQ guide. Answers run locally, without paid AI or WhatsApp automation.
(() => {
 if (document.querySelector('.ask-studio')) return;
 // Launched for everyone on 2 Nov 2026. Set LAUNCHED to false to hide it again; testers can still
 // open any page with ?ask=1 (remembered on this browser) and turn that off with ?ask=0.
 const LAUNCHED = true;
 const flag = new URLSearchParams(location.search).get('ask');
 try { if (flag === '1') localStorage.setItem('sb-ask-studio-tester', '1'); if (flag === '0') localStorage.removeItem('sb-ask-studio-tester'); } catch {}
 let tester = flag === '1';
 try { tester ||= localStorage.getItem('sb-ask-studio-tester') === '1'; } catch {}
 if (!LAUNCHED && !tester) return;
 const copy = {
  "en": {
    "open": "Ask the studio",
    "title": "SoundBunker",
    "status": "Quick answers",
    "hello": "Hi! I’m SoundBunker’s website guide. Choose a topic or type a question.",
    "placeholder": "Type your question…",
    "send": "Send",
    "close": "Close chat",
    "whatsapp": "Message SoundBunker on WhatsApp",
    "thinking": "Finding an answer…",
    "error": "Please email bookings@soundbunker.pt or message SoundBunker on WhatsApp.",
    "note": "Automated FAQs. Contact the studio for personal help. Book and pay through the website.",
    "topics": "Help topics"
  },
  "pt": {
    "open": "Pergunte ao estúdio",
    "title": "SoundBunker",
    "status": "Respostas rápidas",
    "hello": "Olá! Sou o guia do site SoundBunker. Escolha um tema ou escreva uma pergunta.",
    "placeholder": "Escreva a sua pergunta…",
    "send": "Enviar",
    "close": "Fechar chat",
    "whatsapp": "Contactar o estúdio no WhatsApp",
    "thinking": "A procurar uma resposta…",
    "error": "Escreva para bookings@soundbunker.pt ou contacte o estúdio pelo WhatsApp.",
    "note": "Perguntas frequentes automáticas. Contacte o estúdio para ajuda pessoal. Reservas e pagamentos no site.",
    "topics": "Temas de ajuda"
  },
  "fr": {
    "open": "Demandez au studio",
    "title": "SoundBunker",
    "status": "Réponses rapides",
    "hello": "Bonjour ! Je suis le guide du site SoundBunker. Choisissez un sujet ou posez une question.",
    "placeholder": "Écrivez votre question…",
    "send": "Envoyer",
    "close": "Fermer le chat",
    "whatsapp": "Contacter le studio sur WhatsApp",
    "thinking": "Recherche d’une réponse…",
    "error": "Écrivez à bookings@soundbunker.pt ou contactez le studio sur WhatsApp.",
    "note": "FAQ automatiques. Contactez le studio pour une aide personnelle. Réservations et paiements sur le site.",
    "topics": "Sujets d’aide"
  },
  "de": {
    "open": "Frag das Studio",
    "title": "SoundBunker",
    "status": "Schnelle Antworten",
    "hello": "Hallo! Ich bin der Website-Guide von SoundBunker. Wähle ein Thema oder stelle eine Frage.",
    "placeholder": "Deine Frage…",
    "send": "Senden",
    "close": "Chat schließen",
    "whatsapp": "Dem Studio auf WhatsApp schreiben",
    "thinking": "Antwort wird gesucht…",
    "error": "Schreibe an bookings@soundbunker.pt oder an das Studio auf WhatsApp.",
    "note": "Automatische FAQs. Kontaktiere das Studio für persönliche Hilfe. Buchung und Zahlung über die Website.",
    "topics": "Hilfethemen"
  }
};
 const language = () => (document.documentElement.lang || navigator.language || "en").slice(0, 2);
 const text = () => copy[language()] || copy.en;
 const help = import("/studio-help.js?v=20261215-brand");
 const store = (area, key, value) => { try { if (value === undefined) return window[area].getItem(key); window[area].setItem(key, value); } catch { return null; } };
 let transcript = []; try { transcript = JSON.parse(store('sessionStorage', 'sb-studio-help-log-v1') || '[]'); } catch { transcript = []; }

 const root = document.createElement('div');
 root.className = 'ask-studio';
 root.innerHTML = `<button class="ask-studio-launcher" type="button" aria-expanded="false" aria-controls="ask-studio-panel"><span class="ask-studio-dot" aria-hidden="true"></span><span class="ask-studio-launch-label"></span></button>
<section class="ask-studio-panel" id="ask-studio-panel" role="dialog" aria-label="" hidden>
<header><div><strong class="ask-studio-title"></strong><small class="ask-studio-status"></small></div><button class="ask-studio-close" type="button"><span aria-hidden="true">×</span></button></header>
<div class="ask-studio-log" aria-live="polite"></div>
<div class="ask-studio-topics" role="group"></div>
<form class="ask-studio-form"><label class="ask-studio-sr" for="ask-studio-input"></label><textarea id="ask-studio-input" rows="1" maxlength="1500" required></textarea><button type="submit" class="ask-studio-send"></button></form>
<p class="ask-studio-note"></p></section>`;
 document.body.append(root);
 const [launcher, panel, log, form, input] = ['.ask-studio-launcher', '.ask-studio-panel', '.ask-studio-log', '.ask-studio-form', 'textarea'].map(s => root.querySelector(s));

 function label() {
  const t = text();
  root.querySelector('.ask-studio-launch-label').textContent = t.open;
  root.querySelector('.ask-studio-title').textContent = t.title;
  root.querySelector('.ask-studio-status').textContent = t.status;
  root.querySelector('.ask-studio-close').setAttribute('aria-label', t.close);
  root.querySelector('.ask-studio-sr').textContent = t.placeholder;
  root.querySelector('.ask-studio-send').textContent = t.send;
  root.querySelector('.ask-studio-note').textContent = t.note;
  panel.setAttribute('aria-label', t.title);
  input.placeholder = t.placeholder;
  renderTopics();
 }
 function bubble(role, body, whatsappUrl) {
  const item = document.createElement('div');
  item.className = `ask-studio-msg ask-studio-${role}`;
  // Plain text with web addresses turned into links (never HTML from the reply).
  String(body).split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)])/).forEach((part, index) => {
   if (index % 2) { const link = document.createElement('a'); link.href = part; link.textContent = part; if (!part.startsWith(location.origin)) { link.target = '_blank'; link.rel = 'noopener'; } item.append(link); }
   else item.append(part);
  });
  if (whatsappUrl) {
   const link = document.createElement('a');
   link.href = whatsappUrl; link.target = '_blank'; link.rel = 'noopener'; link.className = 'ask-studio-whatsapp'; link.textContent = text().whatsapp;
   item.append(document.createElement('br'), link);
  }
  log.append(item);
  log.scrollTop = log.scrollHeight;
  return item;
 }
 function render() {
  log.replaceChildren();
  bubble('assistant', text().hello);
  transcript.forEach(entry => bubble(entry.role, entry.body, entry.whatsappUrl));
 }
 function setOpen(open) {
  panel.hidden = !open;
  launcher.setAttribute('aria-expanded', String(open));
  root.classList.toggle('is-open', open);
  if (open) { render(); input.focus(); } else launcher.focus();
 }
 launcher.addEventListener('click', () => setOpen(panel.hidden));
 root.querySelector('.ask-studio-close').addEventListener('click', () => setOpen(false));
 document.addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.hidden) setOpen(false); });
 input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 120) + 'px'; });
 input.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); form.requestSubmit(); } });
 async function renderTopics() {
  const { studioHelpTopics } = await help.catch(() => ({}));
  if (!studioHelpTopics) return;
  const topics = root.querySelector('.ask-studio-topics');
  topics.setAttribute('aria-label', text().topics);
  topics.replaceChildren();
  for (const { id, label } of studioHelpTopics(language())) {
   const button = document.createElement('button');
   button.type = 'button'; button.textContent = label;
   button.addEventListener('click', () => answer(label, id));
   topics.append(button);
  }
 }
 async function answer(message, topic) {
  if (!message || form.classList.contains('is-busy')) return;
  input.value = ''; input.style.height = 'auto';
  transcript.push({ role: 'client', body: message });
  bubble('client', message);
  form.classList.add('is-busy');
  const waiting = bubble('assistant ask-studio-waiting', text().thinking);
  let entry;
  try {
   const { studioHelpReply } = await help;
   entry = { role: 'assistant', ...studioHelpReply(message, language(), topic) };
   entry.body = entry.reply; delete entry.reply;
  } catch { entry = { role: 'assistant', body: text().error, whatsappUrl: 'https://wa.me/351964895908' }; }
  waiting.remove();
  transcript.push(entry);
  transcript = transcript.slice(-40);
  store('sessionStorage', 'sb-studio-help-log-v1', JSON.stringify(transcript));
  bubble(entry.role, entry.body, entry.whatsappUrl);
  form.classList.remove('is-busy');
  input.focus();
 }
 form.addEventListener('submit', event => {
  event.preventDefault();
  answer(input.value.trim());
 });
 new MutationObserver(() => { label(); if (!panel.hidden) render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
 label();
})();
