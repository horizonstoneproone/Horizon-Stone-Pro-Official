(function(){
  var b=document.getElementById('cookie-banner');
  if(b){
    var choice=null;
    try{
      choice=localStorage.getItem('hsp-cookie-consent');
      if(choice!=='accepted'&&choice!=='declined'){
        if(localStorage.getItem('hsp-cookie')==='1'||localStorage.getItem('hsp_cookie_ok')==='1') choice='accepted';
      }
    }catch(e){}
    if(choice==='accepted'||choice==='declined') b.classList.add('hide');
    function saveChoice(v){
      try{
        localStorage.setItem('hsp-cookie-consent',v);
        localStorage.setItem('hsp-cookie',v==='accepted'?'1':'0');
        localStorage.setItem('hsp_cookie_ok',v==='accepted'?'1':'0');
      }catch(e){}
      window.HSP_CONSENT=v;
      b.classList.add('hide');
    }
    var a=document.getElementById('cookie-accept');
    if(a)a.addEventListener('click',function(){
      saveChoice('accepted');
      if(typeof window.__hspLoadTrackers==='function') window.__hspLoadTrackers();
    });
    var dcl=document.getElementById('cookie-decline');
    if(dcl)dcl.addEventListener('click',function(){
      saveChoice('declined');
      window['ga-disable-G-XH3NT91CM4']=true;
    });
  }
  var t=document.getElementById('extra-toggle');
  if(t){var x=document.getElementById('extra-fields');t.addEventListener('click',function(){var o=x.classList.toggle('open');t.textContent=(o?'− Hide':'+ Add')+' project details (optional)';});}
  var f=document.getElementById('contact-form');
  if(f){
    var sending=false,sent=false;
    var btn=f.querySelector('button[type="submit"]');
    var btnHtml=btn?btn.innerHTML:'';
    var ok=document.getElementById('form-ok');
    var err=document.getElementById('form-err');
    var status=document.createElement('p');
    status.className='fine form-status';
    status.id='form-status';
    status.setAttribute('role','status');
    status.setAttribute('aria-live','polite');
    status.hidden=true;
    if(btn&&btn.nextSibling)f.insertBefore(status,btn.nextSibling);else f.appendChild(status);
    if(err){
      err.textContent='';
      err.appendChild(document.createTextNode('We could not send your request. Please try again, or email '));
      var ml=document.createElement('a');ml.href='mailto:sales@horizonstonepro.com';ml.textContent='sales@horizonstonepro.com';
      err.appendChild(ml);
      err.appendChild(document.createTextNode(' or call '));
      var tl=document.createElement('a');tl.href='tel:+17703558848';tl.textContent='(770) 355-8848';
      err.appendChild(tl);
      err.appendChild(document.createTextNode('.'));
      err.setAttribute('role','alert');
    }
    function setSending(on){
      if(!btn)return;
      btn.disabled=on;
      if(on){
        btn.innerHTML='';
        var sp=document.createElement('span');sp.className='form-spin';sp.setAttribute('aria-hidden','true');
        btn.appendChild(sp);
        btn.appendChild(document.createTextNode('Sending\u2026'));
        btn.classList.add('is-sending');
      }else{
        btn.innerHTML=btnHtml;
        btn.classList.remove('is-sending');
      }
    }
    f.addEventListener('submit',function(e){
      e.preventDefault();
      if(sending||sent)return;
      sending=true;
      if(err)err.hidden=true;
      if(ok)ok.hidden=true;
      setSending(true);
      f.setAttribute('aria-busy','true');
      status.textContent='Sending your request\u2026';
      status.hidden=false;
      var slow=setTimeout(function(){
        status.textContent='Still sending, this can take up to a minute. Please keep this page open.';
      },5000);
      var ctrl=typeof AbortController==='function'?new AbortController():null;
      var timedOut=false;
      var killer=setTimeout(function(){timedOut=true;if(ctrl)ctrl.abort();},90000);
      var opts={method:'POST',headers:{'Accept':'application/json'},body:new FormData(f)};
      if(ctrl)opts.signal=ctrl.signal;
      var confirmed=false;
      fetch('https://formsubmit.co/ajax/sales@horizonstonepro.com',opts).then(function(response){
        if(!response.ok) throw new Error('Submission failed');
        return response.json();
      }).then(function(data){
        if(timedOut) throw new Error('Timed out');
        if(!data||!(data.success===true||data.success==='true')) throw new Error('Submission not confirmed');
        confirmed=true;
        clearTimeout(slow);clearTimeout(killer);
        sending=false;sent=true;
        f.removeAttribute('aria-busy');
        status.hidden=true;status.textContent='';
        if(btn){btn.innerHTML=btnHtml;btn.classList.remove('is-sending');btn.disabled=true;}
        if(ok)ok.hidden=false;
        if(typeof fbq==='function') fbq('track','Lead');
        if(typeof gtag==='function') gtag('event','generate_lead',{event_category:'form'});
      }).catch(function(){
        if(confirmed)return;
        clearTimeout(slow);clearTimeout(killer);
        sending=false;
        f.removeAttribute('aria-busy');
        status.hidden=true;status.textContent='';
        setSending(false);
        if(err){
          err.firstChild.textContent=timedOut?'Your request is taking too long to send and could not be confirmed. Please try again, or email ':'We could not send your request. Please try again, or email ';
          err.hidden=false;
        }
      });
    });
  }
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

/* ===== Motion layer: reveals, counters, header, marquee, tilt, accordion (vanilla, same-origin, CSP-safe) ===== */
(function(){
  'use strict';
  var d=document,root=d.documentElement,w=window;
  var rm=!!(w.matchMedia&&w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var fine=!!(w.matchMedia&&w.matchMedia('(hover: hover) and (pointer: fine)').matches);
  var hasIO='IntersectionObserver' in w;
  root.classList.add('js');
  if(rm)root.classList.add('rm');
  function $(s,c){return Array.prototype.slice.call((c||d).querySelectorAll(s));}
  function el(tag,cls){var e=d.createElement(tag);if(cls)e.className=cls;return e;}
  function clamp(v,a,b){return v<a?a:(v>b?b:v);}

  /* ---- word-by-word headline reveal ---- */
  function splitWords(h){
    if(h.getAttribute('data-split'))return;
    h.setAttribute('data-split','1');
    h.setAttribute('aria-label',h.textContent.replace(/\s+/g,' ').trim());
    var n=0;
    (function walk(node){
      Array.prototype.slice.call(node.childNodes).forEach(function(c){
        if(c.nodeType===3){
          var frag=d.createDocumentFragment();
          c.nodeValue.split(/(\s+)/).forEach(function(p){
            if(!p)return;
            if(/^\s+$/.test(p)){frag.appendChild(d.createTextNode(' '));return;}
            var o=el('span','w');o.setAttribute('aria-hidden','true');
            var i=el('span');i.textContent=p;i.style.setProperty('--i',n++);
            o.appendChild(i);frag.appendChild(o);
          });
          node.replaceChild(frag,c);
        }else if(c.nodeType===1&&c.tagName!=='BR'){walk(c);}
      });
    })(h);
    h.classList.add('split');
  }

  /* ---- hero / page-header technical overlay ---- */
  function addHud(fig){
    if(fig.querySelector('.hud'))return;
    var ns='http://www.w3.org/2000/svg';
    var h=el('div','hud');h.setAttribute('aria-hidden','true');
    var svg=d.createElementNS(ns,'svg');
    svg.setAttribute('width','100%');svg.setAttribute('height','100%');svg.setAttribute('preserveAspectRatio','none');
    function ln(x1,y1,x2,y2,cls,i){
      var l=d.createElementNS(ns,'line');
      l.setAttribute('x1',x1);l.setAttribute('y1',y1);l.setAttribute('x2',x2);l.setAttribute('y2',y2);
      l.setAttribute('pathLength','1');l.setAttribute('class',cls);l.style.setProperty('--i',i);
      svg.appendChild(l);
    }
    [16.66,33.33,50,66.66,83.33].forEach(function(p,i){ln(p+'%','0',p+'%','100%','gl',i);});
    [25,50,75].forEach(function(p,i){ln('0',p+'%','100%',p+'%','gl',i+5);});
    ln('8%','26','92%','26','gd',8);ln('8%','19','8%','33','gd',9);ln('92%','19','92%','33','gd',9);ln('50%','21','50%','31','gd',10);
    ln('64%','38%','76%','38%','gd',11);ln('70%','32%','70%','44%','gd',11);
    var c=d.createElementNS(ns,'circle');c.setAttribute('cx','70%');c.setAttribute('cy','38%');c.setAttribute('r','15');c.setAttribute('class','xh');svg.appendChild(c);
    h.appendChild(svg);
    ['c1','c2','c3','c4'].forEach(function(k){h.appendChild(el('i','c '+k));});
    h.appendChild(el('b','scan'));
    var t=el('span','hl');t.textContent='EPCM';h.appendChild(t);
    fig.appendChild(h);
  }

  /* ---- headings, hero ---- */
  $('h1').forEach(function(h){if(h.closest('[data-r],.hero'))return;splitWords(h);});
  $('.hero figure.heroimg,.ph2 figure').forEach(addHud);
  $('.herol>*,.ph2 .wrap>div>*').forEach(function(e,i){
    var k=Array.prototype.indexOf.call(e.parentNode.children,e);
    e.style.setProperty('--k',k);
  });

  /* ---- header: shrink + blur on scroll, progress bar ---- */
  var hd=$('.hd')[0];
  var sp=el('div','sp');sp.setAttribute('aria-hidden','true');
  var spi=el('i');sp.appendChild(spi);d.body.appendChild(sp);

  /* ---- scroll-driven pieces ---- */
  var heroFigs=$('.heroimg,.ph2 figure');
  var xtl=$('.xtl')[0];
  var prose=$('.art .prose')[0];
  var xts=xtl?$('.xt',xtl):[];
  var ticking=false;
  function frame(){
    ticking=false;
    var y=w.pageYOffset||root.scrollTop||0;
    var vh=w.innerHeight;
    if(hd)hd.classList.toggle('sc',y>24);
    var max=Math.max(1,root.scrollHeight-vh);
    var pgp=clamp(y/max,0,1);
    if(prose){var pr=prose.getBoundingClientRect();pgp=clamp((vh*0.75-pr.top)/(pr.height+vh*0.15),0,1);}
    spi.style.transform='scaleX('+pgp.toFixed(4)+')';
    if(!rm){
      heroFigs.forEach(function(f){
        var r=f.getBoundingClientRect();
        if(r.bottom<-50||r.top>vh)return;
        f.style.setProperty('--py',(clamp(-r.top,-200,400)*0.12).toFixed(1)+'px');
      });
    }
    if(xtl){
      var head=vh*0.62,r2=xtl.getBoundingClientRect();
      xtl.style.setProperty('--p',clamp((head-r2.top)/r2.height,0,1).toFixed(4));
      xts.forEach(function(x){x.classList.toggle('on',x.getBoundingClientRect().top+46<head);});
    }
  }
  function onScroll(){if(!ticking){ticking=true;w.requestAnimationFrame(frame);}}
  w.addEventListener('scroll',onScroll,{passive:true});
  w.addEventListener('resize',onScroll,{passive:true});
  frame();

  /* ---- reveal on scroll ---- */
  if(!rm&&hasIO){
    var FADE=[
      '.eyebrow','.shead .sub','.fedtop>p','.pillar','.wrow','.dcard','.step','.fcard','.pcard','.tq','.xsvc','.xcat>.xl','.xchip','.xp','.xr',
      '.xtools article','.xfi div','.xnotes div','.xt','.also>*','.naics>*','.lbody>*','.qgrid>.ql>*','.qgrid>div>*:not(.form)','.form','.cgrid2>div>*',
      '.crows>div','.cbb>*','.cbg>div>p','.fnote','.xbig','.cta.center','.legend','.ft .ftgrid>div','.rlist li','.pnote','.toc','.acc details','.pgx>*:not(.toc)>*','.stats>div','.whyl>.eyebrow','.covgrid>div:first-child>.sub','.sub','.nfeat','.ncard','.nfacts span','.nfact','.nmc>*','.leader','.nhead','.nempty','.nghc','.mcontact','.nmedia-in>div','.share','.art-foot','.prose>*'
    ].join(',');
    var UNMASK='.pph,.whyimg,.tcard,.gal figure,.xl figure,.xsp,.dcard,.xi,.lport,.ql,.ncard,.nfeat,.art-img,.prose figure';
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){
        if(!e.isIntersecting)return;
        var t=e.target;io.unobserve(t);
        t.classList.add('in');
        var life=parseFloat(t.getAttribute('data-life')||'1500');
        w.setTimeout(function(){t.classList.remove('rv','rvc','rvw','in');},life);
      });
    },{threshold:0.12,rootMargin:'0px 0px -6% 0px'});
    function stagger(list,cls,max){
      var seen=new Map();
      list.forEach(function(e){
        if(e.classList.contains('rv')||e.closest('[data-r]'))return;
        if(e.tagName==='H2'||e.closest('.herol,.ph2 .wrap>div,.cookie,.mnav'))return;
        var p=e.parentNode,i=seen.get(p)||0;seen.set(p,i+1);
        var base=e.closest('.hero')?0.75:0;
        e.style.setProperty('--d',(e.closest('.prose')?0:(base+Math.min(i,max)*0.09)).toFixed(2)+'s');
        e.classList.add(cls);io.observe(e);
      });
    }
    stagger($(FADE),'rv',7);
    /* photos: unmask (wipe + settle) - the container is observed, the image is clipped */
    var seenU=new Map();
    $(UNMASK).forEach(function(c){
      var img=c.querySelector('img');
      if(!img||c.closest('.ph2,.hero,.cookie,[data-r]'))return;
      img.classList.add('rvi');
      if(!c.classList.contains('rv')){
        var p=c.parentNode,i=seenU.get(p)||0;seenU.set(p,i+1);
        c.style.setProperty('--d',(Math.min(i,5)*0.12).toFixed(2)+'s');
        io.observe(c);
      }
      c.classList.add('rvc');
      c.setAttribute('data-life','2600');
    });
    /* steps: draw connecting line + pop the numbered nodes in sequence */
    $('.steps:not([data-r])').forEach(function(s){
      s.classList.add('rvl');io.observe(s);
      $('.step',s).forEach(function(st,i){st.style.setProperty('--d',(i*0.4).toFixed(2)+'s');st.setAttribute('data-life','3500');});
    });
    $('.steps').forEach(function(s){s.setAttribute('data-life','999999');});
    /* section headings: word reveal when scrolled in */
    $('h2').forEach(function(h){
      if(h.closest('.cookie,[data-r]'))return;
      splitWords(h);h.classList.add('rvw');io.observe(h);h.setAttribute('data-life','2600');
    });
    /* coverage map ripple */
    $('.map i').filter(function(t){return !t.closest('[data-r]');}).forEach(function(t){
      var c=parseInt((t.style.gridColumn||'1'),10),r=parseInt((t.style.gridRow||'1'),10);
      t.style.setProperty('--d',((c+r)*0.04).toFixed(2)+'s');t.classList.add('rv','rvm');io.observe(t);t.setAttribute('data-life','2500');
    });
  }

  /* ---- animated counters (existing figures only) ---- */
  var cs=$('.stats b,.amt b,.xp b,.xn').filter(function(e){return !e.closest('[data-r],[data-count]')&&!e.querySelector('[data-count]');});
  function parts(txt){return txt.split(/(\d[\d,]*)/);}
  cs.forEach(function(e){
    var txt=e.textContent;
    if(!/\d/.test(txt))return;
    e.setAttribute('data-final',txt);
    if(rm||!hasIO)return;
    var iw=e.offsetWidth;
    e.style.minWidth=iw+'px';
    e.classList.add('cnt');
    e.setAttribute('aria-label',txt);
    function render(p){
      var out=parts(txt).map(function(s,i){
        if(i%2===0)return s;
        var target=parseInt(s.replace(/,/g,''),10);
        var v=Math.round(target*p);
        var str=s.indexOf(',')>-1?v.toLocaleString('en-US'):String(v);
        while(s.charAt(0)==='0'&&str.length<s.length)str='0'+str;
        return str;
      }).join('');
      e.textContent=out;
    }
    /* Keep the real value from the HTML until the count-up actually starts; always end on it. */
    function finish(){e.textContent=txt;e.style.minWidth='';e.classList.remove('cnt');}
    var cio=new IntersectionObserver(function(es){
      es.forEach(function(en){
        if(!en.isIntersecting)return;
        cio.unobserve(e);
        var delay=e.closest('.hero')?900:150,dur=1500,t0=null;
        function step(ts){
          if(t0===null)t0=ts;
          var p=clamp((ts-t0)/dur,0,1);
          if(p<1){render(1-Math.pow(1-p,3));w.requestAnimationFrame(step);}else finish();
        }
        w.setTimeout(function(){render(0);w.requestAnimationFrame(step);},delay);
        w.setTimeout(finish,delay+dur+1500);
      });
    },{threshold:0.6});
    cio.observe(e);
  });

  /* ---- marquee / ticker ---- */
  var mq=$('.marq')[0];
  if(mq&&!rm){
    var wrap=mq.querySelector('.wrap');
    if(wrap){
      var items=$('span',wrap).map(function(s){return s.textContent;});
      items=items.concat(['SAM.gov registered','UEI T451VASXDSR7','CAGE 22J81','EPCM']);
      var track=el('div','mq-track');
      for(var g=0;g<4;g++){
        var grp=el('div','mq-g');
        if(g>0)grp.setAttribute('aria-hidden','true');
        items.forEach(function(t){var s=el('span');s.textContent=t;grp.appendChild(s);});
        track.appendChild(grp);
      }
      wrap.setAttribute('aria-label',items.join(', '));
      wrap.textContent='';wrap.appendChild(track);wrap.classList.add('mq-on');
      var half=track.scrollWidth/2;
      track.style.setProperty('--mqd',Math.max(20,Math.round(half/60))+'s');
    }
  }

  /* ---- cursor spotlight + tilt (desktop pointers only) ---- */
  if(fine&&!rm){
    $('.dcard,.pcard,.xsvc,.fcard,.tq,.xtools article,.need,.xfi div,.ncard').filter(function(c){return !c.closest('[data-r]');}).forEach(function(c){
      c.classList.add('spot');
      var tilt=c.matches('.dcard,.pcard,.xsvc,.fcard,.ncard');
      if(tilt)c.classList.add('tilt');
      var pend=null,pe=null;
      function paint(){
        pend=null;var r=c.getBoundingClientRect();
        var x=pe.clientX-r.left,y=pe.clientY-r.top;
        c.style.setProperty('--mx',x.toFixed(0)+'px');c.style.setProperty('--my',y.toFixed(0)+'px');
        if(tilt){
          c.style.setProperty('--ry',(((x/r.width)-.5)*6).toFixed(2)+'deg');
          c.style.setProperty('--rx',(((y/r.height)-.5)*-6).toFixed(2)+'deg');
        }
      }
      c.addEventListener('pointermove',function(e){pe=e;if(!pend)pend=w.requestAnimationFrame(paint);},{passive:true});
      c.addEventListener('pointerleave',function(){
        if(pend){w.cancelAnimationFrame(pend);pend=null;}
        c.style.setProperty('--rx','0deg');c.style.setProperty('--ry','0deg');
      });
    });
  }

  /* ---- FAQ accordion: smooth height ---- */
  $('.acc details').forEach(function(det){
    var sum=det.querySelector('summary');
    if(!sum||rm||!det.animate)return;
    sum.addEventListener('click',function(e){
      e.preventDefault();
      if(det._a){det._a.cancel();det._a=null;}
      var opening=!det.open;
      var start=det.offsetHeight;
      det.style.overflow='hidden';
      var end;
      if(opening){det.open=true;end=det.offsetHeight;}
      else{end=sum.offsetHeight+(det.offsetHeight-det.clientHeight);}
      var body=det.querySelector('.aa');
      if(body&&body.animate&&opening)body.animate({opacity:[0,1],transform:['translateY(-8px)','translateY(0)']},{duration:420,easing:'ease-out'});
      var a=det.animate({height:[start+'px',end+'px']},{duration:360,easing:'cubic-bezier(.2,.7,.1,1)'});
      det._a=a;
      a.onfinish=function(){if(!opening)det.open=false;det.style.overflow='';det._a=null;};
      a.oncancel=function(){det.style.overflow='';};
    });
  });
})();

/* ===== News: category filter + copy-link (progressive enhancement) ===== */
(function(){
  'use strict';
  var d=document;
  function $(s,c){return Array.prototype.slice.call((c||d).querySelectorAll(s));}
  /* category filter chips: plain links without JS, instant filter with JS */
  var bar=d.querySelector('.nfilter');
  if(bar){
    var chips=$('[data-filter]');
    var cards=$('.ngrid .ncard');
    var none=d.querySelector('.nnone');
    var valid=['all','press-release','team','article','project'];
    var apply=function(cat,push){
      if(valid.indexOf(cat)<0)cat='all';
      chips.forEach(function(c){
        var on=c.getAttribute('data-filter')===cat&&c.classList.contains('nchip');
        if(c.classList.contains('nchip')){c.classList.toggle('on',on);if(on)c.setAttribute('aria-current','true');else c.removeAttribute('aria-current');}
      });
      var shown=0;
      cards.forEach(function(card){
        var ok=cat==='all'||card.getAttribute('data-cat')===cat;
        var was=card.hasAttribute('hidden');
        card.hidden=!ok;
        if(ok){
          card.style.setProperty('--n',shown);shown++;
          if(was&&push){card.classList.remove('nshow');void card.offsetWidth;card.classList.add('nshow');}
        }
      });
      if(none)none.hidden=shown>0;
      if(push&&w.history&&history.replaceState)history.replaceState(null,'',cat==='all'?location.pathname:'#'+cat);
    };
    var w=window;
    chips.forEach(function(c){c.addEventListener('click',function(e){e.preventDefault();apply(c.getAttribute('data-filter'),true);});});
    apply((location.hash||'').replace('#','')||'all',false);
    w.addEventListener('hashchange',function(){apply((location.hash||'').replace('#','')||'all',true);});
  }
  /* copy link */
  $('[data-copy-link]').forEach(function(btn){
    var label=btn.querySelector('span');
    var orig=label?label.textContent:'';
    btn.addEventListener('click',function(){
      var c=d.querySelector('link[rel="canonical"]');
      var url=(c&&c.href&&c.href.indexOf('{{')<0)?c.href:location.href;
      var done=function(ok){
        if(label)label.textContent=ok?'Link copied':'Copy failed';
        btn.classList.toggle('copied',ok);
        window.setTimeout(function(){if(label)label.textContent=orig;btn.classList.remove('copied');},2200);
      };
      if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(url).then(function(){done(true);},function(){done(false);});}
      else{
        var t=d.createElement('textarea');t.value=url;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity='0';d.body.appendChild(t);t.select();
        var ok=false;try{ok=d.execCommand('copy');}catch(e){}
        d.body.removeChild(t);done(ok);
      }
    });
  });
})();

/* ===== Blueprint motion core: [data-r] reveals, counters, header state, mobile menu (vanilla, same-origin, CSP-safe) ===== */
(()=>{const d=document,de=d.documentElement,RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
de.classList.add('js');if(RM)de.classList.add('rm');
const hd=d.querySelector('.hd'),bar=d.querySelector('.prog');
const onS=()=>{const y=scrollY;hd&&hd.classList.toggle('scrolled',y>30);if(bar){const m=de.scrollHeight-innerHeight;bar.style.transform='scaleX('+(m>0?Math.min(1,y/m):0)+')'}};
addEventListener('scroll',onS,{passive:true});onS();
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12,rootMargin:'0px 0px -5% 0px'});
d.querySelectorAll('[data-r]').forEach(el=>RM?el.classList.add('in'):io.observe(el));
const fmt=n=>n>=1000?n.toLocaleString('en-US'):String(n);
const cio=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;cio.unobserve(e.target);if(RM)return;const el=e.target,to=+el.dataset.count,pre=el.dataset.pre||'',suf=el.dataset.suf||'',t0=performance.now(),dur=+(el.dataset.dur||1700);
const fin=el.textContent;const done=()=>{el.textContent=fin};
const st=t=>{const k=Math.max(0,Math.min(1,(t-t0)/dur)),v=Math.round(to*(1-Math.pow(1-k,4)));if(k<1){el.textContent=pre+fmt(v)+suf;requestAnimationFrame(st)}else done()};el.textContent=pre+'0'+suf;requestAnimationFrame(st);setTimeout(done,dur+1500)}),{threshold:.6});
d.querySelectorAll('[data-count]').forEach(el=>cio.observe(el));
const mb=d.querySelector('.burger');mb&&mb.addEventListener('click',()=>{const o=de.classList.toggle('menu-open');mb.setAttribute('aria-expanded',o)});
d.querySelectorAll('.mnav a').forEach(a=>a.addEventListener('click',()=>de.classList.remove('menu-open')));
window.HSP={RM,d,de};
})();

/* E · Blueprint: live crosshair readout + parallax on hero */
(()=>{const {RM,d}=window.HSP;const h=d.querySelector('.hero');if(!h||RM||!h.querySelector('.xrd'))return;
const img=h.querySelector('.hbg img'),r=h.querySelector('.xrd');let raf=0,mx=0,my=0;
h.addEventListener('pointermove',ev=>{const b=h.getBoundingClientRect();mx=ev.clientX-b.left;my=ev.clientY-b.top;if(!raf)raf=requestAnimationFrame(()=>{raf=0;h.style.setProperty('--mx',mx+'px');h.style.setProperty('--my',my+'px');r.textContent='X '+String(Math.round(mx)).padStart(4,'0')+' · Y '+String(Math.round(my)).padStart(4,'0')})});
addEventListener('scroll',()=>{const y=scrollY;if(y<innerHeight*1.2)h.style.setProperty('--py',y);d.querySelector('.bp').style.transform='translateY('+(y*.18)+'px)';},{passive:true});
d.querySelectorAll('.tcard,.pillar,.fcard').forEach(c=>{c.addEventListener('pointermove',ev=>{const b=c.getBoundingClientRect();c.style.setProperty('--gx',(ev.clientX-b.left)+'px');c.style.setProperty('--gy',(ev.clientY-b.top)+'px')})});
})();


/* ===== Blueprint page headers: grid paper, drawn linework and crosshair readout on every inner page ===== */
(function(){
  var d=document;
  var RM=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  var SVG='<svg class="bp" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
    '<g class="dr d1"><path d="M0 70H1440M0 450H1440M96 0V520M1344 0V520"/></g>'+
    '<g class="dr d2"><path d="M96 488H760M96 478V498M760 478V498M428 482V494"/><path d="M1396 70V450M1386 70H1406M1386 450H1406"/></g>'+
    '<g class="dr d3"><circle cx="1180" cy="300" r="96"/><circle cx="1180" cy="300" r="38"/><path d="M1060 300H1300M1180 180V420"/></g>'+
    '<g class="dr d4"><path d="M860 70L940 150H1100"/><rect x="1236" y="96" width="72" height="72"/></g>'+
    '<g class="lb"><text x="104" y="62">A</text><text x="1352" y="62">B</text><text x="104" y="470">1</text><text x="1352" y="470">2</text></g></svg>';
  d.querySelectorAll('.ph2').forEach(function(s){
    if(s.querySelector(':scope>.bp'))return;
    s.insertAdjacentHTML('afterbegin',SVG);
    var g=d.createElement('div');g.className='hgrid';g.setAttribute('aria-hidden','true');s.insertBefore(g,s.firstChild);
    if(RM)return;
    var xh=d.createElement('div');xh.className='xh';xh.setAttribute('aria-hidden','true');
    xh.innerHTML='<i class="xv"></i><i class="xhz"></i><span class="xrd">X 0000 · Y 0000</span>';
    s.insertBefore(xh,s.firstChild);
    var r=xh.querySelector('.xrd'),raf=0,mx=0,my=0;
    s.addEventListener('pointermove',function(ev){
      var b=s.getBoundingClientRect();mx=ev.clientX-b.left;my=ev.clientY-b.top;
      if(!raf)raf=requestAnimationFrame(function(){raf=0;s.style.setProperty('--mx',mx+'px');s.style.setProperty('--my',my+'px');
        r.textContent='X '+String(Math.round(mx)).padStart(4,'0')+' · Y '+String(Math.round(my)).padStart(4,'0');});
    },{passive:true});
  });
})();


/* ===== Compact service lists: always open on desktop, collapsible on phones ===== */
(function(){
  var ds=document.querySelectorAll('.svacc details');
  if(!ds.length||!window.matchMedia)return;
  var mq=window.matchMedia('(max-width:720px)');
  function sync(){
    for(var i=0;i<ds.length;i++){
      var d=ds[i];
      d.open=mq.matches?d.hasAttribute('data-keep'):true;
    }
  }
  sync();
  if(mq.addEventListener)mq.addEventListener('change',sync);else if(mq.addListener)mq.addListener(sync);
})();
