(() => {
 const header=document.querySelector('.unified-header'),nav=header?.querySelector('#site-nav'),toggle=header?.querySelector('.menu-toggle');
 if(!header||!nav||!toggle)return;
 // Follow the rendered header, including page-specific responsive breakpoints.
 const isCompact=()=>toggle.getClientRects().length>0;
 let compact=isCompact();
 const groups=[...nav.querySelectorAll('.navigation-group')];
 const setGroup=(group,open)=>{group.classList.toggle('is-open',open);group.querySelector('.navigation-group-toggle').setAttribute('aria-expanded',String(open));};
 const closeGroups=()=>groups.forEach(group=>setGroup(group,false));
 function setOpen(open,{restoreFocus=false}={}){
  header.classList.toggle('menu-is-open',open);nav.classList.toggle('open',open);toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close menu':'Open menu');document.documentElement.classList.toggle('navigation-open',open);
  if(!open){closeGroups();if(restoreFocus)toggle.focus();}
 }
 toggle.addEventListener('click',()=>setOpen(toggle.getAttribute('aria-expanded')!=='true'));
 groups.forEach(group=>group.querySelector('.navigation-group-toggle').addEventListener('click',()=>{const open=!group.classList.contains('is-open');closeGroups();setGroup(group,open);}));
 nav.addEventListener('click',event=>{if(event.target.closest('a'))setOpen(false);else if(event.target.closest('.lang'))closeGroups();});
 document.addEventListener('click',event=>{if(!header.contains(event.target)){setOpen(false);}});
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){const open=toggle.getAttribute('aria-expanded')==='true';const group=groups.find(group=>group.classList.contains('is-open'));if(open){event.preventDefault();setOpen(false,{restoreFocus:true});}else if(group){event.preventDefault();setGroup(group,false);group.querySelector('button').focus();}return;}
  if(event.key==='Tab'&&isCompact()&&toggle.getAttribute('aria-expanded')==='true'){
   const items=[toggle,...nav.querySelectorAll('a,button')].filter(node=>node.getClientRects().length&&!node.disabled);const first=items[0],last=items.at(-1);
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  }
 });
 window.addEventListener('resize',()=>{const next=isCompact();if(next!==compact){compact=next;setOpen(false);}});
 // Keep the navigation labels consistent with the existing page translator.
 const labels = {
  en: { equipmentShop: 'Shop', merchShop: 'Merch', commerce: 'Merch & e-commerce', privateEnquiry: 'Enquire privately', invitation: 'Request an invitation', connect: 'Connect sessions' },
  pt: {
   equipmentShop: 'Loja', merchShop: 'Merchandising', privateEnquiry: 'Contactar em privado', invitation: 'Pedir um convite', connect: 'Sessões Connect',
   soundStudio: 'Som e música', creativeStudio: 'Criativo e digital',
   services: 'Serviços', digital: 'Design de websites e apps', platforms: 'Plataformas de merchandising e bilheteira', commerce: 'Merchandising e e-commerce', ourPlatforms: 'As nossas marcas', mixing: 'Mistura e masterização online', tuition: 'Aprender e Produzir', production: 'Produção musical', remixes: 'Remixes',
   podcasts: 'Podcasts e gravação no local', jingles: 'Jingles de rádio e identidade sonora', events: 'Filmagem de eventos e DJ', bunker: 'Sessões privadas', retreats: 'Retiros', shop: 'Loja', plugins: 'Software e plug-ins', more: 'Mais', label: 'Editora', journal: 'Diário do estúdio',
   redeem: 'Usar um vale', contact: 'Contacto', client: 'Área de cliente', order: 'Encomendar online', enquire: 'Iniciar um projeto', online: 'Serviços online',
  },
  fr: {
   equipmentShop: 'Boutique', merchShop: 'Merch', privateEnquiry: 'Demande privée', invitation: 'Demander une invitation', connect: 'Sessions Connect',
   soundStudio: 'Son et musique', creativeStudio: 'Création et digital',
   services: 'Services', digital: 'Création de sites et d’applications', platforms: 'Plateformes de merchandising et billetterie', commerce: 'Merchandising et e-commerce', ourPlatforms: 'Nos marques', mixing: 'Mixage et mastering en ligne', tuition: 'Apprendre et Produire', production: 'Production musicale', remixes: 'Remixes',
   podcasts: 'Podcasts et enregistrement sur place', jingles: 'Jingles radio et identité sonore', events: 'Captation événementielle et DJ', bunker: 'Séances privées', retreats: 'Séjours', shop: 'Boutique', plugins: 'Logiciels et plug-ins', more: 'Plus', label: 'Label', journal: 'Journal du studio',
   redeem: 'Utiliser un bon', contact: 'Contact', client: 'Espace client', order: 'Commander en ligne', enquire: 'Démarrer un projet', online: 'Services en ligne',
  },
  de: {
   equipmentShop: 'Shop', merchShop: 'Merch', privateEnquiry: 'Diskret anfragen', invitation: 'Einladung anfragen', connect: 'Connect-Sessions',
   soundStudio: 'Sound und Musik', creativeStudio: 'Kreativ und Digital',
   services: 'Leistungen', digital: 'Web- und Appdesign', platforms: 'Merch- und Ticketing-Plattformen', commerce: 'Merch & E-Commerce', ourPlatforms: 'Unsere Marken', mixing: 'Online-Mixing und Mastering', tuition: 'Lernen und Produzieren', production: 'Musikproduktion', remixes: 'Remixe',
   podcasts: 'Podcasts und Aufnahmen vor Ort', jingles: 'Radio-Jingles und Audiobranding', events: 'Eventfilm und DJ-Service', bunker: 'Private Sessions', retreats: 'Retreats', shop: 'Shop', plugins: 'Software und Plug-ins', more: 'Mehr', label: 'Plattenlabel', journal: 'Studio-Blog',
   redeem: 'Gutschein einlösen', contact: 'Kontakt', client: 'Kundenbereich', order: 'Online bestellen', enquire: 'Projekt starten', online: 'Online-Angebote',
  },
 };
 const merchLink=nav.querySelector('a[data-nav-label="merchShop"],a[data-nav-label="shop"][href*="shop"]');
 let shopLink=nav.querySelector('a[data-nav-label="equipmentShop"]');
 if(!shopLink&&merchLink){shopLink=document.createElement('a');shopLink.href='/pro-audio.html';shopLink.dataset.navLabel='equipmentShop';merchLink.before(shopLink);}
 if(shopLink){shopLink.classList.add('nav-equipment-shop');shopLink.textContent='Shop';}
 if(merchLink){merchLink.dataset.navLabel='merchShop';merchLink.textContent='Merch';}
 // A dedicated player tab keeps listening alive while the multi-page site navigates.
 const panel=nav.querySelector('#services-submenu [data-nav-label="soundStudio"]')?.parentElement || nav.querySelector('#more-submenu');
 if(panel && !nav.querySelector('[data-station-link]')){
  const radio=document.createElement('a');
  radio.href='/radio/';radio.target='_blank';radio.rel='noopener';
  radio.dataset.stationLink='';radio.textContent='SoundBunker FM ↗';
  panel.append(radio);
 }
 const labelNodes = [...header.querySelectorAll('[data-nav-label]')].map(node => [node, node.textContent]);
 function localise() {
  const language = document.documentElement.lang.slice(0, 2);
  const copy = labels[language];
  for (const [node, initialText] of labelNodes) node.textContent = copy?.[node.dataset.navLabel] || initialText;
  const code = header.querySelector('.nav-language-code');
  if (code) code.textContent = (language || 'en').toUpperCase();
 }
 new MutationObserver(localise).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});localise();
 const current=location.pathname.replace(/\/$/,'/index.html').split('/').pop();nav.querySelectorAll('a').forEach(link=>{const destination=new URL(link.href,location.href);if(destination.pathname.split('/').pop()===current&&!destination.hash)link.setAttribute('aria-current','page');});
})();
