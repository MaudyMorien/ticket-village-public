// The cybercity theme: the same village drawn as a city of neon at night, wet streets that mirror the signs, towers
// of little flats with lit windows, a canal with neon in the water. Every function here stands in for the one of
// the same name in sprites.ts and draws in the same box, so layout, clicks and behaviour stay the same. Light
// comes from the signs, so the tops of things catch it.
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

const ASPHALT = '#1a1726';
const CONCRETE = '#3a3648';
const CONCRETE_L = '#56506a';
const CONCRETE_D = '#26222f';
const METAL = '#4a4f62';
const METAL_L = '#7a8098';
const METAL_D = '#2c2f3c';
const CYAN = '#3ae0f0';
const PINK = '#ff3ea5';
const AMBER = '#ffb040';
const LIT = '#ffe6a0';
/** The colour of each type: the neon on a tower's roof and round its door. */
const TYPE_NEON: Record<IssueType, string> = { story: CYAN, bug: '#c050ff', spike: '#50ff90' };
const NEONS = [CYAN, PINK, AMBER, '#c050ff', '#50ff90'];

// ---------- ground ----------

/**
 * One tile of the city, 16 by 16: wet asphalt with puddles that mirror the neon outside, plates of metal with
 * glowing seams inside the villages, streets with a lit kerb, a plaza with a grid of light, hydroponic beds in
 * the pens and a canal of dark water with neon in it.
 */
export function cyberTile(c: Ctx, px: number, py: number, t: TileKind, same: (dx: number, dy: number) => boolean, rnd: () => number): void {
    const T = 16;
    if (t === 'p' || t === 'k') {
        // A street: dark and wet, the kerb lit where it ends, a dash of paint now and then.
        R(c, px, py, T, T, '#221e30');
        for (let k = 0; k < 4; k++) R(c, px + rnd() * 15, py + rnd() * 15, 1, 0.5, '#2c2840');
        if (rnd() < 0.25) R(c, px + 3 + rnd() * 6, py + 3 + rnd() * 8, 4, 1.5, 'rgba(58,224,240,.12)');
        if (rnd() < 0.15) R(c, px + 7, py + 4 + rnd() * 6, 2, 3, '#4a4660');
        const kerb = (x: number, y: number, w: number, h: number): void => {
            R(c, x, y, w, h, '#5a5670');
            R(c, x + (w > h ? 0 : w / 2 - 0.25), y + (w > h ? h / 2 - 0.25 : 0), w > h ? w : 0.5, w > h ? 0.5 : h, 'rgba(58,224,240,.7)');
        };
        if (!same(0, -1)) kerb(px, py, T, 1.5);
        if (!same(0, 1)) kerb(px, py + T - 1.5, T, 1.5);
        if (!same(-1, 0)) kerb(px, py, 1.5, T);
        if (!same(1, 0)) kerb(px + T - 1.5, py, 1.5, T);
        return;
    }
    if (t === 'w') {
        // The canal: near black, with streaks of neon from the signs mirrored in it.
        R(c, px, py, T, T, '#0a0a1a');
        if (rnd() < 0.5) {
            const col = NEONS[Math.floor(rnd() * NEONS.length)] ?? CYAN;
            const sx = px + rnd() * 12,
                sy = py + rnd() * 13;
            c.globalAlpha = 0.35;
            R(c, sx, sy, 3 + rnd() * 3, 0.75, col);
            R(c, sx + 1, sy + 1.5, 2, 0.5, col);
            c.globalAlpha = 1;
        }
        return;
    }
    if (t === 's') {
        // The plaza: dark tiles with a grid of light that glows in pink and cyan.
        R(c, px, py, T, T, '#1e1a2c');
        const tx = Math.floor(px / T),
            ty = Math.floor(py / T);
        R(c, px, py, T, 0.5, (tx + ty) % 2 ? 'rgba(255,62,165,.45)' : 'rgba(58,224,240,.45)');
        R(c, px, py, 0.5, T, (tx + ty) % 2 ? 'rgba(58,224,240,.45)' : 'rgba(255,62,165,.45)');
        R(c, px + 7.5, py + 7.5, 1, 1, 'rgba(255,255,255,.25)');
        return;
    }
    if (t === 'd') {
        // The quay: concrete with a band of yellow and black along the water.
        R(c, px, py, T, T, CONCRETE);
        for (let k = 0; k < 4; k++) R(c, px + rnd() * 15, py + rnd() * 15, 1, 0.5, CONCRETE_L);
        const hazard = (x: number, y: number, w: number, h: number): void => {
            R(c, x, y, w, h, '#f0c030');
            const along = w > h;
            for (let k = 0; k < (along ? w : h); k += 3)
                R(c, along ? x + k : x, along ? y : y + k, along ? 1.5 : w, along ? h : 1.5, '#1a1726');
        };
        if (!same(0, -1)) hazard(px, py, T, 1.5);
        if (!same(0, 1)) hazard(px, py + T - 1.5, T, 1.5);
        if (!same(-1, 0)) hazard(px, py, 1.5, T);
        if (!same(1, 0)) hazard(px + T - 1.5, py, 1.5, T);
        return;
    }
    if (t === 'm' || t === 'i') {
        // Hydroponic beds: rows of bright green in dark trays, a strip of grow light between them.
        R(c, px, py, T, T, '#16231e');
        for (let row = 0; row < 4; row++) {
            const ry = py + 1 + row * 4;
            R(c, px, ry + 2.5, T, 0.5, 'rgba(255,62,165,.25)');
            for (let x = 1; x < T; x += 3) {
                R(c, px + x, ry + 0.5, 1.5, 2, rnd() < 0.5 ? '#2a6a40' : '#327a4a');
                if (rnd() < 0.4) R(c, px + x + 0.25, ry, 1, 0.75, '#5ac07a');
            }
        }
        return;
    }
    if (t === 'v') {
        // Plates of dark metal with seams that glow faintly cyan, a bolt at each corner.
        R(c, px, py, T, T, '#2a2738');
        R(c, px, py, T, 0.5, 'rgba(58,224,240,.28)');
        R(c, px, py, 0.5, T, 'rgba(58,224,240,.28)');
        R(c, px + 0.5, py + 0.5, T - 1, 0.5, '#36324a');
        for (const [bx, by] of [
            [1.5, 1.5],
            [13.5, 1.5],
            [1.5, 13.5],
            [13.5, 13.5],
        ] as const)
            R(c, px + bx, py + by, 1, 1, '#4a4660');
        if (rnd() < 0.08) {
            // A vent.
            R(c, px + 5, py + 5, 6, 6, '#1a1726');
            for (let k = 0; k < 6; k += 1.5) R(c, px + 5, py + 5 + k, 6, 0.5, '#36324a');
        }
        return;
    }
    // Wet asphalt with puddles that catch the neon, and the odd crack or manhole.
    R(c, px, py, T, T, ASPHALT);
    for (let k = 0; k < 5; k++) R(c, px + rnd() * 15.5, py + rnd() * 15.5, 0.5, 0.5, '#2a2638');
    if (rnd() < 0.12) {
        const col = NEONS[Math.floor(rnd() * NEONS.length)] ?? PINK;
        const sx = px + 2 + rnd() * 6,
            sy = py + 3 + rnd() * 8;
        const w = 4 + rnd() * 4;
        R(c, sx, sy, w, 2.5, '#12101c');
        R(c, sx + 1, sy - 0.5, w - 2, 3.5, '#12101c');
        c.globalAlpha = 0.5;
        R(c, sx + 1, sy + 0.5, w * 0.5, 0.5, col);
        R(c, sx + 2, sy + 1.5, w * 0.3, 0.5, col);
        c.globalAlpha = 1;
    }
    const thing = rnd();
    if (thing < 0.04) {
        // A manhole cover.
        const mx = px + 4 + rnd() * 5,
            my = py + 4 + rnd() * 5;
        R(c, mx, my, 6, 4, METAL_D);
        R(c, mx + 1, my - 0.5, 4, 5, METAL_D);
        R(c, mx + 1, my + 1, 4, 0.5, METAL);
        R(c, mx + 1, my + 2.5, 4, 0.5, METAL);
    } else if (thing < 0.1) {
        R(c, px + 2 + rnd() * 10, py + 2 + rnd() * 10, 3, 0.5, '#0e0c16');
    }
}

/** Where the village has hedges around your villages: a low concrete barrier with a strip of neon along the top. */
export function cyberWall(c: Ctx, x: number, y: number, w: number, h: number): void {
    R(c, x, y + h - 1, w, 1.5, 'rgba(0,0,0,.4)');
    R(c, x, y, w, h, CONCRETE);
    const along = w >= h;
    if (along) {
        R(c, x, y, w, 1, PINK);
        R(c, x, y - 0.5, w, 0.5, 'rgba(255,62,165,.4)');
        R(c, x, y + h - 1, w, 1, CONCRETE_D);
    } else {
        R(c, x + w / 2 - 0.5, y, 1, h, PINK);
        R(c, x + w - 1, y, 1, h, CONCRETE_D);
    }
}

/** A post of the low fences: a bollard with a ring of light; the rails are lit wire. */
export function cyberPost(c: Ctx, px: number, py: number): void {
    R(c, px, py, 3, 7, METAL);
    R(c, px, py, 1, 7, METAL_L);
    R(c, px + 2, py, 1, 7, METAL_D);
    R(c, px, py + 1, 3, 1, CYAN);
}

/** Crates stacked where the farm has hay bales, one tile, a light blinking on one. */
export function cyberBale(c: Ctx, px: number, py: number): void {
    R(c, px + 1, py + 13, 14, 2, 'rgba(0,0,0,.35)');
    R(c, px + 1, py + 7, 8, 7, '#3a5a6a');
    R(c, px + 1, py + 7, 8, 1, '#5a8090');
    R(c, px + 8, py + 4, 7, 10, '#5a3a6a');
    R(c, px + 8, py + 4, 7, 1, '#7a5a90');
    R(c, px + 2, py + 10, 6, 0.5, '#26404c');
    R(c, px + 9, py + 8, 5, 0.5, '#3c2648');
    R(c, px + 13, py + 5.5, 1, 1, '#50ff90');
}

/** A tank of glowing coolant where the shelter has its trough, 26 wide. */
export function cyberTrough(c: Ctx, x: number, y: number): void {
    R(c, x, y + 13, 26, 2, 'rgba(0,0,0,.35)');
    R(c, x + 1, y + 5, 24, 9, METAL_D);
    R(c, x + 2, y + 6, 22, 4, '#1a6a70');
    R(c, x + 2, y + 6, 22, 1, '#3ae0f0');
    R(c, x + 1, y + 5, 24, 0.5, METAL_L);
    for (let k = 3; k < 24; k += 5) R(c, x + 1 + k, y + 10.5, 1, 3, METAL);
}

/** A metal bench on the plaza with a strip of light under the seat, 28 wide. */
export function cyberBench(c: Ctx, bx: number, by: number): void {
    R(c, bx, by + 7, 28, 2, 'rgba(0,0,0,.35)');
    R(c, bx, by, 28, 3, METAL);
    R(c, bx, by, 28, 0.75, METAL_L);
    R(c, bx, by + 3, 28, 0.75, CYAN);
    R(c, bx + 2, by + 3.5, 2, 4, METAL_D);
    R(c, bx + 24, by + 3.5, 2, 4, METAL_D);
    R(c, bx, by - 5, 28, 2, METAL);
}

/** A planter on a corner of the plaza with a plant that glows. 12 wide. */
export function cyberTub(c: Ctx, fx: number, fy: number): void {
    R(c, fx + 1, fy + 7, 10, 5, METAL_D);
    R(c, fx + 1, fy + 7, 10, 1, METAL_L);
    R(c, fx + 1, fy + 10, 10, 0.5, PINK);
    for (const [dx, h, col] of [
        [3, 6, '#50ff90'],
        [5.5, 8, '#3ae0f0'],
        [8, 5, '#50ff90'],
    ] as const) {
        R(c, fx + dx, fy + 7 - h, 1, h, col);
        R(c, fx + dx - 1, fy + 7 - h, 1, 1, col);
        R(c, fx + dx + 1, fy + 8 - h, 1, 1, col);
    }
}

/** Your private village on a raised deck: a concrete wall with a lit edge, steps up to the gate lit at each tread. */
export function cyberTerrace(c: Ctx, x0: number, x1: number, top: number, edge: number, foot: number, sx: number, sw: number): void {
    R(c, x0, top, x1 - x0, edge - top, 'rgba(58,224,240,.04)');
    R(c, x0, edge, x1 - x0, foot - edge, CONCRETE);
    R(c, x0, edge, x1 - x0, 1, CYAN);
    R(c, x0, edge + 1, x1 - x0, 1, 'rgba(58,224,240,.3)');
    for (let x = x0 + 6; x < x1; x += 24) {
        R(c, x, edge + 4, 10, 6, '#1a1726');
        R(c, x + 1, edge + 5, 8, 4, NEONS[Math.floor(x / 24) % NEONS.length] ?? PINK);
        R(c, x + 2, edge + 6, 6, 2, '#1a1726');
    }
    R(c, x0, foot, x1 - x0, 2.5, 'rgba(0,0,0,.35)');
    R(c, sx - 3, edge - 4, sw + 6, foot - edge + 6, CONCRETE_D);
    for (let y = edge - 4; y < foot + 2; y += 3) {
        R(c, sx, y, sw, 3, METAL);
        R(c, sx, y, sw, 0.5, CYAN);
    }
}

// ---------- in place of trees ----------

/**
 * Where the woods are in the village: trees of light with glowing leaves, vending machines, neon signs on poles,
 * aerials with a blinking light and stacks of air conditioners. 16 by 16.
 */
export function tree(c: Ctx, x: number, y: number, _look?: TreeLook): void {
    const kind = Math.abs(Math.floor(x * 7 + y * 13)) % 5;
    R(c, x + 3, y + 14, 11, 2, 'rgba(0,0,0,.35)');
    if (kind === 0 || kind === 3) {
        // A tree of light: a metal trunk, a crown of glowing leaves.
        const col = kind === 0 ? PINK : CYAN;
        const dim = kind === 0 ? '#a02a70' : '#1a8a98';
        R(c, x + 7, y + 8, 2, 7, METAL);
        R(c, x + 7, y + 8, 0.5, 7, METAL_L);
        R(c, x + 2, y + 2, 12, 7, dim);
        R(c, x + 4, y, 8, 10, dim);
        R(c, x + 3, y + 2, 10, 5, col);
        R(c, x + 5, y + 1, 6, 7, col);
        R(c, x + 5, y + 2, 3, 2, '#ffffff');
        return;
    }
    if (kind === 1) {
        // A vending machine, lit up, rows of cans behind the glass.
        R(c, x + 3, y + 1, 10, 14, '#d8303a');
        R(c, x + 3, y + 1, 10, 1, '#ff6a6a');
        R(c, x + 4, y + 3, 6, 8, '#fff4e0');
        for (let row = 0; row < 3; row++)
            for (let k = 0; k < 3; k++) R(c, x + 4.5 + k * 2, y + 3.5 + row * 2.5, 1.25, 2, NEONS[(row + k) % NEONS.length] ?? CYAN);
        R(c, x + 10.5, y + 4, 1.5, 3, '#1a1726');
        R(c, x + 4, y + 12, 6, 2, '#1a1726');
        return;
    }
    if (kind === 2) {
        // A sign on a pole: a box of neon with a symbol.
        R(c, x + 7, y + 7, 1.5, 8, METAL);
        R(c, x + 2, y, 12, 7, '#1a1726');
        R(c, x + 2, y, 12, 0.75, AMBER);
        R(c, x + 2, y + 6.25, 12, 0.75, AMBER);
        R(c, x + 2, y, 0.75, 7, AMBER);
        R(c, x + 13.25, y, 0.75, 7, AMBER);
        R(c, x + 5, y + 2, 1, 3, PINK);
        R(c, x + 5, y + 2, 3, 1, PINK);
        R(c, x + 9, y + 2, 1, 3, CYAN);
        R(c, x + 9, y + 4, 3, 1, CYAN);
        return;
    }
    // Air conditioners stacked, with an aerial on top and a red light.
    for (const [dy, w] of [
        [9, 10],
        [4, 8],
    ] as const) {
        R(c, x + 3, y + dy, w, 5, METAL);
        R(c, x + 3, y + dy, w, 0.75, METAL_L);
        R(c, x + 4, y + dy + 1.5, 3, 3, METAL_D);
        R(c, x + 4.5, y + dy + 2.5, 2, 1, METAL_L);
    }
    R(c, x + 8, y - 1, 0.75, 5, METAL_L);
    R(c, x + 7.5, y - 2, 1.75, 1.5, '#ff3a3a');
}

// ---------- the towers ----------

/** A window in a tower; it glows at night. Some are lit in a colour, some are dark. */
function window(c: Ctx, x: number, y: number, seed: number, L: Lights): void {
    const pick = (seed * 9301 + 49297) % 233280;
    const dark = pick % 5 === 0;
    const col = dark ? '#1a1726' : pick % 3 === 0 ? '#9ae8ff' : pick % 7 === 0 ? '#ff9ad0' : LIT;
    R(c, x, y, 3, 3, col);
    if (!dark) {
        R(c, x, y, 3, 0.5, 'rgba(255,255,255,.4)');
        if (L) L.push([x, y, 3, 3, col]);
    }
}

/** The plot of an issue not started yet: the outline of a tower drawn in light on the ground, and a pin in the type's colour. */
function plot(c: Ctx, x: number, y: number, type: IssueType, t: number): void {
    const col = TYPE_NEON[type];
    c.globalAlpha = 0.5 + Math.sin(t * 2) * 0.15;
    R(c, x + 10, y + 30, 28, 0.75, col);
    R(c, x + 10, y + 44, 28, 0.75, col);
    R(c, x + 10, y + 30, 0.75, 14, col);
    R(c, x + 37.25, y + 30, 0.75, 14, col);
    for (let k = 0; k < 28; k += 4) R(c, x + 10 + k, y + 37, 2, 0.5, col);
    c.globalAlpha = 1;
    // A pin hovering over the plot.
    const bob = Math.sin(t * 2) * 1;
    R(c, x + 22, y + 18 + bob, 4, 4, col);
    R(c, x + 23, y + 22 + bob, 2, 2, col);
    R(c, x + 23.5, y + 24 + bob, 1, 1, col);
    R(c, x + 23, y + 19 + bob, 2, 2, '#1a1726');
    R(c, x + 21, y + 44, 6, 1, 'rgba(255,255,255,.15)');
}

/** A tower going up: a frame of steel, half of it clad, and a drone with a welding spark. */
function building(c: Ctx, x: number, y: number, type: IssueType, t: number): void {
    R(c, x + 8, y + 44, 32, 2, 'rgba(0,0,0,.35)');
    R(c, x + 10, y + 30, 28, 15, CONCRETE);
    R(c, x + 10, y + 30, 28, 1, CONCRETE_L);
    for (let k = 0; k < 3; k++) window(c, x + 13 + k * 8, y + 34, k + 3, null);
    for (const fx of [10, 23, 36]) R(c, x + fx, y + 10, 2, 20, METAL_L);
    for (const fy of [10, 20]) R(c, x + 10, y + fy, 28, 1.5, METAL_L);
    for (let k = 0; k < 4; k++) R(c, x + 12 + k * 3, y + 12 + k * 2, 1, 1, METAL);
    R(c, x + 10, y + 28.5, 28, 1.5, TYPE_NEON[type]);
    // The drone, hovering, its spark flashing.
    const dx = x + 24 + Math.sin(t * 1.3) * 8,
        dy = y + 16 + Math.sin(t * 2.6) * 2;
    R(c, dx - 3, dy, 6, 2, METAL);
    R(c, dx - 4, dy - 1, 2, 0.5, METAL_L);
    R(c, dx + 2, dy - 1, 2, 0.5, METAL_L);
    R(c, dx - 0.5, dy + 0.5, 1, 1, '#ff3a3a');
    if (Math.sin(t * 9) > 0.3) {
        R(c, dx, dy + 3, 1, 1, '#ffffff');
        R(c, dx + 1, dy + 4, 1, 1, '#9ae8ff');
        R(c, dx - 1, dy + 4, 1, 1, '#ffd77a');
    }
}

/**
 * A finished tower: a block of little flats in dark concrete with lit windows, a door ringed in the type's neon,
 * a sign on the roof in the type's colour and an aerial. 48 by 48.
 */
function house(c: Ctx, x: number, y: number, type: IssueType, broken: boolean, t: number, L: Lights): void {
    const neon = TYPE_NEON[type];
    R(c, x + 6, y + 45, 38, 3, 'rgba(0,0,0,.35)');
    R(c, x + 9, y + 12, 30, 34, CONCRETE);
    R(c, x + 9, y + 12, 1, 34, CONCRETE_L);
    R(c, x + 34, y + 12, 5, 34, CONCRETE_D);
    for (let fy = 19; fy < 38; fy += 6) R(c, x + 9, y + fy + 4, 30, 0.5, CONCRETE_D);
    // The windows, flickering if it is broken.
    let k = 0;
    for (let fy = 16; fy < 38; fy += 6)
        for (let fx = 12; fx < 34; fx += 5) {
            k++;
            if (broken && Math.floor(t * 6 + k) % 7 === 0) R(c, x + fx, y + fy, 3, 3, '#1a1726');
            else window(c, x + fx, y + fy, k + (type === 'bug' ? 11 : 0), L);
        }
    // An air conditioner on the side.
    R(c, x + 39, y + 26, 4, 4, METAL);
    R(c, x + 39.5, y + 27, 3, 2, METAL_D);
    // The door, ringed in neon.
    R(c, x + 19, y + 38, 10, 8, '#0e0c16');
    R(c, x + 18, y + 37, 12, 1, neon);
    R(c, x + 18, y + 37, 1, 9, neon);
    R(c, x + 29, y + 37, 1, 9, neon);
    R(c, x + 20, y + 39, 8, 6, '#1e2a3a');
    R(c, x + 20, y + 39, 3, 6, 'rgba(154,232,255,.2)');
    // The roof: a ledge, the sign in the type's colour, an aerial with a red light.
    R(c, x + 8, y + 10, 32, 2.5, METAL_D);
    R(c, x + 8, y + 10, 32, 0.5, METAL_L);
    R(c, x + 12, y + 2, 18, 8, '#0e0c16');
    const flick = broken && Math.sin(t * 13) > 0.6;
    if (!flick) {
        R(c, x + 12, y + 2, 18, 0.75, neon);
        R(c, x + 12, y + 9.25, 18, 0.75, neon);
        R(c, x + 12, y + 2, 0.75, 8, neon);
        R(c, x + 29.25, y + 2, 0.75, 8, neon);
        for (let s = 0; s < 4; s++) R(c, x + 14.5 + s * 3.5, y + 4, 2, 4 - (s % 2) * 1.5, neon);
        if (L) L.push([x + 12, y + 2, 18, 8, neon]);
    }
    R(c, x + 34, y - 2, 0.75, 12, METAL_L);
    R(c, x + 32.5, y + 1, 4, 0.5, METAL_L);
    if (Math.floor(t * 1.5) % 2 === 0) R(c, x + 33.75, y - 3, 1.5, 1.5, '#ff3a3a');
    if (broken) {
        // A bug: sparks from a broken cable on the side.
        R(c, x + 38, y + 14, 0.75, 8, '#1a1726');
        if (Math.sin(t * 11) > 0.2) {
            R(c, x + 39, y + 21, 1, 1, '#ffffff');
            R(c, x + 40, y + 22, 1, 1, AMBER);
            R(c, x + 38, y + 23, 1, 1, '#9ae8ff');
        }
    }
}

/** A spike: a kiosk with a hologram turning over it, its pedestal lit in the spike's green. */
function kiosk(c: Ctx, x: number, y: number, stage: Stage, t: number, L: Lights): void {
    R(c, x + 10, y + 45, 28, 3, 'rgba(0,0,0,.35)');
    const neon = TYPE_NEON.spike;
    R(c, x + 14, y + 34, 20, 11, METAL);
    R(c, x + 14, y + 34, 20, 1, METAL_L);
    R(c, x + 30, y + 34, 4, 11, METAL_D);
    R(c, x + 14, y + 40, 20, 0.75, neon);
    R(c, x + 17, y + 36, 8, 3, '#0e2a1e');
    R(c, x + 17.5, y + 36.5, 5, 0.5, neon);
    R(c, x + 17.5, y + 37.5, 3, 0.5, neon);
    if (stage === 'progress') {
        R(c, x + 18, y + 30, 12, 4, METAL_D);
        return;
    }
    R(c, x + 18, y + 31, 12, 3, METAL_D);
    R(c, x + 19, y + 31, 10, 1, neon);
    // The hologram: a cube that turns, a cone of light under it.
    c.globalAlpha = 0.25;
    R(c, x + 17, y + 14, 14, 17, neon);
    c.globalAlpha = 0.85;
    const w = 4 + Math.abs(Math.cos(t * 1.2)) * 6;
    R(c, x + 24 - w / 2, y + 12, w, 0.75, neon);
    R(c, x + 24 - w / 2, y + 22, w, 0.75, neon);
    R(c, x + 24 - w / 2, y + 12, 0.75, 10.75, neon);
    R(c, x + 24 + w / 2 - 0.75, y + 12, 0.75, 10.75, neon);
    R(c, x + 23.5, y + 12, 0.75, 10.75, 'rgba(255,255,255,.6)');
    c.globalAlpha = 1;
    if (L) L.push([x + 18, y + 12, 12, 11, neon]);
}

/** A little bug robot on a broken tower: it scuttles along the wall on thin legs, a red eye blinking. */
function bot(c: Ctx, x: number, y: number, t: number): void {
    const bx = x + 12 + Math.round((Math.sin(t * 0.8) + 1) * 9);
    R(c, bx, y + 39, 5, 3, METAL);
    R(c, bx + 0.5, y + 39, 4, 0.75, METAL_L);
    if (Math.floor(t * 3) % 2 === 0) R(c, bx + 3.5, y + 40, 1, 1, '#ff3a3a');
    const step = Math.sin(t * 9) > 0 ? 0.5 : 0;
    for (const lx of [-1, 1.5, 4, 6]) R(c, bx + lx, y + 41.5 + (lx === 1.5 || lx === 6 ? step : 0), 0.75, 1.5, METAL_L);
}

export function drawBuilding(c: Ctx, x: number, y: number, type: IssueType, stage: Stage, t: number, L: Lights, tester = true): void {
    if (stage === 'todo') {
        plot(c, x, y, type, t);
        return;
    }
    if (type === 'spike') kiosk(c, x, y, stage, t, L);
    else if (stage === 'progress') building(c, x, y, type, t);
    else house(c, x, y, type, type === 'bug' && stage !== 'done', t, L);
    if (type === 'bug' && stage !== 'done') bot(c, x, y, t);
    if (stage === 'review') {
        // A scan: a line of light goes up and down the front.
        const sy = y + 12 + ((Math.sin(t * 1.6) + 1) / 2) * 32;
        c.globalAlpha = 0.6;
        R(c, x + 7, sy, 34, 0.75, '#c8a0ff');
        R(c, x + 7, sy - 1.5, 34, 1.5, 'rgba(200,160,255,.25)');
        c.globalAlpha = 1;
    } else if (stage === 'acc' && tester) {
        person(c, x + 24 + Math.sin(t * 0.8) * 15, y + 36, '#3c5fa8', '#2a3550', { clip: true, step: Math.floor(t * 4) % 2 });
    } else if (stage === 'staging') {
        // Wrapped for launch: bands of hazard tape round the tower.
        for (const [bx, by, w, h] of [
            [6, 30, 36, 2],
            [14, 10, 2, 36],
        ] as const) {
            R(c, x + bx, y + by, w, h, '#f0c030');
            const along = w > h;
            for (let k = 0; k < (along ? w : h); k += 3)
                R(c, x + bx + (along ? k : 0), y + by + (along ? 0 : k), along ? 1.5 : w, along ? h : 1.5, '#1a1726');
        }
    } else if (stage === 'done') {
        // Lit planters along the front.
        for (let i = 0; i < 4; i++) {
            const px = x + 4 + i * 11 + (i > 1 ? 4 : 0);
            R(c, px, y + 43, 5, 3, METAL_D);
            R(c, px, y + 43, 5, 0.5, NEONS[i % NEONS.length] ?? CYAN);
            R(c, px + 1, y + 41, 1, 2, '#50ff90');
            R(c, px + 3, y + 40.5, 1, 2.5, '#50ff90');
        }
    }
}

// ---------- the city's buildings ----------

/** A block of dark concrete, lit along the top edge, the right side in shade. */
function block(c: Ctx, x: number, y: number, w: number, h: number): void {
    R(c, x, y, w, h, CONCRETE);
    R(c, x, y, w, 1, CONCRETE_L);
    R(c, x, y, 1, h, CONCRETE_L);
    R(c, x + w - Math.min(5, w / 5), y, Math.min(5, w / 5), h, CONCRETE_D);
}

/** A frame of neon, w by h, in `col`; it glows at night. */
function neonFrame(c: Ctx, x: number, y: number, w: number, h: number, col: string, L: Lights): void {
    R(c, x, y, w, 0.75, col);
    R(c, x, y + h - 0.75, w, 0.75, col);
    R(c, x, y, 0.75, h, col);
    R(c, x + w - 0.75, y, 0.75, h, col);
    if (L) L.push([x, y, w, h, col]);
}

/** A glass door with a neon frame, w wide and h high. */
function door(c: Ctx, x: number, y: number, w: number, h: number, col = CYAN): void {
    R(c, x, y, w, h, '#1e2a3a');
    R(c, x, y, w / 3, h, 'rgba(154,232,255,.2)');
    R(c, x + w / 2 - 0.25, y, 0.5, h, '#0e0c16');
    R(c, x - 1, y - 1, w + 2, 1, col);
    R(c, x - 1, y - 1, 1, h + 1, col);
    R(c, x + w, y - 1, 1, h + 1, col);
}

/** Digits in a little font of 3 by 5, for the clock: each digit a list of lit pixels by row. */
const DIGITS: Record<string, string[]> = {
    '0': ['111', '101', '101', '101', '111'],
    '1': ['010', '110', '010', '010', '111'],
    '2': ['111', '001', '111', '100', '111'],
    '3': ['111', '001', '111', '001', '111'],
    '4': ['101', '101', '111', '001', '001'],
    '5': ['111', '100', '111', '001', '111'],
    '6': ['111', '100', '111', '101', '111'],
    '7': ['111', '001', '010', '010', '010'],
    '8': ['111', '101', '111', '101', '111'],
    '9': ['111', '101', '111', '001', '111'],
    ':': ['000', '010', '000', '010', '000'],
};

/** Writes `text` at (x, y) in the clock font, one map pixel per dot. */
function digits(c: Ctx, x: number, y: number, text: string, col: string): void {
    let cx = x;
    for (const ch of text) {
        const rows = DIGITS[ch];
        if (rows)
            rows.forEach((row, ry) => {
                for (let rx = 0; rx < 3; rx++) if (row[rx] === '1') R(c, cx + rx, y + ry, 1, 1, col);
            });
        cx += ch === ':' ? 3 : 4;
    }
}

/** The library as a data archive: racks of glowing drives behind two windows, a book of light over the door. 48 by 48. */
export function library(c: Ctx, x: number, y: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(0,0,0,.35)');
    block(c, x + 3, y + 14, 42, 32);
    R(c, x + 1, y + 12, 46, 3, METAL_D);
    R(c, x + 1, y + 12, 46, 0.75, METAL_L);
    for (const wx of [6, 30]) {
        R(c, x + wx, y + 19, 12, 16, '#0e0c16');
        for (let row = 0; row < 5; row++)
            for (let k = 0; k < 4; k++) {
                R(c, x + wx + 1 + k * 2.8, y + 20 + row * 3, 2.2, 2.2, '#2a2f3c');
                if ((row * 3 + k + wx) % 4 !== 0)
                    R(c, x + wx + 1.5 + k * 2.8, y + 20.5 + row * 3, 1, 0.75, NEONS[(row + k) % NEONS.length] ?? CYAN);
            }
        neonFrame(c, x + wx - 0.5, y + 18.5, 13, 17, CYAN, L);
    }
    door(c, x + 20, y + 34, 8, 12, PINK);
    // An open book of light over the door.
    R(c, x + 18, y + 22, 12, 7, '#0e0c16');
    R(c, x + 19, y + 23, 4.5, 5, PINK);
    R(c, x + 24.5, y + 23, 4.5, 5, PINK);
    R(c, x + 20, y + 24, 2.5, 0.5, '#0e0c16');
    R(c, x + 25.5, y + 24, 2.5, 0.5, '#0e0c16');
    R(c, x + 20, y + 25.5, 2.5, 0.5, '#0e0c16');
    R(c, x + 25.5, y + 25.5, 2.5, 0.5, '#0e0c16');
    if (L) L.push([x + 19, y + 23, 10, 5, PINK]);
    // Dishes and aerials on the roof.
    R(c, x + 8, y + 7, 6, 5, METAL);
    R(c, x + 9, y + 6, 4, 1, METAL_L);
    R(c, x + 36, y + 3, 0.75, 9, METAL_L);
    R(c, x + 35.5, y + 2, 1.75, 1.5, '#ff3a3a');
}

/** The generator as a reactor: a ring that spins and glows while docker runs, a lamp per environment. 40 by 34. */
export function generator(c: Ctx, x: number, y: number, look: GeneratorLook, t: number, L: Lights): void {
    R(c, x + 1, y + 32, 38, 2, 'rgba(0,0,0,.35)');
    block(c, x + 2, y + 16, 36, 17);
    // The core: a ring that turns, a glow in the middle.
    const glow = look.running ? CYAN : '#2a3a48';
    R(c, x + 6, y + 2, 14, 14, METAL_D);
    R(c, x + 8, y + 4, 10, 10, '#0e0c16');
    R(c, x + 11, y + 7, 4, 4, glow);
    const a = look.running ? t * 3 : 0.4;
    for (let k = 0; k < 6; k++) {
        const ang = a + (k * Math.PI) / 3;
        R(c, x + 12.5 + Math.cos(ang) * 5.5, y + 8.5 + Math.sin(ang) * 5.5, 1.5, 1.5, look.running ? '#9af0ff' : METAL);
    }
    if (look.running && L) L.push([x + 8, y + 4, 10, 10, CYAN]);
    // Cables to the building.
    R(c, x + 20, y + 8, 6, 1, METAL);
    R(c, x + 25, y + 8, 1, 8, METAL);
    door(c, x + 6, y + 22, 7, 10, AMBER);
    R(c, x + 17, y + 20, 19, 9, '#0e0c16');
    look.lamps.slice(0, 8).forEach((col, i) => {
        const off = look.busy && Math.floor(t * 4 + i) % 2 === 0;
        R(c, x + 18.5 + (i % 4) * 4.5, y + 21.5 + Math.floor(i / 4) * 4, 2.5, 2.5, off ? '#2a2638' : col);
    });
}

/** The clock tower: a slim tower with the real time in big lit digits, a siren on top that flashes when it rings. 32 by 66. */
export function clockTower(c: Ctx, x: number, y: number, now: Date, ringing: boolean, t: number, L: Lights): void {
    R(c, x + 2, y + 63, 30, 3, 'rgba(0,0,0,.35)');
    block(c, x + 8, y + 14, 16, 50);
    R(c, x + 4, y + 58, 24, 6, CONCRETE_D);
    R(c, x + 4, y + 58, 24, 0.75, CONCRETE_L);
    door(c, x + 13, y + 52, 6, 11, CYAN);
    for (let k = 0; k < 4; k++) R(c, x + 10, y + 36 + k * 4, 12, 0.5, 'rgba(58,224,240,.35)');
    // The display: hours and minutes in amber, the colon blinking.
    R(c, x + 4, y + 22, 24, 11, '#0e0c16');
    neonFrame(c, x + 4, y + 22, 24, 11, PINK, null);
    const hh = String(now.getHours()).padStart(2, '0'),
        mm = String(now.getMinutes()).padStart(2, '0');
    const colon = now.getSeconds() % 2 === 0 ? ':' : ' ';
    digits(c, x + 6.5, y + 25, `${hh}${colon}${mm}`, AMBER);
    if (L) L.push([x + 5, y + 23, 22, 9, AMBER]);
    // The top: a ledge, a mast and the siren.
    R(c, x + 6, y + 12, 20, 2.5, METAL_D);
    R(c, x + 6, y + 12, 20, 0.5, METAL_L);
    R(c, x + 15.5, y + 3, 1, 9, METAL_L);
    const flash = ringing && Math.floor(t * 6) % 2 === 0;
    R(c, x + 13, y + 6, 6, 4, flash ? '#ff3a3a' : '#6a2030');
    R(c, x + 13, y + 6, 6, 0.75, flash ? '#ffb0b0' : '#8a3040');
    if (flash) {
        R(c, x + 7, y + 4, 4, 0.75, 'rgba(255,58,58,.6)');
        R(c, x + 21, y + 4, 4, 0.75, 'rgba(255,58,58,.6)');
        R(c, x + 8, y + 9, 3, 0.75, 'rgba(255,58,58,.5)');
        R(c, x + 21, y + 9, 3, 0.75, 'rgba(255,58,58,.5)');
        if (L) L.push([x + 13, y + 6, 6, 4, '#ff3a3a']);
    }
}

/** The mayor's house: a tower of glass with a gold logo, a big screen beside the door with a line per note. 44 by 46. */
export function mayorHouse(c: Ctx, x: number, y: number, notes: number, L: Lights): void {
    R(c, x + 2, y + 43, 42, 3, 'rgba(0,0,0,.35)');
    R(c, x + 10, y + 4, 24, 40, '#1e2a3a');
    for (let k = 0; k < 24; k += 4) R(c, x + 10 + k, y + 4, 0.5, 40, '#2e4058');
    for (let k = 0; k < 40; k += 4) R(c, x + 10, y + 4 + k, 24, 0.5, '#2e4058');
    R(c, x + 10, y + 4, 6, 40, 'rgba(154,232,255,.12)');
    R(c, x + 30, y + 4, 4, 40, 'rgba(0,0,0,.3)');
    for (let k = 0; k < 9; k++) if (k % 3 !== 1) R(c, x + 12 + (k % 5) * 4, y + 8 + Math.floor(k / 2) * 4, 3, 3, LIT);
    R(c, x + 8, y + 2, 28, 2.5, METAL_D);
    // A gold logo near the top.
    R(c, x + 18, y + 7, 8, 8, '#0e0c16');
    R(c, x + 19, y + 8, 6, 6, '#e0b040');
    R(c, x + 20.5, y + 9.5, 3, 3, '#0e0c16');
    if (L) L.push([x + 19, y + 8, 6, 6, '#e0b040']);
    door(c, x + 18, y + 35, 8, 9, '#e0b040');
    // The screen with the notes.
    R(c, x + 1, y + 26, 0.75, 18, METAL);
    R(c, x + 7.5, y + 26, 0.75, 18, METAL);
    R(c, x, y + 24, 9.5, 10, METAL_D);
    R(c, x + 0.75, y + 24.75, 8, 8.5, '#0e1a26');
    for (let i = 0; i < Math.min(notes, 6); i++) R(c, x + 1.5, y + 25.5 + i * 1.4, 4 + (i % 3), 0.75, i % 2 ? CYAN : '#9af0ff');
    if (notes > 0 && L) L.push([x + 0.75, y + 24.75, 8, 8.5, CYAN]);
    // A billboard on the side.
    R(c, x + 35, y + 14, 8, 12, '#0e0c16');
    R(c, x + 36, y + 15, 6, 10, PINK);
    R(c, x + 37, y + 17, 4, 2, '#ffffff');
    R(c, x + 37, y + 21, 4, 1, '#ffffff');
    if (L) L.push([x + 36, y + 15, 6, 10, PINK]);
}

/** The crystal museum: a gallery with three glass cases lit from below for the newest crystals. 48 by 48. */
export function museum(c: Ctx, x: number, y: number, crystals: Crystal[], t: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(0,0,0,.35)');
    block(c, x + 3, y + 16, 42, 30);
    R(c, x + 1, y + 12, 46, 4, METAL_D);
    R(c, x + 1, y + 12, 46, 0.75, METAL_L);
    R(c, x + 14, y + 6, 20, 6, '#0e0c16');
    neonFrame(c, x + 14, y + 6, 20, 6, '#c050ff', L);
    R(c, x + 22, y + 7.5, 4, 3, '#c050ff');
    for (let i = 0; i < 3; i++) {
        const bx = x + 7 + i * 12.5;
        R(c, bx - 1, y + 19, 10, 22, '#0e0c16');
        R(c, bx, y + 20, 8, 17, '#1a1a2e');
        R(c, bx, y + 37, 8, 3, METAL);
        R(c, bx, y + 36.5, 8, 0.75, CYAN);
        const gem = crystals[i];
        if (gem) {
            R(c, bx, y + 20, 8, 17, 'rgba(58,224,240,.12)');
            c.save();
            c.beginPath();
            c.rect(bx, y + 20, 8, 16.5);
            c.clip();
            crystal(c, bx + 4, y + 36.5, gem, t);
            c.restore();
            if (L) L.push([bx + 1, y + 22, 6, 14]);
        }
        R(c, bx + 0.5, y + 20.5, 0.5, 10, 'rgba(255,255,255,.3)');
    }
}

/** The laboratory: a dome of glass on a block, a tall tank beside it that bubbles green while a helper tests. 40 by 36. */
export function laboratory(c: Ctx, x: number, y: number, t: number, L: Lights, busy = false): void {
    R(c, x + 1, y + 34, 38, 2, 'rgba(0,0,0,.35)');
    block(c, x + 2, y + 18, 30, 17);
    for (let row = 0; row < 12; row++) {
        const half = Math.round(Math.sqrt(1 - ((11 - row) / 12) ** 2) * 12);
        R(c, x + 17 - half, y + 6 + row, half * 2, 1, row % 4 === 0 ? '#2e4058' : '#1e2a3a');
    }
    R(c, x + 11, y + 8, 4, 2, 'rgba(154,232,255,.4)');
    R(c, x + 5, y + 17.5, 24, 0.75, '#50ff90');
    if (L) L.push([x + 7, y + 8, 20, 10, '#9ae8ff']);
    door(c, x + 13, y + 25, 7, 9, '#50ff90');
    R(c, x + 4, y + 22, 6, 4, LIT);
    R(c, x + 24, y + 22, 6, 4, LIT);
    if (L) {
        L.push([x + 4, y + 22, 6, 4, LIT]);
        L.push([x + 24, y + 22, 6, 4, LIT]);
    }
    R(c, x + 32, y + 14, 7, 21, METAL_D);
    R(c, x + 33, y + 16, 5, 18, '#0e0c16');
    R(c, x + 33, y + 21, 5, 13, busy ? '#50ff90' : '#1f4a30');
    if (busy) {
        for (let k = 0; k < 3; k++) {
            const rise = (t * 6 + k * 4) % 12;
            R(c, x + 34.5 + Math.sin(t * 2 + k), y + 33 - rise, 1.5, 1.5, 'rgba(220,255,230,.8)');
        }
        if (L) L.push([x + 33, y + 21, 5, 13, '#50ff90']);
    }
}

/** The barn as a garage: a low block with a big roll-up door, stripes on the kerb and a light over the door. 52 by 44. */
export function barn(c: Ctx, x: number, y: number): void {
    R(c, x + 1, y + 42, 50, 2, 'rgba(0,0,0,.35)');
    block(c, x + 3, y + 12, 46, 31);
    R(c, x + 1, y + 9, 50, 3.5, METAL_D);
    R(c, x + 1, y + 9, 50, 0.75, METAL_L);
    R(c, x + 12, y + 20, 28, 23, METAL);
    for (let k = 0; k < 23; k += 2) R(c, x + 12, y + 20 + k, 28, 0.75, METAL_D);
    R(c, x + 12, y + 20, 28, 0.75, METAL_L);
    R(c, x + 11, y + 19, 30, 1, AMBER);
    for (let k = 0; k < 6; k++) R(c, x + 3 + k * 2 + (k > 2 ? 34 : 0), y + 40, 1, 3, k % 2 ? '#f0c030' : '#1a1726');
    R(c, x + 23, y + 15, 6, 2, '#ffe6a0');
    // A number in neon on the wall.
    digits(c, x + 42, y + 15, '7', PINK);
}

/** The boat as a water taxi: a sleek hull with a strip of neon, a canopy of glass and a light at the front. */
export function boat(c: Ctx, x: number, y: number, t: number): void {
    const bob = Math.round(Math.sin(t * 2));
    y += bob;
    R(c, x + 4, y + 13 - bob, 26, 1.5, 'rgba(0,0,0,.4)');
    R(c, x + 2, y + 7, 28, 5, '#2a2f3c');
    R(c, x + 30, y + 8, 2, 3, '#2a2f3c');
    R(c, x + 2, y + 7, 28, 0.75, METAL_L);
    R(c, x + 2, y + 10, 30, 0.75, PINK);
    R(c, x + 10, y + 3, 14, 4, '#1e2a3a');
    R(c, x + 11, y + 2, 12, 1, '#1e2a3a');
    R(c, x + 11, y + 3, 5, 3, 'rgba(154,232,255,.35)');
    R(c, x + 31, y + 8, 1.5, 1.5, '#ffffff');
    // A wake of light behind it.
    for (let k = 0; k < 3; k++) R(c, x - 2 - k * 3, y + 11 + (k % 2), 2, 0.5, `rgba(58,224,240,${(0.5 - k * 0.15).toFixed(2)})`);
}

/** The lighthouse: a lattice mast on a block with a searchlight that sweeps while the VPN is on. */
export function lighthouse(c: Ctx, x: number, y: number, t: number, L: Lights, lit = true): void {
    block(c, x + 10, y + 34, 28, 12);
    R(c, x + 10, y + 34, 28, 0.75, '#f0c030');
    // The mast: two legs and cross braces.
    R(c, x + 18, y + 6, 1.5, 28, METAL_L);
    R(c, x + 28.5, y + 6, 1.5, 28, METAL);
    for (let k = 0; k < 28; k += 4) {
        R(c, x + 18, y + 6 + k, 12, 0.5, METAL);
        for (let d = 0; d < 4; d += 1) R(c, x + 19 + d * 2.5, y + 6 + k + d, 1, 0.5, METAL_D);
    }
    R(c, x + 16, y + 2, 16, 4, METAL_D);
    R(c, x + 18, y - 3, 12, 5, lit ? '#e8f8ff' : '#2a2f3c');
    R(c, x + 18, y - 4, 12, 1, METAL_L);
    R(c, x + 23.5, y - 8, 1, 4, METAL_L);
    if (Math.floor(t * 1.5) % 2 === 0) R(c, x + 23, y - 9, 2, 1.5, '#ff3a3a');
    if (!lit) return;
    if (L) L.push([x + 18, y - 3, 12, 5, '#e8f8ff']);
    const a = Math.sin(t * 0.9) * 0.9;
    const dir = Math.sign(a) || 1;
    const len = 46 * Math.abs(Math.cos(a * 0.6));
    for (let k = 2; k < len; k += 1.5) {
        const f = k / len;
        const h = 2 + f * 9;
        R(
            c,
            x + 24 + dir * (6 + k * Math.abs(a) + k * 0.4),
            y - 0.5 - h / 2 + k * a * 0.1,
            1.5,
            h,
            `rgba(200,240,255,${(0.4 * (1 - f)).toFixed(2)})`,
        );
    }
}

/** A market booth on the island as a street food stall: a neon sign, steam from the pots, a holo flag per app. 32 by 30. */
export function booth(c: Ctx, x: number, y: number, pennants: string[], t: number, broken = false, look: BoothLook = 'fruit'): void {
    const accent = NEONS[Math.abs(look.length * 7 + look.charCodeAt(0)) % NEONS.length] ?? PINK;
    R(c, x + 1, y + 28, 30, 2, 'rgba(0,0,0,.35)');
    R(c, x + 2, y + 6, 1.5, 22, METAL);
    R(c, x + 28.5, y + 6, 1.5, 22, METAL);
    R(c, x + 1, y + 18, 30, 10, METAL_D);
    R(c, x + 1, y + 18, 30, 1, METAL_L);
    R(c, x + 1, y + 21, 30, 0.75, accent);
    for (const bx of [5, 13, 21]) {
        R(c, x + bx, y + 14, 6, 4, METAL);
        R(c, x + bx + 0.5, y + 14, 5, 0.75, '#e8e0d0');
        const rise = (t * 4 + bx) % 6;
        R(c, x + bx + 2.5 + Math.sin(t * 2 + bx), y + 13 - rise, 1.5, 1.5, `rgba(230,230,240,${(0.6 - rise / 10).toFixed(2)})`);
    }
    R(c, x, y + 2, 32, 5, '#0e0c16');
    neonFrame(c, x, y + 2, 32, 5, accent, null);
    for (let k = 0; k < 5; k++) R(c, x + 4 + k * 5, y + 3.5, 3, 2, k % 2 ? accent : '#ffffff');
    pennants.forEach((color, i) => {
        const px = x + 4 + i * 8;
        R(c, px, y - 6, 0.75, 8, METAL_L);
        c.globalAlpha = 0.6 + Math.sin(t * 3 + i) * 0.25;
        R(c, px + 1, y - 6, 4, 3, color);
        c.globalAlpha = 1;
    });
    if (broken) {
        if (Math.floor(t * 4) % 2 === 0) R(c, x + 14, y - 1, 4, 3, '#ff3a3a');
        if (Math.sin(t * 11) > 0.3) {
            R(c, x + 30, y + 3, 1, 1, '#ffffff');
            R(c, x + 31, y + 4, 1, 1, AMBER);
        }
    }
}

const LOBBY = 14;
const FLOOR = 9;

/** An epic as a megatower (ADR 0032): a lit lobby, a floor per story with its windows, scaffolding for one still to do. */
export function flat(c: Ctx, x: number, ground: number, floors: FlatFloor[], look: FlatLook, t: number, L: Lights): void {
    const w = FLAT_W;
    R(c, x - 2, ground - 1, w + 4, 3, 'rgba(0,0,0,.35)');
    block(c, x, ground - LOBBY, w, LOBBY);
    door(c, x + w / 2 - 4, ground - 11, 8, 11, look.trim);
    R(c, x + 4, ground - 10, 10, 6, '#1e2a3a');
    R(c, x + w - 14, ground - 10, 10, 6, '#1e2a3a');
    if (L) {
        L.push([x + 4, ground - 10, 10, 6, LIT]);
        L.push([x + w - 14, ground - 10, 10, 6, LIT]);
    }
    const spots = look.windows === 3 ? [7, 22, 37] : [10, 34];
    floors.forEach((floor, i) => {
        const y = ground - LOBBY - (i + 1) * FLOOR;
        if (floor.stage === 'todo') {
            R(c, x + 3, y, 1, FLOOR, METAL_L);
            R(c, x + w - 4, y, 1, FLOOR, METAL_L);
            for (let k = 0; k < w - 8; k += 2) R(c, x + 4 + k, y + (k / (w - 8)) * FLOOR, 1, 1, METAL);
            R(c, x + 3, y + FLOOR - 1, w - 6, 1, METAL_L);
            return;
        }
        R(c, x + 1, y, w - 2, FLOOR, i % 2 ? CONCRETE : '#423d52');
        R(c, x + w - 5, y, 4, FLOOR, CONCRETE_D);
        R(c, x + 1, y + FLOOR - 1, w - 2, 1, STAGE_COLOR[floor.stage]);
        for (const sx of spots) {
            R(c, x + sx - 0.5, y + 1.5, 5, 5, '#0e0c16');
            R(c, x + sx, y + 2, 4, 4, floor.color ?? LIT);
            R(c, x + sx + 0.5, y + 2.5, 1.5, 0.5, 'rgba(255,255,255,.5)');
            if (L) L.push([x + sx, y + 2, 4, 4]);
        }
        if (floor.blocked) {
            const bx = x + w - 20,
                by = y + FLOOR - 5;
            for (let k = 0; k < 18; k += 2) R(c, bx + k, by, 2, 1.5, k % 4 ? '#f0c030' : '#1a1726');
        }
    });
    const open = floors.some(f => f.stage !== 'done');
    const roofY = ground - LOBBY - floors.length * FLOOR;
    if (open) {
        R(c, x + 8, roofY - 13, 2, 13, AMBER);
        R(c, x + 8, roofY - 13, 30, 2, AMBER);
        R(c, x + 34, roofY - 11, 0.5, 6, METAL_L);
        R(c, x + 32, roofY - 5, 5, 3, METAL);
        if (Math.floor(t * 1.5) % 2 === 0) R(c, x + 37, roofY - 14, 1.5, 1.5, '#ff3a3a');
    } else {
        // Done: a crown of neon in the trim colour and a spire.
        R(c, x + 2, roofY - 3, w - 4, 3, METAL_D);
        R(c, x + 2, roofY - 3, w - 4, 0.75, look.trim);
        R(c, x + 10, roofY - 8, w - 20, 5, '#0e0c16');
        neonFrame(c, x + 10, roofY - 8, w - 20, 5, look.trim, L);
        R(c, x + w / 2 - 0.5, roofY - 16, 1, 8, METAL_L);
        if (Math.floor(t * 1.5) % 2 === 0) R(c, x + w / 2 - 1, roofY - 17, 2, 1.5, '#ff3a3a');
    }
}

// ---------- your private projects ----------

/** A windmill as a wind turbine on a block: three white blades that turn, a red light on the hub. */
function turbine(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 8, y + 45, 34, 3, 'rgba(0,0,0,.35)');
    block(c, x + 14, y + 34, 22, 12);
    door(c, x + 21, y + 37, 7, 9, CYAN);
    R(c, x + 24, y + 12, 2, 22, '#d8dce8');
    R(c, x + 24, y + 12, 0.5, 22, '#ffffff');
    const cx = x + 25,
        cy = y + 12;
    for (let k = 0; k < 3; k++) {
        const ang = t * 1.2 + (k * Math.PI * 2) / 3;
        for (let r = 1; r < 14; r++) R(c, cx + Math.cos(ang) * r - 0.5, cy + Math.sin(ang) * r - 0.5, 1.5, 1.5, '#e8ecf4');
    }
    R(c, cx - 1.5, cy - 1.5, 3, 3, METAL_L);
    if (Math.floor(t * 1.5) % 2 === 0) {
        R(c, cx - 0.5, cy - 3, 1, 1, '#ff3a3a');
        if (L) L.push([cx - 0.5, cy - 3, 1, 1, '#ff3a3a']);
    }
}

/** A workshop for robots: a block with a wide window, a robot arm moving inside, sparks. */
function robotShop(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.35)');
    block(c, x + 4, y + 18, 40, 28);
    R(c, x + 2, y + 15, 44, 3, METAL_D);
    R(c, x + 2, y + 15, 44, 0.75, AMBER);
    R(c, x + 8, y + 22, 32, 14, '#1e1a2c');
    neonFrame(c, x + 8, y + 22, 32, 14, AMBER, L);
    const a = Math.sin(t * 1.5) * 0.6;
    R(c, x + 14, y + 32, 4, 3, METAL);
    for (let r = 0; r < 8; r++) R(c, x + 16 + Math.sin(a) * r, y + 32 - Math.cos(a) * r, 1.5, 1.5, AMBER);
    const tipX = x + 16 + Math.sin(a) * 8,
        tipY = y + 32 - Math.cos(a) * 8;
    for (let r = 0; r < 7; r++) R(c, tipX + r, tipY + r * 0.3, 1.2, 1.2, AMBER);
    if (Math.sin(t * 9) > 0.2) {
        R(c, tipX + 7, tipY + 3, 1, 1, '#ffffff');
        R(c, tipX + 8, tipY + 2, 1, 1, '#9ae8ff');
    }
    R(c, x + 26, y + 31, 9, 4, METAL_L);
    door(c, x + 20, y + 38, 8, 8, AMBER);
}

/** A treehouse as a pod in a tree of light: a round capsule up on the branches, a ladder down. */
function podTree(c: Ctx, x: number, y: number, _t: number, L: Lights): void {
    R(c, x + 6, y + 45, 38, 3, 'rgba(0,0,0,.35)');
    R(c, x + 22, y + 18, 5, 28, METAL);
    R(c, x + 22, y + 18, 1, 28, METAL_L);
    for (const [cx, cy, w, col] of [
        [12, 8, 16, PINK],
        [36, 6, 16, CYAN],
        [24, 2, 18, '#c050ff'],
    ] as const) {
        R(c, x + cx - w / 2, y + cy, w, 9, col);
        R(c, x + cx - w / 2 + 2, y + cy - 1, w - 4, 11, col);
        R(c, x + cx - w / 2 + 2, y + cy + 1, w / 3, 2, '#ffffff');
    }
    R(c, x + 13, y + 20, 22, 11, '#e8ecf4');
    R(c, x + 15, y + 19, 18, 13, '#e8ecf4');
    R(c, x + 13, y + 28, 22, 3, '#c8ccd8');
    R(c, x + 17, y + 22, 14, 5, '#1e2a3a');
    R(c, x + 17, y + 22, 14, 5, 'rgba(255,230,160,.6)');
    if (L) L.push([x + 17, y + 22, 14, 5, LIT]);
    R(c, x + 30, y + 31, 0.5, 15, METAL_L);
    R(c, x + 33, y + 31, 0.5, 15, METAL_L);
    for (let k = 33; k < 46; k += 3) R(c, x + 30, y + k, 3.5, 0.5, METAL_L);
}

/** A Victorian house as an arcade: a front full of neon, a big sign that flashes, screens through the door. */
function arcade(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.35)');
    block(c, x + 4, y + 14, 40, 32);
    R(c, x + 2, y + 4, 44, 11, '#0e0c16');
    const on = Math.floor(t * 2) % 2 === 0;
    neonFrame(c, x + 2, y + 4, 44, 11, on ? PINK : CYAN, L);
    for (let k = 0; k < 6; k++) R(c, x + 6 + k * 6.5, y + 7, 4, 5, NEONS[(k + (on ? 1 : 0)) % NEONS.length] ?? PINK);
    for (const wx of [7, 33]) {
        R(c, x + wx, y + 20, 8, 12, '#1a1a2e');
        R(c, x + wx + 1, y + 21, 6, 5, NEONS[(wx + Math.floor(t * 3)) % NEONS.length] ?? CYAN);
        R(c, x + wx + 2, y + 28, 4, 3, METAL);
        if (L) L.push([x + wx + 1, y + 21, 6, 5]);
    }
    door(c, x + 19, y + 30, 10, 16, PINK);
    for (let k = 0; k < 44; k += 4) R(c, x + 2 + k, y + 16, 2, 1, k % 8 ? AMBER : '#ffffff');
}

/** A gothic chapel as a shrine of neon: a red gate of light, a hall with a glowing roof edge, lanterns that hum. */
function neonShrine(c: Ctx, x: number, y: number, _t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.35)');
    block(c, x + 10, y + 22, 30, 24);
    R(c, x + 6, y + 16, 38, 3, '#2a2638');
    R(c, x + 10, y + 12, 30, 4, '#2a2638');
    R(c, x + 6, y + 18.5, 38, 0.75, PINK);
    R(c, x + 10, y + 12, 30, 0.75, PINK);
    door(c, x + 20, y + 32, 10, 14, AMBER);
    if (L) L.push([x + 6, y + 16, 38, 3, PINK]);
    // The gate of light in front.
    for (const gx of [4, 42]) R(c, x + gx, y + 26, 1.5, 20, '#ff3a5a');
    R(c, x + 2, y + 25, 44, 1.5, '#ff3a5a');
    R(c, x + 3, y + 28, 42, 1, '#ff3a5a');
    if (L) L.push([x + 2, y + 25, 44, 4, '#ff3a5a']);
}

export function drawProjectBuilding(c: Ctx, x: number, y: number, building: Building, t: number, L: Lights): void {
    if (building === 'workshop') robotShop(c, x, y, t, L);
    else if (building === 'treehouse') podTree(c, x, y, t, L);
    else if (building === 'victorian') arcade(c, x, y, t, L);
    else if (building === 'chapel') neonShrine(c, x, y, t, L);
    else turbine(c, x, y, t, L);
}

// ---------- people ----------

/**
 * A helper or a colleague in the city: a jacket in their colour with a strip of neon down the front, a glowing
 * visor in the hat colour over the eyes, spiky hair, boots. The same box and options as the village's person.
 */
export function person(c: Ctx, x: number, y: number, body: string, hat: string, opt: PersonOptions = {}): void {
    x = Math.round(x) - 3;
    y = Math.round(y);
    R(c, x, y + 11, 7, 1, 'rgba(0,0,0,.4)');
    if (opt.pack) {
        // A battery on the back, its charge showing how full the helper's memory is.
        const pack = { light: '#4f8fd0', heavy: '#f0c040', full: '#ff3a3a' }[opt.pack];
        const bars = { light: 3, heavy: 2, full: 1 }[opt.pack];
        R(c, x - 2.5, y + 3, 3.5, 7, METAL_D);
        R(c, x - 1.5, y + 2.5, 1.5, 0.5, METAL_L);
        for (let k = 0; k < bars; k++) R(c, x - 2, y + 8.5 - k * 2, 2.5, 1.5, pack);
    }
    // Head: spiky hair, the face, the visor.
    R(c, x + 1, y, 5, 2, '#2a2233');
    R(c, x + 1.5, y - 1, 1, 1, '#2a2233');
    R(c, x + 3.5, y - 1.5, 1, 1.5, '#2a2233');
    R(c, x + 5, y - 0.5, 1, 1, '#2a2233');
    R(c, x + 1, y + 1.5, 5, 3, '#e8b890');
    R(c, x + 1, y + 2, 5.5, 1.25, hat);
    R(c, x + 1.5, y + 2.25, 2, 0.5, 'rgba(255,255,255,.6)');
    // The jacket with a high collar and a strip of neon.
    R(c, x + 0.5, y + 4.5, 6, 5, body);
    R(c, x + 5, y + 4.5, 1.5, 5, 'rgba(0,0,0,.25)');
    R(c, x + 1, y + 4.5, 5, 0.75, 'rgba(255,255,255,.2)');
    R(c, x + 3.25, y + 5, 0.5, 4.5, hat);
    R(c, x - 0.5, y + 5, 1, 3.5, body);
    if (opt.wave === undefined) R(c, x + 6.5, y + 5, 1, 3.5, body);
    else if (opt.wave) {
        R(c, x + 7, y + 3.5, 1, 2.5, body);
        R(c, x + 7.5, y + 1.5, 1, 2, '#e8b890');
    } else {
        R(c, x + 6.5, y + 1.5, 1, 5, body);
        R(c, x + 6.5, y + 0.5, 1, 1, '#e8b890');
    }
    if (opt.sweat !== undefined && Math.floor(opt.sweat * 4) % 2 === 0) {
        // Its battery runs low: a glitch beside the head.
        R(c, x + 7, y + 0.5, 2, 0.5, '#ff3a3a');
        R(c, x + 7.5, y + 1.5, 1.5, 0.5, CYAN);
    }
    const step = opt.step ? 1 : 0;
    R(c, x + 1.5, y + 9.5, 1.5, 1.5 - step, '#1e1a2c');
    R(c, x + 4, y + 9.5, 1.5, 0.5 + step, '#1e1a2c');
    R(c, x + 1, y + 10.5 - step, 2.5, 1, '#3a3648');
    R(c, x + 3.5, y + 10.5, 2.5, 1, '#3a3648');
    if (opt.clip) {
        // A tablet that glows.
        R(c, x + 6, y + 5, 3, 4, METAL_D);
        R(c, x + 6.5, y + 5.5, 2, 3, CYAN);
    }
    if (opt.hammer !== undefined) {
        const up = opt.hammer;
        R(c, x + 7, y + (up ? 1 : 5), 1, 4, METAL);
        R(c, x + 6, y + (up ? 0 : 4), 3, 2, AMBER);
    }
    if (opt.brush !== undefined) {
        const bx = x + 8 + Math.round(opt.brush * 7);
        R(c, x + 6.5, y + 3, bx - x - 6, 1, METAL);
        R(c, bx + 1, y + 2, 4, 1.5, CYAN);
    }
}

/** The mayor: a suit of deep purple, a gold visor and a hologram that flickers over one hand. */
export function mayor(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#3a2a5a', '#e0b040');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    if (Math.sin(t * 0.9) > -0.2) {
        c.globalAlpha = 0.7;
        R(c, px + 7, py + 1, 4, 3, CYAN);
        R(c, px + 8, py + 2, 2, 1, '#ffffff');
        c.globalAlpha = 1;
    }
}

/** The postman as a courier: red with a white visor, a glowing parcel under the arm while there is mail. */
export function postman(c: Ctx, x: number, y: number, step: number, carrying: boolean): void {
    person(c, x, y, '#d8303a', '#f4f4f0', { step });
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px - 2, py + 6, 3, 4, METAL_D);
    R(c, px - 2, py + 6, 3, 0.5, PINK);
    if (carrying) {
        R(c, px + 6, py + 6, 4, 3, '#2a2638');
        R(c, px + 6, py + 7, 4, 0.75, CYAN);
    }
}

/** The foreman of a tower: an orange work jacket, a yellow visor and a plan that glows. */
export function foreman(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#e8742a', '#f2c230');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    const tap = Math.sin(t * 1.5) > 0.7 ? -0.5 : 0;
    R(c, px + 6, py + 5.5 + tap, 3, 3, METAL_D);
    R(c, px + 6.5, py + 6 + tap, 2, 2, CYAN);
}

/** A bundle's site manager: a blue jacket, a white visor, ticking things on a tablet. */
export function siteManager(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#2f5d9e', '#f4f4f0');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px + 5.5, py + 5, 3, 4, METAL_D);
    R(c, px + 6, py + 5.5, 2, 3, '#9ae8ff');
    if (Math.sin(t * 1.3) > 0.6) R(c, px + 6.5, py + 6.5, 1, 0.5, '#2f5d9e');
}

/** The tester you asked, asleep at the door: its visor goes dark and a Z of light drifts up. */
export function dozingTester(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#3c5fa8', '#1a1a2e');
    R(c, x - 3, y + 9, 3, 2, METAL);
    const k = (t * 0.4) % 1;
    const zx = x + 4 + k * 3,
        zy = y - 1 - k * 8;
    c.globalAlpha = 1 - k;
    R(c, zx, zy, 2.5, 0.5, CYAN);
    R(c, zx + 1.5, zy + 0.5, 0.75, 0.75, CYAN);
    R(c, zx + 0.75, zy + 1.25, 0.75, 0.75, CYAN);
    R(c, zx, zy + 2, 2.5, 0.5, CYAN);
    c.globalAlpha = 1;
}

// ---------- robot animals ----------

/** Mixes two colours `#rrggbb` by f from 0 to 1. */
function mix(a: string, b: string, f: number): string {
    const p = (h: string, i: number): number => parseInt(h.slice(i, i + 2), 16);
    const ch = (i: number): string =>
        Math.round(p(a, i) + (p(b, i) - p(a, i)) * Math.max(0, Math.min(1, f)))
            .toString(16)
            .padStart(2, '0');
    return `#${ch(1)}${ch(3)}${ch(5)}`;
}

type RoboShape = 'walker' | 'roomba' | 'drone' | 'cloud';

/** Each kind of pet or farm animal as a robot: how it is built, its plating and the colour of its eye. */
const ROBOT: Record<
    Species,
    { shape: RoboShape; body: string; eye: string; w: number; h: number; legs: number; ears?: 'up' | 'long' | 'horns' }
> = {
    dog: { shape: 'walker', body: '#8a90a8', eye: CYAN, w: 10, h: 4, legs: 2, ears: 'up' },
    cat: { shape: 'walker', body: '#5a5068', eye: '#50ff90', w: 10, h: 3.5, legs: 2, ears: 'up' },
    rabbit: { shape: 'walker', body: '#d8dce8', eye: PINK, w: 7, h: 4, legs: 1.5, ears: 'long' },
    chicken: { shape: 'drone', body: '#e8c040', eye: '#ff3a3a', w: 6, h: 3, legs: 0 },
    parrot: { shape: 'drone', body: '#3ac090', eye: AMBER, w: 6, h: 3, legs: 0 },
    turtle: { shape: 'roomba', body: '#3a7a5a', eye: '#50ff90', w: 10, h: 3, legs: 0 },
    guineaPig: { shape: 'roomba', body: '#c08a5a', eye: AMBER, w: 8, h: 3, legs: 0 },
    sheep: { shape: 'cloud', body: '#e8f0ff', eye: '#c050ff', w: 10, h: 5, legs: 1.5 },
    cow: { shape: 'walker', body: '#e8ecf4', eye: '#3a7aff', w: 11, h: 5, legs: 2.5, ears: 'horns' },
    pig: { shape: 'walker', body: '#f0a0c0', eye: PINK, w: 10, h: 4.5, legs: 1.5 },
    goat: { shape: 'walker', body: '#a8acb8', eye: AMBER, w: 9, h: 4, legs: 2.5, ears: 'horns' },
    alpaca: { shape: 'walker', body: '#d8c8a8', eye: CYAN, w: 8, h: 4.5, legs: 3, ears: 'up' },
    horse: { shape: 'walker', body: '#6a4a3a', eye: '#ff3a3a', w: 11, h: 4.5, legs: 3 },
};

/**
 * A pull request as a robot animal, 14 by 10 like the village's animals, the head on the right: walkers on thin
 * legs, a round cleaning robot, a hovering drone or a cloud of light. Lying down is powered down with its eye
 * off; grazing is the head down; sick is green and sparking.
 */
export function animal(c: Ctx, sp: Species, x: number, y: number, o: AnimalOptions = {}): void {
    x = Math.round(x);
    y = Math.round(y);
    const k = ROBOT[sp] ?? ROBOT.dog;
    c.save();
    if (o.flip) {
        c.translate(x * 2 + 14, 0);
        c.scale(-1, 1);
    }
    const b = o.lie ? 2 : 0,
        g = o.graze ? 1.5 : 0,
        st = o.step ? 1 : 0,
        wag = o.lie ? 0 : o.wag ? 1 : 0;
    const body = o.sick ? mix(k.body, '#7ac060', 0.5) : k.body;
    const dark = mix(body, '#1a1726', 0.45);
    const eye = (ex: number, ey: number): void => R(c, ex, ey, 1.25, 1, o.lie ? '#2a2638' : k.eye);
    R(c, x + 1, y + 10, 12, 1, 'rgba(0,0,0,.4)');
    if (k.shape === 'roomba') {
        // A round cleaning robot: flat, with a light ring and a bumper; it spins its brush.
        R(c, x + 7 - k.w / 2, y + 6, k.w, k.h + 1, body);
        R(c, x + 8 - k.w / 2, y + 5, k.w - 2, 1, body);
        R(c, x + 7 - k.w / 2, y + 8.5, k.w, 0.75, dark);
        R(c, x + 8 - k.w / 2, y + 5.5, k.w - 2, 0.5, 'rgba(255,255,255,.35)');
        R(c, x + 6, y + 6.5, 3, 1, o.lie ? '#2a2638' : k.eye);
        if (!o.lie) R(c, x + 11.5, y + 9 + (st ? 0.5 : 0), 1.5, 0.5, METAL_L);
    } else if (k.shape === 'drone') {
        // A drone: a little body under two rotors that blur, hovering.
        const hover = o.lie ? 5 : 1 + (o.step ? 0.5 : 0) - g;
        R(c, x + 4, y + 4 + hover, k.w, k.h, body);
        R(c, x + 4, y + 4 + hover, k.w, 0.75, 'rgba(255,255,255,.4)');
        R(c, x + 3, y + 3 + hover, 1, 1, dark);
        R(c, x + 10, y + 3 + hover, 1, 1, dark);
        if (!o.lie) {
            R(c, x + 1, y + 2.5 + hover, 5, 0.5, 'rgba(200,210,230,.6)');
            R(c, x + 8, y + 2.5 + hover, 5, 0.5, 'rgba(200,210,230,.6)');
        }
        eye(x + 8.5, y + 5 + hover);
        R(c, x + 6, y + 7 + hover, 0.5, 1.5, dark);
    } else if (k.shape === 'cloud') {
        // A cloud of light in the shape of a sheep, on thin glowing legs.
        if (!o.lie) for (const lx of [3, 5, 8, 10]) R(c, x + lx, y + 8, 0.75, 2 - (lx === 5 || lx === 10 ? st : 0), k.eye);
        c.globalAlpha = 0.85;
        R(c, x + 1, y + 3 + b, 11, 5, body);
        R(c, x + 2, y + 2 + b, 9, 7, body);
        c.globalAlpha = 1;
        for (const [dx, dy] of [
            [3, 3],
            [6, 2.5],
            [9, 3.5],
            [4, 6],
            [8, 6],
        ] as const)
            R(c, x + dx, y + dy + b, 1, 1, '#ffffff');
        R(c, x + 11, y + 2 + b + g, 3, 3, '#c8d0f0');
        eye(x + 12.5, y + 3 + b + g);
    } else {
        // A walker: plated body, joints on thin legs, a boxy head with one glowing eye.
        const top = y + 8 - k.legs - k.h;
        if (!o.lie)
            for (const [i, lx] of [1.5, 3.5, k.w - 2, k.w].entries()) {
                const h = k.legs + 0.5 - (i % 2 ? st : 0);
                R(c, x + lx, y + 10 - h, 0.75, h, METAL_L);
                R(c, x + lx - 0.25, y + 10 - h, 1.25, 0.75, dark);
            }
        const by = o.lie ? y + 10 - k.h : top + 2;
        R(c, x + 1, by, k.w, k.h, body);
        R(c, x + 1, by, k.w, 0.75, 'rgba(255,255,255,.4)');
        R(c, x + 1, by + k.h - 0.75, k.w, 0.75, dark);
        R(c, x + 3, by + 1.5, k.w - 4, 0.5, k.eye);
        R(c, x, by + 0.5 - wag, 1, 0.75, METAL_L);
        R(c, x - 1, by - 0.5 - wag, 1, 1, k.eye);
        const hx = x + k.w - 0.5,
            hy = (o.lie ? by - 1 : by - 2) + g;
        R(c, hx, hy, 4, 3.5, body);
        R(c, hx, hy, 4, 0.75, 'rgba(255,255,255,.4)');
        R(c, hx + 1.5, hy + 1, 2.5, 1.5, '#1a1726');
        eye(hx + 2.5, hy + 1.25);
        if (k.ears === 'up') {
            R(c, hx + 0.5, hy - 1.5, 1, 1.5, dark);
            R(c, hx + 2.5, hy - 1.5, 1, 1.5, dark);
        } else if (k.ears === 'long') {
            R(c, hx + 0.5, hy - 3.5, 1, 3.5, body);
            R(c, hx + 2, hy - 3, 1, 3, body);
        } else if (k.ears === 'horns') {
            R(c, hx, hy - 1.5, 0.75, 1.5, METAL_L);
            R(c, hx + 3.25, hy - 1.5, 0.75, 1.5, METAL_L);
        }
    }
    if (o.sick && !o.lie && !o.step) {
        R(c, x + 6, y + 1, 1, 1, '#ffffff');
        R(c, x + 7, y, 1, 1, AMBER);
    }
    c.restore();
}

/** A kennel as a charging dock: a little box with a plug on top and a doorway lit in the resident's colour. */
export function kennel(c: Ctx, x: number, y: number, roof = CYAN, occupant?: (c: Ctx) => void): void {
    R(c, x + 1, y + 12, 13, 1.5, 'rgba(0,0,0,.4)');
    R(c, x + 1, y + 2, 13, 10, METAL_D);
    R(c, x + 1, y + 2, 13, 0.75, METAL_L);
    R(c, x + 12, y + 2, 2, 10, '#1e2028');
    R(c, x + 4, y - 0.5, 2, 2.5, METAL);
    R(c, x + 9, y - 0.5, 2, 2.5, METAL);
    R(c, x + 1, y + 3.5, 13, 0.75, roof);
    R(c, x + 4, y + 5, 7, 7, '#0e0c16');
    R(c, x + 4, y + 11.25, 7, 0.75, roof);
    if (occupant) {
        c.save();
        c.beginPath();
        c.rect(x + 4, y + 5, 7, 7);
        c.clip();
        occupant(c);
        c.restore();
    }
}

/** A pack's big kennel as a rack of two charging bays, one above the other, 14 by 24 (ADR 0078). */
export function bigKennel(
    c: Ctx,
    x: number,
    y: number,
    roof: string,
    occupants: ((c: Ctx, dx: number, dy: number) => void)[],
    more = false,
): void {
    R(c, x + 1, y + 24, 13, 1.5, 'rgba(0,0,0,.4)');
    R(c, x + 1, y + 2, 13, 22, METAL_D);
    R(c, x + 1, y + 2, 13, 0.75, METAL_L);
    R(c, x + 12, y + 2, 2, 22, '#1e2028');
    R(c, x + 1, y + 3.5, 13, 0.75, roof);
    R(c, x + 1, y + 13.5, 13, 0.75, roof);
    const doors: [number, number, number][] = [
        [x + 4, y + 6, 6],
        [x + 4, y + 17, 7],
    ];
    doors.forEach(([dx, dy, h], i) => {
        R(c, dx, dy, 6, h, '#0e0c16');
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
        R(c, x + 10, y - 3, 5, 4, '#0e0c16');
        R(c, x + 11, y - 1.5, 3, 0.75, roof);
        R(c, x + 12, y - 2.5, 0.75, 3, roof);
    }
}

/** The lamp beside a house: a slim street lamp with a tube of neon in the resident's colour. */
export function lamp(c: Ctx, lx: number, ly: number, col: string, state: LampState, t: number, L: Lights): void {
    const waiting = state === 'waiting';
    const on = state === 'working' || (waiting && Math.floor(t * 2) % 2 === 0);
    const glass = on ? (waiting ? '#ff9a6a' : '#e8f8ff') : '#3a3648';
    if (on) {
        R(c, lx - 4, ly - 2, 16, 13, 'rgba(200,240,255,.14)');
        R(c, lx - 2, ly, 12, 9, 'rgba(200,240,255,.2)');
    }
    R(c, lx + 3, ly + 8, 1.5, 28, METAL);
    R(c, lx + 3, ly + 8, 0.5, 28, METAL_L);
    R(c, lx + 2.5, ly + 16, 2.5, 6, col);
    R(c, lx + 1, ly + 35, 6, 2, METAL_D);
    R(c, lx, ly + 1, 8, 2, METAL_D);
    R(c, lx + 1, ly + 3, 6, 4.5, glass);
    R(c, lx + 1, ly + 7.5, 6, 0.75, col);
    if (on && L) L.push([lx + 1, ly + 3, 6, 4.5, glass]);
}

// ---------- bundles ----------

/** A bundle's site hut as a site container: ribbed steel, a lit window, a door and a warning light on top. */
export function siteHut(c: Ctx, x: number, y: number): void {
    const W = 40,
        H = 24,
        top = y - H;
    R(c, x + 1, y - 1, W - 2, 1, 'rgba(0,0,0,.4)');
    R(c, x, top + 4, W, H - 5, '#a8702a');
    for (let k = 1; k < W; k += 2) R(c, x + k, top + 4, 0.5, H - 5, '#8a5a20');
    R(c, x, top + 4, W, 0.75, '#d8a050');
    R(c, x, y - 2, W, 1, '#5a3a14');
    R(c, x + 4, top + 8, 12, 6, '#1e2a3a');
    R(c, x + 4, top + 8, 12, 6, 'rgba(255,230,160,.5)');
    R(c, x + 26, top + 8, 8, 13, METAL_D);
    R(c, x + 26, top + 8, 8, 0.75, AMBER);
    R(c, x + 18, top + 1, 4, 3, '#f0a020');
    R(c, x + 18, top + 1, 4, 0.75, '#ffd060');
}

/** A finished bundle's memorial: a slim slab of black glass on a plinth, a line of light running up it. */
export function memorial(c: Ctx, x: number, y: number): void {
    const W = 16;
    R(c, x + 1, y - 1, W - 2, 1, 'rgba(0,0,0,.4)');
    R(c, x, y - 4, W, 3, METAL_D);
    R(c, x, y - 4, W, 0.75, METAL_L);
    R(c, x + 5, y - 20, 6, 16, '#0e0c16');
    R(c, x + 5, y - 20, 1, 16, '#2e3a50');
    R(c, x + 7.75, y - 19, 0.5, 14, CYAN);
    R(c, x + 6.5, y - 17, 3, 0.5, CYAN);
    R(c, x + 5, y - 20.5, 6, 0.75, CYAN);
}

// ---------- small things ----------

/** A moving van as a hover van: a boxy van floating on a glow, open while it waits. 34 by 20. */
export function movingVan(c: Ctx, x: number, y: number, t: number, L: Lights, driving = false): void {
    const bob = Math.round(Math.sin(t * (driving ? 4 : 1.5)) * 0.8);
    R(c, x + 2, y + 18, 31, 2, 'rgba(0,0,0,.4)');
    R(c, x + 4, y + 16, 26, 1, 'rgba(58,224,240,.45)');
    y += bob;
    R(c, x + 1, y + 2, 22, 13, '#d8dce8');
    R(c, x + 1, y + 2, 22, 0.75, '#ffffff');
    R(c, x + 1, y + 11, 22, 1, PINK);
    R(c, x + 23, y + 6, 10, 9, '#c8ccd8');
    R(c, x + 25, y + 7, 6, 3.5, '#1e2a3a');
    R(c, x + 25, y + 7, 2, 3.5, 'rgba(154,232,255,.35)');
    R(c, x + 33, y + 11, 1.5, 2, '#ffffff');
    if (L) L.push([x + 33, y + 11, 1.5, 2]);
    if (!driving) {
        R(c, x + 2, y + 4, 8, 7, '#2a2638');
        R(c, x + 3, y + 6, 3, 4, '#c8a070');
        R(c, x + 6, y + 7, 3, 3, '#9a6a44');
    }
    if (driving)
        for (let k = 0; k < 3; k++) R(c, x - 2 - k * 3, y + 12 + (k % 2), 2, 0.5, `rgba(58,224,240,${(0.5 - k * 0.15).toFixed(2)})`);
}

/** A mailbox as a parcel locker: a column of small doors; the top one blinks while a letter is unread. */
export function mailbox(c: Ctx, x: number, y: number, flagUp: boolean, t: number): void {
    R(c, x + 1, y + 13, 7, 1, 'rgba(0,0,0,.4)');
    R(c, x, y, 8, 13.5, METAL);
    R(c, x, y, 8, 0.75, METAL_L);
    for (let k = 0; k < 3; k++) {
        R(c, x + 1, y + 1.5 + k * 4, 6, 3.5, METAL_D);
        R(c, x + 5.5, y + 2.5 + k * 4, 0.75, 1.5, METAL_L);
    }
    const on = flagUp && Math.floor(t * 2) % 2 === 0;
    R(c, x + 1, y + 1.5, 6, 0.75, flagUp ? (on ? '#50ff90' : '#2a6a40') : '#2a2638');
}

/** A sparrow as a city pigeon with a blinking eye: pecking on the street, or flying off with its wings up or down. */
export function bird(c: Ctx, x: number, y: number, pose: 'stand' | 'peck' | 'wingsUp' | 'wingsDown', facing: 1 | -1): void {
    const at = (dx: number, w: number): number => (facing === 1 ? x + dx : x - dx - w);
    const body = '#8a8ea0',
        back = '#5a5e70';
    if (pose === 'stand' || pose === 'peck') {
        R(c, at(-2, 5), y + 0.5, 5, 0.5, 'rgba(0,0,0,.3)');
        R(c, at(-0.5, 0.5), y - 1, 0.5, 1, '#e07a7a');
        R(c, at(1, 0.5), y - 1, 0.5, 1, '#e07a7a');
    }
    const hy = pose === 'peck' ? y - 2.5 : y - 4.5;
    R(c, at(-2, 4), y - 3.5, 4, 2.5, body);
    R(c, at(-3, 1.5), y - 4, 1.5, 1, back);
    R(c, at(-1.5, 3), y - 3.5, 3, 1, back);
    R(c, at(0, 2), y - 2.5, 2, 1, '#4a9a8a');
    R(c, at(1.5, 2.5), hy, 2.5, 2, body);
    R(c, at(3, 0.5), hy + 0.5, 0.5, 0.5, PINK);
    R(c, at(4, 1), hy + 1, 1, 0.5, '#3a3648');
    if (pose === 'wingsUp') {
        R(c, at(-1, 2), y - 6, 2, 2.5, back);
        R(c, at(-0.5, 1), y - 7, 1, 1, back);
    } else if (pose === 'wingsDown') R(c, at(-1, 2.5), y - 1.5, 2.5, 2, back);
}

/** Weeds round a house nobody touched: litter on the street, then graffiti on the walls, then cables hanging down. */
export function weeds(c: Ctx, x: number, y: number, level: 1 | 2 | 3, seed: number): void {
    let s = seed >>> 0;
    const rnd = (): number => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
    const base0 = y + 46;
    const n = level === 1 ? 5 : 8;
    for (let i = 0; i < n; i++) {
        const tx = Math.round(x + 3 + rnd() * 40),
            ty = Math.round(base0 - 1 + rnd() * 3);
        R(c, tx, ty - 1, 2, 1.5, i % 3 ? '#c8ccd8' : '#d8303a');
        R(c, tx + 2.5, ty - 0.5, 1, 1, '#8a8ea0');
    }
    if (level >= 2)
        for (let i = 0; i < 3; i++) {
            const gx = x + 10 + rnd() * 24,
                gy = y + 28 + rnd() * 10;
            const col = NEONS[Math.floor(rnd() * NEONS.length)] ?? PINK;
            R(c, gx, gy, 5, 1, col);
            R(c, gx + 1, gy + 1, 1, 2, col);
            R(c, gx + 3, gy - 1, 1, 2, col);
        }
    if (level === 3)
        for (const wx of [x + 6, x + 40]) {
            for (let k = 0; k < 22; k++) R(c, wx + Math.sin(k * 0.5 + seed) * 1.5, y + 14 + k, 0.75, 1, k % 4 ? '#1a1726' : '#3a3648');
            R(c, wx + Math.sin(22 * 0.5 + seed) * 1.5 - 0.5, y + 36, 1.5, 1.5, AMBER);
        }
}

/** A heap of rubbish for the sweeper: cans, a crumpled flyer and a glowing wrapper. */
export function leafPile(c: Ctx, x: number, y: number, size: 1 | 2 | 3): void {
    const w = 4 + size * 3,
        h = 1 + size;
    R(c, x - w / 2, y, w, 0.5, 'rgba(0,0,0,.3)');
    for (let row = 0; row < h; row++) {
        const rw = w - row * 2.5;
        if (rw <= 0) break;
        R(c, x - rw / 2, y - row - 1, rw, 1, row % 2 ? '#5a5670' : '#46425a');
    }
    for (let i = 0; i < 2 + size * 2; i++)
        R(c, x - w / 2 + ((i * 37) % 10) / (10 / w), y - 1 - (i % h), 1, 0.75, NEONS[i % NEONS.length] ?? CYAN);
}

/** The sweeper's broom as a sweeping wand with a head that glows. */
export function broom(c: Ctx, x: number, y: number, swish: number): void {
    const foot = x + 5 + swish * 2;
    for (let i = 0; i <= 8; i++) R(c, x + ((foot - x) * i) / 8, y + i, 1, 1, METAL_L);
    R(c, foot - 2.5, y + 8.5, 6, 1.5, METAL);
    R(c, foot - 2.5, y + 10, 6, 0.5, CYAN);
}

/** A food bowl as a charging pad: its ring of light goes down as it gets hungry and blinks red when long empty. 7 by 3. */
export function foodBowl(c: Ctx, x: number, y: number, hunger: 0 | 1 | 2 | 3, t = 0): void {
    R(c, x, y + 3, 7, 0.5, 'rgba(0,0,0,.3)');
    R(c, x, y + 1, 7, 2, METAL_D);
    R(c, x + 0.5, y + 1, 6, 0.5, METAL_L);
    const bars = [4, 2, 1, 0][hunger] ?? 0;
    for (let i = 0; i < 4; i++) R(c, x + 1 + i * 1.3, y + 1.75, 1, 0.75, i < bars ? '#50ff90' : '#2a2638');
    if (hunger === 3 && Math.sin(t * 6) > 0) R(c, x + 2.5, y + 1.75, 2, 0.75, '#ff3a3a');
}

/** A screen beside the garage with a tally of the robots inside, strokes of light in groups of five. 22 by 19. */
export function barnTally(c: Ctx, x: number, y: number, count: number): void {
    R(c, x + 10, y + 13, 2, 6, METAL);
    R(c, x, y, 22, 14, METAL_D);
    R(c, x + 1, y + 1, 20, 12, '#0e1a26');
    const shown = Math.min(count, 20);
    for (let i = 0; i < shown; i++) {
        const group = Math.floor(i / 5);
        const gx = x + 3 + (group % 2) * 9,
            gy = y + 3 + Math.floor(group / 2) * 5;
        if (i % 5 < 4) R(c, gx + (i % 5) * 2, gy, 1, 4, CYAN);
        else for (let k = 0; k < 8; k++) R(c, gx - 1 + k, gy + 3 - Math.floor(k / 3), 1, 1, PINK);
    }
}

/** The newspaper as a flyer that glows, lying on the street. 7 by 4. */
export function newspaper(c: Ctx, x: number, y: number): void {
    R(c, x + 0.5, y + 3.5, 7, 1, 'rgba(0,0,0,.3)');
    R(c, x, y + 0.5, 7, 3, '#e8ecf4');
    R(c, x + 0.5, y + 1, 3, 2, PINK);
    R(c, x + 4, y + 1.25, 2.5, 0.5, '#3a3648');
    R(c, x + 4, y + 2.25, 2, 0.5, '#3a3648');
}

/** A lead between a helper and a robot: a thin cable that glows. */
export function lead(c: Ctx, x0: number, y0: number, x1: number, y1: number): void {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
        const f = i / n;
        R(c, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * 3, 0.75, 0.75, i % 3 ? '#2a2638' : CYAN);
    }
}

/** A plot for sale: a hologram sign on a post, flickering. */
export function forSale(c: Ctx, x: number, y: number): void {
    R(c, x + 53, y + 34, 1.5, 12, METAL);
    R(c, x + 51, y + 33, 6, 2, METAL_D);
    c.globalAlpha = 0.7;
    R(c, x + 47, y + 23, 14, 9, AMBER);
    c.globalAlpha = 1;
    R(c, x + 48, y + 24, 12, 7, '#2a1a0a');
    R(c, x + 49, y + 25.5, 10, 1, AMBER);
    R(c, x + 49, y + 28, 6, 1, AMBER);
}

/** A signpost that fell over: a neon sign lying on the street, one tube still flickering. */
export function fallenSignpost(c: Ctx, x: number, y: number): void {
    R(c, x, y + 4, 16, 1.5, 'rgba(0,0,0,.3)');
    R(c, x, y + 2, 9, 1, METAL);
    R(c, x + 8, y, 8, 4, '#0e0c16');
    R(c, x + 8, y, 8, 0.5, PINK);
    R(c, x + 9, y + 1.5, 5, 0.5, PINK);
    R(c, x + 3, y + 3, 1, 1, '#c8ccd8');
}

/** A pole for the bunting: a slim mast with a ball of light on top. */
export function partyPole(c: Ctx, x: number, y: number): void {
    R(c, x - 1, y, 4, 1, 'rgba(0,0,0,.3)');
    R(c, x, y - 22, 2, 22, METAL);
    R(c, x, y - 22, 0.5, 22, METAL_L);
    for (let k = 4; k < 22; k += 6) R(c, x, y - k, 2, 0.75, PINK);
    R(c, x - 1, y - 25, 4, 3, CYAN);
    R(c, x - 0.5, y - 24.5, 1, 1, '#ffffff');
}

/** A decoration for a merged pull request, in a 16 pixel cell: one of the city's own kinds, the same per look. */
export function decoration(c: Ctx, x: number, y: number, look: DecorationLook, t: number, L: Lights): void {
    let h = 0;
    for (const ch of look) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    R(c, x + 2, y + 14, 12, 2, 'rgba(0,0,0,.35)');
    switch (h % 6) {
        case 0: {
            // An arcade cabinet with a screen that changes colour.
            R(c, x + 4, y + 2, 8, 12, '#3a2a5a');
            R(c, x + 4, y + 2, 8, 0.75, PINK);
            R(c, x + 5, y + 4, 6, 4, NEONS[Math.floor(t * 2 + x) % NEONS.length] ?? CYAN);
            R(c, x + 5, y + 9, 6, 1.5, METAL_D);
            R(c, x + 6, y + 8.5, 1, 1, '#ff3a3a');
            if (L) L.push([x + 5, y + 4, 6, 4]);
            break;
        }
        case 1: {
            // A neon sign of a cat's head.
            R(c, x + 3, y + 4, 10, 9, '#0e0c16');
            R(c, x + 4, y + 7, 8, 0.5, PINK);
            R(c, x + 4, y + 12, 8, 0.5, PINK);
            R(c, x + 4, y + 5, 0.5, 7, PINK);
            R(c, x + 11.5, y + 5, 0.5, 7, PINK);
            R(c, x + 4, y + 5, 2, 0.5, PINK);
            R(c, x + 10, y + 5, 2, 0.5, PINK);
            R(c, x + 6, y + 9, 1, 1, CYAN);
            R(c, x + 9, y + 9, 1, 1, CYAN);
            if (L) L.push([x + 4, y + 5, 8, 7, PINK]);
            break;
        }
        case 2: {
            // A hologram koi turning in the air over a little projector.
            R(c, x + 5, y + 12, 6, 2, METAL);
            R(c, x + 5, y + 12, 6, 0.5, CYAN);
            const kx = x + 7 + Math.cos(t + x) * 3;
            c.globalAlpha = 0.75;
            R(c, kx - 1.5, y + 6, 4, 2, AMBER);
            R(c, kx + 2.5, y + 5.5, 1.5, 3, AMBER);
            c.globalAlpha = 1;
            break;
        }
        case 3: {
            // A little robot toy with a heart on its chest.
            R(c, x + 5, y + 7, 6, 6, METAL_L);
            R(c, x + 6, y + 3, 4, 4, METAL_L);
            R(c, x + 6.5, y + 4, 1, 1, CYAN);
            R(c, x + 8.5, y + 4, 1, 1, CYAN);
            R(c, x + 7, y + 9, 2, 1.5, PINK);
            R(c, x + 7.75, y + 1.5, 0.5, 1.5, METAL);
            R(c, x + 6, y + 13, 1.5, 1, METAL);
            R(c, x + 8.5, y + 13, 1.5, 1, METAL);
            break;
        }
        case 4: {
            // A lava lamp, its blobs rising.
            R(c, x + 6, y + 3, 4, 10, '#3a1a4a');
            R(c, x + 6, y + 12, 4, 2, METAL);
            R(c, x + 6.5, y + 2, 3, 1, METAL);
            const by = y + 4 + ((t * 2 + x) % 7);
            R(c, x + 7, by, 2, 2, PINK);
            R(c, x + 7.5, y + 11 - ((t * 1.3 + x) % 6), 1.5, 1.5, AMBER);
            if (L) L.push([x + 6, y + 3, 4, 10, PINK]);
            break;
        }
        default: {
            // A small dish on a stand, a light blinking at its tip.
            R(c, x + 7.5, y + 8, 1, 6, METAL);
            R(c, x + 3, y + 4, 9, 4, '#d8dce8');
            R(c, x + 4, y + 3, 7, 1, '#d8dce8');
            R(c, x + 7.5, y + 1, 0.75, 3, METAL_L);
            if (Math.floor(t * 2 + x) % 2 === 0) R(c, x + 7.25, y + 0.5, 1.25, 1, ['#ff3a3a', CYAN, '#50ff90', AMBER][h % 4] ?? '#ff3a3a');
        }
    }
}

// ---------- the rain, the canal and the sky ----------

/**
 * Over the city: a haze of purple and pink, deeper at the bottom, and rain falling in thin streaks that catch the
 * light. Drawn over the view, under the night; with reduced motion the rain stands still.
 */
export function rain(c: Ctx, w: number, h: number, t: number): void {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(120,40,160,.10)');
    g.addColorStop(1, 'rgba(20,10,50,.22)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const n = Math.min(500, Math.round((w * h) / 5000));
    c.fillStyle = 'rgba(180,210,255,.28)';
    for (let i = 0; i < n; i++) {
        const sx = (i * 7919) % w;
        const speed = 260 + ((i * 31) % 140);
        const sy = (((i * 104729) % h) + t * speed) % (h + 20);
        const len = 6 + (i % 5);
        c.fillRect(sx - (sy % 20) * 0.08, sy - 20, 1, len);
    }
}

/** Over the canal: the neon in the water shivers, streaks of colour that stretch and shrink and flicker. */
export function twinkle(c: Ctx, points: [number, number, number][], t: number): void {
    for (const [x, y, phase] of points) {
        const col = NEONS[Math.floor(phase * 10) % NEONS.length] ?? CYAN;
        const f = Math.sin(t * 1.5 + phase * 3);
        c.globalAlpha = 0.25 + Math.max(0, f) * 0.35;
        R(c, x - 2 - f, y, 4 + f * 2, 0.5, col);
        R(c, x - 1 + f * 0.5, y + 1.5, 2 + f, 0.5, col);
    }
    c.globalAlpha = 1;
}

/**
 * After a deploy the island gets an arc of neon in five colours, flickering like a sign warming up, and a ring of
 * drones with lights circling over it.
 */
export function rainbow(c: Ctx, cx: number, cy: number, radius: number, alpha: number): void {
    const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = still ? 0 : Date.now() / 1000;
    const flicker = still ? 1 : 0.85 + Math.sin(now * 13) * 0.08 + (Math.sin(now * 3.1) > 0.95 ? -0.4 : 0);
    c.lineWidth = 2;
    [PINK, AMBER, '#50ff90', CYAN, '#c050ff'].forEach((col, i) => {
        c.globalAlpha = alpha * flicker;
        c.strokeStyle = col;
        c.beginPath();
        c.arc(cx, cy, radius - i * 3, Math.PI, 0);
        c.stroke();
    });
    c.globalAlpha = Math.min(1, alpha * 2);
    for (let i = 0; i < 10; i++) {
        const a = now * 0.4 + (i / 10) * Math.PI * 2;
        const dx = cx + Math.cos(a) * radius * 0.6,
            dy = cy - radius * 0.5 + Math.sin(a) * radius * 0.2;
        R(c, dx - 2, dy, 4, 1.5, METAL_L);
        R(c, dx - 3, dy - 0.5, 1.5, 0.5, METAL_L);
        R(c, dx + 1.5, dy - 0.5, 1.5, 0.5, METAL_L);
        R(c, dx - 0.5, dy + 1.5, 1, 1, NEONS[i % NEONS.length] ?? CYAN);
    }
    c.globalAlpha = 1;
}

// ---------- portraits ----------

let librarianUrl: string | null = null;

/**
 * The librarian behind her desk in the city: her hair up in a bun with a streak of pink, glasses that glow, a
 * dark jacket with a high collar trimmed in neon, a book of light open in her hands.
 */
export function librarianImage(): string {
    if (librarianUrl) return librarianUrl;
    librarianUrl = portrait(c => {
        const hair = '#3a2a4a',
            skin = '#e8b890',
            shade = '#cfa078',
            ink = '#1a1726';
        R(c, 7, 0, 6, 3, hair);
        R(c, 10, 0, 2, 3, PINK);
        R(c, 12, 0.5, 4, 0.5, METAL_L);
        R(c, 5, 3, 10, 3, hair);
        R(c, 4.5, 5, 2, 6, hair);
        R(c, 13.5, 5, 2, 6, hair);
        R(c, 13.5, 5, 1, 5, PINK);
        R(c, 6, 5, 8, 7, skin);
        R(c, 13, 5, 1, 7, shade);
        R(c, 6, 5, 8, 1, hair);
        R(c, 7, 10, 1, 1, '#e8909a');
        R(c, 12, 10, 1, 1, '#e8909a');
        // Glasses that glow cyan, a line of text across one lens.
        R(c, 6.5, 7, 3, 2.5, ink);
        R(c, 10.5, 7, 3, 2.5, ink);
        R(c, 7, 7.5, 2, 1.5, CYAN);
        R(c, 11, 7.5, 2, 1.5, CYAN);
        R(c, 9.5, 7.5, 1, 0.5, ink);
        R(c, 7.25, 8, 1.5, 0.25, '#ffffff');
        R(c, 9, 11, 2, 0.5, '#b0604f');
        R(c, 9, 12, 2, 1, shade);
        // The jacket with a high collar and neon trim.
        R(c, 3, 13, 14, 9, '#2a2638');
        R(c, 15, 13, 2, 9, '#1a1726');
        R(c, 7, 12.5, 6, 2, '#3a3648');
        R(c, 7, 14.5, 6, 0.5, PINK);
        R(c, 9.75, 15, 0.5, 4, PINK);
        // The book of light.
        R(c, 4, 17, 12, 4, '#0e0c16');
        R(c, 4.5, 17.5, 5, 3, CYAN);
        R(c, 10.5, 17.5, 5, 3, CYAN);
        R(c, 10, 17, 0.5, 4, ink);
        for (const y of [18, 19, 20]) {
            R(c, 5, y, 4, 0.5, '#1a6a80');
            R(c, 11, y, 4, 0.5, '#1a6a80');
        }
        R(c, 3, 19, 2, 2, skin);
        R(c, 15, 19, 2, 2, skin);
        R(c, 0, 21, 20, 1, METAL);
        R(c, 0, 21, 20, 0.25, CYAN);
    });
    return librarianUrl;
}

let scientistUrl: string | null = null;

/** The scientist in the city: goggles that glow, a black coat with stripes of neon, a cube of data held up that shines. */
export function scientistImage(): string {
    if (scientistUrl) return scientistUrl;
    scientistUrl = portrait(c => {
        R(c, 3, 13, 14, 9, '#1e1a2c');
        R(c, 15, 13, 2, 9, '#0e0c16');
        R(c, 8, 13, 4, 3, '#3a3648');
        R(c, 4, 15, 1, 7, CYAN);
        R(c, 15, 15, 1, 7, CYAN);
        scientistHead(c, CYAN, '#2a2638');
        // The cube of data, glowing, with lines of light.
        R(c, 7, 15.5, 6, 6, '#0e2a2e');
        R(c, 7, 15.5, 6, 0.5, '#50ff90');
        R(c, 7, 15.5, 0.5, 6, '#50ff90');
        R(c, 12.5, 15.5, 0.5, 6, '#50ff90');
        R(c, 8.5, 17, 3, 0.5, '#50ff90');
        R(c, 8.5, 18.5, 2, 0.5, '#50ff90');
        R(c, 8.5, 20, 3, 0.5, '#50ff90');
        R(c, 6, 14.5, 8, 8, 'rgba(80,255,144,.12)');
        scientistHands(c);
        R(c, 0, 21, 20, 1, METAL);
        R(c, 0, 21, 20, 0.25, PINK);
    });
    return scientistUrl;
}
