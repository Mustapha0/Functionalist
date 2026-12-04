/* voice.js - optional per-step narration. Loaded after kit.js, before boot().
   Looks for ../audio/manifest.json ({"ext":"mp3","ch01":{"intro_0":1,...}}). No manifest = silent lessons.
   Clip for step i of beat B is ../audio/<chapter>/<B>_<i>.<ext>; the lesson advances when the clip ends. */
(function(){
'use strict';
var realBoot=window.boot, audio=null, voiceOn=true, man=null, base='../audio/', playing=true;
window.STEPHOLD=window.STEPHOLD||{};
function url(bid,i){return base+CHAPTER.id+'/'+bid+'_'+i+'.'+man.ext;}
function has(bid,i){return !!(man&&man[CHAPTER.id]&&man[CHAPTER.id][bid+'_'+i]);}
function preload(){
  var list=[];var ch=man[CHAPTER.id]||{};
  Object.keys(ch).forEach(function(k){list.push(k);});
  return Promise.all(list.map(function(k){return new Promise(function(res){
    var a=new Audio();a.preload='metadata';
    var done=function(){res();};
    a.addEventListener('loadedmetadata',function(){
      var m=/^(.*)_(\d+)$/.exec(k);
      if(isFinite(a.duration)) STEPHOLD[m[1]+':'+m[2]]=Math.round(a.duration*1000)+700;
      done();});
    a.addEventListener('error',done);
    a.src=base+CHAPTER.id+'/'+k+'.'+man.ext;
    setTimeout(done,4000);
  });}));
}
function stop(){if(audio){audio.pause();audio=null;}}
window.onStep=function(b,i,bid){
  stop(); if(!voiceOn||!man||!has(bid,i))return;
  audio=new Audio(url(bid,i)); var a=audio;
  var go=function(){var p=a.play();if(p&&p.catch)p.catch(function(){document.addEventListener('pointerdown',function f(){document.removeEventListener('pointerdown',f);if(audio===a&&playing)a.play();});});};
  if(playing)go();
};
window.onPlayState=function(p){playing=p;if(!audio)return;if(p){var q=audio.play();if(q&&q.catch)q.catch(function(){});}else audio.pause();};
function addButton(){
  var bar=document.getElementById('bar');if(!bar||!man)return;
  var b=document.createElement('button');b.id='bvoice';b.textContent='الصوت: تشغيل';b.setAttribute('aria-pressed','true');
  b.addEventListener('click',function(){voiceOn=!voiceOn;b.textContent=voiceOn?'الصوت: تشغيل':'الصوت: إيقاف';b.setAttribute('aria-pressed',String(voiceOn));if(!voiceOn)stop();});
  bar.insertBefore(b,document.getElementById('bnext').nextSibling);
}
window.boot=function(){
  fetch(base+'manifest.json').then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}).then(function(m){
    man=(m&&m[CHAPTER.id])?m:null;
    var go=function(){realBoot();addButton();};
    if(man)preload().then(go,go);else go();
  });
};
})();
