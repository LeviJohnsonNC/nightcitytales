"""Original deck effects. Run python3 tools/sound/netrun.py with NumPy and ffmpeg."""
from pathlib import Path
import subprocess

import numpy as np

out = Path("public/audio/netrun")
out.mkdir(parents=True, exist_ok=True)
rate = 44100
t = np.arange(rate) / rate
rng = np.random.default_rng(991)


def osc(freq):
    return np.sin(np.cumsum(np.broadcast_to(freq, t.shape)) * (2 * np.pi / rate))


def burst(low, high):
    bins = np.fft.rfft(rng.normal(size=len(t)))
    bins[:low] = bins[high:] = 0
    x = np.fft.irfft(bins)
    return x / np.std(x)


def delay(x, seconds):
    n = round(seconds * rate)
    return np.pad(x[:-n], (n, 0))


def tail(seconds):
    return np.exp(-t / seconds)


def thud(freq, length):
    # Saturation keeps the low transient audible on smaller speakers.
    return np.tanh(2.6 * osc(freq + 150 * tail(.024))) * tail(length)


def render(name, x, duration, peak=.72):
    x = x[:round(duration * rate)].copy()
    x[:64] *= np.linspace(0, 1, 64)
    x[-1200:] *= np.linspace(1, 0, 1200) ** 2
    x *= peak / np.max(np.abs(x))
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar",
                    str(rate), "-ac", "1", "-i", "-", "-b:a", "112k",
                    str(out / (name + ".mp3"))], input=x.astype("<f4").tobytes(), check=True)


air = burst(900, 4300)
steel = burst(320, 1560)
grain = burst(90, 520)
click = air * tail(.009) + .5 * steel * tail(.028)
coil = np.tanh(1.6 * (osc(111) + osc(114))) + .25 * osc(333)
render("link", click * .32 + coil * (1 - tail(.018)) * tail(.13), .46, .52)
render("scan", (air * .15 + osc(270 + 620*t) * .32 + coil) *
       np.sin(np.pi * t / .55) ** 2 * (.6 + .4 * osc(24)), .55, .42)
# Accelerating commutator under the tumbling die, then separate result transients.
render("roll", (.38 * steel + coil + .18 * air) * (.17 + (.5 + .5 * osc(8 + 24*t)) ** 4)
       * np.sin(np.pi * t) ** .6, 1, .47)
strike = thud(81, .14) + .46 * click
glow = (osc(219) + osc(222) + .5 * osc(331)) * tail(.14)
render("lock", strike + .29 * glow, .55)
render("critical", strike + .5 * delay(glow, .065) + .26 * delay(glow, .24)
       + .2 * air * tail(.18), .78)
fault = np.tanh(2 * grain + osc(173)) * tail(.17) * (osc(31) > -.2)
render("reject", fault + thud(66, .1), .44)
render("cut", fault + .42 * air * tail(.15) + delay(thud(56, .13), .12), .69)
render("latch", click + delay(.85 * click + strike, .105)
       + delay(.39 * grain * tail(.21), .14), .74)
render("hunter", (np.tanh(3 * (osc(74 + 88 * tail(.16)) + osc(79) + .32 * grain))
       + .2 * steel) * (1 - tail(.04)) * tail(.38), .79)
render("bite", np.tanh(4 * grain) * tail(.17) + .4 * steel * tail(.09)
       + delay(thud(63, .2), .043), .68)
render("slice", delay(strike, .09) + .7 * air * np.exp(-((t - .08) / .042)**2), .51)
render("shatter", thud(63, .22) + (air + .5 * steel) * tail(.27)
       * (.2 + (.5 + .5 * osc(54 - 39*t)) ** 5), .8)
render("tick", click * .22 + thud(135, .052), .21, .38)
pulse = thud(72, .083)
render("heart", pulse + .76 * delay(pulse, .19), .56, .52)
