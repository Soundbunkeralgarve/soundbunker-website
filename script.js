(()=>{if(document.querySelector('script[data-sb-consent-loader]'))return;const l=document.createElement('link');l.rel='stylesheet';l.href='/consent-tracking.css';document.head.append(l);const s=document.createElement('script');s.src='/consent-tracking.js';s.defer=true;s.dataset.sbConsentLoader='1';document.head.append(s)})();
const translations = {
  en: {
    home: {
      awardsEyebrow: "Algarve Business Awards",
      awardsTitle: "Business Excellence Winner. 2026.",
      awardsCopy: "Award winners in 2024, 2025 and 2026. Independent creative work, built with care and recognised here in the Algarve.",

      moveTitle: "SoundBunker, wherever you are.",
      moveCopy: "Based in Almancil, in the heart of the Golden Triangle. Remote worldwide. On location across the Algarve.",
      heroEyebrow: "SoundBunker · Sound, screen & digital",
      heroTitle: "Sound. Screen. Digital.",
      heroCopy: "Recording, production, mixing and mastering. Websites, apps and creative platforms. Podcasts, film and events — delivered remotely, on location or by private appointment in the Golden Triangle.",
      explore: "Explore our services",
      orderMix: "Order a mix or master",
      proof1: "25+ years’ experience",
      proof2: "Sound · Film · Digital",
      proof3: "Worldwide collaboration",
      mixing: "Mixing & mastering",
      tuition: "Learn & Produce",
      plugins: "Software & plug-ins",
      shop: "Merch shop",
      introEyebrow: "One independent creative studio",
      introTitle: "From your first idea to a finished experience.",
      introCopy: "SoundBunker brings sound, film and digital design together. Work directly with Lofty on a record, a website, an app or a creative platform, with remote collaboration and selected private studio sessions.",
      serviceEyebrow: "SoundBunker services",
      serviceTitle: "What do you want to create?",
      mixingCopy: "Send your stems or stereo mix and get release-ready audio back through your client area.",
      mixLink: "See prices and order",
      tuitionCopy: "Make your own music with Lofty. Learn sound selection, synthesis, arrangement and mixing as you build a real track together.",
      tuitionLink: "Explore Learn & Produce",
      production: "Production & remixes",
      productionCopy: "Turn a demo, voice note or unfinished idea into a finished production, or commission a Lofty remix.",
      productionLink: "Explore production & remixes",
      remixes: "Remixes",
      remixCopy: "Commission a Lofty remix built around your track, reference sounds and release plans.",
      remixLink: "Explore remixes",
      packageTitle: "Your idea. Your sound. Your release.",
      packageCopy: "Bring a bare idea, a demo or a track that needs a new direction. Work with Lofty online on the arrangement, sound design and production, or send stems for a remix.",
      planTitle: "Tell Lofty what you’re making.",
      planCopy: "Share a demo, a couple of references and your target release date. Choose a production package or get in touch about a custom brief.",
      lessonTitle: "Make music. Learn as you create.",
      lessonCopy: "Bring a track, a loop or a sound you love. Work one to one with Lofty online, develop your own production and understand the decisions behind it, from the first idea to the final mix.",
      selectedClients: "Selected brands and productions",
      reviewsEyebrow: "Google reviews",
      reviewsTitle: "Hear it from the people we work with.",
      reviewsCopy: "Explore verified reviews or share your SoundBunker experience.",
      reviewsLink: "View Google reviews",
      bookTitle: "Let’s get to work.",
      bookCopy: "Order mixing, mastering or music production online. Talk to us about a website, app, merchandise range, event platform, podcast, film or private studio session.",
      enquire: "Discuss a creative project",
      upload: "Upload files to the client area",
      contact: "Contact",
      contactTitle: "Talk to SoundBunker.",
      contactCopy: "Tell us what you want to create and what it needs to do. We’ll agree the scope, deliverables, timing and quote with you.",
      client: "Client area",
      redeem: "Redeem a voucher",
      podcasts: "Podcasts, anywhere",
      podcastCopy: "Connect with guests online or record together at your chosen location. Audio, video and editing built around your show.",
      podcastLink: "Plan your podcast",
      jingles: "Radio jingles & audio branding",
      jinglesCopy: "Original jingles, station imaging, adverts and branded audio, produced remotely to suit your voice and audience.",
      jinglesLink: "Discuss your audio brief",
      locationFilm: "Film & location audio",
      locationFilmCopy: "High-end film and audio recording at your villa, venue or chosen Portuguese backdrop. We bring the studio to you.",
      locationFilmLink: "Explore location production",
      events: "Event filming & DJ services",
      eventsCopy: "Capture the atmosphere and soundtrack the occasion. Discuss filming, live audio and a Lofty DJ booking for your event.",
      eventsLink: "Plan your event",
      private: "Private recording & production",
      privateCopy: "Exclusive recording and production in an undisclosed private studio. Premium vocal and voice-over sessions by appointment.",
      privateLink: "Enquire about private sessions",
      mobileTag: "We bring the studio to you",
      mobileTitle: "Portugal is your backdrop.",
      mobileCopy: "Record your own podcast against a beautiful Portuguese backdrop. A villa terrace, a coastal venue, an intimate interview or a live event: we plan the film and audio around your story.",
      mobilePodTitle: "Your podcast. Your location.",
      mobilePodCopy: "A conversation worth capturing, in a setting that feels like you. Record in person, bring in remote guests and shape the finished episode with us.",
      mobileFilmTitle: "Professional film. Exceptional audio.",
      mobileFilmCopy: "Interviews, creative sessions, location sound and event coverage, with the production and editing agreed around your brief.",
      mobileEventTitle: "From setup to the final edit.",
      mobileEventCopy: "We plan the recording, bring the equipment and take care of the production. You focus on the conversation, performance or occasion.",
      mobileCta: "Plan a location recording",
      mobileNote: "Location, access, permissions, weather and recording conditions are agreed before the session.",
      locationLabel: "In the heart of the Golden Triangle",
      locationCopy: "Based in Almancil, Algarve. Working remotely worldwide and on location across the region.",
      privateNote: "Private sessions are by prior arrangement. Location details are shared directly with confirmed clients.",
      softwareEyebrow: "SOUNDBUNKER / AUDIO FIELD TOOLS",
      softwareTitle: "Your sound. Fully armed.",
      softwareCopy: "Explore SoundBunker software: synthesizers, sampling tools and effects with a military edge. Start with Armoury — 11 free FX plugins for beginners and pros alike.",
      softwareLink: "Explore software & plug-ins",
      softwareFree: "Get Armoury free",
      swipeHint: "Explore our creative services",
      bunkerEyebrow: "SoundBunker",
      bunkerTitle: "An undisclosed private studio in the heart of the Golden Triangle.",
      bunkerCopy: "Exclusive recording and production sessions for selected artists and commercial clients. Vocal recording and voice-over, with dedicated attention to your project and a private setting. Location details are shared directly after booking.",
      bunkerLink: "Discuss a private session",
      startProject: "Build a website or app",
      audioShortcut: "Music & audio",
      digital: "Website & app design",
      digitalCopy: "Distinctive websites, useful apps and digital experiences. From the first idea and visual design to a working platform built around your audience.",
      digitalLink: "Create your website or app",
      platforms: "Merch, ticketing & digital platforms",
      platformsCopy: "Bring your brand or event online with merchandise, ecommerce and ticketing. Connect the creative work with a platform that helps people take part.",
      platformsLink: "Discuss your platform",
      digitalGroup: "Websites, apps & digital services",
      audioGroup: "Music, audio & on location",
      projectsEyebrow: "Our platforms",
      projectsTitle: "Built by SoundBunker.",
      projectsCopy: "Our own businesses put the same creative and technical approach to work. Explore two different ideas brought to life through design, content and working digital platforms.",
      crudeType: "Ecommerce & merchandise",
      crudeCopy: "A distinctive merchandise brand and online store, bringing collections, custom designs and creative identity together in one shopping experience.",
      crudeFeature1: "Online store",
      crudeFeature2: "Custom merchandise",
      crudeFeature3: "Brand & design",
      crudeVisit: "Explore Crude City",
      ticketType: "Events & ticketing",
      ticketCopy: "Event discovery, online ticketing and organiser tools in one platform. A connected experience for finding an event, buying a ticket and managing the door.",
      ticketFeature1: "Event discovery",
      ticketFeature2: "Online ticketing",
      ticketFeature3: "Organiser tools",
      ticketVisit: "Explore The Ticket Bunker",
      projectCta: "Build something of your own",
      projectsNote: "Have a business, brand or platform in mind? Let’s talk about what it needs to do.",
      homeAppTitle: "TicketBunker apps",
      ticketAppLabel: "Tickets",
      organiserAppLabel: "Organisers",
      appSuiteLink: "Explore the full app suite",
    },
    remote: {
      orderTitle: "Order original song production",
      title: "Music production, Learn & Produce & remixes",
      lead: "Work directly with Steve “Lofty” Liddle, wherever you make music.",
      lessonMode: "Live over Zoom",
      lessonCopy: "Make progress on your own music in a private screen-sharing session with Lofty. Learn arrangement, drum programming, sound design or mixing in Cubase or Logic. Bring an unfinished track or start from scratch.",
      lessonBrief: "Tell us which DAW you use, where you’re at and what you want to learn. We’ll agree a time and price by email.",
      lessonCta: "Explore Learn & Produce",
      productionCopy: "Send a demo, a voice note or a work in progress. Lofty can build a track around your idea or help finish the arrangement and production you’ve already started.",
      productionBrief: "Send a private link, a couple of references and your deadline. We’ll agree the work, deliverables and price before starting.",
      productionCta: "Discuss your production",
      remixCopy: "Commission a Lofty remix for your release. Send the original track, available stems and a few references for the sound you want.",
      remixBrief: "Tell us your release schedule and what versions you need so we can quote for the brief.",
      remixCta: "Request a remix quote",
      listen: "Listen to Lofty on Spotify",
      orderCopy: "Choose the payment plan or pay in full. Lofty will get in touch by email to go through your brief and arrange the remote sessions.",
      orderAudio: "Upload any demos, references and vocal takes you already have through the client area.",
      contact: "Email or WhatsApp to arrange a lesson or discuss a project. For mixing and mastering, you can order online.",
    },
    form: { service: "Service", name: "Full name", email: "Email", phone: "Phone", nif: "NIF / tax number", terms: "I accept the booking terms.", total: "Order total", due: "Due now", pay: "Continue to secure payment", loading: "Opening secure payment…", invalid: "Please complete the required fields.", error: "Payment could not be opened. Please try again.", unavailable: "No services are currently available." },
  },
  pt: {
    home: {
      awardsEyebrow: "Algarve Business Awards",
      awardsTitle: "Vencedor de Excelência Empresarial. 2026.",
      awardsCopy: "Vencedores em 2024, 2025 e 2026. Trabalho criativo independente, desenvolvido com cuidado e reconhecido no Algarve.",

      heroEyebrow: "SoundBunker · Som, imagem e digital",
      heroTitle: "Som. Imagem. Digital.",
      heroCopy: "Produção musical, gravação e masterização. Websites, aplicações e plataformas criativas. Podcasts, vídeo e eventos — online, no local ou por marcação privada no Triângulo Dourado.",
      explore: "Explorar os nossos serviços",
      orderMix: "Encomendar mistura ou masterização",
      moveTitle: "SoundBunker, onde quer que esteja.",
      moveCopy: "Em Almancil, no coração do Triângulo Dourado. Online para todo o mundo e no local no Algarve.",
      proof1: "Mais de 25 anos de experiência",
      proof2: "Som · Vídeo · Digital",
      proof3: "Colaboração em todo o mundo",
      mixing: "Mistura e masterização",
      mixingCopy: "Envie as suas pistas ou a mistura estéreo. Receba os ficheiros prontos para lançamento na sua área de cliente.",
      mixLink: "Ver preços e encomendar",
      tuition: "Learn & Produce",
      tuitionCopy: "Crie a sua música com Lofty. Aprenda seleção de sons, síntese, arranjos e mistura enquanto produzem uma faixa em conjunto.",
      tuitionLink: "Explorar Learn & Produce",
      production: "Produção e remixes",
      productionCopy: "Transforme uma demo, nota de voz ou ideia por terminar numa produção acabada, ou encomende um remix de Lofty.",
      productionLink: "Explorar produção e remixes",
      remixes: "Remixes",
      remixCopy: "Encomende um remix de Lofty pensado para a sua faixa, as referências e o lançamento.",
      remixLink: "Explorar remixes",
      plugins: "Software e plug-ins",
      shop: "Loja SoundBunker",
      introEyebrow: "Um estúdio criativo independente",
      introTitle: "Da primeira ideia a uma experiência completa.",
      introCopy: "O SoundBunker reúne som, vídeo e design digital. Trabalhe diretamente com Lofty num disco, website, aplicação ou plataforma criativa, com colaboração online e sessões privadas selecionadas em estúdio.",
      serviceEyebrow: "Serviços SoundBunker",
      serviceTitle: "O que pretende criar?",
      packageTitle: "A sua ideia. O seu som. O seu lançamento.",
      packageCopy: "Traga uma ideia, uma demo ou uma faixa que precise de um novo rumo. Trabalhe online com Lofty no arranjo, design de som e produção, ou envie as pistas para um remix.",
      planTitle: "Conte ao Lofty o que está a criar.",
      planCopy: "Partilhe uma demo, algumas referências e a data de lançamento prevista. Escolha um pacote de produção ou contacte-nos sobre um projeto personalizado.",
      lessonTitle: "Faça música. Aprenda ao criar.",
      lessonCopy: "Traga uma faixa, um loop ou um som de que goste. Trabalhe individualmente com Lofty online, desenvolva a sua produção e compreenda as decisões, da primeira ideia à mistura final.",
      selectedClients: "Alguns dos clientes e projetos do SoundBunker",
      reviewsEyebrow: "Avaliações Google",
      reviewsTitle: "A opinião de quem trabalha connosco.",
      reviewsCopy: "Veja avaliações verificadas ou partilhe a sua experiência com o SoundBunker.",
      reviewsLink: "Ver avaliações Google",
      bookTitle: "Vamos trabalhar.",
      bookCopy: "Encomende mistura, masterização ou produção musical online. Fale connosco sobre um website, aplicação, coleção de merchandising, plataforma de eventos, podcast, vídeo ou sessão privada em estúdio.",
      enquire: "Falar sobre um projeto criativo",
      upload: "Enviar ficheiros para a área de cliente",
      contact: "Contacto",
      contactTitle: "Fale com o SoundBunker.",
      contactCopy: "Diga-nos o que pretende criar e o que precisa de fazer. Combinamos consigo o trabalho, os ficheiros a entregar, os prazos e o orçamento.",
      client: "Área de cliente",
      redeem: "Usar um vale",
      podcasts: "Podcasts, em qualquer lugar",
      podcastCopy: "Converse com convidados online ou gravem juntos no local escolhido. Áudio, vídeo e edição adaptados ao seu programa.",
      podcastLink: "Planear o seu podcast",
      jingles: "Jingles de rádio e identidade sonora",
      jinglesCopy: "Jingles originais, identidade de estação, anúncios e áudio de marca, produzidos à distância para a sua voz e público.",
      jinglesLink: "Falar sobre o seu projeto de áudio",
      locationFilm: "Filmagem e áudio no local",
      locationFilmCopy: "Gravação de vídeo e áudio de alta qualidade na sua moradia, espaço ou cenário português preferido. Levamos o estúdio até si.",
      locationFilmLink: "Explorar produção no local",
      events: "Filmagem de eventos e DJ",
      eventsCopy: "Registe o ambiente e dê música à ocasião. Fale connosco sobre filmagem, áudio ao vivo e uma atuação de Lofty como DJ.",
      eventsLink: "Planear o seu evento",
      private: "Gravação e produção privadas",
      privateCopy: "Gravação e produção exclusivas num estúdio privado de localização reservada. Sessões de voz e voz-off de alta qualidade, por marcação.",
      privateLink: "Consultar sessões privadas",
      mobileTag: "Levamos o estúdio até si",
      mobileTitle: "Portugal é o seu cenário.",
      mobileCopy: "Grave o seu podcast num belo cenário português. Um terraço de uma moradia, um espaço junto ao mar, uma entrevista intimista ou um evento ao vivo: planeamos o vídeo e o áudio à volta da sua história.",
      mobilePodTitle: "O seu podcast. O seu local.",
      mobilePodCopy: "Uma conversa que merece ser gravada, num ambiente com que se identifica. Grave presencialmente, inclua convidados online e crie connosco o episódio final.",
      mobileFilmTitle: "Vídeo profissional. Áudio excecional.",
      mobileFilmCopy: "Entrevistas, sessões criativas, som no local e cobertura de eventos, com produção e edição adaptadas ao seu projeto.",
      mobileEventTitle: "Da preparação à edição final.",
      mobileEventCopy: "Planeamos a gravação, levamos o equipamento e tratamos da produção. Concentre-se na conversa, na atuação ou no evento.",
      mobileCta: "Planear uma gravação no local",
      mobileNote: "O local, os acessos, as autorizações, o tempo e as condições de gravação são combinados antes da sessão.",
      locationLabel: "No coração do Triângulo Dourado",
      locationCopy: "Em Almancil, Algarve. Trabalhamos online para todo o mundo e no local em toda a região.",
      privateNote: "As sessões privadas são por marcação. Os detalhes do local são partilhados diretamente com clientes confirmados.",
      softwareEyebrow: "SOUNDBUNKER / AUDIO FIELD TOOLS",
      softwareTitle: "O seu som. Totalmente equipado.",
      softwareCopy: "Explore o software SoundBunker: sintetizadores, samplers e efeitos com inspiração militar. Comece com Armoury — 11 plug-ins de efeitos gratuitos para principiantes e profissionais.",
      softwareLink: "Explorar software e plug-ins",
      softwareFree: "Obter Armoury gratuitamente",
      swipeHint: "Explore os nossos serviços criativos",
      bunkerEyebrow: "SoundBunker",
      bunkerTitle: "Um estúdio privado de localização reservada, no coração do Triângulo Dourado.",
      bunkerCopy: "Sessões exclusivas de gravação e produção para artistas selecionados e clientes comerciais. Gravação de voz e voz-off, com atenção dedicada ao seu projeto num ambiente privado. Os detalhes do local são partilhados diretamente após a reserva.",
      bunkerLink: "Falar sobre uma sessão privada",
      startProject: "Criar um website ou aplicação",
      audioShortcut: "Música e áudio",
      digital: "Design de websites e aplicações",
      digitalCopy: "Websites distintos, aplicações úteis e experiências digitais. Da primeira ideia e identidade visual a uma plataforma funcional, pensada para o seu público.",
      digitalLink: "Criar o seu website ou aplicação",
      platforms: "Merchandising, bilhética e plataformas",
      platformsCopy: "Leve a sua marca ou evento para o digital com merchandising, comércio online e bilhética. Ligue o trabalho criativo a uma plataforma que aproxima as pessoas.",
      platformsLink: "Falar sobre a sua plataforma",
      digitalGroup: "Websites, aplicações e serviços digitais",
      audioGroup: "Música, áudio e produção no local",
      projectsEyebrow: "As nossas plataformas",
      projectsTitle: "Criado pelo SoundBunker.",
      projectsCopy: "Os nossos próprios negócios aplicam a mesma abordagem criativa e técnica. Explore duas ideias diferentes que ganham vida através do design, conteúdo e plataformas digitais funcionais.",
      crudeType: "Comércio online e merchandising",
      crudeCopy: "Uma marca de merchandising e loja online com identidade própria, reunindo coleções, designs personalizados e criatividade numa só experiência de compra.",
      crudeFeature1: "Loja online",
      crudeFeature2: "Merchandising personalizado",
      crudeFeature3: "Marca e design",
      crudeVisit: "Explorar Crude City",
      ticketType: "Eventos e bilhética",
      ticketCopy: "Descoberta de eventos, bilhetes online e ferramentas para organizadores numa só plataforma. Uma experiência ligada, desde encontrar um evento e comprar o bilhete até gerir a entrada.",
      ticketFeature1: "Descoberta de eventos",
      ticketFeature2: "Bilhetes online",
      ticketFeature3: "Ferramentas para organizadores",
      ticketVisit: "Explorar The Ticket Bunker",
      projectCta: "Criar algo seu",
      projectsNote: "Tem uma empresa, marca ou plataforma em mente? Vamos falar sobre o que precisa de fazer.",
      homeAppTitle: "Aplicações TicketBunker",
      ticketAppLabel: "Bilhetes",
      organiserAppLabel: "Organizadores",
      appSuiteLink: "Explorar todas as aplicações",
    },
    remote: {
      title: "Produção musical, Aprender e Produzir e remixes",
      lead: "Trabalhe diretamente com Steve “Lofty” Liddle, onde quer que faça música.",
      lessonMode: "Em direto pelo Zoom",
      lessonCopy: "Avance com a sua música numa sessão privada com partilha de ecrã com Lofty. Aprenda arranjos, programação de bateria, design de som ou mistura em Cubase ou Logic. Traga uma faixa por acabar ou comece do zero.",
      lessonBrief: "Diga-nos que DAW usa, qual o seu nível e o que quer aprender. Combinamos o horário e o preço por email.",
      lessonCta: "Explorar Aprender e Produzir",
      productionCopy: "Envie uma demo, uma nota de voz ou um trabalho em curso. Lofty pode criar uma faixa a partir da sua ideia ou ajudar a terminar o arranjo e a produção que já começou.",
      productionBrief: "Envie um link privado, algumas referências e o seu prazo. Combinamos o trabalho, os ficheiros a entregar e o preço antes de começar.",
      productionCta: "Falar sobre a sua produção",
      orderTitle: "Encomendar a produção de uma música original",
      orderCopy: "Escolha o pagamento faseado ou pague na totalidade. O Lofty entrará em contacto por email para falar sobre o projeto e marcar as sessões online.",
      orderAudio: "Envie demos, referências e gravações de voz que já tenha através da área de cliente.",
      remixCopy: "Encomende um remix de Lofty para o seu lançamento. Envie a faixa original, as pistas disponíveis e algumas referências para o som que procura.",
      remixBrief: "Indique a data de lançamento e as versões de que precisa para prepararmos o orçamento.",
      remixCta: "Pedir orçamento para um remix",
      listen: "Ouvir Lofty no Spotify",
      contact: "Escreva por email ou WhatsApp para marcar uma aula ou falar sobre um projeto. Pode encomendar mistura e masterização online.",
    },
    form: { service: "Serviço", name: "Nome completo", email: "Email", phone: "Telefone", nif: "NIF", terms: "Aceito os termos de reserva.", total: "Total da encomenda", due: "A pagar agora", pay: "Continuar para pagamento seguro", loading: "A abrir o pagamento seguro…", invalid: "Preencha os campos obrigatórios.", error: "Não foi possível abrir o pagamento. Tente novamente.", unavailable: "Atualmente não há serviços disponíveis." },
  },
  fr: {
    home: {
      awardsEyebrow: "Algarve Business Awards",
      awardsTitle: "Lauréat du prix d’excellence. 2026.",
      awardsCopy: "Lauréats en 2024, 2025 et 2026. Un travail créatif indépendant, réalisé avec soin et reconnu en Algarve.",

      heroEyebrow: "SoundBunker · Son, image et digital",
      heroTitle: "Son. Image. Digital.",
      heroCopy: "Production musicale, enregistrement et mastering. Sites web, applications et plateformes créatives. Podcasts, films et événements — à distance, sur place ou sur rendez-vous privé dans le Triangle d’Or.",
      explore: "Découvrir nos prestations",
      orderMix: "Commander un mixage ou un mastering",
      moveTitle: "SoundBunker, où que vous soyez.",
      moveCopy: "À Almancil, au cœur du Triangle d’Or. À distance dans le monde entier et sur place en Algarve.",
      proof1: "Plus de 25 ans d’expérience",
      proof2: "Son · Film · Digital",
      proof3: "Collaboration dans le monde entier",
      mixing: "Mixage et mastering",
      mixingCopy: "Envoyez vos pistes ou votre mix stéréo et retrouvez vos fichiers prêts à sortir dans votre espace client.",
      mixLink: "Voir les tarifs et commander",
      tuition: "Learn & Produce",
      tuitionCopy: "Créez votre musique avec Lofty. Apprenez à choisir les sons, programmer les synthés, arranger et mixer en réalisant un vrai morceau ensemble.",
      tuitionLink: "Découvrir Learn & Produce",
      production: "Production et remixes",
      productionCopy: "Transformez une démo, une note vocale ou une idée en production aboutie, ou commandez un remix signé Lofty.",
      productionLink: "Découvrir production et remixes",
      remixes: "Remixes",
      remixCopy: "Commandez un remix signé Lofty en fonction de votre morceau, de vos références et de votre projet de sortie.",
      remixLink: "Découvrir les remixes",
      plugins: "Logiciels et plug-ins",
      shop: "Boutique SoundBunker",
      introEyebrow: "Un studio créatif indépendant",
      introTitle: "De la première idée à une expérience aboutie.",
      introCopy: "SoundBunker réunit son, film et design numérique. Travaillez directement avec Lofty sur un disque, un site, une application ou une plateforme créative, à distance ou lors de séances privées au studio.",
      serviceEyebrow: "Les services SoundBunker",
      serviceTitle: "Que souhaitez-vous créer ?",
      packageTitle: "Votre idée. Votre son. Votre sortie.",
      packageCopy: "Apportez une idée, une démo ou un morceau à réinventer. Travaillez en ligne avec Lofty sur l’arrangement, la création sonore et la production, ou envoyez vos pistes pour un remix.",
      planTitle: "Parlez de votre projet à Lofty.",
      planCopy: "Partagez votre démo, quelques références et la date de sortie prévue. Choisissez une formule de production ou contactez-nous pour un projet sur mesure.",
      lessonTitle: "Créez de la musique. Apprenez en pratiquant.",
      lessonCopy: "Apportez un morceau, une boucle ou un son que vous aimez. Travaillez en ligne, en tête à tête avec Lofty, développez votre production et comprenez chaque décision, de la première idée au mixage final.",
      selectedClients: "Quelques clients et projets SoundBunker",
      reviewsEyebrow: "Avis Google",
      reviewsTitle: "L’avis des personnes qui travaillent avec nous.",
      reviewsCopy: "Découvrez des avis vérifiés ou partagez votre expérience avec SoundBunker.",
      reviewsLink: "Voir les avis Google",
      bookTitle: "Au travail.",
      bookCopy: "Commandez mixage, mastering ou production musicale en ligne. Parlons site web, application, collection de merch, plateforme événementielle, podcast, film ou séance privée au studio.",
      enquire: "Parler d’un projet créatif",
      upload: "Envoyer des fichiers dans l’espace client",
      contact: "Contact",
      contactTitle: "Contactez SoundBunker.",
      contactCopy: "Dites-nous ce que vous souhaitez créer et ce que le projet doit accomplir. Nous convenons ensemble du périmètre, des livrables, du calendrier et du devis.",
      client: "Espace client",
      redeem: "Utiliser un bon",
      podcasts: "Des podcasts, partout",
      podcastCopy: "Retrouvez vos invités en ligne ou enregistrez ensemble sur le lieu choisi. Audio, vidéo et montage adaptés à votre émission.",
      podcastLink: "Préparer votre podcast",
      jingles: "Jingles radio et identité sonore",
      jinglesCopy: "Jingles originaux, habillage radio, publicités et audio de marque, produits à distance pour votre voix et votre public.",
      jinglesLink: "Parler de votre projet audio",
      locationFilm: "Tournage et son sur place",
      locationFilmCopy: "Captation vidéo et audio haut de gamme dans votre villa, votre lieu ou un beau décor portugais. Nous apportons le studio chez vous.",
      locationFilmLink: "Découvrir la production sur place",
      events: "Captation d’événements et DJ",
      eventsCopy: "Capturez l’ambiance et donnez le ton. Parlons tournage, son live et prestation DJ avec Lofty pour votre événement.",
      eventsLink: "Préparer votre événement",
      private: "Enregistrement et production privés",
      privateCopy: "Enregistrement et production exclusifs dans un studio privé dont l’adresse reste confidentielle. Chant et voix off haut de gamme sur rendez-vous.",
      privateLink: "Se renseigner sur les séances privées",
      mobileTag: "Nous apportons le studio chez vous",
      mobileTitle: "Le Portugal, votre décor.",
      mobileCopy: "Enregistrez votre podcast dans un beau décor portugais. Terrasse de villa, lieu en bord de mer, entretien intimiste ou événement live : nous préparons l’image et le son autour de votre histoire.",
      mobilePodTitle: "Votre podcast. Votre lieu.",
      mobilePodCopy: "Une conversation à conserver, dans un cadre qui vous ressemble. Enregistrez sur place, invitez des participants à distance et construisez l’épisode final avec nous.",
      mobileFilmTitle: "Une image professionnelle. Un son exceptionnel.",
      mobileFilmCopy: "Entretiens, séances créatives, son sur place et captation d’événements, avec production et montage adaptés à votre projet.",
      mobileEventTitle: "De l’installation au montage final.",
      mobileEventCopy: "Nous préparons l’enregistrement, apportons le matériel et assurons la production. Concentrez-vous sur la conversation, la performance ou l’occasion.",
      mobileCta: "Préparer un enregistrement sur place",
      mobileNote: "Lieu, accès, autorisations, météo et conditions d’enregistrement sont convenus avant la séance.",
      locationLabel: "Au cœur du Triangle d’Or",
      locationCopy: "À Almancil, en Algarve. À distance dans le monde entier et sur place dans toute la région.",
      privateNote: "Les séances privées se font sur rendez-vous. Les détails du lieu sont communiqués directement aux clients confirmés.",
      softwareEyebrow: "SOUNDBUNKER / AUDIO FIELD TOOLS",
      softwareTitle: "Votre son. Pleinement équipé.",
      softwareCopy: "Découvrez les logiciels SoundBunker : synthétiseurs, outils de sampling et effets d’inspiration militaire. Commencez avec Armoury — 11 plug-ins d’effets gratuits pour débutants et professionnels.",
      softwareLink: "Découvrir logiciels et plug-ins",
      softwareFree: "Obtenir Armoury gratuitement",
      swipeHint: "Découvrez nos prestations créatives",
      bunkerEyebrow: "SoundBunker",
      bunkerTitle: "Un studio privé à l’adresse confidentielle, au cœur du Triangle d’Or.",
      bunkerCopy: "Séances exclusives d’enregistrement et de production pour une sélection d’artistes et de clients professionnels. Chant et voix off, avec une attention dédiée à votre projet dans un cadre privé. Le lieu est communiqué directement après réservation.",
      bunkerLink: "Parler d’une séance privée",
      startProject: "Créer un site ou une application",
      audioShortcut: "Musique et audio",
      digital: "Design de sites et d’applications",
      digitalCopy: "Des sites distinctifs, des applications utiles et des expériences numériques. De l’idée et de la création visuelle à une plateforme fonctionnelle pensée pour votre public.",
      digitalLink: "Créer votre site ou application",
      platforms: "Merch, billetterie et plateformes",
      platformsCopy: "Développez votre marque ou événement en ligne avec merchandising, commerce et billetterie. Reliez la création à une plateforme qui permet à votre public de participer.",
      platformsLink: "Parler de votre plateforme",
      digitalGroup: "Sites, applications et services numériques",
      audioGroup: "Musique, audio et production sur place",
      projectsEyebrow: "Nos plateformes",
      projectsTitle: "Créé par SoundBunker.",
      projectsCopy: "Nos propres activités mettent en pratique la même approche créative et technique. Découvrez deux idées concrétisées à travers le design, le contenu et des plateformes numériques fonctionnelles.",
      crudeType: "Commerce et merchandising",
      crudeCopy: "Une marque de merchandising et une boutique en ligne à l’identité forte, réunissant collections, créations personnalisées et univers de marque dans une même expérience.",
      crudeFeature1: "Boutique en ligne",
      crudeFeature2: "Merch personnalisé",
      crudeFeature3: "Marque et design",
      crudeVisit: "Découvrir Crude City",
      ticketType: "Événements et billetterie",
      ticketCopy: "Découverte d’événements, billetterie et outils pour organisateurs sur une seule plateforme. Une expérience connectée pour trouver un événement, acheter un billet et gérer les entrées.",
      ticketFeature1: "Découverte d’événements",
      ticketFeature2: "Billetterie en ligne",
      ticketFeature3: "Outils organisateurs",
      ticketVisit: "Découvrir The Ticket Bunker",
      projectCta: "Créons votre propre projet",
      projectsNote: "Vous imaginez une activité, une marque ou une plateforme ? Parlons de ce qu’elle doit accomplir.",
      homeAppTitle: "Applications TicketBunker",
      ticketAppLabel: "Billets",
      organiserAppLabel: "Organisateurs",
      appSuiteLink: "Découvrir toutes les applications",
    },
    remote: {
      title: "Production musicale, Apprendre et Produire et remixes",
      lead: "Travaillez directement avec Steve « Lofty » Liddle, où que vous fassiez de la musique.",
      lessonMode: "En direct sur Zoom",
      lessonCopy: "Avancez sur votre musique lors d’une séance privée avec partage d’écran avec Lofty. Travaillez l’arrangement, la programmation de batterie, la création sonore ou le mixage dans Cubase ou Logic. Apportez un morceau en cours ou partez de zéro.",
      lessonBrief: "Indiquez votre logiciel, votre niveau et ce que vous souhaitez apprendre. Nous conviendrons d’un horaire et d’un tarif par e-mail.",
      lessonCta: "Découvrir Apprendre et Produire",
      productionCopy: "Envoyez une démo, une note vocale ou un morceau en cours. Lofty peut créer un titre à partir de votre idée ou vous aider à terminer l’arrangement et la production que vous avez commencés.",
      productionBrief: "Envoyez un lien privé, quelques références et votre échéance. Nous convenons du travail, des livrables et du tarif avant de commencer.",
      productionCta: "Parler de votre production",
      orderTitle: "Commander la production d’un titre original",
      orderCopy: "Choisissez le paiement échelonné ou réglez la totalité. Lofty vous contactera par e-mail pour parler de votre projet et organiser les séances à distance.",
      orderAudio: "Envoyez vos démos, vos références et vos prises de voix existantes depuis l’espace client.",
      remixCopy: "Commandez un remix signé Lofty pour votre sortie. Envoyez le morceau original, les pistes disponibles et quelques références pour le son recherché.",
      remixBrief: "Indiquez votre calendrier de sortie et les versions souhaitées pour obtenir un devis.",
      remixCta: "Demander un devis pour un remix",
      listen: "Écouter Lofty sur Spotify",
      contact: "Écrivez-nous par e-mail ou WhatsApp pour organiser un cours ou parler de votre projet. Le mixage et le mastering se commandent en ligne.",
    },
    form: { service: "Prestation", name: "Nom complet", email: "E-mail", phone: "Téléphone", nif: "Numéro fiscal", terms: "J’accepte les conditions de réservation.", total: "Total de la commande", due: "À payer maintenant", pay: "Accéder au paiement sécurisé", loading: "Ouverture du paiement sécurisé…", invalid: "Remplissez les champs obligatoires.", error: "Impossible d’ouvrir le paiement. Réessayez.", unavailable: "Aucune prestation disponible pour le moment." },
  },
  de: {
    home: {
      awardsEyebrow: "Algarve Business Awards",
      awardsTitle: "Gewinner des Business Excellence Award. 2026.",
      awardsCopy: "Ausgezeichnet 2024, 2025 und 2026. Unabhängige kreative Arbeit, mit Sorgfalt entwickelt und an der Algarve anerkannt.",

      heroEyebrow: "SoundBunker · Sound, Bild und Digital",
      heroTitle: "Sound. Film. Digital.",
      heroCopy: "Musikproduktion, Aufnahme und Mastering. Websites, Apps und kreative Plattformen. Podcasts, Film und Events — online, vor Ort oder nach privater Terminvereinbarung im Goldenen Dreieck.",
      explore: "Unsere Angebote entdecken",
      orderMix: "Mix oder Master bestellen",
      moveTitle: "SoundBunker, wo auch immer du bist.",
      moveCopy: "In Almancil, im Herzen des Goldenen Dreiecks. Online weltweit und vor Ort an der Algarve.",
      proof1: "Über 25 Jahre Erfahrung",
      proof2: "Sound · Film · Digital",
      proof3: "Weltweite Zusammenarbeit",
      mixing: "Mixing und Mastering",
      mixingCopy: "Schicke deine Einzelspuren oder deinen Stereomix. Die fertigen Dateien erhältst du in deinem Kundenbereich.",
      mixLink: "Preise ansehen und bestellen",
      tuition: "Learn & Produce",
      tuitionCopy: "Produziere deine eigene Musik mit Lofty. Lerne Soundauswahl, Synthese, Arrangement und Mixing, während ihr gemeinsam einen echten Track entwickelt.",
      tuitionLink: "Learn & Produce entdecken",
      production: "Produktion und Remixe",
      productionCopy: "Entwickle aus einem Demo, einer Sprachnotiz oder einer Idee eine fertige Produktion oder beauftrage einen Lofty-Remix.",
      productionLink: "Produktion und Remixe entdecken",
      remixes: "Remixe",
      remixCopy: "Lass Lofty einen Remix zu deinem Track, deinen Referenzen und deinen Release-Plänen produzieren.",
      remixLink: "Remixe ansehen",
      plugins: "Software und Plug-ins",
      shop: "SoundBunker-Shop",
      introEyebrow: "Ein unabhängiges Kreativstudio",
      introTitle: "Von der ersten Idee zum fertigen Erlebnis.",
      introCopy: "SoundBunker verbindet Sound, Film und digitales Design. Arbeite direkt mit Lofty an einem Album, einer Website, einer App oder einer kreativen Plattform, online oder in ausgewählten privaten Studiosessions.",
      serviceEyebrow: "SoundBunker-Angebote",
      serviceTitle: "Was möchtest du gestalten?",
      packageTitle: "Deine Idee. Dein Sound. Dein Release.",
      packageCopy: "Bring eine Idee, ein Demo oder einen Track mit, der eine neue Richtung braucht. Arbeite online mit Lofty an Arrangement, Sounddesign und Produktion oder schicke deine Einzelspuren für einen Remix.",
      planTitle: "Erzähl Lofty von deinem Projekt.",
      planCopy: "Schick ein Demo, ein paar Referenzen und deinen geplanten Veröffentlichungstermin. Wähle ein Produktionspaket oder melde dich mit einem individuellen Projekt.",
      lessonTitle: "Musik machen. Beim Produzieren lernen.",
      lessonCopy: "Bring einen Track, einen Loop oder einen Sound mit. Arbeite online mit Lofty an deiner Produktion und verstehe die Entscheidungen dahinter, von der ersten Idee bis zum fertigen Mix.",
      selectedClients: "Ausgewählte Kunden und Projekte von SoundBunker",
      reviewsEyebrow: "Google-Bewertungen",
      reviewsTitle: "Das sagen die Menschen, mit denen wir arbeiten.",
      reviewsCopy: "Lies verifizierte Bewertungen oder teile deine Erfahrungen mit SoundBunker.",
      reviewsLink: "Google-Bewertungen ansehen",
      bookTitle: "Legen wir los.",
      bookCopy: "Bestelle Mixing, Mastering oder Musikproduktion online. Sprich mit uns über Website, App, Merch-Kollektion, Eventplattform, Podcast, Film oder eine private Studiosession.",
      enquire: "Ein kreatives Projekt besprechen",
      upload: "Dateien im Kundenbereich hochladen",
      contact: "Kontakt",
      contactTitle: "Sprich mit SoundBunker.",
      contactCopy: "Erzähl uns, was du gestalten und erreichen möchtest. Umfang, Ergebnisse, Zeitplan und Preis stimmen wir gemeinsam ab.",
      client: "Kundenbereich",
      redeem: "Gutschein einlösen",
      podcasts: "Podcasts, überall",
      podcastCopy: "Verbinde dich online mit Gästen oder nehmt am Wunschort gemeinsam auf. Audio, Video und Schnitt passend zu deiner Sendung.",
      podcastLink: "Deinen Podcast planen",
      jingles: "Radio-Jingles und Audio-Branding",
      jinglesCopy: "Eigene Jingles, Sender-IDs, Werbung und Marken-Audio, online produziert und abgestimmt auf deine Stimme und dein Publikum.",
      jinglesLink: "Dein Audio-Projekt besprechen",
      locationFilm: "Film und Ton vor Ort",
      locationFilmCopy: "Hochwertige Film- und Tonaufnahmen in deiner Villa, deiner Location oder vor portugiesischer Kulisse. Wir bringen das Studio zu dir.",
      locationFilmLink: "Produktion vor Ort entdecken",
      events: "Eventfilm und DJ-Service",
      eventsCopy: "Die Atmosphäre festhalten und den passenden Sound liefern. Sprich mit uns über Film, Live-Audio und eine DJ-Buchung mit Lofty.",
      eventsLink: "Dein Event planen",
      private: "Private Aufnahme und Produktion",
      privateCopy: "Exklusive Aufnahme und Produktion in einem privaten Studio an einem nicht veröffentlichten Ort. Hochwertige Gesangs- und Voice-over-Sessions nach Vereinbarung.",
      privateLink: "Private Sessions anfragen",
      mobileTag: "Wir bringen das Studio zu dir",
      mobileTitle: "Portugal ist deine Kulisse.",
      mobileCopy: "Nimm deinen Podcast vor einer schönen portugiesischen Kulisse auf. Eine Villenterrasse, eine Location an der Küste, ein persönliches Interview oder ein Live-Event: Wir planen Bild und Ton rund um deine Geschichte.",
      mobilePodTitle: "Dein Podcast. Dein Wunschort.",
      mobilePodCopy: "Ein Gespräch, das es wert ist, festgehalten zu werden, in einer Umgebung, die zu dir passt. Nehmt vor Ort auf, bindet Gäste online ein und gestaltet mit uns die fertige Folge.",
      mobileFilmTitle: "Professioneller Film. Herausragender Ton.",
      mobileFilmCopy: "Interviews, kreative Sessions, Tonaufnahmen vor Ort und Eventbegleitung, mit Produktion und Schnitt passend zu deinem Projekt.",
      mobileEventTitle: "Vom Aufbau bis zum fertigen Schnitt.",
      mobileEventCopy: "Wir planen die Aufnahme, bringen die Ausrüstung mit und kümmern uns um die Produktion. Du konzentrierst dich auf Gespräch, Auftritt oder Anlass.",
      mobileCta: "Eine Aufnahme vor Ort planen",
      mobileNote: "Location, Zugang, Genehmigungen, Wetter und Aufnahmebedingungen stimmen wir vor der Session ab.",
      locationLabel: "Im Herzen des Goldenen Dreiecks",
      locationCopy: "In Almancil an der Algarve. Online weltweit und vor Ort in der gesamten Region.",
      privateNote: "Private Sessions finden nach Vereinbarung statt. Bestätigte Kunden erhalten die Ortsangaben direkt.",
      softwareEyebrow: "SOUNDBUNKER / AUDIO FIELD TOOLS",
      softwareTitle: "Dein Sound. Voll ausgerüstet.",
      softwareCopy: "Entdecke SoundBunker-Software: Synthesizer, Sampling-Tools und Effekte mit militärischem Look. Beginne mit Armoury — 11 kostenlose Effekt-Plug-ins für Einsteiger und Profis.",
      softwareLink: "Software und Plug-ins entdecken",
      softwareFree: "Armoury kostenlos holen",
      swipeHint: "Unsere kreativen Angebote entdecken",
      bunkerEyebrow: "SoundBunker",
      bunkerTitle: "Ein privates Studio an einem nicht veröffentlichten Ort im Herzen des Goldenen Dreiecks.",
      bunkerCopy: "Exklusive Aufnahme- und Produktionssessions für ausgewählte Künstler und Geschäftskunden. Gesangsaufnahmen und Voice-over mit voller Aufmerksamkeit für dein Projekt in einem privaten Umfeld. Ortsangaben erhältst du direkt nach der Buchung.",
      bunkerLink: "Eine private Session besprechen",
      startProject: "Website oder App entwickeln",
      audioShortcut: "Musik und Audio",
      digital: "Website- und App-Design",
      digitalCopy: "Eigenständige Websites, nützliche Apps und digitale Erlebnisse. Von der ersten Idee und dem visuellen Design bis zur funktionierenden Plattform für dein Publikum.",
      digitalLink: "Deine Website oder App entwickeln",
      platforms: "Merch, Ticketing und Plattformen",
      platformsCopy: "Bring deine Marke oder dein Event mit Merchandising, E-Commerce und Ticketing online. Verbinde die kreative Arbeit mit einer Plattform, die dein Publikum einbezieht.",
      platformsLink: "Deine Plattform besprechen",
      digitalGroup: "Websites, Apps und digitale Services",
      audioGroup: "Musik, Audio und Produktion vor Ort",
      projectsEyebrow: "Unsere Plattformen",
      projectsTitle: "Von SoundBunker entwickelt.",
      projectsCopy: "Unsere eigenen Unternehmen setzen denselben kreativen und technischen Ansatz um. Entdecke zwei unterschiedliche Ideen, die durch Design, Inhalte und funktionierende digitale Plattformen Wirklichkeit geworden sind.",
      crudeType: "E-Commerce und Merchandising",
      crudeCopy: "Eine eigenständige Merchandise-Marke mit Onlineshop, die Kollektionen, individuelle Designs und eine klare Identität in einem Einkaufserlebnis zusammenbringt.",
      crudeFeature1: "Onlineshop",
      crudeFeature2: "Individuelles Merch",
      crudeFeature3: "Marke und Design",
      crudeVisit: "Crude City entdecken",
      ticketType: "Events und Ticketing",
      ticketCopy: "Events entdecken, Tickets online kaufen und Veranstaltungen organisieren, auf einer Plattform. Ein verbundenes Erlebnis von der Eventsuche bis zum Kauf und Einlass.",
      ticketFeature1: "Events entdecken",
      ticketFeature2: "Online-Ticketing",
      ticketFeature3: "Veranstalter-Tools",
      ticketVisit: "The Ticket Bunker entdecken",
      projectCta: "Etwas Eigenes entwickeln",
      projectsNote: "Hast du ein Unternehmen, eine Marke oder eine Plattform im Kopf? Lass uns besprechen, was sie leisten soll.",
      homeAppTitle: "TicketBunker-Apps",
      ticketAppLabel: "Tickets",
      organiserAppLabel: "Veranstalter",
      appSuiteLink: "Alle Apps entdecken",
    },
    remote: {
      title: "Musikproduktion, Lernen und Produzieren und Remixe",
      lead: "Arbeite direkt mit Steve „Lofty“ Liddle, wo auch immer du Musik machst.",
      lessonMode: "Live über Zoom",
      lessonCopy: "Bring deine Musik in einer privaten Sitzung mit Lofty und Bildschirmfreigabe voran. Lerne Arrangement, Drum-Programmierung, Sounddesign oder Mixing in Cubase oder Logic. Bring einen unfertigen Track mit oder fange bei null an.",
      lessonBrief: "Sag uns, welche DAW du nutzt, wie viel Erfahrung du hast und was du lernen möchtest. Termin und Preis stimmen wir per E-Mail ab.",
      lessonCta: "Lernen und Produzieren entdecken",
      productionCopy: "Schick ein Demo, eine Sprachnotiz oder einen unfertigen Track. Lofty entwickelt aus deiner Idee einen Track oder hilft dir, das Arrangement und die Produktion fertigzustellen.",
      productionBrief: "Schick einen privaten Link, ein paar Referenzen und deinen Zeitplan. Wir stimmen Arbeit, Lieferumfang und Preis vorab mit dir ab.",
      productionCta: "Deine Produktion besprechen",
      orderTitle: "Produktion eines eigenen Songs bestellen",
      orderCopy: "Wähle Ratenzahlung oder bezahle den vollen Betrag. Lofty meldet sich per E-Mail, um dein Projekt zu besprechen und die Online-Termine zu vereinbaren.",
      orderAudio: "Lade vorhandene Demos, Referenzen und Gesangsaufnahmen im Kundenbereich hoch.",
      remixCopy: "Beauftrage Lofty mit einem Remix für deinen Release. Schick den Originaltrack, die verfügbaren Einzelspuren und ein paar Referenzen für den gewünschten Sound.",
      remixBrief: "Nenne uns den geplanten Veröffentlichungstermin und die gewünschten Versionen, damit wir einen Preis anbieten können.",
      remixCta: "Angebot für einen Remix anfragen",
      listen: "Lofty auf Spotify hören",
      contact: "Schreib uns per E-Mail oder WhatsApp für einen Unterrichtstermin oder ein Projekt. Mixing und Mastering kannst du direkt online bestellen.",
    },
  },
};

const bookingLabels = {
  en: { notes: 'Project notes / references', promo: 'VIP discount code (optional)', termsLink: 'Terms', date: 'Date', time: 'Start time',
    pricesLoading: 'Loading services…', chooseDate: 'Choose a date first', checkingTimes: 'Checking availability…', chooseTime: 'Choose a time', noTimes: 'No times available' },
  pt: { notes: 'Notas e referências do projeto', promo: 'Código VIP (opcional)', termsLink: 'Termos', date: 'Data', time: 'Hora de início',
    pricesLoading: 'A carregar serviços…', chooseDate: 'Escolha primeiro uma data', checkingTimes: 'A verificar disponibilidade…', chooseTime: 'Escolha uma hora', noTimes: 'Não há horários disponíveis' },
  fr: { notes: 'Notes et références du projet', promo: 'Code VIP (facultatif)', termsLink: 'Conditions', date: 'Date', time: 'Heure de début',
    pricesLoading: 'Chargement des prestations…', chooseDate: 'Choisissez d’abord une date', checkingTimes: 'Vérification des disponibilités…', chooseTime: 'Choisissez une heure', noTimes: 'Aucun créneau disponible' },
  de: { notes: 'Projektnotizen und Referenzen', promo: 'VIP-Rabattcode (optional)', termsLink: 'Bedingungen', service: 'Leistung', name: 'Vollständiger Name',
    email: 'E-Mail', phone: 'Telefon', nif: 'Steuernummer', terms: 'Ich akzeptiere die Buchungsbedingungen.', total: 'Gesamtbetrag', due: 'Jetzt fällig',
    pay: 'Weiter zur sicheren Zahlung', loading: 'Sichere Zahlung wird geöffnet…', invalid: 'Bitte fülle alle Pflichtfelder aus.', unavailable: 'Derzeit sind keine Angebote verfügbar.', pricesLoading: 'Angebote werden geladen…' },
};

const sessionNames = [
  {id:"mix-12",group:"mixing",price:125,deposit:125,noSlot:true,fullPayment:true,names:{en:"Mixing · up to 12 channels",pt:"Mistura · até 12 canais",fr:"Mixage · jusqu’à 12 pistes",de:"Mixing · bis 12 Kanäle"}},
  {id:"mix-24",group:"mixing",price:185,deposit:185,noSlot:true,fullPayment:true,names:{en:"Mixing · up to 24 channels",pt:"Mistura · até 24 canais",fr:"Mixage · jusqu’à 24 pistes",de:"Mixing · bis 24 Kanäle"}},
  {id:"mix-48",group:"mixing",price:270,deposit:270,noSlot:true,fullPayment:true,names:{en:"Mixing · up to 48 channels",pt:"Mistura · até 48 canais",fr:"Mixage · jusqu’à 48 pistes",de:"Mixing · bis 48 Kanäle"}},
  {id:"master",group:"mixing",price:75,deposit:75,noSlot:true,fullPayment:true,names:{en:"Mastering",pt:"Masterização",fr:"Mastering",de:"Mastering"}},
  {id:"mixmaster-12",group:"mixing",price:185,deposit:185,noSlot:true,fullPayment:true,names:{en:"Mix + master · up to 12 channels",pt:"Mistura + master · até 12 canais",fr:"Mix + master · jusqu’à 12 pistes",de:"Mix + Master · bis 12 Kanäle"}},
  {id:"mixmaster-24",group:"mixing",price:245,deposit:245,noSlot:true,fullPayment:true,names:{en:"Mix + master · up to 24 channels",pt:"Mistura + master · até 24 canais",fr:"Mix + master · jusqu’à 24 pistes",de:"Mix + Master · bis 24 Kanäle"}},
  {id:"mixmaster-48",group:"mixing",price:335,deposit:335,noSlot:true,fullPayment:true,names:{en:"Mix + master · up to 48 channels",pt:"Mistura + master · até 48 canais",fr:"Mix + master · jusqu’à 48 pistes",de:"Mix + Master · bis 48 Kanäle"}},
  {id:"production",names:{en:"Original song production · Payment plan",pt:"Produção de música original · Pagamento faseado",fr:"Production d’un titre original · Paiement échelonné",de:"Produktion eines eigenen Songs · Ratenzahlung"}},
  {id:"production-upfront",names:{en:"Original song production · Pay in full",pt:"Produção de música original · Pagamento integral",fr:"Production d’un titre original · Paiement intégral",de:"Produktion eines eigenen Songs · Vollständige Zahlung"}},
];

const form = document.querySelector('#booking-form');
const serviceSelect = form?.elements.service;
const submit = form?.querySelector('button[type=submit]');
const formStatus = document.querySelector('#form-status');
const dateInput = form?.elements.date;
const timeSelect = form?.elements.time;
const serviceGroup = document.body.dataset.servicePage || 'mixing';
const requestedService = new URLSearchParams(location.search).get('service');
let sessions = serviceGroup === 'mixing' ? sessionNames.filter(item => item.group === 'mixing') : [];
let currentLanguage = 'en';
let pricesLoaded = false;
let checkoutPending = false;
let availabilityRequest;
let promoTimer;
let promoSequence = 0;
let supabaseSdkPromise;
let bookingClientPromise;

function getText(key) {
  const [section, label] = key.split('.');
  if (section === 'form') {
    return translations[currentLanguage].form?.[label] ?? bookingLabels[currentLanguage]?.[label]
      ?? translations.en.form[label] ?? bookingLabels.en[label];
  }
  return translations[currentLanguage]?.[section]?.[label] ?? translations.en[section]?.[label];
}

function applyLanguage(language) {
  const supported = [...document.querySelectorAll('.lang')].map(button => button.dataset.lang);
  currentLanguage = supported.includes(language) ? language : 'en';
  document.documentElement.lang = currentLanguage;
  document.querySelectorAll('[data-i18n]').forEach(element => {
    const value = getText(element.dataset.i18n);
    if (value) element.textContent = value;
  });
  document.querySelectorAll('.lang').forEach(button => {
    const active = button.dataset.lang === currentLanguage;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  if (form) renderServices();
}

function renderServices(selected = serviceSelect.value || requestedService) {
  const available = sessions.filter(item => item.enabled !== false);
  const options = available.map(item => new Option(
    `${item.names?.[currentLanguage] || item.name} — €${item.price}`, item.id
  ));
  const emptyMessage = pricesLoaded ? 'form.unavailable' : 'form.pricesLoading';
  serviceSelect.replaceChildren(...(options.length ? options : [new Option(getText(emptyMessage), '')]));
  if (available.some(item => item.id === selected)) serviceSelect.value = selected;
  updateTotals();
}

function updateTotals() {
  const item = sessions.find(entry => entry.id === serviceSelect.value && entry.enabled !== false);
  document.querySelector('#session-total').textContent = item ? `€${item.price}` : '—';
  document.querySelector('#deposit-total').textContent = item ? `€${item.deposit}` : '—';
  submit.disabled = !pricesLoaded || !item || checkoutPending || Boolean(dateInput && !timeSelect.value);
  schedulePromoQuote();
}

async function loadAvailability() {
  availabilityRequest?.abort();
  const controller = new AbortController();
  availabilityRequest = controller;
  timeSelect.replaceChildren(new Option(getText('form.chooseDate'), ''));
  timeSelect.disabled = true;
  updateTotals();
  if (!dateInput.value || !serviceSelect.value || !pricesLoaded) return;
  timeSelect.options[0].textContent = getText('form.checkingTimes');
  try {
    const query = new URLSearchParams({ date: dateInput.value, service: serviceSelect.value });
    const response = await fetch('/api/availability?' + query, { signal: controller.signal });
    if (!response.ok) throw new Error('Availability is temporarily unavailable');
    const { slots } = await response.json();
    if (controller.signal.aborted) return;
    timeSelect.options[0].textContent = getText(slots.length ? 'form.chooseTime' : 'form.noTimes');
    for (const time of slots) timeSelect.add(new Option(time, time));
    timeSelect.disabled = !slots.length;
  } catch (error) {
    if (!controller.signal.aborted) timeSelect.options[0].textContent = error.message;
  }
}

function loadSupabaseSdk() {
  if (window.supabase) return Promise.resolve();
  if (!supabaseSdkPromise) {
    supabaseSdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      script.onload = resolve;
      script.onerror = () => {
        supabaseSdkPromise = null;
        reject(new Error('Unable to load booking sign-in'));
      };
      document.head.append(script);
    });
  }
  return supabaseSdkPromise;
}

async function bookingSession() {
  bookingClientPromise ||= (async () => {
    await loadSupabaseSdk();
    const response = await fetch('/api/supabase-config');
    const cfg = await response.json();
    if (!response.ok || !cfg.url || !cfg.key) throw new Error('Booking sign-in is temporarily unavailable');
    return window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true } });
  })().catch(error => {
    bookingClientPromise = null;
    throw error;
  });
  const auth = await bookingClientPromise;
  const { data: { session } } = await auth.auth.getSession();
  return session?.user?.email_confirmed_at && session.user.email ? session : null;
}

async function bookingBearer() {
  return (await bookingSession())?.access_token || '';
}

async function showSignedInBooking() {
  const fields = document.querySelector('#authenticated-booking');
  const gate = document.querySelector('#booking-account');
  let session;
  try {
    session = await bookingSession();
  } catch {
    return;
  }
  if (!session) return;
  form.elements.email.value = session.user.email;
  form.elements.email.readOnly = true;
  if (fields) fields.hidden = false;
  if (gate) gate.hidden = true;
}

function schedulePromoQuote() {
  clearTimeout(promoTimer);
  const code = form.elements.promoCode.value.trim();
  const sequence = ++promoSequence;
  const status = document.querySelector('#promoStatus');
  status.textContent = '';
  if (!code || !serviceSelect.value || !pricesLoaded) return;
  promoTimer = setTimeout(async () => {
    status.textContent = 'Checking VIP code…';
    try {
      const bearer = await bookingBearer().catch(() => '');
      const response = await fetch('/api/discount-quote', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) },
        body: JSON.stringify({ service: serviceSelect.value, email: form.elements.email.value, code }),
      });
      const data = await response.json();
      if (sequence !== promoSequence) return;
      if (!response.ok) throw new Error(data.error || 'Code not available');
      document.querySelector('#session-total').textContent = `€${Number(data.total).toFixed(2)}`;
      document.querySelector('#deposit-total').textContent = `€${Number(data.due).toFixed(2)}`;
      status.textContent = `${data.code} applied · €${Number(data.discount).toFixed(2)} off the order total.`;
    } catch (error) {
      if (sequence === promoSequence) status.textContent = error.message;
    }
  }, 350);
}

async function loadLiveServices() {
  try {
    const response = await fetch('/api/services', { cache: 'no-store' });
    if (!response.ok) throw new Error('Service prices are temporarily unavailable');
    const { services } = await response.json();
    sessions = services.filter(item => item.group === serviceGroup).map(item => ({
      ...item, names: sessionNames.find(label => label.id === item.id)?.names,
    }));
    for (const card of document.querySelectorAll('[data-mix-card]')) {
      const item = sessions.find(entry => entry.id === card.dataset.mixCard);
      card.hidden = item?.enabled !== true;
      const price = card.querySelector('[data-mix-price]');
      if (item && price) price.textContent = `€${Number(item.price).toLocaleString('en-GB', { maximumFractionDigits: 2 })}`;
    }
    pricesLoaded = true;
    renderServices();
    if (dateInput?.value) loadAvailability();
  } catch (error) {
    if (!sessions.length) serviceSelect.options[0].textContent = getText('form.unavailable');
    formStatus.textContent = error.message;
  }
}

async function loadGoogleReviews() {
  const list = document.querySelector('#reviewHighlights');
  if (!list) return;
  try {
    const response = await fetch('/api/google-reviews');
    if (!response.ok) return;
    const data = await response.json();
    if (!data.configured) return;
    if (data.rating != null && Number.isFinite(Number(data.rating))) {
      document.querySelector('#googleRating').textContent = `${Number(data.rating).toFixed(1)} ★`;
    }
    if (data.reviewCount != null && Number.isFinite(Number(data.reviewCount))) {
      document.querySelector('#googleReviewCount').textContent = `${data.reviewCount} Google reviews`;
    }
    const reviews = data.reviews.filter(review => !/\b(?:the\s+)?hub[\s-]+(?:culture|academy)\b|\bthehubculture\b/i.test(review.text));
    if (!reviews.length) return;
    for (const review of reviews) {
      const card = document.createElement('article');
      card.className = 'review-card';
      const stars = document.createElement('span');
      stars.className = 'stars';
      stars.setAttribute('aria-label', '5 out of 5 stars');
      stars.textContent = '★★★★★';
      const quote = document.createElement('p');
      quote.textContent = review.text;
      const footer = document.createElement('footer');
      footer.textContent = `${review.author} · Google review`;
      card.append(stars, quote, footer);
      list.append(card);
    }
    list.hidden = false;
  } catch {
    // The link to SoundBunker's Google reviews remains available.
  }
}

document.querySelectorAll('.lang').forEach(button => button.addEventListener('click', () => {
  localStorage.setItem('sb-language', button.dataset.lang);
  applyLanguage(button.dataset.lang);
}));
const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();
applyLanguage(localStorage.getItem('sb-language') || navigator.language.slice(0, 2));
loadGoogleReviews();

if (form) {
  document.querySelectorAll('[data-service]').forEach(link =>
    link.addEventListener('click', () => renderServices(link.dataset.service))
  );
  serviceSelect.addEventListener('change', dateInput ? loadAvailability : updateTotals);
  if (dateInput) {
    dateInput.min = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon' }).format(new Date());
    dateInput.addEventListener('change', loadAvailability);
    timeSelect.addEventListener('change', updateTotals);
  }
  form.elements.promoCode.addEventListener('input', updateTotals);
  form.elements.email.addEventListener('change', updateTotals);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    if (!form.reportValidity()) {
      formStatus.textContent = getText('form.invalid');
      return;
    }
    checkoutPending = true;
    submit.disabled = true;
    formStatus.textContent = getText('form.loading');
    const payload = Object.fromEntries(new FormData(form));
    payload.language = currentLanguage;
    if(serviceGroup==='tuition'){const projectId=sessionStorage.getItem('sb-tuition-project');if(projectId)payload.tuitionProjectId=projectId;}
    try {
      const bearer = await bookingBearer();
      if (!bearer) {
        const signIn = document.querySelector('#booking-account a');
        if (signIn) { location.assign(signIn.href); return; }
        throw new Error('Sign in to your client account before booking');
      }
      const response = await fetch('/api/create-checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error || getText('form.error'));
      location.assign(data.url);
    } catch (error) {
      checkoutPending = false;
      updateTotals();
      formStatus.textContent = error.message || getText('form.error');
    }
  });
  showSignedInBooking();
  loadLiveServices();
}
