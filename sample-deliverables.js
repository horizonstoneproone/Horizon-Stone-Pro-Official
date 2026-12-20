/* Sample Deliverables: category filter + CAD sheet lightbox. CSP-safe, no inline script. */
(function(){
  var d=document,w=window;
  var RM=!!(w.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---- category filter ---- */
  var chips=[].slice.call(d.querySelectorAll('[data-sd-filter]'));
  var sections=[].slice.call(d.querySelectorAll('[data-sd-svc]'));
  var empty=d.querySelector('.sd-empty');
  var valid=['all','01-roofing','02-civil','03-commercial-csi','04-residential-framing','05-industrial-steel','06-renewable-solar'];
  function apply(cat,push){
    if(valid.indexOf(cat)<0)cat='all';
    chips.forEach(function(c){
      var on=c.getAttribute('data-sd-filter')===cat;
      c.classList.toggle('on',on);
      if(on)c.setAttribute('aria-current','true');else c.removeAttribute('aria-current');
    });
    var shown=0;
    sections.forEach(function(sec){
      var ok=cat==='all'||sec.getAttribute('data-sd-svc')===cat;
      sec.hidden=!ok;
      if(ok)shown++;
    });
    if(empty)empty.hidden=shown>0;
    if(push&&w.history&&history.replaceState){
      history.replaceState(null,'',cat==='all'?location.pathname:('#'+cat));
    }
  }
  if(chips.length){
    chips.forEach(function(c){
      c.addEventListener('click',function(){apply(c.getAttribute('data-sd-filter'),true);});
    });
    apply((location.hash||'').replace('#','')||'all',false);
    w.addEventListener('hashchange',function(){apply((location.hash||'').replace('#','')||'all',true);});
  }

  /* ---- lightbox ---- */
  var sets=d.querySelectorAll('.lbset ul[data-g]');
  if(!sets.length)return;
  var groups={};
  sets.forEach(function(ul){
    groups[ul.getAttribute('data-g')]=[].map.call(ul.querySelectorAll('a'),function(a){
      return{href:a.getAttribute('href'),cap:a.getAttribute('data-cap')||'',alt:a.getAttribute('data-alt')||'',w:+a.getAttribute('data-w')||0,h:+a.getAttribute('data-h')||0};
    });
  });
  var X='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var L='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var R='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  var box=null,items=[],idx=0,opener=null,img,cap,num,sx=0,sy=0;
  function build(){
    box=d.createElement('div');box.className='sx';box.hidden=true;
    box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Sample Deliverables sheet viewer');
    box.innerHTML='<div class="sx-bar"><div class="sx-t"><span class="sx-n"></span><span class="sx-c"></span></div>'+
      '<button type="button" class="sx-x" aria-label="Close viewer">'+X+'</button></div>'+
      '<div class="sx-main"><button type="button" class="sx-p" aria-label="Previous sheet">'+L+'</button>'+
      '<div class="sx-stage"><button type="button" class="sx-img" aria-label="Toggle zoom"><img alt=""></button></div>'+
      '<button type="button" class="sx-nx" aria-label="Next sheet">'+R+'</button></div>'+
      '<p class="sx-h">Tap image to zoom · Esc or tap outside to close · Sample Deliverable, not for construction</p>';
    d.body.appendChild(box);
    img=box.querySelector('.sx-img img');cap=box.querySelector('.sx-c');num=box.querySelector('.sx-n');
    box.querySelector('.sx-x').addEventListener('click',close);
    box.querySelector('.sx-p').addEventListener('click',function(){go(-1)});
    box.querySelector('.sx-nx').addEventListener('click',function(){go(1)});
    box.querySelector('.sx-img').addEventListener('click',function(ev){ev.stopPropagation();box.classList.toggle('z');var s=box.querySelector('.sx-stage');s.scrollLeft=0;s.scrollTop=0;});
    box.addEventListener('click',function(ev){
      var t=ev.target;
      if(t.closest('.sx-x,.sx-p,.sx-nx,.sx-img'))return;
      if(t.closest('.sx-bar')&&!t.classList.contains('sx-bar'))return;
      close();
    });
    box.addEventListener('touchstart',function(ev){var t=ev.changedTouches[0];sx=t.clientX;sy=t.clientY;},{passive:true});
    box.addEventListener('touchend',function(ev){
      if(box.classList.contains('z'))return;
      var t=ev.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;
      if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)go(dx<0?1:-1);
    },{passive:true});
    box.addEventListener('keydown',trap);
  }
  function show(i){
    idx=(i+items.length)%items.length;
    var it=items[idx];
    box.classList.remove('z');
    img.removeAttribute('width');img.removeAttribute('height');
    if(it.w&&it.h){img.setAttribute('width',it.w);img.setAttribute('height',it.h);}
    img.src=it.href;img.alt=it.alt;
    cap.textContent=it.cap;
    num.textContent='Sheet '+(idx+1)+' of '+items.length;
    var s=box.querySelector('.sx-stage');s.scrollLeft=0;s.scrollTop=0;
    var n=items[(idx+1)%items.length];if(n&&n.href!==it.href){var p=new Image();p.src=n.href;}
  }
  function go(n){if(items.length>1)show(idx+n);}
  function open(g,href,from){
    if(!box)build();
    items=groups[g]||[];if(!items.length)return;
    var i=0;items.forEach(function(it,k){if(it.href===href)i=k;});
    opener=from;
    box.classList.toggle('one',items.length<2);
    box.hidden=false;
    d.documentElement.classList.add('sx-lock');
    show(i);
    if(RM)box.classList.add('on');else requestAnimationFrame(function(){box.classList.add('on');});
    box.querySelector('.sx-x').focus();
  }
  function close(){
    if(!box||box.hidden)return;
    box.classList.remove('on','z');box.hidden=true;
    d.documentElement.classList.remove('sx-lock');
    if(opener&&opener.focus)opener.focus();
  }
  function trap(ev){
    if(ev.key!=='Tab')return;
    var f=[].filter.call(box.querySelectorAll('button'),function(b){return b.offsetParent!==null;});
    if(!f.length)return;
    var a=f[0],z=f[f.length-1];
    if(ev.shiftKey&&d.activeElement===a){ev.preventDefault();z.focus();}
    else if(!ev.shiftKey&&d.activeElement===z){ev.preventDefault();a.focus();}
  }
  d.addEventListener('keydown',function(ev){
    if(!box||box.hidden)return;
    if(ev.key==='Escape'){ev.preventDefault();close();}
    else if(ev.key==='ArrowLeft')go(-1);
    else if(ev.key==='ArrowRight')go(1);
  });
  d.addEventListener('click',function(ev){
    var a=ev.target.closest&&ev.target.closest('a[data-lb]');
    if(!a)return;
    if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.button)return;
    ev.preventDefault();
    open(a.getAttribute('data-lb'),a.getAttribute('href'),a);
  });
})();
