import json, subprocess, sys, time, os
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); SH=os.path.join(ROOT,'tools','shots'); os.makedirs(SH,exist_ok=True)
PORT=8765
srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
BASE=f'http://localhost:{PORT}'
VPS={'desktop':(1280,720),'phone-landscape':(844,390),'phone-portrait':(390,844)}
CHECK_JS='''() => {
 const issues=[]; const layer=document.getElementById('layer'); const svg=document.getElementById('stage');
 const sr=svg.getBoundingClientRect(); const sc=sr.width/1600;
 const vis=el=>{let e=el;while(e&&e!==svg){const o=e.style&&e.style.opacity;if(o!==''&&o!==undefined&&parseFloat(o)<0.5)return false;e=e.parentNode;}return true;};
 const texts=[...layer.querySelectorAll('text')].filter(vis).map(t=>({t,r:t.getBoundingClientRect(),s:t.textContent.trim()})).filter(x=>x.s&&x.r.width>0);
 if(texts.length<2) issues.push('EMPTY: only '+texts.length+' visible texts');
 // bounds
 texts.forEach(x=>{ if(x.r.left<sr.left-2||x.r.right>sr.right+2||x.r.top<sr.top-2||x.r.bottom>sr.bottom+2) issues.push('OUT OF STAGE: '+x.s.slice(0,40)); });
 // line length
 [...layer.querySelectorAll('text')].filter(vis).forEach(t=>{
   const parts=t.querySelectorAll('tspan'); const arr=parts.length?[...parts]:[t];
   arr.forEach(p=>{ if(p.textContent.trim().length>72) issues.push('LONG LINE ('+p.textContent.trim().length+'): '+p.textContent.slice(0,40)); });
 });
 // overlaps (stage px^2)
 for(let i=0;i<texts.length;i++)for(let j=i+1;j<texts.length;j++){
   const a=texts[i].r,b=texts[j].r;
   const w=Math.min(a.right,b.right)-Math.max(a.left,b.left), h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
   if(w>0&&h>0&&(w/sc)*(h/sc)>40) issues.push('OVERLAP: "'+texts[i].s.slice(0,25)+'" x "'+texts[j].s.slice(0,25)+'" ('+Math.round(w/sc)+'x'+Math.round(h/sc)+')');
 }
 // text vs its own (smallest enclosing) box
 [...layer.querySelectorAll('text')].filter(vis).forEach(t=>{
   const g=t.parentNode; if(!g||g===layer) return;
   const a=t.getBoundingClientRect(); if(!a.width) return;
   const cx=(a.left+a.right)/2, cy=(a.top+a.bottom)/2;
   const rects=[...g.querySelectorAll(':scope > rect')].map(r=>r.getBoundingClientRect()).filter(b=>b.width>0&&cx>=b.left&&cx<=b.right&&cy>=b.top&&cy<=b.bottom);
   if(!rects.length) return;
   rects.sort((x,y)=>x.width*x.height-y.width*y.height); const b=rects[0];
   if(a.left<b.left-3||a.right>b.right+3||a.top<b.top-3||a.bottom>b.bottom+3) issues.push('CLIPPED IN BOX: '+t.textContent.trim().slice(0,30));
 });
 return issues; }'''
results={'errors':[],'issues':[],'log':[],'dataIssues':[]}
def new_page(br,vp,**kw):
    w,h=VPS[vp]; ctx=br.new_context(viewport={'width':w,'height':h},**kw); pg=ctx.new_page()
    errs=[]
    pg.on('pageerror',lambda e:errs.append('pageerror: '+str(e)))
    pg.on('console',lambda m:errs.append('console.'+m.type+': '+m.text) if m.type in('error','warning') else None)
    pg.on('requestfailed',lambda r:errs.append('requestfailed: '+r.url))
    return ctx,pg,errs
def flush(tag,errs):
    for e in errs: results['errors'].append(f'{tag}: {e}')
    errs.clear()
with sync_playwright() as p:
    br=p.chromium.launch()
    # ---- data validation (once) ----
    ctx,pg,errs=new_page(br,'desktop')
    okpos={}
    for n in range(1,7):
        pg.goto(f'{BASE}/ch0{n}/index.html?auto=0&fast=1'); pg.wait_for_function('window.ENGINE')
        d=pg.evaluate('''()=>{const out=[];BEATS.forEach(b=>{(b.qs||(b.q?[b.q]:[])).forEach(q=>out.push({beat:b.id,opts:q.opts,ok:q.ok,why:q.why,no:q.no,q:q.q}));});
           return {quizzes:out,beats:BEATS.map(b=>b.id),stmts:0};}''')
        pos=[]
        for q in d['quizzes']:
            pos.append(q['ok'])
            if len(q['opts'])!=3: results['dataIssues'].append(f'ch{n}: {q["q"][:30]} has {len(q["opts"])} options')
            if not (0<=q['ok']<3): results['dataIssues'].append(f'ch{n}: bad ok')
            if len(q['no'])!=3: results['dataIssues'].append(f'ch{n}: no[] length {len(q["no"])}')
            for i in range(3):
                if i==q['ok']:
                    if q['no'][i]: results['dataIssues'].append(f'ch{n}: no[ok] not empty')
                elif not q['no'][i].strip(): results['dataIssues'].append(f'ch{n}: missing no[{i}] for {q["q"][:30]}')
            if not q['why'].strip(): results['dataIssues'].append(f'ch{n}: missing why')
        okpos[n]=pos
        results['log'].append(f'ch{n}: beats={len(d["beats"])} ({",".join(d["beats"])}); correct-option positions={pos}')
        flush(f'data ch{n}',errs)
    ctx.close()
    # ---- pass A: Next button only, to the end, animations on ----
    for vp in VPS:
        for n in range(1,7):
            ctx,pg,errs=new_page(br,vp)
            pg.goto(f'{BASE}/ch0{n}/index.html?auto=0'); pg.wait_for_function('window.ENGINE')
            clicks=0; last=None
            while clicks<400:
                st=pg.evaluate('ENGINE.state()')
                if st['beat']==st['beats']-1 and st['step']>=st['steps']: break
                pg.click('#bnext'); clicks+=1; pg.wait_for_timeout(25)
            pg.wait_for_timeout(1200)
            st=pg.evaluate('ENGINE.state()')
            fin=pg.evaluate("[...document.querySelectorAll('#layer text')].some(t=>t.textContent.includes('أتممتَ'))")
            results['log'].append(f'[A {vp}] ch{n}: Next-only walk, {clicks} clicks, ended at beat {st["beat"]+1}/{st["beats"]}, finish card shown={fin}')
            if not fin or st['beat']!=st['beats']-1: results['issues'].append(f'[A {vp}] ch{n}: did not reach finish card')
            flush(f'A {vp} ch{n}',errs); ctx.close()
    # ---- pass B: per-beat checks, quiz interaction, screenshots ----
    for vp in VPS:
        for n in range(1,7):
            ctx,pg,errs=new_page(br,vp)
            pg.goto(f'{BASE}/ch0{n}/index.html?auto=0&fast=1'); pg.wait_for_function('window.ENGINE')
            beats=pg.evaluate('BEATS.map(b=>b.id)')
            shot_tree=shot_quiz=shot_vis=False
            for b,bid in enumerate(beats):
                pg.evaluate(f'ENGINE.goto({b})'); pg.wait_for_timeout(80)
                guard=0
                while guard<40:
                    guard+=1
                    st=pg.evaluate('ENGINE.state()')
                    if st['gated']:
                        q=pg.evaluate('window.__lastQuiz')
                        wrong=[i for i in range(3) if i!=q['ok']]
                        for i in wrong:
                            pg.click(f'#layer .qgrp .btn >> nth={i}'); pg.wait_for_timeout(120)
                            iss=pg.evaluate(CHECK_JS)
                            for s in iss: results['issues'].append(f'[B {vp}] ch{n} beat {bid} quiz wrong-opt {i}: {s}')
                            if not shot_quiz and bid=='q1':
                                pg.screenshot(path=f'{SH}/ch0{n}_{vp}_quiz.png'); shot_quiz=True
                        pg.click(f'#layer .qgrp .btn >> nth={q["ok"]}'); pg.wait_for_timeout(120)
                        iss=pg.evaluate(CHECK_JS)
                        for s in iss: results['issues'].append(f'[B {vp}] ch{n} beat {bid} quiz right: {s}')
                    if st['step']>=st['steps'] and not st['gated']: break
                    if st['step']>=st['steps'] and st['gated']:
                        break
                    pg.click('#bnext'); pg.wait_for_timeout(60)
                pg.wait_for_timeout(700)
                iss=pg.evaluate(CHECK_JS)
                for s in iss: results['issues'].append(f'[B {vp}] ch{n} beat {bid} (end): {s}')
                if bid=='v' and not shot_tree:
                    pg.screenshot(path=f'{SH}/ch0{n}_{vp}_visual.png'); shot_tree=True
                if bid in('intro','c2','fin') and vp=='desktop':
                    pg.screenshot(path=f'{SH}/ch0{n}_{vp}_{bid}.png')
            flush(f'B {vp} ch{n}',errs); ctx.close()
        results['log'].append(f'[B {vp}] per-beat checks + quiz interaction done for 6 chapters')
    # ---- contents page ----
    ctx,pg,errs=new_page(br,'desktop'); pg.goto(f'{BASE}/index.html')
    links=pg.evaluate("[...document.querySelectorAll('a.chap')].map(a=>a.getAttribute('href'))")
    results['log'].append(f'[contents] {len(links)} chapter links: {links}')
    for l in links:
        r=pg.request.get(f'{BASE}/{l}'); 
        if r.status!=200: results['issues'].append(f'[contents] {l} -> {r.status}')
    for i,l in enumerate(links):
        pg.goto(f'{BASE}/index.html'); pg.click(f'a.chap >> nth={i}'); pg.wait_for_function('window.ENGINE')
        if pg.evaluate('CHAPTER.no')!=i+1: results['issues'].append(f'[contents] link {i+1} opened wrong chapter')
    pg.goto(f'{BASE}/index.html'); pg.screenshot(path=f'{SH}/contents_desktop.png',full_page=True)
    flush('contents',errs); ctx.close()
    ctx,pg,errs=new_page(br,'phone-portrait'); pg.goto(f'{BASE}/index.html'); pg.screenshot(path=f'{SH}/contents_phone.png',full_page=True); flush('contents phone',errs); ctx.close()
    # ---- reduced motion ----
    ctx,pg,errs=new_page(br,'desktop',reduced_motion='reduce'); pg.goto(f'{BASE}/ch03/index.html'); pg.wait_for_function('window.ENGINE')
    st=pg.evaluate('ENGINE.state()'); results['log'].append(f'[reduced-motion] ch03 loads, autoplay={st["playing"]}')
    for _ in range(40):
        st=pg.evaluate('ENGINE.state()')
        if st['beat']==st['beats']-1 and st['step']>=st['steps']: break
        pg.click('#bnext'); pg.wait_for_timeout(20)
    flush('reduced',errs); ctx.close()
    br.close()
srv.terminate()
json.dump(results,open('test_results.json','w'),ensure_ascii=False,indent=1)
print('LOG'); [print(' ',l) for l in results['log']]
print('DATA ISSUES',len(results['dataIssues'])); [print(' ',l) for l in results['dataIssues'][:20]]
print('ERRORS',len(results['errors'])); [print(' ',l) for l in results['errors'][:20]]
print('ISSUES',len(results['issues'])); [print(' ',l) for l in results['issues'][:60]]
