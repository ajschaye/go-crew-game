"""Records every phrase in src/phrases.ts with the Kokoro voice model, into public/voice.

    pip install kokoro-onnx soundfile lameenc
    python scripts/voice.py path/to/kokoro-v1.0.onnx path/to/voices-v1.0.bin

The two model files are on the releases page of github.com/thewh1teagle/kokoro-onnx, under model-files-v1.0. The model has
the Apache 2.0 licence. The game only ships the recordings, not the model.
"""
import json
import subprocess
import sys
from pathlib import Path

import lameenc
import numpy as np
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
STORY = "af_heart"
LOUDNESS = 0.11

names = subprocess.run(
    ["node", "--input-type=module", "-e",
     "import('./src/phrases.ts').then((m) => console.log(JSON.stringify(m.PHRASES.map((p) => [p, m.clipName(p), m.voiceOf(p)]))))"],
    cwd=ROOT, check=True, capture_output=True, text=True).stdout

out = ROOT / "public" / "voice"
out.mkdir(parents=True, exist_ok=True)
for old in ([] if "--missing" in sys.argv else out.glob("*.mp3")):
    old.unlink()

kokoro = Kokoro(sys.argv[1], sys.argv[2])
for phrase, name, voice in json.loads(names):
    if "--missing" in sys.argv and (out / f"{name}.mp3").is_file():
        continue
    # A lone word sounds clipped without an ending.
    text = phrase if phrase[-1] in "!?." else phrase + "."
    text = text[0].upper() + text[1:]
    sound, rate = kokoro.create(text, voice=voice, speed=0.92 if voice == STORY else 1.0, lang="en-us")
    loud = np.flatnonzero(np.abs(sound) > 0.01)
    sound = sound[max(0, loud[0] - rate // 50):loud[-1] + rate // 12]
    sound = sound * min(LOUDNESS / np.sqrt(np.mean(sound**2)), 0.97 / np.abs(sound).max())
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(64)
    encoder.set_in_sample_rate(rate)
    encoder.set_channels(1)
    encoder.set_quality(2)
    data = encoder.encode((sound * 32767).astype(np.int16).tobytes()) + encoder.flush()
    (out / f"{name}.mp3").write_bytes(data)
    print(f"{name}  {len(sound) / rate:.1f}s  {len(data) // 1024} KB")
