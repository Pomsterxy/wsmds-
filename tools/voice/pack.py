"""Schneidet, gleicht die Lautstärke an und packt die Aufnahmen je Thema in eine MP3-Datei.

Aufruf: python pack.py <Satzliste.json> <Arbeitsordner> <Projektordner>
Schreibt public/stimme/*.mp3 und src/moderator/clips.json.
"""
import concurrent.futures as cf
import glob
import hashlib
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
import soundfile as sf

listing, work, project = sys.argv[1:4]
LEVEL = 10 ** (-20 / 20)


def polish(x, rate):
    n = int(rate * 0.01)
    level = np.sqrt(np.convolve(x**2, np.ones(n) / n, 'same'))
    loud = np.flatnonzero(level > max(0.004, level.max() * 0.02))
    # Leise Anlaute und Ausklänge bleiben stehen, Stille davor und danach fällt weg.
    x = x[max(0, loud[0] - int(rate * 0.04)):loud[-1] + int(rate * 0.09)].copy()
    active = level[level > level.max() * 0.1]
    x *= LEVEL / np.sqrt((active**2).mean())
    peak = np.abs(x).max()
    if peak > 0.9:
        # Einzelne Spitzen weich begrenzen, statt den ganzen Satz leiser zu machen.
        over = np.abs(x) > 0.6
        x[over] = np.sign(x[over]) * (0.6 + 0.32 * np.tanh((np.abs(x[over]) - 0.6) / 0.32))
    f = int(rate * 0.008)
    x[:f] *= np.linspace(0, 1, f)
    x[-f:] *= np.linspace(1, 0, f)
    return x


def encode(item):
    x, rate = sf.read(f"{work}/{item['key']}.wav", dtype='float32')
    with tempfile.TemporaryDirectory() as d:
        sf.write(d + '/a.wav', polish(x, rate), rate, subtype='FLOAT')
        subprocess.run(['ffmpeg', '-v', 'error', '-i', d + '/a.wav', '-ac', '1', '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', '-id3v2_version', '0', d + '/a.mp3'], check=True)
        return open(d + '/a.mp3', 'rb').read()


items = json.load(open(listing))
with cf.ThreadPoolExecutor(4) as pool:
    data = list(pool.map(encode, items))
names = list(dict.fromkeys(i['pack'] for i in items))
target = os.path.join(project, 'public/stimme')
os.makedirs(target, exist_ok=True)
for old in glob.glob(target + '/*.mp3'):
    os.remove(old)
packs, clips, total = [], {}, 0
for p, name in enumerate(names):
    blob = b''
    for item, mp3 in zip(items, data):
        if item['pack'] == name:
            clips[item['key']] = [p, len(blob), len(mp3)]
            blob += mp3
    file = f"{name.lower()}-{hashlib.sha256(blob).hexdigest()[:10]}.mp3"
    open(os.path.join(target, file), 'wb').write(blob)
    packs.append(file)
    total += len(blob)
with open(os.path.join(project, 'src/moderator/clips.json'), 'w') as f:
    json.dump({'packs': packs, 'bytes': total, 'clips': clips}, f, separators=(',', ':'))
    f.write('\n')
print(len(clips), 'Aufnahmen,', len(packs), 'Pakete,', round(total / 1e6, 1), 'MB')
