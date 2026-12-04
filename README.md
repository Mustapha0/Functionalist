# تاريخ اللسانيات: الدراسات اللغوية بين الشرق والغرب - papermorph-style book app

Six silent, animated "whiteboard" lessons (one per chapter, 10 beats each, about 7 minutes each by design),
a cover/contents page, and quick-check questions. Stage is 1600x900 landscape, right-to-left Arabic.

IMPORTANT: the papermorph zip was never received, so `lib/` here is a STAND-IN written from scratch
(same API names, but not your original files). See "Swapping in your real lib" below.

## Folder layout
    index.html            cover + contents (links to every chapter, shows a tick once a chapter is finished)
    unit-art.js           three small SVG unit covers used by index.html
    lib/engine.js         stand-in engine: CHAPTER, BEATS, TIMINGS, panel, T, mk, show, hide, draw, tw, G,
                          quiz, choice, BAND, SCREEN, finishCard, boot
    lib/engine.css        player shell (stage scaling, control bar, rotate-phone hint)
    lib/kit.js            shared helpers + beat builders (K.*), loaded after engine.js
    lib/book.css          cover/contents styling
    ch01/ ... ch06/       one index.html per chapter (short and declarative)
    tools/test_site.py    the Playwright test used before hand-over (needs: pip install playwright)

Units: 1 = ch01-02 (origins), 2 = ch03-04 (Arabic and Western traditions), 3 = ch05-06 (modern linguistics, computing).

## Chapter file shape
    CHAPTER = {id:'ch01', no:1, ordinal:'الأول', title:'...', unitTitle:'...', nextHref:'../ch02/index.html'};
    TIMINGS = {intro:25, c1:55, c2:55, q1:35, c3:55, v:60, q2:35, sum:30, prac:60, fin:10};  // seconds per beat id (silent timings)
    BEATS = [ K.intro(...), K.concept(...), K.quiz(...), K.tree(...) or K.sort/K.flow/K.layers(...), K.summary(...), K.practice(...), K.finish(...) ];
    boot();

Beat builders (lib/kit.js):
- K.intro(id, kicker, title, hook, source)
- K.concept(id, title, [3-4 short statements])       statements are revealed one by one with a highlight bar
- K.quiz(id, {q, opts:[3], ok, why, no:[3]})         no[i] explains option i; no[ok] must be ''
- K.practice(id, [q1, q2])
- K.summary(id, [3 points])
- K.tree(id, title, spec, marks, {y0,y1})            auto-laid-out tree (see below)
- K.flow(id, title, [{t,s,say}])                     sequence/timeline with arrows
- K.sort(id, title, [{t, items:[...]}], {say})       items slide into labelled columns
- K.layers(id, title, [{t,s}])                       stacked levels
- K.finish(id)                                       finishCard with score + next chapter / contents buttons

Tree spec: `{l:'label', sub:'small text inside the box', w:'word under a leaf', id:'x', c:[children]}`.
Layout is computed automatically (x scaled to 100-1500, y within y0..y1; first child on the RIGHT for Arabic).
Marks (one step each): `{say:'caption', hi:['id',...], keep:true, arrows:[[fromId, toId, 'label', bend, color, labelDy]]}`.
Edges draw top-down level by level, labels fade in, highlights and curved arrows appear with the caption.
Reduced motion (OS setting) disables all tweens and autoplay.

## Add a chapter
1. Copy `ch06/index.html` to `ch07/index.html`; edit CHAPTER (id 'ch07', no 7, titles, nextHref null) and BEATS.
2. Set the previous chapter's `nextHref` to `'../ch07/index.html'`.
3. In `index.html` add the number to a unit's `c:[...]` list and an entry in `CH`.
Quiz rules: 3 options, vary the correct position, give every wrong option its own `no[i]`.

## Controls
Buttons: previous lesson / pause-play / next step; dots jump to a beat. Keys: Left arrow = next step, Right arrow = previous beat,
Space = pause/play, 1-3 = answer a quiz. URL `?auto=0` stops autoplay; `#b5` opens beat 5.

## Swapping in your real lib
If you send the original papermorph zip, `lib/kit.js` and the chapter files will need porting to its exact API
(I could not read it). Content (BEATS data, questions, trees) will carry over unchanged.

## Voice (optional, added later)
Chapters are silent by default. `lib/voice.js` plays one clip per lesson step if `audio/manifest.json` lists it
(clip path: `audio/chNN/<beatId>_<step>.mp3`), and each step then lasts as long as its clip (+0.7 s).
Make the clips on a phone with Termux: see `tools/termux_voice.sh` (uses `tools/make_voice.py` + `tools/narration.json`,
which holds the text of all 169 clips). A "الصوت" button in the control bar mutes/unmutes. Without audio files nothing changes.
