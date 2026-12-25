"""Makes the test fight's sounds out of public-domain recordings.

    python3 -I tools/sound/fight_sounds.py <folder of unpacked sources> public/audio/skirmish

Which pack each recording came from is in docs/fight-sounds.md, with the folder name this expects
it under. Needs numpy and ffmpeg. Nothing here is random between runs, so a second run writes the
same sounds; src/features/skirmish/sound/skirmishSound.ts lists the names and how many takes.
"""

import os
import subprocess
import sys

import numpy as np

SR = 44100
SRC, OUT = sys.argv[1], sys.argv[2]
ONLY = set(sys.argv[3:])
rng = np.random.default_rng(7)
GUNS = "guns/Prepared SFX Library/"


def load(path, start=0.0, long=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(start)]
    if long:
        cmd += ["-t", str(long)]
    cmd += ["-i", os.path.join(SRC, path), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"]
    data = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32)
    if not len(data):
        raise SystemExit(f"nothing in {path}")
    return data.astype(np.float64)


def band(x, low=0.0, high=1e9, soft=0.5):
    """Everything between two pitches, rolled off gently at each end."""
    f = np.fft.rfftfreq(len(x) * 2, 1 / SR)
    keep = np.ones_like(f)
    if low:
        keep *= 1 / (1 + (low / np.maximum(f, 1e-3)) ** (4 * soft + 2))
    if high < SR / 2:
        keep *= 1 / (1 + (f / high) ** (4 * soft + 2))
    return np.fft.irfft(np.fft.rfft(x, len(x) * 2) * keep)[: len(x)]


def pitch(x, by, to=None):
    """Played slower or faster, sliding from `by` to `to` if both are given."""
    n = int(len(x) / ((by + (to or by)) / 2))
    rate = np.linspace(by, to or by, n)
    return np.interp(np.cumsum(rate) - rate[0], np.arange(len(x)), x, right=0)


def shape(x, rise=0.001, fall=0.05, hold=None):
    """In quickly, and out: a straight fade at the end, or a natural dying away from `hold`."""
    x = x.copy()
    a, b = max(1, int(rise * SR)), min(len(x), max(1, int(fall * SR)))
    x[:a] *= np.linspace(0, 1, a)[: len(x)]
    if hold is None:
        x[-b:] *= np.linspace(1, 0, b) ** 1.5
        return x
    t = np.maximum(0, np.arange(len(x)) / SR - hold)
    x *= np.exp(-t / fall)
    end = min(len(x), int(0.02 * SR))
    x[-end:] *= np.linspace(1, 0, end)
    return x


def unit(x):
    return x / (np.abs(x).max() + 1e-9)


def drive(x, by):
    return np.tanh(unit(x) * by) / np.tanh(by)


def mix(*parts):
    """(sound, how loud, when)."""
    n = max(int(at * SR) + len(x) for x, _, at in parts)
    out = np.zeros(n)
    for x, gain, at in parts:
        i = int(at * SR)
        out[i : i + len(x)] += unit(x) * gain
    return out


def tone(a, b, long, fall, curve=0.35):
    """A note sliding from one pitch to another and dying away."""
    t = np.arange(int(long * SR)) / SR
    f = b + (a - b) * np.exp(-t / (long * curve))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / fall)


def hiss(long, low, high):
    return band(rng.standard_normal(int(long * SR)), low, high)


def attack(x, before=0.002, share=0.3):
    """From just before the loud part begins."""
    i = int(np.argmax(np.abs(x) > share * np.abs(x).max()))
    return x[max(0, i - int(before * SR)) :]


def loudness(x):
    w = int(0.05 * SR)
    if len(x) < w:
        x = np.pad(x, (0, w - len(x)))
    return np.sqrt(np.convolve(x * x, np.ones(w) / w, "valid").max())


def save(name, take, takes, x, level):
    """`level` is how loud its loudest twentieth of a second is, in dB under full."""
    x = band(unit(x), 28)
    x *= 10 ** (level / 20) / (loudness(x) + 1e-9)
    # Peaks are rounded over rather than cut off.
    hot = np.abs(x) > 0.7
    x[hot] = np.sign(x[hot]) * (0.7 + 0.27 * np.tanh((np.abs(x[hot]) - 0.7) / 0.27))
    path = os.path.join(OUT, f"{name}{f'-{take + 1}' if takes > 1 else ''}.mp3")
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
         "-c:a", "libmp3lame", "-b:a", "96k", "-map_metadata", "-1", path],
        input=x.astype(np.float32).tobytes(), check=True,
    )  # fmt: skip


def shot(near, near_at, mid, mid_at, slow, thump, long, body):
    """A gun: the crack from beside it, the bang from further off, and the push in the chest."""
    crack = attack(load(GUNS + near, near_at - 0.05, 0.7))
    crack = shape(pitch(crack, slow), fall=body, hold=0.03)
    bang = attack(load(GUNS + mid, mid_at, 2.2))[: int(long * SR)]
    bang = shape(pitch(bang, slow), fall=long * 0.42, hold=0.05)
    return mix(
        (drive(crack, 2.2), 0.8, 0),
        # The part a small speaker can still play.
        (band(drive(crack, 5), 1700, 11000), 0.8, 0),
        (shape(hiss(0.12, 2200, 12000), fall=body * 0.45, hold=0.004), 0.5, 0),
        (drive(bang, 1.6), 0.6, 0.004),
        (band(drive(bang, 3), 900, 7000), 0.3, 0.004),
        (tone(thump, thump * 0.36, 0.42, 0.09), 0.55, 0.001),
    )


def onset(path, nth):
    """Where the nth shot in a recording begins."""
    x = np.abs(load(GUNS + path))
    h = SR // 100
    e = x[: len(x) // h * h].reshape(-1, h).max(1)
    found, last = [], -100
    for i in range(1, len(e)):
        if e[i] > 0.3 * e.max() and i - last > 40 and e[i] > 2.5 * (e[max(0, i - 6) : i].mean() + 1e-6):
            found.append(i / 100)
            last = i
    return max(0.05, found[nth % len(found)])


def gun(near, mid, slow, thump, long, body):
    def take(i):
        a, na = near[i % len(near)]
        b, nb = mid[i % len(mid)]
        return shot(a, onset(a, na), b, max(0, onset(b, nb) - 0.03), slow * (1, 0.965, 1.03)[i], thump, long, body)
    return take


def wet(i, slow, long):
    a = [("crack11", 0.52), ("crack11", 4.04), ("crack12", 0.59), ("crack11", 5.58), ("crack12", 4.43)][i]
    return shape(pitch(load(f"splat/extreme_splatter/{a[0]}.mp3.flac", a[1] - 0.03, long), slow), fall=long * 0.5, hold=0.05)


def punch(n, slow=1.0):
    return attack(pitch(load(f"punches/hits/hit{n:02d}.mp3.flac"), slow))


def one(path, slow=1.0, low=0, high=1e9, long=None, fall=0.05):
    x = attack(pitch(load(path, 0, long), slow), share=0.12)
    return shape(band(x, low, high), fall=fall)


cc0b = "cc0b/sfx100v2_"
brk = "breaking/bfh1_"


def voice(path, a, b, slow=1.0):
    x = attack(band(pitch(load(path, a, b - a), slow), 90, 9000), before=0.03)
    return shape(x, rise=0.004, fall=0.06)


def ricochet(i):
    ping = pitch(load(f"ding/ding.{i + 1}.ogg"), (2.3, 2.9, 2.0)[i], (1.25, 1.5, 1.05)[i])[: int(0.55 * SR)]
    return mix((shape(band(ping, 900), fall=0.12, hold=0.03), 1, 0), (shape(hiss(0.09, 2500, 9000), fall=0.02, hold=0.0), 0.7, 0))


def explosion(_):
    return mix(
        (shape(drive(load("dl/boomfar.wav", 0, 3), 4), fall=0.9, hold=0.15), 1, 0),
        (shape(drive(pitch(load("cc0a/explosion.ogg"), 0.8), 3), fall=0.5, hold=0.1), 0.8, 0),
        (shape(hiss(0.3, 700, 12000), fall=0.05, hold=0.01), 0.8, 0),
        (tone(95, 26, 1.4, 0.45), 1.1, 0),
        (shape(load(brk + "rock_falling_02.ogg"), fall=0.3), 0.3, 0.5),
        (shape(load(brk + "glass_falling_01.ogg"), fall=0.3), 0.28, 0.35),
    )


def breath(_):
    t = np.linspace(0, 1, int(0.5 * SR))
    return hiss(0.5, 500, 2600) * np.sin(np.pi * t**0.6) ** 2


def rush(_):
    long = 1.1
    t = np.linspace(0, 1, int(long * SR))
    return mix((hiss(long, 120, 900) * t**3 * np.exp(-np.maximum(0, t - 0.92) * 60), 1, 0), (tone(70, 34, 0.7, 0.25), 0.9, 0.95))


def sandevistan(_):
    fall = pitch(load("scifi/teleport_02.ogg"), 1.1, 0.35)[: int(1.5 * SR)]
    return mix((shape(fall, fall=0.5), 0.8, 0), (tone(240, 30, 1.3, 0.5, 0.2), 1, 0), (shape(hiss(0.5, 3000, 11000), rise=0.2, fall=0.2), 0.22, 0))


def alarm(_):
    beep = np.concatenate([np.sign(tone(f, f, 0.16, 9)) * 0.5 + tone(f, f, 0.16, 9) for f in (660, 495, 660, 495)])
    return shape(band(beep, 300, 3200), fall=0.12)


def note(a, b, gap, low):
    def make(_):
        return mix((band(np.sign(tone(a, a, 0.5, 0.16)), low, 1800), 1, 0), (band(np.sign(tone(b, b, 0.6, 0.2)), low, 1800), 0.9, gap))
    return make


def heart(_):
    return mix((tone(74, 40, 0.22, 0.06), 1, 0), (tone(62, 36, 0.24, 0.07), 0.72, 0.2))


def saw(f, long):
    """A rough note that can slide; `f` is in Hz, one number or one for every sample."""
    n = int(long * SR)
    at = np.cumsum(np.broadcast_to(f, n)) / SR
    return 2 * (at % 1) - 1


def noise(_):
    """An amplifier with everything on it turned all the way up."""
    long = 1.7
    t = np.arange(int(long * SR)) / SR
    bend = 1 - 0.05 * np.exp(-t * 9) + 0.004 * np.sin(t * 34)
    chord = sum(saw(f * bend, long) for f in (55, 82.6, 110.4, 164.4, 219.2))
    chord = drive(band(drive(chord, 9), 60, 5200), 3) * np.exp(-np.maximum(0, t - 0.35) * 2.6)
    squeal = tone(1900, 2350, 1.5, 0.5) * np.minimum(1, np.linspace(0, 6, int(1.5 * SR)))
    return mix((shape(chord, fall=0.25), 1, 0), (tone(110, 28, 0.9, 0.3), 1, 0), (squeal, 0.1, 0.18), (shape(hiss(0.2, 900, 9000), fall=0.05, hold=0), 0.5, 0))


def zap(i):
    long = (0.42, 0.34)[i]
    t = np.arange(int(long * SR)) / SR
    gate = np.repeat(rng.random(int(long * 60) + 2) > 0.38, SR // 60)[: len(t)]
    buzz = drive(saw(118 + 30 * i, long) + 0.8 * rng.standard_normal(len(t)), 4) * gate
    return mix((shape(band(buzz, 700, 8000), fall=0.12, hold=0.06), 1, 0), (tone(420, 60, 0.3, 0.07), 0.6, 0))


def drone(_):
    long = 1.9
    t = np.arange(int(long * SR)) / SR
    f = 120 + 105 * np.minimum(1, t * 1.8)
    rotor = saw(f, long) + saw(f * 1.012, long) + 0.6 * saw(f * 2.03, long)
    return shape(band(drive(rotor, 2) * (0.75 + 0.25 * np.sin(t * 190)), 180, 3200), rise=0.12, fall=0.9)


def engine(_):
    long = 2.0
    t = np.arange(int(long * SR)) / SR
    # Up through one gear and into the next.
    f = np.where(t < 1.0, 34 + 62 * t, 58 + 60 * (t - 1.0))
    beat = 0.55 + 0.45 * np.sign(np.sin(2 * np.pi * np.cumsum(f * 0.5) / SR))
    roar = drive((saw(f, long) + saw(f * 2.01, long) + 0.5 * rng.standard_normal(len(t))) * beat, 4)
    return shape(band(roar, 40, 2100) * (0.25 + 0.75 * (t / long) ** 1.3), rise=0.15, fall=0.25)


def skid(_):
    long = 0.75
    t = np.arange(int(long * SR)) / SR
    wander = 1 + 0.03 * np.interp(t, np.linspace(0, long, 40), rng.standard_normal(40))
    cry = saw((1150 - 260 * t) * wander, long) + saw((1490 - 330 * t) * wander, long) + 1.4 * rng.standard_normal(len(t))
    return shape(band(cry, 750, 5200), rise=0.03, fall=0.35)


def crash(_):
    return mix(
        (one(brk + "rock_breaking_01.ogg", 0.6), 1, 0),
        (one(brk + "rock_breaking_03.ogg", 0.75), 0.8, 0.05),
        (one(brk + "metal_hit_06.ogg", 0.6), 0.9, 0.01),
        (one(brk + "glass_breaking_04.ogg", 0.9), 0.55, 0.09),
        (one(brk + "metal_falling_02.ogg", 0.8), 0.35, 0.3),
        (one(brk + "rock_falling_04.ogg"), 0.3, 0.4),
        (shape(drive(load("dl/boomfar.wav", 0, 1.6), 3), fall=0.5, hold=0.1), 0.6, 0),
        (tone(90, 26, 0.9, 0.3), 1.1, 0),
    )


def siren(_):
    long = 1.5
    t = np.arange(int(long * SR)) / SR
    f = 640 + 260 * np.sin(2 * np.pi * (t * 1.55 - 0.2))
    return shape(band(drive(saw(f, long), 1.5), 420, 1900), rise=0.12, fall=0.7)


def radio(_):
    fuzz = band(hiss(0.62, 300, 5000), 700, 2600)
    beep = tone(1180, 1180, 0.09, 9)
    return mix((shape(fuzz, rise=0.004, fall=0.05), 0.5, 0.03), (one("cc0a/switch_02.ogg", 1.4, 500), 0.7, 0), (band(np.sign(beep), 600, 3200), 0.4, 0.5), (one("cc0a/switch_01.ogg", 1.4, 500), 0.6, 0.62))


def rotors(_):
    """Four fans going past, not quite in time with each other."""
    t = np.arange(int(1.15 * SR)) / SR
    beat = sum(np.sin(2 * np.pi * (f * t + 1.5 * t * t)) ** 4 for f in (31, 33.5, 36, 39))
    whine = sum(saw(f, 1.15) for f in (196, 207, 391))
    fans = mix((band(rng.standard_normal(len(t)), 300, 3800) * beat, 0.8, 0), (band(whine, 150, 2400), 0.5, 0))
    return shape(fans, rise=0.2, fall=0.45)


def gatling(i):
    """So many of them that they run into one another, over the motor that turns them."""
    near = [attack(load(GUNS + f_ar, max(0, onset(f_ar, n) - 0.05), 0.5)) for n in (0, 1)]
    rounds = [shape(drive(pitch(x, 0.82), 3), fall=0.035, hold=0.02) for x in near]
    beats = [(rounds[(n + i) % 2], 0.8 + 0.1 * ((n * 7 + i) % 3), n * 0.046) for n in range(13)]
    tail = attack(load(GUNS + "AR-15/D_24P.wav", 0, 2.2))[: int(0.9 * SR)]
    return mix(
        *beats,
        (shape(drive(tail, 1.6), fall=0.4, hold=0.05), 0.7, 13 * 0.046),
        (servo(700, 760, 0.62), 0.12, 0),
        (tone(88, 60, 0.66, 0.6), 0.7, 0),
    )


def flames(long, seed):
    """Something burning: a low roar that comes and goes, with things snapping in it."""
    dice = np.random.default_rng(seed)
    n = int(long * SR)
    t = np.arange(n) / SR
    air = lambda low, high: band(dice.standard_normal(n), low, high)
    gust = 0.62 + 0.38 * np.interp(t, np.linspace(0, long, int(long * 7) + 2), dice.random(int(long * 7) + 2))
    roar = air(60, 420) * gust * 1.5 + air(500, 3200) * gust**2 * 0.35
    for _ in range(int(long * 21)):
        at, wide = int(dice.random() * (n - 900)), int(dice.integers(30, 420))
        roar[at : at + wide] += dice.standard_normal(wide) * np.exp(-np.arange(wide) / (wide / 5)) * dice.random() ** 2 * 5
    return roar


def fire(_):
    """Goes round and round: the end of it runs into the beginning."""
    x, lap = flames(5.0, 3), int(0.6 * SR)
    k = np.sqrt(np.linspace(0, 1, lap))
    x[:lap] = x[:lap] * k + x[-lap:] * k[::-1]
    return x[:-lap]


def ignite(i):
    long = (1.0, 0.75)[i]
    t = np.arange(int(long * SR)) / SR
    swell = np.minimum(1, t / 0.07) * np.exp(-np.maximum(0, t - 0.1) * (5, 7)[i])
    push = band(rng.standard_normal(len(t)), 70, 1500) * swell
    return mix((push, 1, 0), (tone(130, 42, 0.5, 0.14), 0.7, 0), (shape(flames(long, 11 + i), rise=0.05, fall=0.4), 0.3, 0.05))


def fireball(_):
    """Bigger and lower than a grenade, and it takes longer to be over."""
    return mix(
        (shape(drive(pitch(load("dl/boomfar.wav", 0, 3), 0.7), 5), fall=1.4, hold=0.3), 1, 0),
        (shape(drive(pitch(load("cc0a/explosion.ogg"), 0.55), 4), fall=0.8, hold=0.15), 0.9, 0),
        (shape(drive(pitch(load("cc0a/explosion.ogg"), 0.8), 3), fall=0.5, hold=0.1), 0.6, 0.13),
        (tone(80, 20, 2.0, 0.7), 1.2, 0),
        (shape(hiss(0.3, 700, 12000), fall=0.05, hold=0.01), 0.7, 0),
        (shape(flames(1.9, 5), rise=0.1, fall=1.2), 0.32, 0.15),
        (one(brk + "metal_falling_02.ogg", 0.7), 0.42, 0.75),
        (one(brk + "metal_hit_06.ogg", 0.55), 0.34, 1.05),
        (shape(load(brk + "glass_falling_01.ogg"), fall=0.3), 0.3, 0.4),
    )


def current(_):
    """All of it at once, and then letting go in jerks."""
    long = 1.0
    t = np.arange(int(long * SR)) / SR
    gate = np.repeat(rng.random(int(long * 45) + 2) > 0.3 + 0.55 * np.linspace(0, 1, int(long * 45) + 2), SR // 45)[: len(t)]
    buzz = drive(saw(100, long) + saw(200.7, long) + 0.9 * rng.standard_normal(len(t)), 5) * gate
    return mix(
        (shape(hiss(0.12, 900, 13000), fall=0.03, hold=0), 1, 0),
        (shape(band(buzz, 90, 7500), fall=0.35, hold=0.25), 0.8, 0.02),
        (tone(150, 38, 0.5, 0.13), 1, 0),
        (one(brk + "glass_breaking_02.ogg", 1.1, 600), 0.3, 0.05),
    )


# The odd guns. Nothing of these is recorded, and each keeps its own dice, so that making one
# of them alone makes the same sound as making them all.
def noise(seed, long, low, high):
    return band(np.random.default_rng(seed).standard_normal(int(long * SR)), low, high)


def flutter(seed, long, often, deep):
    """Up and down by no pattern anybody would notice."""
    n = int(long * often) + 3
    at = 1 - deep * np.random.default_rng(seed).random(n)
    return np.interp(np.arange(int(long * SR)) / SR * often, np.arange(n), at)


def flames(_):
    """It catches, and then it goes on coming."""
    long = 1.5
    roar = noise(41, long, 70, 900) * flutter(42, long, 19, 0.75)
    tear = noise(43, long, 900, 5200) * flutter(44, long, 31, 0.9)
    return mix(
        (shape(noise(45, 0.2, 1200, 9000), fall=0.07, hold=0.01), 0.5, 0),
        (shape(drive(roar, 2.4), rise=0.07, fall=0.45), 1, 0.03),
        (shape(tear, rise=0.09, fall=0.5), 0.42, 0.03),
        (shape(tone(74, 46, long, 1.2) * flutter(46, long, 12, 0.6), rise=0.05, fall=0.4), 0.8, 0.02),
    )


def rail(_):
    """Something going a great deal faster than the noise it makes."""
    ring = sum(tone(f, f * 0.985, 1.1, 0.3 / (1 + i * 0.5)) / (i + 1) for i, f in enumerate((612, 1370, 2290, 3480)))
    return mix(
        (shape(noise(51, 0.09, 1500, 15000), fall=0.016, hold=0.002), 1, 0),
        (drive(tone(2400, 90, 0.22, 0.06, 0.12), 3), 0.7, 0),
        (drive(tone(130, 30, 0.8, 0.2), 1.8), 1, 0.002),
        (shape(noise(52, 1.2, 200, 3800), fall=0.24, hold=0.02), 0.34, 0.01),
        (ring, 0.24, 0.006),
    )


def rail_up(_):
    long = 0.62
    return mix(
        (shape(tone(120, 1500, long, 9, 1.6), rise=0.2, fall=0.03), 0.6, 0),
        (shape(tone(241, 3020, long, 9, 1.6), rise=0.35, fall=0.03), 0.3, 0),
        (shape(noise(53, long, 2000, 9000) * flutter(54, long, 60, 1), rise=0.4, fall=0.03), 0.16, 0),
    )


def fry(_):
    """A dinner nobody would eat."""
    long = 0.85
    t = np.arange(int(long * SR)) / SR
    hum = drive(np.sin(2 * np.pi * 120 * t) + 0.6 * np.sin(2 * np.pi * 361 * t), 3)
    pops = noise(61, long, 1500, 12000) * (flutter(62, long, 90, 1) < 0.16)
    return mix(
        (shape(hum, rise=0.03, fall=0.2), 0.8, 0),
        (shape(np.sin(2 * np.pi * 2450 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 60 * t)), rise=0.05, fall=0.25), 0.2, 0),
        (shape(pops, rise=0.05, fall=0.2), 0.7, 0.05),
    )


def shriek(_):
    """Two notes that hate each other."""
    long = 0.95
    wail = drive(tone(3300, 1500, long, 9, 0.7) + tone(3140, 1610, long, 9, 0.8), 2.5)
    return mix(
        (shape(band(wail, 900, 7000), rise=0.012, fall=0.4), 0.62, 0),
        (shape(tone(212, 118, long, 0.5), rise=0.01, fall=0.3), 0.7, 0),
        (shape(noise(71, long, 2500, 9000) * flutter(72, long, 45, 0.8), rise=0.02, fall=0.4), 0.22, 0),
    )


def bow(_):
    """The string, and what leaves it."""
    twang = sum(tone(f, f * 0.93, 0.5, 0.09 / (1 + i * 0.6)) / (i + 1) for i, f in enumerate((142, 285, 431, 700)))
    return mix(
        (drive(twang, 2), 0.9, 0),
        (shape(noise(81, 0.03, 900, 6000), fall=0.01, hold=0), 0.7, 0),
        (shape(noise(82, 0.24, 1800, 9000), rise=0.03, fall=0.14), 0.34, 0.01),
    )


def spit(_):
    """Air, and a small hard thing on the end of it."""
    return mix(
        (shape(noise(91, 0.16, 700, 7000), rise=0.002, fall=0.05, hold=0.01), 0.9, 0),
        (tone(260, 110, 0.12, 0.03), 0.8, 0),
        (shape(noise(92, 0.02, 2500, 12000), fall=0.008, hold=0), 0.5, 0.004),
    )


def sizzle(i):
    long = (0.8, 0.6)[i]
    return mix((shape(hiss(long, 2400, 11000), rise=0.02, fall=0.3, hold=0.12), 1, 0), (shape(flames(long, 21 + i), rise=0.02, fall=0.25), 0.4, 0))


def topple(_):
    return mix(
        (one("cc0a/slam_03.ogg", 0.55), 1, 0.03),
        (one(brk + "metal_hit_06.ogg", 0.55), 0.9, 0.03),
        (one(brk + "wood_breaking_03.ogg", 0.7), 0.7, 0.05),
        (one(brk + "glass_breaking_04.ogg", 0.9), 0.5, 0.06),
        (one(brk + "metal_falling_02.ogg", 0.95), 0.4, 0.18),
        (shape(load(brk + "glass_falling_01.ogg"), fall=0.3), 0.3, 0.2),
        (tone(92, 28, 0.7, 0.2), 1.1, 0.03),
    )


def servo(a, b, long):
    return shape(band(saw(np.linspace(a, b, int(long * SR)), long), 300, 3600), rise=0.02, fall=0.06)


f1911, f_ar, f_ppsh = "1911/A_42P.wav", "AR-15/D_32P.wav", "PPSh/P_30P.wav"
SOUNDS = {
    "heavyPistol": (3, -9, gun([(f1911, 0), (f1911, 1), (f1911, 0)], [("1911/A_34P.wav", 0), ("1911/A_34P.wav", 1)], 0.86, 118, 0.95, 0.07)),
    "shotgun": (3, -7, gun([("Mossberg/N_30P.wav", 0), ("Nova/O_21P.wav", 0), ("Model 12/K_22P.wav", 0)],
                           [("Mossberg/N_26P.wav", 0), ("Nova/O_17P.wav", 0), ("Model 12/K_17P.wav", 0)], 0.82, 96, 1.3, 0.11)),
    "smg": (3, -12, gun([(f_ppsh, 0), (f_ppsh, 2), (f_ppsh, 3)], [("PPSh/P_30P.wav", 1)], 0.95, 135, 0.5, 0.045)),
    "rifle": (3, -9.5, gun([(f_ar, 0), (f_ar, 1), (f_ar, 0)], [("AR-15/D_24P.wav", 0), ("AR-15/D_24P.wav", 1)], 0.9, 125, 0.7, 0.05)),
    "flesh": (3, -13, lambda i: mix((punch((4, 12, 21)[i], 0.85), 1, 0), (wet(i, 1.0, 0.4), 0.75, 0.01), (tone(110, 45, 0.2, 0.05), 0.4, 0))),
    "flesh_big": (2, -10, lambda i: mix((punch((9, 30)[i], 0.7), 1, 0), (wet(i + 3, 0.75, 0.6), 1, 0.01), (tone(90, 34, 0.35, 0.1), 0.9, 0))),
    "slice": (2, -11, lambda i: mix((one(f"rpg/blade_0{i + 2}.ogg", 0.9), 0.8, 0), (wet(i + 1, 0.9, 0.5), 1, 0.05), (punch(17 + i, 0.8), 0.6, 0.05))),
    "hurt_low": (4, -15, lambda i: voice(f"hit5/ogg/hit{(1, 2, 3, 5)[i]}.ogg", 0, 0.45, 0.94)),
    "hurt_high": (4, -16, lambda i: voice("dl/female.ogg", *((0.48, 1.1), (2.09, 2.68), (3.71, 4.12), (7.35, 8.08))[i])),
    "die_low": (2, -14, lambda i: voice(*(("dl/death.wav", 47.5, 48.85, 0.95), ("hit5/ogg/die1.ogg", 0, 0.65, 0.92))[i])),
    "die_high": (2, -15, lambda i: voice("dl/female.ogg", *((4.97, 6.1), (11.7, 12.56))[i])),
    "body": (2, -13, lambda i: mix((punch((2, 26)[i], 0.6), 1, 0), (one(brk + f"falling_0{i + 1}.ogg", 0.8, 0, 2600), 0.6, 0.03), (tone(80, 38, 0.25, 0.07), 0.8, 0))),
    "step": (6, -25, lambda i: one((cc0b + "footstep_01.ogg", cc0b + "footstep_02.ogg", *(cc0b + f"footstep_wood_0{n}.ogg" for n in (1, 2, 3, 4)))[i], 0.92, 60, 4200)),
    "cloth": (2, -29, lambda i: one(cc0b + "air_03.ogg", (0.8, 1.05)[i], 500, 6000)),
    "raise": (1, -25, lambda _: mix((one("cc0a/key_open_02.ogg", 1.2, 500), 0.8, 0.05), (one(cc0b + "air_03.ogg", 0.9, 400, 5000), 0.6, 0))),
    "cock": (2, -20, lambda i: one(f"dl/clip{i + 1}.wav", 1.0, 150, long=1.2)),
    "reload": (1, -18, lambda _: one("reload/gun_reload.2.ogg", 0.95, 80)),
    "empty": (1, -22, lambda _: one("cc0a/switch_01.ogg", 1.1, 300)),
    "blade_out": (1, -20, lambda _: mix((one("rpg/blade_01.ogg", 0.75, 600), 1, 0), (shape(band(pitch(load("ding/ding.2.ogg"), 1.6), 1800), fall=0.2, hold=0.02), 0.35, 0.06))),
    "swing": (2, -19, lambda i: one(cc0b + f"air_0{(3, 2)[i]}.ogg", (0.9, 1.7)[i], 250, 7000, fall=0.1)),
    "ricochet": (3, -20, ricochet),
    "hit_metal": (3, -16, lambda i: mix((one(brk + f"metal_hit_0{i + 1}.ogg", 0.9), 1, 0), (tone(130, 60, 0.12, 0.03), 0.5, 0))),
    "hit_wood": (3, -16, lambda i: mix((one(brk + f"wood_hit_0{i + 1}.ogg", 0.9), 1, 0), (shape(hiss(0.1, 1200, 8000), fall=0.025, hold=0), 0.4, 0))),
    "hit_stone": (2, -16, lambda i: mix((one(brk + ("rock_hit_01.ogg", "rock_breaking_02.ogg")[i]), 1, 0), (shape(hiss(0.12, 1500, 9000), fall=0.03, hold=0), 0.5, 0))),
    "break": (2, -12, lambda i: mix((one(brk + f"wood_breaking_0{i + 1}.ogg", 0.8), 1, 0), (one(brk + f"glass_breaking_0{i + 1}.ogg"), 0.5, 0.04), (tone(90, 40, 0.3, 0.07), 0.35, 0))),
    "pin": (1, -21, lambda _: mix((one("cc0a/switch_02.ogg", 1.2, 700), 1, 0), (shape(band(pitch(load("ding/ding.3.ogg"), 2.2), 2500), fall=0.1, hold=0.01), 0.3, 0.05))),
    "bounce": (2, -19, lambda i: one(brk + f"metal_hit_0{(4, 5)[i]}.ogg", 1.35, 300, long=0.4)),
    "explosion": (1, -6, explosion),
    "bang": (1, -13, lambda _: mix((one("cc0a/slam_03.ogg", 0.7), 1, 0), (tone(85, 40, 0.3, 0.09), 0.8, 0))),
    "stagger": (1, -15, lambda _: mix((punch(14, 0.6), 1, 0), (tone(300, 60, 0.4, 0.12), 0.5, 0))),
    "tick": (1, -24, lambda _: one("cc0a/switch_01.ogg", 1.8, 900, long=0.12, fall=0.03)),
    "breath": (1, -31, breath),
    "rush": (1, -17, rush),
    "down": (1, -12, lambda _: tone(120, 28, 1.1, 0.36)),
    "sandevistan": (1, -12, sandevistan),
    "alarm": (1, -20, alarm),
    "turn_you": (1, -25, note(440, 587.3, 0.09, 200)),
    "turn_them": (1, -22, note(146.8, 138.6, 0.12, 80)),
    "heart": (1, -15, heart),
    "sniper": (2, -7, gun([(f_ar, 0), (f_ar, 1)], [("AR-15/D_24P.wav", 0), ("AR-15/D_24P.wav", 1)], 0.68, 104, 1.7, 0.13)),
    "tear": (3, -11, lambda i: mix((wet((2, 0, 4)[i], 0.72, 0.6), 1, 0), (one(brk + f"wood_breaking_0{i + 2}.ogg", 1.5, 500, 6000, long=0.3), 0.55, 0), (punch((9, 30, 4)[i], 0.7), 0.6, 0))),
    "crack": (1, -15, lambda _: mix((one(brk + "wood_breaking_03.ogg", 1.7, 600, 7000, long=0.25), 1, 0), (punch(12, 0.7), 0.6, 0))),
    "claws": (1, -16, lambda _: mix((one("rpg/blade_01.ogg", 1.15, 700), 1, 0), (one("rpg/blade_03.ogg", 1.3, 700), 0.8, 0.07), (shape(band(pitch(load("ding/ding.2.ogg"), 2.1), 2200), fall=0.3, hold=0.02), 0.35, 0.1), (servo(500, 1300, 0.13), 0.12, 0))),
    "reflex": (1, -17, lambda _: mix((shape(pitch(load("scifi/teleport_01.ogg"), 1.3, 2.0)[: int(0.6 * SR)], fall=0.25), 0.8, 0), (tone(90, 420, 0.4, 0.2), 0.5, 0), (shape(hiss(0.3, 3000, 11000), rise=0.12, fall=0.12), 0.3, 0))),
    "leap": (1, -14, lambda _: mix((shape(hiss(0.6, 300, 6000), rise=0.01, fall=0.16, hold=0.12), 1, 0), (tone(70, 190, 0.35, 0.15), 0.8, 0), (one("cc0a/slam_03.ogg", 1.2, long=0.3), 0.4, 0))),
    "land": (1, -11, lambda _: mix((punch(26, 0.5), 1, 0), (one(brk + "rock_hit_01.ogg", 0.7), 0.7, 0), (tone(105, 32, 0.5, 0.13), 1, 0), (one(brk + "rock_falling_01.ogg"), 0.18, 0.08))),
    "grab": (1, -16, lambda _: mix((punch(2, 0.8), 1, 0), (one(brk + "metal_hit_05.ogg", 0.8, 200, long=0.3), 0.6, 0.01), (servo(180, 420, 0.3), 0.3, 0.03))),
    "hack": (1, -20, lambda _: mix((one("scifi/terminal_06.ogg", 1.2, 300, long=0.8), 0.8, 0), (shape(band(np.sign(tone(300, 1500, 0.6, 9, 2)), 400, 4000), rise=0.2, fall=0.05), 0.3, 0), (zap(1), 0.35, 0.3))),
    "zap": (2, -14, zap),
    "deploy": (1, -14, lambda _: mix((one(brk + "metal_hit_03.ogg", 0.7), 1, 0), (servo(210, 620, 0.32), 0.35, 0.08), (one("dl/clip1.wav", 0.9, 150, long=0.6), 0.8, 0.4))),
    "inject": (1, -18, lambda _: mix((one("cc0a/switch_02.ogg", 1.0, 400), 0.8, 0), (shape(hiss(0.4, 1800, 9000), rise=0.01, fall=0.1, hold=0.06), 0.7, 0.03), (wet(0, 1.5, 0.15), 0.4, 0.01))),
    "noise": (1, -7, noise),
    "drone": (1, -21, drone),
    "radio": (1, -21, radio),
    "siren": (1, -21, siren),
    "cash": (1, -19, lambda _: mix((one("rpg/item_coins_02.ogg", 1.1, 500), 0.8, 0), (shape(pitch(load("ding/ding.1.ogg"), 1.7), fall=0.25, hold=0.03), 0.6, 0.08), (shape(pitch(load("ding/ding.1.ogg"), 2.27), fall=0.3, hold=0.03), 0.6, 0.17))),
    "engine": (1, -10, engine),
    "skid": (1, -15, skid),
    "crash": (1, -6, crash),
    "launch": (1, -8, lambda _: mix((tone(170, 34, 0.6, 0.16), 1.1, 0), (shape(drive(pitch(load("cc0a/explosion.ogg"), 1.3), 2), fall=0.18, hold=0.03), 0.9, 0), (shape(band(pitch(load("scifi/rocket_01.ogg"), 1.1), 200, 7000), fall=0.35, hold=0.12), 0.7, 0.04))),
    "laser": (1, -21, lambda _: mix((tone(900, 2600, 0.55, 0.3, 1.2), 0.5, 0), (shape(band(np.sign(tone(2600, 2620, 0.9, 9, 2)), 1800, 6000), rise=0.3, fall=0.25), 0.28, 0.2), (one("cc0a/switch_01.ogg", 1.5, 700, long=0.12), 0.9, 0.5), (tone(70, 52, 1.1, 0.5), 0.7, 0.1))),
    "spool": (1, -17, lambda _: mix((servo(90, 760, 0.62), 0.9, 0), (servo(182, 1540, 0.62), 0.4, 0), (one("dl/clip1.wav", 0.8, 150, long=0.5), 0.7, 0))),
    "gatling": (2, -8, gatling),
    "vent": (1, -19, lambda _: mix((shape(hiss(0.9, 1500, 9500), rise=0.02, fall=0.26, hold=0.16), 1, 0), (servo(520, 70, 0.7), 0.5, 0), (shape(hiss(0.3, 200, 1100), fall=0.1, hold=0.02), 0.5, 0))),
    "bash": (1, -9, lambda _: mix((one(brk + "metal_hit_02.ogg", 0.55), 1, 0), (punch(9, 0.6), 1, 0), (tone(96, 36, 0.4, 0.12), 1, 0), (shape(band(pitch(load("ding/ding.1.ogg"), 0.55), 200)[: int(0.9 * SR)], fall=0.3, hold=0.03), 0.4, 0.01))),
    "breach": (1, -15, lambda _: mix((pitch(one("scifi/terminal_06.ogg", 0.8, 200, long=0.9), 1.4, 0.6), 0.8, 0), (shape(band(np.sign(tone(1900, 160, 0.7, 9, 0.8)), 250, 3600), rise=0.02, fall=0.1), 0.34, 0.1), (zap(0), 0.5, 0.36), (tone(64, 44, 0.9, 0.3), 0.9, 0.1))),
    "punch": (3, -12, lambda i: mix((punch((6, 18, 33)[i], 0.92), 1, 0), (tone(130, 48, 0.16, 0.04), 0.6, 0), (wet((1, 3, 0)[i], 1.3, 0.16), 0.22, 0.01))),
    "club": (2, -11, lambda i: mix((punch((9, 22)[i], 0.75), 1, 0), (one(brk + f"wood_breaking_0{i + 1}.ogg", 1.25, 300, 5000, long=0.2), 0.45, 0), (tone(105, 40, 0.28, 0.07), 0.8, 0))),
    "scream": (2, -17, lambda i: mix((voice("dl/female.ogg", *((4.97, 6.1), (11.7, 12.56))[i], 1.16), 1, 0), (voice("dl/female.ogg", 2.09, 2.68, 0.88), 0.55, 0.12), (voice(f"hit5/ogg/hit{(2, 5)[i]}.ogg", 0, 0.45, 1.1), 0.5, 0.26))),
    "revive": (1, -14, lambda _: mix((servo(300, 1900, 0.42), 0.4, 0), *((part, loud, at) for at in (0.24, 0.7) for part, loud in ((zap(1), 0.6), (tone(120, 40, 0.3, 0.09), 1), (punch(26, 0.7), 0.5))))),
    "rotors": (1, -20, rotors),
    "ignite": (2, -14, ignite),
    "fireball": (1, -4.5, fireball),
    "current": (1, -10, current),
    "sizzle": (2, -20, sizzle),
    "topple": (1, -8, topple),
    "fire": (1, -26, fire),
    "flames": (1, -10, flames),
    "rail": (1, -5, rail),
    "rail_up": (1, -20, rail_up),
    "fry": (1, -15, fry),
    "shriek": (1, -14, shriek),
    "bow": (1, -15, bow),
    "spit": (1, -15, spit),
}  # fmt: skip

os.makedirs(OUT, exist_ok=True)
for name, (takes, level, make) in SOUNDS.items():
    if ONLY and name not in ONLY:
        continue
    for take in range(takes):
        save(name, take, takes, make(take), level)
