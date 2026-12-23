// The space station theme (ADR 0079): the same village drawn as a moon base. Every function here stands in for
// the one of the same name in sprites.ts and draws in the same box, so layout, clicks and behaviour stay the same.
// Light comes from the top left, as in the village.
import type { Building, IssueType, Stage } from '../contract/index.js';
import type { TreeLook } from './seasons.js';
import type { Crystal, DecorationLook } from './decorations.js';
import type { BoothLook, FlatLook } from './layout.js';
import {
    type AnimalOptions,
    crystal,
    FLAT_W,
    type FlatFloor,
    type GeneratorLook,
    type LampState,
    type Light,
    type PersonOptions,
    portrait,
    R,
    scientistHands,
    scientistHead,
    type Species,
    STAGE_COLOR,
} from './sprites.js';

type Ctx = CanvasRenderingContext2D;
type Lights = Light[] | null;

const HULL = '#e6e9ef';
const HULL_L = '#f7f9fc';
const HULL_S = '#b7bfcc';
const HULL_D = '#7d879a';
const LINE = '#2b3142';
const GLASS = '#3d6f99';
const LIT = '#ffe48a';
const TYPE_ACCENT: Record<IssueType, string> = { story: '#ff7a3a', bug: '#b05ae0', spike: '#2fc0a0' };
/** The dome glass of a module, by its type: teal for a story, violet for a bug, green for a spike. */
const TYPE_GLASS: Record<IssueType, string> = { story: '#2f9fc0', bug: '#8a4fd0', spike: '#2fae7a' };

// ---------- ground ----------

/** The tile kinds of the map, as map.ts names them. */
export type SpaceTile = 'g' | 'v' | 'm' | 'p' | 's' | 'w' | 'd' | 'i' | 'k';

/** Mixes two colours `#rrggbb` by f from 0 to 1. */
function mix(a: string, b: string, f: number): string {
    const p = (h: string, i: number): number => parseInt(h.slice(i, i + 2), 16);
    const ch = (i: number): string =>
        Math.round(p(a, i) + (p(b, i) - p(a, i)) * f)
            .toString(16)
            .padStart(2, '0');
    return `#${ch(1)}${ch(3)}${ch(5)}`;
}

/** A soft field from 0 to 1 over the map, for the nebula: it changes slowly from tile to tile. */
const field = (x: number, y: number, k: number): number =>
    (Math.sin(x / 70 + k) + Math.sin(y / 55 - k * 2) + Math.sin((x + y) / 120 + k * 3) + 3) / 6;

/**
 * One tile of the alien planet, 16 by 16: violet ground with dust and craters outside, a lighter floor inside the
 * bases, indigo corridors with lights for the roads, lavender deck plates on the square, a nebula for the sea and
 * glowing moss in the pens.
 */
export function spaceTile(
    c: Ctx,
    px: number,
    py: number,
    t: SpaceTile,
    same: (dx: number, dy: number) => boolean,
    rnd: () => number,
): void {
    const T = 16;
    if (t === 'p' || t === 'k') {
        // A corridor: indigo plating with a row of lights down the middle, cyan and pink in turn.
        R(c, px, py, T, T, '#2e2a4f');
        for (let k = 0; k < T; k += 4) R(c, px + k, py, 0.5, T, 'rgba(0,0,0,.22)');
        if (!same(0, -1)) R(c, px, py, T, 1.5, '#7a6fc0');
        if (!same(0, 1)) R(c, px, py + T - 1.5, T, 1.5, '#1a1733');
        if (!same(-1, 0)) R(c, px, py, 1.5, T, '#7a6fc0');
        if (!same(1, 0)) R(c, px + T - 1.5, py, 1.5, T, '#1a1733');
        // A light on every other tile, pink and cyan in turn.
        const n = (px + py) / T;
        if (n % 2 === 0) {
            const pink = n % 4 === 0;
            R(c, px + 6.5, py + 6.5, 3, 3, pink ? 'rgba(255,111,181,.25)' : 'rgba(79,227,224,.25)');
            R(c, px + 7.25, py + 7.25, 1.5, 1.5, pink ? '#ff6fb5' : '#4fe3e0');
        }
        return;
    }
    if (t === 'w') {
        // Space with a nebula: deep indigo that runs into magenta and teal clouds, and stars.
        const pinkCloud = field(px, py, 0.7),
            tealCloud = field(px + 400, py - 300, 2.1);
        let col = mix('#0c0b24', '#5a1f6e', Math.max(0, pinkCloud - 0.45) * 1.6);
        col = mix(col, '#1d5a6e', Math.max(0, tealCloud - 0.55) * 1.6);
        R(c, px, py, T, T, col);
        for (let k = 0; k < 3; k++) R(c, px + rnd() * 15.5, py + rnd() * 15.5, 0.5, 0.5, rnd() < 0.3 ? '#ffc0e8' : '#d8d6ff');
        return;
    }
    if (t === 's') {
        // Lavender deck plates with a seam and a glowing bolt in each corner.
        R(c, px, py, T, T, '#8a7fb8');
        R(c, px + 0.5, py + 0.5, 7, 7, '#988dc6');
        R(c, px + 8.5, py + 8.5, 7, 7, '#988dc6');
        R(c, px + 8, py, 0.5, T, '#6a5f98');
        R(c, px, py + 8, T, 0.5, '#6a5f98');
        for (const [bx, by] of [
            [1.5, 1.5],
            [13.5, 1.5],
            [1.5, 13.5],
            [13.5, 13.5],
        ] as const)
            R(c, px + bx, py + by, 1, 1, '#4fe3e0');
        return;
    }
    if (t === 'd') {
        // The island's rim: a hull of pale panels with a teal edge.
        R(c, px, py, T, T, '#cfc8e6');
        R(c, px, py, T, 0.5, '#efeaff');
        R(c, px + 8, py, 0.5, T, '#a59cc8');
        R(c, px, py + 8, T, 0.5, '#a59cc8');
        if (!same(0, -1)) R(c, px, py, T, 1, '#4fe3e0');
        return;
    }
    if (t === 'm' || t === 'i') {
        // Glowing moss in the pens: teal with spots of light, now and then a little pink sprout.
        R(c, px, py, T, T, '#1f5a5e');
        if (rnd() < 0.5) R(c, px + rnd() * 8, py + rnd() * 8, 8 + rnd() * 6, 6 + rnd() * 5, 'rgba(79,227,224,.12)');
        for (let k = 0; k < 6; k++) R(c, px + rnd() * 15.5, py + rnd() * 15.5, 0.5, 0.5, k % 2 ? '#7ff0d8' : '#2f8a86');
        if (rnd() < 0.3) {
            const sx = px + 2 + rnd() * 11,
                sy = py + 3 + rnd() * 10;
            R(c, sx, sy, 0.5, 2, '#2f8a86');
            R(c, sx - 0.5, sy - 1, 1.5, 1.5, '#ff8ad0');
        }
        return;
    }
    // Violet ground with pink and blue dust, and craters with a teal glow in them now and then. Inside the
    // bases it is a lighter, swept floor.
    const base = t === 'v' ? '#6b5a92' : '#4f3f78';
    R(c, px, py, T, T, base);
    if (rnd() < 0.5) R(c, px + rnd() * 8, py + rnd() * 8, 8 + rnd() * 6, 6 + rnd() * 5, 'rgba(255,140,210,.07)');
    const dust = ['#7a68aa', '#3f3266', '#9a7ac8'];
    for (let k = 0; k < 7; k++) R(c, px + rnd() * 15.5, py + rnd() * 15.5, 0.5, 0.5, dust[k % 3] ?? '#7a68aa');
    // Plants grow here and there in groups, now and then a bigger one, so empty ground is not bare; the
    // buildings cover the ones under them.
    const grow = rnd();
    if (t === 'g' && grow < 0.012) {
        tree(c, px, py);
        return;
    }
    if (grow < (t === 'v' ? 0.07 : 0.1)) {
        const n = 1 + Math.floor(rnd() * 2);
        const kind = Math.floor(rnd() * 4);
        const gx = px + 1 + rnd() * 6,
            gy = py + 2 + rnd() * 5;
        for (let k = 0; k < n; k++) sprout(c, gx + k * 4 + rnd() * 2, gy + (k % 2) * 3, rnd() < 0.7 ? kind : Math.floor(rnd() * 4));
        return;
    }
    const crater = rnd();
    if (crater < (t === 'v' ? 0.04 : 0.14)) {
        const r = 1.5 + rnd() * 2.5;
        const cx = px + 3 + rnd() * 9,
            cy = py + 3 + rnd() * 9;
        R(c, cx - r, cy - r * 0.6, r * 2, r * 1.2, 'rgba(20,10,40,.35)');
        if (rnd() < 0.4) R(c, cx - r * 0.5, cy - r * 0.2, r, r * 0.5, 'rgba(79,227,224,.55)');
        R(c, cx - r, cy - r * 0.6, r * 2, 0.5, 'rgba(255,255,255,.18)');
    } else if (crater < 0.3) {
        R(c, px + 2 + rnd() * 11, py + 2 + rnd() * 11, 1.5, 1, '#b39be0');
    }
}

/** A small alien plant, 6 by 7: a little mushroom, a crystal sprout, a glowing bulb or a tuft. */
function sprout(c: Ctx, x: number, y: number, kind: number): void {
    R(c, x, y + 6, 6, 1, 'rgba(10,0,30,.3)');
    if (kind === 0) {
        R(c, x + 2.5, y + 3, 1, 3.5, '#e8dcf5');
        R(c, x + 0.5, y + 1.5, 5, 2, '#ff6fb5');
        R(c, x + 1.5, y + 1, 3, 0.75, '#ff6fb5');
        R(c, x + 1.5, y + 2, 1, 0.5, '#fff0a8');
    } else if (kind === 1) {
        R(c, x + 1, y + 2, 1.5, 4.5, '#4fe3e0');
        R(c, x + 1, y + 2, 0.5, 4.5, '#c8fffa');
        R(c, x + 3, y + 3.5, 1.5, 3, '#2fb0c0');
    } else if (kind === 2) {
        R(c, x + 2.5, y + 2.5, 0.75, 4, '#2f8a6a');
        R(c, x + 2, y + 1, 2, 2, '#ffd25a');
        R(c, x + 1.5, y + 0.5, 3, 3, 'rgba(255,210,90,.25)');
    } else {
        R(c, x + 1, y + 3, 0.75, 3.5, '#7a5fd0');
        R(c, x + 2.5, y + 2, 0.75, 4.5, '#9a7ae8');
        R(c, x + 4, y + 3.5, 0.75, 3, '#7a5fd0');
        R(c, x + 2.5, y + 1.5, 0.75, 0.75, '#ff8ad0');
    }
}

/** A wall segment around your bases, where the village has its hedges: a low indigo barrier with a pink glowing seam. */
export function spaceWall(c: Ctx, x: number, y: number, w: number, h: number): void {
    R(c, x, y + h - 1, w, 1.5, 'rgba(0,0,0,.3)');
    R(c, x, y, w, h, '#3a3366');
    R(c, x, y, w, 1.5, '#7a6fc0');
    R(c, x + w - 1, y, 1, h, '#221d44');
    if (w > h) for (let k = 2; k < w - 2; k += 6) R(c, x + k, y + h / 2, 2, 0.75, '#ff6fb5');
    else for (let k = 2; k < h - 2; k += 6) R(c, x + w / 2 - 0.5, y + k, 0.75, 2, '#ff6fb5');
}

/** A post of the low fences around the pens and other bases: a beacon on a pole. */
export function spacePost(c: Ctx, px: number, py: number): void {
    R(c, px + 0.5, py + 1, 2, 9, '#3a3366');
    R(c, px + 0.5, py + 1, 0.75, 9, '#7a6fc0');
    R(c, px, py, 3, 1.5, '#4fe3e0');
}

// ---------- the base's own things ----------

/** Where the woods are in the village: alien plants. Glowing mushroom trees, crystal clusters, curling stalks and rocks. 16 by 16. */
export function tree(c: Ctx, x: number, y: number, _look?: TreeLook): void {
    const kind = Math.abs(Math.floor(x * 7 + y * 13)) % 6;
    R(c, x + 2, y + 13, 13, 2.5, 'rgba(10,0,30,.3)');
    if (kind === 0 || kind === 3) {
        // A mushroom tree: a pale stalk under a wide cap with glowing spots.
        const cap = kind === 0 ? '#ff6fb5' : '#b06fff';
        const dark = kind === 0 ? '#c2408a' : '#7a3fc8';
        R(c, x + 6.5, y + 6, 3, 9, '#e8dcf5');
        R(c, x + 6.5, y + 6, 1, 9, '#ffffff');
        R(c, x + 1, y + 3, 14, 4, cap);
        R(c, x + 3, y + 1, 10, 2, cap);
        R(c, x + 1, y + 6, 14, 1, dark);
        R(c, x + 4, y + 1.5, 4, 1, 'rgba(255,255,255,.45)');
        for (const [dx, dy] of [
            [3, 4],
            [8, 2.5],
            [11, 4.5],
        ] as const)
            R(c, x + dx, y + dy, 1.5, 1, '#fff0a8');
        return;
    }
    if (kind === 1) {
        // A cluster of teal crystals.
        R(c, x + 4, y + 11, 9, 3, '#3a2f60');
        R(c, x + 5, y + 3, 3, 9, '#4fe3e0');
        R(c, x + 5, y + 3, 1, 9, '#c8fffa');
        R(c, x + 8, y + 5, 3, 7, '#2fb0c0');
        R(c, x + 11, y + 8, 2, 4, '#4fe3e0');
        R(c, x + 6, y + 2, 1, 1, '#e8fffd');
        return;
    }
    if (kind === 2) {
        // Curling stalks with a glowing bulb at each tip.
        for (const [sx, h, col] of [
            [4, 9, '#ffd25a'],
            [8, 12, '#4fe3e0'],
            [12, 7, '#ff6fb5'],
        ] as const) {
            R(c, x + sx, y + 15 - h, 1, h, '#2f8a6a');
            R(c, x + sx + 1, y + 15 - h, 1, 1, '#2f8a6a');
            R(c, x + sx, y + 13 - h, 2, 2, col);
        }
        R(c, x + 3, y + 13, 11, 2, '#2f6a5a');
        return;
    }
    // A rock in violet and plum, with a crack that glows.
    const w = kind === 4 ? 12 : 10;
    R(c, x + 2, y + 6, w, 8, '#5a4a8a');
    R(c, x + 3, y + 4, w - 2, 3, '#6f5ca6');
    R(c, x + 3, y + 4, w - 4, 1.5, '#9a86d0');
    R(c, x + w - 1, y + 7, 1.5, 7, '#3a2f60');
    for (let k = 0; k < 4; k++) R(c, x + 5 + k, y + 7.5 + k * 1.2, 1, 0.75, '#4fe3e0');
}

/** A round window with a frame; it lights up at night like the village's windows. */
function porthole(c: Ctx, x: number, y: number, L: Lights): void {
    R(c, x - 0.5, y + 0.5, 6, 4, LINE);
    R(c, x + 0.5, y - 0.5, 4, 6, LINE);
    R(c, x, y + 1, 5, 3, GLASS);
    R(c, x + 1, y, 3, 5, GLASS);
    R(c, x + 1, y + 1, 1.5, 1, 'rgba(255,255,255,.45)');
    if (L) L.push([x, y, 5, 5, LIT]);
}

/** The landing pad of an issue not started yet: a ring with marks and a beacon in its type's colour. */
function pad(c: Ctx, x: number, y: number, type: IssueType): void {
    const accent = TYPE_ACCENT[type];
    R(c, x + 6, y + 32, 36, 14, '#5d6678');
    R(c, x + 4, y + 34, 40, 10, '#5d6678');
    R(c, x + 7, y + 33, 34, 12, '#7d879a');
    R(c, x + 5, y + 35, 38, 8, '#7d879a');
    R(c, x + 7, y + 33, 34, 1, '#9aa3b4');
    // An H in the middle and stripes around.
    R(c, x + 19, y + 35, 1.5, 8, '#e6e9ef');
    R(c, x + 27.5, y + 35, 1.5, 8, '#e6e9ef');
    R(c, x + 19, y + 38.5, 10, 1.5, '#e6e9ef');
    for (let k = 0; k < 4; k++) R(c, x + 9 + k * 9, y + 44.5, 4, 1, accent);
    R(c, x + 39, y + 29, 1, 5, '#b7bfcc');
    R(c, x + 38, y + 27, 3, 2, accent);
}

/** A building in progress: a frame of struts on the pad, a crane arm and sparks from a welder. */
function frame(c: Ctx, x: number, y: number, type: IssueType, t: number): void {
    pad(c, x, y, type);
    const strut = '#c9ced8';
    R(c, x + 8, y + 18, 2, 26, strut);
    R(c, x + 38, y + 18, 2, 26, strut);
    R(c, x + 8, y + 18, 32, 2, strut);
    R(c, x + 8, y + 30, 32, 1.5, strut);
    for (let i = 0; i < 12; i++) {
        R(c, x + 10 + i * 2.3, y + 20 + i, 1, 1, '#9aa3b4');
        R(c, x + 37 - i * 2.3, y + 20 + i, 1, 1, '#9aa3b4');
    }
    // Half the hull is on: the lower left panels.
    R(c, x + 10, y + 31.5, 14, 12.5, HULL);
    R(c, x + 10, y + 31.5, 14, 1, HULL_L);
    R(c, x + 17, y + 31.5, 0.5, 12.5, HULL_S);
    // A crane arm from the top with a panel hanging on it.
    R(c, x + 23, y + 6, 2, 12, '#e0b13a');
    R(c, x + 23, y + 6, 18, 2, '#e0b13a');
    R(c, x + 37, y + 8, 0.5, 8, '#3a3346');
    R(c, x + 33, y + 16, 9, 5, HULL);
    if (Math.sin(t * 6) > 0.2) {
        R(c, x + 25, y + 34, 1, 1, '#ffffff');
        R(c, x + 26, y + 33, 1, 1, '#ffd77a');
        R(c, x + 24, y + 35, 1, 1, '#9ad7ff');
    }
}

/** A finished module: a hull on legs with a dome, portholes, an airlock and a solar panel, 48 by 48. */
function module(c: Ctx, x: number, y: number, type: IssueType, broken: boolean, t: number, L: Lights): void {
    const accent = TYPE_ACCENT[type];
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.25)');
    // Legs on feet.
    R(c, x + 8, y + 40, 2, 6, HULL_D);
    R(c, x + 38, y + 40, 2, 6, HULL_D);
    R(c, x + 6, y + 45, 6, 1.5, LINE);
    R(c, x + 36, y + 45, 6, 1.5, LINE);
    // The hull: a long cylinder seen from the side, light on top, shade below.
    R(c, x + 5, y + 24, 38, 18, HULL);
    R(c, x + 3, y + 26, 42, 14, HULL);
    R(c, x + 5, y + 24, 38, 2, HULL_L);
    R(c, x + 3, y + 37, 42, 3, HULL_S);
    R(c, x + 5, y + 40, 38, 2, HULL_D);
    R(c, x + 3, y + 26, 1, 11, HULL_L);
    R(c, x + 44, y + 26, 1, 14, HULL_D);
    R(c, x + 3, y + 31, 42, 2, accent);
    // The dome on top, glass with a shine.
    R(c, x + 14, y + 14, 20, 10, LINE);
    R(c, x + 16, y + 12, 16, 2, LINE);
    R(c, x + 15, y + 15, 18, 9, TYPE_GLASS[type]);
    R(c, x + 17, y + 13, 14, 2, TYPE_GLASS[type]);
    R(c, x + 17, y + 14, 5, 2, 'rgba(255,255,255,.45)');
    R(c, x + 16, y + 17, 2, 3, 'rgba(255,255,255,.25)');
    if (L) L.push([x + 15, y + 15, 18, 9, '#bfe8ff']);
    // A mast with a blinking light.
    R(c, x + 37, y + 12, 1, 12, HULL_D);
    if (Math.sin(t * 3) > 0) R(c, x + 36, y + 10, 3, 2, accent);
    else R(c, x + 36, y + 10, 3, 2, '#6c768a');
    // Portholes and the airlock door.
    porthole(c, x + 8, y + 26, L);
    porthole(c, x + 34, y + 26, L);
    R(c, x + 20, y + 33, 9, 9, LINE);
    R(c, x + 21, y + 34, 7, 8, '#9aa3b4');
    R(c, x + 24.25, y + 34, 0.5, 8, LINE);
    R(c, x + 22, y + 36, 1, 1, '#7fd6ff');
    // A solar panel on the left side.
    R(c, x - 2, y + 18, 1, 10, HULL_D);
    R(c, x - 6, y + 13, 9, 6, '#2c4f8f');
    R(c, x - 6, y + 13, 9, 0.5, '#5d86c9');
    R(c, x - 3, y + 13, 0.5, 6, '#5d86c9');
    R(c, x, y + 13, 0.5, 6, '#5d86c9');
    if (broken) {
        // A bug: a panel hangs loose and sparks, the stripe flickers.
        R(c, x + 30, y + 34, 8, 5, HULL_S);
        R(c, x + 31, y + 38, 7, 2, LINE);
        if (Math.sin(t * 9) > 0.3) {
            R(c, x + 32, y + 40, 1, 1, '#ffffff');
            R(c, x + 34, y + 41, 1, 1, '#ffd77a');
            R(c, x + 36, y + 40, 1, 1, '#9ad7ff');
        }
    }
}

/** A spike: a survey lander on three legs with a dish that turns. */
function lander(c: Ctx, x: number, y: number, stage: Stage, t: number, L: Lights): void {
    const accent = TYPE_ACCENT.spike;
    R(c, x + 8, y + 45, 32, 3, 'rgba(0,0,0,.25)');
    if (stage === 'progress') {
        pad(c, x, y, 'spike');
        R(c, x + 16, y + 30, 16, 8, HULL);
        R(c, x + 16, y + 30, 16, 1, HULL_L);
        R(c, x + 18, y + 38, 1.5, 6, HULL_D);
        R(c, x + 29, y + 38, 1.5, 6, HULL_D);
        return;
    }
    // Legs, a body and a dish.
    R(c, x + 10, y + 34, 2, 12, HULL_D);
    R(c, x + 36, y + 34, 2, 12, HULL_D);
    R(c, x + 23, y + 36, 2, 10, HULL_D);
    R(c, x + 8, y + 45, 6, 1.5, LINE);
    R(c, x + 34, y + 45, 6, 1.5, LINE);
    R(c, x + 12, y + 26, 24, 10, HULL);
    R(c, x + 14, y + 23, 20, 3, HULL);
    R(c, x + 12, y + 26, 24, 1.5, HULL_L);
    R(c, x + 12, y + 33, 24, 3, HULL_S);
    R(c, x + 12, y + 30, 24, 1.5, accent);
    porthole(c, x + 21, y + 26, L);
    const turn = Math.sin(t * 0.8);
    R(c, x + 23.5, y + 14, 1, 9, HULL_D);
    R(c, x + 18 + turn * 2, y + 10, 12 - Math.abs(turn) * 3, 3, '#d9dee7');
    R(c, x + 19 + turn * 2, y + 13, 10 - Math.abs(turn) * 3, 1, HULL_S);
    R(c, x + 23.5, y + 8, 1, 2, accent);
}

/** A small glitch bug on a broken module: a round critter with antennae, crawling along the hull. */
function glitch(c: Ctx, x: number, y: number, t: number): void {
    const bx = x + 10 + Math.round((Math.sin(t * 0.9) + 1) * 8);
    R(c, bx, y + 22, 4, 3, '#8a6fc0');
    R(c, bx + 1, y + 21, 2, 1, '#b39be0');
    R(c, bx, y + 20, 0.5, 1.5, '#3a3346');
    R(c, bx + 3.5, y + 20, 0.5, 1.5, '#3a3346');
    R(c, bx + 1, y + 23, 0.75, 0.75, '#ffffff');
}

export function drawBuilding(c: Ctx, x: number, y: number, type: IssueType, stage: Stage, t: number, L: Lights, tester = true): void {
    if (stage === 'todo') {
        pad(c, x, y, type);
        return;
    }
    if (type === 'spike') lander(c, x, y, stage, t, L);
    else if (stage === 'progress') frame(c, x, y, type, t);
    else module(c, x, y, type, type === 'bug' && stage !== 'done', t, L);
    if (type === 'bug' && stage !== 'done') glitch(c, x, y, t);
    if (stage === 'review') {
        // A scanner sweeps the module: a light line goes over it.
        const sweep = ((t * 0.6) % 1) * 36;
        R(c, x + 6 + sweep, y + 14, 1, 30, 'rgba(127,214,255,.6)');
        R(c, x + 40, y + 40, 6, 6, '#9aa3b4');
        R(c, x + 41, y + 41, 4, 2, '#7fd6ff');
    } else if (stage === 'acc' && tester) {
        person(c, x + 24 + Math.sin(t * 0.8) * 15, y + 36, '#3c5fa8', '#2a3550', { clip: true, step: Math.floor(t * 4) % 2 });
    } else if (stage === 'staging') {
        // Wrapped for launch: a ribbon round the hull, like a present.
        const ribbon = '#d23b2b',
            shade = '#a82a20';
        R(c, x + 3, y + 35, 42, 3, ribbon);
        R(c, x + 3, y + 37, 42, 1, shade);
        R(c, x + 13, y + 22, 3, 24, ribbon);
        R(c, x + 15, y + 22, 1, 24, shade);
        R(c, x + 9, y + 31, 4, 3, ribbon);
        R(c, x + 16, y + 31, 4, 3, ribbon);
    } else if (stage === 'done') {
        // A greenhouse box with glowing plants in front.
        R(c, x + 6, y + 44, 36, 3, '#5d6678');
        for (let i = 0; i < 6; i++) {
            R(c, x + 8 + i * 6, y + 42, 1, 2, '#3e7a37');
            R(c, x + 7 + i * 6, y + 41, 3, 1.5, i % 2 ? '#8fd47a' : '#7fd6ff');
        }
    }
}

// ---------- people and animals ----------

/** A helper or a colleague as an astronaut: a white suit, a helmet with a visor, their colour on the chest. */
export function person(c: Ctx, x: number, y: number, body: string, hat: string, opt: PersonOptions = {}): void {
    x = Math.round(x) - 3;
    y = Math.round(y);
    R(c, x, y + 11, 7, 1, 'rgba(0,0,0,.25)');
    if (opt.pack) {
        const pack = { light: '#4f8fd0', heavy: '#f0c040', full: '#d23b2b' }[opt.pack];
        R(c, x - 1.5, y + 3.5, 10, 6, LINE);
        R(c, x - 1, y + 4, 9, 5, pack);
    }
    // The helmet: round, white, with a tinted visor and a stripe in the hat colour.
    R(c, x + 0.5, y, 6, 5, HULL);
    R(c, x, y + 1, 7, 3, HULL);
    R(c, x + 1, y, 5, 0.75, hat);
    R(c, x + 1.5, y + 1.5, 4, 2.5, '#2f4a6b');
    R(c, x + 2, y + 1.75, 1.5, 0.75, 'rgba(255,255,255,.55)');
    // The suit, with the body colour on the chest and darker on the right.
    R(c, x, y + 5, 7, 4, HULL);
    R(c, x + 2, y + 5.5, 3, 2, body);
    R(c, x + 5.5, y + 5, 1.5, 4, 'rgba(0,0,0,.15)');
    R(c, x - 0.5, y + 5.5, 1, 3.5, HULL_S);
    if (opt.wave === undefined) R(c, x + 6.5, y + 5.5, 1, 3.5, HULL_S);
    else if (opt.wave) {
        R(c, x + 7, y + 4, 1, 2.5, HULL_S);
        R(c, x + 7.5, y + 1.5, 1.5, 2.5, HULL_S);
    } else R(c, x + 6.5, y + 1.5, 1, 5, HULL_S);
    if (opt.sweat !== undefined) {
        // Its oxygen runs low: a warning light blinks on the helmet.
        if (Math.floor(opt.sweat * 3) % 2 === 0) R(c, x + 6, y - 0.5, 1.5, 1.5, '#d23b2b');
    }
    const step = opt.step ? 1 : 0;
    R(c, x + 1, y + 9, 2, 2 - step, HULL_S);
    R(c, x + 4, y + 9, 2, 1 + step, HULL_S);
    R(c, x + 1, y + 10.5 - step, 2, 0.5, LINE);
    R(c, x + 4, y + 9.5 + step, 2, 0.5, LINE);
    if (opt.clip) {
        R(c, x + 6, y + 5, 3, 4, '#2b3142');
        R(c, x + 6.5, y + 5.5, 2, 2, '#7fd6ff');
    }
    if (opt.hammer !== undefined) {
        const up = opt.hammer;
        R(c, x + 7, y + (up ? 1 : 5), 1, 4, HULL_D);
        R(c, x + 6, y + (up ? 0 : 4), 3, 2, '#e0b13a');
    }
    if (opt.brush !== undefined) {
        // A cleaning wand over the robot's back.
        const bx = x + 8 + Math.round(opt.brush * 7);
        R(c, x + 6.5, y + 3, bx - x - 6, 1, HULL_S);
        R(c, bx + 1, y + 2, 4, 1.5, '#7fd6ff');
    }
}

/** Each kind of pet as a robot: its colours, and what it has on top. */
const ROBOT: Record<Species, { body: string; dark: string; top: 'ears' | 'antenna' | 'long' | 'crest' | 'dome' | 'horns' | 'fluff' }> = {
    dog: { body: '#d8894a', dark: '#9a5a2c', top: 'ears' },
    cat: { body: '#9aa3b4', dark: '#5d6678', top: 'ears' },
    rabbit: { body: '#eef0f4', dark: '#b7bfcc', top: 'long' },
    chicken: { body: '#f0c040', dark: '#b88a1c', top: 'crest' },
    parrot: { body: '#4fae5a', dark: '#2f7a3a', top: 'crest' },
    turtle: { body: '#5f9a6a', dark: '#3d6a46', top: 'dome' },
    guineaPig: { body: '#c09060', dark: '#8a6038', top: 'antenna' },
    sheep: { body: '#f4f5f8', dark: '#c4c9d3', top: 'fluff' },
    cow: { body: '#eef0f4', dark: '#3a3346', top: 'horns' },
    pig: { body: '#f2a8b8', dark: '#c47a8a', top: 'ears' },
    goat: { body: '#d8d2c4', dark: '#9a907c', top: 'horns' },
    alpaca: { body: '#e8d6b8', dark: '#b39e7c', top: 'long' },
    horse: { body: '#a8683a', dark: '#6e4224', top: 'antenna' },
};

/**
 * A pull request as a little robot, 14 by 10 like the village's animals: a body on wheels, a head with a
 * screen face. Lying down is powered off; grazing is scanning the ground; sick is sparking.
 */
export function animal(c: Ctx, sp: Species, x: number, y: number, o: AnimalOptions = {}): void {
    x = Math.round(x);
    y = Math.round(y);
    const look = ROBOT[sp] ?? ROBOT.dog;
    c.save();
    if (o.flip) {
        c.translate(x * 2 + 14, 0);
        c.scale(-1, 1);
    }
    const b = o.lie ? 2 : 0,
        g = o.graze ? 2 : 0,
        st = o.step ? 1 : 0;
    R(c, x, y + 10, 14, 1, 'rgba(0,0,0,.25)');
    // Wheels, turning when it moves.
    if (!o.lie) {
        for (const wx of [2, 8]) {
            R(c, x + wx, y + 8, 3, 2, LINE);
            R(c, x + wx + (st ? 1.5 : 0.5), y + 8.5, 1, 1, '#9aa3b4');
        }
    }
    // The body: a rounded box with a panel line and a light.
    R(c, x + 1, y + 4 + b, 10, 4, look.body);
    R(c, x + 1, y + 4 + b, 10, 1, 'rgba(255,255,255,.35)');
    R(c, x + 1, y + 7 + b, 10, 1, look.dark);
    R(c, x + 4, y + 5 + b, 3, 1.5, LINE);
    R(c, x + 4.5, y + 5.5 + b, 1, 0.5, o.lie ? '#5d6678' : '#7fd6ff');
    // A tail antenna that wags.
    const wag = o.lie ? 0 : o.wag ? 1 : 0;
    R(c, x, y + 2 + b + wag, 1, 3, look.dark);
    // The head: a screen with eyes, dark when it is off.
    const hy = y + 1 + b + g;
    R(c, x + 9, hy, 5, 4, look.body);
    R(c, x + 10, hy + 1, 4, 2.5, LINE);
    if (!o.lie) {
        R(c, x + 11, hy + 1.5, 1, 1, '#7fd6ff');
        R(c, x + 13, hy + 1.5, 1, 1, '#7fd6ff');
    } else R(c, x + 11, hy + 2, 3, 0.5, '#5d6678');
    if (look.top === 'ears') {
        R(c, x + 9, hy - 1, 1.5, 1.5, look.dark);
        R(c, x + 12.5, hy - 1, 1.5, 1.5, look.dark);
    } else if (look.top === 'long') {
        R(c, x + 10, hy - 4, 1, 4, look.dark);
        R(c, x + 12, hy - 4, 1, 4, look.dark);
    } else if (look.top === 'crest') {
        R(c, x + 10, hy - 2, 3, 2, '#d23b2b');
    } else if (look.top === 'dome') {
        R(c, x + 2, y + 2 + b, 8, 2, look.dark);
        R(c, x + 3, y + 1 + b, 6, 1, look.dark);
    } else if (look.top === 'horns') {
        R(c, x + 9, hy - 2, 1, 2, '#e6e9ef');
        R(c, x + 13, hy - 2, 1, 2, '#e6e9ef');
    } else if (look.top === 'fluff') {
        R(c, x + 1, y + 2 + b, 10, 2, '#ffffff');
        R(c, x + 2, y + 1 + b, 3, 1, '#ffffff');
        R(c, x + 6, y + 1 + b, 3, 1, '#ffffff');
    } else {
        R(c, x + 11.5, hy - 3, 0.5, 3, HULL_D);
        R(c, x + 11, hy - 4, 1.5, 1.5, '#e0783a');
    }
    if (o.sick && Math.floor(Date.now() / 150) % 2 === 0) {
        R(c, x + 6, y + 2 + b, 1, 1, '#ffd77a');
        R(c, x + 8, y + 1 + b, 1, 1, '#ffffff');
    }
    c.restore();
}

/** A pet's kennel as a charging pod, 14 by 12: a capsule with a light on top and a doorway. */
export function kennel(c: Ctx, x: number, y: number, roof = '#e0783a', occupant?: (c: Ctx) => void): void {
    R(c, x + 1, y + 12, 13, 1.5, 'rgba(0,0,0,.25)');
    R(c, x + 1, y + 3, 12, 9, HULL);
    R(c, x + 2, y + 2, 10, 1, HULL);
    R(c, x + 1, y + 3, 12, 1, HULL_L);
    R(c, x + 12, y + 3, 1, 9, HULL_D);
    R(c, x + 1, y + 11, 12, 1, HULL_S);
    R(c, x + 5, y, 4, 2, roof);
    R(c, x + 4, y + 5, 6, 7, LINE);
    R(c, x + 5, y + 4, 4, 1, LINE);
    if (occupant) {
        c.save();
        c.beginPath();
        c.rect(x + 4, y + 5, 6, 7);
        c.clip();
        occupant(c);
        c.restore();
    }
}

/** A pack's big kennel as a charging rack of two storeys, 14 by 24 (ADR 0078). */
export function bigKennel(
    c: Ctx,
    x: number,
    y: number,
    roof: string,
    occupants: ((c: Ctx, dx: number, dy: number) => void)[],
    more = false,
): void {
    R(c, x + 1, y + 24, 13, 1.5, 'rgba(0,0,0,.25)');
    R(c, x + 1, y + 3, 12, 21, HULL);
    R(c, x + 1, y + 3, 12, 1, HULL_L);
    R(c, x + 12, y + 3, 1, 21, HULL_D);
    R(c, x, y + 13, 14, 1.5, HULL_S);
    R(c, x + 5, y, 4, 2, roof === '#b24e37' ? '#e0783a' : roof);
    const doors: [number, number, number][] = [
        [x + 4, y + 6, 6],
        [x + 4, y + 17, 7],
    ];
    doors.forEach(([dx, dy, h], i) => {
        R(c, dx, dy, 6, h, LINE);
        const occupant = occupants[i];
        if (!occupant) return;
        c.save();
        c.beginPath();
        c.rect(dx, dy, 6, h);
        c.clip();
        occupant(c, dx - 7, dy - 3);
        c.restore();
    });
    if (more) {
        R(c, x + 10, y - 3, 5, 4, '#2b3142');
        R(c, x + 11, y - 2, 3, 0.75, '#7fd6ff');
        R(c, x + 12, y - 3, 0.75, 3, '#7fd6ff');
    }
}

/** The lamp post beside a building as a light mast: a pole with a lamp in the resident's colour. */
export function lamp(c: Ctx, lx: number, ly: number, col: string, state: LampState, t: number, L: Lights): void {
    const waiting = state === 'waiting';
    const on = state === 'working' || (waiting && Math.floor(t * 2) % 2 === 0);
    const glass = on ? (waiting ? '#ff9a6a' : '#9ad7ff') : '#4a5263';
    if (on) {
        R(c, lx - 4, ly - 2, 16, 13, 'rgba(154,215,255,.2)');
        R(c, lx - 2, ly, 12, 9, 'rgba(154,215,255,.28)');
    }
    R(c, lx + 3, ly + 8, 2, 28, '#5d6678');
    R(c, lx + 3, ly + 8, 0.5, 27, '#9aa3b4');
    R(c, lx + 1, ly + 35, 6, 2, '#3d4454');
    R(c, lx, ly, 8, 2, col);
    R(c, lx, ly + 2, 8, 6, LINE);
    R(c, lx + 1, ly + 3, 6, 4, glass);
    R(c, lx + 1.5, ly + 3.5, 1.5, 0.5, 'rgba(255,255,255,.5)');
    if (on && L) L.push([lx + 1, ly + 3, 6, 4, glass]);
}

// ---------- the square and the places around it ----------

/** A long hull with light on top and shade below, the base of most station buildings. */
function hull(c: Ctx, x: number, y: number, w: number, h: number, accent?: string): void {
    R(c, x, y, w, h, HULL);
    R(c, x, y, w, 1.5, HULL_L);
    R(c, x, y, 1, h, HULL_L);
    R(c, x + w - 1.5, y, 1.5, h, HULL_D);
    R(c, x, y + h - 2, w, 2, HULL_S);
    if (accent) R(c, x, y + Math.round(h / 2), w, 1.5, accent);
}

/** A sliding airlock door, w wide and h high, with a light. */
function door(c: Ctx, x: number, y: number, w: number, h: number, light = '#7fd6ff'): void {
    R(c, x - 1, y - 1, w + 2, h + 1, LINE);
    R(c, x, y, w, h, '#9aa3b4');
    R(c, x + w / 2 - 0.25, y, 0.5, h, LINE);
    R(c, x + 1, y + 2, 1, 1, light);
}

/** The library as the data archive: a hull with racks of glowing drives behind glass, 48 by 48. */
export function library(c: Ctx, x: number, y: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(0,0,0,.25)');
    hull(c, x + 3, y + 16, 42, 30);
    // A ribbed roof with a dish.
    R(c, x + 1, y + 13, 46, 4, HULL_S);
    R(c, x + 1, y + 13, 46, 1, HULL_L);
    R(c, x + 34, y + 4, 10, 3, '#d9dee7');
    R(c, x + 35, y + 7, 8, 1, HULL_S);
    R(c, x + 38.5, y + 8, 1, 5, HULL_D);
    // Two windows full of drive racks, their lights in many colours.
    for (const wx of [6, 30]) {
        R(c, x + wx - 1, y + 20, 14, 16, LINE);
        R(c, x + wx, y + 21, 12, 14, '#1c2333');
        for (let row = 0; row < 4; row++)
            for (let k = 0; k < 4; k++) {
                const col = ['#7fd6ff', '#8fd47a', '#ffd77a', '#e0783a'][(row + k + wx) % 4] ?? '#7fd6ff';
                R(c, x + wx + 1 + k * 2.8, y + 22 + row * 3.3, 2, 2.3, '#3a4458');
                R(c, x + wx + 1.5 + k * 2.8, y + 22.5 + row * 3.3, 0.75, 0.75, col);
            }
        if (L) L.push([x + wx, y + 21, 12, 14, '#bfe8ff']);
    }
    door(c, x + 20, y + 32, 8, 13);
    // A sign: a book as a hologram above the door.
    R(c, x + 20, y + 25, 8, 5, 'rgba(127,214,255,.35)');
    R(c, x + 21, y + 26, 2.5, 3, '#bfe8ff');
    R(c, x + 24.5, y + 26, 2.5, 3, '#bfe8ff');
}

/** The generator as the reactor: a round core that glows while docker runs, and a lamp per environment. 40 by 34. */
export function generator(c: Ctx, x: number, y: number, look: GeneratorLook, t: number, L: Lights): void {
    R(c, x + 1, y + 32, 38, 2, 'rgba(0,0,0,.25)');
    hull(c, x + 2, y + 12, 36, 21);
    // The core: a ring with a glowing middle that pulses while it runs.
    const glow = look.running ? 0.55 + Math.sin(t * 3) * 0.25 : 0;
    R(c, x + 4, y + 2, 16, 16, LINE);
    R(c, x + 6, y, 12, 20, LINE);
    R(c, x + 6, y + 3, 12, 14, '#3a4458');
    R(c, x + 8, y + 5, 8, 10, look.running ? `rgba(127,214,255,${glow.toFixed(2)})` : '#2b3142');
    R(c, x + 10, y + 7, 4, 6, look.running ? '#e8f8ff' : '#3a4458');
    if (look.running && L) L.push([x + 8, y + 5, 8, 10, '#7fd6ff']);
    // Cooling fins on the right.
    for (let k = 0; k < 4; k++) R(c, x + 24 + k * 3.5, y + 6, 2, 7, k % 2 ? HULL_S : HULL);
    door(c, x + 6, y + 22, 7, 10);
    // The panel with one lamp per environment.
    R(c, x + 17, y + 20, 19, 9, LINE);
    look.lamps.slice(0, 8).forEach((col, i) => {
        const off = look.busy && Math.floor(t * 4 + i) % 2 === 0;
        R(c, x + 18.5 + (i % 4) * 4.5, y + 21.5 + Math.floor(i / 4) * 4, 2.5, 2.5, off ? '#3a4458' : col);
    });
    if (look.busy && Math.sin(t * 9) > 0.2) {
        R(c, x + 20, y + 1, 1, 1, '#ffffff');
        R(c, x + 3, y + 4, 1, 1, '#9ad7ff');
    }
}

/** The clock tower as the control tower: a mast with a lit cabin, a clock face at the real time and a siren. 32 by 66. */
export function clockTower(c: Ctx, x: number, y: number, now: Date, ringing: boolean, t: number, L: Lights): void {
    R(c, x + 2, y + 63, 30, 3, 'rgba(0,0,0,.25)');
    // The shaft, wider at the foot.
    R(c, x + 9, y + 26, 14, 38, HULL);
    R(c, x + 9, y + 26, 2, 38, HULL_L);
    R(c, x + 20, y + 26, 3, 38, HULL_D);
    for (let row = 30; row < 60; row += 7) R(c, x + 9, y + row, 14, 0.5, HULL_S);
    R(c, x + 4, y + 58, 24, 6, HULL_S);
    R(c, x + 4, y + 58, 24, 1, HULL_L);
    door(c, x + 13, y + 52, 6, 11);
    // The clock face on the shaft, a screen with hands at the real time.
    R(c, x + 8, y + 33, 16, 16, LINE);
    R(c, x + 9, y + 34, 14, 14, '#1c2333');
    const cx = x + 15.5,
        cy = y + 40.5;
    for (const [dx, dy] of [
        [0, -6],
        [6, 0],
        [0, 6],
        [-6, 0],
    ] as const)
        R(c, cx + dx, cy + dy, 1, 1, '#7fd6ff');
    const hand = (turns: number, len: number, col: string): void => {
        const a = turns * Math.PI * 2 - Math.PI / 2;
        for (let r = 0; r <= len; r += 0.5) R(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1, 1, col);
    };
    const minutes = now.getMinutes() + now.getSeconds() / 60;
    hand(((now.getHours() % 12) + minutes / 60) / 12, 3.5, '#bfe8ff');
    hand(minutes / 60, 5, '#7fd6ff');
    // The cabin with its windows all round, lit.
    R(c, x + 2, y + 14, 28, 12, LINE);
    R(c, x + 3, y + 15, 26, 9, HULL);
    R(c, x + 4, y + 16, 24, 5, '#3d6f99');
    for (let k = 0; k < 4; k++) R(c, x + 4 + k * 6.5, y + 16, 0.75, 5, LINE);
    R(c, x + 5, y + 16.5, 3, 1, 'rgba(255,255,255,.45)');
    if (L) L.push([x + 4, y + 16, 24, 5, '#bfe8ff']);
    R(c, x + 1, y + 24, 30, 2, HULL_S);
    // The roof with a mast and a siren that flashes when the stand-up is near.
    R(c, x + 5, y + 11, 22, 3, HULL_S);
    R(c, x + 15, y + 2, 2, 9, HULL_D);
    const flash = ringing && Math.floor(t * 6) % 2 === 0;
    R(c, x + 13, y, 6, 3, flash ? '#ff5a4a' : '#8a3a33');
    if (flash) {
        R(c, x + 8, y - 1, 16, 5, 'rgba(255,90,74,.25)');
        if (L) L.push([x + 13, y, 6, 3, '#ff5a4a']);
    }
}

/** The mayor's house as the commander's quarters: a module with a flag, and a screen with a note per thing for you. 44 by 46. */
export function mayorHouse(c: Ctx, x: number, y: number, notes: number, L: Lights): void {
    R(c, x + 2, y + 43, 42, 3, 'rgba(0,0,0,.25)');
    hull(c, x + 2, y + 18, 40, 26, '#3d86c6');
    // A low dome on top and a flag on a mast.
    R(c, x + 10, y + 12, 24, 6, LINE);
    R(c, x + 11, y + 13, 22, 5, GLASS);
    R(c, x + 12, y + 13.5, 6, 1.5, 'rgba(255,255,255,.45)');
    R(c, x + 36, y + 2, 1, 16, HULL_D);
    R(c, x + 37, y + 2, 7, 5, '#3d86c6');
    R(c, x + 38, y + 3, 2, 2, '#ffffff');
    porthole(c, x + 6, y + 22, L);
    porthole(c, x + 33, y + 22, L);
    door(c, x + 18, y + 31, 8, 13);
    // The notice screen on the wall: a line of light per note, at most six.
    R(c, x + 4, y + 30, 11, 11, LINE);
    R(c, x + 5, y + 31, 9, 9, '#1c2333');
    for (let i = 0; i < Math.min(notes, 6); i++) R(c, x + 6 + (i % 2) * 4, y + 32 + Math.floor(i / 2) * 2.7, 3, 1.5, '#ffd77a');
    if (notes > 0 && L) L.push([x + 5, y + 31, 9, 9, '#ffd77a']);
}

/** The crystal museum as a vault: a hull with three lit display tubes for the newest crystals. 48 by 48. */
export function museum(c: Ctx, x: number, y: number, crystals: Crystal[], t: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(0,0,0,.25)');
    hull(c, x + 3, y + 16, 42, 30);
    R(c, x + 1, y + 13, 46, 4, '#8a6fc0');
    R(c, x + 1, y + 13, 46, 1, '#b39be0');
    R(c, x + 20, y + 5, 8, 8, '#8a6fc0');
    R(c, x + 21, y + 6, 3, 6, '#c8b0ec');
    for (let i = 0; i < 3; i++) {
        const bx = x + 7 + i * 12.5;
        R(c, bx - 1, y + 19, 10, 22, LINE);
        R(c, bx, y + 20, 8, 17, '#1c2333');
        R(c, bx, y + 37, 8, 3, HULL_S);
        const gem = crystals[i];
        if (gem) {
            R(c, bx, y + 20, 8, 17, 'rgba(127,214,255,.15)');
            c.save();
            c.beginPath();
            c.rect(bx, y + 20, 8, 17);
            c.clip();
            crystal(c, bx + 4, y + 37, gem, t);
            c.restore();
            if (L) L.push([bx + 1, y + 22, 6, 13]);
        }
        R(c, bx + 0.5, y + 20.5, 0.5, 10, 'rgba(255,255,255,.3)');
    }
}

/** The laboratory as the science module: a dome with a scanner arm, and a tank that bubbles while a helper tests. 40 by 36. */
export function laboratory(c: Ctx, x: number, y: number, t: number, L: Lights, busy = false): void {
    R(c, x + 1, y + 34, 38, 2, 'rgba(0,0,0,.25)');
    hull(c, x + 2, y + 16, 30, 19, '#2f9a8c');
    R(c, x + 6, y + 6, 22, 10, LINE);
    R(c, x + 9, y + 3, 16, 3, LINE);
    R(c, x + 7, y + 7, 20, 9, GLASS);
    R(c, x + 10, y + 4, 14, 3, GLASS);
    R(c, x + 9, y + 5, 4, 2, 'rgba(255,255,255,.45)');
    if (L) L.push([x + 7, y + 7, 20, 9, '#bfe8ff']);
    door(c, x + 13, y + 24, 7, 10);
    porthole(c, x + 4, y + 20, L);
    porthole(c, x + 24, y + 20, L);
    // The tank beside the module, green, with bubbles going up while a helper tests.
    R(c, x + 32, y + 16, 8, 19, LINE);
    R(c, x + 33, y + 18, 6, 16, '#1c2333');
    R(c, x + 33, y + 22, 6, 12, busy ? '#5fd49a' : '#3d7a5c');
    if (busy) {
        const k = (t * 1.5) % 1;
        R(c, x + 34.5, y + 32 - k * 9, 1, 1, '#e8fff2');
        R(c, x + 36.5, y + 30 - ((k + 0.5) % 1) * 7, 1, 1, '#e8fff2');
        if (L) L.push([x + 33, y + 22, 6, 12, '#5fd49a']);
    }
}

/** The barn as the hangar on the farm: a wide arched hall with a big door and a beacon. 52 by 44 (drawn twice as big). */
export function barn(c: Ctx, x: number, y: number): void {
    R(c, x + 1, y + 42, 50, 2, 'rgba(0,0,0,.25)');
    R(c, x + 2, y + 14, 48, 29, HULL);
    R(c, x + 6, y + 9, 40, 5, HULL);
    R(c, x + 12, y + 6, 28, 3, HULL);
    R(c, x + 12, y + 6, 28, 1, HULL_L);
    R(c, x + 6, y + 9, 6, 1, HULL_L);
    R(c, x + 2, y + 14, 4, 1, HULL_L);
    R(c, x + 46, y + 14, 4, 29, HULL_D);
    R(c, x + 2, y + 40, 48, 3, HULL_S);
    for (let k = 10; k < 44; k += 8) R(c, x + k, y + 8, 0.5, 33, HULL_S);
    // The hangar door with yellow and black stripes over it.
    R(c, x + 12, y + 20, 28, 22, LINE);
    R(c, x + 13, y + 21, 26, 21, '#7d879a');
    for (let k = 0; k < 6; k++) R(c, x + 13, y + 24 + k * 3, 26, 0.5, '#5d6678');
    for (let k = 0; k < 26; k += 4) {
        R(c, x + 13 + k, y + 17, 2, 2, '#e0b13a');
        R(c, x + 15 + k, y + 17, 2, 2, '#2b3142');
    }
    R(c, x + 25, y + 1, 2, 5, HULL_D);
    R(c, x + 24, y, 4, 1.5, '#e0783a');
}

/** The boat as a shuttle between the base and the island: a small craft hovering with a flame below. */
export function boat(c: Ctx, x: number, y: number, t: number): void {
    const bob = Math.round(Math.sin(t * 2));
    y += bob;
    R(c, x + 6, y + 15 - bob, 18, 1.5, 'rgba(0,0,0,.3)');
    // The flame flickers.
    const f = Math.floor(t * 10) % 2;
    R(c, x + 3 - f, y + 7, 3 + f, 3, '#ffb84a');
    R(c, x + 1 - f, y + 8, 2, 1, '#ff7a3a');
    // The body: a wedge with a cockpit.
    R(c, x + 6, y + 5, 18, 7, HULL);
    R(c, x + 24, y + 7, 4, 4, HULL);
    R(c, x + 28, y + 8, 2, 2, HULL);
    R(c, x + 6, y + 5, 18, 1, HULL_L);
    R(c, x + 6, y + 10, 22, 2, HULL_S);
    R(c, x + 6, y + 8, 22, 1, '#e0783a');
    R(c, x + 18, y + 4, 7, 4, LINE);
    R(c, x + 19, y + 5, 5, 3, GLASS);
    R(c, x + 19.5, y + 5.5, 2, 1, 'rgba(255,255,255,.5)');
    // A fin on top.
    R(c, x + 8, y, 2, 5, HULL_S);
    R(c, x + 10, y + 2, 3, 3, HULL_S);
}

/** The lighthouse as a beacon on a round asteroid: a mast with a lit ring that sweeps a wide beam while the VPN is on. */
export function lighthouse(c: Ctx, x: number, y: number, t: number, L: Lights, lit = true): void {
    // The asteroid: a lumpy round rock lit from the top left, with craters.
    const rows: [number, number][] = [
        [30, 12],
        [31, 16],
        [32, 19],
        [33, 21],
        [34, 22],
        [35, 23],
        [36, 23],
        [37, 23],
        [38, 23],
        [39, 22],
        [40, 22],
        [41, 21],
        [42, 20],
        [43, 18],
        [44, 15],
        [45, 11],
        [46, 6],
    ];
    for (const [ry, half] of rows) {
        const dy = ry - 30;
        R(c, x + 24 - half, y + ry, half * 2, 1, '#6e717c');
        R(c, x + 24 - half, y + ry, Math.max(2, half * 0.7 - dy * 0.3), 1, '#878a95');
        R(c, x + 24 + half - Math.max(2, dy * 0.6), y + ry, Math.max(2, dy * 0.6), 1, '#50535d');
    }
    R(c, x + 16, y + 29.5, 16, 1, '#a3a6b0');
    for (const [cx, cy, r] of [
        [12, 37, 3],
        [30, 40, 2.5],
        [20, 43, 2],
        [36, 34, 1.5],
    ] as const) {
        R(c, x + cx - r, y + cy - r * 0.5, r * 2, r, 'rgba(0,0,0,.3)');
        R(c, x + cx - r, y + cy + r * 0.5 - 0.5, r * 2, 0.5, 'rgba(255,255,255,.18)');
    }
    // The mast: white with orange bands, on a foot plate.
    R(c, x + 17, y + 29, 14, 3, HULL_S);
    R(c, x + 17, y + 29, 14, 1, HULL_L);
    for (let row = 0; row < 22; row++) {
        const half = 3 + Math.floor(row / 8);
        const band = Math.floor(row / 5) % 2 === 1;
        R(c, x + 24 - half, y + 8 + row, half, 1, band ? '#e0783a' : HULL);
        R(c, x + 24, y + 8 + row, half, 1, band ? '#b85e2a' : HULL_S);
    }
    door(c, x + 22, y + 23, 4, 6);
    // The beacon ring and its cap.
    R(c, x + 16, y + 6, 16, 2.5, LINE);
    R(c, x + 18, y - 1, 12, 7, LINE);
    R(c, x + 19, y, 10, 5, lit ? '#bfe8ff' : '#3a4458');
    R(c, x + 21, y - 4, 6, 3, HULL_S);
    R(c, x + 23.5, y - 7, 1, 3, HULL_D);
    R(c, x + 23, y - 8, 2, 1.5, lit ? '#ff7a5a' : '#8a3a33');
    if (!lit) return;
    if (L) L.push([x + 19, y, 10, 5, '#bfe8ff']);
    // The beam: a widening cone that sweeps to and fro, brightest near the lamp.
    const a = Math.sin(t * 0.9) * 0.9;
    const dir = Math.sign(a) || 1;
    const len = 46 * Math.abs(Math.cos(a * 0.6));
    for (let k = 2; k < len; k += 1.5) {
        const f = k / len;
        const h = 2 + f * 9;
        R(
            c,
            x + 24 + dir * (4 + k * Math.abs(a) + k * 0.4),
            y + 2.5 - h / 2 + k * a * 0.1,
            1.5,
            h,
            `rgba(191,232,255,${(0.42 * (1 - f)).toFixed(2)})`,
        );
    }
    R(c, x + 16, y - 3, 16, 11, 'rgba(191,232,255,.18)');
}

/** A market booth on the island as a supply crate stand: a canopy panel, crates, and a pennant per app. 32 by 30. */
export function booth(c: Ctx, x: number, y: number, pennants: string[], t: number, broken = false, look: BoothLook = 'fruit'): void {
    const accent = ['#e0783a', '#3d86c6', '#2f9a8c', '#8a6fc0', '#e0b13a'][Math.abs(look.length * 7 + look.charCodeAt(0)) % 5] ?? '#e0783a';
    R(c, x + 1, y + 28, 30, 2, 'rgba(0,0,0,.25)');
    R(c, x + 2, y + 8, 2, 20, HULL_D);
    R(c, x + 28, y + 8, 2, 20, HULL_D);
    // The counter, with crates on it.
    R(c, x + 1, y + 18, 30, 10, HULL);
    R(c, x + 1, y + 18, 30, 1.5, HULL_L);
    R(c, x + 1, y + 26, 30, 2, HULL_S);
    R(c, x + 1, y + 22, 30, 1, accent);
    for (const [bx, w] of [
        [5, 7],
        [13, 6],
        [21, 7],
    ] as const) {
        R(c, x + bx, y + 13, w, 5, '#5d6678');
        R(c, x + bx, y + 13, w, 1, '#9aa3b4');
        R(c, x + bx + 1, y + 15, w - 2, 0.75, accent);
    }
    // The canopy: a solar panel roof.
    R(c, x, y + 3, 32, 6, LINE);
    R(c, x + 1, y + 4, 30, 4, '#2c4f8f');
    for (let k = 1; k < 30; k += 5) R(c, x + k, y + 4, 0.5, 4, '#5d86c9');
    R(c, x + 1, y + 4, 30, 0.5, '#5d86c9');
    pennants.forEach((color, i) => {
        const px = x + 4 + i * 8,
            wave = Math.round(Math.sin(t * 4 + i));
        R(c, px, y - 4, 1, 7, HULL_D);
        R(c, px + 1, y - 4 + wave, 4, 2, color);
        R(c, px + 1, y - 2 + wave, 2, 1, color);
    });
    if (broken) {
        // An environment answers with a server error: sparks and a red warning light.
        if (Math.floor(t * 4) % 2 === 0) R(c, x + 14, y - 1, 4, 3, '#d23b2b');
        if (Math.sin(t * 9) > 0.2) {
            R(c, x + 9, y + 12, 1, 1, '#ffffff');
            R(c, x + 24, y + 11, 1, 1, '#ffd77a');
        }
    }
}

const LOBBY = 14;
const FLOOR = 9;

/**
 * An epic as a tower of modules (ADR 0032), standing on (x, ground) with the same floors as the village's flat:
 * a dock at the bottom, a ring per story, struts for a floor still to do, a crane while floors are open.
 */
export function flat(c: Ctx, x: number, ground: number, floors: FlatFloor[], look: FlatLook, t: number, L: Lights): void {
    const w = FLAT_W;
    R(c, x - 2, ground - 1, w + 4, 3, 'rgba(0,0,0,.25)');
    // The dock: a wide hull with a door.
    hull(c, x, ground - LOBBY, w, LOBBY);
    door(c, x + w / 2 - 4, ground - 11, 8, 11);
    R(c, x + 4, ground - 9, 12, 5, LINE);
    R(c, x + w - 16, ground - 9, 12, 5, LINE);
    R(c, x + 5, ground - 8, 10, 3, GLASS);
    R(c, x + w - 15, ground - 8, 10, 3, GLASS);
    const spots = look.windows === 3 ? [6, 21, 36] : [9, 33];
    floors.forEach((floor, i) => {
        const y = ground - LOBBY - (i + 1) * FLOOR;
        if (floor.stage === 'todo') {
            // Struts only: two uprights and a cross.
            R(c, x + 3, y, 1.5, FLOOR, HULL_S);
            R(c, x + w - 4.5, y, 1.5, FLOOR, HULL_S);
            for (let k = 0; k < w - 8; k += 2) R(c, x + 4 + k, y + (k / (w - 8)) * FLOOR, 1, 1, HULL_D);
            R(c, x + 3, y + FLOOR - 1, w - 6, 1, HULL_S);
            return;
        }
        R(c, x + 1, y, w - 2, FLOOR, i % 2 ? HULL : '#eef1f6');
        R(c, x + 1, y, w - 2, 0.5, HULL_L);
        R(c, x + w - 3, y, 2, FLOOR, HULL_D);
        R(c, x + 1, y + FLOOR - 1, w - 2, 1, STAGE_COLOR[floor.stage]);
        for (const sx of spots) {
            R(c, x + sx - 0.5, y + 1.5, 7, 5, LINE);
            R(c, x + sx, y + 2, 6, 4, floor.color ?? GLASS);
            R(c, x + sx + 1, y + 2.5, 4, 3, GLASS);
            R(c, x + sx + 1, y + 2.5, 1.5, 0.75, 'rgba(255,255,255,.45)');
            if (L) L.push([x + sx + 1, y + 2.5, 4, 3]);
        }
        if (floor.blocked) {
            const bx = x + w - 20,
                by = y + FLOOR - 5;
            for (let k = 0; k < 18; k += 2) R(c, bx + k, by, 2, 1.5, k % 4 ? '#2b3142' : '#e0b13a');
        }
    });
    const open = floors.some(f => f.stage !== 'done');
    const roofY = ground - LOBBY - floors.length * FLOOR;
    if (open) {
        // A crane arm on top while stories are open.
        R(c, x + 8, roofY - 13, 2, 13, '#e0b13a');
        R(c, x + 8, roofY - 13, 30, 2, '#e0b13a');
        R(c, x + 34, roofY - 11, 0.5, 6, LINE);
        R(c, x + 32, roofY - 5, 5, 3, HULL_S);
    } else {
        // Done: a dome and an antenna on the roof.
        R(c, x + 12, roofY - 6, 24, 6, LINE);
        R(c, x + 13, roofY - 5, 22, 5, GLASS);
        R(c, x + 14, roofY - 4.5, 5, 1.5, 'rgba(255,255,255,.45)');
        R(c, x + 40, roofY - 12, 1, 12, HULL_D);
        if (Math.sin(t * 3) > 0) R(c, x + 39, roofY - 14, 3, 2, look.trim);
    }
}

// ---------- your private projects ----------

/** A windmill as a solar tower: a mast with panels that turn round it. */
function solarTower(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 8, y + 45, 34, 3, 'rgba(0,0,0,.25)');
    hull(c, x + 14, y + 30, 20, 16, '#e0b13a');
    door(c, x + 21, y + 36, 6, 9);
    R(c, x + 23, y + 8, 2, 22, HULL_D);
    R(c, x + 23, y + 8, 0.5, 22, HULL_L);
    const a = t * 1.2;
    for (let k = 0; k < 4; k++) {
        const ang = a + (k * Math.PI) / 2;
        const px = x + 24 + Math.cos(ang) * 11,
            py = y + 12 + Math.sin(ang) * 7;
        R(c, px - 5, py - 2, 10, 4, '#2c4f8f');
        R(c, px - 5, py - 2, 10, 0.75, '#5d86c9');
        R(c, px - 0.25, py - 2, 0.5, 4, '#5d86c9');
    }
    R(c, x + 22, y + 10, 4, 4, '#e0b13a');
    if (L) L.push([x + 22, y + 10, 4, 4, '#ffd77a']);
}

/** A workshop as a fabrication bay: an open hangar with a robot arm that welds. */
function fabBay(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.25)');
    hull(c, x + 4, y + 18, 40, 28);
    R(c, x + 2, y + 15, 44, 4, HULL_S);
    R(c, x + 10, y + 24, 28, 22, LINE);
    R(c, x + 11, y + 25, 26, 21, '#3a4458');
    for (let k = 0; k < 26; k += 4) {
        R(c, x + 11 + k, y + 21, 2, 2, '#e0b13a');
        R(c, x + 13 + k, y + 21, 2, 2, '#2b3142');
    }
    // The arm inside, its tip going up and down, sparks at the tip.
    const up = Math.sin(t * 2) * 2;
    R(c, x + 14, y + 40, 6, 6, '#e0783a');
    R(c, x + 16, y + 32, 2, 8, '#e0783a');
    R(c, x + 18, y + 31 + up, 10, 2, '#e0783a');
    R(c, x + 28, y + 31 + up, 2, 4, HULL_D);
    R(c, x + 24, y + 42, 10, 4, HULL_S);
    if (Math.sin(t * 9) > 0) {
        R(c, x + 29, y + 36 + up, 1, 1, '#ffffff');
        R(c, x + 31, y + 35 + up, 1, 1, '#ffd77a');
        R(c, x + 27, y + 37 + up, 1, 1, '#9ad7ff');
        if (L) L.push([x + 27, y + 35 + up, 5, 3, '#ffd77a']);
    }
    R(c, x + 36, y + 6, 4, 9, HULL_D);
    R(c, x + 35, y + 4, 6, 2, '#e0783a');
}

/** A treehouse as a biodome: a glass dome on a ring with a tree growing inside. */
function biodome(c: Ctx, x: number, y: number, _t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.25)');
    hull(c, x + 3, y + 38, 42, 8, '#4b9a46');
    // The dome: rows of glass, narrower towards the top.
    for (let row = 0; row < 26; row++) {
        const half = Math.round(Math.sqrt(1 - ((25 - row) / 26) ** 2) * 20);
        R(c, x + 24 - half, y + 12 + row, half * 2, 1, row % 6 === 0 ? '#5d86a8' : '#7fb8d8');
    }
    // The tree inside.
    R(c, x + 22, y + 28, 4, 10, '#6b4a2f');
    R(c, x + 14, y + 18, 20, 11, '#3e7a37');
    R(c, x + 17, y + 15, 14, 4, '#3e7a37');
    R(c, x + 16, y + 18, 8, 4, '#5fae4f');
    R(c, x + 20, y + 16, 3, 2, '#8fd47a');
    for (let k = -18; k <= 18; k += 9) R(c, x + 24 + k, y + 14 + Math.abs(k) * 0.6, 0.5, 24 - Math.abs(k) * 0.6, 'rgba(255,255,255,.3)');
    R(c, x + 12, y + 16, 4, 2, 'rgba(255,255,255,.5)');
    if (L) L.push([x + 16, y + 30, 16, 6, '#d6ffd0']);
    door(c, x + 21, y + 39, 6, 7);
}

/** A Victorian house as an observatory: a round hall with a slit dome and a telescope looking out. */
function observatory(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.25)');
    hull(c, x + 6, y + 26, 36, 20, '#8a6fc0');
    porthole(c, x + 10, y + 30, L);
    porthole(c, x + 33, y + 30, L);
    door(c, x + 20, y + 35, 8, 10);
    // The dome with a slit, and the telescope turning slowly.
    for (let row = 0; row < 14; row++) {
        const half = Math.round(Math.sqrt(1 - ((13 - row) / 14) ** 2) * 16);
        R(c, x + 24 - half, y + 12 + row, half * 2, 1, row < 2 ? HULL_L : row > 10 ? HULL_S : HULL);
    }
    R(c, x + 22, y + 12, 4, 14, LINE);
    const tilt = Math.round(Math.sin(t * 0.3) * 2);
    R(c, x + 23 + tilt, y + 4, 2, 10, '#5d6678');
    R(c, x + 22.5 + tilt * 1.5, y + 2, 3, 3, '#3d4454');
    R(c, x + 23 + tilt * 1.5, y + 2.5, 1, 1, '#9ad7ff');
}

/** A gothic chapel as a radio telescope: a big dish on a stand, pointing at the sky, with a blinking feed. */
function radioDish(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 6, y + 45, 38, 3, 'rgba(0,0,0,.25)');
    hull(c, x + 12, y + 36, 24, 10);
    door(c, x + 21, y + 38, 6, 8);
    R(c, x + 18, y + 26, 3, 10, HULL_D);
    R(c, x + 27, y + 26, 3, 10, HULL_D);
    // The dish, a wide bowl tipped up and to the left.
    for (let row = 0; row < 14; row++) {
        const w = 40 - Math.abs(row - 7) * 4;
        R(c, x + 24 - w / 2 - (13 - row) * 0.4, y + 8 + row, w, 1, row < 7 ? '#eef1f6' : '#c9ced8');
    }
    R(c, x + 6, y + 14, 36, 1, HULL_S);
    R(c, x + 23, y + 2, 1, 12, HULL_D);
    R(c, x + 17, y + 8, 6, 0.5, HULL_D);
    R(c, x + 25, y + 8, 6, 0.5, HULL_D);
    const on = Math.floor(t * 2) % 2 === 0;
    R(c, x + 22, y, 3, 3, on ? '#e0783a' : '#8a4a2a');
    if (on && L) L.push([x + 22, y, 3, 3, '#ffb070']);
}

export function drawProjectBuilding(c: Ctx, x: number, y: number, building: Building, t: number, L: Lights): void {
    if (building === 'workshop') fabBay(c, x, y, t, L);
    else if (building === 'treehouse') biodome(c, x, y, t, L);
    else if (building === 'victorian') observatory(c, x, y, t, L);
    else if (building === 'chapel') radioDish(c, x, y, t, L);
    else solarTower(c, x, y, t, L);
}

// ---------- the crew ----------

/** The mayor as the commander: a suit with a blue stripe, a gold star and a cap with a peak. */
export function mayor(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#3d86c6', '#d4a92a');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px + 2.5, py + 6, 2, 2, '#f0c040');
    R(c, px + 3, py + 5.5, 1, 3, '#f0c040');
    if (Math.sin(t * 0.7) > 0.9) R(c, px + 7, py + 3, 1.5, 1.5, '#d4a92a');
}

/** The postman as the courier: a suit with a red stripe, a pouch on the hip and a data card while there is mail. */
export function postman(c: Ctx, x: number, y: number, step: number, carrying: boolean): void {
    person(c, x, y, '#d23b2b', '#d23b2b', { step });
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px - 2, py + 7.5, 3.5, 3, '#5d6678');
    R(c, px - 1.5, py + 8, 1, 0.5, '#7fd6ff');
    if (carrying) {
        R(c, px + 6.5, py + 7, 3, 2, '#2b3142');
        R(c, px + 7, py + 7.5, 2, 1, '#7fd6ff');
    }
}

/** The foreman of a tower: an astronaut in orange with a yellow stripe and a tablet of plans. */
export function foreman(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#e8742a', '#f2c230');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px + 1, py + 7.5, 5, 0.5, '#f2c230');
    const tap = Math.sin(t * 1.5) > 0.7 ? -0.5 : 0;
    R(c, px + 6, py + 5.5 + tap, 3, 3, LINE);
    R(c, px + 6.5, py + 6 + tap, 2, 2, '#7fd6ff');
}

/** A bundle's site manager: an astronaut in blue with a white stripe, ticking a tablet. */
export function siteManager(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#2f5d9e', '#f4f4f0');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px + 5.5, py + 5, 3, 4, LINE);
    R(c, px + 6, py + 5.5, 2, 3, '#bfe8ff');
    if (Math.sin(t * 1.3) > 0.6) R(c, px + 6.5, py + 6.5, 1, 0.5, '#2f5d9e');
}

/** The tester you asked, asleep at the door: its helmet light off, z's floating up. */
export function dozingTester(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#3c5fa8', '#2a3550');
    R(c, x - 3, y + 9, 3, 2, LINE);
    const k = (t * 0.5) % 1;
    R(c, x + 4 + k * 3, y - 2 - k * 5, 2, 0.5, `rgba(191,232,255,${(1 - k).toFixed(2)})`);
    R(c, x + 5 + k * 3, y - 1.5 - k * 5, 0.5, 1, `rgba(191,232,255,${(1 - k).toFixed(2)})`);
    R(c, x + 4 + k * 3, y - 1 - k * 5, 2, 0.5, `rgba(191,232,255,${(1 - k).toFixed(2)})`);
}

// ---------- bundles ----------

/** A bundle's site hut as a site container: a ribbed metal box on struts with an orange stripe. */
export function siteHut(c: Ctx, x: number, y: number): void {
    const W = 40,
        H = 24,
        top = y - H;
    R(c, x + 1, y - 1, W - 2, 1, 'rgba(0,0,0,.25)');
    R(c, x + 3, y - 4, 3, 4, HULL_D);
    R(c, x + W - 6, y - 4, 3, 4, HULL_D);
    R(c, x, top + 2, W, H - 6, HULL);
    for (let i = 4; i < W; i += 5) R(c, x + i, top + 2, 0.5, H - 6, HULL_S);
    R(c, x - 1, top, W + 2, 2, HULL_S);
    R(c, x, y - 7, W, 1.5, '#e0783a');
    for (const wx of [x + 4, x + 15]) {
        R(c, wx, top + 6, 8, 5, LINE);
        R(c, wx + 1, top + 7, 6, 3, GLASS);
    }
    door(c, x + 28, top + 6, 7, 12);
    R(c, x + 34, top - 4, 1, 4, HULL_D);
    R(c, x + 33.5, top - 5, 2, 1.5, '#e0783a');
}

/** A finished bundle's memorial as a monolith: a dark slab on a plinth, a lit plaque and a helmet on top. */
export function memorial(c: Ctx, x: number, y: number): void {
    const W = 16;
    R(c, x + 1, y - 1, W - 2, 1, 'rgba(0,0,0,.25)');
    R(c, x, y - 4, W, 3, HULL_S);
    R(c, x, y - 4, W, 1, HULL_L);
    R(c, x + 3, y - 15, W - 6, 11, '#2b3142');
    R(c, x + 3, y - 15, 1, 11, '#4a5263');
    R(c, x + 5, y - 11, W - 10, 3, '#7fd6ff');
    R(c, x + 5, y - 10, W - 10, 0.5, '#e8f8ff');
    R(c, x + 5, y - 18, 6, 3, HULL);
    R(c, x + 6, y - 17, 4, 1.5, '#2f4a6b');
}

// ---------- small things ----------

/** A moving van as a cargo rover: a box on six wheels with a cab and a light. 34 by 20. */
export function movingVan(c: Ctx, x: number, y: number, t: number, L: Lights, driving = false): void {
    R(c, x + 1, y + 18, 33, 2, 'rgba(0,0,0,.25)');
    R(c, x, y + 2, 22, 13, HULL);
    R(c, x, y + 2, 22, 1, HULL_L);
    R(c, x, y + 12, 22, 3, HULL_S);
    R(c, x, y + 8, 22, 1.5, '#4b9a46');
    if (!driving) {
        R(c, x + 1, y + 4, 8, 7, LINE);
        R(c, x + 2, y + 7, 3, 4, HULL_D);
        R(c, x + 5, y + 8, 3, 3, '#e0b13a');
    }
    R(c, x + 22, y + 5, 11, 10, HULL);
    R(c, x + 24, y + 6, 7, 4, LINE);
    R(c, x + 25, y + 6.5, 5, 3, GLASS);
    R(c, x + 32, y + 11, 2, 2, '#ffd77a');
    if (L) L.push([x + 32, y + 11, 2, 2]);
    const spin = Math.floor(t * (driving ? 8 : 0)) % 2;
    for (const wx of [2, 10, 25]) {
        R(c, x + wx, y + 14, 6, 5, LINE);
        R(c, x + wx + 1.5 + spin, y + 15.5, 2, 2, '#9aa3b4');
    }
}

/** A mailbox as a comm box: a box on a post with an antenna; its light blinks while a letter is unread. */
export function mailbox(c: Ctx, x: number, y: number, flagUp: boolean, t: number): void {
    R(c, x + 1, y + 13, 7, 1, 'rgba(0,0,0,.25)');
    R(c, x + 3, y + 6, 2, 8, HULL_D);
    R(c, x, y, 8, 6, HULL);
    R(c, x, y, 8, 1, HULL_L);
    R(c, x + 7, y + 1, 1, 5, HULL_D);
    R(c, x + 2, y + 3, 4, 1, LINE);
    R(c, x + 6.5, y - 4, 0.5, 4, HULL_D);
    const on = flagUp && Math.floor(t * 3) % 2 === 0;
    R(c, x + 6, y - 5, 1.5, 1.5, on ? '#ff5a4a' : flagUp ? '#d23b2b' : '#5d6678');
}

/** A sparrow as a little drone: a round body with two rotors, landed or flying. */
export function bird(c: Ctx, x: number, y: number, pose: 'stand' | 'peck' | 'wingsUp' | 'wingsDown', facing: 1 | -1): void {
    const flying = pose === 'wingsUp' || pose === 'wingsDown';
    const hy = pose === 'peck' ? y - 2.5 : y - 3.5;
    if (!flying) R(c, x - 2.5, y + 0.5, 5, 0.5, 'rgba(0,0,0,.25)');
    R(c, x - 2, hy, 4, 2.5, HULL);
    R(c, x - 2, hy + 2, 4, 0.5, HULL_S);
    R(c, x + (facing === 1 ? 0.5 : -1.5), hy + 0.5, 1, 1, '#7fd6ff');
    const r = pose === 'wingsUp' ? -1 : 0;
    R(c, x - 4, hy - 0.5 + r, 3, 0.5, flying ? 'rgba(200,210,225,.8)' : HULL_D);
    R(c, x + 1, hy - 0.5 + r, 3, 0.5, flying ? 'rgba(200,210,225,.8)' : HULL_D);
    if (!flying) {
        R(c, x - 1.5, y - 1, 0.5, 1, HULL_D);
        R(c, x + 1, y - 1, 0.5, 1, HULL_D);
    }
}

/** Weeds round a house nobody touched: dust drifts, then rust streaks, then a cable tangle up the walls. */
export function weeds(c: Ctx, x: number, y: number, level: 1 | 2 | 3, seed: number): void {
    let s = seed >>> 0;
    const rnd = (): number => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
    const base = y + 46;
    const n = level === 1 ? 5 : 8;
    for (let i = 0; i < n; i++) {
        const tx = Math.round(x + 3 + rnd() * 40),
            ty = Math.round(base - 1 + rnd() * 3);
        R(c, tx - 2, ty - 1.5, 6, 1.5, '#8c8f99');
        R(c, tx - 1, ty - 2.5, 4, 1, '#a3a6b0');
    }
    if (level >= 2)
        for (let i = 0; i < 6; i++) {
            const rx = x + 6 + rnd() * 36;
            R(c, rx, y + 28 + rnd() * 10, 1, 3 + rnd() * 4, 'rgba(160,80,40,.55)');
        }
    if (level === 3)
        for (const wx of [x + 4, x + 42]) {
            for (let k = 0; k < 14; k++) R(c, wx + Math.sin(k * 0.9 + seed) * 1.5, y + 44 - k * 1.5, 1, 1, k % 2 ? '#3a4458' : '#e0783a');
        }
}

/** A heap of dust and scrap on the deck for the sweeper. */
export function leafPile(c: Ctx, x: number, y: number, size: 1 | 2 | 3): void {
    const w = 4 + size * 3,
        h = 1 + size;
    R(c, x - w / 2, y, w, 0.5, 'rgba(0,0,0,.25)');
    for (let row = 0; row < h; row++) {
        const rw = w - row * 2.5;
        if (rw <= 0) break;
        R(c, x - rw / 2, y - row - 1, rw, 1, row % 2 ? '#7d808b' : '#9a9da7');
    }
    for (let i = 0; i < 2 + size * 2; i++)
        R(c, x - w / 2 + ((i * 37) % 10) / (10 / w), y - 1 - (i % h), 1, 0.5, i % 2 ? '#c9ced8' : '#e0783a');
}

/** The sweeper's broom as a vacuum wand: a pipe with a nozzle that hums over the deck. */
export function broom(c: Ctx, x: number, y: number, swish: number): void {
    const foot = x + 5 + swish * 2;
    for (let i = 0; i <= 8; i++) R(c, x + ((foot - x) * i) / 8, y + i, 1, 1, HULL_D);
    R(c, foot - 2, y + 8, 5, 2, '#e0b13a');
    R(c, foot - 2, y + 9.5, 5, 0.5, LINE);
    R(c, foot - 3, y + 10, 1, 0.5, 'rgba(191,232,255,.6)');
}

/** A food bowl as a charging plate: bars of energy while full, red sparks when it is long empty. 7 by 3. */
export function foodBowl(c: Ctx, x: number, y: number, hunger: 0 | 1 | 2 | 3, t = 0): void {
    R(c, x, y + 3, 7, 0.5, 'rgba(0,0,0,.25)');
    R(c, x, y + 1, 7, 2, HULL_D);
    R(c, x, y + 1, 7, 0.5, HULL_S);
    const bars = [3, 2, 0, 0][hunger] ?? 0;
    for (let i = 0; i < 3; i++) R(c, x + 1 + i * 2, y + 1.5, 1, 1, i < bars ? '#5fd49a' : LINE);
    if (hunger === 3 && Math.sin(t * 6) > 0) {
        R(c, x + 2, y - 1.5, 1, 1, '#ff5a4a');
        R(c, x + 5, y - 2.5, 1, 1, '#ffd77a');
    }
}

/** A board beside the hangar with a tally of the robots inside: a screen with cyan strokes. 22 by 19. */
export function barnTally(c: Ctx, x: number, y: number, count: number): void {
    R(c, x + 10, y + 13, 2, 6, HULL_D);
    R(c, x, y, 22, 14, LINE);
    R(c, x + 1, y + 1, 20, 12, '#1c2333');
    const shown = Math.min(count, 20);
    for (let i = 0; i < shown; i++) {
        const group = Math.floor(i / 5);
        const gx = x + 3 + (group % 2) * 9,
            gy = y + 3 + Math.floor(group / 2) * 5;
        if (i % 5 < 4) R(c, gx + (i % 5) * 2, gy, 1, 4, '#7fd6ff');
        else for (let k = 0; k < 8; k++) R(c, gx - 1 + k, gy + 3 - Math.floor(k / 3), 1, 1, '#7fd6ff');
    }
}

/** The newspaper as a data pad lying on the deck. 7 by 4. */
export function newspaper(c: Ctx, x: number, y: number): void {
    R(c, x + 0.5, y + 3.5, 7, 1, 'rgba(0,0,0,.25)');
    R(c, x, y, 7, 3.5, LINE);
    R(c, x + 0.5, y + 0.5, 6, 2.5, '#3d6f99');
    R(c, x + 1, y + 1, 3, 0.5, '#bfe8ff');
    R(c, x + 1, y + 2, 4, 0.5, '#7fd6ff');
}

/** A lead between a helper and a robot: a charging cable. */
export function lead(c: Ctx, x0: number, y0: number, x1: number, y1: number): void {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
        const f = i / n;
        R(c, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * 3, 0.75, 0.75, '#2f9adf');
    }
}

/** A plot for sale: a holo sign on a post. */
export function forSale(c: Ctx, x: number, y: number): void {
    R(c, x + 53, y + 30, 2, 16, HULL_D);
    R(c, x + 48, y + 26, 12, 8, LINE);
    R(c, x + 49, y + 27, 10, 6, 'rgba(127,214,255,.6)');
    R(c, x + 50, y + 29, 8, 1, '#e8f8ff');
    R(c, x + 50, y + 31, 5, 1, '#bfe8ff');
}

/** A signpost that fell over: an antenna lying in the dust, its dish off. */
export function fallenSignpost(c: Ctx, x: number, y: number): void {
    R(c, x, y + 4, 16, 1.5, 'rgba(0,0,0,.25)');
    R(c, x, y + 2, 12, 1.5, HULL_D);
    R(c, x + 10, y - 1, 7, 5, '#d9dee7');
    R(c, x + 11, y, 5, 3, HULL_S);
    R(c, x + 2, y + 1, 1, 1, '#5d6678');
}

/** A pole for the bunting: a light mast. */
export function partyPole(c: Ctx, x: number, y: number): void {
    R(c, x - 1, y, 4, 1, 'rgba(0,0,0,.25)');
    R(c, x, y - 22, 2, 22, HULL_D);
    R(c, x, y - 22, 0.5, 22, HULL_L);
    R(c, x - 0.5, y - 23, 3, 1.5, '#7fd6ff');
}

/** A decoration for a merged pull request, in a 16 pixel cell: one of the station's own kinds, the same per look. */
export function decoration(c: Ctx, x: number, y: number, look: DecorationLook, t: number, L: Lights): void {
    let h = 0;
    for (const ch of look) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    R(c, x + 2, y + 14, 12, 2, 'rgba(0,0,0,.25)');
    switch (h % 6) {
        case 0: {
            // A small dish on a tripod.
            R(c, x + 5, y + 9, 1, 6, HULL_D);
            R(c, x + 10, y + 9, 1, 6, HULL_D);
            R(c, x + 3, y + 3, 10, 5, '#e6e9ef');
            R(c, x + 4, y + 7, 8, 1, HULL_S);
            R(c, x + 7.5, y + 1, 1, 3, HULL_D);
            break;
        }
        case 1: {
            // A plant pod: green under glass.
            R(c, x + 3, y + 11, 10, 4, HULL_D);
            R(c, x + 3, y + 3, 10, 8, 'rgba(127,184,216,.5)');
            R(c, x + 6, y + 6, 4, 5, '#5fae4f');
            R(c, x + 7, y + 4, 2, 2, '#8fd47a');
            R(c, x + 4, y + 4, 1, 3, 'rgba(255,255,255,.5)');
            break;
        }
        case 2: {
            // A crystal cluster.
            R(c, x + 4, y + 12, 8, 3, '#62656f');
            R(c, x + 5, y + 4, 3, 8, '#c08ae8');
            R(c, x + 8, y + 6, 3, 6, '#8a5ac0');
            R(c, x + 5, y + 4, 1, 8, '#e8d0ff');
            if (L) L.push([x + 5, y + 4, 6, 8, '#e0c0ff']);
            break;
        }
        case 3: {
            // A beacon that blinks.
            R(c, x + 7, y + 5, 2, 10, HULL_D);
            R(c, x + 5, y + 13, 6, 2, HULL_S);
            const on = Math.floor(t * 2 + x) % 2 === 0;
            R(c, x + 6, y + 2, 4, 3, on ? '#ff7a5a' : '#8a3a33');
            if (on && L) L.push([x + 6, y + 2, 4, 3, '#ff7a5a']);
            break;
        }
        case 4: {
            // A toy rover.
            R(c, x + 3, y + 8, 10, 4, '#e0b13a');
            R(c, x + 3, y + 8, 10, 1, '#f0d070');
            R(c, x + 3, y + 12, 3, 3, LINE);
            R(c, x + 10, y + 12, 3, 3, LINE);
            R(c, x + 9, y + 5, 1, 3, HULL_D);
            R(c, x + 8, y + 4, 3, 1.5, '#7fd6ff');
            break;
        }
        default: {
            // A flag on the moon.
            R(c, x + 5, y + 2, 1, 13, HULL_D);
            R(c, x + 6, y + 2, 7, 5, ['#3d86c6', '#d23b2b', '#4b9a46', '#e0783a'][h % 4] ?? '#3d86c6');
            R(c, x + 7, y + 3, 2, 2, '#ffffff');
            R(c, x + 3, y + 14, 5, 1, '#9a9da7');
        }
    }
}

// ---------- the ground's furniture ----------

/** Fuel tanks where the farm has hay bales, one tile. */
export function spaceBale(c: Ctx, px: number, py: number): void {
    R(c, px + 1, py + 13, 14, 2, 'rgba(0,0,0,.25)');
    R(c, px + 2, py + 4, 12, 10, '#e0b13a');
    R(c, px + 2, py + 4, 12, 1.5, '#f0d070');
    R(c, px + 2, py + 8, 12, 1, '#2b3142');
    R(c, px + 12, py + 4, 2, 10, '#b88a1c');
    R(c, px + 6, py + 2, 4, 2, HULL_D);
}

/** A water tank where the shelter has its trough, 26 wide. */
export function spaceTrough(c: Ctx, x: number, y: number): void {
    R(c, x, y + 13, 26, 2, 'rgba(0,0,0,.25)');
    R(c, x, y + 7, 26, 7, HULL_S);
    R(c, x, y + 7, 26, 1, HULL_L);
    R(c, x + 2, y + 8, 22, 3, '#4d8fc0');
    R(c, x + 3, y + 8.5, 6, 0.5, '#bfe8ff');
}

/** A metal bench on the square, 28 wide. */
export function spaceBench(c: Ctx, bx: number, by: number): void {
    R(c, bx, by + 7, 28, 2, 'rgba(0,0,0,.25)');
    R(c, bx, by, 28, 3, HULL_S);
    R(c, bx, by, 28, 1, HULL_L);
    R(c, bx, by - 5, 28, 2, HULL);
    R(c, bx + 2, by + 3, 2, 5, HULL_D);
    R(c, bx + 24, by + 3, 2, 5, HULL_D);
    R(c, bx + 2, by + 1.5, 24, 0.5, '#7fd6ff');
}

/** A plant pod on a corner of the square, 12 wide. */
export function spaceTub(c: Ctx, fx: number, fy: number): void {
    R(c, fx, fy + 4, 12, 8, HULL_S);
    R(c, fx, fy + 4, 12, 1.5, HULL_L);
    R(c, fx + 1, fy, 10, 5, '#3e7a37');
    R(c, fx + 2, fy + 1, 2, 2, '#8fd47a');
    R(c, fx + 7, fy, 2, 2, '#7fd6ff');
    R(c, fx + 5, fy + 2, 2, 2, '#c08ae8');
}

// ---------- portraits ----------

let librarianUrl: string | null = null;

/** The librarian as the station's archivist, for the library's details: her bun and glasses, a uniform with a headset, a tablet in her hands. */
export function librarianImage(): string {
    if (librarianUrl) return librarianUrl;
    const canvas = document.createElement('canvas');
    canvas.width = 80;
    canvas.height = 88;
    const c = canvas.getContext('2d');
    if (!c) return '';
    c.scale(4, 4);
    const hair = '#8a3f24',
        skin = '#f1c9a0',
        shade = '#ddb08a',
        suit = '#e6e9ef',
        ink = '#2a2233';
    // The bun with a stylus through it.
    R(c, 7, 0, 6, 3, hair);
    R(c, 8, 0, 3, 1, '#a8573a');
    R(c, 12, 0.5, 4, 0.5, '#7fd6ff');
    R(c, 5, 3, 10, 3, hair);
    R(c, 4.5, 5, 2, 6, hair);
    R(c, 13.5, 5, 2, 6, hair);
    R(c, 6, 5, 8, 7, skin);
    R(c, 13, 5, 1, 7, shade);
    R(c, 6, 5, 8, 1, hair);
    R(c, 7, 10, 1, 1, '#e8a090');
    R(c, 12, 10, 1, 1, '#e8a090');
    // Glasses, with a cyan glint of a screen.
    R(c, 6.5, 7, 3, 2.5, ink);
    R(c, 10.5, 7, 3, 2.5, ink);
    R(c, 7, 7.5, 2, 1.5, '#cfeefc');
    R(c, 11, 7.5, 2, 1.5, '#cfeefc');
    R(c, 9.5, 7.5, 1, 0.5, ink);
    R(c, 7.5, 8, 1, 1, ink);
    R(c, 11.5, 8, 1, 1, ink);
    R(c, 9, 11, 2, 0.5, '#b0604f');
    // The headset: a band over the hair and a mic at her cheek.
    R(c, 4, 4, 1, 5, '#3a4458');
    R(c, 3.5, 7, 2, 2.5, '#3a4458');
    R(c, 5, 9.5, 3, 0.5, '#3a4458');
    R(c, 8, 9.5, 0.75, 0.75, '#e0783a');
    // The uniform, white with a plum stripe and a badge.
    R(c, 9, 12, 2, 1, shade);
    R(c, 3, 13, 14, 9, suit);
    R(c, 15, 13, 2, 9, '#b7bfcc');
    R(c, 3, 15, 14, 1, '#7a4a7a');
    R(c, 12.5, 13.5, 2, 1, '#f0c040');
    // The tablet in her hands.
    R(c, 4, 17, 12, 4, ink);
    R(c, 4.5, 17.5, 11, 3, '#3d6f99');
    for (const yy of [18, 19]) R(c, 5.5, yy, 6 + (yy % 2) * 2, 0.5, '#bfe8ff');
    R(c, 3, 19, 2, 2, skin);
    R(c, 15, 19, 2, 2, skin);
    // The edge of a console.
    R(c, 0, 21, 20, 1, '#5d6678');
    librarianUrl = canvas.toDataURL();
    return librarianUrl;
}

/** Your private village's raised deck: a lighter platform, a metal wall in front and metal stairs down to the gate. */
export function spaceTerrace(c: Ctx, x0: number, x1: number, top: number, edge: number, foot: number, sx: number, sw: number): void {
    R(c, x0, top, x1 - x0, edge - top, 'rgba(255,255,255,.08)');
    R(c, x0, top, x1 - x0, 1, 'rgba(255,255,255,.3)');
    R(c, x0, edge, x1 - x0, foot - edge, '#3a3366');
    R(c, x0, edge, x1 - x0, 1.5, '#7a6fc0');
    for (let x = x0 + 4; x < x1; x += 12) R(c, x, edge + 3, 6, foot - edge - 6, '#2e2a4f');
    for (let x = x0 + 2; x < x1; x += 6) R(c, x, edge + (foot - edge) / 2, 2, 0.75, '#ff6fb5');
    R(c, x0, foot, x1 - x0, 2.5, 'rgba(0,0,0,.25)');
    R(c, sx - 3, edge - 4, sw + 6, foot - edge + 6, '#221d44');
    for (let y = edge - 4, i = 0; y < foot + 2; y += 3, i++) {
        R(c, sx, y, sw, 3, i % 2 ? '#8a7fb8' : '#7a6fc0');
        R(c, sx, y, sw, 0.5, '#c8bff0');
        R(c, sx, y + 2.5, sw, 0.5, '#2e2a4f');
    }
    R(c, sx - 3, edge - 5, 3, foot - edge + 7, '#5a4f8a');
    R(c, sx + sw, edge - 5, 3, foot - edge + 7, '#3a3366');
}

/**
 * After a deploy the island gets shooting stars instead of a rainbow: streaks with a glowing head and a fading
 * tail, falling one after another over the same arc of sky the rainbow would fill.
 */
export function rainbow(c: Ctx, cx: number, cy: number, radius: number, alpha: number): void {
    // With reduced motion they hang still, half way down.
    const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = still ? 0 : Date.now() / 1000;
    const trail = ['#ffffff', '#fff3c4', '#ffd77a', '#ffb070', '#e0783a', '#8a6fc0'];
    for (let i = 0; i < 4; i++) {
        const period = 2.6 + i * 0.7;
        const f = still ? 0.2 + i * 0.07 : ((now + i * 1.37) % period) / period;
        if (f > 0.55) continue;
        const k = f / 0.55;
        const sx = cx + radius * (0.9 - i * 0.35),
            sy = cy - radius * (0.95 - (i % 2) * 0.2);
        const hx = sx - k * radius * 0.9,
            hy = sy + k * radius * 0.55;
        const fade = Math.min(1, (1 - k) * 3) * Math.min(1, alpha * 2);
        trail.forEach((col, j) => {
            const tx = hx + j * 5,
                ty = hy - j * 3;
            c.globalAlpha = fade * (1 - j / trail.length);
            R(c, tx, ty, 4 - j * 0.4, 3 - j * 0.3, col);
        });
        c.globalAlpha = fade;
        R(c, hx - 1, hy - 1, 5, 5, 'rgba(255,255,255,.35)');
        R(c, hx, hy, 3, 3, '#ffffff');
    }
    c.globalAlpha = 1;
}

/** The stars in open space twinkle: each brightens and fades at its own pace, the brightest get a little cross. */
export function twinkle(c: Ctx, stars: [number, number, number][], t: number): void {
    for (const [x, y, phase] of stars) {
        const b = t === 0 ? 0.5 : (Math.sin(t * (1.2 + (phase % 1.3)) + phase * 3) + 1) / 2;
        if (b < 0.15) continue;
        const col = phase > 4.5 ? '191,232,255' : phase > 3.8 ? '255,230,170' : '235,240,255';
        R(c, x, y, 0.5, 0.5, `rgba(${col},${(0.35 + b * 0.65).toFixed(2)})`);
        if (b > 0.85) {
            const a = ((b - 0.85) / 0.15).toFixed(2);
            R(c, x - 1, y + 0.125, 2.5, 0.25, `rgba(${col},${a})`);
            R(c, x + 0.125, y - 1, 0.25, 2.5, `rgba(${col},${a})`);
        }
    }
}

let scientistUrl: string | null = null;

/** The scientist as the station's researcher: goggles up, a white suit with an orange stripe, a glowing sample tube held up. */
export function scientistImage(): string {
    if (scientistUrl) return scientistUrl;
    scientistUrl = portrait(c => {
        R(c, 3, 13, 14, 9, HULL);
        R(c, 15, 13, 2, 9, HULL_S);
        R(c, 3, 15, 14, 1, '#e0783a');
        R(c, 7, 13, 6, 1.5, HULL_D);
        R(c, 13, 16.5, 2, 1.5, '#7fd6ff');
        scientistHead(c, '#7fd6ff', '#3a4458');
        // The sample tube, lit from inside.
        R(c, 9, 14, 2, 7, '#3a4458');
        R(c, 9.25, 15, 1.5, 5.5, '#7fd6ff');
        R(c, 9.25, 15, 0.5, 5.5, '#e8f8ff');
        R(c, 8.5, 13.5, 3, 1, '#9aa3b4');
        R(c, 7.5, 15, 5, 5, 'rgba(127,214,255,.18)');
        scientistHands(c);
        R(c, 0, 21, 20, 1, '#5d6678');
    });
    return scientistUrl;
}
