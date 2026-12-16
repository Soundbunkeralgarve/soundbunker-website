(() => {
  const form=document.querySelector('#eventForm'),status=document.querySelector('#partnerStatus'),submit=document.querySelector('#eventSubmit');if(!form)return;
  const items=[...document.querySelectorAll('[data-pt]')].map(e=>[e,e.innerHTML,e.dataset.pt]);let lang='en',id=crypto.randomUUID();
  function setLang(v){lang=v==='pt'?'pt':'en';document.documentElement.lang=lang;for(const [e,en,pt] of items){if(lang==='pt')e.textContent=pt;else e.innerHTML=en;}document.querySelectorAll('[data-language]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.language===lang)));form.elements.location.placeholder=lang==='pt'?'Ex.: Quinta do Lago, Algarve':'e.g. Quinta do Lago, Algarve';}
  document.querySelectorAll('[data-language]').forEach(b=>b.addEventListener('click',()=>setLang(b.dataset.language)));
  if(new URLSearchParams(location.search).get('lang')==='pt'||navigator.language.toLowerCase().startsWith('pt'))setLang('pt');
  const msg=(en,pt,error=false)=>{status.textContent=lang==='pt'?pt:en;status.dataset.error=String(error);};
  form.addEventListener('submit',async e=>{e.preventDefault();if(!form.reportValidity())return;const fd=new FormData(form),services=fd.getAll('service');if(!services.length){msg('Choose at least one service.','Selecione pelo menos um serviço.',true);return;}
    const values=Object.fromEntries(fd),brief=['Event type: '+values.type,'Services: '+services.join(', '),'Guests: '+(values.guests||'To discuss'),'Budget: '+(values.budget||'To discuss'),'Phone: '+(values.phone||'Not provided'),'Language: '+lang,'','Details:',values.details||'To discuss'].join('\n').slice(0,3000);
    submit.disabled=true;msg('Sending your enquiry…','A enviar o pedido…');
    try {const response=await fetch('/api/creative-enquiry',{method:'POST',headers:{'content-type':'application/json'},cache:'no-store',body:JSON.stringify({service:'Wedding & event production',mode:'On location',name:values.name,email:values.email,date:values.date,location:values.location,brief,website:values.website,requestId:id})});const result=await response.json();if(!response.ok||result.ok!==true)throw new Error(result.error||'Could not send enquiry.');form.reset();id=crypto.randomUUID();msg('Enquiry received. We will check availability and get back to you with a proposal. Nothing has been booked or charged.','Pedido recebido. Vamos verificar a disponibilidade e responder com uma proposta. Não foi feita qualquer reserva ou cobrança.');}
    catch(error){msg(error.message||'Could not send. Please email bookings@soundbunker.pt.','Não foi possível enviar. Envie um email para bookings@soundbunker.pt.',true);}finally{submit.disabled=false;}
  });
})();
