(function(){
  var b=document.getElementById('cookie-banner');
  if(b){
    var dismissed=false;
    try{dismissed=localStorage.getItem('hsp-cookie')==='1'||localStorage.getItem('hsp_cookie_ok')==='1';}catch(e){}
    if(dismissed)b.classList.add('hide');
    var a=document.getElementById('cookie-accept');
    if(a)a.addEventListener('click',function(){
      b.classList.add('hide');
      try{localStorage.setItem('hsp-cookie','1');localStorage.setItem('hsp_cookie_ok','1');}catch(e){}
    });
  }
  var t=document.getElementById('extra-toggle');
  if(t){var x=document.getElementById('extra-fields');t.addEventListener('click',function(){var o=x.classList.toggle('open');t.textContent=(o?'− Hide':'+ Add')+' project details (optional)';});}
  var f=document.getElementById('contact-form');
  if(f)f.addEventListener('submit',function(e){
    e.preventDefault();
    var btn=f.querySelector('button[type="submit"]');
    var ok=document.getElementById('form-ok');
    var err=document.getElementById('form-err');
    if(err)err.hidden=true;
    if(btn)btn.disabled=true;
    fetch('https://formsubmit.co/ajax/sales@horizonstonepro.com',{
      method:'POST',
      headers:{'Accept':'application/json'},
      body:new FormData(f)
    }).then(function(response){
      if(!response.ok) throw new Error('Submission failed');
      if(ok)ok.hidden=false;
      if(typeof fbq==='function') fbq('track','Lead');
      if(typeof gtag==='function') gtag('event','generate_lead',{event_category:'form'});
    }).catch(function(){
      if(btn)btn.disabled=false;
      if(err)err.hidden=false;
    });
  });
  function openHash(){var id=location.hash.slice(1);if(!id)return;var d=document.getElementById(id);if(d&&d.tagName==='DETAILS'){d.open=true;}}
  window.addEventListener('hashchange',openHash);openHash();
  var all=document.getElementById('toggle-all');
  if(all)all.addEventListener('click',function(){var ds=document.querySelectorAll('.acc details');var open=all.dataset.o!=='1';ds.forEach(function(d){d.open=open});all.dataset.o=open?'1':'0';all.textContent=open?'Collapse all':'Expand all';});
  document.querySelectorAll('[data-track]').forEach(function(el){
    var isInputLike=el.tagName==='INPUT';
    var evt=isInputLike?'change':'click';
    el.addEventListener(evt,function(){
      var action=el.dataset.track;
      var label=el.dataset.label||'';
      if(typeof fbq==='function'){
        if(action==='quote') fbq('trackCustom','RequestQuote');
        if(action==='pricing') fbq('trackCustom','PricingClick',{plan:label});
        if(action==='call'||action==='email') fbq('track','Contact',{method:action});
        if(action==='capabilities') fbq('trackCustom','CapabilitiesStatementDownload');
      }
      if(typeof gtag==='function') gtag('event',action,{event_category:'engagement',event_label:label});
    });
  });
})();
