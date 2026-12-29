const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
$('#year').textContent = new Date().getFullYear();
const menuToggle = $('#menuToggle'), mobileNav = $('#mobileNav');
menuToggle.addEventListener('click', () => { const open = menuToggle.getAttribute('aria-expanded') === 'true'; menuToggle.setAttribute('aria-expanded', String(!open)); mobileNav.hidden = open; });
$$('#mobileNav a').forEach(a => a.addEventListener('click', () => { mobileNav.hidden = true; menuToggle.setAttribute('aria-expanded','false'); }));
function toggleTextSize(){ const large = document.body.classList.toggle('large-text'); $('#textSize').textContent = large ? 'A−' : 'A+'; $('#textSize').setAttribute('aria-label', large ? 'Restore text size' : 'Increase text size'); const mobile=$('#mobileTextSize'); if(mobile) mobile.textContent=large?'A− Restore text size':'A+ Make text larger'; }
$('#textSize').addEventListener('click', toggleTextSize);
$('#mobileTextSize').addEventListener('click', toggleTextSize);

// Start with the visitor's device preference, then remember their explicit choice.
const themeButtons = [$('#themeToggle'), $('#mobileThemeToggle')].filter(Boolean);
function setTheme(theme){
  document.documentElement.dataset.theme=theme;
  const dark=theme==='dark';
  themeButtons.forEach(btn=>{
    btn.setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');
    const label=btn.querySelector('.theme-label');
    if(label) label.textContent=dark?'Light mode':'Dark mode';
    else btn.textContent=dark?'☀ Switch to light mode':'☾ Switch to dark mode';
  });
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta) meta.content=dark?'#101b2b':'#123b83';
}
let savedTheme='';
try{savedTheme=localStorage.getItem('bluehouse-theme')||'';}catch{}
setTheme(savedTheme || (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
themeButtons.forEach(btn=>btn.addEventListener('click',()=>{
  const next=document.documentElement.dataset.theme==='dark'?'light':'dark';
  setTheme(next); try{localStorage.setItem('bluehouse-theme',next);}catch{}
}));

function escapeHTML(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function loadPublicReviews(){
  const target=$('#publicReviews'); if(!target)return;
  try{
    const r=await fetch('/api/reviews'); if(!r.ok)throw new Error('Unavailable');
    const d=await r.json();
    if(!d.reviews.length){target.innerHTML='<p class="empty-state">No public reviews yet. If you have visited the clinic, you can share your experience below.</p>';return;}
    target.innerHTML=d.reviews.map(review=>`<article class="review-card"><div class="review-stars" aria-label="${review.rating} out of 5 stars">${'★'.repeat(review.rating)}${'☆'.repeat(5-review.rating)}</div><p>${escapeHTML(review.message)}</p><b>${escapeHTML(review.first_name)}</b></article>`).join('');
  }catch{target.innerHTML='<p class="empty-state">Reviews could not be loaded just now.</p>';}
}
loadPublicReviews();
const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset()); $('#visitDate').min = today.toISOString().slice(0,10);
$$('[data-book-type]').forEach(link => link.addEventListener('click', () => { const sel = $('#visitType'); const target = link.dataset.bookType; const map = {'General consultation':"I'm feeling unwell", 'General check-up':'General check-up', 'Blood pressure or sugar review':'Blood pressure or sugar review', 'Follow-up visit':'Follow-up visit'}; sel.value = map[target] || 'Something else'; }));
const bookingForm = $('#bookingForm'), bookingResult = $('#bookingResult');
bookingForm.addEventListener('submit', async e => {
  e.preventDefault(); bookingResult.hidden = false; bookingResult.className = 'form-result loading'; bookingResult.textContent = 'Sending your request…';
  const f = new FormData(bookingForm); const body = Object.fromEntries(f.entries());
  try { const r = await fetch('/api/appointments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}); const data = await r.json(); if(!r.ok) throw new Error(data.error || 'Could not send request.');
    bookingResult.className = 'form-result success'; bookingResult.innerHTML = `<div class="ticket-ok"><span class="tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><div><b>Request received — ${data.reference}</b><br>${data.message}<br><small>Please wait for the clinic to contact you. This is not yet a confirmed appointment.</small>${calendarLink(body)}</div></div>`; bookingForm.reset(); $('#visitDate').min = today.toISOString().slice(0,10);
  } catch(err) { bookingResult.className = 'form-result error'; bookingResult.textContent = err.message + ' You can call the clinic instead.'; }
});
const feedbackForm = $('#feedbackForm'), feedbackResult = $('#feedbackResult');
feedbackForm.addEventListener('submit', async e => { e.preventDefault(); feedbackResult.hidden=false; feedbackResult.className='form-result loading'; feedbackResult.textContent='Sending feedback…'; const f=new FormData(feedbackForm); const body={firstName:f.get('firstName'),rating:Number(f.get('rating')),message:f.get('message'),consent:!!f.get('consent'),publishConsent:!!f.get('publishConsent')}; try { const r=await fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}); const d=await r.json(); if(!r.ok) throw new Error(d.error||'Could not send feedback.'); feedbackResult.className='form-result success'; feedbackResult.textContent=d.message; feedbackForm.reset(); } catch(err) { feedbackResult.className='form-result error'; feedbackResult.textContent=err.message; }});

/* ===== Interactive layer: motion, 3D depth, hour dial, quiz, flip cards (UI only; the booking API is unchanged) ===== */
function calendarLink(b){
  if(!b||!/^\d{4}-\d{2}-\d{2}$/.test(b.date||'')||!/^\d{2}:\d{2}$/.test(b.time||'')) return '';
  const d=b.date.replace(/-/g,''), t=b.time.replace(':','')+'00', end=String(Math.min(23,parseInt(b.time,10)+1)).padStart(2,'0')+b.time.slice(3)+'00';
  const url='https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent('Bluehouse Clinic appointment request (pending confirmation)')+'&dates='+d+'T'+t+'/'+d+'T'+end+'&ctz=Africa/Lagos&details='+encodeURIComponent('Requested on the Bluehouse website. Not confirmed until the clinic contacts you.');
  return '<br><a class="cal-link" href="'+url+'" target="_blank" rel="noopener">Add to my calendar as pending</a>';
}
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(pointer: fine)').matches;
  const lowEnd = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
  const lagosNow = () => new Date(new Date().toLocaleString('en-US',{timeZone:'Africa/Lagos'}));
  const pad = n => String(n).padStart(2,'0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const h12 = h => h%12||12, ap = h => h<12?'am':'pm';
  const fire = el => el.dispatchEvent(new Event('change',{bubbles:true}));

  /* Pointer tilt: only animates while the pointer is over the object, then settles. */
  function tilt(el,max,host,extra){
    host = host||el; if(!el||RM||!FINE) return;
    let tx=0,ty=0,cx=0,cy=0,run=false;
    const go=()=>{ if(!run){ run=true; requestAnimationFrame(step); } };
    host.addEventListener('pointermove',e=>{ const r=el.getBoundingClientRect(); tx=Math.max(-1,Math.min(1,((e.clientX-r.left)/r.width-.5)*2)); ty=Math.max(-1,Math.min(1,((e.clientY-r.top)/r.height-.5)*2)); go(); });
    host.addEventListener('pointerleave',()=>{ tx=ty=0; go(); });
    function step(){
      cx+=(tx-cx)*.12; cy+=(ty-cy)*.12;
      el.style.setProperty('--rx',(-cy*max).toFixed(2)+'deg'); el.style.setProperty('--ry',(cx*max).toFixed(2)+'deg');
      el.style.setProperty('--px',cx.toFixed(3)); el.style.setProperty('--py',cy.toFixed(3));
      if(extra) extra(cx,cy);
      if(Math.abs(tx-cx)+Math.abs(ty-cy)>.003) requestAnimationFrame(step); else run=false;
    }
  }

  /* Header shrink and nav highlight */
  const header=$('.header'), onScroll=()=>header.classList.toggle('scrolled',scrollY>12);
  addEventListener('scroll',onScroll,{passive:true}); onScroll();
  const navLinks=$$('.desktopnav a');
  if('IntersectionObserver' in window){
    const map=new Map(navLinks.map(a=>[a.getAttribute('href').slice(1),a]));
    const spy=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ navLinks.forEach(l=>l.classList.remove('active')); const a=map.get(e.target.id); if(a) a.classList.add('active'); } }),{rootMargin:'-45% 0px -50% 0px'});
    map.forEach((a,id)=>{ const s=document.getElementById(id); if(s) spy.observe(s); });
  }

  /* Hero: drifting depth particles, tilting image that pans across the wide reception photo */
  const hero=$('.hero'), hv=$('.hero-visual'), himg=hv&&hv.querySelector('img');
  if(hv&&himg){
    hv.classList.add('fx');
    himg.style.objectPosition='50% 50%';
    if(FINE&&!RM) tilt(hv,5,hero,cx=>{ himg.style.objectPosition=(50+cx*38).toFixed(1)+'% 50%'; });
    else if(!RM) { const pan=()=>{ const r=hv.getBoundingClientRect(), p=Math.max(0,Math.min(1,1-(r.top+r.height/2)/innerHeight)); himg.style.objectPosition=(20+p*60).toFixed(1)+'% 50%'; }; addEventListener('scroll',pan,{passive:true}); pan(); }
  }
  if(hero&&!RM&&!lowEnd){
    const cv=document.createElement('canvas'); cv.id='heroFx'; cv.setAttribute('aria-hidden','true'); hero.prepend(cv);
    const ctx=cv.getContext('2d'), dpr=Math.min(devicePixelRatio||1,2); let W=0,H=0,mx=0,my=0,tmx=0,tmy=0,vis=false,running=false;
    const N=innerWidth<720?26:54, P=Array.from({length:N},()=>({x:Math.random(),y:Math.random(),z:.2+Math.random()*.8,s:Math.random()*6.28,v:.02+Math.random()*.05}));
    const size=()=>{ const r=hero.getBoundingClientRect(); W=r.width; H=r.height; cv.width=W*dpr; cv.height=H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0); };
    size(); addEventListener('resize',size);
    hero.addEventListener('pointermove',e=>{ const r=hero.getBoundingClientRect(); tmx=(e.clientX-r.left)/r.width-.5; tmy=(e.clientY-r.top)/r.height-.5; });
    hero.addEventListener('pointerleave',()=>{ tmx=tmy=0; });
    const col=()=>document.documentElement.dataset.theme==='dark'?'121,170,255':'21,88,200'; let rgb=col();
    new MutationObserver(()=>{ rgb=col(); }).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    const t0=performance.now();
    const frame=ts=>{
      if(!vis){ running=false; return; }
      const t=(ts-t0)/1000; mx+=(tmx-mx)*.05; my+=(tmy-my)*.05; ctx.clearRect(0,0,W,H);
      for(const p of P){
        const x=(((p.x*W+Math.sin(t*p.v*6+p.s)*18*p.z)-mx*60*p.z)%W+W)%W;
        const y=((p.y*H-t*p.v*40*p.z)%H+H)%H-my*40*p.z;
        ctx.beginPath(); ctx.arc(x,y,1+p.z*3.2,0,6.2832); ctx.fillStyle=`rgba(${rgb},${(.08+p.z*.22).toFixed(3)})`; ctx.fill();
      }
      requestAnimationFrame(frame);
    };
    new IntersectionObserver(es=>{ vis=es[0].isIntersecting; if(vis&&!running){ running=true; requestAnimationFrame(frame); } }).observe(hero);
  }

  /* Scroll reveals (classes are added here, so content is never hidden without JS) */
  if(!RM&&'IntersectionObserver' in window){
    const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ const el=e.target; el.classList.add('in'); io.unobserve(el); setTimeout(()=>el.classList.remove('rv','in'),1400); } }),{threshold:.12,rootMargin:'0px 0px -6% 0px'});
    $$('.section-heading,.service-card,.doctor-copy,.doctor-art,.booking-intro,.booking-form,.visit-grid article,.care-copy,.care-visual,.health-card,.medical-review,.contact-grid>div,.feedback-grid>*').forEach(el=>{
      el.style.setProperty('--d',Math.min([...el.parentElement.children].indexOf(el),5)*70+'ms'); el.classList.add('rv'); io.observe(el);
    });
  }

  /* Depth on cards, doctor portrait and contact image */
  $$('.health-card').forEach(c=>{ c.classList.add('tl'); tilt(c,6); });
  const reviews=$('#publicReviews');
  if(reviews) new MutationObserver(()=>$$('.review-card:not(.tl)',reviews).forEach(c=>{ c.classList.add('tl'); tilt(c,5); })).observe(reviews,{childList:true});
  const dart=$('.doctor-art'); if(dart) tilt(dart,0);
  const cimg=$('.contact-image'); if(cimg) tilt(cimg,0);

  /* Service cards flip to show what to expect */
  const BACK={
    'General consultation':'Tell the doctor what you have noticed and when it started. He will assess you and explain the next steps in plain words.',
    'General check-up':'A calm review of how you are doing, with time to ask questions and talk about prevention.',
    'Blood pressure or sugar review':'A measurement and a clear explanation of what your numbers mean. Subject to clinic confirmation.',
    'Follow-up visit':'Bring your medicines and any results. Review how things are going and agree the next step.'
  };
  const TYPEMAP={'General consultation':"I'm feeling unwell",'General check-up':'General check-up','Blood pressure or sugar review':'Blood pressure or sugar review','Follow-up visit':'Follow-up visit'};
  $$('.service-card').forEach(card=>{
    const link=card.querySelector('a[data-book-type]'); if(!link) return;
    const type=link.dataset.bookType, title=card.querySelector('h3').textContent;
    const flip=document.createElement('div'), front=document.createElement('div'), back=document.createElement('div');
    flip.className='sc-flip'; front.className='sc-front'; back.className='sc-back';
    while(card.firstChild) front.appendChild(card.firstChild);
    const fb=document.createElement('button'); fb.type='button'; fb.className='sc-flipbtn'; fb.textContent='i'; fb.setAttribute('aria-label','What to expect: '+title); fb.setAttribute('aria-expanded','false'); front.appendChild(fb);
    back.innerHTML='<h3></h3><p></p><a class="sc-book" href="#booking">Request this visit <b>↗</b></a>';
    back.querySelector('h3').textContent=title; back.querySelector('p').textContent=BACK[type]||'';
    const bb=document.createElement('button'); bb.type='button'; bb.className='sc-flipbtn'; bb.textContent='×'; bb.setAttribute('aria-label','Back to '+title); back.appendChild(bb);
    flip.append(front,back); card.append(flip); card.classList.add('fx');
    const set=on=>{ card.classList.toggle('flipped',on); fb.setAttribute('aria-expanded',String(on)); if(on) bb.focus({preventScroll:true}); else fb.focus({preventScroll:true}); };
    fb.addEventListener('click',()=>set(true)); bb.addEventListener('click',()=>set(false));
    back.querySelector('.sc-book').addEventListener('click',()=>{ $('#visitType').value=TYPEMAP[type]||'Something else'; });
  });

  /* Care Card: tilts, and flips to show a stamp preview (benefits remain "to be confirmed") */
  const cc=$('.care-plastic'), cvis=$('.care-visual');
  if(cc){
    const front=document.createElement('div'), back=document.createElement('div'); front.className='cp-front'; back.className='cp-back';
    while(cc.firstChild) front.appendChild(cc.firstChild);
    back.innerHTML='<b>Stamps for kept visits</b><small>Benefits are to be confirmed by the clinic.</small><div class="cp-stamps"><i>✚</i><i>✚</i><i>✚</i><i>✚</i><i>✚</i></div><small>Keep appointments, attend follow-ups, have your yearly check-up.</small>';
    cc.append(front,back); cc.classList.add('fx'); cc.tabIndex=0; cc.setAttribute('role','button'); cc.setAttribute('aria-pressed','false'); cc.setAttribute('aria-label','Care Card. Press to turn it over.');
    const hint=document.createElement('span'); hint.className='care-hint'; hint.textContent=FINE?'Click the card to turn it over':'Tap the card to turn it over'; cvis.append(hint);
    const toggle=()=>{ const on=cc.classList.toggle('flipped'); cc.classList.add('flipping'); setTimeout(()=>cc.classList.remove('flipping'),750); back.classList.toggle('run',on); cc.setAttribute('aria-pressed',String(on)); };
    cc.addEventListener('click',toggle); cc.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); toggle(); } });
    tilt(cc,7,cvis);
  }

  /* Hour dial: sets the date and time fields of the real appointment form */
  const stage=$('#dialStage'), dateIn=$('#visitDate'), timeSel=$('select[name="time"]');
  if(stage&&dateIn&&timeSel){
    const svg=$('#dialSvg'), cv=$('#dialFx'), lbl=$('#dialLabel'), daysBox=$('#dialDays'), NS='http://www.w3.org/2000/svg', CX=210, CY=210;
    const P=(r,a)=>{ const t=a*Math.PI/180; return [CX+r*Math.sin(t),CY-r*Math.cos(t)]; };
    const mk=(n,at,p)=>{ const e=document.createElementNS(NS,n); for(const k in at) e.setAttribute(k,at[k]); if(p) p.appendChild(e); return e; };
    const inner=document.createElement('div'); inner.className='inner'; stage.append(inner); inner.append(svg,cv);
    mk('circle',{cx:CX,cy:CY,r:150,class:'ring'},svg);
    const D=[0,1,2].map(i=>{ const d=lagosNow(); d.setDate(d.getDate()+i); return d; });
    const dayName=i=>i===0?'Today':i===1?'Tomorrow':D[i].toLocaleDateString('en-GB',{weekday:'long'});
    const chips=D.map((d,i)=>{ const b=document.createElement('button'); b.type='button'; b.textContent=dayName(i); b.addEventListener('click',()=>{ dateIn.value=ymd(d); fire(dateIn); }); daysBox.append(b); return b; });
    const selHour=()=>timeSel.value?parseInt(timeSel.value,10):null;
    const selDay=()=>D.findIndex(d=>ymd(d)===dateIn.value);
    const baseDay=()=>{ const i=selDay(); return i>=0?i:(lagosNow().getHours()>=21?1:0); };
    let pulse=99;
    const segs=[];
    for(let h=9;h<22;h++){
      const a1=(h-12)*15+.8, a2=(h+1-12)*15-.8, o1=P(176,a1), o2=P(176,a2), i2=P(124,a2), i1=P(124,a1);
      const g=mk('g',{class:'seg',role:'button',tabindex:0},svg); mk('path',{d:`M${o1} A176 176 0 0 1 ${o2} L${i2} A124 124 0 0 0 ${i1}Z`},g);
      const pick=()=>{ const i=baseDay(); if(i===0&&h<=lagosNow().getHours()) return; if(!dateIn.value){ dateIn.value=ymd(D[i]); fire(dateIn); } timeSel.value=pad(h)+':00'; fire(timeSel); pulse=0; };
      g.addEventListener('click',pick); g.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); pick(); } });
      segs.push({h,g});
    }
    [[9,'9 am'],[12,'noon'],[15,'3 pm'],[18,'6 pm'],[22,'10 pm']].forEach(([h,t])=>{ const p=P(197,(h-12)*15); mk('text',{x:p[0],y:p[1]+7},svg).textContent=t; });
    const c1=mk('text',{x:CX,y:CY+10,class:'big'},svg), c2=mk('text',{x:CX,y:CY+38,class:'small'},svg);
    function sync(){
      const hr=lagosNow().getHours(), di=selDay(), bd=baseDay(), sh=selHour();
      chips.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===di)));
      segs.forEach(({h,g})=>{ const off=bd===0&&h<=hr; g.classList.toggle('off',off); g.setAttribute('aria-disabled',String(off)); g.setAttribute('aria-label',`${dayName(bd)} ${h12(h)} ${ap(h)}${off?', not available':''}`); g.classList.toggle('on',sh===h&&!off); });
      if(sh!=null&&!(bd===0&&sh<=hr)){ c1.textContent=h12(sh)+' '+ap(sh); c2.textContent=dayName(bd); lbl.textContent=D[bd].toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})+', '+h12(sh)+':00 '+ap(sh); }
      else { c1.textContent='Pick'; c2.textContent='an hour'; lbl.textContent='Tap an hour on the dial'; }
    }
    timeSel.addEventListener('change',sync); dateIn.addEventListener('change',sync); bookingForm.addEventListener('reset',()=>setTimeout(sync,0)); sync(); setInterval(sync,60000);
    tilt(inner,7,stage);
    if(!RM&&!lowEnd){
      const ctx=cv.getContext('2d'), dpr=Math.min(devicePixelRatio||1,2); let mx=-999,my=-999,vis=false,running=false,lastSel=null;
      const pts=Array.from({length:innerWidth<720?420:760},()=>{ const open=Math.random()<.82; return {h:open?9+Math.random()*13:(22+Math.random()*11)%24,r:124+Math.random()*52,z:Math.random(),s:Math.random()*6.28,w:.4+Math.random()*.6}; });
      const size=()=>{ cv.width=Math.max(2,Math.round(stage.clientWidth*dpr)); cv.height=cv.width; const k=cv.width/420; ctx.setTransform(k,0,0,k,0,0); };
      size(); addEventListener('resize',size);
      addEventListener('pointermove',e=>{ const r=cv.getBoundingClientRect(); mx=(e.clientX-r.left)/r.width*420; my=(e.clientY-r.top)/r.height*420; });
      const t0=performance.now();
      const frame=ts=>{
        if(!vis){ running=false; return; }
        const t=(ts-t0)/1000, n=lagosNow(), nh=n.getHours()+n.getMinutes()/60, sh=selHour();
        if(sh!==lastSel){ lastSel=sh; if(sh!=null) pulse=0; } pulse+=1/60;
        ctx.clearRect(0,0,420,420);
        for(const p of pts){
          const th=(p.h-12)/24*6.2832; let r=p.r+Math.sin(t*(.3+p.w*.4)+p.s)*1.6;
          const dh=Math.abs(p.h-nh), dn=Math.min(dh,24-dh), near=sh!=null&&Math.abs(p.h-(sh+.5))<.5;
          if(near) r+=Math.exp(-pulse*1.5)*(10+7*Math.sin(pulse*9-p.z*6));
          let x=CX+Math.sin(th)*r, y=CY-Math.cos(th)*r;
          const dx=x-mx, dy=y-my, dd=Math.hypot(dx,dy)+.01; if(dd<46){ const f=(1-dd/46)*10; x+=dx/dd*f; y+=dy/dd*f; }
          const open=p.h>=9&&p.h<22; let size=.9+p.z*1.8, a=open?.5+p.z*.4:.18, col='255,255,255';
          if(dn<.45){ size+=1.6; a=.95; }
          if(near){ col='245,198,109'; size+=1.4; a=1; } else if(!open) col='170,195,240';
          ctx.fillStyle=`rgba(${col},${a.toFixed(2)})`; ctx.beginPath(); ctx.arc(x,y,size,0,6.2832); ctx.fill();
        }
        requestAnimationFrame(frame);
      };
      new IntersectionObserver(es=>{ vis=es[0].isIntersecting; if(vis&&!running){ running=true; requestAnimationFrame(frame); } }).observe(stage);
    }
  }

  /* Quick quiz in a native dialog (focus trap and Esc come for free) */
  const dlg=$('#quizDialog'), qb=$('#quizBody'), qo=$('#quizOpen');
  if(dlg&&qb&&qo){
    const el=(t,c,x)=>{ const e=document.createElement(t); if(c) e.className=c; if(x) e.textContent=x; return e; };
    const O=[["I've felt unwell for a few days","I'm feeling unwell"],['A routine check-up','General check-up'],['A follow-up on something','Follow-up visit'],['A blood pressure or sugar review','Blood pressure or sugar review'],['A question or something else','Something else']];
    const T=['Book the earliest hour you can.','A general check-up suits you.','A follow-up visit suits you.','A blood pressure and sugar review suits you.','Book a visit and bring your questions.'];
    const prog=w=>{ const p=el('div','quiz-progress'), i=el('i'); i.style.setProperty('--w',w); p.append(i); return p; };
    const q1=()=>{ qb.textContent=''; const h=el('h3','','What brings you in?'); h.id='quizTitle'; qb.append(prog('33%'),h); O.forEach((o,i)=>{ const b=el('button','quiz-opt',o[0]); b.type='button'; b.onclick=()=>i===0?q2():res(o[1],i); qb.append(b); }); };
    const q2=()=>{ qb.textContent=''; const h=el('h3','','Any of these right now?'); h.id='quizTitle'; qb.append(prog('66%'),h,el('p','','Chest pain, trouble breathing, heavy bleeding, a seizure or collapse.'));
      const y=el('button','quiz-opt','Yes, one of these'); y.type='button'; y.onclick=()=>{ qb.textContent=''; const h2=el('h3','','This is an emergency'); h2.id='quizTitle'; qb.append(h2,el('div','quiz-alert','Do not wait for an appointment. Call 112 or go to the nearest emergency room now.')); const a=el('a','btn btn-primary','Call 112 ↗'); a.href='tel:112'; qb.append(a); };
      const n=el('button','quiz-opt','No, none of these'); n.type='button'; n.onclick=()=>res("I'm feeling unwell",0); qb.append(y,n); };
    const res=(v,i)=>{ qb.textContent=''; const h=el('h3','',T[i]); h.id='quizTitle'; qb.append(prog('100%'),h,el('p','','Coming in sooner means you get answers sooner. Bring your medicines and any past results. The clinic will confirm your time.'));
      const b=el('button','btn btn-primary','Use this visit type ↗'); b.type='button'; b.onclick=()=>{ $('#visitType').value=v; dlg.close(); $('#bookingForm').scrollIntoView({behavior:RM?'auto':'smooth',block:'center'}); setTimeout(()=>$('#bookingForm input[name="name"]').focus({preventScroll:true}),450); }; qb.append(b);
      const r=el('button','quiz-opt','Start again'); r.type='button'; r.style.marginTop='12px'; r.onclick=q1; qb.append(r); };
    qo.addEventListener('click',()=>{ q1(); if(dlg.showModal) dlg.showModal(); else dlg.setAttribute('open',''); });
    $('#quizClose').addEventListener('click',()=>dlg.close());
    dlg.addEventListener('click',e=>{ if(e.target===dlg) dlg.close(); });
  }

  /* Busy state on the submit button while the request is in flight */
  const sbtn=bookingForm.querySelector('.submit-btn');
  new MutationObserver(()=>sbtn.classList.toggle('busy',bookingResult.classList.contains('loading'))).observe(bookingResult,{attributes:true,attributeFilter:['class']});

  /* Contact buttons whose number has not been added yet explain that, instead of dialling a placeholder */
  const nd=$('#noticeDialog');
  if(nd){
    const isPlaceholder=href=>/^tel:\+?2340000000000$/.test(href||'')||/wa\.me\/2340000000000/.test(href||'');
    document.addEventListener('click',e=>{
      const a=e.target.closest&&e.target.closest('a[href]'); if(!a||!isPlaceholder(a.getAttribute('href'))) return;
      e.preventDefault(); if(nd.showModal) nd.showModal(); else nd.setAttribute('open','');
    });
    $('#noticeClose').addEventListener('click',()=>nd.close());
    $('#noticeGo').addEventListener('click',()=>{ nd.close(); $('#booking').scrollIntoView({behavior:RM?'auto':'smooth'}); });
    nd.addEventListener('click',e=>{ if(e.target===nd) nd.close(); });
  }
})();
