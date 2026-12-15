(()=>{if(document.querySelector('script[data-sb-consent-loader]'))return;const l=document.createElement('link');l.rel='stylesheet';l.href='/consent-tracking.css';document.head.append(l);const s=document.createElement('script');s.src='/consent-tracking.js';s.defer=true;s.dataset.sbConsentLoader='1';document.head.append(s)})();
const translations = {
  en: {
    home: {
      privateEyebrow: "A private recording & creative studio",
      privateHeroLineOne: "Behind",
      privateHeroLineTwo: "closed doors.",
      heroLineOne: "Create without",
      heroLineTwo: "compromise.",
      doorBandCopy: "A private studio, sealed off from the noise. Step through the door and the only thing that matters is the work.",
      heroWideEyebrow: "Audio · Media · Web & apps",
      heroWideCopy: "Sound, film, websites and apps, made with total focus. A private creative studio for artists, brands and projects with something to say.",
      mediaEyebrow: "Audio & digital media",
      mediaTitle: "More than a studio.",
      mediaLead: "Sound and media for artists, brands, broadcasters and events. Recorded in the bunker, on location or online.",
      ops1: "Audio branding & jingles",
      ops1Copy: "Station IDs, adverts and a sound that belongs to your brand.",
      ops2: "Podcasts & spoken word",
      ops2Copy: "Planned, recorded and produced, wherever your guests are.",
      ops3: "Film & location content",
      ops3Copy: "Film and audio captured on location across Portugal.",
      ops4: "Event filming & DJ",
      ops4Copy: "Live performances, events and DJ services.",
      ops5: "Voice-over & vocals",
      ops5Copy: "Clean, directed voice and vocal recording.",
      ops6: "Online mixing & mastering",
      ops6Copy: "Send your stems. Get a finished, release-ready track.",
      digitalEyebrow: "Web · Apps · Software",
      digitalTitle: "We don’t just record it. We build it.",
      digitalLead: "Websites, mobile apps, online stores and audio software, designed and engineered in-house. The team behind your sound builds the platforms around it.",
      digitalTbCopy: "An event discovery website plus fan, organiser and door-scanner apps, built and run by SoundBunker.",
      digitalCcCopy: "An online fashion store with its own custom design studio and print-on-demand fulfilment.",
      digitalSwCopy: "Synthesisers, samplers and effects for Mac and Windows, with licensing built in.",
      digitalConnectCopy: "A desktop app for writing and recording together remotely. In private beta.",
      digitalHelpTitle: "Have a platform in mind?",
      digitalHelpCopy: "Websites, apps, stores and client portals, from first sketch to launch.",
      digitalCta: "Build your website or app",
      intelEyebrow: "Area of operations · Golden Triangle, Algarve",
      intelTitle: "Studio situated in an undisclosed location in the Golden Triangle.",
      intelCopy: "Somewhere inside the Algarve’s Golden Triangle. Coordinates are shared only with confirmed clients. Everyone else just hears the results.",
      sessionEyebrow: "SoundBunker Connect",
      sessionTitle: "Your studio. Connected.",
      sessionCopy: "A private room for writing, producing and recording together. Meet face to face, share ideas and keep the track in one place. Connect sessions are arranged by invitation during the private beta.",
      sessionDuration: "Private beta",
      sessionVat: "By invitation",
      sessionCta: "Explore a Connect session",
      privateHeroCopy: "Exceptional sound. Total focus. A private space for artists and projects with something to say.",
      privateEnquiry: "Enquire privately",
      exploreStudio: "Explore the studio",
      privateAppointment: "By invitation. By appointment.",
      selectedWorkFor: "Selected clients & productions",
      privateCaption: "The Algarve. The rest is by introduction.",
      privateDoorLabel: "Behind the bunker door",
      privateDoorTitle: "Built for focus.",
      privateDoorLead: "A private studio. A considered approach. Nothing between you and the work.",
      privateDoorCopy: "Recording, production, mixing and mastering, shaped around your music. Work remotely or join a private studio session by appointment in the heart of the Golden Triangle.",
      privateDoorNote: "The studio location is shared directly with confirmed clients. Private projects begin with a conversation.",
      requestIntroduction: "Request an invitation",
      workEyebrow: "From the SoundBunker world",
      workTitle: "Independent ideas. Beyond the studio.",
      workCopy: "Music, merchandise and platforms from the SoundBunker world.",
      workMusicLabel: "Music & releases",
      workMusicTitle: "A sound of our own.",
      workMusicCopy: "Production, sound design and independent releases. Explore the label and listen to the releases.",
      listenWork: "Listen on Spotify",
      exploreLabel: "Record label",
      workCrudeCopy: "Original collections, custom merchandise and an independent attitude. Brand, design and e-commerce in one place.",
      exploreCrude: "Explore Crude City",
      sbCollection: "SoundBunker collection",
      workTicketCopy: "Event discovery, ticketing and organiser tools, brought together in our own digital platform.",
      platformWork: "Platform & app design",
      processEyebrow: "A considered way of working",
      processTitle: "Personal from the first conversation.",
      processFirst: "Shape the brief.",
      processFirstCopy: "Share your idea, references and ambitions. We agree the scope, schedule and quote before work begins.",
      processSecond: "Create together.",
      processSecondCopy: "Work directly with SoundBunker, remotely, on location or in a private studio session. Develop the details that make it yours.",
      processThird: "Finish with purpose.",
      processThirdCopy: "Review and refine the work, then receive the final files or launch-ready experience agreed in your brief.",
      toolsEyebrow: "Built for the way you create",
      toolsTitle: "Inside the creative toolkit.",
      toolsSoundTitle: "Your sound. Fully armed.",
      toolsSoundCopy: "Synthesizers, sampling tools and effects with a military edge. Start with Armoury: 11 free FX plug-ins.",
      exploreSoftware: "Explore the software",
      getArmoury: "Get Armoury free",
      toolsConnectTitle: "Distance is no barrier.",
      toolsConnectCopy: "Our remote production platform for producers, singers and writers. Follow its development and hear when it’s ready.",
      furtherLearnLabel: "One to one",
      furtherLearnTitle: "Learn as you create.",
      furtherLearnCopy: "Make your next track with SoundBunker.",
      furtherLocationLabel: "On location",
      furtherLocationTitle: "Your setting. Our studio.",
      furtherLocationCopy: "Podcasts, film and exceptional audio.",
      furtherRetreatLabel: "Algarve Music Retreats",
      furtherRetreatTitle: "Find your creative escape.",
      furtherRetreatCopy: "Discover the retreat collaboration.",
      contactPrivateLabel: "The next conversation",
      contactPrivateTitle: "The right project. The right place.",
      contactPrivateCopy: "Tell us what you’re making. Private sessions begin with an introduction, a shared vision and a conversation.",
      contactPrivateNote: "Almancil · Algarve, Portugal. Working worldwide. Private sessions by appointment.",
      newsletterPrivateLabel: "Occasionally, from inside the bunker",
      newsletterPrivateTitle: "Stay in the know.",
      newsletterPrivateCopy: "New releases, creative projects and Connect updates.",
      pathsEyebrow: "SoundBunker services",
      pathsTitle: "Make something that matters.",
      pathsLead: "Find your space. Choose your direction.",
      pathMusicLabel: "Music & audio",
      pathMusicTitle: "Record, produce or finish your track.",
      pathRemoteLabel: "Remote & on location",
      pathRemoteTitle: "Work together, wherever you are.",
      pathDigitalLabel: "Digital & creative",
      pathDigitalTitle: "Build your next creative platform.",
      pathVocalsTitle: "Record vocals",
      pathVocalsCopy: "Private vocal and voice-over recording, by appointment and built around your performance.",
      pathVocalsCta: "Discuss a vocal session",
      pathProductionTitle: "Produce a track",
      pathProductionCopy: "Bring an idea or demo and build a track with SoundBunker.",
      pathProductionCta: "Start your track",
      pathMixingTitle: "Mixing",
      pathMixingCopy: "Send your stems for a detailed mix that serves the song.",
      pathMixingCta: "Choose your mix",
      pathMasteringTitle: "Mastering",
      pathMasteringCopy: "Give your finished mix its final polish and release files.",
      pathMasteringCta: "Order mastering",
      pathRemoteSessionTitle: "Connect sessions",
      pathRemoteSessionCopy: "Explore a private remote room for your next writing or production session.",
      pathRemoteSessionCta: "Inside Connect",
      pathLearnTitle: "Learn & Produce",
      pathLearnCopy: "Make a track together and understand the decisions behind it.",
      pathLearnCta: "Make and learn",
      pathPodcastTitle: "Podcasts & film",
      pathPodcastCopy: "Conversations and content, recorded online or in a beautiful location.",
      pathPodcastCta: "Plan your recording",
      pathEventTitle: "Event filming & DJ",
      pathEventCopy: "Film your event, capture a live performance or book DJ services.",
      pathEventCta: "Plan your event",
      pathWebTitle: "Website & app design",
      pathWebCopy: "Websites, apps and client portals built around your audience and goals.",
      pathWebCta: "Build your website or app",
      pathJingleTitle: "Radio jingles & audio branding",
      pathJingleCopy: "Jingles, station IDs, adverts and a distinctive sound for your brand.",
      pathJingleCta: "Brief your sound",
      pathPlatformTitle: "Merchandise & ticketing",
      pathPlatformCopy: "Explore Crude City and TicketBunker, or discuss your own platform.",
      pathPlatformCta: "Explore the SoundBunker family",
      pathsHelpTitle: "Not sure where to start?",
      pathsHelpCopy: "Tell us what you have in mind. We’ll help shape the brief.",
      pathsHelpCta: "Discuss your project",
      connectStatus: "Coming soon",
      connectTitle: "Create together. Wherever you are.",
      connectCopy: "A new, easy-to-use remote production platform for producers, singers and writers to collaborate worldwide. Bring your creative team together, wherever home happens to be.",
      connectProducers: "Producers",
      connectSingers: "Singers",
      connectWriters: "Writers",
      connectUpdates: "Get launch updates",
      connectRemote: "Explore remote sessions",

      crudeAdTitle: "Wear your attitude.",
      ticketAdTitle: "Book it. Head out.",

      awardsEyebrow: "Algarve Business Awards",
      awardsTitle: "Four wins. Three years.",
      awardsCopy: "Award winners in 2024, 2025 and 2026. Independent creative work, recognised for innovation and business excellence in the Algarve.",

      moveTitle: "SoundBunker, wherever you are.",
      moveCopy: "Based in Almancil, in the heart of the Golden Triangle. Remote worldwide. On location across the Algarve.",
      heroEyebrow: "SoundBunker · Sound, screen & digital",
      heroTitle: "Create without compromise.",
      heroCopy: "Recording, production, mixing and mastering. Websites, apps and creative platforms. Podcasts, film and events — delivered remotely, on location or by private appointment in the Golden Triangle.",
      explore: "Explore services",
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
      introCopy: "SoundBunker brings sound, film and digital design together. Work with us on a record, a website, an app or a creative platform, with remote collaboration and selected private studio sessions.",
      serviceEyebrow: "SoundBunker services",
      serviceTitle: "What do you want to create?",
      mixingCopy: "Send your stems or stereo mix and get release-ready audio back through your client area.",
      mixLink: "See prices and order",
      tuitionCopy: "Make your own music with SoundBunker. Learn sound selection, synthesis, arrangement and mixing as you build a real track together.",
      tuitionLink: "Explore Learn & Produce",
      production: "Production & remixes",
      productionCopy: "Turn a demo, voice note or unfinished idea into a finished production, or commission a bespoke remix.",
      productionLink: "Explore production & remixes",
      remixes: "Remixes",
      remixCopy: "Commission a bespoke remix built around your track, reference sounds and release plans.",
      remixLink: "Explore remixes",
      packageTitle: "Your idea. Your sound. Your release.",
      packageCopy: "Bring a bare idea, a demo or a track that needs a new direction. Work with SoundBunker online on the arrangement, sound design and production, or send stems for a remix.",
      planTitle: "Tell us what you’re making.",
      planCopy: "Share a demo, a couple of references and your target release date. Choose a production package or get in touch about a custom brief.",
      lessonTitle: "Make music. Learn as you create.",
      lessonCopy: "Bring a track, a loop or a sound you love. Work one to one with SoundBunker online, develop your own production and understand the decisions behind it, from the first idea to the final mix.",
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
      eventsCopy: "Capture the atmosphere and soundtrack the occasion. Discuss filming, live audio and DJ services for your event.",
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
      startProject: "Start a project",
      audioShortcut: "Music & audio",
      digital: "Website & app design",
      digitalCopy: "Distinctive websites, useful apps and digital experiences. From the first idea and visual design to a working platform built around your audience.",
      digitalLink: "Create your website or app",
      platforms: "Merch, ticketing & digital platforms",
      platformsCopy: "Bring your brand or event online with merchandise, ecommerce and ticketing. Connect the creative work with a platform that helps people take part.",
      platformsLink: "Discuss your platform",
      digitalGroup: "Websites, apps & digital services",
      audioGroup: "Music, audio & on location",
      projectsEyebrow: "Our brands",
      projectsTitle: "The SoundBunker family",
      projectsCopy: "SoundBunker is home to Crude City and The Ticket Bunker. One creative family for music, media, digital experiences, merchandise and events.",
      crudeType: "Ecommerce & merchandise",
      crudeCopy: "Our merchandise brand brings original collections, custom designs and creative identity together. Shop clothing, accessories and merch from the SoundBunker family.",
      crudeFeature1: "Online store",
      crudeFeature2: "Custom merchandise",
      crudeFeature3: "Brand & design",
      crudeVisit: "Shop Crude City",
      ticketType: "Events & ticketing",
      ticketCopy: "Our event discovery and ticketing brand. Explore online tickets, organiser tools and the TicketBunker app suite ahead of its January 2027 launch.",
      ticketFeature1: "Event discovery",
      ticketFeature2: "Online ticketing",
      ticketFeature3: "Organiser tools",
      ticketVisit: "Explore TicketBunker",
      projectCta: "Start a SoundBunker project",
      projectsNote: "SoundBunker creates the sound, film and digital experiences. Our family brands bring merchandise and events into the same creative world.",
      homeAppTitle: "TicketBunker apps",
      ticketAppLabel: "Tickets",
      organiserAppLabel: "Organisers",
      appSuiteLink: "Explore the full app suite",
      brandOwner: "A SoundBunker brand",
      ticketLaunch: "Launching January 2027",
      podcastShortcut: "Podcasts & film",
      ticketPromoTitle: "Find your next night out.",
      ticketPromoCopy: "Explore SoundBunker’s event discovery and ticketing brand ahead of its January 2027 launch, with dedicated apps for audiences, organisers and door teams.",
      ticketOrganisers: "For organisers",
    },
    remote: {
      orderTitle: "Order original song production",
      title: "Music production, Learn & Produce & remixes",
      lead: "Work directly with SoundBunker, wherever you make music.",
      lessonMode: "Live over Zoom",
      lessonCopy: "Make progress on your own music in a private screen-sharing session with SoundBunker. Learn arrangement, drum programming, sound design or mixing in Cubase or Logic. Bring an unfinished track or start from scratch.",
      lessonBrief: "Tell us which DAW you use, where you’re at and what you want to learn. We’ll agree a time and price by email.",
      lessonCta: "Explore Learn & Produce",
      productionCopy: "Send a demo, a voice note or a work in progress. We can build a track around your idea or help finish the arrangement and production you’ve already started.",
      productionBrief: "Send a private link, a couple of references and your deadline. We’ll agree the work, deliverables and price before starting.",
      productionCta: "Discuss your production",
      remixCopy: "Commission a bespoke remix for your release. Send the original track, available stems and a few references for the sound you want.",
      remixBrief: "Tell us your release schedule and what versions you need so we can quote for the brief.",
      remixCta: "Request a remix quote",
      listen: "Listen to Lofty on Spotify",
      orderCopy: "Choose the payment plan or pay in full. The studio will get in touch by email to go through your brief and arrange the remote sessions.",
      orderAudio: "Upload any demos, references and vocal takes you already have through the client area.",
      contact: "Email or WhatsApp to arrange a lesson or discuss a project. For mixing and mastering, you can order online.",
    },
    form: { service: "Service", name: "Full name", email: "Email", phone: "Phone", nif: "NIF / tax number", terms: "I accept the booking terms.", total: "Order total", due: "Due now", pay: "Continue to secure payment", loading: "Opening secure payment…", invalid: "Please complete the required fields.", error: "Payment could not be opened. Please try again.", unavailable: "No services are currently available." },
  },
  pt: {
    home: {
      privateEyebrow: "Um estúdio privado de gravação e criação",
      privateHeroLineOne: "De portas",
      privateHeroLineTwo: "fechadas.",
      heroLineOne: "Crie sem",
      heroLineTwo: "concessões.",
      doorBandCopy: "Um estúdio privado, longe do ruído. Do outro lado da porta, só o trabalho importa.",
      heroWideEyebrow: "Áudio · Media · Web e apps",
      heroWideCopy: "Som, vídeo, websites e apps, feitos com total concentração. Um estúdio criativo privado para artistas, marcas e projetos com algo a dizer.",
      mediaEyebrow: "Áudio e media digital",
      mediaTitle: "Mais do que um estúdio.",
      mediaLead: "Som e media para artistas, marcas, rádios e eventos. Gravado no bunker, no local ou online.",
      ops1: "Identidade sonora e jingles",
      ops1Copy: "Identificativos de rádio, anúncios e um som que pertence à sua marca.",
      ops2: "Podcasts e voz falada",
      ops2Copy: "Planeados, gravados e produzidos, onde quer que estejam os convidados.",
      ops3: "Vídeo e conteúdo no local",
      ops3Copy: "Vídeo e áudio captados no local, em todo o Portugal.",
      ops4: "Filmagem de eventos e DJ",
      ops4Copy: "Atuações ao vivo, eventos e serviços de DJ.",
      ops5: "Locução e voz",
      ops5Copy: "Gravação de voz e locução limpa e dirigida.",
      ops6: "Mistura e masterização online",
      ops6Copy: "Envie as suas pistas. Receba uma faixa pronta a lançar.",
      digitalEyebrow: "Web · Apps · Software",
      digitalTitle: "Não só gravamos. Também construímos.",
      digitalLead: "Websites, apps móveis, lojas online e software de áudio, desenhados e desenvolvidos internamente. A equipa por trás do seu som constrói as plataformas à sua volta.",
      digitalTbCopy: "Um website de descoberta de eventos e apps para fãs, organizadores e controlo de entradas, criados e geridos pela SoundBunker.",
      digitalCcCopy: "Uma loja de moda online com estúdio de design personalizado e produção por encomenda.",
      digitalSwCopy: "Sintetizadores, samplers e efeitos para Mac e Windows, com licenciamento integrado.",
      digitalConnectCopy: "Uma app de computador para escrever e gravar em conjunto à distância. Em beta privada.",
      digitalHelpTitle: "Tem uma plataforma em mente?",
      digitalHelpCopy: "Websites, apps, lojas e portais de clientes, do primeiro esboço ao lançamento.",
      digitalCta: "Criar o seu website ou app",
      intelEyebrow: "Área de operações · Triângulo Dourado, Algarve",
      intelTitle: "Estúdio situado num local não revelado no Triângulo Dourado.",
      intelCopy: "Algures no Triângulo Dourado do Algarve. As coordenadas são partilhadas apenas com clientes confirmados. Os restantes só ouvem os resultados.",
      sessionEyebrow: "SoundBunker Connect",
      sessionTitle: "O seu estúdio. Ligado.",
      sessionCopy: "Uma sala privada para compor, produzir e gravar em conjunto. Conversem cara a cara, partilhem ideias e mantenham a faixa num só lugar. Durante a beta privada, as sessões Connect são organizadas por convite.",
      sessionDuration: "Beta privada",
      sessionVat: "Por convite",
      sessionCta: "Conheça uma sessão Connect",
      privateHeroCopy: "Som excecional. Concentração total. Um espaço privado para artistas e projetos com algo a dizer.",
      privateEnquiry: "Contactar em privado",
      exploreStudio: "Descobrir o estúdio",
      privateAppointment: "Por convite. Por marcação.",
      selectedWorkFor: "Clientes e produções em destaque",
      privateCaption: "O Algarve. Os detalhes ficam para a apresentação.",
      privateDoorLabel: "Para lá da porta do bunker",
      privateDoorTitle: "Criado para se concentrar.",
      privateDoorLead: "Um estúdio privado. Uma abordagem cuidada. Nada entre si e o trabalho.",
      privateDoorCopy: "Gravação, produção, mistura e masterização, pensadas para a sua música. Trabalhe à distância ou participe numa sessão privada no estúdio, por marcação, no coração do Triângulo Dourado.",
      privateDoorNote: "A localização do estúdio é partilhada diretamente com os clientes confirmados. Os projetos privados começam com uma conversa.",
      requestIntroduction: "Pedir um convite",
      workEyebrow: "Do universo SoundBunker",
      workTitle: "Ideias independentes. Para além do estúdio.",
      workCopy: "Música, merchandising e plataformas do universo SoundBunker.",
      workMusicLabel: "Música e lançamentos",
      workMusicTitle: "Um som só nosso.",
      workMusicCopy: "Produção, design de som e lançamentos independentes. Descubra a editora ou explore os lançamentos.",
      listenWork: "Ouvir no Spotify",
      exploreLabel: "Editora",
      workCrudeCopy: "Coleções originais, merchandising personalizado e uma atitude independente. Marca, design e comércio eletrónico num só lugar.",
      exploreCrude: "Descobrir a Crude City",
      sbCollection: "Coleção SoundBunker",
      workTicketCopy: "Descoberta de eventos, bilheteira e ferramentas para organizadores, reunidas na nossa própria plataforma digital.",
      platformWork: "Design de plataformas e apps",
      processEyebrow: "Uma forma de trabalhar pensada ao detalhe",
      processTitle: "Pessoal desde a primeira conversa.",
      processFirst: "Definir o projeto.",
      processFirstCopy: "Partilhe a sua ideia, referências e ambições. Acordamos o âmbito, os prazos e o orçamento antes de começar.",
      processSecond: "Criar em conjunto.",
      processSecondCopy: "Trabalhe diretamente com o SoundBunker, à distância, no local ou numa sessão privada em estúdio. Desenvolva os detalhes que tornam o projeto seu.",
      processThird: "Concluir com propósito.",
      processThirdCopy: "Reveja e aperfeiçoe o trabalho. Receba depois os ficheiros finais ou a experiência pronta a lançar, conforme acordado no projeto.",
      toolsEyebrow: "Criado para a sua forma de trabalhar",
      toolsTitle: "As ferramentas da criação.",
      toolsSoundTitle: "O seu som. Totalmente equipado.",
      toolsSoundCopy: "Sintetizadores, ferramentas de sampling e efeitos com inspiração militar. Comece pelo Armoury: 11 plug-ins de efeitos gratuitos.",
      exploreSoftware: "Descobrir o software",
      getArmoury: "Obter o Armoury grátis",
      toolsConnectTitle: "A distância não é barreira.",
      toolsConnectCopy: "A nossa plataforma de produção remota para produtores, cantores e compositores. Acompanhe o desenvolvimento e saiba quando estiver pronta.",
      furtherLearnLabel: "Individual",
      furtherLearnTitle: "Aprenda enquanto cria.",
      furtherLearnCopy: "Faça a sua próxima faixa com o SoundBunker.",
      furtherLocationLabel: "No local",
      furtherLocationTitle: "O seu cenário. O nosso estúdio.",
      furtherLocationCopy: "Podcasts, filme e áudio excecional.",
      furtherRetreatLabel: "Algarve Music Retreats",
      furtherRetreatTitle: "Encontre o seu refúgio criativo.",
      furtherRetreatCopy: "Descubra a colaboração nos retiros.",
      contactPrivateLabel: "A próxima conversa",
      contactPrivateTitle: "O projeto certo. O lugar certo.",
      contactPrivateCopy: "Conte-nos o que está a criar. As sessões privadas começam com uma apresentação, uma visão partilhada e uma conversa.",
      contactPrivateNote: "Almancil · Algarve, Portugal. Trabalhamos para todo o mundo. Sessões privadas por marcação.",
      newsletterPrivateLabel: "De vez em quando, de dentro do bunker",
      newsletterPrivateTitle: "Fique a par.",
      newsletterPrivateCopy: "Novos lançamentos, projetos criativos e novidades do Connect.",
      pathsEyebrow: "Serviços SoundBunker",
      pathsTitle: "Crie algo que importa.",
      pathsLead: "Encontre o seu espaço. Escolha a sua direção.",
      pathMusicLabel: "Música e áudio",
      pathMusicTitle: "Grave, produza ou finalize a sua faixa.",
      pathRemoteLabel: "À distância e no local",
      pathRemoteTitle: "Trabalhe em conjunto, onde quer que esteja.",
      pathDigitalLabel: "Digital e criativo",
      pathDigitalTitle: "Crie a sua próxima plataforma criativa.",
      pathVocalsTitle: "Gravar vozes",
      pathVocalsCopy: "Gravação privada de voz e locução, por marcação e adaptada à sua interpretação.",
      pathVocalsCta: "Falar sobre uma sessão vocal",
      pathProductionTitle: "Produzir uma faixa",
      pathProductionCopy: "Traga uma ideia ou demo e crie uma faixa com o SoundBunker.",
      pathProductionCta: "Começar a sua faixa",
      pathMixingTitle: "Mistura",
      pathMixingCopy: "Envie os seus stems para uma mistura detalhada ao serviço da música.",
      pathMixingCta: "Escolher a mistura",
      pathMasteringTitle: "Masterização",
      pathMasteringCopy: "Dê à mistura final o acabamento e os ficheiros para lançamento.",
      pathMasteringCta: "Pedir masterização",
      pathRemoteSessionTitle: "Sessões Connect",
      pathRemoteSessionCopy: "Explore uma sala privada à distância para a sua próxima sessão de composição ou produção.",
      pathRemoteSessionCta: "Dentro do Connect",
      pathLearnTitle: "Aprender e Produzir",
      pathLearnCopy: "Criem uma faixa em conjunto e compreenda as decisões por trás dela.",
      pathLearnCta: "Criar e aprender",
      pathPodcastTitle: "Podcasts e filme",
      pathPodcastCopy: "Conversas e conteúdos, gravados online ou num belo cenário.",
      pathPodcastCta: "Planear a gravação",
      pathEventTitle: "Filmagem de eventos e DJ",
      pathEventCopy: "Filme o seu evento, grave uma atuação ou contrate serviços de DJ.",
      pathEventCta: "Planear o evento",
      pathWebTitle: "Design de websites e apps",
      pathWebCopy: "Websites, apps e áreas de cliente pensados para o seu público e objetivos.",
      pathWebCta: "Criar o seu website ou app",
      pathJingleTitle: "Jingles de rádio e identidade sonora",
      pathJingleCopy: "Jingles, identificativos de estação, anúncios e um som próprio para a sua marca.",
      pathJingleCta: "Definir o seu som",
      pathPlatformTitle: "Merchandising e bilhética",
      pathPlatformCopy: "Explore Crude City e TicketBunker ou fale connosco sobre a sua plataforma.",
      pathPlatformCta: "Explorar a família SoundBunker",
      pathsHelpTitle: "Não sabe por onde começar?",
      pathsHelpCopy: "Diga-nos o que tem em mente. Ajudamos a definir o projeto.",
      pathsHelpCta: "Falar sobre o projeto",
      connectStatus: "Em breve",
      connectTitle: "Criem juntos. Onde quer que estejam.",
      connectCopy: "Uma nova plataforma de produção remota, fácil de usar, para produtores, cantores e compositores colaborarem em todo o mundo. Junte a sua equipa criativa, onde quer que cada um esteja.",
      connectProducers: "Produtores",
      connectSingers: "Cantores",
      connectWriters: "Compositores",
      connectUpdates: "Receber novidades do lançamento",
      connectRemote: "Explorar sessões remotas",

      crudeAdTitle: "Vista a sua atitude.",
      ticketAdTitle: "Reserve. Saia.",

      awardsEyebrow: "Algarve Business Awards",
      awardsTitle: "Quatro prémios. Três anos.",
      awardsCopy: "Vencedores em 2024, 2025 e 2026. Trabalho criativo independente, desenvolvido com cuidado e reconhecido no Algarve.",

      heroEyebrow: "SoundBunker · Som, imagem e digital",
      heroTitle: "Crie sem concessões.",
      heroCopy: "Produção musical, gravação e masterização. Websites, aplicações e plataformas criativas. Podcasts, vídeo e eventos — online, no local ou por marcação privada no Triângulo Dourado.",
      explore: "Explorar serviços",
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
      tuitionCopy: "Crie a sua música com o SoundBunker. Aprenda seleção de sons, síntese, arranjos e mistura enquanto produzem uma faixa em conjunto.",
      tuitionLink: "Explorar Learn & Produce",
      production: "Produção e remixes",
      productionCopy: "Transforme uma demo, nota de voz ou ideia por terminar numa produção acabada, ou encomende um remix personalizado.",
      productionLink: "Explorar produção e remixes",
      remixes: "Remixes",
      remixCopy: "Encomende um remix personalizado pensado para a sua faixa, as referências e o lançamento.",
      remixLink: "Explorar remixes",
      plugins: "Software e plug-ins",
      shop: "Loja SoundBunker",
      introEyebrow: "Um estúdio criativo independente",
      introTitle: "Da primeira ideia a uma experiência completa.",
      introCopy: "O SoundBunker reúne som, vídeo e design digital. Trabalhe diretamente com o SoundBunker num disco, website, aplicação ou plataforma criativa, com colaboração online e sessões privadas selecionadas em estúdio.",
      serviceEyebrow: "Serviços SoundBunker",
      serviceTitle: "O que pretende criar?",
      packageTitle: "A sua ideia. O seu som. O seu lançamento.",
      packageCopy: "Traga uma ideia, uma demo ou uma faixa que precise de um novo rumo. Trabalhe online com o SoundBunker no arranjo, design de som e produção, ou envie as pistas para um remix.",
      planTitle: "Conte-nos o que está a criar.",
      planCopy: "Partilhe uma demo, algumas referências e a data de lançamento prevista. Escolha um pacote de produção ou contacte-nos sobre um projeto personalizado.",
      lessonTitle: "Faça música. Aprenda ao criar.",
      lessonCopy: "Traga uma faixa, um loop ou um som de que goste. Trabalhe individualmente com o SoundBunker online, desenvolva a sua produção e compreenda as decisões, da primeira ideia à mistura final.",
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
      eventsCopy: "Registe o ambiente e dê música à ocasião. Fale connosco sobre filmagem, áudio ao vivo e serviços de DJ.",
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
      startProject: "Iniciar um projeto",
      audioShortcut: "Música e áudio",
      digital: "Design de websites e aplicações",
      digitalCopy: "Websites distintos, aplicações úteis e experiências digitais. Da primeira ideia e identidade visual a uma plataforma funcional, pensada para o seu público.",
      digitalLink: "Criar o seu website ou aplicação",
      platforms: "Merchandising, bilhética e plataformas",
      platformsCopy: "Leve a sua marca ou evento para o digital com merchandising, comércio online e bilhética. Ligue o trabalho criativo a uma plataforma que aproxima as pessoas.",
      platformsLink: "Falar sobre a sua plataforma",
      digitalGroup: "Websites, aplicações e serviços digitais",
      audioGroup: "Música, áudio e produção no local",
      projectsEyebrow: "As nossas marcas",
      projectsTitle: "A família SoundBunker",
      projectsCopy: "O SoundBunker é a casa da Crude City e do The Ticket Bunker. Uma família criativa para música, media, experiências digitais, merchandising e eventos.",
      crudeType: "Comércio online e merchandising",
      crudeCopy: "A nossa marca de merchandising reúne coleções originais, designs personalizados e identidade criativa. Descubra roupa, acessórios e merchandising da família SoundBunker.",
      crudeFeature1: "Loja online",
      crudeFeature2: "Merchandising personalizado",
      crudeFeature3: "Marca e design",
      crudeVisit: "Comprar na Crude City",
      ticketType: "Eventos e bilhética",
      ticketCopy: "A nossa marca de descoberta de eventos e bilhética. Explore bilhetes online, ferramentas para organizadores e as aplicações TicketBunker antes do lançamento em janeiro de 2027.",
      ticketFeature1: "Descoberta de eventos",
      ticketFeature2: "Bilhetes online",
      ticketFeature3: "Ferramentas para organizadores",
      ticketVisit: "Explorar TicketBunker",
      projectCta: "Iniciar um projeto SoundBunker",
      projectsNote: "O SoundBunker cria o som, o vídeo e as experiências digitais. As nossas marcas integram merchandising e eventos no mesmo universo criativo.",
      homeAppTitle: "Aplicações TicketBunker",
      ticketAppLabel: "Bilhetes",
      organiserAppLabel: "Organizadores",
      appSuiteLink: "Explorar todas as aplicações",
      brandOwner: "Uma marca SoundBunker",
      ticketLaunch: "Lançamento em janeiro de 2027",
      podcastShortcut: "Podcasts e vídeo",
      ticketPromoTitle: "Encontre o seu próximo evento.",
      ticketPromoCopy: "Explore a marca de eventos e bilhética do SoundBunker antes do lançamento em janeiro de 2027, com aplicações para o público, organizadores e equipas de entrada.",
      ticketOrganisers: "Para organizadores",
    },
    remote: {
      title: "Produção musical, Aprender e Produzir e remixes",
      lead: "Trabalhe diretamente com o SoundBunker, onde quer que faça música.",
      lessonMode: "Em direto pelo Zoom",
      lessonCopy: "Avance com a sua música numa sessão privada com partilha de ecrã com o SoundBunker. Aprenda arranjos, programação de bateria, design de som ou mistura em Cubase ou Logic. Traga uma faixa por acabar ou comece do zero.",
      lessonBrief: "Diga-nos que DAW usa, qual o seu nível e o que quer aprender. Combinamos o horário e o preço por email.",
      lessonCta: "Explorar Aprender e Produzir",
      productionCopy: "Envie uma demo, uma nota de voz ou um trabalho em curso. Podemos criar uma faixa a partir da sua ideia ou ajudar a terminar o arranjo e a produção que já começou.",
      productionBrief: "Envie um link privado, algumas referências e o seu prazo. Combinamos o trabalho, os ficheiros a entregar e o preço antes de começar.",
      productionCta: "Falar sobre a sua produção",
      orderTitle: "Encomendar a produção de uma música original",
      orderCopy: "Escolha o pagamento faseado ou pague na totalidade. O estúdio entrará em contacto por email para falar sobre o projeto e marcar as sessões online.",
      orderAudio: "Envie demos, referências e gravações de voz que já tenha através da área de cliente.",
      remixCopy: "Encomende um remix personalizado para o seu lançamento. Envie a faixa original, as pistas disponíveis e algumas referências para o som que procura.",
      remixBrief: "Indique a data de lançamento e as versões de que precisa para prepararmos o orçamento.",
      remixCta: "Pedir orçamento para um remix",
      listen: "Ouvir Lofty no Spotify",
      contact: "Escreva por email ou WhatsApp para marcar uma aula ou falar sobre um projeto. Pode encomendar mistura e masterização online.",
    },
    form: { service: "Serviço", name: "Nome completo", email: "Email", phone: "Telefone", nif: "NIF", terms: "Aceito os termos de reserva.", total: "Total da encomenda", due: "A pagar agora", pay: "Continuar para pagamento seguro", loading: "A abrir o pagamento seguro…", invalid: "Preencha os campos obrigatórios.", error: "Não foi possível abrir o pagamento. Tente novamente.", unavailable: "Atualmente não há serviços disponíveis." },
  },
  fr: {
    home: {
      privateEyebrow: "Un studio privé d’enregistrement et de création",
      privateHeroLineOne: "Derrière",
      privateHeroLineTwo: "les portes closes.",
      heroLineOne: "Créez sans",
      heroLineTwo: "compromis.",
      doorBandCopy: "Un studio privé, à l’abri du bruit. Passez la porte : seul le travail compte.",
      heroWideEyebrow: "Audio · Médias · Web et apps",
      heroWideCopy: "Son, film, sites web et applications, réalisés avec une concentration totale. Un studio créatif privé pour les artistes, les marques et les projets qui ont quelque chose à dire.",
      mediaEyebrow: "Audio et médias numériques",
      mediaTitle: "Bien plus qu’un studio.",
      mediaLead: "Du son et des médias pour artistes, marques, radios et événements. Enregistrés dans le bunker, sur place ou en ligne.",
      ops1: "Identité sonore et jingles",
      ops1Copy: "Habillages radio, publicités et un son qui appartient à votre marque.",
      ops2: "Podcasts et voix",
      ops2Copy: "Préparés, enregistrés et produits, où que soient vos invités.",
      ops3: "Film et contenus sur place",
      ops3Copy: "Image et son captés sur place, partout au Portugal.",
      ops4: "Captation d’événements et DJ",
      ops4Copy: "Concerts, événements et prestations DJ.",
      ops5: "Voix off et voix",
      ops5Copy: "Enregistrement de voix propre et dirigé.",
      ops6: "Mixage et mastering en ligne",
      ops6Copy: "Envoyez vos pistes. Recevez un titre prêt à sortir.",
      digitalEyebrow: "Web · Apps · Logiciels",
      digitalTitle: "Nous n’enregistrons pas seulement. Nous construisons.",
      digitalLead: "Sites web, applications mobiles, boutiques en ligne et logiciels audio, conçus et développés en interne. L’équipe derrière votre son construit les plateformes autour.",
      digitalTbCopy: "Un site de découverte d’événements et des applications pour le public, les organisateurs et le contrôle des entrées, créés et gérés par SoundBunker.",
      digitalCcCopy: "Une boutique de mode en ligne avec son propre studio de design personnalisé et une production à la demande.",
      digitalSwCopy: "Synthétiseurs, samplers et effets pour Mac et Windows, avec gestion des licences intégrée.",
      digitalConnectCopy: "Une application de bureau pour écrire et enregistrer ensemble à distance. En bêta privée.",
      digitalHelpTitle: "Un projet de plateforme ?",
      digitalHelpCopy: "Sites, applications, boutiques et espaces clients, de la première esquisse au lancement.",
      digitalCta: "Créer votre site ou votre app",
      intelEyebrow: "Zone d’opérations · Triangle d’or, Algarve",
      intelTitle: "Studio situé dans un lieu non divulgué du Triangle d’or.",
      intelCopy: "Quelque part dans le Triangle d’or de l’Algarve. Les coordonnées ne sont communiquées qu’aux clients confirmés. Les autres n’entendent que le résultat.",
      sessionEyebrow: "SoundBunker Connect",
      sessionTitle: "Votre studio. Connecté.",
      sessionCopy: "Un espace privé pour écrire, produire et enregistrer ensemble. Échangez face à face, partagez vos idées et gardez le morceau au même endroit. Pendant la bêta privée, les sessions Connect sont organisées sur invitation.",
      sessionDuration: "Bêta privée",
      sessionVat: "Sur invitation",
      sessionCta: "Découvrez une session Connect",
      privateHeroCopy: "Un son exceptionnel. Une concentration totale. Un espace privé pour les artistes et les projets qui ont quelque chose à dire.",
      privateEnquiry: "Nous contacter en privé",
      exploreStudio: "Découvrir le studio",
      privateAppointment: "Sur invitation. Sur rendez-vous.",
      selectedWorkFor: "Clients et productions sélectionnés",
      privateCaption: "L’Algarve. Pour le reste, faisons connaissance.",
      privateDoorLabel: "Derrière la porte du bunker",
      privateDoorTitle: "Conçu pour se concentrer.",
      privateDoorLead: "Un studio privé. Une approche réfléchie. Rien entre vous et votre création.",
      privateDoorCopy: "Enregistrement, production, mixage et mastering, pensés pour votre musique. Travaillez à distance ou rejoignez une session privée au studio sur rendez-vous, au cœur du Triangle d’Or.",
      privateDoorNote: "L’adresse du studio est communiquée directement aux clients confirmés. Les projets privés commencent par une conversation.",
      requestIntroduction: "Demander une invitation",
      workEyebrow: "L’univers SoundBunker",
      workTitle: "Des idées indépendantes. Au-delà du studio.",
      workCopy: "Musique, merchandising et plateformes de l’univers SoundBunker.",
      workMusicLabel: "Musique et sorties",
      workMusicTitle: "Un son qui nous ressemble.",
      workMusicCopy: "Production, design sonore et sorties indépendantes. Découvrez le label ou explorez les sorties.",
      listenWork: "Écouter sur Spotify",
      exploreLabel: "Label",
      workCrudeCopy: "Collections originales, merchandising personnalisé et esprit indépendant. Marque, design et e-commerce réunis.",
      exploreCrude: "Découvrir Crude City",
      sbCollection: "Collection SoundBunker",
      workTicketCopy: "Découverte d’événements, billetterie et outils pour organisateurs, réunis sur notre propre plateforme numérique.",
      platformWork: "Design de plateformes et d’apps",
      processEyebrow: "Une approche réfléchie",
      processTitle: "Une relation personnelle dès le premier échange.",
      processFirst: "Définir le projet.",
      processFirstCopy: "Partagez votre idée, vos références et vos ambitions. Nous convenons du périmètre, du calendrier et du devis avant de commencer.",
      processSecond: "Créer ensemble.",
      processSecondCopy: "Travaillez directement avec SoundBunker, à distance, sur place ou en session privée au studio. Développez les détails qui font votre singularité.",
      processThird: "Finaliser avec intention.",
      processThirdCopy: "Affinez le travail ensemble, puis recevez les fichiers finaux ou l’expérience prête à lancer, selon ce qui a été convenu.",
      toolsEyebrow: "Pensé pour votre façon de créer",
      toolsTitle: "Les outils de la création.",
      toolsSoundTitle: "Votre son. Tout équipé.",
      toolsSoundCopy: "Synthétiseurs, outils de sampling et effets à l’esprit militaire. Commencez avec Armoury : 11 plug-ins d’effets gratuits.",
      exploreSoftware: "Découvrir les logiciels",
      getArmoury: "Obtenir Armoury gratuitement",
      toolsConnectTitle: "La distance n’est pas un obstacle.",
      toolsConnectCopy: "Notre plateforme de production à distance pour producteurs, chanteurs et auteurs. Suivez son développement et soyez informé de sa disponibilité.",
      furtherLearnLabel: "En tête-à-tête",
      furtherLearnTitle: "Apprendre en créant.",
      furtherLearnCopy: "Créez votre prochain morceau avec SoundBunker.",
      furtherLocationLabel: "Sur place",
      furtherLocationTitle: "Votre cadre. Notre studio.",
      furtherLocationCopy: "Podcasts, film et son d’exception.",
      furtherRetreatLabel: "Algarve Music Retreats",
      furtherRetreatTitle: "Trouvez votre échappée créative.",
      furtherRetreatCopy: "Découvrez notre collaboration avec les séjours musicaux.",
      contactPrivateLabel: "La prochaine conversation",
      contactPrivateTitle: "Le bon projet. Le bon endroit.",
      contactPrivateCopy: "Parlez-nous de votre création. Les sessions privées commencent par une rencontre, une vision commune et une conversation.",
      contactPrivateNote: "Almancil · Algarve, Portugal. Collaboration dans le monde entier. Sessions privées sur rendez-vous.",
      newsletterPrivateLabel: "De temps à autre, depuis le bunker",
      newsletterPrivateTitle: "Restez dans la confidence.",
      newsletterPrivateCopy: "Nouvelles sorties, projets créatifs et actualités de Connect.",
      pathsEyebrow: "Services SoundBunker",
      pathsTitle: "Créez quelque chose qui compte.",
      pathsLead: "Trouvez votre espace. Choisissez votre direction.",
      pathMusicLabel: "Musique et audio",
      pathMusicTitle: "Enregistrez, produisez ou finalisez votre morceau.",
      pathRemoteLabel: "À distance et sur place",
      pathRemoteTitle: "Travaillez ensemble, où que vous soyez.",
      pathDigitalLabel: "Numérique et création",
      pathDigitalTitle: "Créez votre prochaine plateforme.",
      pathVocalsTitle: "Enregistrer des voix",
      pathVocalsCopy: "Enregistrement privé de voix et de voix off, sur rendez-vous et adapté à votre interprétation.",
      pathVocalsCta: "Parler de votre séance vocale",
      pathProductionTitle: "Produire un morceau",
      pathProductionCopy: "Apportez une idée ou une démo et créez un morceau avec SoundBunker.",
      pathProductionCta: "Commencer votre morceau",
      pathMixingTitle: "Mixage",
      pathMixingCopy: "Envoyez vos pistes pour un mixage détaillé au service du morceau.",
      pathMixingCta: "Choisir votre mixage",
      pathMasteringTitle: "Mastering",
      pathMasteringCopy: "Apportez la touche finale à votre mix et préparez les fichiers de sortie.",
      pathMasteringCta: "Commander un mastering",
      pathRemoteSessionTitle: "Sessions Connect",
      pathRemoteSessionCopy: "Découvrez un espace privé à distance pour votre prochaine session d’écriture ou de production.",
      pathRemoteSessionCta: "Au cœur de Connect",
      pathLearnTitle: "Apprendre et Produire",
      pathLearnCopy: "Créez un morceau ensemble et comprenez les décisions qui le façonnent.",
      pathLearnCta: "Créer et apprendre",
      pathPodcastTitle: "Podcasts et film",
      pathPodcastCopy: "Conversations et contenus, enregistrés en ligne ou dans un beau cadre.",
      pathPodcastCta: "Préparer votre enregistrement",
      pathEventTitle: "Captation événementielle et DJ",
      pathEventCopy: "Filmez votre événement, enregistrez un concert ou réservez une prestation DJ.",
      pathEventCta: "Préparer votre événement",
      pathWebTitle: "Création de sites et d’apps",
      pathWebCopy: "Sites, applications et espaces clients pensés pour votre public et vos objectifs.",
      pathWebCta: "Créer votre site ou application",
      pathJingleTitle: "Jingles radio et identité sonore",
      pathJingleCopy: "Jingles, identifiants de station, publicités et une signature sonore pour votre marque.",
      pathJingleCta: "Définir votre son",
      pathPlatformTitle: "Merchandising et billetterie",
      pathPlatformCopy: "Découvrez Crude City et TicketBunker, ou parlons de votre propre plateforme.",
      pathPlatformCta: "Découvrir la famille SoundBunker",
      pathsHelpTitle: "Vous ne savez pas par où commencer ?",
      pathsHelpCopy: "Parlez-nous de votre idée. Nous vous aidons à définir le projet.",
      pathsHelpCta: "Parler de votre projet",
      connectStatus: "Bientôt",
      connectTitle: "Créez ensemble. Où que vous soyez.",
      connectCopy: "Une nouvelle plateforme de production à distance, simple à utiliser, pour les producteurs, chanteurs et auteurs du monde entier. Réunissez votre équipe créative, où que chacun se trouve.",
      connectProducers: "Producteurs",
      connectSingers: "Chanteurs",
      connectWriters: "Auteurs",
      connectUpdates: "Recevoir les nouveautés",
      connectRemote: "Découvrir les séances à distance",

      crudeAdTitle: "Affichez votre attitude.",
      ticketAdTitle: "Réservez. Sortez.",

      awardsEyebrow: "Algarve Business Awards",
      awardsTitle: "Quatre prix. Trois années.",
      awardsCopy: "Lauréats en 2024, 2025 et 2026. Un travail créatif indépendant, réalisé avec soin et reconnu en Algarve.",

      heroEyebrow: "SoundBunker · Son, image et digital",
      heroTitle: "Créez sans compromis.",
      heroCopy: "Production musicale, enregistrement et mastering. Sites web, applications et plateformes créatives. Podcasts, films et événements — à distance, sur place ou sur rendez-vous privé dans le Triangle d’Or.",
      explore: "Découvrir les services",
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
      tuitionCopy: "Créez votre musique avec SoundBunker. Apprenez à choisir les sons, programmer les synthés, arranger et mixer en réalisant un vrai morceau ensemble.",
      tuitionLink: "Découvrir Learn & Produce",
      production: "Production et remixes",
      productionCopy: "Transformez une démo, une note vocale ou une idée en production aboutie, ou commandez un remix sur mesure.",
      productionLink: "Découvrir production et remixes",
      remixes: "Remixes",
      remixCopy: "Commandez un remix sur mesure en fonction de votre morceau, de vos références et de votre projet de sortie.",
      remixLink: "Découvrir les remixes",
      plugins: "Logiciels et plug-ins",
      shop: "Boutique SoundBunker",
      introEyebrow: "Un studio créatif indépendant",
      introTitle: "De la première idée à une expérience aboutie.",
      introCopy: "SoundBunker réunit son, film et design numérique. Travaillez directement avec SoundBunker sur un disque, un site, une application ou une plateforme créative, à distance ou lors de séances privées au studio.",
      serviceEyebrow: "Les services SoundBunker",
      serviceTitle: "Que souhaitez-vous créer ?",
      packageTitle: "Votre idée. Votre son. Votre sortie.",
      packageCopy: "Apportez une idée, une démo ou un morceau à réinventer. Travaillez en ligne avec SoundBunker sur l’arrangement, la création sonore et la production, ou envoyez vos pistes pour un remix.",
      planTitle: "Parlez-nous de votre projet.",
      planCopy: "Partagez votre démo, quelques références et la date de sortie prévue. Choisissez une formule de production ou contactez-nous pour un projet sur mesure.",
      lessonTitle: "Créez de la musique. Apprenez en pratiquant.",
      lessonCopy: "Apportez un morceau, une boucle ou un son que vous aimez. Travaillez en ligne, en tête à tête avec SoundBunker, développez votre production et comprenez chaque décision, de la première idée au mixage final.",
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
      eventsCopy: "Capturez l’ambiance et donnez le ton. Parlons tournage, son live et prestation DJ pour votre événement.",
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
      startProject: "Lancer un projet",
      audioShortcut: "Musique et audio",
      digital: "Design de sites et d’applications",
      digitalCopy: "Des sites distinctifs, des applications utiles et des expériences numériques. De l’idée et de la création visuelle à une plateforme fonctionnelle pensée pour votre public.",
      digitalLink: "Créer votre site ou application",
      platforms: "Merch, billetterie et plateformes",
      platformsCopy: "Développez votre marque ou événement en ligne avec merchandising, commerce et billetterie. Reliez la création à une plateforme qui permet à votre public de participer.",
      platformsLink: "Parler de votre plateforme",
      digitalGroup: "Sites, applications et services numériques",
      audioGroup: "Musique, audio et production sur place",
      projectsEyebrow: "Nos marques",
      projectsTitle: "La famille SoundBunker",
      projectsCopy: "SoundBunker réunit Crude City et The Ticket Bunker. Une même famille créative pour la musique, les médias, les expériences numériques, le merchandising et les événements.",
      crudeType: "Commerce et merchandising",
      crudeCopy: "Notre marque de merchandising réunit collections originales, créations personnalisées et identité visuelle. Découvrez les vêtements, accessoires et produits de la famille SoundBunker.",
      crudeFeature1: "Boutique en ligne",
      crudeFeature2: "Merch personnalisé",
      crudeFeature3: "Marque et design",
      crudeVisit: "Acheter chez Crude City",
      ticketType: "Événements et billetterie",
      ticketCopy: "Notre marque de découverte d’événements et de billetterie. Découvrez les billets en ligne, les outils pour organisateurs et les applications TicketBunker avant le lancement en janvier 2027.",
      ticketFeature1: "Découverte d’événements",
      ticketFeature2: "Billetterie en ligne",
      ticketFeature3: "Outils organisateurs",
      ticketVisit: "Découvrir TicketBunker",
      projectCta: "Lancer un projet SoundBunker",
      projectsNote: "SoundBunker crée le son, les films et les expériences numériques. Nos marques réunissent merchandising et événements dans le même univers créatif.",
      homeAppTitle: "Applications TicketBunker",
      ticketAppLabel: "Billets",
      organiserAppLabel: "Organisateurs",
      appSuiteLink: "Découvrir toutes les applications",
      brandOwner: "Une marque SoundBunker",
      ticketLaunch: "Lancement en janvier 2027",
      podcastShortcut: "Podcasts et films",
      ticketPromoTitle: "Trouvez votre prochaine sortie.",
      ticketPromoCopy: "Découvrez la marque d’événements et de billetterie de SoundBunker avant son lancement en janvier 2027, avec des applications pour le public, les organisateurs et les équipes d’accueil.",
      ticketOrganisers: "Pour les organisateurs",
    },
    remote: {
      title: "Production musicale, Apprendre et Produire et remixes",
      lead: "Travaillez directement avec SoundBunker, où que vous fassiez de la musique.",
      lessonMode: "En direct sur Zoom",
      lessonCopy: "Avancez sur votre musique lors d’une séance privée avec partage d’écran avec SoundBunker. Travaillez l’arrangement, la programmation de batterie, la création sonore ou le mixage dans Cubase ou Logic. Apportez un morceau en cours ou partez de zéro.",
      lessonBrief: "Indiquez votre logiciel, votre niveau et ce que vous souhaitez apprendre. Nous conviendrons d’un horaire et d’un tarif par e-mail.",
      lessonCta: "Découvrir Apprendre et Produire",
      productionCopy: "Envoyez une démo, une note vocale ou un morceau en cours. Nous pouvons créer un titre à partir de votre idée ou vous aider à terminer l’arrangement et la production que vous avez commencés.",
      productionBrief: "Envoyez un lien privé, quelques références et votre échéance. Nous convenons du travail, des livrables et du tarif avant de commencer.",
      productionCta: "Parler de votre production",
      orderTitle: "Commander la production d’un titre original",
      orderCopy: "Choisissez le paiement échelonné ou réglez la totalité. Le studio vous contactera par e-mail pour parler de votre projet et organiser les séances à distance.",
      orderAudio: "Envoyez vos démos, vos références et vos prises de voix existantes depuis l’espace client.",
      remixCopy: "Commandez un remix sur mesure pour votre sortie. Envoyez le morceau original, les pistes disponibles et quelques références pour le son recherché.",
      remixBrief: "Indiquez votre calendrier de sortie et les versions souhaitées pour obtenir un devis.",
      remixCta: "Demander un devis pour un remix",
      listen: "Écouter Lofty sur Spotify",
      contact: "Écrivez-nous par e-mail ou WhatsApp pour organiser un cours ou parler de votre projet. Le mixage et le mastering se commandent en ligne.",
    },
    form: { service: "Prestation", name: "Nom complet", email: "E-mail", phone: "Téléphone", nif: "Numéro fiscal", terms: "J’accepte les conditions de réservation.", total: "Total de la commande", due: "À payer maintenant", pay: "Accéder au paiement sécurisé", loading: "Ouverture du paiement sécurisé…", invalid: "Remplissez les champs obligatoires.", error: "Impossible d’ouvrir le paiement. Réessayez.", unavailable: "Aucune prestation disponible pour le moment." },
  },
  de: {
    home: {
      privateEyebrow: "Ein privates Aufnahme- und Kreativstudio",
      privateHeroLineOne: "Hinter",
      privateHeroLineTwo: "verschlossenen Türen.",
      heroLineOne: "Kreativität",
      heroLineTwo: "ohne Kompromisse.",
      doorBandCopy: "Ein privates Studio, abgeschirmt vom Lärm. Hinter der Tür zählt nur die Arbeit.",
      heroWideEyebrow: "Audio · Medien · Web & Apps",
      heroWideCopy: "Sound, Film, Websites und Apps, mit voller Konzentration gemacht. Ein privates Kreativstudio für Künstler, Marken und Projekte, die etwas zu sagen haben.",
      mediaEyebrow: "Audio & digitale Medien",
      mediaTitle: "Mehr als ein Studio.",
      mediaLead: "Sound und Medien für Künstler, Marken, Sender und Events. Aufgenommen im Bunker, vor Ort oder online.",
      ops1: "Audio-Branding & Jingles",
      ops1Copy: "Station-IDs, Werbespots und ein Sound, der zu Ihrer Marke gehört.",
      ops2: "Podcasts & Sprache",
      ops2Copy: "Geplant, aufgenommen und produziert, wo immer Ihre Gäste sind.",
      ops3: "Film & Inhalte vor Ort",
      ops3Copy: "Bild und Ton vor Ort, überall in Portugal.",
      ops4: "Eventfilm & DJ",
      ops4Copy: "Live-Auftritte, Events und DJ-Services.",
      ops5: "Voice-over & Gesang",
      ops5Copy: "Saubere, geführte Sprach- und Gesangsaufnahmen.",
      ops6: "Online-Mixing & Mastering",
      ops6Copy: "Spuren schicken. Einen veröffentlichungsfertigen Track erhalten.",
      digitalEyebrow: "Web · Apps · Software",
      digitalTitle: "Wir nehmen nicht nur auf. Wir bauen.",
      digitalLead: "Websites, mobile Apps, Onlineshops und Audiosoftware, im eigenen Haus gestaltet und entwickelt. Das Team hinter Ihrem Sound baut die Plattformen drumherum.",
      digitalTbCopy: "Eine Website zum Entdecken von Events sowie Apps für Fans, Veranstalter und den Einlass, gebaut und betrieben von SoundBunker.",
      digitalCcCopy: "Ein Mode-Onlineshop mit eigenem Design-Studio für individuelle Motive und Produktion auf Bestellung.",
      digitalSwCopy: "Synthesizer, Sampler und Effekte für Mac und Windows, mit integrierter Lizenzierung.",
      digitalConnectCopy: "Eine Desktop-App, um gemeinsam aus der Ferne zu schreiben und aufzunehmen. In der privaten Beta.",
      digitalHelpTitle: "Eine Plattform im Kopf?",
      digitalHelpCopy: "Websites, Apps, Shops und Kundenportale, von der ersten Skizze bis zum Start.",
      digitalCta: "Website oder App bauen",
      intelEyebrow: "Einsatzgebiet · Goldenes Dreieck, Algarve",
      intelTitle: "Studio an einem geheimen Ort im Goldenen Dreieck.",
      intelCopy: "Irgendwo im Goldenen Dreieck der Algarve. Die Koordinaten erhalten nur bestätigte Kunden. Alle anderen hören nur das Ergebnis.",
      sessionEyebrow: "SoundBunker Connect",
      sessionTitle: "Dein Studio. Verbunden.",
      sessionCopy: "Ein privater Raum, um gemeinsam zu schreiben, zu produzieren und aufzunehmen. Sprecht von Angesicht zu Angesicht, tauscht Ideen aus und behaltet den Track an einem Ort. Während der privaten Beta werden Connect-Sessions auf Einladung vereinbart.",
      sessionDuration: "Private Beta",
      sessionVat: "Auf Einladung",
      sessionCta: "Eine Connect-Session entdecken",
      privateHeroCopy: "Außergewöhnlicher Sound. Volle Konzentration. Ein privater Raum für Künstler und Projekte, die etwas zu sagen haben.",
      privateEnquiry: "Diskret anfragen",
      exploreStudio: "Das Studio entdecken",
      privateAppointment: "Auf Einladung. Nach Vereinbarung.",
      selectedWorkFor: "Ausgewählte Kunden und Produktionen",
      privateCaption: "Die Algarve. Alles Weitere beim Kennenlernen.",
      privateDoorLabel: "Hinter der Bunkertür",
      privateDoorTitle: "Für volle Konzentration.",
      privateDoorLead: "Ein privates Studio. Ein durchdachter Ansatz. Nichts zwischen dir und deiner Arbeit.",
      privateDoorCopy: "Aufnahme, Produktion, Mixing und Mastering, abgestimmt auf deine Musik. Arbeite aus der Ferne oder komm zu einer privaten Studiosession nach Vereinbarung im Herzen des Goldenen Dreiecks.",
      privateDoorNote: "Den Studiostandort teilen wir bestätigten Kunden direkt mit. Private Projekte beginnen mit einem Gespräch.",
      requestIntroduction: "Eine Einladung anfragen",
      workEyebrow: "Aus der SoundBunker-Welt",
      workTitle: "Unabhängige Ideen. Über das Studio hinaus.",
      workCopy: "Musik, Merchandise und Plattformen aus der SoundBunker-Welt.",
      workMusicLabel: "Musik und Releases",
      workMusicTitle: "Ein ganz eigener Sound.",
      workMusicCopy: "Produktion, Sounddesign und unabhängige Releases. Entdecke das Label oder entdecke die Veröffentlichungen.",
      listenWork: "Auf Spotify hören",
      exploreLabel: "Plattenlabel",
      workCrudeCopy: "Eigene Kollektionen, individuelles Merchandise und eine unabhängige Haltung. Marke, Design und E-Commerce an einem Ort.",
      exploreCrude: "Crude City entdecken",
      sbCollection: "SoundBunker-Kollektion",
      workTicketCopy: "Events entdecken, Tickets buchen und Veranstaltungen organisieren – vereint auf unserer eigenen digitalen Plattform.",
      platformWork: "Plattform- und Appdesign",
      processEyebrow: "Durchdachte Zusammenarbeit",
      processTitle: "Persönlich ab dem ersten Gespräch.",
      processFirst: "Das Vorhaben konkretisieren.",
      processFirstCopy: "Teile deine Idee, Referenzen und Ziele. Umfang, Zeitplan und Angebot stimmen wir vor Beginn ab.",
      processSecond: "Gemeinsam gestalten.",
      processSecondCopy: "Arbeite direkt mit SoundBunker, online, vor Ort oder in einer privaten Studiosession. Entwickle die Details, die dein Projekt unverwechselbar machen.",
      processThird: "Mit klarem Ziel abschließen.",
      processThirdCopy: "Prüfe und verfeinere das Ergebnis. Danach erhältst du die finalen Dateien oder das startbereite Erlebnis, wie im Projekt vereinbart.",
      toolsEyebrow: "Für deine Art zu gestalten",
      toolsTitle: "Das kreative Werkzeug.",
      toolsSoundTitle: "Dein Sound. Voll ausgestattet.",
      toolsSoundCopy: "Synthesizer, Sampling-Tools und Effekte mit militärischer Note. Starte mit Armoury: 11 kostenlose Effekt-Plug-ins.",
      exploreSoftware: "Software entdecken",
      getArmoury: "Armoury kostenlos holen",
      toolsConnectTitle: "Entfernung ist kein Hindernis.",
      toolsConnectCopy: "Unsere Plattform für die gemeinsame Produktion aus der Ferne – für Produzenten, Sänger und Songwriter. Verfolge die Entwicklung und erfahre, wann sie bereit ist.",
      furtherLearnLabel: "Einzelunterricht",
      furtherLearnTitle: "Beim Gestalten lernen.",
      furtherLearnCopy: "Produziere deinen nächsten Track mit SoundBunker.",
      furtherLocationLabel: "Vor Ort",
      furtherLocationTitle: "Dein Ort. Unser Studio.",
      furtherLocationCopy: "Podcasts, Film und außergewöhnlicher Sound.",
      furtherRetreatLabel: "Algarve Music Retreats",
      furtherRetreatTitle: "Finde deine kreative Auszeit.",
      furtherRetreatCopy: "Entdecke unsere Retreat-Kooperation.",
      contactPrivateLabel: "Das nächste Gespräch",
      contactPrivateTitle: "Das richtige Projekt. Der richtige Ort.",
      contactPrivateCopy: "Erzähl uns, woran du arbeitest. Private Sessions beginnen mit einem Kennenlernen, einer gemeinsamen Vision und einem Gespräch.",
      contactPrivateNote: "Almancil · Algarve, Portugal. Weltweite Zusammenarbeit. Private Sessions nach Vereinbarung.",
      newsletterPrivateLabel: "Ab und zu, direkt aus dem Bunker",
      newsletterPrivateTitle: "Bleib auf dem Laufenden.",
      newsletterPrivateCopy: "Neue Releases, kreative Projekte und Neuigkeiten zu Connect.",
      pathsEyebrow: "SoundBunker Leistungen",
      pathsTitle: "Schaffe etwas, das zählt.",
      pathsLead: "Finde deinen Raum. Wähle deine Richtung.",
      pathMusicLabel: "Musik und Audio",
      pathMusicTitle: "Nimm auf, produziere oder vollende deinen Track.",
      pathRemoteLabel: "Online und vor Ort",
      pathRemoteTitle: "Zusammenarbeiten, wo immer du bist.",
      pathDigitalLabel: "Digital und kreativ",
      pathDigitalTitle: "Entwickle deine nächste kreative Plattform.",
      pathVocalsTitle: "Gesang aufnehmen",
      pathVocalsCopy: "Private Gesangs- und Sprachaufnahmen nach Vereinbarung, abgestimmt auf deine Performance.",
      pathVocalsCta: "Gesangsaufnahme besprechen",
      pathProductionTitle: "Einen Track produzieren",
      pathProductionCopy: "Bring eine Idee oder Demo mit und entwickle einen Track mit SoundBunker.",
      pathProductionCta: "Deinen Track beginnen",
      pathMixingTitle: "Mixing",
      pathMixingCopy: "Schick deine Spuren für einen detaillierten Mix im Dienst deines Songs.",
      pathMixingCta: "Deinen Mix wählen",
      pathMasteringTitle: "Mastering",
      pathMasteringCopy: "Gib deinem fertigen Mix den letzten Schliff und die Dateien zur Veröffentlichung.",
      pathMasteringCta: "Mastering bestellen",
      pathRemoteSessionTitle: "Connect-Sessions",
      pathRemoteSessionCopy: "Entdecke einen privaten Online-Raum für deine nächste Schreib- oder Produktionssession.",
      pathRemoteSessionCta: "Einblick in Connect",
      pathLearnTitle: "Lernen und Produzieren",
      pathLearnCopy: "Entwickelt gemeinsam einen Track und verstehe die Entscheidungen dahinter.",
      pathLearnCta: "Gestalten und lernen",
      pathPodcastTitle: "Podcasts und Film",
      pathPodcastCopy: "Gespräche und Inhalte, aufgenommen online oder an einem schönen Ort.",
      pathPodcastCta: "Deine Aufnahme planen",
      pathEventTitle: "Eventfilm und DJ",
      pathEventCopy: "Filme dein Event, nimm einen Auftritt auf oder buche einen DJ-Auftritt.",
      pathEventCta: "Dein Event planen",
      pathWebTitle: "Web- und Appdesign",
      pathWebCopy: "Websites, Apps und Kundenportale für deine Zielgruppe und deine Ziele.",
      pathWebCta: "Website oder App entwickeln",
      pathJingleTitle: "Radio-Jingles und Audiobranding",
      pathJingleCopy: "Jingles, Senderkennungen, Werbung und ein eigener Klang für deine Marke.",
      pathJingleCta: "Deinen Sound besprechen",
      pathPlatformTitle: "Merchandise und Ticketing",
      pathPlatformCopy: "Entdecke Crude City und TicketBunker oder besprich deine eigene Plattform.",
      pathPlatformCta: "Die SoundBunker-Familie entdecken",
      pathsHelpTitle: "Weißt du noch nicht, wo du anfangen sollst?",
      pathsHelpCopy: "Erzähl uns deine Idee. Gemeinsam entwickeln wir den Projektplan.",
      pathsHelpCta: "Dein Projekt besprechen",
      connectStatus: "Demnächst",
      connectTitle: "Gemeinsam kreativ. Von überall.",
      connectCopy: "Eine neue, einfach nutzbare Plattform für die weltweite Zusammenarbeit von Produzenten, Sängern und Songwritern. Bringt euer kreatives Team zusammen, ganz gleich, wo ihr seid.",
      connectProducers: "Produzenten",
      connectSingers: "Sänger",
      connectWriters: "Songwriter",
      connectUpdates: "Neuigkeiten zum Start",
      connectRemote: "Remote-Sessions entdecken",

      crudeAdTitle: "Zeig deine Haltung.",
      ticketAdTitle: "Buchen. Ausgehen.",

      awardsEyebrow: "Algarve Business Awards",
      awardsTitle: "Vier Auszeichnungen. Drei Jahre.",
      awardsCopy: "Ausgezeichnet 2024, 2025 und 2026. Unabhängige kreative Arbeit, mit Sorgfalt entwickelt und an der Algarve anerkannt.",

      heroEyebrow: "SoundBunker · Sound, Bild und Digital",
      heroTitle: "Kreativität ohne Kompromisse.",
      heroCopy: "Musikproduktion, Aufnahme und Mastering. Websites, Apps und kreative Plattformen. Podcasts, Film und Events — online, vor Ort oder nach privater Terminvereinbarung im Goldenen Dreieck.",
      explore: "Angebote entdecken",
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
      tuitionCopy: "Produziere deine eigene Musik mit SoundBunker. Lerne Soundauswahl, Synthese, Arrangement und Mixing, während ihr gemeinsam einen echten Track entwickelt.",
      tuitionLink: "Learn & Produce entdecken",
      production: "Produktion und Remixe",
      productionCopy: "Entwickle aus einem Demo, einer Sprachnotiz oder einer Idee eine fertige Produktion oder beauftrage einen individuellen Remix.",
      productionLink: "Produktion und Remixe entdecken",
      remixes: "Remixe",
      remixCopy: "Lass SoundBunker einen Remix zu deinem Track, deinen Referenzen und deinen Release-Plänen produzieren.",
      remixLink: "Remixe ansehen",
      plugins: "Software und Plug-ins",
      shop: "SoundBunker-Shop",
      introEyebrow: "Ein unabhängiges Kreativstudio",
      introTitle: "Von der ersten Idee zum fertigen Erlebnis.",
      introCopy: "SoundBunker verbindet Sound, Film und digitales Design. Arbeite direkt mit SoundBunker an einem Album, einer Website, einer App oder einer kreativen Plattform, online oder in ausgewählten privaten Studiosessions.",
      serviceEyebrow: "SoundBunker-Angebote",
      serviceTitle: "Was möchtest du gestalten?",
      packageTitle: "Deine Idee. Dein Sound. Dein Release.",
      packageCopy: "Bring eine Idee, ein Demo oder einen Track mit, der eine neue Richtung braucht. Arbeite online mit SoundBunker an Arrangement, Sounddesign und Produktion oder schicke deine Einzelspuren für einen Remix.",
      planTitle: "Erzähl uns von deinem Projekt.",
      planCopy: "Schick ein Demo, ein paar Referenzen und deinen geplanten Veröffentlichungstermin. Wähle ein Produktionspaket oder melde dich mit einem individuellen Projekt.",
      lessonTitle: "Musik machen. Beim Produzieren lernen.",
      lessonCopy: "Bring einen Track, einen Loop oder einen Sound mit. Arbeite online mit SoundBunker an deiner Produktion und verstehe die Entscheidungen dahinter, von der ersten Idee bis zum fertigen Mix.",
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
      eventsCopy: "Die Atmosphäre festhalten und den passenden Sound liefern. Sprich mit uns über Film, Live-Audio und DJ-Services.",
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
      startProject: "Projekt starten",
      audioShortcut: "Musik und Audio",
      digital: "Website- und App-Design",
      digitalCopy: "Eigenständige Websites, nützliche Apps und digitale Erlebnisse. Von der ersten Idee und dem visuellen Design bis zur funktionierenden Plattform für dein Publikum.",
      digitalLink: "Deine Website oder App entwickeln",
      platforms: "Merch, Ticketing und Plattformen",
      platformsCopy: "Bring deine Marke oder dein Event mit Merchandising, E-Commerce und Ticketing online. Verbinde die kreative Arbeit mit einer Plattform, die dein Publikum einbezieht.",
      platformsLink: "Deine Plattform besprechen",
      digitalGroup: "Websites, Apps und digitale Services",
      audioGroup: "Musik, Audio und Produktion vor Ort",
      projectsEyebrow: "Unsere Marken",
      projectsTitle: "Die Familie von SoundBunker",
      projectsCopy: "Crude City und The Ticket Bunker gehören zu SoundBunker. Eine kreative Familie für Musik, Medien, digitale Erlebnisse, Merchandise und Events.",
      crudeType: "E-Commerce und Merchandising",
      crudeCopy: "Unsere Merchandise-Marke vereint eigene Kollektionen, individuelle Designs und kreative Identität. Entdecke Kleidung, Accessoires und Merch aus unserer Markenfamilie.",
      crudeFeature1: "Onlineshop",
      crudeFeature2: "Individuelles Merch",
      crudeFeature3: "Marke und Design",
      crudeVisit: "Bei Crude City einkaufen",
      ticketType: "Events und Ticketing",
      ticketCopy: "Unsere Marke für Eventsuche und Ticketing. Entdecke Online-Tickets, Werkzeuge für Veranstalter und die TicketBunker Apps vor dem Start im Januar 2027.",
      ticketFeature1: "Events entdecken",
      ticketFeature2: "Online-Ticketing",
      ticketFeature3: "Veranstalter-Tools",
      ticketVisit: "TicketBunker entdecken",
      projectCta: "SoundBunker Projekt starten",
      projectsNote: "SoundBunker gestaltet Sound, Film und digitale Erlebnisse. Unsere Marken ergänzen diese kreative Welt um Merchandise und Events.",
      homeAppTitle: "TicketBunker-Apps",
      ticketAppLabel: "Tickets",
      organiserAppLabel: "Veranstalter",
      appSuiteLink: "Alle Apps entdecken",
      brandOwner: "Eine Marke von SoundBunker",
      ticketLaunch: "Start im Januar 2027",
      podcastShortcut: "Podcasts und Film",
      ticketPromoTitle: "Entdecke dein nächstes Event.",
      ticketPromoCopy: "Entdecke SoundBunkers Marke für Eventsuche und Ticketing vor dem Start im Januar 2027, mit Apps für Gäste, Veranstalter und Einlassteams.",
      ticketOrganisers: "Für Veranstalter",
    },
    remote: {
      title: "Musikproduktion, Lernen und Produzieren und Remixe",
      lead: "Arbeite direkt mit SoundBunker, wo auch immer du Musik machst.",
      lessonMode: "Live über Zoom",
      lessonCopy: "Bring deine Musik in einer privaten Sitzung mit SoundBunker und Bildschirmfreigabe voran. Lerne Arrangement, Drum-Programmierung, Sounddesign oder Mixing in Cubase oder Logic. Bring einen unfertigen Track mit oder fange bei null an.",
      lessonBrief: "Sag uns, welche DAW du nutzt, wie viel Erfahrung du hast und was du lernen möchtest. Termin und Preis stimmen wir per E-Mail ab.",
      lessonCta: "Lernen und Produzieren entdecken",
      productionCopy: "Schick ein Demo, eine Sprachnotiz oder einen unfertigen Track. SoundBunker entwickelt aus deiner Idee einen Track oder hilft dir, das Arrangement und die Produktion fertigzustellen.",
      productionBrief: "Schick einen privaten Link, ein paar Referenzen und deinen Zeitplan. Wir stimmen Arbeit, Lieferumfang und Preis vorab mit dir ab.",
      productionCta: "Deine Produktion besprechen",
      orderTitle: "Produktion eines eigenen Songs bestellen",
      orderCopy: "Wähle Ratenzahlung oder bezahle den vollen Betrag. Das Studio meldet sich per E-Mail, um dein Projekt zu besprechen und die Online-Termine zu vereinbaren.",
      orderAudio: "Lade vorhandene Demos, Referenzen und Gesangsaufnahmen im Kundenbereich hoch.",
      remixCopy: "Beauftrage SoundBunker mit einem Remix für deinen Release. Schick den Originaltrack, die verfügbaren Einzelspuren und ein paar Referenzen für den gewünschten Sound.",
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
