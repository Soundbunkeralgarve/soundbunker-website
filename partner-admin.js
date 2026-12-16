(() => {
  const categories=['Studio & audio','Sound & lighting','DJ & musicians','Video & photography','Event production','Web & apps','Design & marketing','Equipment supply','Merchandise & printing','Tutoring','Installation & repair','Other'];
  const states=['prospect','submitted','review','approved','paused','declined'];
  const names={prospect:'Prospect · not contacted',submitted:'Application received',review:'Under review',approved:'Internally approved',paused:'Paused',declined:'Declined'};
  const root=document.querySelector('#pnAdminList'),message=document.querySelector('#pnAdminMessage'),filter=document.querySelector('#pnAdminFilter'),search=document.querySelector('#pnAdminSearch'),create=document.querySelector('#pnAdminCreate');
  if(!root||!message||!filter||!search||!create)return;
  const select=create.elements.categories;for(const c of categories){const o=document.createElement('option');o.value=c;o.textContent=c;select.append(o);}
  let call,records=[],loading=false;
  const el=(tag,text='',cls='')=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  function notice(value,bad=false){message.textContent=value;message.style.color=bad?'#ffc0cd':'';}
  function line(container,title,value){if(!value)return;const p=el('p','', 'muted');p.append(el('strong',title+': '),document.createTextNode(String(value)));p.style.whiteSpace='pre-wrap';container.append(p);}
  function safeLink(url,label){try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol))return null;const a=el('a',label,'text-link');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a;}catch{return null;}}
  function field(form,title,name,value,max,rows){const label=el('label',title),i=el('textarea');i.name=name;i.value=value||'';i.maxLength=max;i.rows=rows;label.append(i);form.append(label);return i;}
  function render(){
    const query=search.value.toLowerCase().trim(),status=filter.value;
    const results=records.filter(r=>(status==='all'||r.status===status)&&(!query||[r.business_name,r.contact_name,r.email,r.region,...(r.categories||[])].join(' ').toLowerCase().includes(query)));
    root.replaceChildren();
    root.append(el('p',results.length+' of '+records.length+' records (latest 250 maximum)','muted'));
    if(!results.length){root.append(el('p','No matching suppliers or applications.','muted'));return;}
    for(const row of results){
      const card=el('article','','control-card pn-admin-card'),header=el('div','','card-head'),details=el('div');
      details.append(el('h3',row.business_name),el('p',(row.categories||[]).join(' · ')+' · '+row.region,'muted'));
      header.append(details,el('span',names[row.status]||row.status,'badge '+(row.status==='approved'?'ok':'')));card.append(header);
      line(card,'Type',row.kind+' / '+(row.source==='prospect'?'Internal prospect':'Private application'));
      line(card,'Contact',row.contact_name);line(card,'Email',row.email);line(card,'Phone',row.phone);
      if(row.website){const a=safeLink(row.website,'Open business website / portfolio ↗');if(a)card.append(a);}
      line(card,'Services',row.description);line(card,'Submitted rates',row.rates);line(card,'Submitted availability',row.availability);line(card,'Insurance (self-reported)',row.insurance);line(card,'Application language',row.language);
      const review=el('details');review.append(el('summary','Review & record commercial terms'));
      const form=el('form','','control-form'),label=el('label','Internal status'),dropdown=el('select');dropdown.name='status';
      for(const s of states){if(row.source==='application'&&s==='prospect')continue;const option=el('option',names[s]);option.value=s;dropdown.append(option);}dropdown.value=row.status;label.append(dropdown);form.append(label);
      field(form,'Agreed rates / pricing (include currency, VAT, travel, delivery, minimums)','agreed_rates',row.agreed_rates,1200,3);
      field(form,'Agreed coverage, availability and lead times','agreed_availability',row.agreed_availability,600,2);
      field(form,'Internal vetting / payment, insurance, warranty and agreement notes','admin_notes',row.admin_notes,3000,4);
      form.append(el('p','Approval is internal only; record written terms and checks first. No public listing, automatic contract, payment or job allocation is triggered.','muted'));
      const save=el('button','Save review','solid-btn');save.type='submit';form.append(save);review.append(form);card.append(review);
      form.addEventListener('submit',async e=>{e.preventDefault();if(!form.reportValidity())return;const payload=Object.fromEntries(new FormData(form));
        if(payload.status==='approved'&&row.status!=='approved'&&!confirm('Mark internally approved? Confirm rates, coverage and vetting are documented. This does not publish or contact the supplier.'))return;
        save.disabled=true;notice('Saving…');
        try{const result=await call('/api/partner-network?action=admin-update',{id:row.id,updated_at:row.updated_at,...payload});records=records.map(r=>r.id===row.id?result.partner:r);render();notice('Review saved. No email or public listing was created.');}
        catch(error){notice(error.message,true);}finally{save.disabled=false;}
      });
      root.append(card);
    }
  }
  async function load(api){call=api;if(loading)return;loading=true;notice('Loading private partner records…');try{const result=await call('/api/partner-network?action=admin-list');records=result.partners||[];render();notice('');}catch(e){root.replaceChildren();notice(e.message,true);}finally{loading=false;}}
  filter.addEventListener('change',render);search.addEventListener('input',render);
  document.querySelector('#pnAdminRefresh').addEventListener('click',()=>{if(call)load(call);});
  create.addEventListener('submit',async e=>{e.preventDefault();if(!call||!create.reportValidity())return;const data=new FormData(create),payload={...Object.fromEntries(data),categories:data.getAll('categories')};const button=create.querySelector('button[type=submit]');button.disabled=true;notice('Saving prospect…');try{const result=await call('/api/partner-network?action=admin-create',payload);records.unshift(result.partner);create.reset();render();notice('Prospect saved privately. No outreach sent.');}catch(e){notice(e.message,true);}finally{button.disabled=false;}});
  window.SBPartners={load};
})();
