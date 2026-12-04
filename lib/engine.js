/* engine.js - stand-in silent lesson engine (1600x900 stage, RTL, no audio).
   API: CHAPTER, BEATS, TIMINGS, panel(), T(), mk(), show(), hide(), draw(), tw(), G(),
        quiz(), choice(), BAND, SCREEN, finishCard, boot(). */
(function(){
'use strict';
var W=1600,H=900,NS='http://www.w3.org/2000/svg';
var RM=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
var QS=new URLSearchParams(location.search);
var FAST=QS.get('fast')==='1';
var PAL={bg:'#fbf9f3',ink:'#1f2a37',mute:'#64748b',teal:'#0f766e',tealBg:'#d9f0ec',orange:'#c2410c',orBg:'#fde8d8',
  blue:'#1d4ed8',blBg:'#dbe7ff',yel:'#fde68a',red:'#b91c1c',redBg:'#fde2e2',green:'#15803d',grBg:'#dcfce7',
  line:'#cbd5e1',dark:'#0f3d3e',cream:'#fbf9f3',violet:'#6d28d9',vioBg:'#ede9fe'};
var gen=0,bi=-1,si=0,steps=[],timer=null,playing=true,gated=false,SCREEN=null,LAYER=null,BANDG=null,ui={};
var stats={n:0,ok:0},seen={};

function mk(tag,a,parent){
  var e=document.createElementNS(NS,tag);
  for(var k in a){ if(k==='style'){for(var s in a[k]) e.style[s]=a[k][s];} else e.setAttribute(k,a[k]); }
  (parent||LAYER).appendChild(e); return e;
}
function G(parent,a){return mk('g',a||{},parent);}
function toAr(n){return String(n).replace(/[0-9]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'[d];});}
function wrapText(s,n){
  var words=String(s).split(' '),out=[],cur='';
  words.forEach(function(w){
    if(!cur) cur=w; else if((cur+' '+w).length<=n) cur+=' '+w; else {out.push(cur);cur=w;}
  });
  if(cur) out.push(cur); return out;
}
function T(txt,x,y,o){
  o=o||{}; var size=o.size||34,lh=o.lh||1.4;
  var lines=String(txt).split('\n');
  if(o.wrap){var out=[];lines.forEach(function(l){out=out.concat(wrapText(l,o.wrap));});lines=out;}
  var t=mk('text',{x:x,y:y,'font-size':size,fill:o.fill||PAL.ink,'text-anchor':o.anchor||'middle',
    'font-weight':o.weight||400},o.parent);
  lines.forEach(function(l,i){var s=mk('tspan',{x:x,dy:i?size*lh:0},t);s.textContent=l;});
  if(o.italic) t.style.fontStyle='italic';
  if(o.maxW){
    var bw=t.getBBox().width;
    if(bw>o.maxW){var k=Math.max(.55,o.maxW/bw);size=size*k;t.setAttribute('font-size',size);
      Array.prototype.forEach.call(t.children,function(s,i){if(i)s.setAttribute('dy',size*lh);});}
  }
  if(o.hid) t.style.opacity=0;
  t._lines=lines.length; return t;
}
function panel(x,y,w,h,o){
  o=o||{};
  return mk('rect',{x:x,y:y,width:w,height:h,rx:o.rx==null?22:o.rx,fill:o.fill||'#fff',
    stroke:o.stroke||PAL.line,'stroke-width':o.sw||3},o.parent);
}
function tw(ms,fn,done){
  if(RM||ms<=0||FAST){fn(1);if(done)done();return;}
  var g=gen,t0=null;
  function f(now){
    if(g!==gen)return; if(t0===null)t0=now;
    var t=Math.min(1,(now-t0)/ms), e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
    fn(e); if(t<1)requestAnimationFrame(f); else if(done)done();
  }
  requestAnimationFrame(f);
}
function show(el,ms){ if(!el)return; var a=parseFloat(el.style.opacity); if(isNaN(a))a=1;
  tw(ms==null?450:ms,function(t){el.style.opacity=a+(1-a)*t;}); }
function hide(el,ms){ if(!el)return; var a=parseFloat(el.style.opacity); if(isNaN(a))a=1;
  tw(ms==null?300:ms,function(t){el.style.opacity=a*(1-t);}); }
function draw(el,ms){
  el.style.opacity=1; var len=1;
  try{len=el.getTotalLength();}catch(e){}
  el.style.strokeDasharray=len+' '+len; el.style.strokeDashoffset=len;
  tw(ms==null?700:ms,function(t){el.style.strokeDashoffset=len*(1-t);},function(){el.style.strokeDasharray='none';});
}

/* ---------- quiz ---------- */
function choice(g,x,y,w,h,label,i,onclick){
  var c=G(g,{class:'btn',role:'button',tabindex:0,'aria-label':label});
  var r=mk('rect',{x:x,y:y,width:w,height:h,rx:18,fill:'#fff',stroke:PAL.line,'stroke-width':3},c);
  mk('circle',{cx:x+w-52,cy:y+h/2,r:30,fill:PAL.tealBg,stroke:PAL.teal,'stroke-width':3},c);
  T(['أ','ب','ج','د'][i],x+w-52,y+h/2+11,{size:32,weight:700,fill:PAL.teal,parent:c});
  var tt=T(label,x+w-102,y+h/2+10,{anchor:'start',size:31,wrap:48,maxW:w-190,parent:c});
  if(tt._lines>1){var sz=parseFloat(tt.getAttribute('font-size'));tt.setAttribute('y',y+h/2+10-(tt._lines-1)*sz*0.7);}
  c.mark=function(st){
    r.setAttribute('fill',st==='ok'?PAL.grBg:st==='no'?PAL.redBg:'#fff');
    r.setAttribute('stroke',st==='ok'?PAL.green:st==='no'?PAL.red:PAL.line);
  };
  c.addEventListener('click',function(){onclick(i);});
  c.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();onclick(i);}});
  return c;
}
function quiz(sp,o){
  o=o||{};
  if(LAYER._q){LAYER._q.remove();}
  var g=G(LAYER,{class:'qgrp'}); LAYER._q=g; g.style.opacity=0;
  panel(100,110,1400,730,{parent:g});
  T(o.tag||'تحقّق سريع',1450,165,{anchor:'start',size:28,weight:700,fill:PAL.teal,parent:g});
  var qt=T(sp.q,800,240,{size:38,wrap:50,maxW:1300,weight:700,parent:g});
  var y0=240+(qt._lines-1)*53+52;
  var opts=[],first=true,done=false,fbT=null;
  var fbBox=panel(130,732,1340,96,{parent:g,fill:'#f1f5f9',stroke:'#f1f5f9'});
  function pick(i){
    var good=(i===sp.ok);
    if(first){first=false;stats.n++;if(good)stats.ok++;}
    opts[i].mark(good?'ok':'no');
    if(fbT)fbT.remove();
    var msg=(good?'✓ ':'✗ ')+(good?sp.why:sp.no[i]);
    fbBox.setAttribute('fill',good?PAL.grBg:PAL.redBg);fbBox.setAttribute('stroke',good?PAL.green:PAL.red);
    var n=wrapText(msg,60).length, sz=n>1?27:30;
    fbT=T(msg,1440,732+(n>1?38:60),{anchor:'start',size:sz,wrap:60,maxW:1280,lh:1.3,parent:g});
    if(good&&!done){done=true;release();}
  }
  sp.opts.forEach(function(t,i){opts.push(choice(g,150,y0+i*108,1300,92,t,i,pick));});
  window.__qpick=pick; window.__lastQuiz=sp;
  show(g,300); return g;
}

/* ---------- band / finish ---------- */
function BAND(ch){
  if(BANDG)BANDG.remove();
  BANDG=mk('g',{},SCREEN);
  mk('rect',{x:0,y:0,width:W,height:78,fill:PAL.dark},BANDG);
  T('الفصل '+(ch.ordinal||toAr(ch.no))+' · '+ch.title,1540,52,{anchor:'start',size:34,weight:700,fill:PAL.cream,maxW:1100,parent:BANDG});
  T(ch.unitTitle||'',60,50,{anchor:'end',size:24,fill:'#9fd8cf',maxW:380,parent:BANDG});
}
function finishCard(o){
  o=o||{};
  var g=G(LAYER); g.style.opacity=0;
  panel(300,150,1000,600,{parent:g,fill:'#fff',stroke:PAL.teal,sw:5});
  mk('circle',{cx:800,cy:270,r:70,fill:PAL.tealBg,stroke:PAL.teal,'stroke-width':5},g);
  T('✓',800,300,{size:90,weight:800,fill:PAL.teal,parent:g});
  T('أتممتَ الفصل '+(CHAPTER.ordinal||toAr(CHAPTER.no)),800,420,{size:52,weight:800,parent:g,maxW:900});
  var msg=stats.n?('الإجابات الصحيحة من المحاولة الأولى: '+toAr(stats.ok)+' من '+toAr(stats.n)):'راجع الأسئلة في أي وقت';
  T(msg,800,490,{size:32,fill:PAL.mute,parent:g,maxW:900});
  function btn(x,label,href,primary){
    var b=G(g,{class:'btn',role:'link',tabindex:0,'aria-label':label});
    mk('rect',{x:x,y:580,width:420,height:96,rx:20,fill:primary?PAL.teal:'#fff',stroke:PAL.teal,'stroke-width':4},b);
    T(label,x+210,640,{size:34,weight:700,fill:primary?'#fff':PAL.teal,parent:b,maxW:380});
    var go=function(){location.href=href;};
    b.addEventListener('click',go);b.addEventListener('keydown',function(e){if(e.key==='Enter')go();});
  }
  if(o.next) btn(370,'الفصل التالي ‹',o.next,true); else btn(370,'نهاية الكتاب',o.home||'../index.html',true);
  btn(810,'الفهرس',o.home||'../index.html',false);
  show(g,500);
  try{
    var k='lingbook:'+CHAPTER.id;
    localStorage.setItem(k,JSON.stringify({done:true,ok:stats.ok,n:stats.n}));
  }catch(e){}
  return g;
}

/* ---------- player ---------- */
function schedule(ms){ clearTimeout(timer); if(playing&&!gated) timer=setTimeout(advance,FAST?30:ms); }
function release(){ gated=false; schedule(2800); }
function holdFor(b){
  var secs=(window.TIMINGS&&TIMINGS[b.id])||b.dur||20;
  return Math.max(900,secs*1000/Math.max(1,steps.length));
}
function runStep(){
  var idx=si,s=steps[si]; si++;
  if(s.gate){gated=true;}
  s.fn();
  if(window.onStep) try{window.onStep(bi,idx,BEATS[bi].id);}catch(x){}
  updateUI();
  var sh=window.STEPHOLD&&STEPHOLD[BEATS[bi].id+':'+idx];
  if(!s.gate) schedule(s.hold||sh||holdFor(BEATS[bi]));
}
function advance(){
  clearTimeout(timer);
  if(si<steps.length){ gated=false; runStep(); }
  else if(bi<BEATS.length-1){ loadBeat(bi+1); }
}
function loadBeat(i){
  gen++; clearTimeout(timer); bi=Math.max(0,Math.min(BEATS.length-1,i)); si=0; gated=false;
  LAYER.innerHTML=''; LAYER._q=null; window.__qpick=null;
  LAYER.style.opacity=0;
  steps=BEATS[bi].build()||[];
  seen[bi]=true;
  show(LAYER,260);
  if(steps.length) runStep(); else updateUI();
  history.replaceState(null,'','#b'+(bi+1));
}
function updateUI(){
  if(!ui.label)return;
  ui.label.textContent=(bi+1)+' / '+BEATS.length+' · '+BEATS[bi].title;
  Array.prototype.forEach.call(ui.dots.children,function(d,i){d.className=i===bi?'on':(seen[i]?'done':'');});
  var frac=(bi+(steps.length?si/steps.length:1))/BEATS.length;
  ui.prog.style.width=Math.round(frac*100)+'%';
  ui.play.textContent=playing?'إيقاف مؤقت':'تشغيل';
}
function setPlaying(p){playing=p;if(p)schedule(600);else clearTimeout(timer);updateUI();if(window.onPlayState)try{window.onPlayState(p);}catch(x){}}

function boot(){
  if(!window.CHAPTER||!window.BEATS) throw new Error('CHAPTER/BEATS missing');
  document.documentElement.lang='ar';document.documentElement.dir='rtl';
  document.title='الفصل '+(CHAPTER.ordinal||CHAPTER.no)+' - '+CHAPTER.title;
  var app=document.createElement('div');app.id='app';
  app.innerHTML='<div id="rot">للحصول على أفضل عرض، أدِر الهاتف أفقياً</div>'+
    '<div id="stagewrap"><svg id="stage" viewBox="0 0 1600 900" role="img" aria-label="سبّورة الدرس"></svg></div>'+
    '<div id="bar"><div id="prog"></div><a id="bhome" href="../index.html">الفهرس</a>'+
    '<button id="bprev" aria-label="الدرس السابق">السابق</button>'+
    '<button id="bplay">إيقاف مؤقت</button>'+
    '<button id="bnext" aria-label="الخطوة التالية">التالي</button>'+
    '<div class="grow"><div id="dots"></div><span id="blabel"></span></div></div>';
  document.body.appendChild(app);
  SCREEN=document.getElementById('stage'); window.SCREEN=SCREEN;
  var defs=mk('defs',{},SCREEN);
  [['ah1',PAL.orange],['ah2',PAL.teal],['ah3',PAL.blue]].forEach(function(m){
    var mm=mk('marker',{id:m[0],viewBox:'0 0 10 10',refX:'8',refY:'5',markerWidth:'8',markerHeight:'8',orient:'auto'},defs);
    mk('path',{d:'M0,0 L10,5 L0,10 z',fill:m[1]},mm);
  });
  var pat=mk('pattern',{id:'grid',width:40,height:40,patternUnits:'userSpaceOnUse'},defs);
  mk('path',{d:'M40 0H0V40',fill:'none',stroke:'#efe9da','stroke-width':1.5},pat);
  mk('rect',{x:0,y:0,width:W,height:H,fill:PAL.bg},SCREEN);
  mk('rect',{x:0,y:0,width:W,height:H,fill:'url(#grid)'},SCREEN);
  LAYER=mk('g',{id:'layer'},SCREEN);
  BAND(CHAPTER); window.BAND=BAND;
  ui={label:document.getElementById('blabel'),dots:document.getElementById('dots'),
      prog:document.getElementById('prog'),play:document.getElementById('bplay')};
  BEATS.forEach(function(b,i){
    var d=document.createElement('button');d.setAttribute('aria-label','المقطع '+(i+1)+': '+b.title);
    d.addEventListener('click',function(){loadBeat(i);});ui.dots.appendChild(d);
  });
  document.getElementById('bnext').addEventListener('click',function(){advance();});
  document.getElementById('bprev').addEventListener('click',function(){loadBeat(bi-1);});
  ui.play.addEventListener('click',function(){setPlaying(!playing);});
  document.addEventListener('keydown',function(e){
    if(e.key==='ArrowLeft')advance(); else if(e.key==='ArrowRight')loadBeat(bi-1);
    else if(e.key===' '&&e.target===document.body){e.preventDefault();setPlaying(!playing);}
    else if(/^[1-3]$/.test(e.key)&&window.__qpick)window.__qpick(+e.key-1);
  });
  document.addEventListener('visibilitychange',function(){if(document.hidden)setPlaying(false);});
  if(RM||QS.get('auto')==='0')playing=false;
  var m=/^#b(\d+)$/.exec(location.hash); var start=m?Math.max(0,Math.min(BEATS.length-1,+m[1]-1)):0;
  loadBeat(start);
  window.ENGINE={next:advance,prev:function(){loadBeat(bi-1);},goto:loadBeat,pause:function(){setPlaying(false);},
    play:function(){setPlaying(true);},state:function(){return {beat:bi,step:si,steps:steps.length,beats:BEATS.length,gated:gated,playing:playing};},stats:stats};
}
window.PAL=PAL;window.toAr=toAr;window.wrapText=wrapText;
window.mk=mk;window.G=G;window.T=T;window.panel=panel;window.tw=tw;window.show=show;window.hide=hide;window.draw=draw;
window.choice=choice;window.quiz=quiz;window.finishCard=finishCard;window.boot=boot;window.BAND=BAND;
window.reducedMotion=RM;
})();
