/* kit.js - shared drawing helpers + beat builders (loaded after engine.js).
   Each beat is {id,title,build()} and build() returns an array of steps {fn,hold?,gate?}. */
(function(){
'use strict';
var K={};
var NH=54; // default node height
function beat(id,title,build,extra){var b={id:id,title:title,build:build};for(var k in extra||{})b[k]=extra[k];return b;}
function step(fn,hold,gate){return {fn:fn,hold:hold,gate:gate};}

/* ----- primitives ----- */
K.line=function(x1,y1,x2,y2,o){o=o||{};
  return mk('line',{x1:x1,y1:y1,x2:x2,y2:y2,stroke:o.stroke||PAL.ink,'stroke-width':o.sw||3,'stroke-linecap':'round'},o.parent);};
K.head=function(title){
  var t=T(title,1500,150,{anchor:'start',size:46,weight:800,fill:PAL.teal,maxW:1400});
  K.line(1500,176,100,176,{stroke:PAL.teal,sw:4}).style.opacity=.25;
  return t;};
/* node: rounded label box centred on x,y; returns group with .w .h */
K.node=function(label,x,y,o){
  o=o||{}; var g=G(o.parent); var fs=o.size||30;
  var r=mk('rect',{rx:14,fill:o.fill||'#fff',stroke:o.stroke||PAL.teal,'stroke-width':3},g);
  var lines=String(label).split('\n');
  var t=T(label,x,y+(o.sub?-8:fs*.35),{size:fs,weight:700,parent:g,fill:o.ink||PAL.ink});
  var bw=t.getBBox().width, sw=0, st=null;
  if(o.sub){st=T(o.sub,x,y+fs*1.05+4,{size:Math.max(19,Math.round(fs*.72)),fill:PAL.mute,parent:g});sw=st.getBBox().width;}
  var w=Math.max(bw,sw)+36, h=o.sub?NH+32:NH;
  r.setAttribute('x',x-w/2);r.setAttribute('y',y-h/2);r.setAttribute('width',w);r.setAttribute('height',h);
  g.w=w;g.h=h;g.cx=x;g.cy=y;return g;};
/* curved arrow from (x1,y1) to (x2,y2); bend = signed fraction of distance */
K.arrow=function(x1,y1,x2,y2,o){
  o=o||{}; var dx=x2-x1,dy=y2-y1,d=Math.sqrt(dx*dx+dy*dy)||1,b=(o.bend==null?.28:o.bend)*d;
  var cx=(x1+x2)/2+(-dy/d)*b, cy=(y1+y2)/2+(dx/d)*b;
  var col=o.color||PAL.orange, mid={'#c2410c':'ah1','#0f766e':'ah2','#1d4ed8':'ah3'}[col]||'ah1';
  var p=mk('path',{d:'M'+x1+','+y1+' Q'+cx+','+cy+' '+x2+','+y2,fill:'none',stroke:col,'stroke-width':o.sw||5,
    'stroke-linecap':'round','marker-end':'url(#'+mid+')'},o.parent);
  p.style.opacity=0; p._lab=null;
  if(o.label){var lx=(x1+2*cx+x2)/4,ly=(y1+2*cy+y2)/4;
    var lt=T(o.label,lx,ly+(o.labelDy==null?(cy>(y1+y2)/2?34:-14):o.labelDy),{size:26,weight:700,fill:col,hid:true,parent:o.parent});
    p._lab=lt;}
  return p;};
K.drawArrow=function(p){draw(p,700);if(p._lab)setTimeout(function(){show(p._lab,300);},FASTDELAY());};
function FASTDELAY(){return 450;}

/* ----- tree layout ----- */
K.layout=function(spec,o){
  o=o||{}; var nodes=[],leaf=0,maxd=0;
  (function rec(n,d,p){
    n.d=d;n.p=p;nodes.push(n);maxd=Math.max(maxd,d);
    if(n.c&&n.c.length){n.c.forEach(function(c){rec(c,d+1,n);});n.u=(n.c[0].u+n.c[n.c.length-1].u)/2;}
    else n.u=leaf++;
  })(spec,0,null);
  var X0=o.x0||100,X1=o.x1||1500,Y0=o.y0||250,Y1=o.y1||540,slot=(X1-X0)/Math.max(leaf,1);
  var ys=maxd?Math.min(o.maxYs||130,(Y1-Y0)/maxd):0;
  nodes.forEach(function(n){n.x=o.ltr?X0+(n.u+.5)*slot:X1-(n.u+.5)*slot;n.y=Y0+n.d*ys;});
  return {nodes:nodes,maxd:maxd,slot:slot,leaf:leaf};};

/* ----- beat builders ----- */
K.intro=function(id,kicker,title,hook,src){
  return beat(id,'مقدمة',function(){
    var badge=G(), n=CHAPTER.no;
    mk('circle',{cx:1280,cy:400,r:190,fill:PAL.tealBg,stroke:PAL.teal,'stroke-width':6},badge);
    T(kicker,1280,290,{size:44,weight:700,fill:PAL.teal,parent:badge,maxW:300});
    T(toAr(n),1280,530,{size:170,weight:800,fill:PAL.teal,parent:badge});
    var tt=T(title,700,350,{size:66,weight:800,wrap:20,lh:1.3,hid:true,maxW:880});
    var sub=T(CHAPTER.unitTitle?('الوحدة: '+CHAPTER.unitTitle):'',700,170,{size:28,fill:PAL.mute,hid:true,maxW:880});
    var card=G(); card.style.opacity=0;
    panel(160,560,1280,240,{parent:card,fill:'#fff',stroke:PAL.orange,sw:4});
    T('«',1400,675,{size:90,weight:800,fill:PAL.orange,anchor:'start',parent:card});
    T(hook,800,650,{size:40,wrap:56,lh:1.45,parent:card,maxW:1100});
    if(src)T(src,1380,775,{anchor:'start',size:24,fill:PAL.mute,parent:card});
    badge.style.opacity=0;
    return [step(function(){show(badge,600);show(sub,500);}),
            step(function(){show(tt,700);}),
            step(function(){show(card,700);})];
  });};

K.concept=function(id,title,lines,opts){
  opts=opts||{};
  return beat(id,title,function(){
    K.head(title);
    var n=lines.length,top=210,rh=Math.min(150,(800-top)/n);
    panel(100,top-10,1400,rh*n+20,{fill:'#fff'});
    var rows=lines.map(function(l,i){
      var cy=top+rh*i+rh/2, g=G(); g.style.opacity=0;
      var hl=mk('rect',{x:112,y:cy-rh/2+6,width:1376,height:rh-12,rx:16,fill:PAL.yel},g); hl.style.opacity=0;
      mk('circle',{cx:1440,cy:cy,r:30,fill:[PAL.teal,PAL.orange,PAL.blue,PAL.violet][i%4]},g);
      T(toAr(i+1),1440,cy+12,{size:34,weight:800,fill:'#fff',parent:g});
      var t=T(l,1388,cy+12,{anchor:'start',size:37,wrap:66,lh:1.3,maxW:1230,parent:g});
      if(t._lines>1){var sz=parseFloat(t.getAttribute('font-size'));t.setAttribute('y',cy+12-(t._lines-1)*sz*.65);}
      return {g:g,hl:hl};
    });
    return rows.map(function(r,i){return step(function(){
      show(r.g,500); r.hl.style.opacity=.55; if(i)rows[i-1].hl.style.opacity=0;});});
  });};

K.summary=function(id,pts){
  return beat(id,'الخلاصة',function(){
    K.head('خلاصة الفصل');
    var rows=pts.map(function(p,i){
      var cy=300+i*185,g=G();g.style.opacity=0;
      panel(120,cy-80,1360,160,{parent:g,fill:'#fff',stroke:[PAL.teal,PAL.orange,PAL.blue][i]});
      mk('circle',{cx:1400,cy:cy,r:46,fill:[PAL.teal,PAL.orange,PAL.blue][i]},g);
      T(toAr(i+1),1400,cy+22,{size:60,weight:800,fill:'#fff',parent:g});
      var t=T(p,1325,cy+12,{anchor:'start',size:40,wrap:58,lh:1.3,maxW:1130,parent:g});
      if(t._lines>1){var sz=parseFloat(t.getAttribute('font-size'));t.setAttribute('y',cy+12-(t._lines-1)*sz*.65);}
      return g;});
    return rows.map(function(g){return step(function(){show(g,600);});});
  });};

K.quiz=function(id,q){
  return beat(id,'تحقّق سريع',function(){
    return [step(function(){quiz(q,{tag:'تحقّق سريع'});},0,true)];},{q:q});};
K.practice=function(id,qs){
  return beat(id,'تدريب الفصل',function(){
    return qs.map(function(q,i){return step(function(){quiz(q,{tag:'تدريب '+toAr(i+1)+' من '+toAr(qs.length)});},0,true);});
  },{qs:qs});};
K.finish=function(id,next){
  return beat(id,'نهاية الفصل',function(){
    return [step(function(){finishCard({next:next||CHAPTER.nextHref,home:'../index.html'});})];});};

/* ----- tree beat ----- */
K.tree=function(id,title,spec,marks,o){
  o=o||{};
  return beat(id,title,function(){
    K.head(title);
    var L=K.layout(spec,o),byId={},edges=[];
    var fs=Math.max(20,Math.min(32,Math.floor(L.slot/9)));
    L.nodes.forEach(function(n){
      n.g=K.node(n.l,n.x,n.y,{size:fs,sub:n.sub,fill:n.fill,stroke:n.stroke});
      n.hlr=mk('rect',{x:n.x-n.g.w/2-9,y:n.y-n.g.h/2-9,width:n.g.w+18,height:n.g.h+18,rx:20,fill:PAL.yel},n.g.parentNode);
      n.g.parentNode.insertBefore(n.hlr,n.g);
      n.hlr.style.opacity=0;n.g.style.opacity=0;
      if(n.w){
        var leaf=!(n.c&&n.c.length);
        n.wt=T(n.w,n.x,leaf?n.y+n.g.h/2+36:n.y-n.g.h/2-14,{size:Math.max(20,fs-4),fill:PAL.mute,hid:true,italic:/^[A-Za-z]/.test(n.w),maxW:L.slot-12});
      }
      if(n.id)byId[n.id]=n;
    });
    L.nodes.forEach(function(n){
      if(n.p){var e=K.line(n.p.x,n.p.y+n.p.g.h/2,n.x,n.y-n.g.h/2,{stroke:PAL.mute,sw:3});e.style.opacity=0;n.edge=e;}
    });
    var cap=G(); cap.style.opacity=0; panel(100,690,1400,110,{parent:cap,fill:'#fff',stroke:PAL.orange,sw:4});
    var capT=null, prevHi=[];
    var steps=[];
    for(var d=0;d<=L.maxd;d++){(function(d){
      steps.push(step(function(){
        L.nodes.forEach(function(n){if(n.d!==d)return;if(n.edge)draw(n.edge,500);
          setTimeout(function(){show(n.g,450);if(n.wt)show(n.wt,450);},n.edge&&!reducedMotion?250:0);});
      }));})(d);}
    (marks||[]).forEach(function(m){
      steps.push(step(function(){
        if(!m.keep){prevHi.forEach(function(n){n.hlr.style.opacity=0;});prevHi=[];}
        (m.hi||[]).forEach(function(id){var n=byId[id];n.hlr.style.opacity=.9;prevHi.push(n);});
        if(m.say){if(capT)capT.remove();cap.style.opacity=1;
          capT=T(m.say,800,m.say.length>60?736:752,{size:34,wrap:62,lh:1.3,parent:cap,maxW:1300});}
        (m.arrows||[]).forEach(function(a){
          var A=byId[a[0]],B=byId[a[1]],p;
          function anchor(n,below){return n.wt&&below?n.y+n.g.h/2+62:(below?n.y+n.g.h/2:n.y-n.g.h/2);}
          if(Math.abs(A.y-B.y)<5){ var ay=anchor(A,true),by=anchor(B,true);
            p=K.arrow(A.x,ay,B.x+(A.x>B.x?1:-1)*(a[6]||0),by,{bend:(B.x<A.x?-1:1)*(a[3]||0.3),label:a[2],color:a[4]||PAL.orange,labelDy:a[5]==null?44:a[5]});}
          else if(B.y<A.y){p=K.arrow(A.x,A.y-A.g.h/2,B.x,B.y+B.g.h/2,{bend:a[3]||.25,label:a[2],color:a[4]||PAL.orange});}
          else {p=K.arrow(A.x,A.y+A.g.h/2,B.x,B.y-B.g.h/2,{bend:a[3]||.25,label:a[2],color:a[4]||PAL.orange});}
          K.drawArrow(p);
        });
      }));
    });
    return steps;
  });};

/* ----- flow (sequence / timeline) ----- */
K.flow=function(id,title,items,o){
  o=o||{};
  return beat(id,title,function(){
    K.head(title);
    var n=items.length,gap=46,w=Math.min(240,(1400-(n-1)*gap)/n),h=285,y=245;
    var cap=G();cap.style.opacity=0;panel(100,640,1400,130,{parent:cap,fill:'#fff',stroke:PAL.orange,sw:4});
    var capT=null,boxes=[],hls=[];
    items.forEach(function(it,i){
      var x=1500-w-i*(w+gap),g=G();g.style.opacity=0;
      var hl=mk('rect',{x:x-8,y:y-8,width:w+16,height:h+16,rx:24,fill:PAL.yel},g);hl.style.opacity=0;hls.push(hl);
      mk('rect',{x:x,y:y,width:w,height:h,rx:18,fill:'#fff',stroke:[PAL.teal,PAL.orange,PAL.blue,PAL.violet][i%4],'stroke-width':4},g);
      mk('circle',{cx:x+w/2,cy:y+34,r:24,fill:[PAL.teal,PAL.orange,PAL.blue,PAL.violet][i%4]},g);
      T(toAr(i+1),x+w/2,y+44,{size:28,weight:800,fill:'#fff',parent:g});
      var nl=Math.max(7,Math.floor(w/17));
      var t=T(it.t,x+w/2,y+110,{size:28,weight:700,wrap:nl,lh:1.25,parent:g,maxW:w-16});
      if(it.s){T(it.s,x+w/2,y+110+(t._lines*35)+22,{size:22,fill:PAL.mute,wrap:Math.floor(w/12),lh:1.25,parent:g,maxW:w-14});}
      boxes.push({g:g,x:x,w:w});
    });
    var arrows=[];
    for(var i=0;i<n-1;i++){
      var a=boxes[i],b=boxes[i+1];
      var p=K.arrow(a.x-4,y+h/2,b.x+b.w+4,y+h/2,{bend:0,color:PAL.orange,sw:5});arrows.push(p);
    }
    return items.map(function(it,i){return step(function(){
      show(boxes[i].g,500); hls[i].style.opacity=.8; if(i){hls[i-1].style.opacity=0;K.drawArrow(arrows[i-1]);}
      if(it.say){if(capT)capT.remove();cap.style.opacity=1;capT=T(it.say,800,722,{size:32,wrap:64,lh:1.3,parent:cap,maxW:1300});}
    });});
  });};

/* ----- sort (items slide into labelled columns) ----- */
K.sort=function(id,title,cols,o){
  o=o||{};
  return beat(id,title,function(){
    K.head(title);
    var n=cols.length,gap=40,w=(1400-(n-1)*gap)/n,heads=[],items=[];
    var cap=G();cap.style.opacity=0;panel(100,730,1400,100,{parent:cap,fill:'#fff',stroke:PAL.orange,sw:4});
    cols.forEach(function(c,j){
      var x=1500-w-j*(w+gap),col=[PAL.teal,PAL.orange,PAL.blue][j%3],bg=[PAL.tealBg,PAL.orBg,PAL.blBg][j%3];
      var g=G();g.style.opacity=0;
      mk('rect',{x:x,y:210,width:w,height:90,rx:18,fill:col},g);
      T(c.t,x+w/2,268,{size:34,weight:800,fill:'#fff',parent:g,maxW:w-20});
      mk('rect',{x:x,y:316,width:w,height:390,rx:18,fill:bg,opacity:.45},g);
      heads.push(g);
      c.items.forEach(function(t,k){
        var ig=G();ig.style.opacity=0;
        mk('rect',{x:x+14,y:0,width:w-28,height:76,rx:14,fill:'#fff',stroke:col,'stroke-width':3},ig);
        T(t,x+w/2,46,{size:27,wrap:Math.floor((w-40)/15),lh:1.15,parent:ig,maxW:w-50,weight:700});
        ig._fx=0;ig._fy=330+k*92;ig._cx=x;
        ig.setAttribute('transform','translate(0,'+ig._fy+')');
        items.push(ig);
      });
    });
    var st=[step(function(){heads.forEach(function(h){show(h,500);});})];
    items.forEach(function(ig,i){st.push(step(function(){
      var fy=ig._fy;
      ig.style.opacity=1;
      tw(700,function(t){ig.setAttribute('transform','translate('+((1-t)*(800-(ig._cx+w/2)))+','+(fy+(1-t)*(390-fy))+')');
        ig.style.opacity=Math.min(1,t*3);});
      if(i===items.length-1&&o.say){cap.style.opacity=1;T(o.say,800,790,{size:32,wrap:64,lh:1.3,parent:cap,maxW:1300});}
    }));});
    return st;
  });};

/* ----- layers (stacked levels) ----- */
K.layers=function(id,title,levels){
  return beat(id,title,function(){
    K.head(title);
    var n=levels.length,bh=Math.min(92,(610-(n-1)*12)/n),rows=[];
    levels.forEach(function(lv,i){
      var y=215+i*(bh+12),g=G(),col=[PAL.teal,PAL.blue,PAL.violet,PAL.orange,'#a16207','#be185d'][i%6];
      g.style.opacity=0;
      mk('rect',{x:160,y:y,width:1280,height:bh,rx:16,fill:'#fff',stroke:col,'stroke-width':4},g);
      mk('rect',{x:1340,y:y,width:100,height:bh,rx:16,fill:col},g);
      T(toAr(i+1),1390,y+bh/2+13,{size:38,weight:800,fill:'#fff',parent:g});
      T(lv.t,1320,y+bh/2+13,{anchor:'start',size:36,weight:800,parent:g,maxW:560});
      T(lv.s,200,y+bh/2+11,{anchor:'end',size:29,fill:PAL.mute,parent:g,maxW:640});
      rows.push(g);
    });
    return rows.map(function(g){return step(function(){show(g,550);});});
  });};

/* ----- narration text per step (used by tools/make_voice.py; one entry per step) ----- */
(function(){
  function wrapB(name,fn){var o=K[name];K[name]=function(){var b=o.apply(null,arguments);b.narr=fn.apply(null,arguments);return b;};}
  function qn(q){return q.q+' أ: '+q.opts[0]+'. ب: '+q.opts[1]+'. ج: '+q.opts[2]+'.';}
  function depth(n){return (n.c&&n.c.length)?1+Math.max.apply(null,n.c.map(depth)):0;}
  wrapB('intro',function(id,kicker,title,hook){return ['الفصل '+CHAPTER.ordinal+'.',title+'.',hook];});
  wrapB('concept',function(id,title,lines){return [title+'. '+lines[0]].concat(lines.slice(1));});
  wrapB('summary',function(id,pts){return ['خلاصة الفصل. '+pts[0]].concat(pts.slice(1));});
  wrapB('quiz',function(id,q){return [qn(q)];});
  wrapB('practice',function(id,qs){return qs.map(function(q,i){return (i?'السؤال الثاني. ':'تدريب الفصل. السؤال الأول. ')+qn(q);});});
  wrapB('tree',function(id,title,spec,marks){var d=depth(spec),a=[title+'.'],i;for(i=0;i<d;i++)a.push('');
    (marks||[]).forEach(function(m){a.push(m.say||'');});return a;});
  wrapB('flow',function(id,title,items){return items.map(function(it,i){return (i?'':title+'. ')+(it.say||it.t);});});
  wrapB('sort',function(id,title,cols,o){var a=[title+'.'];cols.forEach(function(c){c.items.forEach(function(t){a.push(t+'.');});});
    if(o&&o.say)a[a.length-1]+=' '+o.say;return a;});
  wrapB('layers',function(id,title,lv){return lv.map(function(l,i){return (i?'':title+'. ')+l.t+': '+l.s;});});
  wrapB('finish',function(){return ['أحسنت. أتممتَ الفصل '+CHAPTER.ordinal+'.'];});
})();

window.K=K;
})();
