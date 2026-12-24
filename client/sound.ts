// The village's sounds: the stand-up bell, a chime when a helper waits for you, little sounds when you
// click, and a quiet tune. Everything is made with Web Audio, so there are no sound files to ship.
//
// Browsers only let a page make sound after you clicked or typed on it. Until then the context waits, and
// a bell or chime that comes in the meantime plays at your first click instead of getting lost.

/** What a sound is for. */
export type Cue = 'waiting' | 'bell' | 'ding' | 'hum' | 'wake' | 'open' | 'click' | 'pet' | 'crystal' | 'page' | 'close';

import { theme } from './theme.js';

type Ctx = AudioContext;

let ctx: Ctx | null = null;
let effects: GainNode | null = null;
let musicBus: GainNode | null = null;
let effectsOn = true;
let musicOn = false;
/** Cues that matter (the bell, a waiting helper) that came before the browser let us play. */
let pending: Cue[] = [];

function context(): Ctx | null {
    if (ctx) return ctx;
    try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return null;
        ctx = new Audio();
        effects = ctx.createGain();
        effects.gain.value = 0.6;
        effects.connect(ctx.destination);
        musicBus = ctx.createGain();
        musicBus.gain.value = 0;
        musicBus.connect(ctx.destination);
    } catch {
        ctx = null;
    }
    return ctx;
}

const running = (): boolean => ctx?.state === 'running';

/** Who wants to know when the page may make sound: the music button. */
const readyListeners: (() => void)[] = [];

/**
 * Called on your clicks and keys until the page may make sound. Browsers differ in which events count
 * (Safari wants a click or touchend, not a pointerdown), so it listens to all of them.
 */
function unlock(): void {
    const c = context();
    if (!c || running()) return;
    c.resume()
        .then(() => {
            if (!running()) return;
            const queued = pending;
            pending = [];
            queued.forEach(play);
            if (musicOn) startMusic();
            readyListeners.forEach(listener => listener());
        })
        .catch(() => {
            // Not this event; the next one.
        });
}
for (const type of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend'] as const)
    window.addEventListener(type, unlock, { capture: true });

// ---------- building blocks ----------

/** One note: an oscillator with a quick attack and a decay, optionally gliding to another pitch. */
function tone(
    at: number,
    freq: number,
    length: number,
    {
        type = 'sine',
        volume = 0.2,
        to,
        out,
        attack = 0.012,
    }: { type?: OscillatorType; volume?: number; to?: number; out?: AudioNode; attack?: number } = {},
): void {
    const c = ctx;
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + length * 0.8);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(volume, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g).connect(out ?? (effects as GainNode));
    o.start(at);
    o.stop(at + length + 0.05);
}

/** A bell strike: the partials of a real bell, the higher ones dying away first. */
function strike(at: number, freq: number, volume: number): void {
    const partials: [number, number, number][] = [
        [0.5, 0.5, 3.2], // hum
        [1, 1, 2.6], // fundamental
        [1.2, 0.45, 1.8], // minor third
        [1.5, 0.3, 1.4], // fifth
        [2, 0.35, 1.2], // octave
        [2.74, 0.18, 0.7],
        [3.76, 0.1, 0.45],
    ];
    for (const [ratio, gain, length] of partials) tone(at, freq * ratio, length, { volume: volume * gain });
}

/** A short burst of filtered noise: a page turning, a door. */
function swish(at: number, length: number, freq: number, volume: number): void {
    const c = ctx;
    if (!c) return;
    const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * length), c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, at);
    filter.frequency.exponentialRampToValueAtTime(freq * 2.5, at + length);
    const g = c.createGain();
    g.gain.value = volume;
    src.connect(filter)
        .connect(g)
        .connect(effects as GainNode);
    src.start(at);
}

// ---------- the cues ----------

function play(cue: Cue): void {
    const c = ctx;
    if (!c) return;
    const t = c.currentTime + 0.01;
    switch (cue) {
        case 'waiting':
            // Two bright notes: a helper asks you something.
            tone(t, 880, 0.6, { volume: 0.14 });
            tone(t + 0.12, 1320, 0.7, { volume: 0.12 });
            break;
        case 'bell':
            // The clock tower: ding, dong, ding.
            strike(t, 659, 0.12);
            strike(t + 0.9, 523, 0.12);
            strike(t + 1.8, 659, 0.1);
            break;
        case 'ding':
            strike(t, 659, 0.1);
            break;
        case 'hum':
            // The generator: a low hum that spins up.
            tone(t, 55, 0.7, { type: 'sawtooth', volume: 0.05, to: 110 });
            tone(t, 110, 0.6, { type: 'triangle', volume: 0.06, to: 220 });
            break;
        case 'wake':
            // The village is awake: a rising little fanfare.
            [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.11, f, i === 3 ? 0.9 : 0.3, { type: 'triangle', volume: 0.12 }));
            break;
        case 'open':
            tone(t, 520, 0.16, { type: 'triangle', volume: 0.12, to: 780 });
            break;
        case 'click':
            tone(t, 1100, 0.06, { type: 'triangle', volume: 0.08 });
            break;
        case 'close':
            tone(t, 700, 0.14, { type: 'triangle', volume: 0.08, to: 440 });
            break;
        case 'pet':
            // A little chirp.
            tone(t, 900, 0.09, { type: 'square', volume: 0.035, to: 1300 });
            tone(t + 0.1, 1100, 0.12, { type: 'square', volume: 0.03, to: 1500 });
            break;
        case 'crystal':
            [1568, 2093, 2637, 3136].forEach((f, i) => tone(t + i * 0.06, f, 0.9, { volume: 0.05 }));
            break;
        case 'page':
            swish(t, 0.22, 1800, 0.25);
            break;
    }
}

// ---------- the tune ----------

// A slow loop in C: four chords, a picked arpeggio, a bass note per bar and now and then a melody note
// from the pentatonic scale, low and softly swelling in, so it never sticks out above the rest. At night
// it starts on A minor and plays softer and duller.
const DAY = [
    [48, 52, 55, 60],
    [45, 52, 57, 60],
    [41, 53, 57, 60],
    [43, 50, 55, 59],
];
const NIGHT = [
    [45, 52, 57, 60],
    [41, 53, 57, 60],
    [48, 52, 55, 60],
    [43, 50, 55, 59],
];
const PENTATONIC = [64, 67, 69, 72, 74, 76];
const PICK = [0, 1, 2, 3, 2, 1, 2, 3];
const STEP = 60 / 72 / 2; // eighth notes at 72 bpm

const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

let timer: ReturnType<typeof setInterval> | null = null;
let nextAt = 0;
let step = 0;
let filter: BiquadFilterNode | null = null;
let melody = 69;

// Space (ADR 0079) has a tune of its own: slow, wide synth chords that swell in and out, a deep drone, and
// now and then a high note that echoes away, like a signal from far off.
const SPACE = [
    [41, 57, 60, 64, 71],
    [38, 57, 60, 62, 65],
    [46, 57, 62, 65, 69],
    [43, 55, 59, 62, 67],
];
const SPACE_STEP = 60 / 54 / 2; // eighth notes at 54 bpm
let echo: DelayNode | null = null;
/** Where the high notes go in: heard straight away and again in the echo. */
let sparkle: GainNode | null = null;

/** A pad note: two detuned saws that swell in slowly, through the low filter. */
function pad(at: number, freq: number, length: number): void {
    for (const detune of [0.997, 1.003])
        tone(at, freq * detune, length, { type: 'sawtooth', volume: 0.022, out: filter ?? undefined, attack: length * 0.4 });
}

function scheduleSpace(c: Ctx, night: boolean): void {
    if (!filter || !musicBus) return;
    filter.frequency.value = night ? 500 : 800;
    echoFor(c, SPACE_STEP * 3);
    while (nextAt < c.currentTime + 0.3) {
        const chord = SPACE[Math.floor(step / 16) % 4] ?? SPACE[0]!;
        const inChord = step % 16;
        if (inChord === 0) {
            tone(nextAt, hz(chord[0]! - 12), SPACE_STEP * 16, { type: 'sine', volume: 0.45, out: filter, attack: 1.5 });
            for (const note of chord.slice(1)) pad(nextAt, hz(note), SPACE_STEP * 17);
        }
        if (inChord % 2 === 0 && Math.random() < 0.22) {
            const note = chord[1 + Math.floor(Math.random() * (chord.length - 1))]! + 24;
            tone(nextAt, hz(note), SPACE_STEP * 2, { type: 'sine', volume: 0.05, out: sparkle ?? undefined, attack: 0.01 });
        }
        nextAt += SPACE_STEP;
        step++;
    }
}

// Under the sea (ADR 0080): a slow, rippling tune that sways like a waltz. Soft notes that roll up and down a
// chord like waves, a low drone, little bubbles that pop up in pitch, and now and then the call of a whale far off.
const SEA = [
    [38, 62, 65, 69, 72],
    [41, 60, 65, 69, 72],
    [36, 60, 64, 67, 71],
    [43, 59, 62, 67, 71],
];
const SEA_STEP = 60 / 50 / 2; // eighth notes at 50 bpm
const WAVE = [1, 2, 3, 4, 3, 2, 1, 2];
let nextWhale = 0;

function echoFor(c: Ctx, delay: number): void {
    if (!musicBus) return;
    if (!echo) {
        echo = c.createDelay(2);
        const feedback = c.createGain();
        feedback.gain.value = 0.45;
        echo.connect(feedback).connect(echo);
        echo.connect(musicBus);
        sparkle = c.createGain();
        sparkle.connect(musicBus);
        sparkle.connect(echo);
    }
    echo.delayTime.value = delay;
}

function scheduleSea(c: Ctx, night: boolean): void {
    if (!filter || !musicBus) return;
    // The filter sways slowly, as if the sound comes through moving water.
    filter.frequency.value = (night ? 600 : 1000) + Math.sin(c.currentTime * 0.4) * 250;
    echoFor(c, SEA_STEP * 3);
    while (nextAt < c.currentTime + 0.3) {
        const chord = SEA[Math.floor(step / 16) % 4] ?? SEA[0]!;
        const inChord = step % 16;
        if (inChord === 0) tone(nextAt, hz(chord[0]!), SEA_STEP * 16, { type: 'sine', volume: 0.4, out: filter, attack: 1.2 });
        const note = chord[WAVE[step % 8]!]!;
        tone(nextAt, hz(note), SEA_STEP * 4, { type: 'sine', volume: 0.09, out: sparkle ?? undefined, attack: 0.08 });
        if (Math.random() < 0.08) {
            // A bubble: a short note that glides up.
            const f = 700 + Math.random() * 500;
            tone(nextAt + SEA_STEP / 2, f, 0.12, { type: 'sine', volume: 0.04, to: f * 2.2, out: musicBus, attack: 0.005 });
        }
        if (c.currentTime > nextWhale && inChord === 8) {
            // A whale far away: a long low note that bends up and down.
            tone(nextAt, 180, 3.2, { type: 'sine', volume: 0.05, to: 260, out: sparkle ?? undefined, attack: 0.8 });
            nextWhale = c.currentTime + 40 + Math.random() * 40;
        }
        nextAt += SEA_STEP;
        step++;
    }
}

// The Japanese village (ADR 0081): a koto plucked slowly in the old "in" scale with long pauses between the
// phrases, a low string now and then, a bamboo flute that breathes a long note and bends it, and now and then a
// wind chime. Softer and lower at night.
const KOTO = [50, 51, 55, 57, 58, 62, 63, 67, 69, 70, 74];
const JAPAN_STEP = 60 / 60 / 2; // eighth notes at 60 bpm
let koto = 5;
let phrase = 0;

/** A koto string: a bright pluck that dies away, with a little twang above it. */
function pluck(at: number, freq: number, volume: number): void {
    tone(at, freq, 1.8, { type: 'triangle', volume, out: filter ?? undefined, attack: 0.004 });
    tone(at, freq * 2, 0.5, { type: 'sine', volume: volume * 0.35, out: filter ?? undefined, attack: 0.004 });
}

function scheduleJapan(c: Ctx, night: boolean): void {
    if (!filter || !musicBus) return;
    filter.frequency.value = night ? 1100 : 2200;
    echoFor(c, JAPAN_STEP * 2);
    while (nextAt < c.currentTime + 0.3) {
        const inBar = step % 16;
        if (inBar === 0 && Math.floor(step / 16) % 2 === 0) pluck(nextAt, hz(38), night ? 0.12 : 0.16);
        // A phrase of a few notes, then a rest: the silence is part of it.
        if (phrase > 0) {
            if (Math.random() < 0.7) {
                const move = Math.random() < 0.75 ? (Math.random() < 0.55 ? -1 : 1) : Math.random() < 0.5 ? -2 : 2;
                koto = Math.max(0, Math.min(KOTO.length - 1, koto + move));
                pluck(nextAt, hz(KOTO[koto]!), night ? 0.06 : 0.09);
            }
            phrase--;
        } else if (inBar % 4 === 0 && Math.random() < 0.3) phrase = 3 + Math.floor(Math.random() * 4);
        if (step % 32 === 20 && Math.random() < 0.6) {
            // The flute: a long breath that swells in and bends at the end.
            const note = KOTO[5 + Math.floor(Math.random() * 5)]!;
            tone(nextAt, hz(note), JAPAN_STEP * 7, {
                type: 'sine',
                volume: 0.05,
                to: hz(note) * 0.97,
                out: sparkle ?? undefined,
                attack: 0.6,
            });
        }
        if (Math.random() < 0.025) {
            // A wind chime.
            const f = 2000 + Math.random() * 800;
            tone(nextAt, f, 1.2, { type: 'sine', volume: 0.02, out: sparkle ?? undefined, attack: 0.002 });
        }
        nextAt += JAPAN_STEP;
        step++;
    }
}

// The cybercity (ADR 0082): synthwave in the rain. A pulsing bass in eighths, an arpeggio that runs up and down
// the chord through an echo, a soft kick and a closed hi-hat, and a wide pad under it. Slower and darker at night.
const CYBER = [
    [45, 57, 60, 64, 69],
    [41, 57, 60, 65, 69],
    [43, 55, 59, 62, 67],
    [40, 55, 59, 64, 67],
];
const CYBER_STEP = 60 / 96 / 2; // eighth notes at 96 bpm
const ARP = [1, 2, 3, 4, 3, 2, 1, 2];

function scheduleCyber(c: Ctx, night: boolean): void {
    if (!filter || !musicBus) return;
    // The filter opens and closes slowly, the sweep of a synth.
    filter.frequency.value = (night ? 700 : 1300) + Math.sin(c.currentTime * 0.25) * 400;
    echoFor(c, CYBER_STEP * 3);
    while (nextAt < c.currentTime + 0.3) {
        const chord = CYBER[Math.floor(step / 16) % 4] ?? CYBER[0]!;
        const inChord = step % 16;
        if (inChord === 0) for (const note of chord.slice(1, 4)) pad(nextAt, hz(note - 12), CYBER_STEP * 16);
        tone(nextAt, hz(chord[0]! - 12), CYBER_STEP * 0.9, { type: 'sawtooth', volume: 0.05, out: filter, attack: 0.01 });
        if (step % 2 === 0 || !night) {
            const note = chord[ARP[step % 8]!]! + 12;
            tone(nextAt, hz(note), CYBER_STEP * 0.8, { type: 'square', volume: 0.018, out: sparkle ?? undefined, attack: 0.005 });
        }
        if (inChord % 4 === 0) tone(nextAt, 120, 0.18, { type: 'sine', volume: 0.3, to: 45, out: musicBus, attack: 0.002 });
        if (inChord % 2 === 1 && !night)
            tone(nextAt, 7000 + Math.random() * 2000, 0.03, { type: 'square', volume: 0.006, out: musicBus, attack: 0.001 });
        nextAt += CYBER_STEP;
        step++;
    }
}

// Sugar Town (ADR 0083): a music box waltz. A tinkling tune in a major key that turns round the chord, an
// oom-pah-pah of soft chords under it in three, and now and then a little run up the scale like a sprinkle of
// sugar. Slower and softer at night, like a box winding down.
const CANDY = [
    [48, 64, 67, 72],
    [45, 64, 69, 72],
    [41, 65, 69, 72],
    [43, 62, 67, 71],
];
const CANDY_STEP = 60 / 132 / 2; // eighth notes at 132 bpm, six to a bar of three
const TUNE = [3, 2, 1, 2, 3, 3, 2, 1, 0, 1, 2, 1];

/** A music box tine: a bright, short ping with a soft ring above it. */
function tine(at: number, freq: number, volume: number): void {
    tone(at, freq, 0.9, { type: 'sine', volume, out: sparkle ?? undefined, attack: 0.003 });
    tone(at, freq * 3, 0.25, { type: 'sine', volume: volume * 0.25, out: sparkle ?? undefined, attack: 0.003 });
}

function scheduleCandy(c: Ctx, night: boolean): void {
    if (!filter || !musicBus) return;
    filter.frequency.value = night ? 1400 : 2600;
    echoFor(c, CANDY_STEP * 2);
    const step6 = night ? CANDY_STEP * 1.25 : CANDY_STEP;
    while (nextAt < c.currentTime + 0.3) {
        const chord = CANDY[Math.floor(step / 12) % 4] ?? CANDY[0]!;
        const inBar = step % 6;
        if (inBar === 0) tone(nextAt, hz(chord[0]!), step6 * 5, { type: 'triangle', volume: 0.12, out: filter, attack: 0.01 });
        if (inBar === 2 || inBar === 4)
            for (const note of chord.slice(1))
                tone(nextAt, hz(note - 12), step6 * 1.5, { type: 'triangle', volume: 0.025, out: filter, attack: 0.01 });
        if (step % 2 === 0 || Math.random() < 0.25) {
            const note = chord[TUNE[step % 12]!]! + 12;
            tine(nextAt, hz(note), night ? 0.035 : 0.05);
        }
        if (step % 48 === 46 && Math.random() < 0.7)
            // A sprinkle: a quick run up the chord.
            chord.slice(1).forEach((note, i) => tine(nextAt + i * 0.06, hz(note + 24), 0.02));
        nextAt += step6;
        step++;
    }
}

// Elderglen (ADR 0084): a folk air in D dorian. A harp rolls up and down each chord in six-eight, a low drone hums
// under it like a hurdy-gurdy, and a wooden flute plays a slow tune that steps through the mode and rests between
// phrases. Now and then a bell rings from the far tower. Slower and softer at night, like a song by the fire.
const FANTASY = [
    [38, 50, 57, 62, 65],
    [36, 48, 55, 60, 64],
    [41, 53, 57, 60, 65],
    [43, 55, 59, 62, 67],
];
const FANTASY_STEP = 60 / 100 / 2; // eighth notes at 100 bpm, six to a bar
const HARP = [1, 2, 3, 4, 3, 2];
const DORIAN = [62, 64, 65, 67, 69, 71, 72, 74, 76];
let flute = 74;

function scheduleFantasy(c: Ctx, night: boolean): void {
    if (!filter || !musicBus) return;
    filter.frequency.value = night ? 1100 : 2000;
    echoFor(c, FANTASY_STEP * 3);
    const step6 = night ? FANTASY_STEP * 1.3 : FANTASY_STEP;
    while (nextAt < c.currentTime + 0.3) {
        const chord = FANTASY[Math.floor(step / 12) % 4] ?? FANTASY[0]!;
        const inBar = step % 6;
        if (step % 12 === 0) {
            // The drone: the root and its fifth, held for two bars.
            tone(nextAt, hz(chord[0]!), step6 * 12, { type: 'sawtooth', volume: 0.018, out: filter, attack: 0.4 });
            tone(nextAt, hz(chord[0]! + 7), step6 * 12, { type: 'triangle', volume: 0.03, out: filter, attack: 0.4 });
        }
        // The harp: a plucked roll through the chord.
        tone(nextAt, hz(chord[HARP[inBar]!]!), step6 * 2.5, { type: 'triangle', volume: night ? 0.05 : 0.07, out: filter, attack: 0.004 });
        if ((inBar === 0 || inBar === 3) && step % 24 < 18 && Math.random() < 0.8) {
            // The flute: on the downbeat it lands on a note of the chord, halfway the bar it may step through
            // the mode. Played dry, so no echo doubles it.
            if (inBar === 0) {
                const tones = chord.slice(1).map(n => n + 12);
                flute = tones.reduce((best, n) => (Math.abs(n - flute) < Math.abs(best - flute) ? n : best), tones[0]!);
            } else {
                const i = DORIAN.indexOf(flute - 12);
                const move = Math.random() < 0.5 ? -1 : 1;
                flute = i < 0 ? flute : DORIAN[Math.max(0, Math.min(DORIAN.length - 1, i + move))]! + 12;
            }
            tone(nextAt, hz(flute), step6 * 2.6, { type: 'sine', volume: night ? 0.035 : 0.05, out: filter, attack: 0.08 });
        }
        if (step % 96 === 90 && Math.random() < 0.6) {
            // A bell from the far tower.
            tone(nextAt, hz(chord[0]! + 36), 2.5, { type: 'sine', volume: 0.025, out: sparkle ?? undefined, attack: 0.002 });
            tone(nextAt, hz(chord[0]! + 36) * 2.76, 1.2, { type: 'sine', volume: 0.008, out: sparkle ?? undefined, attack: 0.002 });
        }
        nextAt += step6;
        step++;
    }
}

function scheduleMusic(): void {
    const c = ctx;
    if (!c || !musicBus || !filter) return;
    const h = new Date().getHours();
    const night = h < 8 || h >= 18;
    if (theme === 'space') return scheduleSpace(c, night);
    if (theme === 'sea') return scheduleSea(c, night);
    if (theme === 'japan') return scheduleJapan(c, night);
    if (theme === 'cyber') return scheduleCyber(c, night);
    if (theme === 'candy') return scheduleCandy(c, night);
    if (theme === 'fantasy') return scheduleFantasy(c, night);
    filter.frequency.value = night ? 900 : 1800;
    while (nextAt < c.currentTime + 0.3) {
        const chord = (night ? NIGHT : DAY)[Math.floor(step / 8) % 4] ?? DAY[0]!;
        const inBar = step % 8;
        if (inBar === 0) tone(nextAt, hz(chord[0]! - 12), STEP * 7, { type: 'sine', volume: 0.5, out: filter });
        tone(nextAt, hz(chord[PICK[inBar]!]!), STEP * 3, { type: 'triangle', volume: 0.12, out: filter, attack: 0.03 });
        if ((inBar === 0 || inBar === 3 || inBar === 6) && Math.random() < 0.45) {
            // A wandering melody: a step up or down the scale, rarely a leap.
            const i = PENTATONIC.indexOf(melody);
            const move = Math.random() < 0.8 ? (Math.random() < 0.5 ? -1 : 1) : Math.random() < 0.5 ? -2 : 2;
            melody = PENTATONIC[Math.max(0, Math.min(PENTATONIC.length - 1, i + move))] ?? 69;
            tone(nextAt, hz(melody), STEP * 5, { type: 'sine', volume: 0.07, out: filter, attack: 0.15 });
        }
        nextAt += STEP;
        step++;
    }
}

function startMusic(): void {
    const c = ctx;
    if (!c || !musicBus || !running() || timer) return;
    if (!filter) {
        filter = c.createBiquadFilter();
        filter.type = 'lowpass';
        filter.connect(musicBus);
    }
    musicBus.gain.cancelScheduledValues(c.currentTime);
    musicBus.gain.setValueAtTime(musicBus.gain.value, c.currentTime);
    musicBus.gain.linearRampToValueAtTime(0.22, c.currentTime + 2);
    nextAt = c.currentTime + 0.1;
    step = 0;
    timer = setInterval(scheduleMusic, 100);
    scheduleMusic();
}

function stopMusic(): void {
    const c = ctx;
    if (timer) clearInterval(timer);
    timer = null;
    if (c && musicBus) {
        musicBus.gain.cancelScheduledValues(c.currentTime);
        musicBus.gain.setValueAtTime(musicBus.gain.value, c.currentTime);
        musicBus.gain.linearRampToValueAtTime(0, c.currentTime + 0.6);
    }
}

// ---------- nature ----------
// Birds by day (few in winter), crickets in the evening and at night (none in winter), and an owl now and then
// at night while a helper is still at work (ADR 0043). Only while the tab is in view.

/** What the village looks like now, for the sounds that go with it. */
export interface NatureNow {
    /** 0 by day to 1 in the dead of night. */
    dark: number;
    season: 'spring' | 'summer' | 'autumn' | 'winter';
    /** A helper is at work. */
    owl: boolean;
}

let natureOn = false;
let natureBus: GainNode | null = null;
let natureTimer: ReturnType<typeof setInterval> | null = null;
let natureSource: (() => NatureNow) | null = null;
let nextOwl = 0;

function chirps(at: number): void {
    const base = 2600 + Math.random() * 1600;
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
        const f = base * (1 + Math.random() * 0.12);
        tone(at + i * (0.09 + Math.random() * 0.05), f, 0.07, { volume: 0.05, to: f * 1.4, out: natureBus ?? undefined, attack: 0.005 });
    }
}

function cricket(at: number): void {
    const f = 4300 + Math.random() * 400;
    for (let i = 0; i < 3; i++) tone(at + i * 0.045, f, 0.03, { volume: 0.018, out: natureBus ?? undefined, attack: 0.004 });
}

function hoot(at: number): void {
    // Hoo, hoo-hooo: soft and low, with a slow attack.
    const out = natureBus ?? undefined;
    tone(at, 400, 0.45, { volume: 0.08, to: 380, out, attack: 0.08 });
    tone(at + 0.75, 400, 0.25, { volume: 0.06, to: 390, out, attack: 0.05 });
    tone(at + 1.05, 395, 0.8, { volume: 0.08, to: 350, out, attack: 0.1 });
}

function natureTick(): void {
    const c = ctx;
    if (!c || !running() || !natureSource || document.hidden) return;
    const { dark, season, owl } = natureSource();
    const at = c.currentTime + 0.05 + Math.random() * 0.5;
    if (dark < 0.35) {
        if (Math.random() < (season === 'winter' ? 0.04 : 0.2)) chirps(at);
    } else if (dark > 0.5 && season !== 'winter') {
        if (Math.random() < 0.7) cricket(at);
        if (Math.random() < 0.4) cricket(at + 0.45);
    }
    if (dark > 0.6 && owl && c.currentTime > nextOwl) {
        hoot(at);
        nextOwl = c.currentTime + 25 + Math.random() * 35;
    }
}

function startNature(): void {
    const c = ctx;
    if (!c || natureTimer) return;
    if (!natureBus) {
        natureBus = c.createGain();
        natureBus.gain.value = 0.7;
        natureBus.connect(c.destination);
    }
    natureTimer = setInterval(natureTick, 1000);
}

function stopNature(): void {
    if (natureTimer) clearInterval(natureTimer);
    natureTimer = null;
}

// ---------- what the page uses ----------

export const sound = {
    /** Plays a sound when sounds are on. The bell and a waiting helper wait for your first click if they must. */
    cue(cue: Cue): void {
        if (!effectsOn) return;
        context();
        if (running()) play(cue);
        else if (cue === 'bell' || cue === 'waiting') pending = [...pending.filter(p => p !== cue), cue];
    },
    effects: (): boolean => effectsOn,
    setEffects(on: boolean): void {
        effectsOn = on;
        if (!on) pending = [];
    },
    music: (): boolean => musicOn,
    setMusic(on: boolean): void {
        musicOn = on;
        context();
        if (on) startMusic();
        else stopMusic();
    },
    nature: (): boolean => natureOn,
    /** Birds, crickets and the owl; they follow what `source` says about the village. */
    setNature(on: boolean, source?: () => NatureNow): void {
        natureOn = on;
        if (source) natureSource = source;
        context();
        if (on) startNature();
        else stopNature();
    },
    /** Whether the browser still waits for your first click before the page may make sound. */
    blocked: (): boolean => !running(),
    /** Calls back once the browser lets the page make sound. */
    onReady(listener: () => void): void {
        readyListeners.push(listener);
    },
};
