(() => {
  const form=document.querySelector('#partnerForm'),status=document.querySelector('#partnerStatus'),submit=document.querySelector('#submitPartner');
  if (!form) return;
  const translations=[...document.querySelectorAll('[data-pt]')].map(e=>[e,e.innerHTML,e.dataset.pt]);
  let lang='en',requestId=crypto.randomUUID();
  function language(value){lang=value==='pt'?'pt':'en';document.documentElement.lang=lang;
    for (const [e,en,pt] of translations) { if(lang==='pt') e.textContent=pt;else e.innerHTML=en; }
    document.querySelectorAll('[data-language]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.language===lang)));
    if(lang==='pt'){form.elements.region.placeholder='Ex.: Algarve, Portugal';form.elements.description.placeholder='Experiência, serviços e equipamentos.';form.elements.rates.placeholder='Moeda, preços por hora/dia/projeto, IVA, transporte e mínimos.';}
    else {form.elements.region.placeholder='e.g. Algarve, Portugal';form.elements.description.placeholder='Relevant experience, services and equipment.';form.elements.rates.placeholder='Currency, day/hour/project rates, VAT, travel, delivery and minimum orders.';}
  }
  document.querySelectorAll('[data-language]').forEach(b=>b.addEventListener('click',()=>language(b.dataset.language)));
  if(new URLSearchParams(location.search).get('lang')==='pt'||navigator.language.toLowerCase().startsWith('pt'))language('pt');
  const message=(en,pt,error=false)=>{status.textContent=lang==='pt'?pt:en;status.dataset.error=String(error);};
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(!form.reportValidity())return;
    const fd=new FormData(form),categories=fd.getAll('category');
    if(!categories.length){message('Choose at least one specialist area.','Selecione pelo menos uma área de especialidade.',true);return;}
    const payload={...Object.fromEntries(fd),categories,language:lang,request_id:requestId,consent:form.elements.consent.checked};
    delete payload.category;
    submit.disabled=true;message('Submitting your application…','A enviar a candidatura…');
    try {
      const response=await fetch('/api/partner-network',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload),cache:'no-store'});
      const result=await response.json();
      if(!response.ok||result.ok!==true)throw new Error(result.error||'Application could not be saved.');
      form.reset();requestId=crypto.randomUUID();message('Application received. Our team will review it privately and contact you if there is a suitable opportunity.','Candidatura recebida. A nossa equipa irá avaliá-la em privado e contactá-lo se houver uma oportunidade adequada.');
    }catch(error){message(error.message||'Could not submit. Try again or email bookings@soundbunker.pt.','Não foi possível enviar. Tente novamente ou envie um email para bookings@soundbunker.pt.',true);}
    finally{submit.disabled=false;}
  });
})();
