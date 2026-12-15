(() => {
 const requestForm=document.querySelector('#tuition-request-form');
 if(!requestForm)return;
 const status=document.querySelector('#tuition-request-status');
 const button=requestForm.querySelector('button[type=submit]');
 let requestId=crypto.randomUUID();
 const savedId=sessionStorage.getItem('sb-tuition-project');
 if(savedId&&/^[0-9a-f-]{36}$/.test(savedId))requestForm.dataset.savedProject=savedId;
 const draftKey='sb-tuition-brief';
 try{const draft=JSON.parse(sessionStorage.getItem(draftKey)||'{}');for(const [key,value]of Object.entries(draft)){const field=requestForm.elements.namedItem(key);if(field&&field.type!=='checkbox')field.value=value;}}catch{}
 requestForm.addEventListener('input',()=>{const draft=Object.fromEntries(new FormData(requestForm));delete draft.terms;sessionStorage.setItem(draftKey,JSON.stringify(draft));});
 requestForm.addEventListener('submit',async event=>{
  event.preventDefault();if(button.disabled||!requestForm.reportValidity())return;
  button.disabled=true;status.textContent='Saving your track brief…';
  try{
   const bearer=await bookingBearer();if(!bearer)throw Error('Sign in to your SoundBunker account first.');
   const input={...Object.fromEntries(new FormData(requestForm)),id:requestId,action:'request',terms:requestForm.elements.terms.checked};
   const response=await fetch('/api/tuition',{method:'POST',headers:{authorization:'Bearer '+bearer,'content-type':'application/json'},body:JSON.stringify(input)});
   const result=await response.json();if(!response.ok)throw Error(result.error||'Could not save your brief.');
   sessionStorage.setItem('sb-tuition-project',result.project.id);sessionStorage.removeItem(draftKey);
   status.replaceChildren(document.createTextNode('Your brief is saved in your private account. '+(result.studioNotified?'The studio has been notified. ':'The studio email alert is pending; your request is visible in the dashboard. ')));
   const link=document.createElement('a');link.href='/client#my-tuition';link.textContent='View my track and sessions';link.className='text-link';status.append(document.createElement('br'),link);
   requestForm.hidden=true;
   const booking=document.querySelector('#book-session');if(!booking.hidden){const next=document.createElement('a');next.href='#book-session';next.textContent='Book my €400 package';next.className='button';status.append(document.createElement('br'),next);}
  }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
 });
 async function boot(){
  try{const active=await bookingSession();if(active){requestForm.hidden=false;document.querySelector('#tuition-signin').hidden=true;}}catch{status.textContent='Sign-in is temporarily unavailable. Please try again shortly.';}
  try{
   const response=await fetch('/api/services',{cache:'no-store'});if(!response.ok)throw Error();const data=await response.json();
   const available=data.services.filter(s=>s.group==='tuition'&&s.enabled===true&&!s.internalOnly);
   for(const node of document.querySelectorAll('[data-tuition-price]')){const item=available.find(s=>s.id===node.dataset.tuitionPrice);if(item)node.textContent=new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR',maximumFractionDigits:2}).format(item.price);}
   document.querySelector('#book-session').hidden=!available.length;
  }catch{const note=document.createElement('p');note.textContent='Online booking is temporarily unavailable. You can still send the studio your brief.';status.append(note);}
 }
 boot();
})();
