"""Nimmt alle Sätze mit Supertonic 3 auf und prüft jede Aufnahme mit einer Spracherkennung.

Aufruf: python record.py <Modellordner> <Satzliste.json> <Arbeitsordner> [Teil/Anzahl]
Der Modellordner enthält „supertonic“ und „parakeet“. Fertige Aufnahmen werden nicht wiederholt.
"""
import glob
import json
import os
import re
import sys

import numpy as np
import sherpa_onnx as so
import soundfile as sf
from num2words import num2words

VOICE = 3  # F4: klar, bestimmt, ausdrucksvoll
SPELL = {'WWW': 'Weh Weh Weh', 'LED': 'Ell Eh Deh', 'UN-Sicherheitsrat': 'U-N-Sicherheitsrat', 'Z3': 'Zett drei', 'HTTP': 'Ha Teh Teh Peh', '°C': 'Grad Celsius', 'cm': 'Zentimeter'}
# Namen und Fremdwörter, die das Modell sonst falsch betont
SOUND = {'Georges': 'Schorsch', 'Bizet': 'Biseh', 'Braque': 'Brack', 'Família': 'Familia', 'Symbol „Fe“': 'Symbol Eff Eh', 'Symbol Fe': 'Symbol Eff Eh', 'Light-emitting diode': 'Leit imitting Deiohd', 'Low-energy device': 'Loh Ennerdschi Diweis',
         'Slam Dunk': 'Släm Dank', 'carpe diem': 'Karpe Diem', 'Wright': 'Reit', 'Ohm': 'Oohm', 'Dmitri': 'Dimitri', 'Giuseppe Verdi': 'Dschuseppe Werdi', 'Volt': 'Wolt', 'Emu': 'Ehmu', 'Yucca': 'Jucka', 'Edvard Munch': 'Edward Munk', 'Lira': 'Lihra', 'Río': 'Rio', 'und ß': 'und Eszett'}
LETTER = {'A.': 'Ah.', 'B.': 'Beh.', 'C.': 'Zeh.', 'D.': 'Deh.', 'E.': 'Eh.', 'F.': 'Eff.'}


def words(m, year):
    n = int(m)
    return num2words(n, lang='de', to='year') if year and 1100 <= n < 2000 else num2words(n, lang='de')


def readable(text):
    """Schreibt Zahlen und Abkürzungen so aus, wie sie gesprochen werden."""
    if text in LETTER:
        return LETTER[text]
    text = re.sub(r'(?<=\d)\.(?=\d{3}\b)', '', text)
    for a, b in {**SPELL, **SOUND}.items():
        text = re.sub(rf'(?<!\w){re.escape(a)}(?!\w)', b, text)
    text = text.replace('9. Sinfonie', 'neunte Sinfonie').replace('200-Meter', 'Zweihundert-Meter')
    text = re.sub(r'(\d+)-mal', lambda m: words(m[1], False) + 'mal', text)
    unit = re.search(r'\d (Minuten|Punkte|Tage|Stunden|Zentimeter)', text)
    text = re.sub(r'\d+', lambda m: words(m[0], not unit), text)
    text = re.sub(r'[„“"]', '', text)
    return text[0].upper() + text[1:]


def bare(t):
    t = re.sub(r'\d+', lambda m: words(m[0], True), t.lower()).replace('ß', 'ss').replace('ph', 'f').replace('th', 't')
    return re.sub(r'[^a-zäöü]', '', t)


def error_rate(want, got):
    a, b = bare(want), bare(got)
    p = list(range(len(b) + 1))
    for i, x in enumerate(a):
        q = [i + 1]
        for j, y in enumerate(b):
            q.append(min(p[j] + (x != y), p[j + 1] + 1, q[-1] + 1))
        p = q
    return p[-1] / max(1, len(a))


def main():
    models, listing, work = sys.argv[1:4]
    part, parts = map(int, (sys.argv[4] if len(sys.argv) > 4 else '0/1').split('/'))
    os.makedirs(work, exist_ok=True)
    d = glob.glob(f'{models}/supertonic/**/tts.json', recursive=True)[0][:-8]
    tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(num_threads=2, supertonic=so.OfflineTtsSupertonicModelConfig(
        duration_predictor=d + 'duration_predictor.int8.onnx', text_encoder=d + 'text_encoder.int8.onnx', vector_estimator=d + 'vector_estimator.int8.onnx',
        vocoder=d + 'vocoder.int8.onnx', tts_json=d + 'tts.json', unicode_indexer=d + 'unicode_indexer.bin', voice_style=d + 'voice.bin'))))
    a = glob.glob(f'{models}/parakeet/**/tokens.txt', recursive=True)[0][:-10]
    asr = so.OfflineRecognizer.from_transducer(encoder=a + 'encoder.int8.onnx', decoder=a + 'decoder.int8.onnx', joiner=a + 'joiner.int8.onnx', tokens=a + 'tokens.txt', num_threads=2, model_type='nemo_transducer')
    for item in json.load(open(listing))[part::parts]:
        base = f"{work}/{item['key']}"
        text = readable(item['text'])
        if os.path.exists(base + '.json') and json.load(open(base + '.json'))['said'] == text:
            continue
        best = None
        # Mehrere Versuche mit leicht anderem Tempo. Es gewinnt die Aufnahme, die am besten verstanden wird.
        for steps, speed in ((16, 1.0), (16, 0.95), (12, 1.04), (20, 0.9), (10, 0.98), (16, 1.08), (24, 1.02), (16, 0.86)):
            g = so.GenerationConfig()
            g.sid, g.num_steps, g.speed, g.extra = VOICE, steps, speed, {'lang': 'de'}
            r = tts.generate(text, g)
            x, rate = np.array(r.samples, dtype=np.float32), r.sample_rate
            st = asr.create_stream()
            quiet = np.zeros(int(rate * 0.4), np.float32)
            st.accept_waveform(rate, np.concatenate([quiet, x, quiet]))
            asr.decode_stream(st)
            err = min(error_rate(text, st.result.text), error_rate(item['text'], st.result.text))
            if best is None or err < best[0]:
                best = (err, x, st.result.text)
            # Kurze Wörter klingen ohne Zusammenhang oft mehrdeutig, dort lohnen sich mehr Versuche.
            if err <= 0.02 or (steps, speed) == (10, 0.98) and err <= 0.06:
                break
        sf.write(base + '.wav', best[1], rate)
        json.dump({'text': item['text'], 'said': text, 'heard': best[2], 'error': round(best[0], 3), 'seconds': round(len(best[1]) / rate, 2)}, open(base + '.json', 'w'), ensure_ascii=False)


main()
