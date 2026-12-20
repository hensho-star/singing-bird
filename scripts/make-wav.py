# Writes a voice-like test tone (a few harmonics) as a WAV, for automated mic tests.
import math, struct, sys, wave
freq, seconds, out = float(sys.argv[1]), float(sys.argv[2]), sys.argv[3]
rate = 48000
w = wave.open(out, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
frames = bytearray()
for i in range(int(rate * seconds)):
    t = i / rate
    v = sum(a * math.sin(2 * math.pi * freq * h * t) for h, a in [(1, 1), (2, .5), (3, .25), (4, .12)])
    frames += struct.pack('<h', int(v / 1.9 * 0.25 * 32767))
w.writeframes(frames); w.close()
