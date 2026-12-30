"""Composes the music loops in public/music. The tunes and the instruments are made here, so there is no licence to keep.

    pip install numpy lameenc
    python scripts/music.py

Each file holds a little of the loop's end, then the loop, then a little of its start. src/audio.ts skips those edges, because
MP3 adds silence there that would be heard as a gap.
"""
from pathlib import Path

import lameenc
import numpy as np

RATE = 32000
EDGE = 0.5
OUT = Path(__file__).resolve().parent.parent / "public" / "music"
rand = np.random.default_rng(3)
NOTES = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def pitch(name):
    return 440 * 2 ** ((NOTES[name[:-1]] + 12 * (int(name[-1]) + 1) - 69) / 12)


def times(length):
    return np.arange(int(length * RATE)) / RATE


def smooth(x, cut):
    """Takes away what is above `cut`."""
    f = np.fft.rfft(x)
    hz = np.fft.rfftfreq(len(x), 1 / RATE)
    return np.fft.irfft(f / (1 + (hz / cut) ** 4), len(x))


def pluck(f, length, bright=0.5):
    """A guitar string: noise that goes round and round and loses its edge."""
    n = int(RATE / f)
    wave = smooth(rand.uniform(-1, 1, max(n, 64)), 1500 + 6000 * bright)[:n]
    rounds = int(length * RATE / n) + 1
    f0 = np.fft.rfft(wave)
    k = np.arange(len(f0))
    fade = np.exp(-0.0025 * (k ** 1.6) * (1.2 - bright) * f / 220 - 0.004)
    out = np.concatenate([np.fft.irfft(f0 * fade ** r, n) for r in range(rounds)])[:int(length * RATE)]
    return out * np.minimum(1, (length - times(length)[:len(out)]) / 0.03)


def bass(f, length):
    t = times(length)
    tone = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.4 * np.exp(-t * k * 1.3) for k in range(1, 7))
    return tone * np.minimum(1, t / 0.006) * np.minimum(1, (length - t) / 0.03) * 0.7


def bell(f, length=1.0, wood=False):
    t = times(length)
    parts = ((1, 1, 7), (3.93, 0.4, 16), (9.2, 0.15, 30)) if wood else ((1, 1, 3), (2.0, 0.35, 4), (3.01, 0.2, 6), (5.4, 0.1, 10))
    return sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-d * t) for k, a, d in parts) * np.minimum(1, t / 0.002)


def strings(fs, length):
    t = times(length)
    out = np.zeros(len(t))
    for f in fs:
        for off in (-0.006, -0.0025, 0.001, 0.004, 0.007):
            sway = 0.0009 * np.sin(2 * np.pi * (4.7 + off * 60) * t + off * 900)
            phase = 2 * np.pi * f * (1 + off) * np.cumsum(1 + sway) / RATE + off * 5000
            out += sum(np.sin(phase * k) / k for k in range(1, 9))
    shape = np.minimum(1, t / 0.35) * np.minimum(1, (length - t) / 0.35)
    return smooth(out * shape, 2200) / (len(fs) * 5)


def brass(f, length):
    t = times(length)
    swell = np.minimum(1, t / 0.05) * np.minimum(1, (length - t) / 0.06)
    phase = 2 * np.pi * f * np.cumsum(1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.4)) / RATE
    return sum(np.sin(phase * k) / k * np.minimum(1, (swell * 1.1) ** (k * 0.5)) for k in range(1, 11)) * swell * 0.4


def kick():
    t = times(0.28)
    return np.sin(2 * np.pi * (48 * t + 5.5 * (1 - np.exp(-t * 28)))) * np.exp(-t * 13) * 1.2


def snare(soft=False):
    t = times(0.2)
    noise = rand.normal(size=len(t))
    noise -= smooth(noise, 1300)
    return (noise * 0.3 * np.exp(-t * (30 if soft else 20)) + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28) * 0.5) * (0.4 if soft else 0.8)


def hat(open_=False):
    t = times(0.22 if open_ else 0.05)
    noise = rand.normal(size=len(t))
    return (noise - smooth(noise, 7000)) * np.exp(-t * (16 if open_ else 80)) * 0.22


class Song:
    def __init__(self, tempo, bars):
        self.beat = 60 / tempo
        self.length = int(bars * 4 * self.beat * RATE)
        self.sound = np.zeros(self.length)

    def add(self, at, sound, loud=1.0):
        """Puts a sound at a beat. What rings past the end goes round to the start."""
        spots = (int(at * self.beat * RATE) + np.arange(len(sound))) % self.length
        np.add.at(self.sound, spots, sound * loud)

    def save(self, name, cut=9000):
        dry = self.sound
        room = np.zeros_like(dry)
        for delay, amount in ((0.031, 0.2), (0.047, 0.17), (0.071, 0.13), (0.113, 0.1), (0.173, 0.07)):
            room += np.roll(dry, int(delay * RATE)) * amount
        x = smooth(dry + smooth(room, 3500), cut)
        x = np.tanh(x / np.sqrt(np.mean(x ** 2)) * 0.2)
        edge = int(EDGE * RATE)
        x = np.concatenate([x[-edge:], x, x[:edge]])
        coder = lameenc.Encoder()
        coder.set_bit_rate(64), coder.set_in_sample_rate(RATE), coder.set_channels(1), coder.set_quality(2)
        data = coder.encode((x * 32000).clip(-32767, 32767).astype(np.int16).tobytes()) + coder.flush()
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / f"{name}.mp3").write_bytes(data)
        print(name, f"loop {self.length / RATE:.4f} s", len(data) // 1024, "KB")


CHORDS = {"G": "G3 B3 D4", "C": "C4 E4 G4", "D": "D4 F#4 A4", "Em": "E3 G3 B3", "F": "F3 A3 C4", "Am": "A3 C4 E4", "Bm": "B3 D4 F#4", "A": "A3 C#4 E4"}
ROOTS = {"G": "G1", "C": "C2", "D": "D2", "Em": "E2", "F": "F1", "Am": "A1", "Bm": "B1", "A": "A1"}


def tune(song, start, line, play, loud):
    """`line` is notes and beats, such as "G4:1 -:.5 A4:.5"."""
    at = start
    for word in line.split():
        note, length = word.split(":")
        if note != "-":
            song.add(at, play(pitch(note), float(length) * song.beat), loud)
        at += float(length)


def truck():
    """A driving rock beat for the fire truck."""
    s = Song(126, 16)
    chords = ["G", "G", "C", "G", "G", "Em", "C", "D"] * 2
    for bar, name in enumerate(chords):
        at, root = bar * 4, pitch(ROOTS[name])
        for n in range(8):
            s.add(at + n / 2, bass(root * (1.5 if n == 6 else 2 if n == 3 else 1), s.beat * 0.48), 0.95)
            s.add(at + n / 2, hat(n == 7), 0.8 if n % 2 else 0.5)
        for b in (0, 1.5, 2) if bar % 2 else (0, 2, 2.5):
            s.add(at + b, kick())
        for b in (1, 3):
            s.add(at + b, snare())
        if bar % 8 == 7:
            for n in range(6):
                s.add(at + 2.5 + n / 4, snare(True), 0.7 + n * 0.12)
        for b, long in ((0, 0.7), (1, 0.3), (1.5, 0.9), (2.5, 0.4), (3, 0.9)):
            for i, note in enumerate(CHORDS[name].split()):
                s.add(at + b + i * 0.015, pluck(pitch(note), long * s.beat, 0.7), 0.5)
    lead = "D4:.5 G4:.5 B4:1 A4:.5 G4:1.5 | B4:.5 A4:.5 G4:1 E4:.5 D4:1.5 | E4:.5 G4:.5 C5:1 B4:.5 A4:1.5 | B4:.5 A4:.5 G4:2 -:1"
    second = "B4:.5 B4:.5 D5:1 B4:.5 A4:1.5 | G4:.5 A4:.5 B4:1 G4:.5 E4:1.5 | C5:.5 B4:.5 A4:1 G4:.5 E4:1.5 | F#4:.5 A4:.5 D5:2 -:1"
    for part, line in ((0, lead), (4, second), (12, second)):
        tune(s, part * 4, line.replace("|", ""), brass, 0.42)
    tune(s, 32, lead.replace("|", ""), lambda f, l: pluck(f * 2, l, 0.9), 0.9)
    s.save("truck")


def plane():
    """Wide open sky: strings, bells and a light beat."""
    s = Song(104, 16)
    chords = ["D", "A", "Bm", "G", "D", "A", "G", "A"] * 2
    for bar, name in enumerate(chords):
        at = bar * 4
        s.add(at, strings([pitch(n) for n in CHORDS[name].split()] + [pitch(ROOTS[name]) * 2], s.beat * 4.5), 0.75)
        for n in (0, 1.5, 2, 3.5):
            s.add(at + n, bass(pitch(ROOTS[name]) * (1 if n != 3.5 else 1.5), s.beat * 0.9), 0.55)
        notes = [pitch(n) for n in CHORDS[name].split()]
        for n, k in enumerate((0, 1, 2, 1, 3, 2, 1, 2)):
            s.add(at + n / 2, pluck(notes[k % 3] * (2 if k == 3 else 1), s.beat * 0.9, 0.6), 0.55)
            s.add(at + n / 2, hat(), 0.4 if n % 2 else 0.2)
        s.add(at, kick(), 0.7), s.add(at + 2.5, kick(), 0.5)
        for b in (1, 3):
            s.add(at + b, snare(True), 0.7)
    high = "F#5:2 E5:1 D5:1 E5:3 -:1 D5:2 B4:1 D5:1 G4:3 -:1 A4:1 D5:1 F#5:2 E5:3 -:1 B4:1 D5:1 G5:1 F#5:1 E5:3 -:1"
    tune(s, 0, high, lambda f, l: bell(f, 1.6), 0.4)
    tune(s, 32, high, lambda f, l: strings([f], l + 0.2), 0.75)
    s.save("plane")


def stop():
    """Calm and steady, so that the voices stand out."""
    s = Song(98, 8)
    for bar, name in enumerate(["Em", "C", "G", "D"] * 2):
        at, notes = bar * 4, [pitch(n) for n in CHORDS[name].split()]
        s.add(at, strings(notes, s.beat * 4.4), 0.4)
        for n in (0, 0.75, 2, 2.75):
            s.add(at + n, bass(pitch(ROOTS[name]), s.beat * 0.6), 0.7)
        for n, k in enumerate((0, 2, 1, 2, 0, 2, 1, 2)):
            s.add(at + n / 2, pluck(notes[k], s.beat * 0.45, 0.35), 0.5)
            s.add(at + n / 2 + 0.25, hat(), 0.3)
        s.add(at, kick(), 0.6), s.add(at + 2, kick(), 0.5), s.add(at + 3, snare(True), 0.5)
    s.save("stop", 6000)


def toddler():
    """A bouncy wooden xylophone."""
    s = Song(116, 16)
    for bar, name in enumerate(["C", "F", "C", "G", "C", "F", "G", "C"] * 2):
        at, notes = bar * 4, [pitch(n) for n in CHORDS[name].split()]
        for n in (0, 2):
            s.add(at + n, bass(pitch(ROOTS[name]) * (1 if n == 0 else 1.5), s.beat * 0.8), 0.8)
            s.add(at + n, kick(), 0.5)
            for f in notes:
                s.add(at + n + 1, pluck(f, s.beat * 0.4, 0.5), 0.4)
            s.add(at + n + 1, snare(True), 0.5)
        for n in range(8):
            s.add(at + n / 2, hat(), 0.25)
    line = ("G5:.5 G5:.5 E5:1 C5:1 E5:1 A5:.5 A5:.5 F5:1 C5:2 G5:.5 E5:.5 G5:.5 E5:.5 C5:1 E5:1 D5:1 E5:1 D5:2 "
            "E5:.5 F5:.5 G5:1 C6:1 G5:1 A5:.5 C6:.5 A5:1 F5:2 D5:.5 E5:.5 F5:1 D5:1 B4:1 C5:1 G5:1 C5:2")
    tune(s, 0, line, lambda f, l: bell(f, 0.7, True), 0.55)
    tune(s, 32, line, lambda f, l: bell(f, 1.0), 0.35)
    tune(s, 32, line, lambda f, l: bell(f / 2, 0.7, True), 0.45)
    s.save("toddler")


truck(), plane(), stop(), toddler()
