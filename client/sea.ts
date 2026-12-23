// The underwater theme (ADR 0080): the same village drawn as a city on the sea floor. Every function here stands in
// for the one of the same name in sprites.ts and draws in the same box, so layout, clicks and behaviour stay the
// same. Light comes from the surface, top left, as in the village.
import type { Building, IssueType, Stage } from '../contract/index.js';
import type { Crystal, DecorationLook } from './decorations.js';
import type { BoothLook, FlatLook } from './layout.js';
import type { TreeLook } from './seasons.js';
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
import type { TileKind } from './theme.js';

type Ctx = CanvasRenderingContext2D;
type Lights = Light[] | null;

const STONE = '#e6d8c0';
const STONE_L = '#f6ecda';
const STONE_S = '#c7b598';
const STONE_D = '#9a876a';
const LINE = '#2a3a44';
const BRASS = '#c99a3a';
const BRASS_L = '#ecc66a';
const BRASS_D = '#8a6420';
const GLASS = '#3f8fb0';
const LIT = '#ffe48a';
/** The colour of each type: the shell roof of a house. */
const TYPE_ROOF: Record<IssueType, string> = { story: '#ff8a5a', bug: '#a070e0', spike: '#3fc0a0' };
const TYPE_ROOF_D: Record<IssueType, string> = { story: '#d0603a', bug: '#7448b8', spike: '#2a9078' };

// ---------- ground ----------

/** Mixes two colours `#rrggbb` by f from 0 to 1. */
function mix(a: string, b: string, f: number): string {
    const p = (h: string, i: number): number => parseInt(h.slice(i, i + 2), 16);
    const ch = (i: number): string =>
        Math.round(p(a, i) + (p(b, i) - p(a, i)) * Math.max(0, Math.min(1, f)))
            .toString(16)
            .padStart(2, '0');
    return `#${ch(1)}${ch(3)}${ch(5)}`;
}

/** A soft field from 0 to 1 over the map: it changes slowly from tile to tile. */
const field = (x: number, y: number, k: number): number =>
    (Math.sin(x / 70 + k) + Math.sin(y / 55 - k * 2) + Math.sin((x + y) / 120 + k * 3) + 3) / 6;

/**
 * One tile of the sea floor, 16 by 16: rippled sand with shells outside, a lighter raked sand inside the villages,
 * flat stones for the roads, a mosaic on the square, sea grass in the pens and the deep blue where the village
 * has its sea.
 */
export function seaTile(c: Ctx, px: number, py: number, t: TileKind, same: (dx: number, dy: number) => boolean, rnd: () => number): void {
    const T = 16;
    if (t === 'p' || t === 'k') {
        // A path of flat stones in grey-blue, with sand in the gaps.
        R(c, px, py, T, T, '#6f9690');
        const stones: [number, number, number, number][] = [
            [0.5, 0.5, 7, 6.5],
            [8.5, 0.5, 7, 4.5],
            [8.5, 5.5, 7, 5],
            [0.5, 7.5, 6, 8],
            [7, 11, 8.5, 4.5],
        ];
        for (const [sx, sy, w, h] of stones) {
            const tone = rnd();
            R(c, px + sx, py + sy, w, h, tone < 0.33 ? '#5f8a9a' : tone < 0.66 ? '#6a96a6' : '#56808f');
            R(c, px + sx, py + sy, w, 0.5, '#9cc4cf');
            R(c, px + sx, py + sy + h - 0.5, w, 0.5, '#3f6472');
        }
        if (!same(0, -1)) R(c, px, py, T, 1, '#8a7c5a');
        if (!same(0, 1)) R(c, px, py + T - 1, T, 1, '#8a7c5a');
        if (!same(-1, 0)) R(c, px, py, 1, T, '#8a7c5a');
        if (!same(1, 0)) R(c, px + T - 1, py, 1, T, '#8a7c5a');
        return;
    }
    if (t === 'w') {
        // The deep: dark blue running into lighter blue and teal, with specks of plankton.
        const a = field(px, py, 0.4),
            b = field(px + 300, py - 200, 1.9);
        let col = mix('#0b2746', '#17507a', Math.max(0, a - 0.4) * 1.6);
        col = mix(col, '#145a60', Math.max(0, b - 0.55) * 1.6);
        R(c, px, py, T, T, col);
        for (let k = 0; k < 2; k++) R(c, px + rnd() * 15.5, py + rnd() * 15.5, 0.5, 0.5, rnd() < 0.5 ? '#6fb8d8' : '#a8e0e8');
        return;
    }
    if (t === 's') {
        // A mosaic of little tiles, teal and cream, with a wave through it.
        R(c, px, py, T, T, '#c4e0dc');
        for (let yy = 0; yy < 4; yy++)
            for (let xx = 0; xx < 4; xx++) {
                const wave = (xx + yy + Math.floor(px / T) + Math.floor(py / T)) % 4 === 0;
                R(c, px + xx * 4 + 0.5, py + yy * 4 + 0.5, 3, 3, wave ? '#5ab8c8' : (xx + yy) % 2 ? '#e4f4f0' : '#cfe6e2');
            }
        return;
    }
    if (t === 'd') {
        // The island's rim: white sand with pink coral along the deep.
        R(c, px, py, T, T, '#b4d4cc');
        for (let k = 0; k < 4; k++) R(c, px + rnd() * 15, py + rnd() * 15, 1, 0.5, rnd() < 0.5 ? '#a8c8bc' : '#e4f4ec');
        const coral = (x: number, y: number): void => {
            R(c, x, y, 2, 2, '#f08aa0');
            R(c, x + 0.5, y - 1, 1, 1, '#ffb0c0');
        };
        if (same(0, -1) === false) coral(px + 3 + rnd() * 8, py + 1);
        if (same(-1, 0) === false) coral(px + 1, py + 4 + rnd() * 8);
        if (same(1, 0) === false) coral(px + 13, py + 4 + rnd() * 8);
        return;
    }
    if (t === 'm' || t === 'i') {
        // Sea grass: green with long blades that lean with the current.
        R(c, px, py, T, T, '#2a6a64');
        if (rnd() < 0.5) R(c, px + rnd() * 8, py + rnd() * 8, 8 + rnd() * 6, 6 + rnd() * 5, 'rgba(160,230,180,.1)');
        for (let k = 0; k < 7; k++) {
            const gx = px + rnd() * 15,
                gy = py + 2 + rnd() * 12;
            R(c, gx, gy, 0.5, 2.5, k % 2 ? '#3f8a7a' : '#1f5450');
            R(c, gx + 0.5, gy - 0.5, 0.5, 1, '#6ac0a8');
        }
        return;
    }
    // Sand with ripples, a lighter raked sand inside the villages, and the light of the surface dancing on it.
    const base = t === 'v' ? '#94bab0' : '#7ba49c';
    R(c, px, py, T, T, base);
    if (rnd() < 0.45) R(c, px + rnd() * 8, py + rnd() * 8, 6 + rnd() * 6, 3 + rnd() * 3, 'rgba(210,255,245,.14)');
    const ripple = t === 'v' ? 0 : 3;
    for (let k = 0; k < ripple; k++) {
        const ry = py + 2 + k * 5 + rnd() * 2;
        for (let x = 0; x < T; x += 2) R(c, px + x, ry + (x % 4 === 0 ? 0 : 0.5), 2, 0.5, '#76998f');
    }
    for (let k = 0; k < 6; k++) R(c, px + rnd() * 15.5, py + rnd() * 15.5, 0.5, 0.5, k % 2 ? '#c0dcd0' : '#6f9088');
    // Plants grow here and there in groups, now and then a bigger one, so empty ground is not bare.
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
    const thing = rnd();
    if (thing < 0.05) {
        // A shell.
        const sx = px + 3 + rnd() * 9,
            sy = py + 3 + rnd() * 9;
        R(c, sx, sy, 3, 2, '#f4e6d8');
        R(c, sx + 0.5, sy - 0.5, 2, 0.5, '#f4e6d8');
        R(c, sx + 1, sy, 0.5, 2, '#d8b8a0');
        R(c, sx + 2, sy, 0.5, 2, '#d8b8a0');
    } else if (thing < 0.08) {
        // A starfish.
        const sx = px + 3 + rnd() * 9,
            sy = py + 3 + rnd() * 9;
        R(c, sx + 1, sy, 1, 3, '#f07a3a');
        R(c, sx, sy + 1, 3, 1, '#f07a3a');
        R(c, sx - 0.5, sy + 2.5, 1, 1, '#f07a3a');
        R(c, sx + 2.5, sy + 2.5, 1, 1, '#f07a3a');
    } else if (thing < 0.2) {
        R(c, px + 2 + rnd() * 11, py + 2 + rnd() * 11, 1.5, 1, '#9a9a8a');
    }
}

/** A small sea plant, 6 by 7: a pink coral branch, an orange anemone, a tuft of sea grass or a purple urchin. */
function sprout(c: Ctx, x: number, y: number, kind: number): void {
    R(c, x, y + 6, 6, 1, 'rgba(40,30,10,.2)');
    if (kind === 0) {
        R(c, x + 2.5, y + 2, 1, 4.5, '#f07a90');
        R(c, x + 1, y + 1, 1, 3, '#f07a90');
        R(c, x + 4, y + 2.5, 1, 2.5, '#f07a90');
        R(c, x + 1, y + 1, 1, 0.5, '#ffb8c4');
        R(c, x + 2.5, y + 2, 1, 0.5, '#ffb8c4');
    } else if (kind === 1) {
        R(c, x + 1, y + 4, 4, 2.5, '#e0703a');
        for (let k = 0; k < 4; k++) R(c, x + 1 + k, y + 2 + (k % 2), 0.75, 2, '#ffa860');
        R(c, x + 2.5, y + 4, 1, 0.75, '#ffd8a0');
    } else if (kind === 2) {
        R(c, x + 1, y + 2, 0.75, 4.5, '#3f8a5a');
        R(c, x + 2.5, y + 0.5, 0.75, 6, '#58a870');
        R(c, x + 4, y + 2.5, 0.75, 4, '#3f8a5a');
    } else {
        R(c, x + 1.5, y + 4, 3, 2.5, '#5a2f7a');
        for (const [dx, dy] of [
            [0.5, 3.5],
            [2.5, 2.5],
            [4.5, 3.5],
            [1.5, 3],
            [3.5, 3],
        ] as const)
            R(c, x + dx, y + dy, 0.5, 1.5, '#8a5ab8');
    }
}

/** Where the village has hedges around your villages: a low reef of coral in many colours. */
export function seaWall(c: Ctx, x: number, y: number, w: number, h: number): void {
    R(c, x, y + h - 1, w, 1.5, 'rgba(20,30,40,.25)');
    R(c, x, y, w, h, '#b85a6a');
    R(c, x, y, w, 1.5, '#f08aa0');
    const along = w >= h;
    const len = along ? w : h;
    const cols = ['#f0a040', '#f08aa0', '#a070e0', '#3fc0a0', '#ffd25a'];
    for (let i = 0; i < len - 2; i += 3) {
        const col = cols[Math.floor(i / 3) % cols.length] ?? '#f08aa0';
        if (along) {
            R(c, x + i + 0.5, y - 1, 2, 2, col);
            R(c, x + i + 1, y + h / 2, 1, 1, 'rgba(255,255,255,.35)');
        } else {
            R(c, x - 1, y + i + 0.5, 2, 2, col);
            R(c, x + w / 2, y + i + 1, 1, 1, 'rgba(255,255,255,.35)');
        }
    }
}

/** A post of the low fences: a wooden pile with barnacles, the rails are rope. */
export function seaPost(c: Ctx, px: number, py: number): void {
    R(c, px, py, 3, 7, '#7a5a3a');
    R(c, px, py, 3, 1, '#a07a50');
    R(c, px + 2, py + 1, 1, 6, '#5a3d26');
    R(c, px + 0.5, py + 3, 1, 1, '#e8e2d0');
    R(c, px + 1.5, py + 5, 1, 1, '#e8e2d0');
}

/** Sponges in a heap where the farm has hay bales, one tile. */
export function seaBale(c: Ctx, px: number, py: number): void {
    R(c, px + 1, py + 13, 14, 2, 'rgba(20,30,40,.2)');
    R(c, px + 2, py + 6, 6, 8, '#e8c040');
    R(c, px + 8, py + 4, 6, 10, '#f0a040');
    R(c, px + 5, py + 9, 6, 5, '#e8c040');
    for (const [dx, dy] of [
        [3, 8],
        [10, 6],
        [11, 10],
        [6, 11],
        [4, 12],
    ] as const)
        R(c, px + dx, py + dy, 1, 1, '#a8701a');
}

/** A giant clam where the shelter has its trough, 26 wide. */
export function seaTrough(c: Ctx, x: number, y: number): void {
    R(c, x, y + 13, 26, 2, 'rgba(20,30,40,.2)');
    R(c, x + 1, y + 6, 24, 8, '#8a9ab0');
    for (let k = 0; k < 24; k += 4) R(c, x + 1 + k, y + 6, 2, 8, '#a8b6c8');
    R(c, x + 3, y + 7, 20, 3, '#f4e8f0');
    R(c, x + 12, y + 7.5, 2, 2, '#ffffff');
}

/** A stone bench on the square, 28 wide. */
export function seaBench(c: Ctx, bx: number, by: number): void {
    R(c, bx, by + 7, 28, 2, 'rgba(20,30,40,.2)');
    R(c, bx, by, 28, 3, STONE_S);
    R(c, bx, by, 28, 1, STONE_L);
    R(c, bx, by - 5, 28, 2, STONE);
    R(c, bx + 2, by + 3, 3, 5, STONE_D);
    R(c, bx + 23, by + 3, 3, 5, STONE_D);
    R(c, bx + 8, by - 4, 1, 1, '#f08aa0');
}

/** A big shell with anemones in it on a corner of the square, 12 wide. */
export function seaTub(c: Ctx, fx: number, fy: number): void {
    R(c, fx, fy + 4, 12, 8, '#f0d8c0');
    for (let k = 0; k < 12; k += 3) R(c, fx + k, fy + 4, 1, 8, '#d8b898');
    R(c, fx + 1, fy, 10, 5, '#e0703a');
    R(c, fx + 2, fy + 1, 2, 2, '#ffa860');
    R(c, fx + 7, fy, 2, 2, '#f07a90');
    R(c, fx + 5, fy + 2, 2, 2, '#ffd25a');
}

/** Your private village on a rock shelf: a stone wall in front, steps hewn down to the gate, coral on the edge. */
export function seaTerrace(c: Ctx, x0: number, x1: number, top: number, edge: number, foot: number, sx: number, sw: number): void {
    R(c, x0, top, x1 - x0, edge - top, 'rgba(210,255,245,.1)');
    R(c, x0, top, x1 - x0, 1, 'rgba(255,255,230,.3)');
    R(c, x0, edge, x1 - x0, foot - edge, '#4f7a88');
    for (let course = 0; course < 3; course++) {
        const y = edge + 1.5 + course * 4.5;
        for (let x = x0 + (course % 2) * 3 - 3; x < x1; x += 6) {
            const s0 = Math.max(x0, x + 0.5),
                w = Math.min(x1, x + 5.5) - s0;
            if (w <= 0) continue;
            R(c, s0, y, w, 4, course % 2 ? '#6a96a6' : '#5f8a9a');
            R(c, s0, y, w, 0.5, '#c3d2d2');
        }
    }
    for (let x = x0 + 2; x < x1; x += 9) R(c, x, edge - 1.5, 2, 2, x % 2 ? '#f08aa0' : '#f0a040');
    R(c, x0, foot, x1 - x0, 2.5, 'rgba(20,30,40,.25)');
    R(c, sx - 3, edge - 4, sw + 6, foot - edge + 6, '#5a6a6e');
    for (let y = edge - 4, i = 0; y < foot + 2; y += 3, i++) {
        R(c, sx, y, sw, 3, i % 2 ? '#b0c0c0' : '#c3d2d2');
        R(c, sx, y + 2.5, sw, 0.5, '#6a7e84');
    }
}

// ---------- plants ----------

/** Where the woods are in the village: kelp, coral heads, sea fans and rocks with barnacles. 16 by 16. */
export function tree(c: Ctx, x: number, y: number, _look?: TreeLook): void {
    const kind = Math.abs(Math.floor(x * 7 + y * 13)) % 6;
    R(c, x + 2, y + 13, 13, 2.5, 'rgba(20,30,40,.22)');
    if (kind === 0 || kind === 3) {
        // Kelp: tall stalks that sway, with leaves and a float.
        const col = kind === 0 ? '#5a8a3a' : '#7a7a2a';
        const leaf = kind === 0 ? '#7aaa4a' : '#9a9a3a';
        for (const [sx, h] of [
            [4, 13],
            [8, 15],
            [11, 11],
        ] as const) {
            for (let k = 0; k < h; k++) R(c, x + sx + (Math.floor(k / 3) % 2 ? 0.5 : 0), y + 15 - k, 1, 1, col);
            for (let k = 2; k < h - 1; k += 3) R(c, x + sx + 1, y + 14 - k, 2, 1, leaf);
            R(c, x + sx - 0.5, y + 15 - h, 1.5, 1.5, '#c8b040');
        }
        return;
    }
    if (kind === 1) {
        // A round brain coral, yellow with winding grooves.
        R(c, x + 2, y + 6, 12, 9, '#e0b84a');
        R(c, x + 4, y + 4, 8, 2, '#e0b84a');
        R(c, x + 4, y + 4, 6, 1, '#f4d880');
        for (let k = 0; k < 4; k++) R(c, x + 3 + (k % 2), y + 7 + k * 2, 9, 0.5, '#b08a2a');
        R(c, x + 13, y + 7, 1, 8, '#b08a2a');
        return;
    }
    if (kind === 2) {
        // Branching coral in red and orange.
        const col = '#e0503a';
        R(c, x + 7, y + 8, 2, 7, col);
        R(c, x + 4, y + 5, 1.5, 5, col);
        R(c, x + 4, y + 9, 4, 1.5, col);
        R(c, x + 11, y + 3, 1.5, 7, col);
        R(c, x + 8, y + 9, 4, 1.5, col);
        R(c, x + 2, y + 2, 1.5, 4, col);
        R(c, x + 2, y + 5, 3, 1.5, col);
        for (const [dx, dy] of [
            [2, 2],
            [4, 5],
            [11, 3],
            [7, 8],
        ] as const)
            R(c, x + dx, y + dy, 1.5, 1, '#ff9a70');
        return;
    }
    if (kind === 4) {
        // A purple sea fan: a fine net on a short stem.
        R(c, x + 7.5, y + 11, 1, 4, '#6a3a8a');
        R(c, x + 2, y + 2, 12, 9, '#8a4ab8');
        R(c, x + 4, y + 1, 8, 1, '#8a4ab8');
        for (let k = 0; k < 12; k += 2) R(c, x + 2 + k, y + 2, 0.5, 9, '#5a2a7a');
        for (let k = 0; k < 9; k += 2) R(c, x + 2, y + 2 + k, 12, 0.5, '#5a2a7a');
        R(c, x + 3, y + 2, 4, 0.5, '#c08ae8');
        return;
    }
    // A rock with barnacles and a little anemone on top.
    R(c, x + 2, y + 6, 12, 8, '#6a7a80');
    R(c, x + 3, y + 4, 10, 3, '#7e9096');
    R(c, x + 3, y + 4, 8, 1, '#a8bcc0');
    R(c, x + 13, y + 7, 1.5, 7, '#4a5a60');
    for (const [dx, dy] of [
        [4, 9],
        [8, 11],
        [10, 8],
    ] as const) {
        R(c, x + dx, y + dy, 1.5, 1.5, '#e8e2d0');
        R(c, x + dx + 0.5, y + dy + 0.5, 0.5, 0.5, '#8a8a7a');
    }
    R(c, x + 6, y + 2, 3, 2, '#e0703a');
    R(c, x + 5.5, y + 1, 1, 1.5, '#ffa860');
    R(c, x + 8, y + 1, 1, 1.5, '#ffa860');
}

// ---------- the houses ----------

/** A round window with a brass frame; it lights up at night like the village's windows. */
function porthole(c: Ctx, x: number, y: number, L: Lights): void {
    R(c, x - 0.5, y + 0.5, 6, 4, BRASS_D);
    R(c, x + 0.5, y - 0.5, 4, 6, BRASS_D);
    R(c, x, y + 1, 5, 3, BRASS);
    R(c, x + 1, y, 3, 5, BRASS);
    R(c, x + 0.75, y + 1.25, 3.5, 2.5, GLASS);
    R(c, x + 1.25, y + 0.75, 2.5, 3.5, GLASS);
    R(c, x + 1.25, y + 1.25, 1, 1, 'rgba(255,255,255,.5)');
    if (L) L.push([x, y, 5, 5, LIT]);
}

/** The plot of an issue not started yet: a ring of stones on the sand and a buoy in its type's colour. */
function plot(c: Ctx, x: number, y: number, type: IssueType): void {
    for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const sx = x + 23 + Math.cos(a) * 17,
            sy = y + 38 + Math.sin(a) * 7;
        R(c, sx, sy, 3, 2, '#8ea2a6');
        R(c, sx, sy, 3, 0.5, '#c3d2d2');
    }
    // A buoy on a rope, floating up.
    R(c, x + 36, y + 22, 0.5, 18, '#d8c8a0');
    R(c, x + 33, y + 16, 7, 6, TYPE_ROOF[type]);
    R(c, x + 34, y + 15, 5, 1, TYPE_ROOF[type]);
    R(c, x + 33, y + 18.5, 7, 1, '#ffffff');
    R(c, x + 34, y + 16, 1.5, 1.5, 'rgba(255,255,255,.5)');
    R(c, x + 34, y + 40, 5, 2, '#5a6a6e');
}

/** A house going up: the walls half-built in stone, ribs of the dome, a diver welding with sparks and bubbles. */
function building(c: Ctx, x: number, y: number, type: IssueType, t: number): void {
    plot(c, x, y, type);
    R(c, x + 8, y + 32, 32, 14, STONE);
    R(c, x + 8, y + 32, 32, 1, STONE_L);
    for (let k = 0; k < 32; k += 6) R(c, x + 8 + k, y + 32, 0.5, 14, STONE_S);
    R(c, x + 8, y + 38.5, 32, 0.5, STONE_S);
    // The ribs of the roof, brass, not yet covered.
    const rib = BRASS;
    R(c, x + 8, y + 22, 2, 10, rib);
    R(c, x + 38, y + 22, 2, 10, rib);
    R(c, x + 10, y + 18, 4, 2, rib);
    R(c, x + 34, y + 18, 4, 2, rib);
    R(c, x + 14, y + 15, 20, 2, rib);
    R(c, x + 23, y + 15, 2, 17, rib);
    // The welder's sparks and a stream of bubbles.
    if (Math.sin(t * 6) > 0.2) {
        R(c, x + 25, y + 30, 1, 1, '#ffffff');
        R(c, x + 26, y + 29, 1, 1, '#ffd77a');
        R(c, x + 24, y + 31, 1, 1, '#9ad7ff');
    }
    for (let k = 0; k < 3; k++) {
        const by = y + 26 - (((t * 8 + k * 6) % 18) | 0);
        R(c, x + 27 + Math.sin(t * 3 + k) * 1, by, 1.5, 1.5, 'rgba(220,245,255,.7)');
    }
}

/** A finished house: a round stone house under a shell roof in its type's colour, portholes and an arched door. 48 by 48. */
function house(c: Ctx, x: number, y: number, type: IssueType, broken: boolean, t: number, L: Lights): void {
    const roof = TYPE_ROOF[type],
        roofD = TYPE_ROOF_D[type];
    R(c, x + 4, y + 45, 40, 3, 'rgba(20,30,40,.25)');
    // The walls: pale coral stone, rounded at the corners.
    R(c, x + 7, y + 26, 34, 20, STONE);
    R(c, x + 5, y + 28, 38, 17, STONE);
    R(c, x + 7, y + 26, 34, 1.5, STONE_L);
    R(c, x + 5, y + 41, 38, 4, STONE_S);
    R(c, x + 42, y + 28, 1, 17, STONE_D);
    for (const [dx, dy] of [
        [10, 30],
        [30, 36],
        [36, 29],
    ] as const)
        R(c, x + dx, y + dy, 2, 1, STONE_S);
    // The roof: a big spiral shell with ribs.
    R(c, x + 4, y + 20, 40, 7, roof);
    R(c, x + 8, y + 14, 32, 6, roof);
    R(c, x + 14, y + 9, 20, 5, roof);
    R(c, x + 20, y + 6, 8, 3, roof);
    R(c, x + 4, y + 26, 40, 1.5, roofD);
    for (let k = 0; k < 6; k++) R(c, x + 9 + k * 6, y + 14 + (k === 0 || k === 5 ? 6 : 0), 1, k === 0 || k === 5 ? 6 : 12, roofD);
    R(c, x + 15, y + 10, 8, 1.5, 'rgba(255,255,255,.4)');
    R(c, x + 9, y + 15, 5, 1, 'rgba(255,255,255,.3)');
    // A pipe on the roof that lets out bubbles now and then.
    R(c, x + 33, y + 8, 3, 8, BRASS_D);
    R(c, x + 32, y + 7, 5, 1.5, BRASS);
    for (let k = 0; k < 3; k++) {
        const rise = (t * 6 + k * 5) % 15;
        R(c, x + 34 + Math.sin(t * 2 + k) * 1, y + 5 - rise, 1.5, 1.5, `rgba(220,245,255,${(0.8 - rise / 20).toFixed(2)})`);
    }
    // Portholes and an arched wooden door.
    porthole(c, x + 9, y + 31, L);
    porthole(c, x + 34, y + 31, L);
    R(c, x + 19, y + 32, 10, 13, LINE);
    R(c, x + 20, y + 33, 8, 12, '#8a5a3b');
    R(c, x + 21, y + 32, 6, 1, LINE);
    R(c, x + 23.75, y + 33, 0.5, 12, '#5a3d26');
    R(c, x + 26, y + 39, 1, 1, BRASS_L);
    if (broken) {
        // A bug: a crack in the wall that leaks bubbles.
        R(c, x + 30, y + 38, 1, 1, LINE);
        R(c, x + 31, y + 39, 1, 1, LINE);
        R(c, x + 32, y + 40, 1, 2, LINE);
        R(c, x + 33, y + 42, 1, 1, LINE);
        for (let k = 0; k < 3; k++) {
            const rise = (t * 10 + k * 4) % 12;
            R(c, x + 32 + Math.sin(t * 4 + k), y + 38 - rise, 1, 1, 'rgba(220,245,255,.8)');
        }
    }
}

/** A spike: a diving bell of brass on the sand, a porthole in front, a rope up to a buoy. */
function bell(c: Ctx, x: number, y: number, stage: Stage, t: number, L: Lights): void {
    R(c, x + 8, y + 45, 32, 3, 'rgba(20,30,40,.25)');
    if (stage === 'progress') {
        plot(c, x, y, 'spike');
        R(c, x + 14, y + 32, 18, 12, BRASS);
        R(c, x + 14, y + 32, 18, 1, BRASS_L);
        R(c, x + 30, y + 32, 2, 12, BRASS_D);
        return;
    }
    const sway = Math.sin(t * 0.8) * 1;
    R(c, x + 24, y + 2, 0.5, 16, '#d8c8a0');
    R(c, x + 21 + sway, y - 2, 7, 5, TYPE_ROOF.spike);
    R(c, x + 21 + sway, y, 7, 1, '#ffffff');
    R(c, x + 12, y + 24, 24, 21, BRASS);
    R(c, x + 15, y + 20, 18, 4, BRASS);
    R(c, x + 19, y + 18, 10, 2, BRASS);
    R(c, x + 10, y + 42, 28, 4, BRASS_D);
    R(c, x + 15, y + 20, 18, 1, BRASS_L);
    R(c, x + 12, y + 24, 1.5, 18, BRASS_L);
    R(c, x + 34, y + 24, 2, 18, BRASS_D);
    for (let k = 0; k < 5; k++) R(c, x + 14 + k * 5, y + 27, 1, 1, BRASS_D);
    R(c, x + 18, y + 30, 12, 10, BRASS_D);
    R(c, x + 19, y + 31, 10, 8, GLASS);
    R(c, x + 20, y + 32, 3, 2, 'rgba(255,255,255,.45)');
    if (L) L.push([x + 19, y + 31, 10, 8, LIT]);
}

/** A crab on a broken house: it scuttles sideways along the wall, claws up. */
function crab(c: Ctx, x: number, y: number, t: number): void {
    const bx = x + 8 + Math.round((Math.sin(t * 0.9) + 1) * 12);
    const col = '#e04a2a';
    R(c, bx, y + 41, 6, 3, col);
    R(c, bx + 1, y + 40, 4, 1, col);
    R(c, bx - 1.5, y + 38 + (Math.sin(t * 5) > 0 ? 0 : 1), 2, 2, col);
    R(c, bx + 5.5, y + 38 + (Math.sin(t * 5) > 0 ? 1 : 0), 2, 2, col);
    R(c, bx + 1, y + 39.5, 1, 1, '#ffffff');
    R(c, bx + 4, y + 39.5, 1, 1, '#ffffff');
    R(c, bx - 0.5, y + 44, 1, 1, '#a8301a');
    R(c, bx + 5.5, y + 44, 1, 1, '#a8301a');
}

export function drawBuilding(c: Ctx, x: number, y: number, type: IssueType, stage: Stage, t: number, L: Lights, tester = true): void {
    if (stage === 'todo') {
        plot(c, x, y, type);
        return;
    }
    if (type === 'spike') bell(c, x, y, stage, t, L);
    else if (stage === 'progress') building(c, x, y, type, t);
    else house(c, x, y, type, type === 'bug' && stage !== 'done', t, L);
    if (type === 'bug' && stage !== 'done') crab(c, x, y, t);
    if (stage === 'review') {
        // Sonar: a ring of light goes out from the house and fades.
        const r = ((t * 0.6) % 1) * 26;
        c.globalAlpha = 1 - r / 26;
        R(c, x + 24 - r, y + 30, r * 2, 0.75, '#9ae8ff');
        R(c, x + 24 - r * 0.8, y + 30 - r * 0.5, r * 1.6, 0.75, '#9ae8ff');
        c.globalAlpha = 1;
    } else if (stage === 'acc' && tester) {
        person(c, x + 24 + Math.sin(t * 0.8) * 15, y + 36, '#3c5fa8', '#2a3550', { clip: true, step: Math.floor(t * 4) % 2 });
    } else if (stage === 'staging') {
        // Wrapped for launch: a ribbon round the house, like a present.
        const ribbon = '#d23b2b',
            shade = '#a82a20';
        R(c, x + 5, y + 37, 38, 3, ribbon);
        R(c, x + 5, y + 39, 38, 1, shade);
        R(c, x + 13, y + 22, 3, 24, ribbon);
        R(c, x + 15, y + 22, 1, 24, shade);
        R(c, x + 9, y + 33, 4, 3, ribbon);
        R(c, x + 16, y + 33, 4, 3, ribbon);
    } else if (stage === 'done') {
        // A coral garden in front.
        for (let i = 0; i < 6; i++) sprout(c, x + 4 + i * 7, y + 41, i % 4);
    }
}

// ---------- the sea itself ----------

/** Over the deep, bubbles rise in place of stars: each goes up a bit, wobbling, and fades. */
export function twinkle(c: Ctx, points: [number, number, number][], t: number): void {
    for (const [x, y, phase] of points) {
        const f = t === 0 ? phase / (Math.PI * 2) : (t * (0.15 + (phase % 1) * 0.1) + phase) % 1;
        const by = y + 6 - f * 14;
        const bx = x + Math.sin(f * 12 + phase) * 1;
        const a = (f < 0.15 ? f / 0.15 : 1 - (f - 0.15) / 0.85) * 0.7;
        const s = phase > 4 ? 1.5 : 1;
        R(c, bx, by, s, s, `rgba(200,240,255,${a.toFixed(2)})`);
        R(c, bx, by, s * 0.5, s * 0.5, `rgba(255,255,255,${a.toFixed(2)})`);
    }
}

// ---------- the town's buildings ----------

/** A wall of pale coral stone, light on top and left, shade on the right and at the foot, with a band if asked. */
function stone(c: Ctx, x: number, y: number, w: number, h: number, band?: string): void {
    R(c, x, y, w, h, STONE);
    R(c, x, y, w, 1.5, STONE_L);
    R(c, x, y, 1, h, STONE_L);
    R(c, x + w - 1.5, y, 1.5, h, STONE_D);
    R(c, x, y + h - 2, w, 2, STONE_S);
    for (let k = 0; k < 3; k++) R(c, x + 3 + ((k * 13) % Math.max(4, w - 6)), y + 4 + ((k * 7) % Math.max(3, h - 6)), 2, 1, STONE_S);
    if (band) R(c, x, y + Math.round(h / 2), w, 1.5, band);
}

/** An arched wooden door, w wide and h high, with a brass knob. */
function door(c: Ctx, x: number, y: number, w: number, h: number): void {
    R(c, x - 1, y, w + 2, h, LINE);
    R(c, x, y - 1, w, 1, LINE);
    R(c, x, y + 1, w, h - 1, '#8a5a3b');
    R(c, x + 1, y, w - 2, 1, '#8a5a3b');
    R(c, x + w / 2 - 0.25, y + 1, 0.5, h - 1, '#5a3d26');
    R(c, x + w - 2, y + h / 2, 1, 1, BRASS_L);
}

/** A roof of sea-green copper, w wide, standing on y: low ridges stepping up to a rounded top. */
function copperRoof(c: Ctx, x: number, y: number, w: number, h: number): void {
    for (let row = 0; row < h; row++) {
        const inset = Math.round((1 - Math.sqrt(1 - ((h - row) / h) ** 2)) * (w / 2 - 2));
        R(c, x + inset, y - h + row, w - inset * 2, 1, row % 3 === 0 ? '#5aa898' : '#4a9484');
    }
    R(c, x, y - 1, w, 1.5, '#2f6a60');
    R(c, x + w / 2 - 4, y - h, 3, 1, '#9ad8c8');
}

/** Bubbles going up from (x, y): a few, each its own pace. */
function bubbles(c: Ctx, x: number, y: number, t: number, n = 3, height = 14): void {
    for (let k = 0; k < n; k++) {
        const rise = (t * 6 + k * (height / n)) % height;
        R(c, x + Math.sin(t * 2 + k * 2) * 1, y - rise, 1.5, 1.5, `rgba(220,245,255,${(0.85 - rise / height / 1.2).toFixed(2)})`);
    }
}

/** The library as a hall of stone under a copper dome, shelves of books behind two windows, a book on the door. 48 by 48. */
export function library(c: Ctx, x: number, y: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(20,30,40,.25)');
    stone(c, x + 3, y + 18, 42, 28);
    copperRoof(c, x + 1, y + 19, 46, 12);
    // Columns at the corners.
    for (const cx of [3, 42]) {
        R(c, x + cx, y + 18, 3, 28, STONE_L);
        R(c, x + cx + 2, y + 18, 1, 28, STONE_S);
    }
    for (const wx of [7, 30]) {
        R(c, x + wx - 1, y + 22, 13, 15, LINE);
        R(c, x + wx, y + 23, 11, 13, '#3a2a20');
        for (let row = 0; row < 3; row++)
            for (let k = 0; k < 5; k++) {
                const col = ['#c0503a', '#3f8fb0', '#e0b84a', '#3d7f63', '#a070e0'][(row + k + wx) % 5] ?? '#c0503a';
                R(c, x + wx + 0.5 + k * 2.1, y + 23.5 + row * 4.2, 1.6, 3.4, col);
            }
        if (L) L.push([x + wx, y + 23, 11, 13, LIT]);
    }
    door(c, x + 20, y + 33, 8, 12);
    // An open book carved over the door.
    R(c, x + 19, y + 27, 10, 4, STONE_S);
    R(c, x + 20, y + 27.5, 3.5, 3, '#fff8e8');
    R(c, x + 24.5, y + 27.5, 3.5, 3, '#fff8e8');
}

/** The generator as a water turbine: a stone housing with a propeller that turns while docker runs, and a lamp per environment. 40 by 34. */
export function generator(c: Ctx, x: number, y: number, look: GeneratorLook, t: number, L: Lights): void {
    R(c, x + 1, y + 32, 38, 2, 'rgba(20,30,40,.25)');
    stone(c, x + 2, y + 12, 36, 21);
    // The turbine: a brass ring with blades that turn.
    R(c, x + 4, y + 1, 16, 16, BRASS_D);
    R(c, x + 5, y + 2, 14, 14, '#1f4a60');
    const a = look.running ? t * 4 : 0.4;
    for (let k = 0; k < 3; k++) {
        const ang = a + (k * Math.PI * 2) / 3;
        for (let r = 1; r < 6; r++) R(c, x + 11.5 + Math.cos(ang) * r, y + 8.5 + Math.sin(ang) * r, 1.5, 1.5, BRASS_L);
    }
    R(c, x + 11, y + 8, 2, 2, BRASS);
    if (look.running) bubbles(c, x + 20, y + 4, t, 3, 10);
    door(c, x + 6, y + 22, 7, 10);
    R(c, x + 17, y + 20, 19, 9, LINE);
    look.lamps.slice(0, 8).forEach((col, i) => {
        const off = look.busy && Math.floor(t * 4 + i) % 2 === 0;
        R(c, x + 18.5 + (i % 4) * 4.5, y + 21.5 + Math.floor(i / 4) * 4, 2.5, 2.5, off ? '#3a4458' : col);
    });
    if (look.running && L) L.push([x + 5, y + 2, 14, 14, '#7fd6ff']);
}

/** The clock tower: a tower of stone with a ship's clock in a brass frame and a bell on top that swings when it rings. 32 by 66. */
export function clockTower(c: Ctx, x: number, y: number, now: Date, ringing: boolean, t: number, L: Lights): void {
    R(c, x + 2, y + 63, 30, 3, 'rgba(20,30,40,.25)');
    stone(c, x + 8, y + 22, 16, 42);
    R(c, x + 4, y + 58, 24, 6, STONE_S);
    R(c, x + 4, y + 58, 24, 1, STONE_L);
    for (let row = 28; row < 58; row += 6) R(c, x + 8, y + row, 16, 0.5, STONE_S);
    door(c, x + 13, y + 52, 6, 11);
    // The clock: a brass ring with a cream face and hands at the real time.
    R(c, x + 7, y + 33, 18, 16, BRASS_D);
    R(c, x + 8, y + 32, 16, 18, BRASS_D);
    R(c, x + 8, y + 34, 16, 14, BRASS);
    R(c, x + 9.5, y + 35, 13, 12, '#fff4dc');
    const cx = x + 15.5,
        cy = y + 40.5;
    for (const [dx, dy] of [
        [0, -5],
        [5, 0],
        [0, 5],
        [-5, 0],
    ] as const)
        R(c, cx + dx, cy + dy, 1, 1, LINE);
    const hand = (turns: number, len: number): void => {
        const ang = turns * Math.PI * 2 - Math.PI / 2;
        for (let r = 0; r <= len; r += 0.5) R(c, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 1, 1, LINE);
    };
    const minutes = now.getMinutes() + now.getSeconds() / 60;
    hand(((now.getHours() % 12) + minutes / 60) / 12, 3);
    hand(minutes / 60, 4.5);
    // The bell house: an open arch under a shell roof, the bell swinging while it rings.
    R(c, x + 6, y + 10, 20, 12, STONE_S);
    R(c, x + 9, y + 12, 14, 10, '#1f4a60');
    if (L) L.push([x + 9, y + 12, 14, 10, '#9ad7ff']);
    const swing = ringing ? Math.round(Math.sin(t * 8) * 2) : 0;
    R(c, x + 13 + swing, y + 13, 6, 6, BRASS);
    R(c, x + 12 + swing, y + 18, 8, 1.5, BRASS_D);
    R(c, x + 14 + swing, y + 13.5, 1.5, 3, BRASS_L);
    R(c, x + 15.5 + swing, y + 19.5, 1, 1, LINE);
    R(c, x + 4, y + 8, 24, 3, '#e0503a');
    R(c, x + 7, y + 5, 18, 3, '#e0503a');
    R(c, x + 11, y + 2, 10, 3, '#e0503a');
    R(c, x + 14, y, 4, 2, '#e0503a');
    for (let k = 0; k < 4; k++) R(c, x + 8 + k * 5, y + 3 + (k === 0 || k === 3 ? 3 : 0), 0.75, k === 0 || k === 3 ? 4 : 7, '#b03a28');
    if (ringing) bubbles(c, x + 16, y - 1, t, 4, 10);
}

/** The mayor's house: a big conch shell to live in, with a flag and a notice board of shells. 44 by 46. */
export function mayorHouse(c: Ctx, x: number, y: number, notes: number, L: Lights): void {
    R(c, x + 2, y + 43, 42, 3, 'rgba(20,30,40,.25)');
    // The conch: a big spiral, pink inside, cream outside, lying on its side.
    R(c, x + 3, y + 20, 38, 24, '#f4dcc0');
    R(c, x + 6, y + 14, 30, 6, '#f4dcc0');
    R(c, x + 12, y + 9, 18, 5, '#f4dcc0');
    R(c, x + 18, y + 6, 8, 3, '#f4dcc0');
    R(c, x + 3, y + 40, 38, 4, '#d8b898');
    R(c, x + 39, y + 20, 2, 24, '#c8a888');
    for (let k = 0; k < 4; k++) R(c, x + 8 + k * 2, y + 14 + k * 3, 26 - k * 4, 0.75, '#d8b898');
    for (const [sx, sy] of [
        [6, 18],
        [14, 10],
        [26, 9],
        [36, 18],
    ] as const)
        R(c, x + sx, y + sy, 2, 2, '#c8a888');
    // The opening as the door, pink and glowing.
    R(c, x + 17, y + 30, 11, 14, '#f08aa0');
    R(c, x + 18, y + 28, 9, 2, '#f08aa0');
    R(c, x + 19, y + 31, 7, 13, '#ffb8c4');
    door(c, x + 20, y + 33, 5, 11);
    porthole(c, x + 7, y + 25, L);
    porthole(c, x + 32, y + 25, L);
    // A flag on a mast.
    R(c, x + 36, y + 2, 1, 16, BRASS_D);
    R(c, x + 37, y + 2, 7, 5, '#3d86c6');
    R(c, x + 38, y + 3, 2, 2, '#ffffff');
    // The notice board: a shell per note, at most six.
    R(c, x + 4, y + 32, 11, 9, '#8a5a3b');
    R(c, x + 5, y + 33, 9, 7, '#c8a070');
    for (let i = 0; i < Math.min(notes, 6); i++) R(c, x + 5.5 + (i % 3) * 3, y + 33.5 + Math.floor(i / 3) * 3.3, 2, 2, '#fff4e8');
    if (notes > 0 && L) L.push([x + 5, y + 33, 9, 7, LIT]);
}

/** The crystal museum: a stone hall with three glass jars for the newest crystals. 48 by 48. */
export function museum(c: Ctx, x: number, y: number, crystals: Crystal[], t: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(20,30,40,.25)');
    stone(c, x + 3, y + 18, 42, 28);
    // A pediment with a pearl in it.
    R(c, x + 1, y + 15, 46, 4, STONE_L);
    R(c, x + 6, y + 11, 36, 4, STONE);
    R(c, x + 14, y + 7, 20, 4, STONE);
    R(c, x + 22, y + 8, 4, 4, '#f4f0ff');
    R(c, x + 22.5, y + 8.5, 1.5, 1.5, '#ffffff');
    for (let i = 0; i < 3; i++) {
        const bx = x + 7 + i * 12.5;
        R(c, bx - 1, y + 20, 10, 21, LINE);
        R(c, bx, y + 21, 8, 16, '#1f4a60');
        R(c, bx, y + 37, 8, 3, BRASS);
        R(c, bx + 1, y + 20, 6, 1, BRASS);
        const gem = crystals[i];
        if (gem) {
            R(c, bx, y + 21, 8, 16, 'rgba(127,214,255,.15)');
            c.save();
            c.beginPath();
            c.rect(bx, y + 21, 8, 16);
            c.clip();
            crystal(c, bx + 4, y + 37, gem, t);
            c.restore();
            if (L) L.push([bx + 1, y + 23, 6, 13]);
        }
        R(c, bx + 0.5, y + 21.5, 0.5, 10, 'rgba(255,255,255,.3)');
    }
}

/** The laboratory: a glass dome on stone with a tank beside it that bubbles while a helper tests. 40 by 36. */
export function laboratory(c: Ctx, x: number, y: number, t: number, L: Lights, busy = false): void {
    R(c, x + 1, y + 34, 38, 2, 'rgba(20,30,40,.25)');
    stone(c, x + 2, y + 18, 30, 17, '#3fc0a0');
    for (let row = 0; row < 12; row++) {
        const half = Math.round(Math.sqrt(1 - ((11 - row) / 12) ** 2) * 12);
        R(c, x + 17 - half, y + 6 + row, half * 2, 1, row % 4 === 0 ? '#2f7090' : GLASS);
    }
    R(c, x + 11, y + 8, 4, 2, 'rgba(255,255,255,.45)');
    if (L) L.push([x + 7, y + 8, 20, 10, '#bfe8ff']);
    door(c, x + 13, y + 25, 7, 9);
    porthole(c, x + 4, y + 22, L);
    porthole(c, x + 25, y + 22, L);
    R(c, x + 32, y + 16, 8, 19, BRASS_D);
    R(c, x + 33, y + 18, 6, 16, '#1f4a60');
    R(c, x + 33, y + 22, 6, 12, busy ? '#5fd49a' : '#3d7a5c');
    if (busy) {
        bubbles(c, x + 35, y + 33, t, 3, 11);
        if (L) L.push([x + 33, y + 22, 6, 12, '#5fd49a']);
    }
}

/** The barn as an old upturned boat on the farm: a wooden hull with a door cut in it. 52 by 44 (drawn twice as big). */
export function barn(c: Ctx, x: number, y: number): void {
    R(c, x + 1, y + 42, 50, 2, 'rgba(20,30,40,.25)');
    // The hull, keel up: planks in rows, wider at the bottom.
    for (let row = 0; row < 36; row++) {
        const half = Math.round(10 + Math.sqrt(row / 36) * 15);
        R(c, x + 26 - half, y + 7 + row, half * 2, 1, row % 5 === 0 ? '#6a4628' : row % 2 ? '#8a5a3b' : '#9a6a44');
    }
    R(c, x + 16, y + 5, 20, 2, '#5a3d26');
    R(c, x + 25, y + 2, 2, 5, '#5a3d26');
    for (const [bx, by] of [
        [8, 30],
        [40, 28],
        [14, 20],
    ] as const)
        R(c, x + bx, y + by, 2, 1.5, '#e8e2d0');
    // A door with a lantern over it.
    R(c, x + 18, y + 24, 16, 19, LINE);
    R(c, x + 19, y + 25, 14, 18, '#c8a070');
    R(c, x + 25.75, y + 25, 0.5, 18, '#8a5a3b');
    R(c, x + 24, y + 20, 4, 3, BRASS);
    R(c, x + 25, y + 21, 2, 1, LIT);
}

/** The boat as a yellow submarine between the town and the island: a fin, portholes and a turning propeller. */
export function boat(c: Ctx, x: number, y: number, t: number): void {
    const bob = Math.round(Math.sin(t * 2));
    y += bob;
    R(c, x + 6, y + 15 - bob, 20, 1.5, 'rgba(20,30,40,.3)');
    const p = Math.floor(t * 10) % 2;
    R(c, x + 1, y + 6 - p, 2, 3 + p * 2, BRASS_D);
    R(c, x + 3, y + 7, 3, 2, BRASS_D);
    R(c, x + 6, y + 4, 20, 9, '#f0c030');
    R(c, x + 26, y + 5, 3, 7, '#f0c030');
    R(c, x + 29, y + 6.5, 1, 4, '#f0c030');
    R(c, x + 6, y + 4, 20, 1, '#ffe080');
    R(c, x + 6, y + 11, 23, 2, '#c09018');
    R(c, x + 13, y, 7, 4, '#f0c030');
    R(c, x + 16, y - 3, 1, 3, BRASS_D);
    R(c, x + 16, y - 3, 3, 1, BRASS_D);
    for (const px of [10, 16, 22]) {
        R(c, x + px, y + 6, 3, 3, BRASS_D);
        R(c, x + px + 0.5, y + 6.5, 2, 2, GLASS);
    }
    bubbles(c, x + 2, y + 4, t, 2, 8);
}

/** The lighthouse: a tower of stone with a glowing pearl on top that sweeps a wide beam through the water while the VPN is on. */
export function lighthouse(c: Ctx, x: number, y: number, t: number, L: Lights, lit = true): void {
    // A rock with coral at its foot.
    R(c, x + 6, y + 34, 36, 12, '#6a7a80');
    R(c, x + 10, y + 30, 28, 4, '#7e9096');
    R(c, x + 10, y + 30, 26, 1, '#a8bcc0');
    R(c, x + 38, y + 34, 4, 12, '#4a5a60');
    for (const [cx, col] of [
        [8, '#f08aa0'],
        [36, '#f0a040'],
        [14, '#a070e0'],
    ] as const) {
        R(c, x + cx, y + 40, 2, 5, col);
        R(c, x + cx - 1.5, y + 41, 1.5, 2, col);
    }
    // The tower: white and red in bands, narrower at the top.
    for (let row = 0; row < 22; row++) {
        const half = 3 + Math.floor(row / 8);
        const band = Math.floor(row / 5) % 2 === 1;
        R(c, x + 24 - half, y + 8 + row, half, 1, band ? '#e0503a' : STONE_L);
        R(c, x + 24, y + 8 + row, half, 1, band ? '#b03a28' : STONE_S);
    }
    door(c, x + 22, y + 23, 4, 7);
    // The lamp house with a pearl.
    R(c, x + 16, y + 6, 16, 2.5, BRASS_D);
    R(c, x + 18, y - 1, 12, 7, BRASS_D);
    R(c, x + 19, y, 10, 5, lit ? '#e8f8ff' : '#3a4458');
    R(c, x + 22, y + 1, 4, 3, lit ? '#ffffff' : '#5a6a7a');
    R(c, x + 18, y - 4, 12, 3, '#e0503a');
    R(c, x + 21, y - 6, 6, 2, '#e0503a');
    if (!lit) return;
    if (L) L.push([x + 19, y, 10, 5, '#e8f8ff']);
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
            `rgba(210,245,255,${(0.4 * (1 - f)).toFixed(2)})`,
        );
    }
    R(c, x + 16, y - 3, 16, 11, 'rgba(210,245,255,.18)');
}

/** A market booth on the island: a sail for a canopy, baskets of shells and fish, a flag of sea weed per app. 32 by 30. */
export function booth(c: Ctx, x: number, y: number, pennants: string[], t: number, broken = false, look: BoothLook = 'fruit'): void {
    const accent = ['#e0503a', '#3d86c6', '#3fc0a0', '#a070e0', '#e0b84a'][Math.abs(look.length * 7 + look.charCodeAt(0)) % 5] ?? '#e0503a';
    R(c, x + 1, y + 28, 30, 2, 'rgba(20,30,40,.25)');
    R(c, x + 2, y + 8, 2, 20, '#7a5a3a');
    R(c, x + 28, y + 8, 2, 20, '#7a5a3a');
    R(c, x + 1, y + 18, 30, 10, '#9a6a44');
    R(c, x + 1, y + 18, 30, 1.5, '#b4825a');
    for (let k = 0; k < 30; k += 5) R(c, x + 1 + k, y + 19.5, 0.5, 8.5, '#7a5434');
    for (const [bx, w, fill] of [
        [5, 7, '#f4e6d8'],
        [13, 6, '#9ab8d0'],
        [21, 7, '#f08aa0'],
    ] as const) {
        R(c, x + bx, y + 14, w, 4, '#c8a070');
        R(c, x + bx + 1, y + 13, w - 2, 1.5, fill);
        R(c, x + bx + 2, y + 12.5, 1, 1, fill);
    }
    // The sail: cream with stripes in the booth's colour, sagging a little.
    R(c, x, y + 3, 32, 5, '#f4ecd8');
    R(c, x + 2, y + 8, 28, 1, '#f4ecd8');
    for (let k = 2; k < 32; k += 8) R(c, x + k, y + 3, 4, 6, accent);
    R(c, x, y + 3, 32, 0.5, '#ffffff');
    pennants.forEach((color, i) => {
        const px = x + 4 + i * 8,
            wave = Math.round(Math.sin(t * 2 + i));
        R(c, px, y - 4, 1, 7, '#7a5a3a');
        R(c, px + 1 + wave * 0.5, y - 4, 1.5, 4, color);
        R(c, px + 2 + wave, y - 2, 1.5, 3, color);
    });
    if (broken) {
        // An environment answers with a server error: a red lamp and a stream of bubbles.
        if (Math.floor(t * 4) % 2 === 0) R(c, x + 14, y - 1, 4, 3, '#d23b2b');
        bubbles(c, x + 16, y - 2, t, 3, 10);
    }
}

const LOBBY = 14;
const FLOOR = 9;

/** An epic as a tower of stone floors (ADR 0032): a hall at the bottom, a floor per story, scaffolding for one still to do. */
export function flat(c: Ctx, x: number, ground: number, floors: FlatFloor[], look: FlatLook, t: number, L: Lights): void {
    const w = FLAT_W;
    R(c, x - 2, ground - 1, w + 4, 3, 'rgba(20,30,40,.25)');
    stone(c, x, ground - LOBBY, w, LOBBY);
    door(c, x + w / 2 - 4, ground - 11, 8, 11);
    porthole(c, x + 6, ground - 10, L);
    porthole(c, x + w - 11, ground - 10, L);
    const spots = look.windows === 3 ? [7, 22, 37] : [10, 34];
    floors.forEach((floor, i) => {
        const y = ground - LOBBY - (i + 1) * FLOOR;
        if (floor.stage === 'todo') {
            R(c, x + 3, y, 1.5, FLOOR, BRASS);
            R(c, x + w - 4.5, y, 1.5, FLOOR, BRASS);
            for (let k = 0; k < w - 8; k += 2) R(c, x + 4 + k, y + (k / (w - 8)) * FLOOR, 1, 1, BRASS_D);
            R(c, x + 3, y + FLOOR - 1, w - 6, 1, BRASS);
            return;
        }
        R(c, x + 1, y, w - 2, FLOOR, i % 2 ? STONE : '#efe4cf');
        R(c, x + 1, y, w - 2, 0.5, STONE_L);
        R(c, x + w - 3, y, 2, FLOOR, STONE_D);
        R(c, x + 1, y + FLOOR - 1, w - 2, 1, STAGE_COLOR[floor.stage]);
        for (const sx of spots) {
            R(c, x + sx - 0.5, y + 1.5, 5, 5, BRASS_D);
            R(c, x + sx, y + 2, 4, 4, floor.color ?? GLASS);
            R(c, x + sx + 0.75, y + 2.75, 2.5, 2.5, GLASS);
            R(c, x + sx + 0.75, y + 2.75, 1, 0.75, 'rgba(255,255,255,.45)');
            if (L) L.push([x + sx + 0.75, y + 2.75, 2.5, 2.5]);
        }
        if (floor.blocked) {
            const bx = x + w - 20,
                by = y + FLOOR - 5;
            for (let k = 0; k < 18; k += 2) R(c, bx + k, by, 2, 1.5, k % 4 ? '#ffffff' : '#d23b2b');
        }
    });
    const open = floors.some(f => f.stage !== 'done');
    const roofY = ground - LOBBY - floors.length * FLOOR;
    if (open) {
        // A crane on top while stories are open, a block of stone hanging from it.
        R(c, x + 8, roofY - 13, 2, 13, BRASS);
        R(c, x + 8, roofY - 13, 30, 2, BRASS);
        R(c, x + 34, roofY - 11, 0.5, 6, LINE);
        R(c, x + 32, roofY - 5, 5, 3, STONE_S);
    } else {
        // Done: a shell roof in the trim colour, and bubbles from a pipe.
        R(c, x + 4, roofY - 4, w - 8, 4, look.trim);
        R(c, x + 10, roofY - 7, w - 20, 3, look.trim);
        R(c, x + 18, roofY - 9, w - 36, 2, look.trim);
        for (let k = 8; k < w - 8; k += 6) R(c, x + k, roofY - 5, 0.75, 5, 'rgba(0,0,0,.2)');
        bubbles(c, x + w - 10, roofY - 6, t, 2, 10);
    }
}

// ---------- your private projects ----------

/** A windmill as a water wheel: a stone mill with a wheel of paddles that the current turns. */
function waterWheel(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 6, y + 45, 38, 3, 'rgba(20,30,40,.25)');
    stone(c, x + 16, y + 22, 22, 24);
    copperRoof(c, x + 14, y + 23, 26, 8);
    door(c, x + 24, y + 35, 7, 10);
    porthole(c, x + 30, y + 26, L);
    // The wheel on the left side: a ring and paddles that turn.
    const cx = x + 13,
        cy = y + 30;
    for (let k = 0; k < 8; k++) {
        const ang = t * 0.8 + (k * Math.PI) / 4;
        for (let r = 0; r < 11; r += 1) R(c, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 1, 1, '#7a5434');
        R(c, cx + Math.cos(ang) * 11 - 1.5, cy + Math.sin(ang) * 11 - 1.5, 3, 3, '#9a6a44');
    }
    R(c, cx - 1.5, cy - 1.5, 3, 3, BRASS);
}

/** A workshop as a forge on the sea floor: a stone smithy with a glowing hearth, an anvil and bubbles from the fire. */
function forge(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(20,30,40,.25)');
    stone(c, x + 4, y + 20, 40, 26);
    R(c, x + 2, y + 16, 44, 5, '#7a5434');
    R(c, x + 2, y + 16, 44, 1, '#9a6a44');
    R(c, x + 10, y + 26, 20, 20, LINE);
    R(c, x + 11, y + 27, 18, 19, '#3a2a20');
    const glow = 0.6 + Math.sin(t * 5) * 0.25;
    R(c, x + 13, y + 38, 14, 6, `rgba(255,140,60,${glow.toFixed(2)})`);
    R(c, x + 16, y + 40, 8, 3, '#ffd060');
    if (L) L.push([x + 13, y + 38, 14, 6, '#ffb050']);
    R(c, x + 32, y + 38, 9, 3, '#4a5a60');
    R(c, x + 34, y + 41, 5, 5, '#3a4a50');
    R(c, x + 34, y + 6, 5, 11, STONE_S);
    R(c, x + 33, y + 5, 7, 2, STONE_D);
    bubbles(c, x + 36, y + 4, t, 4, 14);
}

/** A treehouse in giant kelp: a round hut of woven reed high on a thick stalk, with a rope ladder. */
function kelpHouse(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 8, y + 45, 34, 3, 'rgba(20,30,40,.25)');
    const sway = Math.sin(t * 0.7) * 1;
    // Stalks and big leaves.
    for (const [sx, h, col] of [
        [12, 44, '#5a8a3a'],
        [24, 46, '#4a7a2a'],
        [36, 40, '#5a8a3a'],
    ] as const) {
        for (let k = 0; k < h; k++) R(c, x + sx + (Math.floor(k / 4) % 2 ? 0.75 : 0) + (k / h) * sway, y + 46 - k, 2, 1, col);
        for (let k = 6; k < h; k += 7) R(c, x + sx + 2 + (k / h) * sway, y + 45 - k, 4, 1.5, '#7aaa4a');
    }
    // The hut.
    R(c, x + 12, y + 14, 24, 14, '#c8a070');
    R(c, x + 10, y + 16, 28, 10, '#c8a070');
    for (let k = 0; k < 4; k++) R(c, x + 10, y + 16 + k * 3, 28, 0.5, '#a07a4a');
    R(c, x + 12, y + 8, 24, 6, '#3d7f63');
    R(c, x + 16, y + 5, 16, 3, '#3d7f63');
    R(c, x + 12, y + 13, 24, 1, '#2f6a50');
    R(c, x + 21, y + 18, 6, 8, '#5a3d26');
    porthole(c, x + 13, y + 18, L);
    porthole(c, x + 30, y + 18, L);
    // A rope ladder down.
    R(c, x + 22, y + 28, 0.5, 18, '#d8c8a0');
    R(c, x + 26, y + 28, 0.5, 18, '#d8c8a0');
    for (let k = 30; k < 46; k += 3) R(c, x + 22, y + k, 4.5, 0.5, '#d8c8a0');
}

/** A Victorian house as a coral castle: towers of pink and orange coral with pointed tops and lit windows. */
function coralCastle(c: Ctx, x: number, y: number, _t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(20,30,40,.25)');
    const pink = '#f08aa0',
        pinkD = '#c05a70',
        orange = '#f0a040';
    R(c, x + 10, y + 24, 28, 22, pink);
    R(c, x + 10, y + 24, 28, 1.5, '#ffb8c4');
    R(c, x + 36, y + 24, 2, 22, pinkD);
    for (const [tx, h, col] of [
        [4, 32, orange],
        [36, 28, orange],
        [20, 38, pink],
    ] as const) {
        R(c, x + tx, y + 46 - h, 8, h, col);
        R(c, x + tx + 6.5, y + 46 - h, 1.5, h, 'rgba(0,0,0,.15)');
        R(c, x + tx + 1, y + 46 - h - 3, 6, 3, col);
        R(c, x + tx + 2.5, y + 46 - h - 6, 3, 3, col);
        R(c, x + tx + 3.5, y + 46 - h - 8, 1, 2, '#ffd25a');
        R(c, x + tx + 2.5, y + 46 - h + 4, 3, 4, LINE);
        R(c, x + tx + 3, y + 46 - h + 4.5, 2, 3, LIT);
        if (L) L.push([x + tx + 3, y + 46 - h + 4.5, 2, 3, LIT]);
    }
    for (let k = 0; k < 8; k++) R(c, x + 11 + ((k * 11) % 26), y + 27 + ((k * 7) % 16), 1, 1, '#ffd8e0');
    door(c, x + 21, y + 36, 6, 10);
}

/** A gothic chapel as a sunken temple: columns of old stone, a broken pediment, sea weed growing over it. */
function temple(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(20,30,40,.25)');
    R(c, x + 4, y + 41, 40, 5, '#b0a488');
    R(c, x + 4, y + 41, 40, 1, '#d0c4a8');
    R(c, x + 6, y + 19, 36, 4, '#c8bc9c');
    R(c, x + 10, y + 13, 28, 6, '#c8bc9c');
    R(c, x + 16, y + 9, 12, 4, '#c8bc9c');
    R(c, x + 30, y + 13, 6, 2, '#1f4a60');
    R(c, x + 10, y + 13, 28, 1, '#e0d6bc');
    for (const cx of [8, 16, 28, 36]) {
        R(c, x + cx, y + 23, 4, 18, '#d8ceb2');
        R(c, x + cx + 3, y + 23, 1, 18, '#a89c80');
        R(c, x + cx - 0.5, y + 23, 5, 1.5, '#e8e0c8');
    }
    R(c, x + 20, y + 27, 8, 14, '#1f3a50');
    R(c, x + 23, y + 30, 2, 2, '#9ae8ff');
    if (L) L.push([x + 20, y + 27, 8, 14, '#9ae8ff']);
    const sway = Math.sin(t * 0.8);
    for (const [sx, h] of [
        [9, 12],
        [37, 9],
    ] as const)
        for (let k = 0; k < h; k++) R(c, x + sx + (k / h) * sway, y + 23 + k, 1, 1, '#4a8a3a');
}

export function drawProjectBuilding(c: Ctx, x: number, y: number, building: Building, t: number, L: Lights): void {
    if (building === 'workshop') forge(c, x, y, t, L);
    else if (building === 'treehouse') kelpHouse(c, x, y, t, L);
    else if (building === 'victorian') coralCastle(c, x, y, t, L);
    else if (building === 'chapel') temple(c, x, y, t, L);
    else waterWheel(c, x, y, t, L);
}

// ---------- people ----------

/** A helper or a colleague as a diver: a round brass helmet with a window, a suit in their colour, flippers. */
export function person(c: Ctx, x: number, y: number, body: string, hat: string, opt: PersonOptions = {}): void {
    x = Math.round(x) - 3;
    y = Math.round(y);
    R(c, x, y + 11, 7, 1, 'rgba(20,30,40,.25)');
    if (opt.pack) {
        // An air tank on the back, coloured by how full the helper's memory is.
        const pack = { light: '#4f8fd0', heavy: '#f0c040', full: '#d23b2b' }[opt.pack];
        R(c, x - 2, y + 3, 3, 7, LINE);
        R(c, x - 1.5, y + 3.5, 2, 6, pack);
        R(c, x - 1.5, y + 3.5, 0.75, 6, 'rgba(255,255,255,.35)');
    }
    // The helmet: brass, round, with a glass window and the hat colour as a band round it.
    R(c, x + 0.5, y, 6, 5, BRASS);
    R(c, x, y + 1, 7, 3, BRASS);
    R(c, x + 0.5, y + 4, 6, 1, hat);
    R(c, x + 1.5, y + 1, 4, 2.5, BRASS_D);
    R(c, x + 2, y + 1.5, 3, 1.75, '#9ad8e8');
    R(c, x + 2.25, y + 1.75, 1, 0.5, 'rgba(255,255,255,.6)');
    R(c, x + 1, y, 2, 0.75, BRASS_L);
    // The suit in their colour, darker on the right.
    R(c, x, y + 5, 7, 4, body);
    R(c, x + 5.5, y + 5, 1.5, 4, 'rgba(0,0,0,.18)');
    R(c, x + 1, y + 5, 5, 0.75, 'rgba(255,255,255,.25)');
    R(c, x - 0.5, y + 5.5, 1, 3.5, body);
    if (opt.wave === undefined) R(c, x + 6.5, y + 5.5, 1, 3.5, body);
    else if (opt.wave) {
        R(c, x + 7, y + 4, 1, 2.5, body);
        R(c, x + 7.5, y + 1.5, 1.5, 2.5, body);
    } else R(c, x + 6.5, y + 1.5, 1, 5, body);
    if (opt.sweat !== undefined) {
        // Its air runs low: a stream of bubbles from the helmet.
        bubbles(c, x + 6, y, opt.sweat, 3, 7);
    }
    // Legs with flippers.
    const step = opt.step ? 1 : 0;
    R(c, x + 1, y + 9, 2, 2 - step, '#2a3a44');
    R(c, x + 4, y + 9, 2, 1 + step, '#2a3a44');
    R(c, x + 0.5, y + 10.5 - step, 3, 0.75, '#e0b84a');
    R(c, x + 3.5, y + 9.5 + step, 3, 0.75, '#e0b84a');
    if (opt.clip) {
        // A slate to write on under water.
        R(c, x + 6, y + 5, 3, 4, '#5a4a3a');
        R(c, x + 6.5, y + 5.5, 2, 3, '#e8e2d0');
    }
    if (opt.hammer !== undefined) {
        const up = opt.hammer;
        R(c, x + 7, y + (up ? 1 : 5), 1, 4, '#5a3d26');
        R(c, x + 6, y + (up ? 0 : 4), 3, 2, '#8a9ab0');
    }
    if (opt.brush !== undefined) {
        const bx = x + 8 + Math.round(opt.brush * 7);
        R(c, x + 6.5, y + 3, bx - x - 6, 1, '#8a5a3b');
        R(c, bx + 1, y + 2, 4, 1.5, '#e0b84a');
    }
}

/** The mayor: a diver in blue with a golden helmet band and a shell on the chest. */
export function mayor(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#3d86c6', '#f0c040');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px + 2.5, py + 6, 2, 2, '#f4e6d8');
    R(c, px + 3, py + 6, 0.5, 2, '#d8b8a0');
    if (Math.sin(t * 0.7) > 0.9) bubbles(c, px + 4, py, t, 2, 6);
}

/** The postman: a diver in red with a satchel, and a letter in a bottle while there is mail. */
export function postman(c: Ctx, x: number, y: number, step: number, carrying: boolean): void {
    person(c, x, y, '#d23b2b', '#d23b2b', { step });
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px - 2, py + 7, 3.5, 3.5, '#8a5a3b');
    R(c, px - 2, py + 7, 3.5, 0.75, '#a07a50');
    if (carrying) {
        R(c, px + 6.5, py + 6.5, 3, 2, 'rgba(150,220,200,.8)');
        R(c, px + 9.5, py + 7, 1, 1, '#8a5a3b');
        R(c, px + 7, py + 7, 1.5, 1, '#fff8e8');
    }
}

/** The foreman of a tower: a diver in orange with a yellow band and a rolled-up plan. */
export function foreman(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#e8742a', '#f2c230');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    const tap = Math.sin(t * 1.5) > 0.7 ? -0.5 : 0;
    R(c, px + 6, py + 5.5 + tap, 3, 3, '#5a4a3a');
    R(c, px + 6.5, py + 6 + tap, 2, 2, '#e8e2d0');
}

/** A bundle's site manager: a diver in blue with a white band, ticking a slate. */
export function siteManager(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#2f5d9e', '#f4f4f0');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px + 5.5, py + 5, 3, 4, '#5a4a3a');
    R(c, px + 6, py + 5.5, 2, 3, '#e8e2d0');
    if (Math.sin(t * 1.3) > 0.6) R(c, px + 6.5, py + 6.5, 1, 0.5, '#2f5d9e');
}

/** The tester you asked, asleep at the door: slow, big bubbles float up instead of z's. */
export function dozingTester(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#3c5fa8', '#2a3550');
    R(c, x - 3, y + 9, 3, 2, '#5a4a3a');
    const k = (t * 0.4) % 1;
    const a = (1 - k).toFixed(2);
    R(c, x + 4 + Math.sin(k * 6) * 1, y - 1 - k * 8, 2, 2, `rgba(220,245,255,${a})`);
    R(c, x + 4.5 + Math.sin(k * 6) * 1, y - 0.5 - k * 8, 0.75, 0.75, `rgba(255,255,255,${a})`);
}

// ---------- sea creatures ----------

type Shape = 'seal' | 'octopus' | 'slug' | 'puffer' | 'clown' | 'turtle' | 'crab' | 'jelly' | 'manatee' | 'narwhal' | 'eel' | 'seahorse';

/** Each kind of pet or farm animal as a creature of the sea: its shape and colours. */
const CREATURE: Record<Species, { shape: Shape; body: string; dark: string; spot: string }> = {
    dog: { shape: 'seal', body: '#9a8a7a', dark: '#6a5a4a', spot: '#c8b8a8' },
    cat: { shape: 'octopus', body: '#a060c0', dark: '#6a3a8a', spot: '#d8a8f0' },
    rabbit: { shape: 'slug', body: '#a070e0', dark: '#f0a040', spot: '#ffffff' },
    chicken: { shape: 'puffer', body: '#f0c840', dark: '#b88a1c', spot: '#fff0b0' },
    parrot: { shape: 'clown', body: '#ff7a2a', dark: '#2a2a2a', spot: '#ffffff' },
    turtle: { shape: 'turtle', body: '#7ab06a', dark: '#4a7a3a', spot: '#a8d090' },
    guineaPig: { shape: 'crab', body: '#e0603a', dark: '#f0d8c0', spot: '#c8a888' },
    sheep: { shape: 'jelly', body: '#e8d8f8', dark: '#b8a0e0', spot: '#ffffff' },
    cow: { shape: 'manatee', body: '#a0a8b0', dark: '#6a7278', spot: '#c8d0d6' },
    pig: { shape: 'octopus', body: '#f08aa0', dark: '#c05a70', spot: '#ffd0da' },
    goat: { shape: 'narwhal', body: '#c8ccd4', dark: '#8a909a', spot: '#f4f0e0' },
    alpaca: { shape: 'eel', body: '#8aa040', dark: '#5a6a28', spot: '#d8e080' },
    horse: { shape: 'seahorse', body: '#f0a040', dark: '#b06a1c', spot: '#ffd080' },
};

/**
 * A pull request as a creature of the sea, 14 by 10 like the village's animals, the head on the right. Lying
 * down is resting on the sand with its eyes shut; grazing is nibbling at the bottom; sick is green and dizzy.
 */
export function animal(c: Ctx, sp: Species, x: number, y: number, o: AnimalOptions = {}): void {
    x = Math.round(x);
    y = Math.round(y);
    const k = CREATURE[sp] ?? CREATURE.dog;
    c.save();
    if (o.flip) {
        c.translate(x * 2 + 14, 0);
        c.scale(-1, 1);
    }
    const b = o.lie ? 2 : 0,
        g = o.graze ? 1.5 : 0,
        st = o.step ? 1 : 0,
        wag = o.lie ? 0 : o.wag ? 1 : 0;
    const body = o.sick ? mix(k.body, '#7ac060', 0.45) : k.body;
    R(c, x + 1, y + 10, 12, 1, 'rgba(20,30,40,.25)');
    const eye = (ex: number, ey: number): void => {
        if (o.lie) R(c, ex, ey + 0.5, 1.5, 0.5, LINE);
        else {
            R(c, ex, ey, 1.5, 1.5, '#ffffff');
            R(c, ex + 0.75, ey + 0.5, 0.75, 0.75, LINE);
        }
    };
    switch (k.shape) {
        case 'seal':
        case 'manatee': {
            const big = k.shape === 'manatee' ? 1 : 0;
            R(c, x + 1, y + 4 + b - big, 11, 5 + big, body);
            R(c, x + 9, y + 3 + b + g - big, 5, 4 + big, body);
            R(c, x + 1, y + 4 + b - big, 11, 1, k.spot);
            R(c, x + 1, y + 8 + b, 11, 1, k.dark);
            R(c, x - 1, y + 6 + b + wag, 3, 2, k.dark);
            R(c, x + 4 + st, y + 8 + b, 3, 1.5, k.dark);
            R(c, x + 13, y + 5 + b + g, 1, 1, LINE);
            if (k.shape === 'seal') {
                R(c, x + 13.5, y + 5.5 + b + g, 1, 0.5, '#e8e2d0');
                R(c, x + 13.5, y + 6.5 + b + g, 1, 0.5, '#e8e2d0');
            }
            eye(x + 11, y + 4 + b + g - big);
            break;
        }
        case 'narwhal': {
            R(c, x + 1, y + 4 + b, 11, 5, body);
            R(c, x + 9, y + 3 + b + g, 4, 5, body);
            R(c, x + 1, y + 4 + b, 11, 1, k.spot);
            for (const [sx, sy] of [
                [3, 6],
                [6, 5],
                [8, 7],
            ] as const)
                R(c, x + sx, y + sy + b, 1, 1, k.dark);
            R(c, x - 1, y + 4 + b + wag, 2, 2, k.dark);
            R(c, x - 1, y + 7 + b - wag, 2, 2, k.dark);
            R(c, x + 13, y + 4.5 + b + g, 3, 0.75, k.spot);
            eye(x + 10.5, y + 4.5 + b + g);
            break;
        }
        case 'eel': {
            for (let i = 0; i < 12; i++)
                R(c, x + i, y + 5 + b + Math.round(Math.sin(i * 0.9 + st * 1.5) * 1.5), 1.5, 2.5, i % 3 ? body : k.dark);
            R(c, x + 10, y + 3 + b + g, 4, 3.5, body);
            R(c, x + 11, y + 5.5 + b + g, 3, 0.75, k.dark);
            for (let i = 1; i < 11; i += 2) R(c, x + i, y + 5 + b + Math.round(Math.sin(i * 0.9 + st * 1.5) * 1.5), 1, 0.5, k.spot);
            eye(x + 11.5, y + 3.5 + b + g);
            break;
        }
        case 'clown':
        case 'puffer': {
            const round = k.shape === 'puffer';
            R(c, x + 3, y + 3 + b - (round ? 1 : 0), 9, round ? 7 : 5, body);
            R(c, x + 4, y + 2 + b - (round ? 1 : 0), 7, 1, body);
            R(c, x + 4, y + 8 + b + (round ? 0 : -1), 7, 1, body);
            R(c, x + 4, y + 2 + b - (round ? 1 : 0), 6, 1, k.spot);
            if (round) {
                for (const [sx, sy] of [
                    [4, 4],
                    [7, 3],
                    [5, 7],
                    [9, 6],
                ] as const)
                    R(c, x + sx, y + sy + b, 1, 1, k.dark);
            } else
                for (const sx of [5, 9]) {
                    R(c, x + sx, y + 3 + b, 1.5, 5, k.spot);
                    R(c, x + sx - 0.5, y + 3 + b, 0.5, 5, k.dark);
                }
            R(c, x, y + 4 + b + wag, 3, 2, body);
            R(c, x, y + 6 + b - wag, 3, 2, body);
            R(c, x + 7, y + 7 + b + st, 2, 1.5, k.dark);
            eye(x + 10, y + 4 + b + g - (round ? 1 : 0));
            R(c, x + 12, y + 6 + b + g, 0.75, 0.75, LINE);
            break;
        }
        case 'turtle': {
            R(c, x + 2, y + 3 + b, 9, 5, k.dark);
            R(c, x + 3, y + 2 + b, 7, 1, k.dark);
            for (const [sx, sy] of [
                [3, 4],
                [6, 3],
                [8, 5],
                [5, 6],
            ] as const)
                R(c, x + sx, y + sy + b, 2, 1.5, k.spot);
            R(c, x + 10, y + 4 + b + g, 4, 3, body);
            R(c, x + 2 + st, y + 8 + b, 3, 1.5, body);
            R(c, x + 8 - st, y + 8 + b, 3, 1.5, body);
            R(c, x, y + 6 + b + wag * 0.5, 2, 1, body);
            eye(x + 12, y + 4.5 + b + g);
            break;
        }
        case 'crab': {
            // A hermit crab: a spiral shell on its back, legs and two claws in front.
            R(c, x + 1, y + 2 + b, 8, 7, k.dark);
            R(c, x + 2, y + 1 + b, 6, 1, k.dark);
            R(c, x + 3, y + 3 + b, 4, 4, k.spot);
            R(c, x + 4, y + 4 + b, 2, 2, k.dark);
            R(c, x + 9, y + 5 + b + g, 4, 3, body);
            for (let i = 0; i < 3; i++) R(c, x + 8 + i * 1.5, y + 8 + b + (i % 2 ? st : 0), 0.75, 2, body);
            R(c, x + 12, y + 3 + b + g - wag, 2.5, 2, body);
            R(c, x + 10, y + 3.5 + b + g, 0.5, 1.5, LINE);
            R(c, x + 11.5, y + 3.5 + b + g, 0.5, 1.5, LINE);
            if (!o.lie) {
                R(c, x + 9.75, y + 3 + b + g, 1, 1, LINE);
                R(c, x + 11.25, y + 3 + b + g, 1, 1, LINE);
            }
            break;
        }
        case 'jelly': {
            // A jellyfish: a soft bell and trailing tentacles, bobbing.
            const bob = o.lie ? 2 : Math.round(st * 1);
            R(c, x + 3, y + 1 + bob, 8, 4, body);
            R(c, x + 4, y + bob, 6, 1, body);
            R(c, x + 4, y + 1 + bob, 3, 1, k.spot);
            R(c, x + 3, y + 4 + bob, 8, 1, k.dark);
            for (let i = 0; i < 4; i++) R(c, x + 4 + i * 2 + (i % 2 ? wag * 0.5 : 0), y + 5 + bob, 0.75, o.lie ? 2 : 4, k.dark);
            if (!o.lie) {
                R(c, x + 8, y + 2 + bob, 0.75, 0.75, LINE);
                R(c, x + 9.5, y + 2 + bob, 0.75, 0.75, LINE);
            }
            break;
        }
        case 'octopus': {
            R(c, x + 5, y + 1 + b + g, 7, 6, body);
            R(c, x + 6, y + b + g, 5, 1, body);
            R(c, x + 6, y + 1 + b + g, 2, 1, k.spot);
            for (let i = 0; i < 4; i++) {
                const tx = x + 3 + i * 2.5;
                R(c, tx, y + 7 + b, 1.5, 2 + ((i + st) % 2), body);
                R(c, tx - 0.5 + ((i + st) % 2), y + 9 + b, 1.5, 0.75, body);
            }
            R(c, x + 2, y + 6 + b + wag, 3, 1.5, body);
            eye(x + 7, y + 3 + b + g);
            eye(x + 10, y + 3 + b + g);
            break;
        }
        case 'slug': {
            // A sea slug: low and bright, with a frill of orange along its back and two feelers.
            R(c, x + 1, y + 6 + b, 12, 3, body);
            R(c, x + 2, y + 5 + b, 10, 1, body);
            for (let i = 0; i < 5; i++) R(c, x + 2 + i * 2, y + 3 + b + ((i + st) % 2), 1.5, 2, k.dark);
            R(c, x + 1, y + 8 + b, 12, 0.75, k.spot);
            R(c, x + 11, y + 2 + b + g, 0.75, 3, k.dark);
            R(c, x + 12.5, y + 2 + b + g, 0.75, 3, k.dark);
            break;
        }
        case 'seahorse': {
            // A seahorse, upright: a curled tail, a round belly, a long snout.
            R(c, x + 6, y + 1 + b + g, 4, 3, body);
            R(c, x + 10, y + 2 + b + g, 3, 1.5, body);
            R(c, x + 5, y + 4 + b, 4, 4, body);
            R(c, x + 5, y + 4 + b, 1, 4, k.spot);
            R(c, x + 6, y + 8 + b, 2, 1.5, body);
            R(c, x + 4, y + 9 + b, 2, 1, body);
            R(c, x + 4, y + 8 + b, 1, 1, body);
            R(c, x + 8, y + b + g, 1, 1, k.dark);
            R(c, x + 3.5 - wag * 0.5, y + 4 + b, 1.5, 3, k.dark);
            for (let i = 0; i < 3; i++) R(c, x + 8.5, y + 4.5 + b + i * 1.2, 0.75, 0.5, k.dark);
            eye(x + 8, y + 1.5 + b + g);
            break;
        }
    }
    if (o.sick && Math.floor(Date.now() / 300) % 2 === 0) {
        R(c, x + 6, y + b, 1, 1, '#a8e080');
        R(c, x + 8, y - 1 + b, 1, 1, '#a8e080');
    }
    c.restore();
}

/** A pet's kennel as a little grotto of rock, 14 by 12: a dark opening and coral on top in the roof colour. */
export function kennel(c: Ctx, x: number, y: number, roof = '#e0783a', occupant?: (c: Ctx) => void): void {
    R(c, x + 1, y + 12, 13, 1.5, 'rgba(20,30,40,.25)');
    R(c, x + 1, y + 3, 12, 9, '#7e9096');
    R(c, x + 2, y + 2, 10, 1, '#7e9096');
    R(c, x + 1, y + 3, 12, 1, '#a8bcc0');
    R(c, x + 12, y + 3, 1, 9, '#4a5a60');
    R(c, x + 3, y, 2, 2, roof);
    R(c, x + 6, y + 0.5, 3, 1.5, roof);
    R(c, x + 10, y, 1.5, 2, roof);
    R(c, x + 4, y + 5, 6, 7, '#1f3a4a');
    R(c, x + 5, y + 4, 4, 1, '#1f3a4a');
    if (occupant) {
        c.save();
        c.beginPath();
        c.rect(x + 4, y + 5, 6, 7);
        c.clip();
        occupant(c);
        c.restore();
    }
}

/** A pack's big kennel as a rock with two grottos, one above the other, 14 by 24 (ADR 0078). */
export function bigKennel(
    c: Ctx,
    x: number,
    y: number,
    roof: string,
    occupants: ((c: Ctx, dx: number, dy: number) => void)[],
    more = false,
): void {
    R(c, x + 1, y + 24, 13, 1.5, 'rgba(20,30,40,.25)');
    R(c, x + 1, y + 3, 12, 21, '#7e9096');
    R(c, x + 1, y + 3, 12, 1, '#a8bcc0');
    R(c, x + 12, y + 3, 1, 21, '#4a5a60');
    R(c, x, y + 13, 14, 1.5, '#6a7a80');
    R(c, x + 3, y, 2, 3, roof);
    R(c, x + 6, y + 0.5, 3, 2.5, roof);
    R(c, x + 10, y, 1.5, 3, roof);
    const doors: [number, number, number][] = [
        [x + 4, y + 6, 6],
        [x + 4, y + 17, 7],
    ];
    doors.forEach(([dx, dy, h], i) => {
        R(c, dx, dy, 6, h, '#1f3a4a');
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
        R(c, x + 10, y - 3, 5, 4, '#5a4a3a');
        R(c, x + 11, y - 2, 3, 0.75, '#e8e2d0');
        R(c, x + 12, y - 3, 0.75, 3, '#e8e2d0');
    }
}

/** The lamp post beside a house: a stalk of kelp holding a glowing pearl, capped in the resident's colour. */
export function lamp(c: Ctx, lx: number, ly: number, col: string, state: LampState, t: number, L: Lights): void {
    const waiting = state === 'waiting';
    const on = state === 'working' || (waiting && Math.floor(t * 2) % 2 === 0);
    const glass = on ? (waiting ? '#ff9a6a' : '#b8f0ff') : '#4a6a78';
    if (on) {
        R(c, lx - 4, ly - 2, 16, 13, 'rgba(184,240,255,.2)');
        R(c, lx - 2, ly, 12, 9, 'rgba(184,240,255,.28)');
    }
    for (let k = 0; k < 28; k++) R(c, lx + 3 + (Math.floor(k / 4) % 2 ? 0.5 : 0), ly + 8 + k, 1.5, 1, '#4a7a3a');
    for (let k = 4; k < 26; k += 7) R(c, lx + 4.5, ly + 8 + k, 2, 1, '#6a9a4a');
    R(c, lx + 1, ly + 35, 6, 2, '#6a7a80');
    R(c, lx + 1, ly + 1, 6, 1.5, col);
    R(c, lx + 2, ly, 4, 1, col);
    R(c, lx + 1, ly + 2.5, 6, 5, BRASS_D);
    R(c, lx + 1.5, ly + 3, 5, 4, glass);
    R(c, lx + 2, ly + 3.5, 1.5, 1, 'rgba(255,255,255,.6)');
    R(c, lx + 3, ly + 7.5, 2, 1, BRASS_D);
    if (on && L) L.push([lx + 1.5, ly + 3, 5, 4, glass]);
}

// ---------- bundles ----------

/** A bundle's site hut as a diving bell of planks on stilts, with a round window and a lamp. */
export function siteHut(c: Ctx, x: number, y: number): void {
    const W = 40,
        H = 24,
        top = y - H;
    R(c, x + 1, y - 1, W - 2, 1, 'rgba(20,30,40,.25)');
    R(c, x + 3, y - 4, 3, 4, '#5a3d26');
    R(c, x + W - 6, y - 4, 3, 4, '#5a3d26');
    R(c, x, top + 2, W, H - 6, '#9a6a44');
    for (let i = 4; i < H - 6; i += 3) R(c, x, top + 2 + i, W, 0.5, '#7a5434');
    R(c, x - 1, top, W + 2, 2.5, '#3d7f63');
    R(c, x - 1, top, W + 2, 0.5, '#5aa57a');
    R(c, x, y - 7, W, 1.5, '#e0503a');
    porthole(c, x + 6, top + 6, null);
    porthole(c, x + 16, top + 6, null);
    door(c, x + 28, top + 6, 7, 12);
    R(c, x + 34, top - 4, 1, 4, BRASS_D);
    R(c, x + 33, top - 6, 3, 2.5, LIT);
}

/** A finished bundle's memorial: an anchor on a stone plinth, a brass plaque in front. */
export function memorial(c: Ctx, x: number, y: number): void {
    const W = 16;
    R(c, x + 1, y - 1, W - 2, 1, 'rgba(20,30,40,.25)');
    R(c, x, y - 4, W, 3, STONE_S);
    R(c, x, y - 4, W, 1, STONE_L);
    R(c, x + 5, y - 3.5, 6, 1.5, BRASS);
    const a = '#4a5a60';
    R(c, x + 7, y - 17, 2, 13, a);
    R(c, x + 6, y - 19, 4, 2, a);
    R(c, x + 6.5, y - 18.5, 3, 1, '#c3d2d2');
    R(c, x + 4, y - 15, 8, 1.5, a);
    R(c, x + 3, y - 8, 10, 1.5, a);
    R(c, x + 2, y - 10, 1.5, 3, a);
    R(c, x + 12.5, y - 10, 1.5, 3, a);
    R(c, x + 7, y - 17, 0.5, 13, '#8a9aa0');
}

// ---------- small things ----------

/** A moving van as a little cargo submarine with a box on its back. 34 by 20. */
export function movingVan(c: Ctx, x: number, y: number, t: number, L: Lights, driving = false): void {
    R(c, x + 1, y + 18, 33, 2, 'rgba(20,30,40,.25)');
    const bob = driving ? Math.round(Math.sin(t * 3)) : 0;
    y += bob;
    R(c, x + 1, y + 8, 31, 9, '#3d86c6');
    R(c, x + 3, y + 7, 27, 1, '#3d86c6');
    R(c, x + 1, y + 8, 31, 1, '#7ab8e8');
    R(c, x + 1, y + 15, 31, 2, '#2a5a90');
    R(c, x + 32, y + 10, 2, 5, '#3d86c6');
    R(c, x + 24, y + 9, 5, 5, BRASS_D);
    R(c, x + 25, y + 10, 3, 3, GLASS);
    // The cargo box on its back, open while it waits.
    R(c, x + 3, y, 18, 8, '#c8a070');
    R(c, x + 3, y, 18, 1, '#e0c090');
    R(c, x + 11.75, y, 0.5, 8, '#8a5a3b');
    if (!driving) {
        R(c, x + 5, y - 2, 5, 3, '#e0b84a');
        R(c, x + 14, y - 1, 4, 2, '#f08aa0');
    }
    const spin = Math.floor(t * (driving ? 8 : 0)) % 2;
    R(c, x - 2, y + 9 + spin, 3, 5 - spin * 2, BRASS_D);
    R(c, x + 33, y + 11, 1.5, 2, LIT);
    if (L) L.push([x + 33, y + 11, 1.5, 2]);
    if (driving) bubbles(c, x - 2, y + 10, t, 3, 8);
}

/** A mailbox as a big shell on a post; a red starfish clings to it while a letter is unread. */
export function mailbox(c: Ctx, x: number, y: number, flagUp: boolean, t: number): void {
    R(c, x + 1, y + 13, 7, 1, 'rgba(20,30,40,.25)');
    R(c, x + 3, y + 6, 2, 8, '#7a5a3a');
    R(c, x, y + 1, 8, 5, '#f4dcc0');
    R(c, x + 1, y, 6, 1, '#f4dcc0');
    for (let k = 1; k < 8; k += 2) R(c, x + k, y + 1, 0.5, 5, '#d8b898');
    R(c, x + 2, y + 3.5, 4, 1, LINE);
    if (flagUp) {
        const wiggle = Math.floor(t * 2) % 2 ? 0.5 : 0;
        R(c, x + 6, y - 2 + wiggle, 1, 3, '#e0503a');
        R(c, x + 5, y - 1 + wiggle, 3, 1, '#e0503a');
    }
}

/** A sparrow as a little fish: hanging near the sand or nibbling at it, or darting off with its tail flicking. */
export function bird(c: Ctx, x: number, y: number, pose: 'stand' | 'peck' | 'wingsUp' | 'wingsDown', facing: 1 | -1): void {
    const swimming = pose === 'wingsUp' || pose === 'wingsDown';
    const hy = pose === 'peck' ? y - 2 : y - 3.5;
    if (!swimming) R(c, x - 2.5, y + 0.5, 5, 0.5, 'rgba(20,30,40,.2)');
    R(c, x - 2, hy, 4, 2.5, '#5ab0e0');
    R(c, x - 2, hy, 4, 0.75, '#a8e0ff');
    R(c, x - 2, hy + 2, 4, 0.5, '#2a7ab0');
    const tail = facing === 1 ? x - 3.5 : x + 2;
    const flick = pose === 'wingsUp' ? -0.5 : 0;
    R(c, tail, hy + flick, 1.5, 2.5, '#f0c040');
    R(c, x + (facing === 1 ? 0.75 : -1.75), hy + 0.5, 1, 1, LINE);
}

/** Weeds round a house nobody touched: sea weed on the sand, then barnacles on the walls, then kelp up to the roof. */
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
        R(c, tx, ty - 3, 0.75, 3, '#4a8a3a');
        R(c, tx + 1.5, ty - 4, 0.75, 4, '#5aa04a');
        R(c, tx + 3, ty - 2.5, 0.75, 2.5, '#4a8a3a');
    }
    if (level >= 2)
        for (let i = 0; i < 7; i++) {
            const bx = x + 6 + rnd() * 36,
                by = y + 30 + rnd() * 12;
            R(c, bx, by, 1.5, 1.5, '#e8e2d0');
            R(c, bx + 0.5, by + 0.5, 0.5, 0.5, '#8a8a7a');
        }
    if (level === 3)
        for (const wx of [x + 4, x + 42]) {
            for (let k = 0; k < 18; k++)
                R(c, wx + Math.sin(k * 0.7 + seed) * 1.5, y + 44 - k * 1.5, 1.5, 1.5, k % 3 ? '#4a7a2a' : '#7aaa4a');
        }
}

/** A heap of sea weed and shells washed up for the sweeper. */
export function leafPile(c: Ctx, x: number, y: number, size: 1 | 2 | 3): void {
    const w = 4 + size * 3,
        h = 1 + size;
    R(c, x - w / 2, y, w, 0.5, 'rgba(20,30,40,.2)');
    for (let row = 0; row < h; row++) {
        const rw = w - row * 2.5;
        if (rw <= 0) break;
        R(c, x - rw / 2, y - row - 1, rw, 1, row % 2 ? '#4a7a2a' : '#6a9a3a');
    }
    for (let i = 0; i < 2 + size * 2; i++)
        R(c, x - w / 2 + ((i * 37) % 10) / (10 / w), y - 1 - (i % h), 1, 0.5, i % 2 ? '#f4e6d8' : '#f08aa0');
}

/** The sweeper's broom as a rake for the sand. */
export function broom(c: Ctx, x: number, y: number, swish: number): void {
    const foot = x + 5 + swish * 2;
    for (let i = 0; i <= 8; i++) R(c, x + ((foot - x) * i) / 8, y + i, 1, 1, '#8a5a3b');
    R(c, foot - 2.5, y + 8.5, 6, 1, '#8a9ab0');
    for (let k = 0; k < 6; k += 1.5) R(c, foot - 2.5 + k, y + 9.5, 0.5, 1, '#8a9ab0');
    R(c, foot - 3, y + 10, 1, 0.5, 'rgba(220,245,255,.6)');
}

/** A food bowl as a half shell: full of little shrimp, emptier as it gets hungry, bubbles when it is long empty. 7 by 3. */
export function foodBowl(c: Ctx, x: number, y: number, hunger: 0 | 1 | 2 | 3, t = 0): void {
    R(c, x, y + 3, 7, 0.5, 'rgba(20,30,40,.2)');
    R(c, x, y + 1, 7, 2, '#f4dcc0');
    R(c, x + 1, y + 3, 5, 0.5, '#d8b898');
    const n = [4, 2, 0, 0][hunger] ?? 0;
    for (let i = 0; i < n; i++) R(c, x + 1 + i * 1.4, y + 0.5 + (i % 2) * 0.5, 1, 0.75, '#ff8a6a');
    if (hunger === 3 && Math.sin(t * 6) > 0) {
        R(c, x + 2, y - 1.5, 1, 1, 'rgba(220,245,255,.8)');
        R(c, x + 5, y - 2.5, 1, 1, 'rgba(220,245,255,.8)');
    }
}

/** A board beside the barn with a tally of the creatures inside: strokes scratched on a plank. 22 by 19. */
export function barnTally(c: Ctx, x: number, y: number, count: number): void {
    R(c, x + 10, y + 13, 2, 6, '#5a3d26');
    R(c, x, y, 22, 14, '#5a3d26');
    R(c, x + 1, y + 1, 20, 12, '#c8a070');
    const shown = Math.min(count, 20);
    for (let i = 0; i < shown; i++) {
        const group = Math.floor(i / 5);
        const gx = x + 3 + (group % 2) * 9,
            gy = y + 3 + Math.floor(group / 2) * 5;
        if (i % 5 < 4) R(c, gx + (i % 5) * 2, gy, 1, 4, '#3a2a20');
        else for (let k = 0; k < 8; k++) R(c, gx - 1 + k, gy + 3 - Math.floor(k / 3), 1, 1, '#3a2a20');
    }
    R(c, x + 18, y + 1, 2, 2, '#e8e2d0');
}

/** The newspaper as a message in a bottle lying on the sand. 7 by 4. */
export function newspaper(c: Ctx, x: number, y: number): void {
    R(c, x + 0.5, y + 3.5, 7, 1, 'rgba(20,30,40,.2)');
    R(c, x, y + 0.5, 5.5, 3, 'rgba(120,200,170,.85)');
    R(c, x + 5.5, y + 1, 1.5, 2, 'rgba(120,200,170,.85)');
    R(c, x + 7, y + 1.25, 0.75, 1.5, '#8a5a3b');
    R(c, x + 1, y + 1.25, 3.5, 1.5, '#fff8e8');
    R(c, x + 0.5, y + 0.75, 4, 0.5, 'rgba(255,255,255,.6)');
}

/** A lead between a helper and a creature: a rope. */
export function lead(c: Ctx, x0: number, y0: number, x1: number, y1: number): void {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
        const f = i / n;
        R(c, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * 3, 0.75, 0.75, i % 2 ? '#d8c8a0' : '#b8a878');
    }
}

/** A plot for sale: a wooden sign on a post, a buoy tied to it. */
export function forSale(c: Ctx, x: number, y: number): void {
    R(c, x + 53, y + 30, 2, 16, '#7a5a3a');
    R(c, x + 48, y + 26, 12, 8, '#5a3d26');
    R(c, x + 49, y + 27, 10, 6, '#c8a070');
    R(c, x + 50, y + 29, 8, 1, '#3a2a20');
    R(c, x + 50, y + 31, 5, 1, '#3a2a20');
    R(c, x + 58, y + 20, 0.5, 6, '#d8c8a0');
    R(c, x + 56.5, y + 17, 4, 3, '#e0503a');
    R(c, x + 56.5, y + 18, 4, 0.75, '#ffffff');
}

/** A signpost that fell over: a broken oar in the sand. */
export function fallenSignpost(c: Ctx, x: number, y: number): void {
    R(c, x, y + 4, 16, 1.5, 'rgba(20,30,40,.2)');
    R(c, x, y + 2, 11, 1.5, '#8a5a3b');
    R(c, x + 10, y, 6, 4, '#a07a50');
    R(c, x + 10, y, 6, 0.75, '#c8a070');
    R(c, x + 2, y + 1, 1, 1, '#4a8a3a');
}

/** A pole for the bunting: a mast with a glass float on top. */
export function partyPole(c: Ctx, x: number, y: number): void {
    R(c, x - 1, y, 4, 1, 'rgba(20,30,40,.2)');
    R(c, x, y - 22, 2, 22, '#7a5a3a');
    R(c, x, y - 22, 0.5, 22, '#a07a50');
    R(c, x - 1, y - 25, 4, 3, 'rgba(120,200,170,.9)');
    R(c, x - 0.5, y - 24.5, 1, 1, 'rgba(255,255,255,.7)');
}

/** A decoration for a merged pull request, in a 16 pixel cell: one of the sea's own kinds, the same per look. */
export function decoration(c: Ctx, x: number, y: number, look: DecorationLook, t: number, L: Lights): void {
    let h = 0;
    for (const ch of look) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    R(c, x + 2, y + 14, 12, 2, 'rgba(20,30,40,.2)');
    switch (h % 6) {
        case 0: {
            // A treasure chest, ajar, gold glinting.
            R(c, x + 3, y + 8, 10, 7, '#8a5a3b');
            R(c, x + 3, y + 8, 10, 1, '#a07a50');
            R(c, x + 3, y + 5, 10, 3, '#7a4a2a');
            R(c, x + 4, y + 7.5, 8, 1, '#f0c040');
            R(c, x + 7, y + 10, 2, 2, BRASS);
            if (Math.sin(t * 2 + x) > 0.7) R(c, x + 10, y + 7, 1, 1, '#ffffff');
            break;
        }
        case 1: {
            // An amphora with a starfish on it.
            R(c, x + 5, y + 5, 6, 9, '#c0704a');
            R(c, x + 6, y + 3, 4, 2, '#c0704a');
            R(c, x + 5, y + 5, 1.5, 9, '#e09070');
            R(c, x + 4, y + 6, 1, 3, '#a05a3a');
            R(c, x + 11, y + 6, 1, 3, '#a05a3a');
            R(c, x + 8, y + 9, 1, 3, '#f0a040');
            R(c, x + 7, y + 10, 3, 1, '#f0a040');
            break;
        }
        case 2: {
            // An open oyster with a glowing pearl.
            R(c, x + 3, y + 10, 10, 4, '#8a9ab0');
            R(c, x + 3, y + 5, 10, 4, '#a8b6c8');
            R(c, x + 4, y + 9, 8, 2, '#f4e8f0');
            R(c, x + 7, y + 9, 2.5, 2, '#ffffff');
            if (L) L.push([x + 7, y + 9, 2.5, 2, '#fff8ff']);
            break;
        }
        case 3: {
            // A glowing anemone that pulses.
            const on = Math.floor(t * 2 + x) % 2 === 0;
            R(c, x + 5, y + 10, 6, 5, '#a070e0');
            for (let k = 0; k < 5; k++) R(c, x + 4.5 + k * 1.6, y + 5 + (k % 2), 1, 5, on ? '#e0a8ff' : '#b080e0');
            if (on && L) L.push([x + 4, y + 5, 8, 5, '#e0a8ff']);
            break;
        }
        case 4: {
            // A little wreck: half a rowing boat in the sand.
            R(c, x + 2, y + 10, 12, 4, '#8a5a3b');
            R(c, x + 3, y + 9, 10, 1, '#a07a50');
            R(c, x + 7, y + 3, 1, 7, '#6a4a2a');
            R(c, x + 8, y + 4, 4, 3, '#e8e0c8');
            break;
        }
        default: {
            // A flag on a buoy.
            R(c, x + 5, y + 10, 6, 4, ['#3d86c6', '#d23b2b', '#3fc0a0', '#e0503a'][h % 4] ?? '#3d86c6');
            R(c, x + 5, y + 11.5, 6, 1, '#ffffff');
            R(c, x + 7.5, y + 3, 1, 7, '#7a5a3a');
            R(c, x + 8.5, y + 3, 5, 3, ['#f0c040', '#ffffff', '#f08aa0', '#3fc0a0'][h % 4] ?? '#f0c040');
        }
    }
}

// ---------- the water over everything ----------

/**
 * The water over the town: a blue-green wash, a little deeper at the bottom, and shafts of light from the surface
 * that sway slowly. Drawn over the view, under the night.
 */
export function water(c: Ctx, w: number, h: number, t: number): void {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(40,150,190,.14)');
    g.addColorStop(1, 'rgba(10,60,120,.24)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let k = 0; k < 5; k++) {
        const sway = Math.sin(t * 0.25 + k * 1.7) * 40;
        const x0 = ((k + 0.5) / 5) * w * 1.2 - w * 0.15 + sway;
        const width = 50 + (k % 3) * 30;
        const ray = c.createLinearGradient(0, 0, 0, h * 0.85);
        ray.addColorStop(0, 'rgba(220,255,250,.10)');
        ray.addColorStop(1, 'rgba(220,255,250,0)');
        c.fillStyle = ray;
        c.beginPath();
        c.moveTo(x0, 0);
        c.lineTo(x0 + width, 0);
        c.lineTo(x0 + width + h * 0.35, h * 0.85);
        c.lineTo(x0 + h * 0.35 - width * 0.5, h * 0.85);
        c.closePath();
        c.fill();
    }
}

/**
 * After a deploy the island gets the sun breaking through instead of a rainbow: bright shafts of light fanning
 * down over it, and a school of little fish swimming round in the light.
 */
export function rainbow(c: Ctx, cx: number, cy: number, radius: number, alpha: number): void {
    const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = still ? 0 : Date.now() / 1000;
    for (let k = -3; k <= 3; k++) {
        const spread = k * 0.16 + Math.sin(now * 0.4 + k) * 0.02;
        const len = radius * 1.4;
        const top = cy - radius * 1.1;
        c.globalAlpha = alpha * (0.7 - Math.abs(k) * 0.12);
        c.fillStyle = 'rgba(255,250,200,.55)';
        c.beginPath();
        c.moveTo(cx + k * 6, top);
        c.lineTo(cx + k * 6 + 5, top);
        c.lineTo(cx + Math.sin(spread) * len + 9, top + Math.cos(spread) * len);
        c.lineTo(cx + Math.sin(spread) * len - 9, top + Math.cos(spread) * len);
        c.closePath();
        c.fill();
    }
    c.globalAlpha = Math.min(1, alpha * 2);
    // The school: fish in a loose ring that goes round, each turned the way it swims.
    for (let i = 0; i < 14; i++) {
        const a = now * 0.5 + (i / 14) * Math.PI * 2;
        const r = radius * (0.45 + (i % 3) * 0.08);
        const fx = cx + Math.cos(a) * r,
            fy = cy - radius * 0.2 + Math.sin(a) * r * 0.35;
        const dir = Math.sin(a) > 0 ? -1 : 1;
        R(c, fx - 2, fy, 4, 2, '#d8f0ff');
        R(c, fx - 2, fy, 4, 0.75, '#ffffff');
        R(c, dir === 1 ? fx - 3.5 : fx + 2, fy, 1.5, 2, '#a8d8f0');
        R(c, dir === 1 ? fx + 1 : fx - 1.5, fy + 0.5, 0.75, 0.75, LINE);
    }
    c.globalAlpha = 1;
}

// ---------- portraits ----------

let librarianUrl: string | null = null;

/** The librarian under the sea, for the library's details: her bun with a shell clip, glasses, pearls, a dress of scales, a book in her hands. */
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
        dress = '#2f9a9a',
        ink = '#2a2233';
    // The bun with a shell clip.
    R(c, 7, 0, 6, 3, hair);
    R(c, 8, 0, 3, 1, '#a8573a');
    R(c, 12, 0, 3, 2, '#f4dcc0');
    R(c, 12.5, 0, 0.5, 2, '#d8b898');
    R(c, 13.5, 0, 0.5, 2, '#d8b898');
    R(c, 5, 3, 10, 3, hair);
    R(c, 4.5, 5, 2, 6, hair);
    R(c, 13.5, 5, 2, 6, hair);
    R(c, 6, 5, 8, 7, skin);
    R(c, 13, 5, 1, 7, shade);
    R(c, 6, 5, 8, 1, hair);
    R(c, 7, 10, 1, 1, '#e8a090');
    R(c, 12, 10, 1, 1, '#e8a090');
    // Glasses.
    R(c, 6.5, 7, 3, 2.5, ink);
    R(c, 10.5, 7, 3, 2.5, ink);
    R(c, 7, 7.5, 2, 1.5, '#d8f4f4');
    R(c, 11, 7.5, 2, 1.5, '#d8f4f4');
    R(c, 9.5, 7.5, 1, 0.5, ink);
    R(c, 7.5, 8, 1, 1, ink);
    R(c, 11.5, 8, 1, 1, ink);
    R(c, 9, 11, 2, 0.5, '#b0604f');
    // A string of pearls.
    R(c, 9, 12, 2, 1, shade);
    for (let k = 0; k < 6; k++) R(c, 6 + k * 1.5, 13 + (k === 0 || k === 5 ? 0 : 0.5), 1, 1, '#fff8f0');
    // The dress, sea green with scales.
    R(c, 3, 14, 14, 8, dress);
    R(c, 15, 14, 2, 8, '#1f7070');
    for (let row = 0; row < 3; row++) for (let k = 0; k < 6; k++) R(c, 3.5 + k * 2.2 + (row % 2), 15 + row * 1.6, 1, 0.5, '#5ac8c0');
    // The book in her hands, a starfish on its cover.
    R(c, 4, 17, 12, 4, '#8a3a2a');
    R(c, 4.5, 17.5, 11, 3, '#b0503a');
    R(c, 9.75, 17.5, 0.5, 3, '#6a2a1a');
    R(c, 6.5, 18, 1, 2, '#f0a040');
    R(c, 6, 18.5, 2, 1, '#f0a040');
    R(c, 3, 19, 2, 2, skin);
    R(c, 15, 19, 2, 2, skin);
    // A bubble going up beside her.
    R(c, 17, 4, 1.5, 1.5, 'rgba(200,240,255,.8)');
    R(c, 17.5, 1.5, 1, 1, 'rgba(200,240,255,.7)');
    // The edge of a stone desk.
    R(c, 0, 21, 20, 1, '#6a96a6');
    librarianUrl = canvas.toDataURL();
    return librarianUrl;
}

let scientistUrl: string | null = null;

/** The scientist under the sea: a diving mask pushed up, a wetsuit with an orange stripe, a jar with a little glowing jellyfish. */
export function scientistImage(): string {
    if (scientistUrl) return scientistUrl;
    scientistUrl = portrait(c => {
        R(c, 3, 13, 14, 9, '#1f4a5a');
        R(c, 15, 13, 2, 9, '#163a48');
        R(c, 3, 14, 1.5, 8, '#f0a040');
        R(c, 15.5, 14, 1.5, 8, '#c07a20');
        R(c, 8, 13, 4, 1, '#163a48');
        scientistHead(c, '#9ad8e8', '#f0a040');
        // The jar with a jellyfish in it.
        R(c, 6.5, 14, 7, 1, BRASS);
        R(c, 7, 15, 6, 6, 'rgba(150,220,230,.55)');
        R(c, 8.5, 16, 3, 2, '#e0a8ff');
        R(c, 9, 15.5, 2, 0.5, '#e0a8ff');
        for (const x of [8.75, 9.75, 10.75]) R(c, x, 18, 0.5, 2, '#b080e0');
        R(c, 7.25, 15.5, 0.5, 4, 'rgba(255,255,255,.6)');
        scientistHands(c);
        R(c, 17, 5, 1.5, 1.5, 'rgba(200,240,255,.8)');
        R(c, 17.5, 2.5, 1, 1, 'rgba(200,240,255,.7)');
        R(c, 0, 21, 20, 1, '#6a96a6');
    });
    return scientistUrl;
}
