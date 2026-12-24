// Elderglen: the same village drawn as a cosy realm of old magic. Meadows with wildflowers and toadstools, clover
// lawns in the villages, winding paths of earth and stepping stones, a square of old flags with a circle of runes
// that glow at night, kitchen gardens in the pens and a clear river with lily pads. Issues are homes dug into grassy
// hills, with round windows and an arched door in their type's colour. It follows the seasons. Every function here stands in
// for the one of the same name in sprites.ts and draws in the same box, so layout, clicks and behaviour stay the
// same. Light comes from the top left, as in the village.
import type { Building, IssueType, Stage } from '../contract/index.js';
import type { Season } from './clock.js';
import type { Crystal, DecorationLook } from './decorations.js';
import type { BoothLook, FlatLook } from './layout.js';
import type { TreeLook } from './seasons.js';
import {
    type AnimalOptions,
    crystal,
    currentSeason,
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

const SNOW = '#f2f6fa';
const WOOD = '#5a3a24';
const WOOD_L = '#7a5234';
const WOOD_D = '#3e2616';
const PLASTER = '#efe4cc';
const PLASTER_D = '#d4c4a4';
const STONE = '#8a8a90';
const STONE_L = '#aaaab0';
const STONE_D = '#626268';
const LIT = '#ffd77a';
const MAGIC = '#8ad8ff';
/** The colour of each type: the door of a hill home and the roof of a tower. */
const TYPE_ROOF: Record<IssueType, string> = { story: '#b0503a', bug: '#6a4a8a', spike: '#3a7a6a' };
const TYPE_ROOF_D: Record<IssueType, string> = { story: '#843626', bug: '#4a3066', spike: '#265a4c' };
const TYPE_ROOF_L: Record<IssueType, string> = { story: '#d07050', bug: '#8a6aaa', spike: '#5a9a8a' };

/** The grass per season, as base, dark and light. */
const GRASS: Record<Season, [string, string, string]> = {
    spring: ['#78b85a', '#5e9a44', '#98d070'],
    summer: ['#5f9e48', '#4a8236', '#7ab85a'],
    autumn: ['#9a9a48', '#7a7a36', '#c0a858'],
    winter: ['#e8eef4', '#d4dde8', '#ffffff'],
};

const pick = <T>(list: readonly T[], r: number): T => list[Math.floor(r * list.length) % list.length]!;

// ---------- ground ----------

/**
 * One tile of the realm, 16 by 16: meadow with wildflowers and now and then a toadstool, a short clover lawn in
 * the villages, paths of earth with stepping stones, old flags on the square with runes cut in them, kitchen
 * gardens in the pens, a clear river with lily pads and a jetty of planks. Snow lies on it all in winter.
 */
export function fantasyTile(
    c: Ctx,
    px: number,
    py: number,
    t: TileKind,
    same: (dx: number, dy: number) => boolean,
    rnd: () => number,
    season: Season,
): void {
    const T = 16;
    const winter = season === 'winter';
    if (t === 'p' || t === 'k') {
        // A path of trodden earth with a flat stone or two, grass creeping in at its edges.
        R(c, px, py, T, T, winter ? '#d8d4cc' : '#a08058');
        for (let k = 0; k < 6; k++) R(c, px + rnd() * 15, py + rnd() * 15, 1, 0.75, winter ? '#c4c0b8' : '#8a6a46');
        for (let k = 0; k < 2; k++) {
            const sx = px + 2 + rnd() * 9,
                sy = py + 2 + rnd() * 9;
            R(c, sx, sy, 5, 3.5, winter ? '#e8ecf0' : '#a8a49c');
            R(c, sx + 0.5, sy, 4, 0.75, winter ? '#ffffff' : '#c4c0b8');
            R(c, sx, sy + 3, 5, 0.5, winter ? '#c8ccd4' : '#7a766e');
        }
        const [g] = GRASS[season];
        const edge = (x: number, y: number, w: number, h: number): void => {
            R(c, x, y, w, h, g);
            for (let k = 0; k < (w > h ? w : h); k += 2)
                R(c, w > h ? x + k : x + (rnd() < 0.5 ? w : -0.5), w > h ? y + (rnd() < 0.5 ? h : -0.5) : y + k, 1, 1, g);
        };
        if (!same(0, -1)) edge(px, py, T, 1);
        if (!same(0, 1)) edge(px, py + T - 1, T, 1);
        if (!same(-1, 0)) edge(px, py, 1, T);
        if (!same(1, 0)) edge(px + T - 1, py, 1, T);
        return;
    }
    if (t === 'w') {
        // The river: clear blue, ripples, lily pads with a flower now and then; ice at the edges in winter.
        R(c, px, py, T, T, winter ? '#7ab0d0' : '#3a7ab0');
        R(c, px, py, T, 3, winter ? '#9ac8e0' : '#4a8ac0');
        for (let k = 0; k < 3; k++) R(c, px + rnd() * 12, py + 4 + rnd() * 10, 3, 0.5, winter ? '#b8dcf0' : '#6aa8d8');
        if (!winter && rnd() < 0.15) {
            const lx = px + 3 + rnd() * 8,
                ly = py + 4 + rnd() * 8;
            R(c, lx, ly, 4, 3, '#4a9a48');
            R(c, lx + 0.5, ly - 0.5, 3, 4, '#4a9a48');
            R(c, lx + 2, ly + 1, 2, 0.75, '#3a7ab0');
            if (rnd() < 0.5) R(c, lx + 1, ly, 1.5, 1.5, season === 'autumn' ? '#f0c040' : '#f8b0d0');
        }
        if (winter && rnd() < 0.35) R(c, px + rnd() * 8, py + rnd() * 10, 6 + rnd() * 3, 3, 'rgba(255,255,255,.75)');
        return;
    }
    if (t === 's') {
        // The square: big old flags, worn, with a rune cut in some; the runes glow faintly blue.
        R(c, px, py, T, T, winter ? '#c8ccd4' : STONE_D);
        for (const [fx, fy, fw, fh] of [
            [0.5, 0.5, 9, 7],
            [10, 0.5, 5.5, 7],
            [0.5, 8, 6, 7.5],
            [7, 8, 8.5, 7.5],
        ] as const) {
            R(c, px + fx, py + fy, fw, fh, winter ? '#e4e8ee' : STONE);
            R(c, px + fx, py + fy, fw, 0.75, winter ? '#ffffff' : STONE_L);
        }
        if (rnd() < 0.3) {
            const rx = px + 3 + rnd() * 8,
                ry = py + 3 + rnd() * 8;
            R(c, rx, ry, 0.75, 4, 'rgba(138,216,255,.7)');
            R(c, rx, ry, 2.5, 0.75, 'rgba(138,216,255,.7)');
            R(c, rx + 1, ry + 2, 1.5, 0.75, 'rgba(138,216,255,.7)');
        }
        return;
    }
    if (t === 'd') {
        // A jetty of planks on posts, the boards running across.
        R(c, px, py, T, T, '#8a6a46');
        for (let k = 0; k < T; k += 4) {
            R(c, px, py + k, T, 3.25, '#9a7850');
            R(c, px, py + k, T, 0.5, '#b08e62');
            R(c, px + ((k * 5) % 12) + 1, py + k + 1.5, 0.75, 0.75, '#5a4028');
        }
        if (winter) for (let k = 0; k < 5; k++) R(c, px + rnd() * 14, py + rnd() * 14, 2, 1, SNOW);
        return;
    }
    if (t === 'm' || t === 'i') {
        // A kitchen garden: rows of dark soil with cabbages, leeks, and pumpkins in autumn; bare and snowy in winter.
        R(c, px, py, T, T, winter ? '#e4e8ee' : '#6a4a30');
        for (let row = 0; row < 4; row++) {
            const ry = py + 1 + row * 4;
            R(c, px, ry + 2.5, T, 1, winter ? '#ccd2da' : '#5a3e28');
            if (winter) continue;
            for (let x = 1; x < T; x += 4) {
                const r = rnd();
                if (season === 'autumn' && r < 0.3) {
                    R(c, px + x, ry, 3, 2.5, '#e8862a');
                    R(c, px + x + 1.25, ry - 0.5, 0.5, 0.75, '#5a7a2a');
                } else if (r < 0.6) {
                    R(c, px + x, ry, 2.5, 2.5, '#6ab048');
                    R(c, px + x + 0.5, ry + 0.5, 1.5, 1.5, '#8ad060');
                } else {
                    R(c, px + x + 0.5, ry - 1, 0.75, 3, '#4a9a3a');
                    R(c, px + x + 1.5, ry - 0.5, 0.75, 2.5, '#5aa848');
                }
            }
        }
        return;
    }
    const [base, dark, light] = GRASS[season];
    if (t === 'v') {
        // A clover lawn in the villages, cut short, a daisy here and there.
        R(c, px, py, T, T, base);
        for (let k = 0; k < 5; k++) {
            const cx = px + rnd() * 14,
                cy = py + rnd() * 14;
            R(c, cx, cy, 1, 1, light);
            R(c, cx + 1, cy, 1, 1, light);
            R(c, cx + 0.5, cy + 1, 1, 1, light);
        }
        if (!winter && rnd() < 0.4) {
            const dx = px + rnd() * 14,
                dy = py + rnd() * 14;
            R(c, dx, dy, 1.5, 1.5, '#ffffff');
            R(c, dx + 0.5, dy + 0.5, 0.5, 0.5, '#f0c040');
        }
        return;
    }
    // A meadow: tufts of longer grass, wildflowers in spring and summer, a toadstool now and then.
    R(c, px, py, T, T, base);
    for (let k = 0; k < 6; k++) {
        const gx = px + rnd() * 15,
            gy = py + rnd() * 14;
        R(c, gx, gy, 0.75, 2, dark);
        R(c, gx + 1, gy + 0.5, 0.75, 1.5, rnd() < 0.5 ? light : dark);
    }
    if (season === 'spring' || season === 'summer')
        for (let k = 0; k < 2; k++)
            if (rnd() < 0.5)
                R(c, px + rnd() * 14, py + rnd() * 14, 1.5, 1.5, pick(['#f8f0a0', '#c0a0f0', '#f0a0c0', '#a0c8f0', '#ffffff'], rnd()));
    if (season === 'autumn' && rnd() < 0.5) R(c, px + rnd() * 14, py + rnd() * 14, 1.5, 1, pick(['#d0702a', '#e0a030', '#a04a2a'], rnd()));
    if (!winter && rnd() < 0.04) {
        // A toadstool, red with white spots.
        const tx = px + 3 + rnd() * 9,
            ty = py + 4 + rnd() * 8;
        R(c, tx + 1, ty + 2, 1.5, 2, '#f4ecdc');
        R(c, tx, ty, 3.5, 2, '#d0302a');
        R(c, tx + 0.5, ty - 0.5, 2.5, 0.5, '#d0302a');
        R(c, tx + 0.5, ty + 0.5, 0.75, 0.75, '#ffffff');
        R(c, tx + 2, ty, 0.75, 0.75, '#ffffff');
    }
}

/** Where the village has hedges: a dry stone wall, moss on its top and ivy creeping over it; snow on top in winter. */
export function fantasyWall(c: Ctx, x: number, y: number, w: number, h: number, season: Season): void {
    R(c, x, y + h - 1, w, 1.5, 'rgba(0,0,0,.25)');
    R(c, x, y, w, h, STONE_D);
    const along = w >= h;
    for (let k = 0; k < (along ? w : h); k += 3) {
        const o = Math.floor(k / 3) % 2 ? 1.5 : 0;
        if (along) {
            R(c, x + k, y + 0.5, 2.5, h / 2 - 0.5, STONE);
            R(c, x + k + o, y + h / 2, 2.5, h / 2 - 0.5, STONE);
        } else {
            R(c, x + 0.5, y + k, w / 2 - 0.5, 2.5, STONE);
            R(c, x + w / 2, y + k + o, w / 2 - 0.5, 2.5, STONE);
        }
    }
    const top = season === 'winter' ? SNOW : season === 'autumn' ? '#8a8a3a' : '#5a8a3a';
    if (along) {
        R(c, x, y - 0.5, w, 1.25, top);
        if (season !== 'winter') for (let k = 2; k < w; k += 7) R(c, x + k, y + 0.5, 1, 2 + (k % 3), '#4a7a30');
    } else R(c, x, y, 1.25, h, top);
}

/** A post of the low fences: a gnarled post of grey wood; the rails are wood too. */
export function fantasyPost(c: Ctx, px: number, py: number): void {
    R(c, px, py, 3, 7, '#7a6a58');
    R(c, px, py, 1, 7, '#9a8a76');
    R(c, px + 2, py + 2, 1, 5, '#5a4a3a');
    R(c, px + 0.5, py - 0.5, 2, 0.75, '#7a6a58');
    if (currentSeason() === 'winter') R(c, px, py - 1, 3, 1, SNOW);
}

/** Barrels where the farm has hay bales, one tile, iron hoops round them. */
export function fantasyBale(c: Ctx, px: number, py: number): void {
    R(c, px + 1, py + 13, 14, 2, 'rgba(0,0,0,.25)');
    for (const [dx, dy] of [
        [1, 5],
        [8, 4],
    ] as const) {
        R(c, px + dx, py + dy, 7, 9, '#8a5a34');
        R(c, px + dx + 0.5, py + dy - 0.5, 6, 0.75, '#a06e44');
        R(c, px + dx, py + dy + 1.5, 7, 0.75, '#4a4a4e');
        R(c, px + dx, py + dy + 6.5, 7, 0.75, '#4a4a4e');
        R(c, px + dx + 5.5, py + dy, 1.5, 9, 'rgba(0,0,0,.15)');
    }
    if (currentSeason() === 'winter') {
        R(c, px + 1.5, py + 4, 6, 1, SNOW);
        R(c, px + 8.5, py + 3, 6, 1, SNOW);
    }
}

/** A trough cut from stone where the shelter has its trough, 26 wide. */
export function fantasyTrough(c: Ctx, x: number, y: number): void {
    R(c, x, y + 13, 26, 2, 'rgba(0,0,0,.25)');
    R(c, x + 1, y + 5, 24, 9, STONE);
    R(c, x + 1, y + 5, 24, 1, STONE_L);
    R(c, x + 2.5, y + 6.5, 21, 3, '#4a8ac0');
    R(c, x + 2.5, y + 6.5, 21, 0.75, '#7ab8e0');
    R(c, x + 4, y + 11, 3, 1.5, '#5a8a3a');
}

/** A bench of carved wood on the square, its ends shaped like leaves, 28 wide. */
export function fantasyBench(c: Ctx, bx: number, by: number): void {
    R(c, bx, by + 7, 28, 2, 'rgba(0,0,0,.25)');
    R(c, bx, by, 28, 3, WOOD_L);
    R(c, bx, by, 28, 0.75, '#9a6e46');
    R(c, bx + 1, by + 3, 3, 4, WOOD);
    R(c, bx + 24, by + 3, 3, 4, WOOD);
    R(c, bx, by - 5, 28, 2, WOOD_L);
    R(c, bx - 1, by - 6, 3, 4, '#5a8a3a');
    R(c, bx + 26, by - 6, 3, 4, '#5a8a3a');
    if (currentSeason() === 'winter') R(c, bx, by - 0.5, 28, 1, SNOW);
}

/** A barrel of flowers on a corner of the square, a few of them glowing softly. 12 wide. */
export function fantasyTub(c: Ctx, fx: number, fy: number): void {
    R(c, fx + 1, fy + 6, 10, 6, '#8a5a34');
    R(c, fx + 1, fy + 7, 10, 0.75, '#4a4a4e');
    R(c, fx + 1, fy + 10, 10, 0.75, '#4a4a4e');
    if (currentSeason() === 'winter') {
        R(c, fx + 1, fy + 5, 10, 1.5, SNOW);
        return;
    }
    R(c, fx + 1, fy + 3, 10, 3.5, '#4a8a36');
    for (const [dx, dy, col] of [
        [2, 2, '#c0a0f0'],
        [5, 1, MAGIC],
        [8, 2.5, '#f8f0a0'],
        [3.5, 4, '#f0a0c0'],
    ] as const) {
        R(c, fx + dx, fy + dy, 2, 2, col);
        R(c, fx + dx + 0.5, fy + dy + 0.5, 1, 1, '#ffffff');
    }
}

/** Your private village up on a green bank: grass over a face of stone, roots poking out, stone steps up to the gate. */
export function fantasyTerrace(
    c: Ctx,
    x0: number,
    x1: number,
    top: number,
    edge: number,
    foot: number,
    sx: number,
    sw: number,
    season: Season,
): void {
    void top;
    R(c, x0, edge, x1 - x0, foot - edge, STONE_D);
    for (let x = x0; x < x1; x += 6) for (let y = edge + 2; y < foot; y += 4) R(c, x + ((y / 4) % 2) * 3, y, 5, 3, STONE);
    const [g, gd] = GRASS[season];
    R(c, x0, edge - 1, x1 - x0, 3, g);
    for (let x = x0 + 1; x < x1; x += 3) R(c, x, edge + 2, 1.5, 1 + ((x * 7) % 3), gd);
    if (season !== 'winter') for (let x = x0 + 9; x < x1; x += 23) R(c, x, edge + 3, 1, 4, '#6a4a30');
    R(c, x0, foot, x1 - x0, 2.5, 'rgba(0,0,0,.25)');
    R(c, sx - 3, edge - 4, sw + 6, foot - edge + 6, STONE_D);
    for (let y = edge - 4; y < foot + 2; y += 3) {
        R(c, sx, y, sw, 3, STONE);
        R(c, sx, y, sw, 0.75, season === 'winter' ? SNOW : STONE_L);
    }
}

// ---------- the woods ----------

/** Snow on top of something in winter. */
function snowCap(c: Ctx, x: number, y: number, w: number): void {
    if (currentSeason() !== 'winter') return;
    R(c, x, y, w, 1.5, SNOW);
    R(c, x + 1, y - 0.5, w - 2, 0.5, '#ffffff');
}

/**
 * Where the woods are: old oaks, tall pines, silver birches, giant toadstools and a twisted old tree with
 * fireflies round it. The leaves follow the seasons. 16 by 16.
 */
export function tree(c: Ctx, x: number, y: number, _look?: TreeLook): void {
    const season = currentSeason();
    const kind = Math.abs(Math.floor(x * 7 + y * 13)) % 5;
    R(c, x + 3, y + 14, 11, 2, 'rgba(0,0,0,.25)');
    const leaves: Record<Season, [string, string, string]> = {
        spring: ['#6ab048', '#4a8a36', '#9ad070'],
        summer: ['#4a8a36', '#36702a', '#6aa848'],
        autumn: ['#d0802a', '#a85a20', '#f0b040'],
        winter: ['#7a6a5a', '#5a4a3a', '#9a8a7a'],
    };
    if (kind === 0) {
        // An old oak: a thick trunk and a broad crown.
        const [m, d, l] = leaves[season];
        R(c, x + 6.5, y + 8, 3, 7, WOOD);
        R(c, x + 6.5, y + 8, 1, 7, WOOD_L);
        if (season === 'winter') {
            for (const [bx, by, bw] of [
                [3, 4, 4],
                [9, 3, 4],
                [6, 1, 4],
            ] as const)
                R(c, x + bx, y + by, bw, 1, WOOD);
            R(c, x + 7, y + 2, 1, 6, WOOD);
            snowCap(c, x + 3, y + 2.5, 10);
            return;
        }
        R(c, x + 1, y + 2, 14, 8, d);
        R(c, x + 2, y, 12, 9, m);
        R(c, x + 3, y + 1, 5, 3, l);
        if (season === 'spring')
            for (const [bx, by] of [
                [4, 2],
                [10, 4],
                [7, 6],
            ] as const)
                R(c, x + bx, y + by, 1, 1, '#ffffff');
        return;
    }
    if (kind === 1) {
        // A tall pine, dark all year, snow on its tiers in winter.
        R(c, x + 7, y + 11, 2, 4, WOOD);
        for (let row = 0; row < 12; row++) {
            const half = 1 + (row % 4) * 1.5 + Math.floor(row / 4) * 0.8;
            R(c, x + 8 - half, y + row, half * 2, 1, row % 4 === 3 ? '#1e4a2a' : '#2a5a34');
        }
        R(c, x + 6, y + 2, 1, 2, '#3a7a44');
        if (season === 'winter')
            for (const ty of [3, 7, 11]) {
                const half = 1 + 1.5 * 2 + Math.floor(ty / 4) * 0.8;
                R(c, x + 8 - half, y + ty - 1, half * 2, 1, SNOW);
            }
        return;
    }
    if (kind === 2) {
        // A silver birch: a slim white trunk with dark marks, light little leaves.
        R(c, x + 7, y + 3, 2, 12, '#f0f0ec');
        for (let k = 4; k < 15; k += 3) R(c, x + 7, y + k, 1.5, 0.75, '#3a3a3a');
        const [m, , l] = leaves[season];
        if (season === 'winter') {
            R(c, x + 4, y + 4, 3, 0.75, '#e0e0dc');
            R(c, x + 9, y + 6, 3, 0.75, '#e0e0dc');
            return;
        }
        const birch = season === 'autumn' ? ['#f0c040', '#e0a030'] : [l, m];
        R(c, x + 3, y + 1, 10, 7, birch[1]!);
        R(c, x + 4, y, 8, 6, birch[0]!);
        R(c, x + 2, y + 4, 3, 3, birch[1]!);
        R(c, x + 11, y + 3, 3, 3, birch[0]!);
        return;
    }
    if (kind === 3) {
        // Giant toadstools, one tall and one small, red caps with white spots.
        R(c, x + 6, y + 6, 3, 9, '#f4ecdc');
        R(c, x + 8, y + 6, 1, 9, '#d8ccb4');
        R(c, x + 1, y + 2, 13, 4, '#c8302a');
        R(c, x + 3, y + 1, 9, 1, '#c8302a');
        R(c, x + 2, y + 5.5, 11, 1, '#f4ecdc');
        for (const [sx, sy] of [
            [3, 3],
            [7, 2],
            [10, 3.5],
        ] as const)
            R(c, x + sx, y + sy, 1.5, 1.5, '#ffffff');
        R(c, x + 11.5, y + 11, 1.5, 4, '#f4ecdc');
        R(c, x + 10, y + 9.5, 4.5, 2, '#d8a030');
        snowCap(c, x + 2, y + 0.5, 11);
        return;
    }
    // A twisted old tree with fireflies dancing round it.
    R(c, x + 6, y + 7, 3, 8, '#4a3a2e');
    R(c, x + 5, y + 5, 2, 3, '#4a3a2e');
    R(c, x + 8, y + 4, 2, 4, '#4a3a2e');
    const [m, d] = leaves[season];
    if (season !== 'winter') {
        R(c, x + 2, y + 1, 6, 5, d);
        R(c, x + 7, y, 7, 5, m);
        R(c, x + 3, y + 1, 4, 3, m);
    } else snowCap(c, x + 4, y + 3.5, 7);
    const t = Date.now() / 1000;
    for (let k = 0; k < 3; k++) {
        const a = t * 0.8 + k * 2.1;
        if (Math.sin(t * 3 + k) > -0.3) R(c, x + 8 + Math.cos(a) * 6, y + 7 + Math.sin(a * 1.3) * 4, 1, 1, '#f8f0a0');
    }
}

// ---------- the hill homes ----------

/** The grass of a mound per season as base, dark, light and outline: a shade richer than the meadow round it. */
const MOUND: Record<Season, [string, string, string, string]> = {
    spring: ['#64a64a', '#4a8636', '#86c65e', '#2e5a22'],
    summer: ['#4a8a3a', '#38702a', '#68a84a', '#24481a'],
    autumn: ['#86883a', '#68682a', '#a8a050', '#44441a'],
    winter: ['#6a8a5a', '#4e6e44', '#88a878', '#34482e'],
};

function moundGrass(): [string, string, string, string] {
    return MOUND[currentSeason()];
}

/** How far a mound reaches either side of its middle on a row: half an ellipse. */
function moundHalf(row: number, h: number, half: number): number {
    const d = (h - row) / h;
    return half * Math.sqrt(Math.max(0, 1 - d * d));
}

/** A grassy mound of h rows and half that wide on each side of cx, its top at y; flowers on it, or snow in winter. */
function mound(c: Ctx, cx: number, y: number, half: number, h: number, seed: number): void {
    const [base, dark, light, edge] = moundGrass();
    for (let row = 0; row < h; row++) {
        const w = moundHalf(row + 0.5, h, half);
        R(c, cx - w - 0.75, y + row - (row === 0 ? 0.75 : 0), w * 2 + 1.5, 1 + (row === 0 ? 0.75 : 0), edge);
        R(c, cx - w, y + row, w * 2, 1, base);
        R(c, cx - w, y + row, Math.min(2, w), 1, light);
        R(c, cx + w * 0.5, y + row, w * 0.5, 1, dark);
    }
    if (currentSeason() === 'winter') {
        for (let row = 0; row < h * 0.5; row++) {
            const w = moundHalf(row + 0.5, h, half) + 0.75;
            R(c, cx - w, y + row - 0.75, w * 2, 1, row > h * 0.4 ? '#dde6ee' : SNOW);
        }
        return;
    }
    for (let k = 0; k < 9; k++) {
        const row = 2 + ((k * 7 + seed) % Math.floor(h * 0.45));
        const w = moundHalf(row, h, half) - 2;
        const fx = cx - w + (((k * 13 + seed * 3) % 100) / 100) * w * 2;
        R(c, fx, y + row, 1, 1, ['#f8f0a0', '#f0a0c0', '#ffffff', '#c0a0f0'][k % 4] ?? '#ffffff');
    }
}

/** A round window set in the grass: a ring of wood, lit glass and a cross of leading. */
function roundWindow(c: Ctx, cx: number, cy: number, L: Lights): void {
    for (let dy = -3; dy <= 3; dy++) {
        const half = Math.round(Math.sqrt(10 - dy * dy) * 10) / 10;
        R(c, cx - half, cy + dy - 0.5, half * 2, 1, WOOD_D);
    }
    for (let dy = -2; dy <= 2; dy++) {
        const half = Math.sqrt(5.5 - dy * dy);
        R(c, cx - half, cy + dy - 0.5, half * 2, 1, LIT);
    }
    R(c, cx - 0.25, cy - 2.5, 0.5, 5, WOOD_D);
    R(c, cx - 2.5, cy - 0.25, 5, 0.5, WOOD_D);
    if (L) L.push([cx - 2, cy - 2, 4, 4]);
}

/** An arched door in the type's colour within a ring of stones, w wide and reaching down to bottom. */
function moundDoor(c: Ctx, cx: number, top: number, bottom: number, w: number, type: IssueType): void {
    const r = w / 2;
    const ring = (rad: number, col: string): void => {
        for (let row = 0; row < bottom - top + rad - r; row++) {
            const dy = row - rad;
            const half = dy < 0 ? Math.sqrt(rad * rad - dy * dy) : rad;
            R(c, cx - half, top - (rad - r) + row, half * 2, 1, col);
        }
    };
    ring(r + 1.5, STONE);
    ring(r, TYPE_ROOF[type]);
    for (let k = -r + 1.5; k < r; k += 2) R(c, cx + k, top + 1, 0.5, bottom - top - 1, TYPE_ROOF_D[type]);
    R(c, cx - r + 0.5, top + r, 1, bottom - top - r, TYPE_ROOF_L[type]);
    R(c, cx + r - 2.5, top + (bottom - top) * 0.55, 1, 1, '#d8b040');
}

/** The plot of an issue not started yet: a fairy ring of toadstools, and a little wooden sign in the type's colour. */
function plot(c: Ctx, x: number, y: number, type: IssueType, t: number): void {
    for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const tx = x + 24 + Math.cos(a) * 13,
            ty = y + 37 + Math.sin(a) * 6;
        R(c, tx, ty + 1, 1, 1.5, '#f4ecdc');
        R(c, tx - 0.75, ty, 2.5, 1.25, k % 3 ? '#c8302a' : '#d8a030');
    }
    // A sparkle drifting round the ring.
    const a = t * 0.8;
    R(c, x + 24 + Math.cos(a) * 10, y + 34 + Math.sin(a) * 4, 1, 1, '#f8f0a0');
    R(c, x + 23.25, y + 26, 1.5, 11, WOOD);
    R(c, x + 19, y + 24, 10, 5, TYPE_ROOF[type]);
    R(c, x + 19, y + 24, 10, 0.75, TYPE_ROOF_L[type]);
    R(c, x + 21, y + 26, 6, 0.5, PLASTER);
}

/** A hill home being dug: a mound of bare earth, the door frame already in, sods of turf stacked and one floating up by magic. */
function building(c: Ctx, x: number, y: number, type: IssueType, t: number): void {
    R(c, x + 6, y + 44, 36, 2, 'rgba(0,0,0,.25)');
    for (let row = 0; row < 22; row++) {
        const w = moundHalf(row, 22, 17);
        R(c, x + 24 - w, y + 24 + row, w * 2, 1, row % 5 === 0 ? '#7a5a3a' : '#8a6a44');
        R(c, x + 24 + w * 0.55, y + 24 + row, w * 0.45, 1, '#6a4a30');
    }
    // Turf laid over the left half already.
    for (let row = 0; row < 22; row++) {
        const w = moundHalf(row, 22, 17);
        R(c, x + 24 - w, y + 24 + row, Math.min(w, 9 - row * 0.3), 1, moundGrass()[0]);
    }
    moundDoor(c, x + 24, y + 34, y + 46, 7, type);
    R(c, x + 19.5, y + 33, 9, 1.5, WOOD);
    // The stack of sods, and a spade.
    const [g, gd] = moundGrass();
    for (let k = 0; k < 3; k++) {
        R(c, x + 38, y + 42 - k * 2, 6, 2, '#7a5a3a');
        R(c, x + 38, y + 42 - k * 2, 6, 0.75, k % 2 ? gd : g);
    }
    R(c, x + 6, y + 34, 0.75, 10, WOOD_L);
    R(c, x + 5, y + 42, 2.75, 3, '#8a8a90');
    // A sod floating up, sparkles round it.
    const k = (t * 0.5) % 1;
    const bx = x + 36 - k * 10,
        by = y + 38 - k * 14;
    R(c, bx, by, 5, 2, '#7a5a3a');
    R(c, bx, by, 5, 0.75, g);
    if (Math.sin(t * 8) > 0) {
        R(c, bx - 1.5, by + 2, 1, 1, MAGIC);
        R(c, bx + 5.5, by - 1, 1, 1, '#ffffff');
    }
}

/** A finished home in a hill: a grassy mound with flowers, an arched door in the type's colour, round windows and a chimney of stone. */
function house(c: Ctx, x: number, y: number, type: IssueType, L: Lights): void {
    R(c, x + 4, y + 45, 40, 3, 'rgba(0,0,0,.25)');
    // The chimney first, so the grass grows round its foot.
    R(c, x + 29, y + 14, 4, 10, STONE);
    R(c, x + 28.5, y + 13, 5, 1.5, STONE_D);
    R(c, x + 29, y + 14, 1, 10, STONE_L);
    snowCap(c, x + 28.5, y + 12, 5);
    mound(c, x + 24, y + 18, 22, 28, x + y);
    // A low wall of stones along the front, either side of the door.
    for (let k = 0; k < 40; k += 3.5)
        if (k < 13 || k > 24) R(c, x + 4.5 + k, y + 43 + ((k * 7) % 2) * 0.5, 3, 2.5, k % 7 < 3.5 ? STONE : STONE_L);
    roundWindow(c, x + 12, y + 33, L);
    roundWindow(c, x + 36, y + 33, L);
    moundDoor(c, x + 24, y + 31, y + 46, 9, type);
    // A lantern by the door.
    R(c, x + 30, y + 35, 1.5, 2, LIT);
    R(c, x + 29.75, y + 34.5, 2, 0.5, WOOD_D);
    if (L) L.push([x + 30, y + 35, 1.5, 2]);
}

/** A spike: a slim wizard's tower of stone with a pointed roof in the spike's colour and an orb glowing at the top. */
function tower(c: Ctx, x: number, y: number, stage: Stage, t: number, L: Lights): void {
    R(c, x + 12, y + 45, 24, 3, 'rgba(0,0,0,.25)');
    R(c, x + 17, y + 18, 14, 28, STONE);
    for (let k = 0; k < 28; k += 4) R(c, x + 17 + ((k / 4) % 2) * 3, y + 18 + k, 14, 0.5, STONE_D);
    R(c, x + 17, y + 18, 1, 28, STONE_L);
    R(c, x + 28, y + 18, 3, 28, STONE_D);
    R(c, x + 21, y + 37, 6, 9, WOOD_L);
    R(c, x + 22, y + 36, 4, 1, WOOD_L);
    R(c, x + 22, y + 25, 4, 5, LIT);
    R(c, x + 23.75, y + 25, 0.5, 5, WOOD);
    if (L) L.push([x + 22, y + 25, 4, 5]);
    if (stage === 'progress') {
        // Not finished: no roof yet, a ladder up the side.
        R(c, x + 32, y + 18, 0.75, 28, WOOD);
        R(c, x + 35, y + 18, 0.75, 28, WOOD);
        for (let k = 20; k < 46; k += 3) R(c, x + 32, y + k, 3.75, 0.75, WOOD_L);
        return;
    }
    for (let row = 0; row < 16; row++) {
        const half = 1 + row * 0.55;
        R(c, x + 24 - half + (16 - row) * 0.08, y + 2 + row, half * 2, 1, row % 3 === 2 ? TYPE_ROOF_D.spike : TYPE_ROOF.spike);
    }
    R(c, x + 15, y + 17.5, 18, 1.5, TYPE_ROOF_D.spike);
    // The orb, pulsing.
    const glow = 0.6 + Math.sin(t * 2) * 0.3;
    c.globalAlpha = glow * 0.4;
    R(c, x + 21, y - 4, 6, 6, MAGIC);
    c.globalAlpha = 1;
    R(c, x + 22.5, y - 2.5, 3, 3, MAGIC);
    R(c, x + 23, y - 2, 1, 1, '#ffffff');
    if (L) L.push([x + 22, y - 3, 4, 4, MAGIC]);
    if (currentSeason() === 'winter') R(c, x + 22, y + 9, 5, 1.5, SNOW);
}

/** At a bug: a small dragon perched on the hill, its tail swinging, now and then a puff of smoke. */
function dragon(c: Ctx, x: number, y: number, t: number): void {
    const dx = x + 15,
        dy = y + 13;
    const col = '#4a9a5a',
        dark = '#2e6a3a';
    const tail = Math.sin(t * 2) * 1.5;
    R(c, dx - 4, dy + 4 + tail * 0.3, 4, 1, dark);
    R(c, dx - 5.5, dy + 3 + tail, 2, 1.5, dark);
    R(c, dx, dy + 2, 6, 4, col);
    R(c, dx + 1, dy + 5, 1, 2, dark);
    R(c, dx + 4, dy + 5, 1, 2, dark);
    // The wings, flapping a little.
    const flap = Math.sin(t * 5) > 0 ? -1 : 0;
    R(c, dx + 1, dy - 1 + flap, 4, 3, '#7ac080');
    R(c, dx + 2, dy - 2 + flap, 2, 1, '#7ac080');
    R(c, dx + 5, dy, 3, 3, col);
    R(c, dx + 7, dy + 1, 1.5, 1.5, col);
    R(c, dx + 6.5, dy + 0.5, 0.75, 0.75, '#f0c040');
    R(c, dx + 5.5, dy - 1, 0.75, 1, '#e8e0c0');
    const k = (t * 0.7) % 1;
    if (k < 0.5) {
        c.globalAlpha = 0.6 * (1 - k * 2);
        R(c, dx + 9 + k * 6, dy + 1 - k * 4, 2 + k * 3, 2 + k * 2, '#c8c8c8');
        c.globalAlpha = 1;
    }
}

/** Under review: an owl on top of the hill, turning its head to look the home over. */
function owl(c: Ctx, x: number, y: number, t: number): void {
    const ox = x + 21.5,
        oy = y + 10.5;
    R(c, ox, oy + 2, 5, 5, '#8a6a4a');
    R(c, ox + 0.5, oy + 4, 4, 3, '#c8a878');
    const look = Math.sin(t * 0.7) > 0 ? 0.5 : -0.5;
    R(c, ox + 0.5, oy, 4, 3, '#8a6a4a');
    R(c, ox + 1 + look, oy + 1, 1.25, 1.25, '#f0d040');
    R(c, ox + 2.75 + look, oy + 1, 1.25, 1.25, '#f0d040');
    R(c, ox + 1.4 + look, oy + 1.4, 0.5, 0.5, '#1a1418');
    R(c, ox + 3.1 + look, oy + 1.4, 0.5, 0.5, '#1a1418');
    R(c, ox + 2.25 + look, oy + 2.3, 0.5, 0.75, '#e8a030');
    R(c, ox + 0.5, oy - 0.5, 1, 1, '#8a6a4a');
    R(c, ox + 3.5, oy - 0.5, 1, 1, '#8a6a4a');
}

/** Ready to go: a ring of runes circling the home, glowing. */
function runes(c: Ctx, x: number, y: number, t: number): void {
    for (let k = 0; k < 8; k++) {
        const a = t * 0.6 + (k / 8) * Math.PI * 2;
        const rx = x + 24 + Math.cos(a) * 20,
            ry = y + 32 + Math.sin(a) * 8;
        c.globalAlpha = Math.sin(a) > 0 ? 0.9 : 0.4;
        R(c, rx, ry, 0.75, 3, MAGIC);
        R(c, rx, ry, 2, 0.75, MAGIC);
        R(c, rx + 1, ry + 1.5, 1.25, 0.75, MAGIC);
    }
    c.globalAlpha = 1;
}

export function drawBuilding(c: Ctx, x: number, y: number, type: IssueType, stage: Stage, t: number, L: Lights, tester = true): void {
    if (stage === 'todo') {
        plot(c, x, y, type, t);
        return;
    }
    if (type === 'spike') tower(c, x, y, stage, t, L);
    else if (stage === 'progress') building(c, x, y, type, t);
    else house(c, x, y, type, L);
    if (type === 'bug' && stage !== 'done' && stage !== 'progress') dragon(c, x, y, t);
    if (stage === 'review') owl(c, x, y, t);
    else if (stage === 'acc' && tester) {
        person(c, x + 24 + Math.sin(t * 0.8) * 15, y + 36, '#3c5fa8', '#2a3550', { clip: true, step: Math.floor(t * 4) % 2 });
    } else if (stage === 'staging') runes(c, x, y, t);
    else if (stage === 'done' && currentSeason() !== 'winter') {
        // A strip of garden with flowers that glow a little.
        for (let i = 0; i < 6; i++) {
            if (i === 2 || i === 3) continue;
            const gx = x + 5 + i * 7;
            R(c, gx, y + 44, 5, 2, '#4a8a36');
            R(c, gx + 0.5, y + 42.5, 1.5, 1.5, ['#c0a0f0', MAGIC, '#f8f0a0', '#f0a0c0'][i % 4] ?? MAGIC);
            R(c, gx + 3, y + 43, 1.5, 1.5, ['#f8f0a0', '#f0a0c0', '#c0a0f0', MAGIC][i % 4] ?? MAGIC);
        }
    }
}

// ---------- the big buildings ----------

const THATCH = '#c8a050';
const THATCH_D = '#9a7834';
const THATCH_L = '#e0c070';
const SLATE = '#4a5468';
const SLATE_D = '#343c4c';
const SLATE_L = '#66728a';

/** A wall of dressed stone, w by h: courses of blocks, light on the left and shade on the right. */
function stone(c: Ctx, x: number, y: number, w: number, h: number): void {
    R(c, x, y, w, h, STONE);
    for (let row = 0; row < h; row += 3) {
        R(c, x, y + row, w, 0.5, STONE_D);
        for (let k = (row / 3) % 2 ? 2 : 5; k < w; k += 6) R(c, x + k, y + row, 0.5, 3, STONE_D);
    }
    R(c, x, y, 1, h, STONE_L);
    R(c, x + w - Math.min(4, w / 5), y, Math.min(4, w / 5), h, 'rgba(0,0,0,.14)');
}

/** A pitched roof w wide and h high in any colour, rows of slates or thatch, snow on top in winter. */
function gable(c: Ctx, x: number, y: number, w: number, h: number, col: string, dark: string, light: string): void {
    for (let row = 0; row < h; row++) {
        const inset = ((h - row) / h) * (w / 2 - 1);
        R(c, x + inset, y + row, w - inset * 2, 1, row % 2 ? dark : col);
        if (row % 2 === 0) for (let k = inset + 1 + (row % 4); k < w - inset - 1; k += 4) R(c, x + k, y + row, 0.75, 1, light);
    }
    R(c, x - 1, y + h, w + 2, 1.5, dark);
    if (currentSeason() === 'winter') {
        R(c, x + w / 2 - w / 6, y, w / 3, 2, SNOW);
        R(c, x - 1, y + h - 0.5, w + 2, 1, SNOW);
    }
}

/** A cone of a turret roof, w wide at the bottom and h high. */
function cone(c: Ctx, cx: number, y: number, w: number, h: number, col: string, dark: string): void {
    for (let row = 0; row < h; row++) {
        const half = 0.5 + (row / h) * (w / 2);
        R(c, cx - half, y + row, half * 2, 1, row % 3 === 2 ? dark : col);
    }
    if (currentSeason() === 'winter') R(c, cx - w / 6, y + h / 3, w / 3, 1.5, SNOW);
}

/** A door of planks, rounded at the top, with an iron ring. */
function door(c: Ctx, x: number, y: number, w: number, h: number): void {
    R(c, x - 0.5, y - 0.5, w + 1, h + 0.5, WOOD_D);
    R(c, x, y, w, h, WOOD_L);
    R(c, x + 1, y - 1, w - 2, 1, WOOD_L);
    for (let k = 1; k < w; k += 2) R(c, x + k, y, 0.5, h, WOOD);
    R(c, x + w - 2, y + h / 2, 1, 1, '#4a4a4e');
}

/** A small leaded window, lit from inside, without shutters. */
function pane(c: Ctx, x: number, y: number, L: Lights, w = 4, h = 5): void {
    R(c, x - 0.5, y - 0.5, w + 1, h + 1, WOOD_D);
    R(c, x, y, w, h, LIT);
    R(c, x + w / 2 - 0.25, y, 0.5, h, WOOD_D);
    R(c, x, y + h / 2 - 0.25, w, 0.5, WOOD_D);
    if (L) L.push([x, y, w, h]);
}

/** A tall arched window of coloured glass. */
function arch(c: Ctx, x: number, y: number, w: number, h: number, L: Lights, glass = LIT): void {
    R(c, x - 0.5, y, w + 1, h + 0.5, STONE_D);
    R(c, x + 0.5, y - 1, w - 1, 1, STONE_D);
    R(c, x, y + 0.5, w, h - 0.5, glass);
    R(c, x + 1, y - 0.5, w - 2, 1, glass);
    R(c, x + w / 2 - 0.25, y, 0.5, h, STONE_D);
    if (L) L.push([x, y, w, h, glass]);
}

/** A mischievous imp at work: a small grey figure with pointed ears, hopping and throwing sparks. */
function imp(c: Ctx, x: number, y: number, t: number): void {
    const hop = Math.abs(Math.sin(t * 5)) * 1.5;
    y -= hop;
    R(c, x, y + 2, 3, 3, '#6a6a7a');
    R(c, x + 0.5, y, 2, 2, '#8a8a9a');
    R(c, x - 0.5, y - 0.5, 1, 1, '#8a8a9a');
    R(c, x + 2.5, y - 0.5, 1, 1, '#8a8a9a');
    R(c, x + 0.75, y + 0.75, 0.5, 0.5, '#ff4040');
    R(c, x + 1.75, y + 0.75, 0.5, 0.5, '#ff4040');
    R(c, x, y + 5, 1, 1, '#4a4a5a');
    R(c, x + 2, y + 5, 1, 1, '#4a4a5a');
    if (Math.sin(t * 9) > 0) {
        R(c, x + 3.5, y + 1, 1, 1, '#ffd040');
        R(c, x + 4.5, y - 0.5, 0.75, 0.75, '#ff8040');
    }
}

/** The library: a hall of stone with tall arched windows full of shelves, a great book floating open above the roof. 48 by 48. */
export function library(c: Ctx, x: number, y: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(0,0,0,.22)');
    stone(c, x + 4, y + 22, 40, 24);
    gable(c, x + 2, y + 10, 44, 12, SLATE, SLATE_D, SLATE_L);
    for (const sx of [7, 33]) {
        arch(c, x + sx, y + 26, 8, 14, null, '#5a3a24');
        for (let row = 0; row < 3; row++)
            for (let k = 0; k < 4; k++)
                R(
                    c,
                    x + sx + 0.5 + k * 1.9,
                    y + 27.5 + row * 4.3,
                    1.5,
                    3.3,
                    ['#b0503a', '#3a7a6a', '#6a4a8a', '#d8a030'][(k + row) % 4] ?? LIT,
                );
    }
    door(c, x + 20, y + 35, 8, 11);
    pane(c, x + 22, y + 26, L);
    // The great book above the roof, floating, its pages lit.
    const bob = Math.sin(Date.now() / 700) * 0.75;
    R(c, x + 14, y + 2 + bob, 20, 6, '#6a3a2a');
    R(c, x + 15, y + 1 + bob, 8.5, 6, '#fff4dc');
    R(c, x + 24.5, y + 1 + bob, 8.5, 6, '#fff4dc');
    R(c, x + 23.5, y + 1 + bob, 1, 7, '#6a3a2a');
    for (const ly of [2.5, 4, 5.5]) {
        R(c, x + 16, y + ly + bob, 6, 0.5, '#a89878');
        R(c, x + 26, y + ly + bob, 6, 0.5, '#a89878');
    }
    if (L) L.push([x + 15, y + 1, 18, 6, '#fff4dc']);
}

/** The generator as a cauldron: a black pot over a fire that bubbles green while docker runs, a rack of potions, one per environment. 40 by 34. */
export function generator(c: Ctx, x: number, y: number, look: GeneratorLook, t: number, L: Lights): void {
    R(c, x + 1, y + 32, 38, 2, 'rgba(0,0,0,.22)');
    // The rack of shelves with the potions.
    R(c, x + 24, y + 4, 1.5, 29, WOOD);
    R(c, x + 37, y + 4, 1.5, 29, WOOD);
    for (const sy of [11, 18, 25]) R(c, x + 24, y + sy, 14.5, 1.5, WOOD_L);
    look.lamps.slice(0, 9).forEach((col, i) => {
        const off = look.busy && Math.floor(t * 4 + i) % 2 === 0;
        const px = x + 26 + (i % 3) * 4,
            py = y + 7 + Math.floor(i / 3) * 7;
        R(c, px + 0.75, py - 1, 1, 1, '#c8b890');
        R(c, px, py, 2.5, 4, off ? '#5a5060' : col);
        R(c, px + 0.25, py + 0.5, 0.75, 1.5, 'rgba(255,255,255,.6)');
    });
    // The fire under the pot.
    if (look.running) {
        for (let k = 0; k < 4; k++) {
            const h = 3 + Math.abs(Math.sin(t * 9 + k * 2)) * 2;
            R(c, x + 6 + k * 3.5, y + 31 - h, 2.5, h, k % 2 ? '#ff8030' : '#ffc040');
        }
        if (L) L.push([x + 5, y + 27, 14, 4, '#ff9040']);
    }
    R(c, x + 4, y + 31, 16, 2, '#5a4a3a');
    // The cauldron.
    for (let row = 0; row < 11; row++) {
        const half = Math.round(Math.sqrt(1 - ((row - 4) / 7) ** 2) * 11);
        R(c, x + 12 - half, y + 17 + row, half * 2, 1, '#2a2a32');
    }
    R(c, x + 2, y + 16, 20, 2, '#3a3a44');
    R(c, x + 4, y + 18, 3, 4, '#44444e');
    R(c, x + 3, y + 15.5, 18, 1, look.running ? '#6ae070' : '#4a6a4a');
    if (look.running) {
        for (let k = 0; k < 3; k++) {
            const rise = (t * 5 + k * 3) % 10;
            R(
                c,
                x + 7 + k * 5 + Math.sin(t * 3 + k),
                y + 15 - rise,
                2 - rise / 8,
                2 - rise / 8,
                `rgba(140,240,140,${(0.9 - rise / 11).toFixed(2)})`,
            );
        }
        if (L) L.push([x + 3, y + 14, 18, 2, '#6ae070']);
    }
}

/** The clock tower: a tall tower of stone, a face of brass with the real time, a pointed roof and a bell that swings when it rings. 32 by 66. */
export function clockTower(c: Ctx, x: number, y: number, now: Date, ringing: boolean, t: number, L: Lights): void {
    R(c, x + 2, y + 63, 30, 3, 'rgba(0,0,0,.22)');
    stone(c, x + 8, y + 20, 16, 44);
    door(c, x + 13, y + 54, 6, 10);
    pane(c, x + 14, y + 44, L);
    // The face.
    const cx = x + 16,
        cy = y + 31;
    for (let dy = -7; dy <= 7; dy++) {
        const half = Math.round(Math.sqrt(49 - dy * dy));
        R(c, cx - half, cy + dy, half * 2, 1, '#b08a3a');
    }
    for (let dy = -6; dy <= 6; dy++) {
        const half = Math.round(Math.sqrt(36 - dy * dy));
        R(c, cx - half, cy + dy, half * 2, 1, '#f4ecd4');
    }
    for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2;
        R(c, cx + Math.sin(a) * 5 - 0.5, cy - Math.cos(a) * 5 - 0.5, 1, 1, h % 3 ? '#a89878' : '#3a3028');
    }
    const hand = (a: number, len: number): void => {
        for (let r = 0; r < len; r += 0.5) R(c, cx + Math.sin(a) * r - 0.5, cy - Math.cos(a) * r - 0.5, 1, 1, '#2a2420');
    };
    hand(((now.getHours() % 12) / 12 + now.getMinutes() / 720) * Math.PI * 2, 3);
    hand((now.getMinutes() / 60) * Math.PI * 2, 4.5);
    if (L) L.push([cx - 6, cy - 6, 12, 12, '#f4ecd4']);
    // The belfry, the bell and the roof.
    R(c, x + 7, y + 10, 18, 10, STONE_D);
    R(c, x + 10, y + 12, 12, 8, '#2a2a30');
    const swing = ringing ? Math.sin(t * 10) * 2 : 0;
    R(c, x + 14 + swing, y + 13, 4, 4, '#c8a040');
    R(c, x + 13.5 + swing, y + 16.5, 5, 1, '#a07a20');
    R(c, x + 15.5 + swing * 1.4, y + 17.5, 1, 1, '#5a4a20');
    if (ringing && Math.floor(t * 6) % 2 === 0) {
        R(c, x + 3, y + 14, 3, 0.75, '#ffffff');
        R(c, x + 26, y + 14, 3, 0.75, '#ffffff');
    }
    R(c, x + 6, y + 19, 20, 1.5, STONE_L);
    cone(c, x + 16, y - 2, 22, 13, TYPE_ROOF.spike, TYPE_ROOF_D.spike);
    R(c, x + 15.5, y - 5, 1, 4, '#c8a040');
    R(c, x + 16.5, y - 5, 3, 1.5, '#d8a030');
}

/** The mayor's house: a hall of two storeys in timber and plaster under a thatched roof, a banner over the door and a noticeboard with a note per line. 44 by 46. */
export function mayorHouse(c: Ctx, x: number, y: number, notes: number, L: Lights): void {
    R(c, x + 2, y + 43, 42, 3, 'rgba(0,0,0,.22)');
    stone(c, x + 10, y + 40, 30, 4);
    R(c, x + 11, y + 18, 28, 22, PLASTER);
    R(c, x + 34, y + 18, 5, 22, PLASTER_D);
    for (const fx of [11, 24, 37]) R(c, x + fx, y + 18, 2, 22, WOOD);
    R(c, x + 11, y + 28, 28, 1.5, WOOD);
    R(c, x + 10, y + 18, 30, 1.5, WOOD_D);
    pane(c, x + 15, y + 21, L);
    pane(c, x + 30, y + 21, L);
    pane(c, x + 15, y + 32, L);
    pane(c, x + 30, y + 32, L);
    door(c, x + 21, y + 33, 7, 10);
    // The banner over the door: a golden oak leaf on green.
    R(c, x + 21, y + 21, 7, 9, '#2e6a3a');
    R(c, x + 21, y + 29.5, 3.5, 1, '#2e6a3a');
    R(c, x + 24.5, y + 30, 3.5, 0.5, '#2e6a3a');
    R(c, x + 23.5, y + 23, 2, 4, '#d8b040');
    R(c, x + 22.5, y + 24, 4, 2, '#d8b040');
    gable(c, x + 7, y + 3, 36, 15, THATCH, THATCH_D, THATCH_L);
    // The noticeboard.
    R(c, x + 1, y + 26, 0.75, 18, WOOD_D);
    R(c, x + 7.5, y + 26, 0.75, 18, WOOD_D);
    R(c, x, y + 24, 9.5, 10, WOOD);
    R(c, x + 0.75, y + 24.75, 8, 8.5, '#c8a878');
    for (let i = 0; i < Math.min(notes, 6); i++) R(c, x + 1.5, y + 25.5 + i * 1.4, 4 + (i % 3), 0.75, '#fff8e8');
    R(c, x - 0.5, y + 23.5, 10.5, 1, THATCH_D);
}

/** The crystal museum: a treasury of stone with three glass bell jars on pedestals, the newest crystals inside. 48 by 48. */
export function museum(c: Ctx, x: number, y: number, crystals: Crystal[], t: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(0,0,0,.22)');
    stone(c, x + 3, y + 16, 42, 30);
    R(c, x + 1, y + 13, 46, 3, STONE_L);
    R(c, x + 1, y + 15.5, 46, 1, STONE_D);
    for (let row = 0; row < 8; row++) {
        const inset = 8 - row;
        R(c, x + 4 + inset * 2.5, y + 5 + row, 40 - inset * 5, 1, row % 2 ? STONE : STONE_L);
    }
    R(c, x + 20, y + 6, 8, 5, '#2a2a30');
    R(c, x + 22, y + 7, 4, 3, MAGIC);
    R(c, x + 5, y + 18, 38, 24, '#3a3440');
    for (let i = 0; i < 3; i++) {
        const bx = x + 7 + i * 12.5;
        R(c, bx - 0.5, y + 37, 9, 5, STONE_L);
        R(c, bx - 0.5, y + 37, 9, 0.75, '#ffffff');
        R(c, bx, y + 20, 8, 17, 'rgba(200,230,255,.25)');
        R(c, bx + 1, y + 19, 6, 1, 'rgba(200,230,255,.4)');
        R(c, bx + 3, y + 18, 2, 1, '#c8a040');
        const gem = crystals[i];
        if (gem) {
            c.save();
            c.beginPath();
            c.rect(bx, y + 21, 8, 16);
            c.clip();
            crystal(c, bx + 4, y + 37, gem, t);
            c.restore();
            if (L) L.push([bx + 1, y + 23, 6, 14]);
        }
        R(c, bx + 0.5, y + 21, 0.75, 14, 'rgba(255,255,255,.6)');
    }
    for (const px of [3, 43]) R(c, x + px, y + 16, 2, 30, STONE_L);
}

/** The laboratory: an alchemist's workshop of stone with a little dome and a telescope, a flask beside it that bubbles purple while a helper tests. 40 by 36. */
export function laboratory(c: Ctx, x: number, y: number, t: number, L: Lights, busy = false): void {
    R(c, x + 1, y + 34, 38, 2, 'rgba(0,0,0,.22)');
    stone(c, x + 2, y + 18, 30, 17);
    for (let row = 0; row < 10; row++) {
        const half = Math.round(Math.sqrt(1 - ((9 - row) / 10) ** 2) * 11);
        R(c, x + 17 - half, y + 8 + row, half * 2, 1, row % 3 === 0 ? '#3a4a7a' : '#4a5a8a');
    }
    for (const [sx, sy] of [
        [12, 11],
        [20, 9],
        [16, 14],
        [23, 15],
    ] as const)
        R(c, x + sx, y + sy, 0.75, 0.75, '#f8f0a0');
    // The telescope.
    for (let k = 0; k < 10; k++) R(c, x + 20 + k, y + 9 - k * 0.6, 2, 1.5, '#b08a3a');
    R(c, x + 29, y + 2.5, 2.5, 2.5, '#d8b050');
    R(c, x + 3, y + 17.5, 28, 1, STONE_L);
    door(c, x + 13, y + 25, 7, 10);
    pane(c, x + 6, y + 24, L);
    pane(c, x + 24, y + 24, L);
    if (currentSeason() === 'winter') R(c, x + 10, y + 7.5, 14, 1.5, SNOW);
    // The flask.
    R(c, x + 34, y + 12, 3, 6, '#e8f0f4');
    R(c, x + 33.5, y + 11, 4, 1, '#8a6a4a');
    R(c, x + 32, y + 18, 7, 16, '#e8f0f4');
    R(c, x + 33, y + 23, 5, 10, busy ? '#b060f0' : '#8a70a0');
    R(c, x + 33.5, y + 19, 1, 12, 'rgba(255,255,255,.8)');
    if (busy) {
        for (let k = 0; k < 3; k++) {
            const rise = (t * 6 + k * 4) % 14;
            R(c, x + 35 + Math.sin(t * 2 + k), y + 32 - rise, 1.5, 1.5, 'rgba(220,180,255,.9)');
        }
        if (L) L.push([x + 33, y + 23, 5, 10, '#b060f0']);
    }
}

/** The barn: a long timber barn under a deep thatched roof, a big door of planks with an owl hole above. 52 by 44. */
export function barn(c: Ctx, x: number, y: number): void {
    R(c, x + 1, y + 42, 50, 2, 'rgba(0,0,0,.22)');
    R(c, x + 4, y + 20, 44, 23, '#8a5a34');
    for (let k = 0; k < 44; k += 3) R(c, x + 4 + k, y + 20, 0.5, 23, '#6a4426');
    R(c, x + 4, y + 20, 1, 23, '#a87048');
    R(c, x + 42, y + 20, 6, 23, 'rgba(0,0,0,.15)');
    stone(c, x + 4, y + 40, 44, 3);
    R(c, x + 16, y + 25, 20, 18, WOOD_L);
    for (let k = 0; k < 20; k += 2.5) R(c, x + 16 + k, y + 25, 0.5, 18, WOOD);
    for (let k = 0; k < 10; k++) {
        R(c, x + 16 + k * 2, y + 25 + k * 1.8, 1.5, 1.5, WOOD_D);
        R(c, x + 34 - k * 2, y + 25 + k * 1.8, 1.5, 1.5, WOOD_D);
    }
    R(c, x + 15, y + 24, 22, 1.5, WOOD_D);
    gable(c, x, y + 3, 52, 17, THATCH, THATCH_D, THATCH_L);
    R(c, x + 24, y + 12, 4, 4, '#2a1a10');
    R(c, x + 25, y + 11, 2, 1, '#2a1a10');
}

/** The boat: a rowing boat of planks with a high curled prow, a small square sail with a leaf on it. */
export function boat(c: Ctx, x: number, y: number, t: number): void {
    const bob = Math.round(Math.sin(t * 2));
    y += bob;
    R(c, x + 4, y + 13 - bob, 26, 1.5, 'rgba(0,0,0,.15)');
    R(c, x + 3, y + 7, 28, 5, WOOD_L);
    R(c, x + 5, y + 12, 24, 1, WOOD);
    R(c, x + 3, y + 9.5, 28, 0.5, WOOD);
    R(c, x + 3, y + 7, 28, 1, '#a07048');
    // The curled prow.
    R(c, x + 30, y + 3, 2, 5, WOOD_L);
    R(c, x + 31, y + 1, 2, 3, WOOD_L);
    R(c, x + 32.5, y + 1.5, 1, 1, WOOD);
    R(c, x + 16, y - 10, 1, 17, WOOD);
    R(c, x + 17, y - 9, 10, 13, '#f0e8d4');
    R(c, x + 26, y - 9, 1, 13, '#d4c8b0');
    R(c, x + 20.5, y - 5, 3, 5, '#4a8a46');
    R(c, x + 21.5, y - 6, 1, 7, '#4a8a46');
    R(c, x + 21.75, y - 4, 0.5, 4, '#2e5a2e');
}

/** The lighthouse: a round tower of stone on the rocks with a crystal for a lamp, its beam sweeping while the VPN is on. */
export function lighthouse(c: Ctx, x: number, y: number, t: number, L: Lights, lit = true): void {
    R(c, x + 8, y + 41, 32, 5, STONE_D);
    R(c, x + 12, y + 39, 10, 4, STONE);
    R(c, x + 28, y + 40, 8, 3, STONE);
    for (let row = 0; row < 36; row++) {
        const half = 6.5 - row * 0.06;
        R(c, x + 24 - half, y + 6 + row, half * 2, 1, row % 3 === 0 ? STONE_D : STONE_L);
    }
    R(c, x + 27, y + 6, 3, 36, 'rgba(0,0,0,.12)');
    door(c, x + 22, y + 35, 4, 7);
    pane(c, x + 22.5, y + 22, L, 3, 4);
    R(c, x + 16, y + 3, 16, 3, WOOD_D);
    R(c, x + 16, y + 3, 16, 0.75, WOOD_L);
    R(c, x + 19, y - 3, 10, 6, '#2a2a30');
    R(c, x + 22, y - 2.5, 4, 5, lit ? MAGIC : '#6a7a8a');
    R(c, x + 23, y - 2, 1, 2, '#ffffff');
    cone(c, x + 24, y - 10, 12, 7, SLATE, SLATE_D);
    if (!lit) return;
    if (L) L.push([x + 19, y - 3, 10, 6, MAGIC]);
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
            `rgba(170,225,255,${(0.45 * (1 - f)).toFixed(2)})`,
        );
    }
}

/** A market stall on the island: a canvas awning on poles, potions and scrolls on the counter, a little flag per app. 32 by 30. */
export function booth(c: Ctx, x: number, y: number, pennants: string[], t: number, broken = false, look: BoothLook = 'fruit'): void {
    const colours = ['#b0503a', '#3a7a6a', '#6a4a8a', '#c89030', '#3a5a8a'];
    const accent = colours[Math.abs(look.length * 7 + look.charCodeAt(0)) % 5] ?? '#b0503a';
    R(c, x + 1, y + 28, 30, 2, 'rgba(0,0,0,.22)');
    R(c, x + 2, y + 5, 1.5, 23, WOOD);
    R(c, x + 28.5, y + 5, 1.5, 23, WOOD);
    R(c, x + 1, y + 18, 30, 10, WOOD_L);
    for (let k = 0; k < 30; k += 3) R(c, x + 1 + k, y + 18, 0.5, 10, WOOD);
    R(c, x + 1, y + 18, 30, 1, '#a07048');
    // The wares: a potion, a roll of scrolls, a jar of glowing seeds.
    R(c, x + 6, y + 13, 3, 5, accent);
    R(c, x + 7, y + 11.5, 1, 1.5, '#e8f0f4');
    R(c, x + 6.5, y + 13.5, 0.75, 2, 'rgba(255,255,255,.6)');
    for (let k = 0; k < 3; k++) R(c, x + 12 + k * 2.2, y + 14 + (k % 2), 2, 4 - (k % 2), '#f0e4c4');
    R(c, x + 21, y + 13, 5, 5, 'rgba(220,240,255,.5)');
    R(c, x + 21.5, y + 15, 4, 3, '#f8f0a0');
    R(c, x + 21.5, y + 12.5, 4, 1, WOOD);
    // The awning, scalloped.
    for (let k = 0; k < 32; k += 4) {
        R(c, x + k, y + 2, 2, 4, accent);
        R(c, x + k + 2, y + 2, 2, 4, '#f0e8d4');
        R(c, x + k + 0.5, y + 6, 3, 1, k % 8 ? '#f0e8d4' : accent);
    }
    pennants.forEach((color, i) => {
        const px = x + 4 + i * 8;
        R(c, px, y - 5, 0.75, 8, WOOD);
        const wave = Math.sin(t * 3 + i) > 0 ? 0.5 : 0;
        R(c, px + 1, y - 5 + wave, 4, 1.5, color);
        R(c, px + 1, y - 3.5 + wave, 2.5, 1.5, color);
    });
    if (broken) {
        // A broken stall: its awning torn on one side and an imp rummaging at the wares.
        R(c, x + 26, y + 2, 6, 5, 'rgba(0,0,0,.25)');
        imp(c, x + 16, y + 6, t);
    }
}

const LOBBY = 14;
const FLOOR = 9;

/** An epic as a keep of stone (ADR 0032): a gatehouse at the bottom, a storey per story with a band in its stage colour, scaffolding to do. */
export function flat(c: Ctx, x: number, ground: number, floors: FlatFloor[], look: FlatLook, t: number, L: Lights): void {
    const w = FLAT_W;
    R(c, x - 2, ground - 1, w + 4, 3, 'rgba(0,0,0,.22)');
    stone(c, x, ground - LOBBY, w, LOBBY);
    door(c, x + w / 2 - 4, ground - 11, 8, 11);
    pane(c, x + 6, ground - 10, L);
    pane(c, x + w - 10, ground - 10, L);
    const spots = look.windows === 3 ? [8, 22, 36] : [11, 33];
    floors.forEach((floor, i) => {
        const y = ground - LOBBY - (i + 1) * FLOOR;
        if (floor.stage === 'todo') {
            // Scaffolding of poles, nothing built yet.
            R(c, x + 3, y, 1, FLOOR, WOOD);
            R(c, x + w - 4, y, 1, FLOOR, WOOD);
            R(c, x + 3, y + FLOOR - 1, w - 6, 1, WOOD_L);
            return;
        }
        stone(c, x + 1, y, w - 2, FLOOR);
        R(c, x + 1, y + FLOOR - 2, w - 2, 2, STAGE_COLOR[floor.stage]);
        R(c, x + 1, y + FLOOR - 2, w - 2, 0.5, 'rgba(255,255,255,.4)');
        for (const sx of spots) {
            R(c, x + sx - 0.5, y + 0.5, 5, 5.5, STONE_D);
            R(c, x + sx, y + 1.5, 4, 4.5, floor.color ?? LIT);
            R(c, x + sx + 0.5, y + 1, 3, 0.5, floor.color ?? LIT);
            if (L) L.push([x + sx, y + 1.5, 4, 4.5]);
        }
        if (floor.blocked) for (let k = 0; k < 3; k++) imp(c, x + 6 + k * 15, y - 4, t + k);
    });
    const open = floors.some(f => f.stage !== 'done');
    const roofY = ground - LOBBY - floors.length * FLOOR;
    // Battlements along the top.
    for (let k = 0; k < w; k += 6) R(c, x + k, roofY - 3, 4, 3, STONE_L);
    R(c, x, roofY - 0.5, w, 1, STONE_D);
    if (open) {
        // A wooden crane with a block of stone floating up on a sparkle.
        R(c, x + 8, roofY - 16, 2, 13, WOOD);
        R(c, x + 8, roofY - 16, 28, 2, WOOD);
        R(c, x + 33, roofY - 14, 0.5, 4, '#c8b890');
        const lift = Math.sin(t * 2) * 1.5;
        R(c, x + 31, roofY - 10 + lift, 5, 4, STONE_L);
        R(c, x + 31, roofY - 10 + lift, 5, 0.75, '#ffffff');
        if (Math.sin(t * 8) > 0) R(c, x + 30, roofY - 6 + lift, 1, 1, MAGIC);
    } else {
        // Done: two turrets with flags.
        for (const tx of [4, w - 8]) {
            R(c, x + tx, roofY - 8, 4, 6, STONE);
            cone(c, x + tx + 2, roofY - 15, 6, 7, TYPE_ROOF.story, TYPE_ROOF_D.story);
            R(c, x + tx + 1.75, roofY - 19, 0.5, 4, WOOD_D);
            R(c, x + tx + 2.25, roofY - 19 + (Math.sin(t * 3 + tx) > 0 ? 0.5 : 0), 3, 1.5, '#d8b040');
        }
    }
}

// ---------- your private projects ----------

/** A windmill of stone with sails of cloth that turn. */
function windmill(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 8, y + 45, 34, 3, 'rgba(0,0,0,.22)');
    for (let row = 0; row < 26; row++) {
        const half = 7 + row * 0.25;
        R(c, x + 25 - half, y + 20 + row, half * 2, 1, row % 3 === 0 ? STONE_D : STONE);
    }
    R(c, x + 30, y + 20, 3, 26, 'rgba(0,0,0,.12)');
    cone(c, x + 25, y + 11, 18, 10, THATCH, THATCH_D);
    door(c, x + 22, y + 37, 6, 9);
    pane(c, x + 23, y + 26, L);
    const cx = x + 25,
        cy = y + 18;
    for (let k = 0; k < 4; k++) {
        const ang = t * 0.8 + (k * Math.PI) / 2;
        for (let r = 2; r < 16; r++) R(c, cx + Math.cos(ang) * r - 1, cy + Math.sin(ang) * r - 1, 2.5, 2.5, r % 4 ? '#f0e8d4' : WOOD);
    }
    R(c, cx - 1.5, cy - 1.5, 3, 3, WOOD_D);
}

/** A smithy: a low hall of stone, an anvil and a forge that glows in the open front, sparks over the chimney. */
function smithy(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.22)');
    stone(c, x + 4, y + 24, 40, 22);
    gable(c, x + 2, y + 12, 44, 12, SLATE, SLATE_D, SLATE_L);
    R(c, x + 10, y + 31, 18, 15, '#2a1e18');
    const glow = 0.7 + Math.sin(t * 4) * 0.2;
    c.globalAlpha = glow;
    R(c, x + 12, y + 38, 8, 6, '#ff8030');
    R(c, x + 13.5, y + 39.5, 5, 3, '#ffd060');
    c.globalAlpha = 1;
    if (L) L.push([x + 12, y + 38, 8, 6, '#ff8030']);
    R(c, x + 21, y + 40, 6, 2, '#4a4a54');
    R(c, x + 23, y + 42, 2, 4, '#3a3a44');
    pane(c, x + 34, y + 32, L);
    R(c, x + 36, y + 3, 6, 17, STONE_D);
    R(c, x + 36, y + 3, 1, 17, STONE);
    for (let k = 0; k < 4; k++) {
        const rise = (t * 8 + k * 4) % 14;
        R(c, x + 38 + Math.sin(t * 3 + k * 2) * 3, y + 2 - rise, 1, 1, rise < 7 ? '#ffb040' : '#c8c8c8');
    }
}

/** A house up in a great old oak, lanterns in the branches and a rope ladder down. */
function treehouse(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 6, y + 45, 38, 3, 'rgba(0,0,0,.22)');
    R(c, x + 21, y + 18, 8, 28, '#6a4a30');
    R(c, x + 21, y + 18, 2, 28, '#8a6444');
    R(c, x + 18, y + 43, 14, 3, '#6a4a30');
    const leaves =
        currentSeason() === 'autumn'
            ? ['#c87830', '#a85a28', '#e0a040']
            : currentSeason() === 'winter'
              ? ['#e8eef4', '#c8d4e0', '#ffffff']
              : ['#4a8a3a', '#2e6a2e', '#6aaa4a'];
    for (const [cx, cy, w] of [
        [12, 6, 20],
        [38, 4, 20],
        [25, 0, 24],
    ] as const) {
        R(c, x + cx - w / 2, y + cy + 1, w, 10, leaves[1] ?? '#2e6a2e');
        R(c, x + cx - w / 2 + 2, y + cy, w - 4, 10, leaves[0] ?? '#4a8a3a');
        R(c, x + cx - w / 2 + 3, y + cy + 1, w / 3, 2, leaves[2] ?? '#6aaa4a');
    }
    R(c, x + 13, y + 19, 24, 11, PLASTER);
    for (const fx of [13, 24, 35]) R(c, x + fx, y + 19, 2, 11, WOOD);
    gable(c, x + 11, y + 12, 28, 7, TYPE_ROOF.spike, TYPE_ROOF_D.spike, TYPE_ROOF_L.spike);
    pane(c, x + 18, y + 22, L);
    pane(c, x + 29, y + 22, L);
    R(c, x + 11, y + 30, 28, 1.5, WOOD_D);
    R(c, x + 33, y + 31, 0.5, 15, '#c8a878');
    R(c, x + 36, y + 31, 0.5, 15, '#c8a878');
    for (let k = 33; k < 46; k += 3) R(c, x + 33, y + k, 3.5, 0.75, WOOD_L);
    for (const [lx, ly] of [
        [6, 14],
        [44, 12],
    ] as const) {
        R(c, x + lx + 0.75, y + ly - 2, 0.5, 2, WOOD_D);
        R(c, x + lx, y + ly, 2, 2.5, Math.sin(t * 3 + lx) > -0.8 ? LIT : '#c8a040');
        if (L) L.push([x + lx, y + ly, 2, 2.5]);
    }
}

/** An inn: two storeys of timber and plaster leaning over the street, a hanging sign with a tankard. */
function inn(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.22)');
    stone(c, x + 8, y + 32, 32, 14);
    R(c, x + 6, y + 18, 36, 14, PLASTER);
    R(c, x + 37, y + 18, 5, 14, PLASTER_D);
    for (const fx of [6, 18, 30, 40]) R(c, x + fx, y + 18, 2, 14, WOOD);
    R(c, x + 6, y + 31, 36, 1.5, WOOD_D);
    for (let k = 0; k < 5; k++) R(c, x + 8 + k * 2, y + 19 + k * 2.4, 1.5, 1.5, WOOD);
    pane(c, x + 22, y + 22, L);
    pane(c, x + 33, y + 22, L);
    pane(c, x + 11, y + 36, L, 6, 5);
    pane(c, x + 31, y + 36, L, 6, 5);
    door(c, x + 21, y + 35, 7, 11);
    gable(c, x + 3, y + 4, 42, 14, TYPE_ROOF.story, TYPE_ROOF_D.story, TYPE_ROOF_L.story);
    R(c, x + 12, y + 1, 4, 8, STONE);
    snowCap(c, x + 12, y, 4);
    // The sign, swinging a little.
    R(c, x + 1, y + 27, 8, 1, '#2a2a30');
    const sway = Math.sin(t * 1.5) * 0.5;
    R(c, x + 2 + sway, y + 28, 0.5, 1.5, '#2a2a30');
    R(c, x + 7 + sway, y + 28, 0.5, 1.5, '#2a2a30');
    R(c, x + 1 + sway, y + 29.5, 7.5, 6, WOOD_L);
    R(c, x + 3 + sway, y + 30.5, 3, 4, '#d8b040');
    R(c, x + 6 + sway, y + 31.5, 1, 2, '#d8b040');
    R(c, x + 3 + sway, y + 30.5, 3, 1, '#ffffff');
}

/** A shrine: a small chapel of stone among the trees, a round window of coloured glass and a little bell tower. */
function shrine(c: Ctx, x: number, y: number, _t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.22)');
    stone(c, x + 10, y + 24, 30, 22);
    gable(c, x + 8, y + 12, 34, 12, SLATE, SLATE_D, SLATE_L);
    R(c, x + 22, y + 2, 6, 10, STONE);
    R(c, x + 23.5, y + 4, 3, 4, '#2a2a30');
    R(c, x + 24, y + 5.5, 2, 2, '#c8a040');
    cone(c, x + 25, y - 5, 8, 7, SLATE, SLATE_D);
    // The round window.
    for (let dy = -4; dy <= 4; dy++) {
        const half = Math.round(Math.sqrt(16 - dy * dy));
        R(c, x + 25 - half, y + 30 + dy, half * 2, 1, dy % 2 ? '#c0a0f0' : MAGIC);
    }
    R(c, x + 24.75, y + 26, 0.5, 8, STONE_D);
    R(c, x + 21, y + 29.75, 8, 0.5, STONE_D);
    if (L) L.push([x + 21, y + 26, 8, 8, '#c0a0f0']);
    arch(c, x + 13, y + 30, 4, 8, L, '#f8d080');
    arch(c, x + 33, y + 30, 4, 8, L, '#f8d080');
    door(c, x + 22, y + 37, 6, 9);
}

export function drawProjectBuilding(c: Ctx, x: number, y: number, building: Building, t: number, L: Lights): void {
    if (building === 'workshop') smithy(c, x, y, t, L);
    else if (building === 'treehouse') treehouse(c, x, y, t, L);
    else if (building === 'victorian') inn(c, x, y, t, L);
    else if (building === 'chapel') shrine(c, x, y, t, L);
    else windmill(c, x, y, t, L);
}

// ---------- people ----------

const SKIN = '#f0c8a0';
const LEATHER = '#6a4428';

/**
 * A helper or a colleague in Elderglen: a floppy felt hat in their hat colour with a feather, a tunic in their
 * colour with a leather belt, breeches and boots. The same box and options as the village's person.
 */
export function person(c: Ctx, x: number, y: number, body: string, hat: string, opt: PersonOptions = {}): void {
    x = Math.round(x) - 3;
    y = Math.round(y);
    R(c, x, y + 11, 7, 1, 'rgba(0,0,0,.2)');
    if (opt.pack) {
        // A knapsack with a rolled blanket, its colour saying how full the helper's memory is.
        const pack = { light: '#5a9ad0', heavy: '#e0b040', full: '#d0403a' }[opt.pack];
        R(c, x - 2.5, y + 4.5, 3.5, 5, LEATHER);
        R(c, x - 3, y + 3, 4.5, 2, pack);
        R(c, x - 3, y + 3, 4.5, 0.5, 'rgba(255,255,255,.35)');
        R(c, x - 2, y + 6.5, 1.5, 0.5, '#c8a040');
    }
    // The hat: a soft crown leaning back, a wide brim and a feather.
    R(c, x + 1.5, y - 2.5, 4, 2.5, hat);
    R(c, x + 1, y - 1.5, 1, 1.5, hat);
    R(c, x - 0.5, y - 0.25, 8, 1, hat);
    R(c, x + 1.5, y - 1, 4, 0.5, 'rgba(0,0,0,.25)');
    R(c, x + 5.5, y - 4, 0.75, 3, '#f0e8d4');
    R(c, x + 6, y - 4.5, 0.75, 1.5, '#f0e8d4');
    // The face, with hair at the side.
    R(c, x + 1, y + 0.75, 5, 4, SKIN);
    R(c, x + 1, y + 0.75, 1.25, 2.5, '#7a4a26');
    R(c, x + 2.75, y + 2, 0.75, 0.75, '#2a2028');
    R(c, x + 4.5, y + 2, 0.75, 0.75, '#2a2028');
    R(c, x + 4.75, y + 3.5, 1, 0.5, '#e89a80');
    // The tunic and the belt.
    R(c, x + 0.5, y + 4.75, 6, 5.25, body);
    R(c, x + 0.5, y + 4.75, 6, 0.75, 'rgba(255,255,255,.25)');
    R(c, x + 3.25, y + 4.75, 0.5, 1.5, 'rgba(0,0,0,.25)');
    R(c, x + 0.5, y + 7.5, 6, 0.75, LEATHER);
    R(c, x + 3, y + 7.4, 1, 1, '#c8a040');
    R(c, x + 5.5, y + 4.75, 1, 5.25, 'rgba(0,0,0,.12)');
    R(c, x - 0.5, y + 5, 1, 3.5, body);
    R(c, x - 0.5, y + 8.5, 1, 1, SKIN);
    if (opt.wave === undefined) {
        R(c, x + 6.5, y + 5, 1, 3.5, body);
        R(c, x + 6.5, y + 8.5, 1, 1, SKIN);
    } else if (opt.wave) {
        R(c, x + 7, y + 3.5, 1, 2.5, body);
        R(c, x + 7.5, y + 1.5, 1, 2, SKIN);
    } else {
        R(c, x + 6.5, y + 1.5, 1, 5, body);
        R(c, x + 6.5, y + 0.5, 1, 1, SKIN);
    }
    if (opt.sweat !== undefined && Math.floor(opt.sweat * 3) % 2 === 0) {
        R(c, x + 7, y + 0.5, 1, 1.5, '#9ad7ff');
        R(c, x - 1, y + 1.5, 1, 1.5, '#9ad7ff');
    }
    const step = opt.step ? 1 : 0;
    R(c, x + 1.5, y + 10, 1.5, 1 - step * 0.5, '#5a4a3a');
    R(c, x + 4, y + 10, 1.5, 0.5 + step * 0.5, '#5a4a3a');
    R(c, x + 1, y + 10.75 - step * 0.5, 2.5, 0.75, '#3a2618');
    R(c, x + 3.5, y + 10.75, 2.5, 0.75, '#3a2618');
    if (opt.clip) {
        // A scroll to note what was tried.
        R(c, x + 6, y + 5, 3, 4, '#f4ead0');
        R(c, x + 5.75, y + 4.75, 3.5, 0.75, '#c8b48a');
        R(c, x + 5.75, y + 8.75, 3.5, 0.75, '#c8b48a');
        R(c, x + 6.5, y + 6.25, 2, 0.5, '#8a7a5a');
        R(c, x + 6.5, y + 7.25, 1.5, 0.5, '#8a7a5a');
    }
    if (opt.hammer !== undefined) {
        // A wooden mallet.
        const up = opt.hammer;
        R(c, x + 7, y + (up ? 0 : 4), 0.75, 4, WOOD);
        R(c, x + 5.5, y + (up ? -1 : 3), 4, 2.5, WOOD_L);
        R(c, x + 5.5, y + (up ? -1 : 3), 4, 0.5, '#a07048');
    }
    if (opt.brush !== undefined) {
        // A wand, sweeping sparkles along.
        const bx = x + 8 + Math.round(opt.brush * 7);
        R(c, x + 6.5, y + 3, bx - x - 6, 0.75, WOOD_D);
        R(c, bx + 0.5, y + 2.5, 1, 1, MAGIC);
        R(c, bx + 2, y + 1.5, 0.75, 0.75, '#ffffff');
        R(c, bx + 1.5, y + 4, 0.75, 0.75, '#f8f0a0');
    }
}

/** The mayor: a green cloak, a chain of office and a tall staff topped with a golden acorn. */
export function mayor(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#2e6a3a', '#4a3a2a');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px - 1, py + 4.5, 1.5, 6, '#24542e');
    R(c, px + 1, py + 4.75, 5, 0.75, '#d8b040');
    R(c, px + 3, py + 5.5, 1, 1, '#d8b040');
    const lift = Math.sin(t * 0.9) > 0.6 ? -1 : 0;
    R(c, px + 7.5, py - 2 + lift, 0.75, 13, WOOD);
    R(c, px + 6.75, py - 4 + lift, 2.25, 2.5, '#d8b040');
    R(c, px + 6.5, py - 4.5 + lift, 2.75, 1, '#8a6a2a');
}

/** The postman: a messenger in red with a blue hat, a satchel at the hip and a sealed letter while there is mail. */
export function postman(c: Ctx, x: number, y: number, step: number, carrying: boolean): void {
    person(c, x, y, '#b0382e', '#3a5a9a', { step });
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px + 0.5, py + 4.75, 6, 0.75, LEATHER);
    R(c, px - 2, py + 6.5, 3, 3.5, LEATHER);
    R(c, px - 2, py + 6.5, 3, 1, '#8a5a34');
    if (carrying) {
        R(c, px + 6, py + 6, 4, 3, '#f4ead0');
        R(c, px + 7.5, py + 7, 1.25, 1.25, '#c0302a');
    }
}

/** The foreman of a tower: an orange tunic, a yellow hat and a plan it unrolls now and then. */
export function foreman(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#d07030', '#e0b040');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    const tap = Math.sin(t * 1.5) > 0.7 ? -0.5 : 0;
    R(c, px + 6, py + 5 + tap, 4, 4, '#f4ead0');
    R(c, px + 5.75, py + 4.75 + tap, 4.5, 0.75, '#c8b48a');
    R(c, px + 6.5, py + 6.25 + tap, 3, 0.5, '#5a7aa8');
    R(c, px + 6.5, py + 7.5 + tap, 2, 0.5, '#5a7aa8');
}

/** A bundle's site manager: a blue tunic, a pale hat and a slate it ticks things off on with chalk. */
export function siteManager(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#3a5a9a', '#e8e0d0');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px + 5.5, py + 5, 3.5, 4, WOOD_L);
    R(c, px + 6, py + 5.5, 2.5, 3, '#3a3a40');
    R(c, px + 6.5, py + 6, 1.5, 0.5, '#e8e8e8');
    if (Math.sin(t * 1.3) > 0.6) R(c, px + 6.5, py + 7.25, 1, 0.5, '#e8e8e8');
}

/** The tester you asked, asleep at the door, leaning on a staff, a Z of sparkles drifting up. */
export function dozingTester(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#3c5fa8', '#6a4a8a');
    R(c, x - 4, y + 1, 0.75, 10, WOOD);
    R(c, x - 4.5, y + 0.5, 1.75, 1.5, MAGIC);
    const k = (t * 0.4) % 1;
    const zx = x + 4 + k * 3,
        zy = y - 4 - k * 8;
    c.globalAlpha = 1 - k;
    R(c, zx, zy, 2.5, 0.5, MAGIC);
    R(c, zx + 1.5, zy + 0.5, 0.75, 0.75, MAGIC);
    R(c, zx + 0.75, zy + 1.25, 0.75, 0.75, MAGIC);
    R(c, zx, zy + 2, 2.5, 0.5, MAGIC);
    c.globalAlpha = 1;
}

// ---------- creatures ----------

/** Mixes two colours `#rrggbb` by f from 0 to 1. */
function mix(a: string, b: string, f: number): string {
    const p = (h: string, i: number): number => parseInt(h.slice(i, i + 2), 16);
    const ch = (i: number): string =>
        Math.round(p(a, i) + (p(b, i) - p(a, i)) * Math.max(0, Math.min(1, f)))
            .toString(16)
            .padStart(2, '0');
    return `#${ch(1)}${ch(3)}${ch(5)}`;
}

type Beast = {
    body: string;
    w: number;
    h: number;
    legs: number;
    ears?: 'up' | 'long' | 'round' | 'horns' | 'curls';
    /** Something special to the creature of Elderglen. */
    extra?: 'horn' | 'antlers' | 'flame' | 'bird' | 'moss' | 'quills' | 'fleece' | 'tusks' | 'shaggy' | 'neck';
    mane?: string;
};

/** Each kind of animal as a creature of Elderglen. */
const BEAST: Record<Species, Beast> = {
    dog: { body: '#a07850', w: 10, h: 4.5, legs: 2, ears: 'round', extra: 'shaggy' },
    cat: { body: '#3a3440', w: 9, h: 4, legs: 2, ears: 'up' },
    rabbit: { body: '#c8b090', w: 7, h: 4.5, legs: 1.5, ears: 'long', extra: 'antlers' },
    chicken: { body: '#f0e8d8', w: 6, h: 5, legs: 2, extra: 'bird' },
    parrot: { body: '#e86a30', w: 6, h: 5, legs: 2, extra: 'flame' },
    turtle: { body: '#6a8a50', w: 10, h: 3, legs: 1, extra: 'moss' },
    guineaPig: { body: '#8a6a4a', w: 8, h: 4, legs: 1, extra: 'quills' },
    sheep: { body: '#f0ece4', w: 10, h: 5, legs: 2, ears: 'curls', extra: 'fleece' },
    cow: { body: '#b0683a', w: 11, h: 5, legs: 2.5, ears: 'horns', extra: 'shaggy' },
    pig: { body: '#6a5040', w: 10, h: 5, legs: 1.5, ears: 'up', extra: 'tusks' },
    goat: { body: '#d8d0c0', w: 9, h: 4, legs: 2.5, ears: 'horns' },
    alpaca: { body: '#e8d8b8', w: 8, h: 4.5, legs: 3, ears: 'up', extra: 'neck' },
    horse: { body: '#f4f4f8', w: 11, h: 4.5, legs: 3, extra: 'horn', mane: '#c0a0f0' },
};

/**
 * A pull request as a creature of Elderglen, 14 by 10 like the village's animals, the head on the right: the
 * horse a unicorn, the parrot a firebird, the rabbit with little antlers, the guinea pig a hedgehog, the pig a
 * boar and the turtle with moss and a toadstool on its shell. Lying down it rests flat; grazing is the head down;
 * sick is pale with a little purple cloud of a curse over it.
 */
export function animal(c: Ctx, sp: Species, x: number, y: number, o: AnimalOptions = {}): void {
    x = Math.round(x);
    y = Math.round(y);
    const k = BEAST[sp] ?? BEAST.dog;
    c.save();
    if (o.flip) {
        c.translate(x * 2 + 14, 0);
        c.scale(-1, 1);
    }
    const g = o.graze ? 1.5 : 0,
        st = o.step ? 1 : 0,
        wag = o.lie ? 0 : o.wag ? 1 : 0;
    const body = o.sick ? mix(k.body, '#c8d0b0', 0.5) : k.body;
    const dark = mix(body, '#1a1418', 0.3);
    const light = mix(body, '#ffffff', 0.35);
    R(c, x + 1, y + 10, 12, 1, 'rgba(0,0,0,.18)');
    const legs = o.lie ? 0 : k.legs;
    const top = y + 10 - legs - k.h;
    if (legs)
        for (const [i, lx] of [1.5, 3.5, k.w - 2, k.w].entries()) {
            const h = legs - (i % 2 ? st * 0.5 : 0);
            R(c, x + lx, y + 10 - h, 1.25, h, dark);
            if (k.extra === 'horn' || sp === 'goat') R(c, x + lx, y + 9.5, 1.25, 0.5, '#5a5048');
        }
    R(c, x + 1, top + 0.5, k.w, k.h - 0.5, body);
    R(c, x + 1.5, top, k.w - 1, k.h, body);
    R(c, x + 2, top + 0.5, k.w - 3, 0.75, light);
    R(c, x + 1.5, top + k.h - 1, k.w - 1, 1, dark);
    // The tail.
    if (k.extra === 'flame') {
        for (let i = 0; i < 3; i++) R(c, x - 1.5 + i * 0.5, top + 1 + i - wag, 2.5, 1, ['#ffd040', '#ff9030', '#e04020'][i] ?? '#ff9030');
    } else if (k.mane) R(c, x, top + 0.5 - wag, 1.5, 3.5, k.mane);
    else R(c, x + 0.5, top + 1 - wag, 1, 1.5, k.extra === 'shaggy' ? dark : body);
    if (k.extra === 'moss') {
        // A domed shell with moss and a little toadstool.
        R(c, x + 2, top - 2.5, k.w - 2, 3, '#6a5a3a');
        R(c, x + 3, top - 3.5, k.w - 4, 1.5, '#5a4a30');
        R(c, x + 3, top - 4, k.w - 5, 1, '#5a9a40');
        R(c, x + 6, top - 6, 0.75, 2, '#f4ecdc');
        R(c, x + 5, top - 7, 3, 1.25, '#c8302a');
        R(c, x + 5.5, top - 7, 0.5, 0.5, '#ffffff');
    }
    if (k.extra === 'quills')
        for (let i = 0; i < 7; i++) R(c, x + 1.5 + i, top - 1.25 + (i % 2) * 0.5, 0.75, 2, i % 2 ? '#3a2a1a' : '#5a4430');
    if (k.extra === 'fleece')
        for (const [dx, dy] of [
            [1, -1],
            [4, -1.5],
            [7, -1],
            [2.5, 1.5],
            [6, 1.5],
        ] as const) {
            R(c, x + dx, top + dy, 3, 3, '#ffffff');
            R(c, x + dx + 2, top + dy + 2, 1, 1, '#e0d8cc');
        }
    if (k.extra === 'shaggy') for (let i = 2; i < k.w - 1; i += 2) R(c, x + i, top + k.h - 0.5, 1, 1, dark);
    // The head.
    const neck = (k.extra === 'neck' || k.extra === 'horn') && !o.lie ? 3 : 0;
    const hx = x + k.w - 1,
        hy = top - 2 - neck + g + (o.lie ? 1 : 0);
    if (neck) R(c, hx, hy + 2, 2.5, neck + 1, body);
    if (k.mane) for (let i = 0; i < neck + 3; i++) R(c, hx - 0.75, hy + i, 1, 1, i % 2 ? mix(k.mane, '#ffffff', 0.4) : k.mane);
    R(c, hx, hy, 4, 4, k.extra === 'fleece' ? '#3a3430' : body);
    R(c, hx + 0.5, hy, 2, 0.5, k.extra === 'fleece' ? '#5a5048' : light);
    const eye = sp === 'cat' ? '#e8d040' : '#1a1418';
    R(c, hx + 2.5, hy + 1, 1, 1, o.lie ? dark : eye);
    if (k.extra === 'bird' || k.extra === 'flame') {
        R(c, hx + 4, hy + 1.5, 1.5, 1, '#e0a030');
        R(c, x + 3, top + 1.5, 4, 2, dark);
        if (sp === 'chicken') R(c, hx + 1, hy - 1, 2, 1, '#d0302a');
        else {
            R(c, hx + 0.5, hy - 1.5, 1, 1.5, '#ffd040');
            R(c, hx + 1.75, hy - 1, 1, 1, '#ff9030');
        }
    }
    if (k.extra === 'tusks') {
        R(c, hx + 3, hy + 2, 2, 1.5, mix(body, '#e8a090', 0.4));
        R(c, hx + 3.5, hy + 1.25, 0.5, 1, '#f4ecdc');
    }
    if (k.extra === 'horn') {
        for (let i = 0; i < 4; i++) R(c, hx + 2.5 + i * 0.4, hy - 1 - i, 0.75, 1, i % 2 ? '#f0d080' : '#ffe8a0');
        R(c, hx + 3.5, hy + 2.5, 1, 1, '#c8c0c8');
    }
    if (k.ears === 'up') {
        R(c, hx + 0.5, hy - 1.5, 1, 1.5, body);
        R(c, hx + 2.5, hy - 1.5, 1, 1.5, body);
    } else if (k.ears === 'long') {
        R(c, hx + 0.5, hy - 3.5, 1, 3.5, body);
        R(c, hx + 2, hy - 3, 1, 3, body);
        R(c, hx + 0.75, hy - 3, 0.5, 2.5, light);
    } else if (k.ears === 'round') R(c, hx - 0.5, hy - 0.5, 1.5, 2, dark);
    else if (k.ears === 'horns') {
        R(c, hx - 0.5, hy - 1, 1.5, 1, '#e8dcc0');
        R(c, hx - 1, hy - 2, 1, 1, '#e8dcc0');
        R(c, hx + 3, hy - 1.5, 1, 1.5, '#e8dcc0');
    } else if (k.ears === 'curls') {
        R(c, hx - 1, hy + 0.5, 1.5, 2, '#c8b890');
        R(c, hx - 1.5, hy + 2, 1, 1, '#c8b890');
    }
    if (k.extra === 'antlers') {
        R(c, hx + 1, hy - 5, 0.5, 2, '#a08060');
        R(c, hx + 0.25, hy - 5.5, 1, 0.5, '#a08060');
        R(c, hx + 2.5, hy - 4.5, 0.5, 1.5, '#a08060');
        R(c, hx + 2.5, hy - 5, 1, 0.5, '#a08060');
    }
    if (o.sick && !o.lie) {
        R(c, hx - 1, hy - 4, 5, 1.5, 'rgba(140,90,180,.7)');
        R(c, hx, hy - 5, 3, 1, 'rgba(140,90,180,.6)');
        R(c, hx + 1, hy - 3, 0.75, 0.75, '#e0c0ff');
    }
    c.restore();
}

/** A toadstool cap w wide, rounded, in a colour with pale spots; snow on it in winter. */
function cap(c: Ctx, cx: number, y: number, w: number, h: number, col: string): void {
    for (let row = 0; row < h; row++) {
        const half = (w / 2) * Math.sqrt(1 - ((h - row - 0.5) / h) ** 2);
        R(c, cx - half, y + row, half * 2, 1, row === h - 1 ? mix(col, '#000000', 0.25) : col);
    }
    R(c, cx - w / 4, y + 0.75, w / 6, 0.75, mix(col, '#ffffff', 0.35));
    for (const [dx, dy] of [
        [-0.3, 0.45],
        [0.12, 0.25],
        [0.28, 0.6],
    ] as const)
        R(c, cx + dx * w, y + dy * h, 1.5, 1, '#f8f0e4');
    if (currentSeason() === 'winter') R(c, cx - w / 4, y - 0.5, w / 2, 1.25, SNOW);
}

/** A kennel: a little toadstool house, a doorway in the stem, the cap in the resident's colour. */
export function kennel(c: Ctx, x: number, y: number, roof = '#c8302a', occupant?: (c: Ctx) => void): void {
    R(c, x + 1, y + 12, 13, 1.5, 'rgba(0,0,0,.2)');
    R(c, x + 3, y + 5, 9, 7, '#f0e6d0');
    R(c, x + 10, y + 5, 2, 7, '#d8cab0');
    R(c, x + 5, y + 7, 5, 5, '#2a2018');
    R(c, x + 5.5, y + 6.5, 4, 0.5, '#2a2018');
    if (occupant) {
        c.save();
        c.beginPath();
        c.rect(x + 5, y + 7, 5, 5);
        c.clip();
        occupant(c);
        c.restore();
    }
    cap(c, x + 7.5, y - 1, 15, 6, roof);
}

/** A pack's big kennel: a tall toadstool with a doorway on each of two floors, 14 by 24 (ADR 0078). */
export function bigKennel(
    c: Ctx,
    x: number,
    y: number,
    roof: string,
    occupants: ((c: Ctx, dx: number, dy: number) => void)[],
    more = false,
): void {
    R(c, x + 1, y + 24, 13, 1.5, 'rgba(0,0,0,.2)');
    R(c, x + 2.5, y + 5, 10, 19, '#f0e6d0');
    R(c, x + 10.5, y + 5, 2, 19, '#d8cab0');
    R(c, x + 2, y + 15, 11, 1, '#d8cab0');
    const doors: [number, number, number][] = [
        [x + 4, y + 7, 6],
        [x + 4, y + 17, 7],
    ];
    doors.forEach(([dx, dy, h], i) => {
        R(c, dx, dy, 6, h, '#2a2018');
        const occupant = occupants[i];
        if (!occupant) return;
        c.save();
        c.beginPath();
        c.rect(dx, dy, 6, h);
        c.clip();
        occupant(c, dx - 7, dy - 3);
        c.restore();
    });
    cap(c, x + 7.5, y - 1, 16, 6, roof);
    if (more) {
        R(c, x + 10, y - 4, 5, 4, '#f4ead0');
        R(c, x + 11, y - 2.5, 3, 0.75, roof);
        R(c, x + 12, y - 3.5, 0.75, 3, roof);
    }
}

/** The lamp beside a house: a lantern hanging from a crooked post, glowing in the resident's colour, fireflies round it while it burns. */
export function lamp(c: Ctx, lx: number, ly: number, col: string, state: LampState, t: number, L: Lights): void {
    const waiting = state === 'waiting';
    const on = state === 'working' || (waiting && Math.floor(t * 2) % 2 === 0);
    if (on) {
        R(c, lx - 4, ly - 2, 16, 13, 'rgba(255,240,200,.14)');
        R(c, lx - 2, ly, 12, 9, 'rgba(255,240,200,.2)');
    }
    R(c, lx + 4.5, ly - 1, 1.5, 38, WOOD);
    R(c, lx + 4.5, ly - 1, 0.5, 38, WOOD_L);
    R(c, lx + 2, ly - 1, 3, 1, WOOD);
    R(c, lx + 2, ly - 1, 0.5, 2, '#3a3a40');
    R(c, lx + 3, ly + 35, 4, 2, STONE);
    const glass = on ? (waiting ? '#ffb070' : mix(col, '#ffffff', 0.45)) : mix(col, '#2a2a30', 0.4);
    R(c, lx, ly + 1, 5, 1, '#3a3a40');
    R(c, lx + 0.5, ly + 2, 4, 5, glass);
    R(c, lx + 2.25, ly + 2, 0.5, 5, '#3a3a40');
    R(c, lx, ly + 7, 5, 1, '#3a3a40');
    R(c, lx + 1.5, ly, 2, 1, '#3a3a40');
    if (on) {
        if (L) L.push([lx + 0.5, ly + 2, 4, 5, glass]);
        for (let k = 0; k < 2; k++) {
            const a = t * 1.2 + k * 3;
            if (Math.sin(t * 4 + k) > -0.4) R(c, lx + 2.5 + Math.cos(a) * 5, ly + 4 + Math.sin(a * 1.4) * 3, 0.75, 0.75, '#f8f0a0');
        }
    }
    snowCap(c, lx + 0.5, ly + 0.5, 4);
}

// ---------- bundles ----------

/** A bundle's site hut: a lodge of logs under thatch, a lit window, a door of planks and a banner on a pole. */
export function siteHut(c: Ctx, x: number, y: number): void {
    const W = 40,
        H = 24,
        top = y - H;
    R(c, x + 1, y - 1, W - 2, 1, 'rgba(0,0,0,.2)');
    R(c, x + 1, top + 9, W - 2, H - 10, WOOD_L);
    for (let k = 0; k < H - 10; k += 2.5) R(c, x + 1, top + 9 + k, W - 2, 0.75, WOOD);
    R(c, x, top + 9, 1.5, H - 10, WOOD_D);
    R(c, x + W - 1.5, top + 9, 1.5, H - 10, WOOD_D);
    gable(c, x - 2, top, W + 4, 9, THATCH, THATCH_D, THATCH_L);
    pane(c, x + 5, top + 12, null, 8, 5);
    door(c, x + 25, top + 12, 7, H - 13);
    R(c, x + 36, top - 6, 0.75, 16, WOOD_D);
    R(c, x + 36.75, top - 6, 5, 3.5, TYPE_ROOF.story);
    R(c, x + 36.75, top - 2.5, 3, 1, TYPE_ROOF.story);
}

/** A finished bundle's memorial: a standing stone with runes that glow softly, ivy at its foot. */
export function memorial(c: Ctx, x: number, y: number): void {
    const W = 16;
    R(c, x + 1, y - 1, W - 2, 1, 'rgba(0,0,0,.2)');
    R(c, x + 4, y - 19, 8, 18, STONE);
    R(c, x + 5, y - 20.5, 6, 1.5, STONE);
    R(c, x + 6, y - 21.5, 3, 1, STONE);
    R(c, x + 4, y - 19, 1, 18, STONE_L);
    R(c, x + 10, y - 19, 2, 18, STONE_D);
    const glow = 0.6 + Math.sin(Date.now() / 900) * 0.3;
    c.globalAlpha = glow;
    for (const ry of [-17, -13, -9]) {
        R(c, x + 7, y + ry, 0.75, 3, MAGIC);
        R(c, x + 7, y + ry, 2, 0.75, MAGIC);
        R(c, x + 8, y + ry + 1.5, 1, 0.75, MAGIC);
    }
    c.globalAlpha = 1;
    for (let k = 0; k < 6; k++) R(c, x + 3 + k * 1.8, y - 2 - (k % 3), 1.5, 1.5 + (k % 3), '#3e7a34');
    snowCap(c, x + 5, y - 21, 6);
}

// ---------- small things ----------

/** A moving van as a covered wagon: a canvas hood over a bed of planks, wooden wheels, open at the back with crates while it waits. 34 by 20. */
export function movingVan(c: Ctx, x: number, y: number, t: number, L: Lights, driving = false): void {
    const bob = driving ? Math.round(Math.sin(t * 8) * 0.4) : 0;
    R(c, x + 2, y + 18, 31, 2, 'rgba(0,0,0,.2)');
    y += bob;
    R(c, x + 1, y + 10, 30, 4, WOOD_L);
    for (let k = 0; k < 30; k += 3) R(c, x + 1 + k, y + 10, 0.5, 4, WOOD);
    R(c, x + 1, y + 10, 30, 0.75, '#a07048');
    // The hood of canvas on its hoops.
    for (let row = 0; row < 9; row++) {
        const inset = Math.max(0, 3 - row) * 1.2;
        R(c, x + 2 + inset, y + 1 + row, 26 - inset * 2, 1, row % 3 === 0 ? '#e0d4b8' : '#f0e8d4');
    }
    for (const hx of [8, 15, 22]) R(c, x + 2 + hx, y + 1, 0.5, 9, '#c8b890');
    if (currentSeason() === 'winter') R(c, x + 6, y + 0.5, 18, 1.5, SNOW);
    // The front: a seat and a lantern.
    R(c, x + 30, y + 7, 3, 3, WOOD);
    R(c, x + 32.5, y + 4, 0.5, 3, WOOD_D);
    R(c, x + 32, y + 5, 1.75, 2, LIT);
    if (L) L.push([x + 32, y + 5, 1.75, 2]);
    if (!driving) {
        R(c, x + 2, y + 3, 6, 7, '#3a2a1e');
        R(c, x + 2.5, y + 6, 4, 4, WOOD_L);
        R(c, x + 2.5, y + 6, 4, 0.5, '#a07048');
        R(c, x + 4, y + 4, 3, 2, '#b0503a');
    }
    for (const wx of [4, 24]) {
        const turn = driving ? Math.floor(t * 8) % 2 : 0;
        R(c, x + wx, y + 13, 5, 5, WOOD_D);
        R(c, x + wx + 0.75, y + 13.75, 3.5, 3.5, WOOD_L);
        R(c, x + wx + 2.25, y + 13.5, 0.5, 4, WOOD_D);
        R(c, x + wx + 0.5, y + 15.25, 4, 0.5, WOOD_D);
        R(c, x + wx + 2 + turn * 0.5, y + 15, 1, 1, '#3a3a40');
    }
}

/** A mailbox: a little wooden box with a pitched roof on a post; a letter with a red seal peeps out while one is unread. */
export function mailbox(c: Ctx, x: number, y: number, flagUp: boolean, t: number): void {
    R(c, x + 1, y + 13, 7, 1, 'rgba(0,0,0,.2)');
    R(c, x + 3.5, y + 6, 1.5, 7, WOOD);
    R(c, x + 1, y + 2.5, 7, 4, WOOD_L);
    R(c, x + 1, y + 2.5, 1, 4, '#a07048');
    for (let row = 0; row < 3; row++) R(c, x + 0.5 + (2 - row) * 1.2, y - 0.5 + row, 8 - (2 - row) * 2.4, 1, TYPE_ROOF.story);
    R(c, x + 2.5, y + 4, 4, 0.75, WOOD_D);
    snowCap(c, x + 2, y - 1, 5);
    if (flagUp) {
        const pop = Math.floor(t * 2) % 2 ? -0.5 : -1;
        R(c, x + 2.5, y + 2.5 + pop, 4, 2, '#f4ead0');
        R(c, x + 4, y + 3 + pop, 1, 1, '#c0302a');
    }
}

/** A sparrow as a robin: brown with a red breast, pecking, or flying off with its wings up or down. */
export function bird(c: Ctx, x: number, y: number, pose: 'stand' | 'peck' | 'wingsUp' | 'wingsDown', facing: 1 | -1): void {
    const at = (dx: number, w: number): number => (facing === 1 ? x + dx : x - dx - w);
    const body = '#8a6a4a',
        back = '#6a4a30';
    if (pose === 'stand' || pose === 'peck') {
        R(c, at(-2, 5), y + 0.5, 5, 0.5, 'rgba(0,0,0,.15)');
        R(c, at(-0.5, 0.5), y - 1, 0.5, 1, '#4a3a2a');
        R(c, at(1, 0.5), y - 1, 0.5, 1, '#4a3a2a');
    }
    const hy = pose === 'peck' ? y - 2.5 : y - 4.5;
    R(c, at(-2, 4), y - 3.5, 4, 2.5, body);
    R(c, at(-3, 1.5), y - 4, 1.5, 1, back);
    R(c, at(-1.5, 3), y - 3.5, 3, 1, back);
    R(c, at(0.5, 2), y - 2.75, 2, 1.5, '#d8603a');
    R(c, at(1.5, 2.5), hy, 2.5, 2, body);
    R(c, at(2, 1.5), hy + 1, 1.5, 1, '#d8603a');
    R(c, at(3, 0.5), hy + 0.5, 0.5, 0.5, '#1a1418');
    R(c, at(4, 1), hy + 1, 1, 0.5, '#3a3028');
    if (pose === 'wingsUp') {
        R(c, at(-1, 2), y - 6, 2, 2.5, back);
        R(c, at(-0.5, 1), y - 7, 1, 1, back);
    } else if (pose === 'wingsDown') R(c, at(-1, 2.5), y - 1.5, 2.5, 2, back);
}

/** Weeds round a house nobody touched: thistles and nettles, then cobwebs on the hill, then brambles creeping up over it. */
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
        R(c, tx + 0.75, ty - 4, 0.5, 4, '#4a6a34');
        R(c, tx - 0.5, ty - 2.5, 1.5, 0.5, '#4a6a34');
        R(c, tx + 1, ty - 1.5, 1.5, 0.5, '#4a6a34');
        if (i % 2) R(c, tx, ty - 5, 2, 1.5, '#9a5ab0');
    }
    if (level >= 2)
        for (const [wx, wy] of [
            [x + 11, y + 26],
            [x + 33, y + 25],
        ]) {
            for (let k = 0; k < 5; k++) R(c, wx + k, wy + k, 1, 0.5, 'rgba(255,255,255,.7)');
            for (let k = 0; k < 5; k++) R(c, wx + 4 - k, wy + k, 1, 0.5, 'rgba(255,255,255,.7)');
            R(c, wx, wy + 2, 5, 0.5, 'rgba(255,255,255,.55)');
            R(c, wx + 2, wy + 2, 1, 1, '#1a1418');
        }
    if (level === 3)
        for (let i = 0; i < 6; i++) {
            const bx = x + 6 + rnd() * 36;
            const len = 6 + rnd() * 10;
            for (let k = 0; k < len; k++) {
                R(c, bx + Math.sin(k * 0.7 + i) * 1.5, y + 45 - k, 1, 1, '#3a5a2a');
                if (k % 3 === 0) R(c, bx + 1 + Math.sin(k * 0.7 + i) * 1.5, y + 45 - k, 1, 0.5, '#5a3a4a');
            }
        }
}

/** A heap of fallen leaves for the sweeper. */
export function leafPile(c: Ctx, x: number, y: number, size: 1 | 2 | 3): void {
    const w = 4 + size * 3,
        h = 1 + size;
    R(c, x - w / 2, y, w, 0.5, 'rgba(0,0,0,.15)');
    for (let row = 0; row < h; row++) {
        const rw = w - row * 2.5;
        if (rw <= 0) break;
        R(c, x - rw / 2, y - row - 1, rw, 1, row % 2 ? '#c87830' : '#a85a28');
    }
    for (let i = 0; i < 2 + size * 2; i++)
        R(c, x - w / 2 + ((i * 37) % 10) / (10 / w), y - 1 - (i % h), 1, 0.75, ['#e0a040', '#d06a28', '#8a4a20'][i % 3] ?? '#e0a040');
}

/** The sweeper's broom: a besom of twigs bound to a crooked handle. */
export function broom(c: Ctx, x: number, y: number, swish: number): void {
    const foot = x + 5 + swish * 2;
    for (let i = 0; i <= 8; i++) R(c, x + ((foot - x) * i) / 8, y + i, 1, 1, i % 3 ? WOOD : WOOD_L);
    R(c, foot - 1, y + 8, 3, 1, '#c8a040');
    for (let k = 0; k < 6; k++) R(c, foot - 2.5 + k, y + 9, 0.75, 2 + (k % 2) * 0.5, '#a08050');
}

/** A food bowl: a wooden bowl of berries and acorns, fewer as it gets hungry, wobbling when long empty. 7 by 3. */
export function foodBowl(c: Ctx, x: number, y: number, hunger: 0 | 1 | 2 | 3, t = 0): void {
    const wob = hunger === 3 && Math.sin(t * 6) > 0 ? 0.5 : 0;
    R(c, x, y + 3, 7, 0.5, 'rgba(0,0,0,.15)');
    R(c, x + wob, y + 1, 7, 2, WOOD_L);
    R(c, x + 0.5 + wob, y + 1, 6, 0.5, '#a07048');
    const n = [4, 2, 1, 0][hunger] ?? 0;
    for (let i = 0; i < n; i++) R(c, x + 1 + i * 1.3, y + 0.25, 1, 1, i % 2 ? '#8a5a2a' : '#b0303a');
}

/** A slate in a wooden frame beside the barn with a tally of the animals in chalk, strokes in groups of five. 22 by 19. */
export function barnTally(c: Ctx, x: number, y: number, count: number): void {
    R(c, x + 4, y + 13, 1.5, 6, WOOD);
    R(c, x + 16.5, y + 13, 1.5, 6, WOOD);
    R(c, x, y, 22, 14, WOOD_L);
    R(c, x + 1, y + 1, 20, 12, '#3a3e44');
    const shown = Math.min(count, 20);
    for (let i = 0; i < shown; i++) {
        const group = Math.floor(i / 5);
        const gx = x + 3 + (group % 2) * 9,
            gy = y + 3 + Math.floor(group / 2) * 5;
        if (i % 5 < 4) R(c, gx + (i % 5) * 2, gy, 1, 4, '#e8e8e0');
        else for (let k = 0; k < 8; k++) R(c, gx - 1 + k, gy + 3 - Math.floor(k / 3), 1, 1, '#e8e8e0');
    }
    snowCap(c, x, y - 1, 22);
}

/** The newspaper: a rolled scroll tied with a red ribbon, lying on the ground. 7 by 4. */
export function newspaper(c: Ctx, x: number, y: number): void {
    R(c, x + 0.5, y + 3.5, 7, 1, 'rgba(0,0,0,.15)');
    R(c, x, y + 1, 7, 2.5, '#f4ead0');
    R(c, x, y + 1, 1, 2.5, '#c8b48a');
    R(c, x + 6, y + 1, 1, 2.5, '#c8b48a');
    R(c, x + 3, y + 0.5, 1, 3.5, '#c0302a');
}

/** A lead between a helper and an animal: a rope of twisted hemp. */
export function lead(c: Ctx, x0: number, y0: number, x1: number, y1: number): void {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
        const f = i / n;
        R(c, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * 3, 0.75, 0.75, i % 2 ? '#a08050' : '#c8a870');
    }
}

/** A plot for sale: a wooden sign on a post with a golden key painted on it. */
export function forSale(c: Ctx, x: number, y: number): void {
    R(c, x + 53, y + 34, 1.5, 12, WOOD);
    R(c, x + 47, y + 25, 14, 9, WOOD_L);
    R(c, x + 47, y + 25, 14, 1, '#a07048');
    R(c, x + 47, y + 33, 14, 1, WOOD);
    R(c, x + 50, y + 28, 3, 3, '#d8b040');
    R(c, x + 51, y + 29, 1, 1, WOOD_L);
    R(c, x + 53, y + 29, 5, 1, '#d8b040');
    R(c, x + 56, y + 30, 1, 1.5, '#d8b040');
    R(c, x + 57.5, y + 30, 1, 1, '#d8b040');
    snowCap(c, x + 47, y + 24, 14);
}

/** A signpost that fell over: the post lying in the grass, its arrow board cracked. */
export function fallenSignpost(c: Ctx, x: number, y: number): void {
    R(c, x, y + 4, 16, 1.5, 'rgba(0,0,0,.15)');
    R(c, x, y + 2, 10, 1.5, WOOD);
    R(c, x + 8, y, 6, 4, WOOD_L);
    R(c, x + 14, y + 1, 1.5, 2, WOOD_L);
    R(c, x + 11, y, 0.5, 4, WOOD_D);
    R(c, x + 3, y + 3.5, 1, 1, WOOD_L);
}

/** A pole for the bunting: a pole wound with a ribbon, a crown of flowers on top. */
export function partyPole(c: Ctx, x: number, y: number): void {
    R(c, x - 1, y, 4, 1, 'rgba(0,0,0,.15)');
    R(c, x, y - 22, 2, 22, WOOD_L);
    for (let k = 0; k < 22; k += 4) R(c, x, y - 22 + k, 2, 1.5, '#c03a58');
    R(c, x - 1.5, y - 24, 5, 2, '#3e7a34');
    for (const [dx, col] of [
        [-1.5, '#f8f0a0'],
        [0.5, '#f0a0c0'],
        [2.5, '#c0a0f0'],
    ] as const)
        R(c, x + dx, y - 24.5, 1, 1, col);
}

/** A decoration for a merged pull request, in a 16 pixel cell: one of the glen's own treasures, the same per look. */
export function decoration(c: Ctx, x: number, y: number, look: DecorationLook, t: number, L: Lights): void {
    let h = 0;
    for (const ch of look) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    R(c, x + 2, y + 14, 12, 2, 'rgba(0,0,0,.15)');
    switch (h % 6) {
        case 0: {
            // A cluster of toadstools.
            for (const [dx, hgt, w] of [
                [3, 6, 6],
                [9, 9, 7],
                [12, 4, 4],
            ] as const) {
                R(c, x + dx + w / 2 - 0.75, y + 14 - hgt, 1.5, hgt, '#f4ecdc');
                R(c, x + dx, y + 13 - hgt, w, 2, '#c8302a');
                R(c, x + dx + 0.5, y + 12 - hgt, w - 1, 1, '#c8302a');
                R(c, x + dx + 1, y + 12.5 - hgt, 1, 0.75, '#ffffff');
            }
            break;
        }
        case 1: {
            // A cluster of crystals, glowing.
            for (const [dx, hgt, col] of [
                [4, 7, '#8ad8ff'],
                [7, 11, '#b0e8ff'],
                [10, 6, '#c0a0f0'],
            ] as const) {
                R(c, x + dx, y + 14 - hgt, 2.5, hgt, col);
                R(c, x + dx + 0.5, y + 13 - hgt, 1.5, 1, col);
                R(c, x + dx, y + 14 - hgt, 0.75, hgt, '#ffffff');
            }
            if (L) L.push([x + 4, y + 3, 9, 11, MAGIC]);
            break;
        }
        case 2: {
            // A garden gnome with a red cap.
            R(c, x + 5, y + 8, 6, 6, '#3a5a9a');
            R(c, x + 5.5, y + 5, 5, 3, SKIN);
            R(c, x + 5.5, y + 7, 5, 3, '#f0ece4');
            for (let row = 0; row < 5; row++) R(c, x + 8 - row * 0.6, y + row, row * 1.2 + 1, 1, '#c8302a');
            R(c, x + 6.75, y + 5.5, 0.75, 0.75, '#1a1418');
            R(c, x + 8.5, y + 5.5, 0.75, 0.75, '#1a1418');
            R(c, x + 5, y + 13, 6, 1, '#4a3a2a');
            break;
        }
        case 3: {
            // A jar of fireflies.
            R(c, x + 4, y + 3, 8, 11, 'rgba(220,240,255,.45)');
            R(c, x + 5, y + 1.5, 6, 1.5, WOOD);
            for (let i = 0; i < 4; i++) {
                const a = t * 1.5 + i * 1.6;
                R(c, x + 7.5 + Math.cos(a) * 2.5, y + 8 + Math.sin(a * 1.3) * 3.5, 1, 1, '#f8f0a0');
            }
            R(c, x + 4.5, y + 4, 0.75, 9, 'rgba(255,255,255,.7)');
            if (L) L.push([x + 4, y + 3, 8, 11, '#f8f0a0']);
            break;
        }
        case 4: {
            // A pumpkin with a curly stalk.
            R(c, x + 3, y + 7, 10, 7, '#e07a28');
            R(c, x + 4, y + 6, 8, 9, '#e07a28');
            R(c, x + 6, y + 6, 0.75, 8, '#b85a18');
            R(c, x + 9.5, y + 6, 0.75, 8, '#b85a18');
            R(c, x + 4.5, y + 7, 1, 3, '#f8a050');
            R(c, x + 7.5, y + 3.5, 1.5, 2.5, '#4a6a2a');
            R(c, x + 9, y + 3.5, 1.5, 0.75, '#4a6a2a');
            break;
        }
        default: {
            // A rune stone, a glowing ring carved in it.
            R(c, x + 4, y + 4, 8, 10, STONE);
            R(c, x + 5, y + 3, 6, 1, STONE);
            R(c, x + 4, y + 4, 1, 10, STONE_L);
            R(c, x + 10.5, y + 4, 1.5, 10, STONE_D);
            const glow = 0.6 + Math.sin(t * 2 + x) * 0.3;
            c.globalAlpha = glow;
            for (let k = 0; k < 8; k++) {
                const a = (k / 8) * Math.PI * 2;
                R(c, x + 7.6 + Math.cos(a) * 2.2, y + 8.6 + Math.sin(a) * 2.2, 0.75, 0.75, MAGIC);
            }
            R(c, x + 7.6, y + 8.6, 0.75, 0.75, MAGIC);
            c.globalAlpha = 1;
            if (L) L.push([x + 6, y + 5.5, 4, 6, MAGIC]);
        }
    }
}

// ---------- the river, the sky and what drifts ----------

/** Motes of old magic drifting slowly up over the glen, glowing and fading. Drawn over the view. */
export function motes(c: Ctx, w: number, h: number, t: number): void {
    const n = Math.min(40, Math.round((w * h) / 50000));
    for (let i = 0; i < n; i++) {
        const speed = 4 + ((i * 31) % 6);
        const mx = ((i * 7919) % w) + Math.sin(t * 0.5 + i) * 10;
        const my = h - ((((i * 104729) % h) + t * speed) % (h + 10));
        const glow = 0.5 + Math.sin(t * 2 + i * 1.7) * 0.4;
        if (glow < 0.2) continue;
        c.globalAlpha = glow * 0.35;
        R(c, mx - 1, my - 1, 3, 3, i % 3 ? '#f8f0a0' : MAGIC);
        c.globalAlpha = glow;
        R(c, mx, my, 1, 1, i % 3 ? '#fffbe0' : '#e0f6ff');
    }
    c.globalAlpha = 1;
}

/** On the river: glints of light, and now and then a sparkle of magic, a star of four points. */
export function twinkle(c: Ctx, points: [number, number, number][], t: number): void {
    for (const [x, y, phase] of points) {
        const k = (t * 0.5 + phase) % 1;
        c.globalAlpha = 0.8 * Math.sin(k * Math.PI);
        R(c, x - 1, y, 2.5, 0.5, '#ffffff');
        if (Math.sin(t * 1.7 + phase * 9) > 0.92) {
            c.globalAlpha = 0.9;
            R(c, x + 2, y - 2, 0.5, 4, MAGIC);
            R(c, x + 0.25, y - 0.25, 4, 0.5, MAGIC);
            R(c, x + 2, y - 0.25, 0.5, 0.5, '#ffffff');
        }
    }
    c.globalAlpha = 1;
}

/**
 * After a deploy a rainbow of soft light arcs over the island, sparkles along its bands, and paper lanterns
 * drift up round it into the sky.
 */
export function rainbow(c: Ctx, cx: number, cy: number, radius: number, alpha: number): void {
    const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = still ? 0 : Date.now() / 1000;
    c.lineWidth = 3;
    ['#f08080', '#f0b060', '#f0e080', '#90d890', '#8ad8ff', '#b8a0f0'].forEach((col, i) => {
        c.globalAlpha = alpha * 0.85;
        c.strokeStyle = col;
        c.beginPath();
        c.arc(cx, cy, radius - i * 3, Math.PI, 0);
        c.stroke();
    });
    // Sparkles running along the arc.
    c.globalAlpha = alpha;
    for (let i = 0; i < 10; i++) {
        const a = Math.PI + ((now * 0.15 + i / 10) % 1) * Math.PI;
        const r = radius - (i % 6) * 3;
        const sx = cx + Math.cos(a) * r,
            sy = cy + Math.sin(a) * r;
        R(c, sx - 0.25, sy - 1.5, 0.5, 3, '#ffffff');
        R(c, sx - 1.5, sy - 0.25, 3, 0.5, '#ffffff');
    }
    c.globalAlpha = Math.min(1, alpha * 1.8);
    for (let i = 0; i < 7; i++) {
        const rise = ((now * 6 + i * 23) % (radius * 1.2)) | 0;
        const lx = cx + (i - 3) * (radius / 3.5) + Math.sin(now * 0.8 + i) * 3,
            ly = cy - rise;
        R(c, lx - 1.5, ly - 2, 3, 4, i % 2 ? '#ffc060' : '#ffa050');
        R(c, lx - 2, ly - 1.5, 4, 3, i % 2 ? '#ffc060' : '#ffa050');
        R(c, lx - 1, ly - 1, 1, 2, '#fff0c0');
        R(c, lx - 1, ly + 2, 2, 0.5, '#8a5a2a');
    }
    c.globalAlpha = 1;
}

// ---------- portraits ----------

let librarianUrl: string | null = null;

/**
 * The librarian behind her desk in Elderglen: a long silver braid over one shoulder, spectacles low on her nose,
 * a shawl of moss green pinned with a leaf of gold, an old book in her hands with a rune glowing on its cover.
 */
export function librarianImage(): string {
    if (librarianUrl) return librarianUrl;
    librarianUrl = portrait(c => {
        const hair = '#d8dce4',
            hairD = '#a8aeb8',
            skin = '#f0c8a8',
            shade = '#d8a888',
            ink = '#4a3a2a';
        R(c, 5, 1, 10, 4, hair);
        R(c, 4, 3, 2, 8, hair);
        R(c, 14, 3, 2, 6, hairD);
        R(c, 6, 1.5, 3, 1, '#f4f6fa');
        R(c, 6, 5, 8, 7, skin);
        R(c, 13, 5, 1, 7, shade);
        R(c, 6, 5, 8, 0.75, hair);
        R(c, 7, 6.5, 2, 0.5, hairD);
        R(c, 11, 6.5, 2, 0.5, hairD);
        R(c, 7.5, 7.5, 1, 0.75, ink);
        R(c, 11.5, 7.5, 1, 0.75, ink);
        // Spectacles low on the nose.
        R(c, 6.75, 8.5, 2.75, 1.75, '#c8a040');
        R(c, 10.5, 8.5, 2.75, 1.75, '#c8a040');
        R(c, 7.25, 9, 1.75, 0.75, '#f4ecdc');
        R(c, 11, 9, 1.75, 0.75, '#f4ecdc');
        R(c, 9.5, 9, 1, 0.5, '#c8a040');
        R(c, 9, 11, 2, 0.5, '#b0605a');
        R(c, 7, 10.5, 1, 0.75, '#f0a8a0');
        R(c, 12, 10.5, 1, 0.75, '#f0a8a0');
        // The shawl and the gold leaf.
        R(c, 3, 13, 14, 9, '#4a7a46');
        R(c, 15, 13, 2, 9, '#3a6438');
        R(c, 7, 13, 6, 2, '#6a5a8a');
        for (let k = 3; k < 17; k += 2) R(c, k, 21, 1, 0.75, '#3a6438');
        R(c, 9, 14, 2, 1.5, '#d8b040');
        R(c, 9.5, 13.5, 1, 2.5, '#d8b040');
        // The old book, its rune glowing.
        R(c, 4, 16.5, 12, 4.5, '#6a3a2a');
        R(c, 4, 16.5, 12, 0.5, '#8a5a3a');
        R(c, 4.5, 20.5, 11, 0.5, '#f4ead0');
        R(c, 9.5, 17, 1, 0.75, MAGIC);
        R(c, 8.75, 17.75, 0.75, 0.75, MAGIC);
        R(c, 10.5, 17.75, 0.75, 0.75, MAGIC);
        R(c, 8, 18.5, 0.75, 0.75, MAGIC);
        R(c, 11.25, 18.5, 0.75, 0.75, MAGIC);
        R(c, 8.75, 19.25, 0.75, 0.75, MAGIC);
        R(c, 10.5, 19.25, 0.75, 0.75, MAGIC);
        R(c, 9.5, 20, 1, 0.5, MAGIC);
        R(c, 9.6, 18.5, 0.75, 0.75, '#ffffff');
        // The braid over the shoulder.
        for (let k = 0; k < 6; k++) R(c, 14.5 + (k % 2) * 0.5, 10 + k * 1.5, 2, 1.5, k % 2 ? hairD : hair);
        R(c, 14.75, 19, 1.5, 1, '#3e7a34');
        R(c, 3, 18.5, 2, 2, skin);
        R(c, 15, 18.5, 2, 2, skin);
        R(c, 0, 21, 20, 1, WOOD);
    });
    return librarianUrl;
}

let scientistUrl: string | null = null;

/** The scientist in Elderglen: an alchemist in a russet tunic and leather apron, goggles of brass, a round flask of glowing potion. */
export function scientistImage(): string {
    if (scientistUrl) return scientistUrl;
    scientistUrl = portrait(c => {
        R(c, 3, 13, 14, 9, '#9a4a2e');
        R(c, 15, 13, 2, 9, '#7a3a22');
        R(c, 6, 14, 8, 8, LEATHER);
        R(c, 6, 14, 8, 0.5, '#8a5a34');
        R(c, 7, 13, 1, 1.5, LEATHER);
        R(c, 12, 13, 1, 1.5, LEATHER);
        scientistHead(c, '#e0b060', '#6a4428');
        // The round flask, glowing.
        R(c, 9.25, 13.5, 1.5, 2, '#e8f0f4');
        R(c, 9, 13, 2, 0.75, WOOD);
        for (let dy = -2.5; dy <= 2.5; dy += 0.5) {
            const half = Math.sqrt(Math.max(0, 7 - dy * dy));
            R(c, 10 - half, 18 + dy, half * 2, 0.5, dy > -1 ? '#6ae070' : 'rgba(255,255,255,.75)');
        }
        R(c, 8.25, 16.5, 0.75, 1.5, '#ffffff');
        R(c, 10.5, 18.5, 0.75, 0.75, '#c8ffc8');
        R(c, 9.5, 12, 1, 1, 'rgba(160,255,160,.7)');
        scientistHands(c);
        R(c, 0, 21, 20, 1, WOOD);
    });
    return scientistUrl;
}
