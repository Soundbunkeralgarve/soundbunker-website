// Published FAQ answers: no AI, network requests or message delivery.
const site = 'https://www.soundbunker.pt';
const destinations = {
  mixing: `${site}/mixing-mastering.html#book`, production: `${site}/production.html`,
  tuition: `${site}/one-to-one`, uploads: `${site}/client`, plugins: `${site}/plugins`,
  vouchers: `${site}/redeem`, relocation: `${site}/#relocation`,
};
const answers = {
  en: {
    topics: { mixing: 'Mixing & mastering', production: 'Production & remixes', tuition: 'Online tuition', uploads: 'Upload my music', plugins: 'Plug-ins', vouchers: 'Vouchers', contact: 'Contact the studio' },
    mixing: 'Order online mixing or mastering and see current prices here. No studio appointment is needed.',
    production: 'Work remotely with SoundBunker on an original track or remix. See production packages or send a custom brief here.',
    tuition: 'One-to-one production tuition is live over Zoom. Tell us what you want to learn through the enquiry form.',
    uploads: 'Sign in to your client area to upload audio and view your projects and deliveries.',
    plugins: 'Find SoundBunker plug-ins, downloads and current prices in the plug-in shop. Your licences are in your client area.',
    vouchers: 'Sign in to redeem an existing gift or prize voucher here. For a voucher problem or an existing booking, email bookings@soundbunker.pt.',
    relocation: 'SoundBunker is relocating. Recording, parties and voice-over are suspended. Online services remain available; contact the studio for reopening updates.',
    contact: 'Email bookings@soundbunker.pt or use the WhatsApp link to write directly to the studio. This guide cannot send messages or change bookings.',
    unknown: 'I can help with mixing, production, online tuition, uploads, plug-ins and vouchers. For a personal answer, email bookings@soundbunker.pt or write to the studio on WhatsApp.',
    greeting: 'Hi! Choose a topic below, or ask about mixing, production, tuition, uploads, plug-ins or vouchers.',
  },
  pt: {
    topics: { mixing: 'Mistura e masterização', production: 'Produção e remixes', tuition: 'Aulas online', uploads: 'Enviar música', plugins: 'Plug-ins', vouchers: 'Vales', contact: 'Contactar o estúdio' },
    mixing: 'Encomende mistura ou masterização online e consulte os preços atuais aqui. Não é necessária uma sessão no estúdio.',
    production: 'Trabalhe à distância com a SoundBunker numa música original ou remix. Consulte os pacotes ou envie a sua ideia aqui.',
    tuition: 'As aulas individuais de produção são ao vivo por Zoom. Diga-nos o que pretende aprender através do formulário.',
    uploads: 'Entre na área de cliente para enviar áudio e consultar os seus projetos e entregas.',
    plugins: 'Consulte os plug-ins SoundBunker, downloads e preços na loja. As suas licenças estão na área de cliente.',
    vouchers: 'Entre na sua conta para utilizar um vale de oferta ou prémio. Para problemas com vales ou reservas existentes, escreva para bookings@soundbunker.pt.',
    relocation: 'A SoundBunker está a mudar de instalações. Gravação, festas e voz-off estão suspensas. Os serviços online continuam disponíveis; contacte o estúdio sobre a reabertura.',
    contact: 'Escreva para bookings@soundbunker.pt ou use o WhatsApp para contactar o estúdio diretamente. Este guia não envia mensagens nem altera reservas.',
    unknown: 'Posso ajudar com mistura, produção, aulas online, envio de áudio, plug-ins e vales. Para uma resposta pessoal, escreva para bookings@soundbunker.pt ou contacte o estúdio pelo WhatsApp.',
    greeting: 'Olá! Escolha um tema abaixo ou pergunte sobre mistura, produção, aulas, envio de áudio, plug-ins ou vales.',
  },
  fr: {
    topics: { mixing: 'Mixage et mastering', production: 'Production et remixes', tuition: 'Cours en ligne', uploads: 'Envoyer ma musique', plugins: 'Plug-ins', vouchers: 'Bons cadeaux', contact: 'Contacter le studio' },
    mixing: 'Commandez un mixage ou mastering en ligne et consultez les tarifs actuels ici. Aucun rendez-vous au studio n’est nécessaire.',
    production: 'Travaillez à distance avec SoundBunker sur un morceau original ou un remix. Consultez les offres ou envoyez votre projet ici.',
    tuition: 'Les cours individuels de production ont lieu en direct sur Zoom. Indiquez vos objectifs au studio via le formulaire.',
    uploads: 'Connectez-vous à votre espace client pour envoyer vos fichiers audio et consulter vos projets et livraisons.',
    plugins: 'Retrouvez les plug-ins SoundBunker, téléchargements et tarifs dans la boutique. Vos licences sont dans votre espace client.',
    vouchers: 'Connectez-vous pour utiliser un bon cadeau ou un prix existant. Pour un problème de bon ou de réservation, écrivez à bookings@soundbunker.pt.',
    relocation: 'SoundBunker déménage. Enregistrement, fêtes et voix off sont suspendus. Les services en ligne restent disponibles ; contactez le studio pour la réouverture.',
    contact: 'Écrivez à bookings@soundbunker.pt ou contactez directement le studio sur WhatsApp. Ce guide ne peut ni envoyer de messages ni modifier de réservations.',
    unknown: 'Je peux vous guider pour le mixage, la production, les cours, les fichiers, les plug-ins et les bons. Pour une réponse personnelle : bookings@soundbunker.pt ou le studio sur WhatsApp.',
    greeting: 'Bonjour ! Choisissez un sujet ou posez une question sur le mixage, la production, les cours, les fichiers, les plug-ins ou les bons.',
  },
  de: {
    topics: { mixing: 'Mixing & Mastering', production: 'Produktion & Remixe', tuition: 'Online-Unterricht', uploads: 'Musik hochladen', plugins: 'Plug-ins', vouchers: 'Gutscheine', contact: 'Studio kontaktieren' },
    mixing: 'Bestelle Mixing oder Mastering online und sieh dir die aktuellen Preise an. Ein Studiotermin ist nicht nötig.',
    production: 'Arbeite mit SoundBunker aus der Ferne an einem eigenen Track oder Remix. Hier findest du Pakete und das Anfrageformular.',
    tuition: 'Der Einzelunterricht in Musikproduktion findet live über Zoom statt. Teile dem Studio deine Lernziele über das Formular mit.',
    uploads: 'Melde dich im Kundenbereich an, um Audiodateien hochzuladen und deine Projekte und Lieferungen anzusehen.',
    plugins: 'SoundBunker Plug-ins, Downloads und aktuelle Preise findest du im Shop. Deine Lizenzen sind im Kundenbereich.',
    vouchers: 'Melde dich an, um einen bestehenden Geschenk- oder Preisgutschein einzulösen. Bei Gutschein- oder Buchungsproblemen: bookings@soundbunker.pt.',
    relocation: 'SoundBunker zieht um. Aufnahmen, Partys und Sprachaufnahmen sind ausgesetzt. Online-Dienste sind verfügbar; frage das Studio nach der Wiedereröffnung.',
    contact: 'Schreibe an bookings@soundbunker.pt oder direkt an das Studio über WhatsApp. Dieser Guide versendet keine Nachrichten und ändert keine Buchungen.',
    unknown: 'Ich helfe bei Mixing, Produktion, Unterricht, Uploads, Plug-ins und Gutscheinen. Für eine persönliche Antwort: bookings@soundbunker.pt oder das Studio über WhatsApp.',
    greeting: 'Hallo! Wähle ein Thema oder frage nach Mixing, Produktion, Unterricht, Uploads, Plug-ins oder Gutscheinen.',
  },
};
const rules = [
  ['contact', /\b(steve|lofty|human|person|contact|email|whatsapp|refund|cancel|complaint|problem|reembolso|cancelar|problema|contactar|remboursement|annuler|probleme|kontakt|stornieren|erstattung)\b/],
  ['relocation', /\b(recording|record|studio session|address|location|reopen|party|parties|voice.?over|gravacao|morada|festa|voix|adresse|enregistrement|aufnahme|umzug)\b/],
  ['vouchers', /\b(vouchers?|gift|prize|redeem|vales?|premio|cadeau|bon|gutschein)\b/],
  ['uploads', /\b(upload|files?|stems?|delivery|client area|enviar|ficheiros?|arquivos?|entregas?|fichiers?|envoyer|livraison|hochladen|dateien|kundenbereich)\b/],
  ['tuition', /\b(tuition|lessons?|learn|zoom|aulas?|aprender|cours|unterricht|lernen)\b/],
  ['plugins', /\b(plug.?ins?|licen[cs]e|licencas?|download|armoury|nuclear|shrapnel|fallout|recon|napalm)\b/],
  ['mixing', /\b(mix|mixing|master|mastering|mistura|masterizacao|mixage)\b/],
  ['production', /\b(production|produce|remix|remixes|original|producao|produktion)\b/],
  ['greeting', /^(hi|hello|hey|ola|bonjour|hallo)[!.\s]*$/],
];
const locale = language => answers[String(language || 'en').slice(0, 2).toLowerCase()] || answers.en;
export const studioHelpTopics = language => Object.entries(locale(language).topics).map(([id, label]) => ({ id, label }));
export function studioHelpReply(message, language = 'en', selectedTopic) {
  const copy = locale(language);
  const normalized = String(message).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const topic = Object.hasOwn(copy.topics, selectedTopic) ? selectedTopic : rules.find(([, pattern]) => pattern.test(normalized))?.[0] || 'unknown';
  return { reply: copy[topic] + (destinations[topic] ? `\n${destinations[topic]}` : ''), ...(topic === 'contact' || topic === 'unknown' ? { whatsappUrl: 'https://wa.me/351964895908' } : {}) };
}
