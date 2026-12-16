(() => {
 'use strict';
 const grid=document.getElementById('eq-grid'),search=document.getElementById('eq-search'),sort=document.getElementById('eq-sort');
 if(!grid||!search||!sort)return;
 const cards=[...grid.querySelectorAll('.eq-card')],filters=[...document.querySelectorAll('.eq-filters [data-filter]')],count=document.getElementById('eq-count'),empty=document.getElementById('eq-empty'),request=document.getElementById('eq-missing-link');
 let category='all';
 function render(){
  const q=search.value.trim().toLowerCase(),terms=q.split(/\s+/).filter(Boolean);
  filters.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.filter===category)));
  const sorted=[...cards];
  if(sort.value==='az'||sort.value==='za') sorted.sort((a,b)=>a.dataset.name.localeCompare(b.dataset.name)*(sort.value==='za'?-1:1));
  let shown=0; sorted.forEach(card=>{const display=(category==='all'||card.dataset.category===category)&&terms.every(t=>card.dataset.search.toLowerCase().includes(t));card.hidden=!display;if(display)shown++;grid.append(card);});
  count.textContent=shown+' equipment '+(shown===1?'range':'ranges');empty.hidden=shown!==0;grid.hidden=shown===0;
  const url=new URL('/creative-services',location.origin);url.searchParams.set('service','pro-audio');if(q)url.searchParams.set('equipment',search.value.trim().slice(0,160));url.hash='enquire';request.href=url.pathname+url.search+url.hash;
 }
 function reset(){category='all';search.value=''; sort.value='featured';render();}
 filters.forEach(btn=>btn.addEventListener('click',()=>{category=btn.dataset.filter;render();}));
 search.addEventListener('input',render);sort.addEventListener('change',render);
 document.getElementById('eq-clear').addEventListener('click',reset);
 document.getElementById('eq-reset').addEventListener('click',reset);
 const params=new URLSearchParams(location.search),q=params.get('q');if(q)search.value=q.slice(0,160);
 // Preserve previous inbound studio and DJ links while retaining a single catalogue.
 const hash=location.hash;if(hash==='#studio'){category='Recording';}else if(hash==='#dj-lighting'){category='DJ';}if(['#studio','#dj-lighting','#ranges'].includes(hash)){document.getElementById('catalogue').scrollIntoView();}
 render();
})();