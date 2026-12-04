#!/usr/bin/env python3
"""Generate narration clips with edge-tts for every lesson step and write audio/manifest.json.
Usage (from the site root):  python tools/make_voice.py [--voice ar-SA-HamedNeural] [--rate -5%] [--jobs 3]
Re-running is safe: clips that already exist are skipped (delete audio/ to regenerate)."""
import argparse, asyncio, json, os, sys
try:
    import edge_tts
except ImportError:
    sys.exit('edge-tts is not installed. Run: pip install edge-tts')

ap = argparse.ArgumentParser()
ap.add_argument('--site', default='.')
ap.add_argument('--voice', default='ar-SA-HamedNeural')   # female: ar-SA-ZariyahNeural
ap.add_argument('--rate', default='-5%')                  # slower for lessons, e.g. -10%
ap.add_argument('--jobs', type=int, default=3)
a = ap.parse_args()

src = os.path.join(a.site, 'tools', 'narration.json')
narr = json.load(open(src, encoding='utf8'))
out = os.path.join(a.site, 'audio')
todo = []
for ch, d in narr.items():
    os.makedirs(os.path.join(out, ch), exist_ok=True)
    for key, text in d.items():
        path = os.path.join(out, ch, key + '.mp3')
        if not (os.path.exists(path) and os.path.getsize(path) > 500):
            todo.append((ch, key, text, path))
print(f'{sum(len(d) for d in narr.values())} clips in total, {len(todo)} to generate (voice {a.voice}, rate {a.rate})')

sem = asyncio.Semaphore(a.jobs)
failed = []
async def one(i, ch, key, text, path):
    async with sem:
        for attempt in range(1, 5):
            try:
                await edge_tts.Communicate(text, a.voice, rate=a.rate).save(path)
                if os.path.getsize(path) > 500:
                    print(f'[{i}/{len(todo)}] {ch}/{key}')
                    return
            except Exception as e:
                print(f'  retry {attempt} {ch}/{key}: {e}')
                await asyncio.sleep(2 * attempt)
        failed.append(f'{ch}/{key}')

async def main():
    await asyncio.gather(*(one(i + 1, *t) for i, t in enumerate(todo)))
asyncio.run(main())

manifest = {'ext': 'mp3'}
for ch, d in narr.items():
    manifest[ch] = {k: 1 for k in d if os.path.exists(os.path.join(out, ch, k + '.mp3')) and os.path.getsize(os.path.join(out, ch, k + '.mp3')) > 500}
json.dump(manifest, open(os.path.join(out, 'manifest.json'), 'w'), indent=1)
have = sum(len(v) for k, v in manifest.items() if k != 'ext')
print(f'manifest written: {have} clips available')
if failed:
    print('FAILED (run the script again to retry):', ', '.join(failed))
    sys.exit(1)
