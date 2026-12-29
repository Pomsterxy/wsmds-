#!/usr/bin/env bash
# Erneuert Margots Aufnahmen. Nur nötig, wenn sich gesprochene Texte ändern. Braucht Python 3, ffmpeg,
# rund 1,5 GB Platz und beim ersten Mal knapp eine Stunde. Unveränderte Sätze werden nicht neu aufgenommen.
# Aufruf im Projektordner: tools/voice/build.sh <Arbeitsordner außerhalb des Projekts>
set -euo pipefail
dir=$(mkdir -p "${1:?Arbeitsordner fehlt}" && cd "$1" && pwd); project=$(pwd)
base=https://github.com/k2-fsa/sherpa-onnx/releases/download
fetch() { [ -d "$dir/models/$1" ] || { mkdir -p "$dir/models/$1.neu"; curl -fsSL "$base/$2" | tar xj -C "$dir/models/$1.neu"; mv "$dir/models/$1.neu" "$dir/models/$1"; }; }
fetch supertonic tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2
fetch parakeet asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8.tar.bz2
[ -d "$dir/venv" ] || { python3 -m venv "$dir/venv"; "$dir/venv/bin/pip" install -q sherpa-onnx==2.0.4 soundfile numpy num2words; }
node tools/voice/list.mjs > "$dir/list.json"
"$dir/venv/bin/python" tools/voice/record.py "$dir/models" "$dir/list.json" "$dir/work" 0/2 & a=$!
"$dir/venv/bin/python" tools/voice/record.py "$dir/models" "$dir/list.json" "$dir/work" 1/2; wait $a
"$dir/venv/bin/python" tools/voice/pack.py "$dir/list.json" "$dir/work" "$project"
