// The Japanese village theme (ADR 0081): the same village drawn as a Japanese village that follows the seasons,
// cherry blossom in spring, green in summer, red maples in autumn and snow on the roofs in winter. Every function
// here stands in for the one of the same name in sprites.ts and draws in the same box, so layout, clicks and
// behaviour stay the same. Light comes from the top left, as in the village.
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
    animal as villageAnimal,
} from './sprites.js';
import type { TileKind } from './theme.js';

type Ctx = CanvasRenderingContext2D;
type Lights = Light[] | null;

const PLASTER = '#f2ece0';
const PLASTER_S = '#dcd2c0';
const BEAM = '#4a3424';
const BEAM_L = '#6a4a32';
const SHOJI = '#f8f2e4';
const LIT = '#ffe6a8';
const SNOW = '#f4f8fb';
const SNOW_S = '#dfe8f0';
const VERMILION = '#d8452e';
const VERMILION_D = '#a8301e';
/** The colour of each type: the tiles of a house's roof. */
const TYPE_ROOF: Record<IssueType, string> = { story: '#4a6890', bug: '#7a5a9a', spike: '#5aa08a' };
const TYPE_ROOF_D: Record<IssueType, string> = { story: '#2f4868', bug: '#553a74', spike: '#3a7a66' };
const TYPE_ROOF_L: Record<IssueType, string> = { story: '#6a88b0', bug: '#9a7aba', spike: '#7ac0a8' };

// ---------- ground ----------

/** The ground per season: the grass outside, the moss of the meadows and what lies on it. */
const GRASS: Record<Season, { open: string; meadow: string; blades: string; light: string; dots: string[] }> = {
    spring: { open: '#8cc468', meadow: '#7ab858', blades: '#6aa84a', light: '#b8e08a', dots: ['#f8c8d4', '#fce4ea', '#f4a8bc'] },
    summer: { open: '#6fae52', meadow: '#5a9e48', blades: '#4f8e3c', light: '#9ad070', dots: ['#7a9ae0', '#a87ad8', '#f4f0e0'] },
    autumn: { open: '#a8a452', meadow: '#c8a440', blades: '#8a8a3a', light: '#d0c070', dots: ['#d8452e', '#e87a30', '#f0c040'] },
    winter: { open: '#eef2f6', meadow: '#e4ecf2', blades: '#a8b8a0', light: '#ffffff', dots: ['#ffffff', '#cfdcea'] },
};

/** The gravel inside the villages, raked in lines; in winter under a thin layer of snow. */
const GRAVEL: Record<Season, [string, string, string]> = {
    spring: ['#d8d4c8', '#c4bfb2', '#ece8de'],
    summer: ['#dcd6c6', '#c6bfae', '#efe9da'],
    autumn: ['#d6cfbe', '#bfb6a2', '#e8e2d2'],
    winter: ['#e6ecf2', '#cdd8e2', '#f6f9fc'],
};

/**
 * One tile of the Japanese village, 16 by 16: grass outside, raked gravel inside the villages, stepping stones
 * for the paths, granite flags on the square, moss or a rice field in the pens and a koi pond for the water.
 * All of it changes with the season.
 */
export function japanTile(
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
    const g = GRASS[season];
    if (t === 'p' || t === 'k') {
        // Fine gravel with a few flat stepping stones in it, staggered from tile to tile.
        R(c, px, py, T, T, winter ? '#e6ecf2' : '#d8d2c2');
        for (let k = 0; k < 6; k++) R(c, px + rnd() * 15, py + rnd() * 15, 1, 0.5, winter ? '#cdd8e2' : '#c4bca8');
        const odd = (Math.floor(px / T) + Math.floor(py / T)) % 2 === 1;
        const stones: [number, number, number, number][] = odd
            ? [
                  [2, 2, 6, 4.5],
                  [8.5, 9, 6, 4.5],
              ]
            : [
                  [7.5, 1.5, 6, 4.5],
                  [1.5, 9.5, 6, 4.5],
              ];
        for (const [sx, sy, w, h] of stones) {
            const tone = rnd();
            R(c, px + sx, py + sy + h, w, 0.75, winter ? '#c4d0da' : '#aaa290');
            R(c, px + sx + 0.5, py + sy - 0.5, w - 1, h + 1, tone < 0.5 ? '#b4b0a4' : '#bebaae');
            R(c, px + sx, py + sy, w, h, tone < 0.5 ? '#b4b0a4' : '#bebaae');
            R(c, px + sx + 0.5, py + sy - 0.5, w - 1, 0.5, '#d8d4ca');
            if (winter) R(c, px + sx + 0.5, py + sy - 0.5, w - 1, 1.5, SNOW);
        }
        const edge = winter ? '#cdd8e2' : '#b8ae96';
        if (!same(0, -1)) R(c, px, py, T, 0.75, edge);
        if (!same(0, 1)) R(c, px, py + T - 0.75, T, 0.75, edge);
        if (!same(-1, 0)) R(c, px, py, 0.75, T, edge);
        if (!same(1, 0)) R(c, px + T - 0.75, py, 0.75, T, edge);
        return;
    }
    if (t === 'w') {
        // A pond: deep green-blue with a lily pad now and then; in winter thin ice at the edges.
        R(c, px, py, T, T, '#2f6f7e');
        if (rnd() < 0.5) R(c, px + rnd() * 8, py + rnd() * 8, 6 + rnd() * 6, 3 + rnd() * 3, 'rgba(160,220,220,.12)');
        for (let k = 0; k < 2; k++) R(c, px + rnd() * 13, py + 2 + rnd() * 12, 3, 0.5, 'rgba(210,240,240,.35)');
        if (!winter && rnd() < 0.12) {
            const lx = px + 2 + rnd() * 9,
                ly = py + 2 + rnd() * 9;
            R(c, lx, ly, 4, 3, '#4f8e3c');
            R(c, lx + 0.5, ly - 0.5, 3, 0.5, '#4f8e3c');
            R(c, lx + 2, ly + 1, 2, 0.5, '#2f6f7e');
            if (season !== 'autumn' && rnd() < 0.5) {
                R(c, lx + 0.5, ly + 0.5, 1.5, 1.5, season === 'spring' ? '#f8c8d4' : '#ffffff');
                R(c, lx + 1, ly + 0.5, 0.5, 0.5, '#f4a8bc');
            }
        }
        if (winter) {
            if (!same(0, -1)) R(c, px, py, T, 3, 'rgba(230,240,248,.75)');
            if (!same(-1, 0)) R(c, px, py, 3, T, 'rgba(230,240,248,.75)');
            if (!same(1, 0)) R(c, px + T - 3, py, 3, T, 'rgba(230,240,248,.75)');
        }
        return;
    }
    if (t === 's') {
        // Granite flags with a darker joint, a little moss in the cracks.
        R(c, px, py, T, T, winter ? '#e4eaf0' : '#cbc6ba');
        for (const [sx, sy, w, h] of [
            [0, 0, 8, 8],
            [8, 0, 8, 8],
            [0, 8, 8, 8],
            [8, 8, 8, 8],
        ] as const) {
            R(c, px + sx + 0.5, py + sy + 0.5, w - 1, h - 1, winter ? '#eef2f6' : (sx + sy) % 16 ? '#d6d1c4' : '#ddd8cc');
            R(c, px + sx + 0.5, py + sy + 0.5, w - 1, 0.5, winter ? '#ffffff' : '#eae6dc');
        }
        if (!winter && rnd() < 0.3) R(c, px + 7.5, py + rnd() * 14, 1, 2, '#7a9a50');
        return;
    }
    if (t === 'd') {
        // The island's beach of round pebbles along the pond.
        R(c, px, py, T, T, winter ? '#e8eef4' : '#bdb8aa');
        for (let k = 0; k < 9; k++) {
            const sx = px + rnd() * 14,
                sy = py + rnd() * 14;
            R(c, sx, sy, 2, 1.5, winter ? '#cfdae4' : rnd() < 0.5 ? '#8f8a7e' : '#d4d0c4');
            R(c, sx, sy, 2, 0.5, winter ? '#ffffff' : '#e4e0d6');
        }
        return;
    }
    if (t === 'm' || t === 'i') {
        // A rice field in rows: young green in spring, tall in summer, golden in autumn, stubble in the snow.
        R(c, px, py, T, T, g.meadow);
        for (let row = 0; row < 4; row++) {
            const ry = py + 2 + row * 4;
            for (let x = 1; x < T; x += 2.5) {
                if (winter) {
                    if (rnd() < 0.4) R(c, px + x, ry + 1, 0.5, 1, '#b8a878');
                    continue;
                }
                const tall = season === 'spring' ? 1.5 : 2.5;
                R(c, px + x, ry + 2 - tall, 0.75, tall, g.blades);
                if (season === 'autumn') R(c, px + x - 0.25, ry + 2 - tall, 1, 0.75, '#e8c860');
                else R(c, px + x + 0.25, ry + 2 - tall, 0.5, 0.5, g.light);
            }
        }
        if (season === 'spring') for (let k = 0; k < 2; k++) R(c, px + rnd() * 14, py + rnd() * 14, 2, 0.5, 'rgba(200,240,250,.45)');
        return;
    }
    if (t === 'v') {
        // Raked gravel: fine lines, a stone set in it now and then with a ring raked round it.
        const [base, line, light] = GRAVEL[season];
        R(c, px, py, T, T, base);
        for (let y = 1.5; y < T; y += 3) R(c, px, py + y, T, 0.5, line);
        for (let k = 0; k < 4; k++) R(c, px + rnd() * 15.5, py + rnd() * 15.5, 0.5, 0.5, light);
        if (rnd() < 0.04) {
            const sx = px + 4 + rnd() * 4,
                sy = py + 5 + rnd() * 4;
            R(c, sx - 2, sy - 1.5, 9, 6, base);
            R(c, sx - 2, sy - 1.5, 9, 0.5, line);
            R(c, sx - 2, sy + 4, 9, 0.5, line);
            R(c, sx, sy, 5, 3, '#8a877c');
            R(c, sx + 0.5, sy - 0.5, 3, 0.5, '#8a877c');
            R(c, sx, sy, 3, 0.5, '#b4b0a4');
            if (winter) R(c, sx + 0.5, sy - 0.5, 4, 1, SNOW);
            else R(c, sx + 3, sy + 2, 2, 1, '#6a8a40');
        }
        return;
    }
    // Grass with blades and patches of light, and what the season drops on it.
    R(c, px, py, T, T, g.open);
    if (rnd() < 0.4)
        R(c, px + rnd() * 8, py + rnd() * 8, 6 + rnd() * 6, 3 + rnd() * 3, winter ? 'rgba(190,210,230,.3)' : 'rgba(255,255,210,.1)');
    const blades = winter ? 1 : 5;
    for (let k = 0; k < blades; k++) {
        const gx = px + rnd() * 15,
            gy = py + 2 + rnd() * 12;
        R(c, gx, gy, 0.5, 1.5, g.blades);
        R(c, gx + 0.5, gy - 0.5, 0.5, 1, g.light);
    }
    const n = winter ? 3 : season === 'summer' ? 1 : 3;
    for (let k = 0; k < n; k++) {
        if (rnd() > (season === 'summer' ? 0.3 : 0.6)) continue;
        const col = g.dots[Math.floor(rnd() * g.dots.length)] ?? '#ffffff';
        R(c, px + rnd() * 15, py + rnd() * 15, season === 'autumn' ? 1.5 : 1, 1, col);
    }
    const thing = rnd();
    if (thing < 0.05) {
        // A mossy stone.
        const sx = px + 3 + rnd() * 8,
            sy = py + 4 + rnd() * 8;
        R(c, sx, sy, 4, 2.5, '#8a877c');
        R(c, sx + 0.5, sy - 0.5, 3, 0.5, '#8a877c');
        R(c, sx, sy, 2, 0.5, winter ? SNOW : '#6a8a40');
    } else if (thing < 0.08 && !winter) {
        // A fern.
        const fx = px + 4 + rnd() * 8,
            fy = py + 4 + rnd() * 8;
        R(c, fx, fy, 0.5, 3, '#3f7a3a');
        R(c, fx - 1.5, fy + 1, 1.5, 0.5, '#4f8e3c');
        R(c, fx + 0.5, fy + 0.5, 1.5, 0.5, '#4f8e3c');
        R(c, fx - 1, fy + 2, 1, 0.5, '#4f8e3c');
        R(c, fx + 0.5, fy + 1.5, 1.5, 0.5, '#4f8e3c');
    }
}

/** Where the village has hedges around your villages: a bamboo fence with black ties, snow on top in winter. */
export function japanWall(c: Ctx, x: number, y: number, w: number, h: number, season: Season): void {
    R(c, x, y + h - 1, w, 1.5, 'rgba(0,0,0,.18)');
    R(c, x, y, w, h, '#a8a050');
    const along = w >= h;
    const len = along ? w : h;
    for (let i = 0; i < len; i += 2) {
        const col = i % 4 ? '#c4b868' : '#b0a858';
        if (along) {
            R(c, x + i, y, 1.5, h, col);
            R(c, x + i, y, 0.5, h, '#d8d088');
        } else R(c, x, y + i, w, 1.5, col);
    }
    for (let i = 3; i < len; i += 8) {
        if (along) R(c, x + i, y + h / 2 - 0.5, 2, 1, '#2a2018');
        else R(c, x + w / 2 - 0.5, y + i, 1, 2, '#2a2018');
    }
    if (along) R(c, x, y + 0.5, w, 0.5, '#6a6a2a');
    if (season === 'winter') {
        if (along) R(c, x, y - 1, w, 1.5, SNOW);
        else R(c, x - 0.5, y, w + 1, len, 'rgba(244,248,251,.35)');
    }
}

/** A post of the low fences: a bamboo pole with its knots; the rails are bamboo too. */
export function japanPost(c: Ctx, px: number, py: number): void {
    R(c, px, py, 3, 7, '#a8a050');
    R(c, px, py, 1, 7, '#d8d088');
    R(c, px + 2, py, 1, 7, '#7a7a30');
    R(c, px, py + 2.5, 3, 0.5, '#6a6a2a');
    R(c, px, py + 5.5, 3, 0.5, '#6a6a2a');
    if (currentSeason() === 'winter') R(c, px, py - 0.5, 3, 1, SNOW);
}

/** Sheaves of rice straw hung to dry where the farm has hay bales, one tile. */
export function japanBale(c: Ctx, px: number, py: number): void {
    R(c, px + 1, py + 13, 14, 2, 'rgba(0,0,0,.18)');
    R(c, px + 1, py + 3, 14, 1, BEAM);
    R(c, px + 1, py + 3, 1, 11, BEAM);
    R(c, px + 14, py + 3, 1, 11, BEAM);
    for (let k = 0; k < 4; k++) {
        const sx = px + 2.5 + k * 3;
        R(c, sx, py + 4, 2.5, 8, '#d8b860');
        R(c, sx, py + 4, 0.5, 8, '#ecd488');
        R(c, sx, py + 6, 2.5, 0.5, '#a8883a');
        R(c, sx + 0.5, py + 12, 1.5, 1, '#c8a850');
    }
    if (currentSeason() === 'winter') R(c, px + 1, py + 2, 14, 1.5, SNOW);
}

/** A stone water basin with a bamboo spout where the shelter has its trough, 26 wide. */
export function japanTrough(c: Ctx, x: number, y: number): void {
    R(c, x, y + 13, 26, 2, 'rgba(0,0,0,.18)');
    R(c, x + 2, y + 6, 22, 8, '#8a877c');
    R(c, x + 2, y + 6, 22, 1, '#b4b0a4');
    R(c, x + 4, y + 7, 18, 3, '#3f7f8e');
    R(c, x + 6, y + 7.5, 4, 0.5, 'rgba(210,240,240,.5)');
    R(c, x + 22, y + 6, 2, 8, '#6a675e');
    // The spout.
    R(c, x + 20, y + 3, 6, 1.5, '#a8a050');
    R(c, x + 24, y + 3, 1.5, 11, '#a8a050');
    R(c, x + 20, y + 4.5, 1, 2.5, 'rgba(200,235,245,.8)');
    if (currentSeason() === 'winter') R(c, x + 2, y + 5.5, 18, 1.5, SNOW);
}

/** A wooden bench with a red cloth, as at a tea house, 28 wide. */
export function japanBench(c: Ctx, bx: number, by: number): void {
    R(c, bx, by + 7, 28, 2, 'rgba(0,0,0,.18)');
    R(c, bx, by, 28, 3, '#8a5a3a');
    R(c, bx + 2, by + 3, 2, 5, BEAM);
    R(c, bx + 24, by + 3, 2, 5, BEAM);
    R(c, bx + 1, by - 1, 26, 2.5, VERMILION);
    R(c, bx + 1, by - 1, 26, 0.5, '#f07a5a');
    R(c, bx + 1, by + 1.5, 26, 1.5, VERMILION_D);
    if (currentSeason() === 'winter') R(c, bx + 1, by - 2, 26, 1.5, SNOW);
}

/** A bonsai pine in a blue glazed pot on a corner of the square, 12 wide. */
export function japanTub(c: Ctx, fx: number, fy: number): void {
    R(c, fx + 1, fy + 8, 10, 4, '#3a5a8a');
    R(c, fx + 1, fy + 8, 10, 1, '#6a8ab8');
    R(c, fx + 2, fy + 12, 2, 1, '#2a3a5a');
    R(c, fx + 8, fy + 12, 2, 1, '#2a3a5a');
    R(c, fx + 5, fy + 3, 1.5, 5, BEAM);
    R(c, fx + 6, fy + 4, 3, 1, BEAM);
    R(c, fx + 1, fy + 1, 6, 3, '#2f5a3a');
    R(c, fx + 6, fy + 2, 6, 2.5, '#2f5a3a');
    R(c, fx + 1.5, fy + 1, 4, 1, '#4f7a4a');
    R(c, fx + 7, fy + 2, 4, 1, '#4f7a4a');
    if (currentSeason() === 'winter') {
        R(c, fx + 1, fy + 0.5, 5, 1, SNOW);
        R(c, fx + 6.5, fy + 1.5, 5, 1, SNOW);
    }
}

/** Your private village on a terrace: a wall of fitted stones in front, steps of stone up to the gate. */
export function japanTerrace(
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
    R(c, x0, top, x1 - x0, edge - top, 'rgba(255,255,230,.08)');
    R(c, x0, edge, x1 - x0, foot - edge, '#6a675e');
    for (let course = 0; course < 3; course++) {
        const y = edge + 1 + course * 4.5;
        for (let x = x0 + (course % 2) * 3 - 4; x < x1; x += 7) {
            const s0 = Math.max(x0, x + 0.5),
                w = Math.min(x1, x + 6.5) - s0;
            if (w <= 0) continue;
            R(c, s0, y, w, 4, (x + course) % 3 ? '#9a978c' : '#a8a498');
            R(c, s0, y, w, 0.5, '#c8c4b8');
        }
    }
    if (season === 'winter') R(c, x0, edge - 1, x1 - x0, 2, SNOW);
    else for (let x = x0 + 3; x < x1; x += 11) R(c, x, edge - 1, 3, 1.5, '#5a8a40');
    R(c, x0, foot, x1 - x0, 2.5, 'rgba(0,0,0,.2)');
    R(c, sx - 3, edge - 4, sw + 6, foot - edge + 6, '#6a675e');
    for (let y = edge - 4, i = 0; y < foot + 2; y += 3, i++) {
        R(c, sx, y, sw, 3, i % 2 ? '#b4b0a4' : '#c8c4b8');
        R(c, sx, y + 2.5, sw, 0.5, '#7a776e');
        if (season === 'winter') R(c, sx, y, sw, 1, SNOW);
    }
}

// ---------- trees ----------

/** A trunk that bends a little, as Japanese gardens like them. */
function trunk(c: Ctx, x: number, y: number, col = '#4a3424'): void {
    R(c, x + 3, y + 13, 12, 2.5, 'rgba(0,0,0,.18)');
    R(c, x + 7, y + 9, 2.5, 6, col);
    R(c, x + 6, y + 13, 1, 2, col);
    R(c, x + 8.5, y + 7, 2, 3, col);
    R(c, x + 7, y + 9, 0.5, 6, '#6a4a32');
}

/** Bare branches with snow on them: a cherry or a maple in winter. */
function bare(c: Ctx, x: number, y: number): void {
    trunk(c, x, y);
    const col = '#4a3424';
    R(c, x + 4, y + 4, 1, 5, col);
    R(c, x + 4, y + 8, 4, 1, col);
    R(c, x + 11, y + 2, 1, 6, col);
    R(c, x + 9, y + 7, 3, 1, col);
    R(c, x + 2, y + 2, 3, 1, col);
    R(c, x + 12, y + 1, 3, 1, col);
    R(c, x + 7, y + 1, 1, 6, col);
    for (const [dx, dy, w] of [
        [2, 1.5, 3],
        [4, 3.5, 1],
        [11, 1.5, 1],
        [12, 0.5, 3],
        [7, 0.5, 1],
        [4, 7.5, 4],
        [9, 6.5, 3],
    ] as const)
        R(c, x + dx, y + dy, w, 0.75, SNOW);
}

/** A round crown of leaves or blossom in three tones, lit from the top left. */
function crown(c: Ctx, x: number, y: number, rim: string, mid: string, light: string): void {
    R(c, x + 2, y + 2, 12, 8, rim);
    R(c, x + 4, y + 0.5, 8, 11, rim);
    R(c, x + 1, y + 4, 14, 5, rim);
    R(c, x + 2.5, y + 2, 11, 7, mid);
    R(c, x + 4.5, y + 1, 7, 9.5, mid);
    R(c, x + 1.5, y + 4, 13, 4.5, mid);
    R(c, x + 4, y + 1.5, 4, 2.5, light);
    R(c, x + 2.5, y + 4, 3, 2, light);
    R(c, x + 8, y + 3, 2, 1.5, light);
}

/**
 * Where the woods are in the village: cherries, maples, cloud-pruned pines and clumps of bamboo, all following
 * the season. 16 by 16.
 */
export function tree(c: Ctx, x: number, y: number, _look?: TreeLook): void {
    const season = currentSeason();
    const kind = Math.abs(Math.floor(x * 7 + y * 13)) % 5;
    if (kind === 2) {
        // A pine pruned into flat clouds of needles, green all year, snow on the clouds in winter.
        trunk(c, x, y, '#5a3d2a');
        R(c, x + 4, y + 7, 5, 1, '#5a3d2a');
        R(c, x + 10, y + 4, 1, 4, '#5a3d2a');
        for (const [dx, dy, w] of [
            [1, 5, 7],
            [8, 2, 7],
            [4, -1, 6],
        ] as const) {
            R(c, x + dx, y + dy, w, 3, '#2f5a3a');
            R(c, x + dx + 1, y + dy - 1, w - 2, 1, '#2f5a3a');
            R(c, x + dx + 1, y + dy - 0.5, w - 3, 1, '#4f7a4a');
            if (season === 'winter') R(c, x + dx + 0.5, y + dy - 1.5, w - 1, 1.5, SNOW);
        }
        return;
    }
    if (kind === 4) {
        // A clump of bamboo: tall green stalks with knots and leaves.
        R(c, x + 3, y + 14, 11, 2, 'rgba(0,0,0,.15)');
        for (const [sx, h] of [
            [4, 15],
            [7, 16],
            [10, 14],
            [12.5, 12],
        ] as const) {
            R(c, x + sx, y + 15 - h, 1.5, h, '#7aa04a');
            R(c, x + sx, y + 15 - h, 0.5, h, '#a8c870');
            for (let k = 3; k < h; k += 4) R(c, x + sx, y + 15 - k, 1.5, 0.5, '#4f7a2a');
            R(c, x + sx + 1.5, y + 16 - h, 2.5, 1, '#5a8a3a');
            R(c, x + sx - 2, y + 18 - h, 2, 1, '#5a8a3a');
            if (season === 'winter') R(c, x + sx + 1.5, y + 15.5 - h, 2.5, 0.75, SNOW);
        }
        return;
    }
    if (season === 'winter') {
        bare(c, x, y);
        return;
    }
    trunk(c, x, y);
    if (kind === 0 || kind === 3) {
        // A cherry: pink in spring, green in summer, orange in autumn.
        if (season === 'spring') {
            crown(c, x, y, '#d87a98', '#f4b8c8', '#fce4ea');
            for (const [dx, dy] of [
                [3, 6],
                [10, 3],
                [12, 7],
                [6, 9],
            ] as const)
                R(c, x + dx, y + dy, 1, 1, '#ffffff');
        } else if (season === 'summer') crown(c, x, y, '#2f6a32', '#4a8a40', '#78b060');
        else crown(c, x, y, '#a8502a', '#d8803a', '#f0b060');
        return;
    }
    // A maple: light green in spring, deep green in summer, crimson in autumn.
    if (season === 'spring') crown(c, x, y, '#5a9038', '#8ac058', '#b8e080');
    else if (season === 'summer') crown(c, x, y, '#2a5a2a', '#3f7a38', '#6aa050');
    else {
        crown(c, x, y, '#8a1e1a', '#c8302a', '#f0603a');
        R(c, x + 2, y + 13, 1.5, 1, '#c8302a');
        R(c, x + 12, y + 14, 1.5, 1, '#e85a30');
    }
}

// ---------- the houses ----------

/** A window of paper in a wooden grid; it glows at night like the village's windows. */
function shoji(c: Ctx, x: number, y: number, w: number, h: number, L: Lights): void {
    R(c, x - 0.5, y - 0.5, w + 1, h + 1, BEAM);
    R(c, x, y, w, h, SHOJI);
    for (let i = 2; i < w; i += 2.5) R(c, x + i, y, 0.5, h, '#b8a88a');
    for (let j = 2; j < h; j += 2.5) R(c, x, y + j, w, 0.5, '#b8a88a');
    if (L) L.push([x, y, w, h, LIT]);
}

/**
 * A tiled roof with eaves that turn up at the ends and a heavy ridge on top, in the type's colour; snow on it in
 * winter. `top` is the ridge, `base` where the eaves are, `cx` the middle; `half` how far the eaves reach out.
 */
function roof(c: Ctx, cx: number, top: number, base: number, half: number, type: IssueType): void {
    tiles(c, cx, top, base, half, TYPE_ROOF[type], TYPE_ROOF_D[type], TYPE_ROOF_L[type]);
}

/** A tiled roof as `roof` draws it, in any colours: `col` the lit side, `dark` the shade and the eave, `light` the edges. */
function tiles(c: Ctx, cx: number, top: number, base: number, half: number, col: string, dark: string, light: string): void {
    const rows = Math.round((base - top) / 2);
    const winter = currentSeason() === 'winter';
    for (let k = 0; k < rows; k++) {
        const hw = half * 0.45 + (half * 0.55 * k) / Math.max(1, rows - 1);
        const ry = top + 2 + k * 2;
        R(c, cx - hw, ry, hw * 2, 2, col);
        R(c, cx, ry, hw, 2, dark);
        R(c, cx - hw, ry, hw, 0.5, light);
        for (let tx = cx - hw + 1; tx < cx + hw - 0.5; tx += 2) R(c, tx, ry + 0.5, 0.5, 1.5, dark);
        // In winter a cap of snow on the top rows, below it a thin line on every other row of tiles.
        if (winter && k < 2) {
            R(c, cx - hw, ry, hw * 2, 2, SNOW);
            R(c, cx, ry, hw, 2, SNOW_S);
        } else if (winter && k % 2 === 0) R(c, cx - hw + 1, ry, hw * 2 - 2, 0.75, k < rows / 2 ? SNOW : SNOW_S);
    }
    // The eave: a dark line, its ends turned up.
    R(c, cx - half, base, half * 2, 1.5, dark);
    R(c, cx - half - 1.5, base - 1.5, 2.5, 1.5, dark);
    R(c, cx + half - 1, base - 1.5, 2.5, 1.5, dark);
    if (winter) R(c, cx - half, base - 0.5, half * 2, 0.75, SNOW);
    // The ridge with its end tiles.
    const ridge = half * 0.5;
    R(c, cx - ridge, top, ridge * 2, 2.5, dark);
    R(c, cx - ridge - 1, top - 1.5, 2.5, 3.5, dark);
    R(c, cx + ridge - 1.5, top - 1.5, 2.5, 3.5, dark);
    R(c, cx - ridge, top, ridge * 2, 0.5, light);
    if (winter) R(c, cx - ridge - 1, top - 2, ridge * 2 + 2, 1.5, SNOW);
}

/** The plot of an issue not started yet: a rope with white paper strips round it on four bamboo stakes, as for blessing the ground. */
function plot(c: Ctx, x: number, y: number, type: IssueType): void {
    const corners = [
        [9, 28],
        [39, 28],
        [9, 42],
        [39, 42],
    ] as const;
    R(c, x + 9, y + 30, 30, 13, 'rgba(255,255,230,.12)');
    for (const [dx, dy] of corners) {
        R(c, x + dx, y + dy - 6, 1.5, 8, '#a8a050');
        R(c, x + dx, y + dy - 6, 0.5, 8, '#d8d088');
    }
    // The rope, sagging a little, with zigzag strips of paper.
    for (const [ax, ay, bx] of [
        [9, 23, 39],
        [9, 37, 39],
    ] as const) {
        for (let k = 0; k <= bx - ax; k += 1) R(c, x + ax + k, y + ay + Math.sin((k / (bx - ax)) * Math.PI) * 1.5, 1, 0.75, '#c8b070');
        for (let k = 6; k < bx - ax; k += 8) {
            const sy = y + ay + Math.sin((k / (bx - ax)) * Math.PI) * 1.5 + 0.75;
            R(c, x + ax + k, sy, 1, 1.5, '#ffffff');
            R(c, x + ax + k + 0.5, sy + 1.5, 1, 1.5, '#ffffff');
            R(c, x + ax + k, sy + 3, 1, 1, '#ffffff');
        }
    }
    // A wooden marker with the type's colour on top.
    R(c, x + 23, y + 26, 2, 14, '#c8a878');
    R(c, x + 23, y + 26, 0.5, 14, '#e8d0a8');
    R(c, x + 22.5, y + 24, 3, 2.5, TYPE_ROOF[type]);
}

/** A house going up: a frame of wooden posts and beams, bamboo scaffolding and a carpenter with a hammer. */
function building(c: Ctx, x: number, y: number, type: IssueType, t: number): void {
    R(c, x + 6, y + 43, 36, 3, '#9a978c');
    R(c, x + 6, y + 43, 36, 0.5, '#c8c4b8');
    for (const px of [8, 17, 28, 38]) {
        R(c, x + px, y + 22, 2, 21, '#c8a070');
        R(c, x + px, y + 22, 0.5, 21, '#e8c898');
    }
    R(c, x + 7, y + 22, 34, 2, '#b08a58');
    R(c, x + 7, y + 32, 34, 1.5, '#b08a58');
    // The ridge beam on its king post, and a few rafters.
    R(c, x + 23, y + 12, 2, 10, '#c8a070');
    R(c, x + 14, y + 11, 20, 1.5, '#b08a58');
    for (let k = 0; k < 4; k++) {
        R(c, x + 14 - k * 2.5, y + 12.5 + k * 2.4, 2, 1, '#b08a58');
        R(c, x + 32 + k * 2.5, y + 12.5 + k * 2.4, 2, 1, '#b08a58');
    }
    R(c, x + 30, y + 13, 6, 2, TYPE_ROOF[type]);
    // Bamboo scaffolding on the right, tied with rope.
    R(c, x + 42, y + 16, 1, 30, '#a8a050');
    R(c, x + 45, y + 16, 1, 30, '#a8a050');
    for (let k = 0; k < 4; k++) R(c, x + 41, y + 20 + k * 7, 6, 1, '#a8a050');
    // The carpenter on the beam, hammering.
    const up = Math.sin(t * 7) > 0;
    person(c, x + 20, y + 30, '#2f4868', '#f2ece0', {});
    R(c, x + 24, y + (up ? 21 : 23), 1, 3, '#8a5a3a');
    R(c, x + 23.5, y + (up ? 20 : 22), 2, 1, '#6a675e');
}

/**
 * A finished house: white plaster walls in a frame of dark wood, paper windows, a sliding door with a short
 * curtain in the type's colour, under a tiled roof in the type's colour. 48 by 48.
 */
function house(c: Ctx, x: number, y: number, type: IssueType, broken: boolean, t: number, L: Lights): void {
    R(c, x + 4, y + 45, 40, 3, 'rgba(0,0,0,.18)');
    // A stone base, the walls and the frame.
    R(c, x + 7, y + 42, 34, 4, '#9a978c');
    R(c, x + 7, y + 42, 34, 0.5, '#c8c4b8');
    R(c, x + 8, y + 25, 32, 17, PLASTER);
    R(c, x + 34, y + 25, 6, 17, PLASTER_S);
    for (const px of [8, 23, 38.5]) R(c, x + px, y + 25, 1.5, 17, BEAM);
    R(c, x + 8, y + 25, 32, 1.5, BEAM);
    R(c, x + 8, y + 33, 32, 1, BEAM_L);
    // A veranda of planks along the front.
    R(c, x + 6, y + 40, 36, 2, '#8a5a3a');
    R(c, x + 6, y + 40, 36, 0.5, '#b07a50');
    // Paper windows and the door with its curtain.
    shoji(c, x + 11, y + 28, 9, 4.5, L);
    shoji(c, x + 28, y + 28, 8, 4.5, L);
    R(c, x + 25, y + 34, 11, 6, '#6a4a32');
    R(c, x + 30.25, y + 34, 0.5, 6, BEAM);
    R(c, x + 25, y + 34, 11, 3.5, TYPE_ROOF[type]);
    R(c, x + 28.5, y + 34, 0.5, 3.5, TYPE_ROOF_D[type]);
    R(c, x + 32, y + 34, 0.5, 3.5, TYPE_ROOF_D[type]);
    R(c, x + 29.5, y + 35, 2, 1.5, '#ffffff');
    R(c, x + 11, y + 35, 9, 5, '#d8cbb0');
    for (let k = 0; k < 9; k += 1.5) R(c, x + 11 + k, y + 35, 0.5, 5, '#b8a88a');
    // The roof.
    roof(c, x + 24, y + 5, y + 25, 22, type);
    if (broken) {
        // A bug: a tile slid off and a crack in the plaster.
        R(c, x + 14, y + 20, 3, 2, '#2a2018');
        R(c, x + 17, y + 44, 3, 1.5, TYPE_ROOF[type]);
        R(c, x + 15, y + 36, 1, 1, BEAM);
        R(c, x + 16, y + 37, 1, 1, BEAM);
        R(c, x + 16, y + 38, 1, 1.5, BEAM);
    }
    // A thin wisp of smoke from the hearth inside.
    if (!broken)
        for (let k = 0; k < 3; k++) {
            const rise = (t * 5 + k * 5) % 15;
            R(c, x + 30 + Math.sin(t + k) * 1.2, y + 3 - rise, 1.5, 1.5, `rgba(230,230,235,${(0.6 - rise / 30).toFixed(2)})`);
        }
}

/** A spike: a small shrine of wood on a stone base, a red gate in front, a rope with a paper strip over its door. */
function shrine(c: Ctx, x: number, y: number, stage: Stage, L: Lights): void {
    R(c, x + 8, y + 45, 32, 3, 'rgba(0,0,0,.18)');
    // The gate, first of all: it stands even while the shrine is going up.
    const gate = (gx: number, gy: number): void => {
        R(c, gx, gy + 4, 2, 16, VERMILION);
        R(c, gx + 12, gy + 4, 2, 16, VERMILION);
        R(c, gx - 2, gy, 18, 2, '#2a2018');
        R(c, gx - 3, gy - 1, 2, 1.5, '#2a2018');
        R(c, gx + 15, gy - 1, 2, 1.5, '#2a2018');
        R(c, gx - 1, gy + 2, 16, 1.5, VERMILION);
        R(c, gx - 0.5, gy + 5.5, 15, 1.5, VERMILION);
        R(c, gx + 6, gy + 3.5, 2, 2, VERMILION_D);
        R(c, gx, gy + 4, 0.5, 16, '#f07a5a');
        R(c, gx - 0.5, gy + 19, 3, 1.5, '#2a2018');
        R(c, gx + 11.5, gy + 19, 3, 1.5, '#2a2018');
        if (currentSeason() === 'winter') R(c, gx - 2, gy - 1, 18, 1, SNOW);
    };
    if (stage === 'progress') {
        plot(c, x, y, 'spike');
        R(c, x + 16, y + 38, 16, 5, '#9a978c');
        R(c, x + 16, y + 38, 16, 0.5, '#c8c4b8');
        gate(x + 4, y + 26);
        return;
    }
    R(c, x + 15, y + 38, 22, 6, '#9a978c');
    R(c, x + 15, y + 38, 22, 0.5, '#c8c4b8');
    R(c, x + 18, y + 26, 16, 12, '#b07a50');
    R(c, x + 18, y + 26, 1, 12, '#c89060');
    R(c, x + 32, y + 26, 2, 12, '#7a4a32');
    R(c, x + 21, y + 29, 10, 9, BEAM);
    R(c, x + 22, y + 30, 8, 8, '#f0d890');
    R(c, x + 25.75, y + 30, 0.5, 8, BEAM);
    if (L) L.push([x + 22, y + 30, 8, 8, LIT]);
    R(c, x + 20, y + 28, 12, 1, '#e8d8a8');
    R(c, x + 25.5, y + 29, 1, 2, '#ffffff');
    roof(c, x + 26, y + 14, y + 26, 11, 'spike');
    gate(x + 3, y + 25);
}

/** A rhinoceros beetle on a broken house: it walks along the wall, horn up. */
function beetle(c: Ctx, x: number, y: number, t: number): void {
    const bx = x + 10 + Math.round((Math.sin(t * 0.7) + 1) * 11);
    R(c, bx, y + 37, 5, 3, '#3a2418');
    R(c, bx + 0.5, y + 37, 2, 1, '#6a4a32');
    R(c, bx + 5, y + 37.5, 2, 2, '#2a1a10');
    R(c, bx + 6.5, y + 35.5, 1, 2.5, '#2a1a10');
    R(c, bx + 7, y + 35, 1, 1, '#2a1a10');
    const step = Math.sin(t * 8) > 0 ? 0.5 : 0;
    R(c, bx + 0.5, y + 40, 0.5, 1 + step, '#2a1a10');
    R(c, bx + 2.5, y + 40, 0.5, 1.5 - step, '#2a1a10');
    R(c, bx + 4.5, y + 40, 0.5, 1 + step, '#2a1a10');
}

/** Flowers of the season in front of a finished house: azaleas, hydrangeas, chrysanthemums, or a little snowman. */
function garden(c: Ctx, x: number, y: number): void {
    const season = currentSeason();
    if (season === 'winter') {
        // A little snow rabbit: a mound of snow with red eyes and leaf ears.
        R(c, x + 4, y + 43, 7, 3, SNOW);
        R(c, x + 5, y + 42, 5, 1, SNOW);
        R(c, x + 4, y + 45, 7, 1, SNOW_S);
        R(c, x + 8, y + 43, 0.75, 0.75, VERMILION);
        R(c, x + 6, y + 40.5, 1, 2, '#3f7a3a');
        R(c, x + 7.5, y + 40.5, 1, 2, '#3f7a3a');
        return;
    }
    const cols = season === 'spring' ? ['#f06a9a', '#f8b8d0'] : season === 'summer' ? ['#6a8ae0', '#a07ad8'] : ['#f0c040', '#e87a30'];
    for (let i = 0; i < 4; i++) {
        const bx = x + 2 + i * 10 + (i > 1 ? 4 : 0);
        R(c, bx, y + 43, 5, 3, '#3f7a3a');
        R(c, bx + 0.5, y + 42, 4, 1, '#4f8e3c');
        R(c, bx + 0.5, y + 42.5, 1.5, 1.5, cols[i % 2] ?? '#ffffff');
        R(c, bx + 2.5, y + 43.5, 1.5, 1.5, cols[(i + 1) % 2] ?? '#ffffff');
        R(c, bx + 2, y + 42, 1, 1, cols[i % 2] ?? '#ffffff');
    }
}

export function drawBuilding(c: Ctx, x: number, y: number, type: IssueType, stage: Stage, t: number, L: Lights, tester = true): void {
    if (stage === 'todo') {
        plot(c, x, y, type);
        return;
    }
    if (type === 'spike') shrine(c, x, y, stage, L);
    else if (stage === 'progress') building(c, x, y, type, t);
    else house(c, x, y, type, type === 'bug' && stage !== 'done', t, L);
    if (type === 'bug' && stage !== 'done') beetle(c, x, y, t);
    if (stage === 'review') {
        // A wind chime under the eave: its paper strip swings and the bell glints.
        const swing = Math.sin(t * 2.4) * 1.5;
        R(c, x + 12, y + 25, 0.5, 2, '#2a2018');
        R(c, x + 10.5, y + 27, 3.5, 3, '#cfe8f0');
        R(c, x + 10.5, y + 27, 3.5, 0.5, '#ffffff');
        R(c, x + 11, y + 28.5, 1, 0.5, VERMILION);
        R(c, x + 12 + swing * 0.4, y + 30, 0.5, 2, '#2a2018');
        R(c, x + 11 + swing, y + 32, 2.5, 4, '#f4e4a8');
        if (Math.sin(t * 3.2) > 0.6) {
            R(c, x + 9, y + 27, 1, 1, '#ffffff');
            R(c, x + 15, y + 28, 1, 1, '#ffffff');
        }
    } else if (stage === 'acc' && tester) {
        person(c, x + 24 + Math.sin(t * 0.8) * 15, y + 36, '#3c5fa8', '#2a3550', { clip: true, step: Math.floor(t * 4) % 2 });
    } else if (stage === 'staging') {
        // Wrapped like a gift: a red and white cord round the house, tied in a bow.
        R(c, x + 6, y + 36, 36, 1.5, VERMILION);
        R(c, x + 6, y + 37.5, 36, 1.5, '#ffffff');
        R(c, x + 14, y + 20, 1.5, 26, VERMILION);
        R(c, x + 15.5, y + 20, 1.5, 26, '#ffffff');
        R(c, x + 10, y + 33, 4, 3, VERMILION);
        R(c, x + 17, y + 33, 4, 3, '#ffffff');
        R(c, x + 13.5, y + 34, 4, 3, VERMILION_D);
    } else if (stage === 'done') garden(c, x, y);
}

// ---------- the village's buildings ----------

const TILE = '#3f4652';
const TILE_D = '#2a2f38';
const TILE_L = '#5f6878';
const WOOD = '#8a5a3a';
const WOOD_D = '#6a4228';
const STONE = '#9a978c';
const STONE_L = '#c8c4b8';

/** Whether it is winter now: snow on roofs and stones. */
const winterNow = (): boolean => currentSeason() === 'winter';

/** White plaster walls with a frame of dark wood, w by h, the right side in shade. */
function plaster(c: Ctx, x: number, y: number, w: number, h: number): void {
    R(c, x, y, w, h, PLASTER);
    R(c, x + w - 4, y, 4, h, PLASTER_S);
    R(c, x, y, 1.5, h, BEAM);
    R(c, x + w - 1.5, y, 1.5, h, BEAM);
    R(c, x, y, w, 1.5, BEAM);
}

/** A sliding door of dark wood with a short curtain in `col`, w wide and h high. */
function slidingDoor(c: Ctx, x: number, y: number, w: number, h: number, col = '#2f4868'): void {
    R(c, x, y, w, h, WOOD_D);
    R(c, x + w / 2 - 0.25, y, 0.5, h, BEAM);
    R(c, x, y, w, Math.min(5, h / 2), col);
    for (let k = w / 3; k < w - 0.5; k += w / 3) R(c, x + k, y, 0.5, Math.min(5, h / 2), 'rgba(0,0,0,.25)');
}

/** A stone base, w wide. */
function base(c: Ctx, x: number, y: number, w: number, h = 3): void {
    R(c, x, y, w, h, STONE);
    R(c, x, y, w, 0.5, STONE_L);
}

/** A red paper lantern that glows at night. */
function lantern(c: Ctx, x: number, y: number, L: Lights): void {
    R(c, x + 1, y - 1, 0.5, 1, '#2a2018');
    R(c, x, y, 3, 4, VERMILION);
    R(c, x - 0.5, y + 0.5, 4, 3, VERMILION);
    R(c, x, y + 1.5, 3, 0.5, VERMILION_D);
    R(c, x + 0.5, y, 1, 1, '#f07a5a');
    R(c, x, y - 0.25, 3, 0.5, '#2a2018');
    R(c, x, y + 3.75, 3, 0.5, '#2a2018');
    if (L) L.push([x - 0.5, y, 4, 4, '#ffb070']);
}

/** The library as a storehouse of scrolls: white walls over a black and white tiled base, a heavy door, scrolls behind iron windows. 48 by 48. */
export function library(c: Ctx, x: number, y: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(0,0,0,.18)');
    base(c, x + 3, y + 43, 42);
    plaster(c, x + 5, y + 20, 38, 23);
    // A base of black tiles with white joints in a diamond pattern.
    R(c, x + 5, y + 34, 38, 9, '#3a3f48');
    for (let k = 0; k < 38; k += 4) {
        R(c, x + 5 + k, y + 36, 0.5, 0.5, '#e8e4d8');
        R(c, x + 7 + k, y + 38, 0.5, 0.5, '#e8e4d8');
        R(c, x + 5 + k, y + 40, 0.5, 0.5, '#e8e4d8');
        R(c, x + 6 + k, y + 37, 0.5, 0.5, '#e8e4d8');
        R(c, x + 8 + k, y + 39, 0.5, 0.5, '#e8e4d8');
    }
    // Windows with scrolls on shelves.
    for (const wx of [9, 31]) {
        R(c, x + wx - 1, y + 23, 10, 9, BEAM);
        R(c, x + wx, y + 24, 8, 7, '#5a3d2a');
        for (let row = 0; row < 2; row++)
            for (let k = 0; k < 3; k++) {
                R(c, x + wx + 0.5 + k * 2.6, y + 24.5 + row * 3.4, 2, 2.6, '#f2e6c8');
                R(c, x + wx + 1 + k * 2.6, y + 25.25 + row * 3.4, 1, 1, ['#c8302a', '#2f4868', '#3a7a66'][(k + row) % 3] ?? '#c8302a');
            }
        if (L) L.push([x + wx, y + 24, 8, 7, LIT]);
    }
    // The heavy door with an open book painted over it.
    R(c, x + 19, y + 28, 10, 15, BEAM);
    R(c, x + 20, y + 29, 8, 14, '#e8e0cc');
    R(c, x + 23.75, y + 29, 0.5, 14, '#a8a090');
    R(c, x + 19, y + 23, 10, 4, '#e8e0cc');
    R(c, x + 20, y + 23.5, 3.5, 3, '#fff8e8');
    R(c, x + 24.5, y + 23.5, 3.5, 3, '#fff8e8');
    R(c, x + 23.75, y + 23.5, 0.5, 3, BEAM);
    tiles(c, x + 24, y + 6, y + 20, 23, TILE, TILE_D, TILE_L);
}

/** The generator as a water mill: a wooden wheel that turns while docker runs, a little mill house with a lamp per environment. 40 by 34. */
export function generator(c: Ctx, x: number, y: number, look: GeneratorLook, t: number, L: Lights): void {
    R(c, x + 1, y + 32, 38, 2, 'rgba(0,0,0,.18)');
    base(c, x + 14, y + 30, 24);
    R(c, x + 16, y + 14, 21, 16, '#b07a50');
    R(c, x + 16, y + 14, 21, 1, '#c89060');
    for (let k = 3; k < 16; k += 3) R(c, x + 16, y + 14 + k, 21, 0.5, WOOD_D);
    R(c, x + 34, y + 14, 3, 16, WOOD_D);
    tiles(c, x + 26.5, y + 5, y + 14, 13, TILE, TILE_D, TILE_L);
    R(c, x + 18, y + 18, 17, 8, BEAM);
    look.lamps.slice(0, 8).forEach((col, i) => {
        const off = look.busy && Math.floor(t * 4 + i) % 2 === 0;
        R(c, x + 19 + (i % 4) * 4, y + 19 + Math.floor(i / 4) * 3.5, 2.5, 2.5, off ? '#3a3f48' : col);
    });
    // The wheel: a rim, spokes and paddles that turn, water falling on it from a bamboo pipe.
    const cx = x + 9,
        cy = y + 19;
    const a = look.running ? t * 1.5 : 0.3;
    for (let k = 0; k < 8; k++) {
        const ang = a + (k * Math.PI) / 4;
        for (let r = 1; r < 8; r += 1) R(c, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 1, 1, WOOD_D);
        R(c, cx + Math.cos(ang) * 8 - 1.5, cy + Math.sin(ang) * 8 - 1.5, 3, 3, WOOD);
    }
    R(c, cx - 1.5, cy - 1.5, 3, 3, BEAM);
    R(c, x + 4, y + 7, 12, 1.5, '#a8a050');
    if (look.running) {
        for (let k = 0; k < 3; k++) R(c, x + 4 + k * 0.5, y + 8.5 + ((t * 12 + k * 3) % 4), 1, 2, 'rgba(200,235,245,.85)');
        if (L) L.push([x + 18, y + 18, 17, 8, '#ffe6a8']);
    }
}

/** The clock tower as a bell tower of three tiers like a pagoda: a round clock on the lowest, the bell swinging at the top when it rings. 32 by 66. */
export function clockTower(c: Ctx, x: number, y: number, now: Date, ringing: boolean, t: number, L: Lights): void {
    R(c, x + 2, y + 63, 30, 3, 'rgba(0,0,0,.18)');
    base(c, x + 4, y + 60, 24, 4);
    // Three tiers, each smaller, with a tiled roof.
    for (const [ty, w, h] of [
        [44, 20, 16],
        [30, 16, 11],
        [17, 12, 10],
    ] as const) {
        R(c, x + 16 - w / 2, y + ty, w, h, VERMILION);
        R(c, x + 16 + w / 2 - 3, y + ty, 3, h, VERMILION_D);
        R(c, x + 16 - w / 2, y + ty, 1, h, '#f07a5a');
        R(c, x + 16 - w / 2 + 2, y + ty + 2, w - 4, h - 3, '#f2e6c8');
        tiles(c, x + 16, y + ty - 6, y + ty, w / 2 + 5, TILE, TILE_D, TILE_L);
    }
    // The clock on the lowest tier.
    const cx = x + 15.5,
        cy = y + 52;
    R(c, cx - 6, cy - 5, 13, 11, BEAM);
    R(c, cx - 5, cy - 6, 11, 13, BEAM);
    R(c, cx - 5, cy - 4, 11, 9, '#fff4dc');
    R(c, cx - 4, cy - 5, 9, 11, '#fff4dc');
    for (const [dx, dy] of [
        [0, -4],
        [4, 0],
        [0, 4],
        [-4, 0],
    ] as const)
        R(c, cx + dx, cy + dy, 1, 1, BEAM);
    const hand = (turns: number, len: number): void => {
        const ang = turns * Math.PI * 2 - Math.PI / 2;
        for (let r = 0; r <= len; r += 0.5) R(c, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 1, 1, BEAM);
    };
    const minutes = now.getMinutes() + now.getSeconds() / 60;
    hand(((now.getHours() % 12) + minutes / 60) / 12, 2.5);
    hand(minutes / 60, 3.5);
    if (L) L.push([cx - 4, cy - 4, 9, 9, LIT]);
    // The bell in the top tier, open on the front.
    R(c, x + 12, y + 19, 8, 7, '#2a2018');
    const swing = ringing ? Math.round(Math.sin(t * 8) * 1.5) : 0;
    R(c, x + 13.5 + swing, y + 19.5, 5, 5, '#6a8a6a');
    R(c, x + 13 + swing, y + 24, 6, 1, '#4a6a4a');
    R(c, x + 14 + swing, y + 20, 1, 3, '#9ab89a');
    // A finial on top.
    R(c, x + 15.5, y + 3, 1, 9, '#c8a040');
    for (let k = 0; k < 3; k++) R(c, x + 14.5, y + 5 + k * 2, 3, 0.75, '#c8a040');
    if (ringing) {
        R(c, x + 6, y + 20, 1, 1, '#ffffff');
        R(c, x + 25, y + 21, 1, 1, '#ffffff');
        R(c, x + 4, y + 23, 1, 1, '#ffffff');
    }
}

/** The mayor's house: a manor of two floors behind a low wall, a tall banner beside it and a wooden notice board. 44 by 46. */
export function mayorHouse(c: Ctx, x: number, y: number, notes: number, L: Lights): void {
    R(c, x + 2, y + 43, 42, 3, 'rgba(0,0,0,.18)');
    base(c, x + 4, y + 41, 36, 3);
    plaster(c, x + 7, y + 26, 30, 15);
    shoji(c, x + 10, y + 29, 8, 5, L);
    slidingDoor(c, x + 22, y + 31, 10, 10, '#6a2a2a');
    R(c, x + 25.5, y + 32, 3, 2, '#ffffff');
    // The upper floor and its roofs.
    tiles(c, x + 22, y + 19, y + 26, 19, TILE, TILE_D, TILE_L);
    plaster(c, x + 12, y + 14, 20, 7);
    shoji(c, x + 15, y + 15.5, 14, 4, L);
    tiles(c, x + 22, y + 3, y + 14, 15, TILE, TILE_D, TILE_L);
    R(c, x + 20, y + 3.5, 4, 1.5, '#c8a040');
    // A tall banner on a pole.
    R(c, x + 40, y + 6, 1, 37, BEAM);
    R(c, x + 37, y + 7, 3, 20, '#f2ece0');
    R(c, x + 37, y + 7, 3, 1, VERMILION);
    R(c, x + 38, y + 10, 1, 1.5, VERMILION);
    R(c, x + 38, y + 14, 1, 3, '#2a2018');
    R(c, x + 38, y + 19, 1, 2, '#2a2018');
    // The notice board: a little roof over boards, a paper per note.
    R(c, x + 1, y + 30, 1, 13, BEAM);
    R(c, x + 10, y + 30, 1, 13, BEAM);
    R(c, x, y + 28, 12, 2, TILE);
    R(c, x + 2, y + 31, 8, 7, '#c8a878');
    for (let i = 0; i < Math.min(notes, 6); i++) R(c, x + 2.5 + (i % 3) * 2.6, y + 31.5 + Math.floor(i / 3) * 3.3, 2, 3, '#fff8ec');
    if (notes > 0 && L) L.push([x + 2, y + 31, 8, 7, LIT]);
}

/** The crystal museum: a temple hall on red pillars with three glass cases for the newest crystals. 48 by 48. */
export function museum(c: Ctx, x: number, y: number, crystals: Crystal[], t: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(0,0,0,.18)');
    base(c, x + 2, y + 41, 44, 5);
    R(c, x + 2, y + 43, 44, 0.5, '#7a776e');
    R(c, x + 5, y + 20, 38, 21, '#f2e6c8');
    for (const px of [4, 15, 29, 41]) {
        R(c, x + px, y + 20, 3, 21, VERMILION);
        R(c, x + px + 2, y + 20, 1, 21, VERMILION_D);
    }
    R(c, x + 4, y + 20, 40, 2, VERMILION_D);
    for (let i = 0; i < 3; i++) {
        const bx = x + 7 + i * 12.5;
        R(c, bx - 0.5, y + 23, 9, 15, BEAM);
        R(c, bx, y + 23.5, 8, 13, '#2f3a4a');
        R(c, bx, y + 36, 8, 2, '#c8a040');
        const gem = crystals[i];
        if (gem) {
            R(c, bx, y + 23.5, 8, 13, 'rgba(255,230,180,.15)');
            c.save();
            c.beginPath();
            c.rect(bx, y + 23.5, 8, 12.5);
            c.clip();
            crystal(c, bx + 4, y + 36, gem, t);
            c.restore();
            if (L) L.push([bx + 1, y + 25, 6, 11]);
        }
        R(c, bx + 0.5, y + 24, 0.5, 8, 'rgba(255,255,255,.3)');
    }
    tiles(c, x + 24, y + 4, y + 20, 24, TILE, TILE_D, TILE_L);
    R(c, x + 22, y + 2, 4, 2, '#c8a040');
}

/** The laboratory: a tea house with a round window, and a pot on a fire beside it that steams while a helper tests. 40 by 36. */
export function laboratory(c: Ctx, x: number, y: number, t: number, L: Lights, busy = false): void {
    R(c, x + 1, y + 34, 38, 2, 'rgba(0,0,0,.18)');
    base(c, x + 2, y + 32, 30);
    plaster(c, x + 4, y + 18, 26, 14);
    // A round window with a bamboo lattice.
    R(c, x + 7, y + 21, 9, 7, BEAM);
    R(c, x + 8, y + 20, 7, 9, BEAM);
    R(c, x + 8, y + 22, 7, 5, SHOJI);
    R(c, x + 9, y + 21, 5, 7, SHOJI);
    R(c, x + 11.25, y + 21, 0.5, 7, '#a8a050');
    R(c, x + 8, y + 24.25, 7, 0.5, '#a8a050');
    if (L) L.push([x + 8, y + 21, 7, 7, LIT]);
    slidingDoor(c, x + 19, y + 23, 8, 9, '#3a7a66');
    tiles(c, x + 17, y + 7, y + 18, 16, '#7a6a50', '#5a4a38', '#9a8a68');
    // The pot on its fire, steaming while busy.
    R(c, x + 32, y + 32, 7, 2, '#4a4038');
    R(c, x + 31, y + 25, 9, 7, '#3a3f48');
    R(c, x + 30, y + 25, 11, 1.5, '#5a6070');
    R(c, x + 32, y + 26, 2, 4, '#5a6070');
    if (busy) {
        R(c, x + 32, y + 32, 7, 1.5, `rgba(255,140,60,${(0.6 + Math.sin(t * 6) * 0.3).toFixed(2)})`);
        for (let k = 0; k < 3; k++) {
            const rise = (t * 6 + k * 4) % 12;
            R(c, x + 34 + Math.sin(t * 2 + k) * 1.5, y + 23 - rise, 2, 2, `rgba(240,240,245,${(0.75 - rise / 16).toFixed(2)})`);
        }
        if (L) L.push([x + 32, y + 32, 7, 2, '#ffb050']);
    }
}

/** The barn as a farmhouse with a steep thatched roof, in snow in winter. 52 by 44 (drawn twice as big). */
export function barn(c: Ctx, x: number, y: number): void {
    R(c, x + 1, y + 42, 50, 2, 'rgba(0,0,0,.18)');
    base(c, x + 6, y + 40, 40);
    R(c, x + 8, y + 26, 36, 14, '#b07a50');
    for (let k = 0; k < 36; k += 4) R(c, x + 8 + k, y + 26, 0.5, 14, WOOD_D);
    R(c, x + 40, y + 26, 4, 14, WOOD_D);
    // The thatch: a steep roof of straw, light on the left.
    const winter = winterNow();
    for (let row = 0; row < 24; row++) {
        const half = 4 + row * 0.95;
        R(c, x + 26 - half, y + 3 + row, half, 1, winter && row < 18 ? SNOW : row % 3 ? '#c8a860' : '#b0904a');
        R(c, x + 26, y + 3 + row, half, 1, winter && row < 18 ? SNOW_S : row % 3 ? '#a8883a' : '#907030');
    }
    R(c, x + 3, y + 26, 46, 1.5, '#7a6028');
    R(c, x + 20, y + 3, 12, 2, BEAM);
    // Gable with a small window for the smoke.
    R(c, x + 23, y + 10, 6, 4, BEAM);
    R(c, x + 24, y + 11, 4, 2, '#5a3d2a');
    // Wide doors with a lantern.
    R(c, x + 18, y + 29, 16, 11, BEAM);
    R(c, x + 19, y + 30, 14, 10, '#c8a070');
    R(c, x + 25.75, y + 30, 0.5, 10, WOOD_D);
    lantern(c, x + 12, y + 30, null);
}

/** The boat: a wooden rowing boat with a little roof of straw, a boatman with an oar at the back. */
export function boat(c: Ctx, x: number, y: number, t: number): void {
    const bob = Math.round(Math.sin(t * 2));
    y += bob;
    R(c, x + 4, y + 13 - bob, 24, 1.5, 'rgba(0,0,0,.18)');
    R(c, x + 2, y + 8, 28, 4, WOOD);
    R(c, x + 1, y + 7, 2, 2, WOOD);
    R(c, x + 29, y + 6, 2, 3, WOOD);
    R(c, x + 2, y + 8, 28, 1, '#b07a50');
    R(c, x + 4, y + 11, 24, 1, WOOD_D);
    // The straw roof.
    R(c, x + 9, y + 3, 1, 5, BEAM);
    R(c, x + 17, y + 3, 1, 5, BEAM);
    R(c, x + 7, y + 1, 13, 2.5, '#c8a860');
    R(c, x + 7, y + 1, 13, 0.5, '#e0c880');
    // The boatman with a straw hat, rowing.
    const row = Math.sin(t * 2.5);
    R(c, x + 23, y + 3, 3, 5, '#2f4868');
    R(c, x + 23, y + 1, 3, 2, '#f1c9a0');
    R(c, x + 21.5, y, 6, 1, '#c8a860');
    R(c, x + 23.5, y - 1, 2, 1, '#c8a860');
    for (let k = 0; k < 8; k++) R(c, x + 25 + k * 0.6 + row, y + 4 + k, 0.75, 0.75, WOOD_D);
}

/** The lighthouse: a tall stone lantern on rocks by the water, its light sweeping while the VPN is on. */
export function lighthouse(c: Ctx, x: number, y: number, t: number, L: Lights, lit = true): void {
    const winter = winterNow();
    // Rocks with pine at the foot.
    R(c, x + 6, y + 36, 36, 10, '#7a776e');
    R(c, x + 10, y + 32, 28, 4, '#8a877c');
    R(c, x + 10, y + 32, 26, 1, winter ? SNOW : STONE_L);
    R(c, x + 38, y + 36, 4, 10, '#5a5850');
    R(c, x + 7, y + 37, 7, 3, '#2f5a3a');
    R(c, x + 8, y + 36, 5, 1, winter ? SNOW : '#4f7a4a');
    // The lantern: a base, a tall post, the fire box and a cap that turns up at the corners.
    R(c, x + 17, y + 28, 14, 4, STONE);
    R(c, x + 17, y + 28, 14, 0.5, STONE_L);
    R(c, x + 21, y + 12, 6, 16, STONE);
    R(c, x + 21, y + 12, 1, 16, STONE_L);
    R(c, x + 25.5, y + 12, 1.5, 16, '#7a776e');
    R(c, x + 18, y + 9, 12, 3, STONE);
    R(c, x + 19, y - 1, 10, 10, STONE);
    R(c, x + 20.5, y + 1, 7, 6, lit ? '#ffe08a' : '#3a3f48');
    R(c, x + 23.75, y + 1, 0.5, 6, STONE);
    R(c, x + 14, y - 4, 20, 3, '#8a877c');
    R(c, x + 13, y - 5, 2, 1.5, '#8a877c');
    R(c, x + 33, y - 5, 2, 1.5, '#8a877c');
    R(c, x + 18, y - 7, 12, 3, '#8a877c');
    R(c, x + 22.5, y - 10, 3, 3, '#8a877c');
    if (winter) {
        R(c, x + 14, y - 5, 20, 1.5, SNOW);
        R(c, x + 18, y - 8, 12, 1.5, SNOW);
        R(c, x + 17, y + 27.5, 14, 1, SNOW);
    }
    if (!lit) return;
    if (L) L.push([x + 20.5, y + 1, 7, 6, '#ffe08a']);
    const a = Math.sin(t * 0.9) * 0.9;
    const dir = Math.sign(a) || 1;
    const len = 46 * Math.abs(Math.cos(a * 0.6));
    for (let k = 2; k < len; k += 1.5) {
        const f = k / len;
        const h = 2 + f * 9;
        R(
            c,
            x + 24 + dir * (4 + k * Math.abs(a) + k * 0.4),
            y + 4 - h / 2 + k * a * 0.1,
            1.5,
            h,
            `rgba(255,236,170,${(0.4 * (1 - f)).toFixed(2)})`,
        );
    }
}

/** A market booth on the island as a food stall: a little roof, a curtain, red lanterns, a banner per app. 32 by 30. */
export function booth(c: Ctx, x: number, y: number, pennants: string[], t: number, broken = false, look: BoothLook = 'fruit'): void {
    const accent = ['#2f4868', '#6a2a2a', '#3a7a66', '#553a74', '#a8501e'][Math.abs(look.length * 7 + look.charCodeAt(0)) % 5] ?? '#2f4868';
    R(c, x + 1, y + 28, 30, 2, 'rgba(0,0,0,.18)');
    R(c, x + 2, y + 6, 2, 22, WOOD_D);
    R(c, x + 28, y + 6, 2, 22, WOOD_D);
    R(c, x + 1, y + 18, 30, 10, WOOD);
    R(c, x + 1, y + 18, 30, 1.5, '#b07a50');
    for (let k = 0; k < 30; k += 5) R(c, x + 1 + k, y + 19.5, 0.5, 8.5, WOOD_D);
    // Bowls on the counter.
    for (const bx of [6, 14, 22]) {
        R(c, x + bx, y + 15.5, 5, 2.5, '#c8302a');
        R(c, x + bx + 0.5, y + 15, 4, 1, '#f2e6c8');
    }
    // The roof and a curtain in the booth's colour.
    R(c, x - 1, y + 3, 34, 3, '#c8a860');
    R(c, x - 1, y + 3, 34, 0.5, '#e0c880');
    if (winterNow()) R(c, x - 1, y + 2.5, 34, 1, SNOW);
    R(c, x + 3, y + 6, 26, 4, accent);
    for (let k = 3 + 26 / 4; k < 29; k += 26 / 4) R(c, x + k, y + 6, 0.5, 4, 'rgba(0,0,0,.3)');
    lantern(c, x + 1, y + 7, null);
    lantern(c, x + 28, y + 7, null);
    // A tall banner per app.
    pennants.forEach((color, i) => {
        const px = x + 4 + i * 8,
            wave = Math.round(Math.sin(t * 2 + i) * 0.5);
        R(c, px, y - 8, 1, 11, BEAM);
        R(c, px + 1, y - 8, 3 + wave, 1, BEAM);
        R(c, px + 1, y - 7, 3, 7, color);
        R(c, px + 1, y - 7, 3, 0.75, '#ffffff');
    });
    if (broken) {
        // An environment answers with a server error: a red lamp blinks and smoke goes up.
        if (Math.floor(t * 4) % 2 === 0) R(c, x + 14, y - 1, 4, 3, '#d23b2b');
        for (let k = 0; k < 3; k++) {
            const rise = (t * 6 + k * 4) % 12;
            R(c, x + 16 + Math.sin(t * 2 + k), y - 2 - rise, 2, 2, `rgba(80,80,90,${(0.7 - rise / 16).toFixed(2)})`);
        }
    }
}

const LOBBY = 14;
const FLOOR = 9;

/** An epic as a pagoda (ADR 0032): a hall at the bottom, a floor per story with its own little eave, bamboo scaffolding for one still to do. */
export function flat(c: Ctx, x: number, ground: number, floors: FlatFloor[], look: FlatLook, _t: number, L: Lights): void {
    const w = FLAT_W;
    const winter = winterNow();
    R(c, x - 2, ground - 1, w + 4, 3, 'rgba(0,0,0,.18)');
    base(c, x - 1, ground - 3, w + 2, 3);
    plaster(c, x + 1, ground - LOBBY, w - 2, LOBBY - 3);
    slidingDoor(c, x + w / 2 - 5, ground - 11, 10, 8, look.trim);
    shoji(c, x + 5, ground - 10, 8, 5, L);
    shoji(c, x + w - 13, ground - 10, 8, 5, L);
    const spots = look.windows === 3 ? [7, 22, 37] : [10, 34];
    floors.forEach((floor, i) => {
        const y = ground - LOBBY - (i + 1) * FLOOR;
        if (floor.stage === 'todo') {
            R(c, x + 3, y, 1, FLOOR, '#a8a050');
            R(c, x + w - 4, y, 1, FLOOR, '#a8a050');
            R(c, x + 3, y + FLOOR - 1, w - 6, 1, '#a8a050');
            R(c, x + 3, y + 3, w - 6, 0.75, '#a8a050');
            return;
        }
        R(c, x + 2, y, w - 4, FLOOR, i % 2 ? PLASTER : '#efe6d4');
        R(c, x + w - 5, y, 3, FLOOR, PLASTER_S);
        R(c, x + 2, y, 1, FLOOR, BEAM);
        R(c, x + w - 3, y, 1, FLOOR, BEAM);
        // A little eave under every floor, in the colour of its stage.
        R(c, x - 1, y + FLOOR - 1.5, w + 2, 1.5, STAGE_COLOR[floor.stage]);
        R(c, x - 1, y + FLOOR - 0.5, w + 2, 0.5, TILE_D);
        if (winter) R(c, x - 1, y + FLOOR - 2, w + 2, 0.75, SNOW);
        for (const sx of spots) {
            R(c, x + sx - 0.5, y + 1.5, 5, 5, BEAM);
            R(c, x + sx, y + 2, 4, 4, floor.color ?? SHOJI);
            R(c, x + sx + 0.75, y + 2.75, 2.5, 2.5, SHOJI);
            R(c, x + sx + 1.75, y + 2.75, 0.5, 2.5, '#b8a88a');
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
        // A crane of bamboo on top while stories are open, a beam hanging from it.
        R(c, x + 8, roofY - 13, 1.5, 13, '#a8a050');
        R(c, x + 8, roofY - 13, 30, 1.5, '#a8a050');
        R(c, x + 34, roofY - 11, 0.5, 6, '#2a2018');
        R(c, x + 30, roofY - 5, 9, 2, '#c8a070');
    } else {
        // Done: a tiled roof in the trim colour with a spire.
        tiles(c, x + w / 2, roofY - 8, roofY, w / 2 + 3, look.trim, 'rgba(0,0,0,.35)', 'rgba(255,255,255,.3)');
        R(c, x + w / 2 - 0.5, roofY - 16, 1, 8, '#c8a040');
        for (let k = 0; k < 3; k++) R(c, x + w / 2 - 1.5, roofY - 14 + k * 2, 3, 0.75, '#c8a040');
    }
}

// ---------- your private projects ----------

/** A windmill as a pagoda of five floors, a wind bell at every corner. */
function pagoda(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 8, y + 45, 34, 3, 'rgba(0,0,0,.18)');
    base(c, x + 12, y + 43, 26);
    for (let k = 0; k < 5; k++) {
        const w = 18 - k * 2.5,
            fy = y + 36 - k * 7.5;
        R(c, x + 25 - w / 2, fy, w, 7, VERMILION);
        R(c, x + 25 + w / 2 - 2, fy, 2, 7, VERMILION_D);
        R(c, x + 25 - 1.5, fy + 2, 3, 4, '#2a2018');
        if (k === 0 && L) L.push([x + 23.5, fy + 2, 3, 4, LIT]);
        tiles(c, x + 25, fy - 3, fy, w / 2 + 5, TILE, TILE_D, TILE_L);
        const swing = Math.sin(t * 2 + k) * 0.5;
        R(c, x + 25 - w / 2 - 5 + swing, fy + 1, 0.75, 1.5, '#c8a040');
        R(c, x + 25 + w / 2 + 4 + swing, fy + 1, 0.75, 1.5, '#c8a040');
    }
    R(c, x + 24.5, y - 4, 1, 10, '#c8a040');
    for (let k = 0; k < 4; k++) R(c, x + 23.5, y - 2 + k * 1.8, 3, 0.75, '#c8a040');
}

/** A workshop as a sword smithy: a dark wooden workshop with a glowing forge and an anvil out front. */
function smithy(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.18)');
    base(c, x + 4, y + 43, 40);
    R(c, x + 6, y + 22, 36, 21, '#5a3d2a');
    for (let k = 0; k < 36; k += 4) R(c, x + 6 + k, y + 22, 0.5, 21, '#3a2818');
    tiles(c, x + 24, y + 8, y + 22, 22, TILE, TILE_D, TILE_L);
    R(c, x + 12, y + 28, 18, 15, '#2a1a10');
    const glow = 0.6 + Math.sin(t * 5) * 0.25;
    R(c, x + 14, y + 36, 14, 6, `rgba(255,140,60,${glow.toFixed(2)})`);
    R(c, x + 17, y + 38, 8, 3, '#ffd060');
    if (L) L.push([x + 14, y + 36, 14, 6, '#ffb050']);
    R(c, x + 12, y + 28, 18, 3, '#f2ece0');
    R(c, x + 20.5, y + 28.5, 1, 2, '#2a2018');
    R(c, x + 33, y + 39, 8, 2.5, '#4a4f58');
    R(c, x + 35, y + 41.5, 4, 2, '#3a3f48');
    R(c, x + 33, y + 37, 9, 0.75, '#d8dce4');
    for (let k = 0; k < 3; k++) {
        const rise = (t * 6 + k * 5) % 15;
        R(c, x + 36 + Math.sin(t + k), y + 6 - rise, 2, 2, `rgba(90,90,100,${(0.6 - rise / 30).toFixed(2)})`);
    }
    R(c, x + 35, y + 6, 4, 6, '#5a5850');
}

/** A treehouse in an old cedar: a little hut of wood on the branches, a rope round the trunk with paper strips. */
function cedarHouse(c: Ctx, x: number, y: number, _t: number, L: Lights): void {
    const winter = winterNow();
    R(c, x + 6, y + 45, 38, 3, 'rgba(0,0,0,.18)');
    R(c, x + 20, y + 18, 10, 28, '#6a4228');
    R(c, x + 20, y + 18, 2, 28, '#8a5a3a');
    R(c, x + 17, y + 43, 16, 3, '#6a4228');
    R(c, x + 19, y + 36, 12, 1.5, '#c8b070');
    for (const sx of [21, 25, 29]) R(c, x + sx, y + 37.5, 1, 2.5, '#ffffff');
    for (const [cx, cy, w] of [
        [25, 4, 22],
        [25, 12, 34],
        [25, 20, 40],
    ] as const) {
        R(c, x + cx - w / 2, y + cy, w, 6, '#2f5a3a');
        R(c, x + cx - w / 2 + 2, y + cy - 1, w - 4, 1, '#2f5a3a');
        R(c, x + cx - w / 2 + 2, y + cy, w / 2, 1.5, '#4f7a4a');
        if (winter) R(c, x + cx - w / 2 + 1, y + cy - 1.5, w - 2, 1.5, SNOW);
    }
    // The hut on the lowest branches.
    R(c, x + 13, y + 26, 24, 2, WOOD_D);
    R(c, x + 15, y + 18, 20, 8, '#b07a50');
    R(c, x + 15, y + 18, 20, 0.5, '#c89060');
    shoji(c, x + 18, y + 20, 6, 4, L);
    R(c, x + 27, y + 20, 5, 6, WOOD_D);
    R(c, x + 13, y + 15, 24, 3, '#c8a860');
    if (winter) R(c, x + 13, y + 14.5, 24, 1, SNOW);
    for (let k = 28; k < 44; k += 3) R(c, x + 33, y + k, 3, 0.5, '#c8b070');
    R(c, x + 33, y + 28, 0.5, 16, '#c8b070');
    R(c, x + 36, y + 28, 0.5, 16, '#c8b070');
}

/** A Victorian house as a castle keep: white walls on a high stone base, roofs stacked with gables and golden fish on top. */
function castle(c: Ctx, x: number, y: number, _t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.18)');
    // The sloping stone base.
    for (let row = 0; row < 12; row++) R(c, x + 6 - row * 0.3, y + 34 + row, 38 + row * 0.6, 1, row % 3 ? STONE : '#8a877c');
    plaster(c, x + 9, y + 24, 32, 10);
    for (const wx of [12, 22, 32]) {
        R(c, x + wx, y + 27, 5, 4, BEAM);
        R(c, x + wx + 0.5, y + 27.5, 4, 3, LIT);
        if (L) L.push([x + wx + 0.5, y + 27.5, 4, 3, LIT]);
    }
    tiles(c, x + 25, y + 18, y + 24, 21, TILE, TILE_D, TILE_L);
    plaster(c, x + 14, y + 12, 22, 7);
    R(c, x + 23, y + 14, 4, 3, BEAM);
    R(c, x + 23.5, y + 14.5, 3, 2, LIT);
    tiles(c, x + 25, y + 7, y + 12, 15, TILE, TILE_D, TILE_L);
    plaster(c, x + 19, y + 2, 12, 6);
    tiles(c, x + 25, y - 3, y + 2, 9, TILE, TILE_D, TILE_L);
    R(c, x + 16, y - 6, 2, 3, '#e0b040');
    R(c, x + 32, y - 6, 2, 3, '#e0b040');
    R(c, x + 22, y + 36, 6, 9, BEAM);
}

/** A gothic chapel as a temple: a great hall under a sweeping roof, a gate in front with two lanterns. */
function temple(c: Ctx, x: number, y: number, _t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.18)');
    base(c, x + 4, y + 40, 42, 5);
    R(c, x + 8, y + 24, 34, 16, '#f2e6c8');
    for (const px of [8, 16, 31, 39]) {
        R(c, x + px, y + 24, 3, 16, VERMILION);
        R(c, x + px + 2, y + 24, 1, 16, VERMILION_D);
    }
    R(c, x + 19, y + 28, 12, 12, '#5a3d2a');
    R(c, x + 20, y + 29, 10, 11, '#c8a040');
    R(c, x + 24.75, y + 29, 0.5, 11, '#8a6a20');
    if (L) L.push([x + 20, y + 29, 10, 11, '#ffd070']);
    tiles(c, x + 25, y + 6, y + 24, 25, TILE, TILE_D, TILE_L);
    R(c, x + 23, y + 4, 4, 2, '#c8a040');
    lantern(c, x + 3, y + 33, L);
    lantern(c, x + 44, y + 33, L);
}

export function drawProjectBuilding(c: Ctx, x: number, y: number, building: Building, t: number, L: Lights): void {
    if (building === 'workshop') smithy(c, x, y, t, L);
    else if (building === 'treehouse') cedarHouse(c, x, y, t, L);
    else if (building === 'victorian') castle(c, x, y, t, L);
    else if (building === 'chapel') temple(c, x, y, t, L);
    else pagoda(c, x, y, t, L);
}

// ---------- people ----------

/** Mixes two colours `#rrggbb` by f from 0 to 1. */
function mix(a: string, b: string, f: number): string {
    const p = (h: string, i: number): number => parseInt(h.slice(i, i + 2), 16);
    const ch = (i: number): string =>
        Math.round(p(a, i) + (p(b, i) - p(a, i)) * Math.max(0, Math.min(1, f)))
            .toString(16)
            .padStart(2, '0');
    return `#${ch(1)}${ch(3)}${ch(5)}`;
}

/**
 * A helper or a colleague in a kimono of their colour with a sash, black hair in a topknot and a headband in the
 * hat colour, wooden sandals. The same box and options as the village's person.
 */
export function person(c: Ctx, x: number, y: number, body: string, hat: string, opt: PersonOptions = {}): void {
    x = Math.round(x) - 3;
    y = Math.round(y);
    R(c, x, y + 11, 7, 1, 'rgba(0,0,0,.2)');
    if (opt.pack) {
        // A bundle wrapped in cloth on the back, coloured by how full the helper's memory is.
        const pack = { light: '#4f8fd0', heavy: '#f0c040', full: '#d23b2b' }[opt.pack];
        R(c, x - 2.5, y + 4, 4, 5, pack);
        R(c, x - 2, y + 3.5, 3, 0.75, pack);
        R(c, x - 1, y + 3, 1, 1, pack);
        R(c, x - 2, y + 5, 1, 1, 'rgba(255,255,255,.45)');
        R(c, x - 0.5, y + 6, 1, 1, 'rgba(255,255,255,.45)');
    }
    // Head: hair with a topknot, the face, the headband.
    R(c, x + 2.5, y - 1.5, 2, 1.5, '#1a1418');
    R(c, x + 1, y, 5, 2, '#1a1418');
    R(c, x + 1, y + 1.5, 5, 3, '#f1c9a0');
    R(c, x + 1, y + 1.5, 1, 2, '#1a1418');
    R(c, x + 1, y + 1, 5, 1, hat);
    R(c, x + 0.25, y + 1.25, 1, 1.5, hat);
    R(c, x + 4.5, y + 2.5, 0.75, 0.75, '#2a2233');
    // The kimono crossed at the front, darker on the right, and the sash.
    R(c, x + 0.5, y + 4.5, 6, 5.5, body);
    R(c, x + 5, y + 4.5, 1.5, 5.5, 'rgba(0,0,0,.18)');
    R(c, x + 2.5, y + 4.5, 1, 1, '#f4eee0');
    R(c, x + 3.25, y + 5.25, 1, 1, '#f4eee0');
    R(c, x + 0.5, y + 7, 6, 1, mix(body, '#2a2233', 0.55));
    // Wide sleeves.
    R(c, x - 0.5, y + 5, 1.5, 3, body);
    if (opt.wave === undefined) R(c, x + 6, y + 5, 1.5, 3, body);
    else if (opt.wave) {
        R(c, x + 6.5, y + 3.5, 1.5, 2.5, body);
        R(c, x + 7.5, y + 1.5, 1, 2, '#f1c9a0');
    } else {
        R(c, x + 6, y + 2, 1.5, 4, body);
        R(c, x + 6.5, y + 1, 1, 1, '#f1c9a0');
    }
    if (opt.sweat !== undefined && Math.floor(opt.sweat * 3) % 2 === 0) {
        R(c, x + 7, y, 1, 1.5, '#9ad7ff');
        R(c, x - 1, y + 1, 1, 1.5, '#9ad7ff');
    }
    // Legs in white socks on wooden sandals.
    const step = opt.step ? 1 : 0;
    R(c, x + 1.5, y + 10, 1.5, 1 - step * 0.5, '#f4eee0');
    R(c, x + 4, y + 10, 1.5, 0.5 + step * 0.5, '#f4eee0');
    R(c, x + 1, y + 10.75 - step * 0.5, 2.5, 0.75, '#8a5a3a');
    R(c, x + 3.5, y + 10.75, 2.5, 0.75, '#8a5a3a');
    if (opt.clip) {
        // A scroll to note what was tested.
        R(c, x + 6, y + 5, 3, 4, '#f2e6c8');
        R(c, x + 6, y + 4.5, 3, 0.75, WOOD);
        R(c, x + 6, y + 8.75, 3, 0.75, WOOD);
        R(c, x + 6.5, y + 6, 2, 0.5, '#2a2233');
    }
    if (opt.hammer !== undefined) {
        const up = opt.hammer;
        R(c, x + 7, y + (up ? 1 : 5), 1, 4, WOOD);
        R(c, x + 6, y + (up ? 0 : 4), 3, 2, '#c8a878');
    }
    if (opt.brush !== undefined) {
        const bx = x + 8 + Math.round(opt.brush * 7);
        R(c, x + 6.5, y + 3, bx - x - 6, 1, WOOD);
        R(c, bx + 1, y + 2, 4, 1.5, '#c8a860');
    }
}

/** The mayor: a dark coat over a grey kimono, a golden headband and a fan that opens now and then. */
export function mayor(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#3a3f48', '#f0c040');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px + 1.5, py + 5, 1, 1, '#ffffff');
    R(c, px + 4.5, py + 5, 1, 1, '#ffffff');
    if (Math.sin(t * 0.7) > 0.3) {
        R(c, px + 6, py + 3, 4, 2.5, '#f2e6c8');
        R(c, px + 6.5, py + 2.5, 3, 0.5, '#f2e6c8');
        R(c, px + 7, py + 3.5, 2, 1, VERMILION);
    } else R(c, px + 6, py + 4, 1, 3, '#f2e6c8');
}

/** The postman as a running messenger: red, a straw hat, a box of letters on a pole over the shoulder while there is mail. */
export function postman(c: Ctx, x: number, y: number, step: number, carrying: boolean): void {
    person(c, x, y, '#c8302a', '#f4eee0', { step });
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px - 0.5, py - 1, 8, 1.5, '#c8a860');
    R(c, px + 1.5, py - 2, 4, 1, '#c8a860');
    if (carrying) {
        R(c, px - 4, py + 3, 12, 0.75, WOOD);
        R(c, px - 5, py + 3.5, 3.5, 3, '#2a2018');
        R(c, px - 4.5, py + 4, 2.5, 0.75, VERMILION);
    }
}

/** The foreman of a tower: a carpenter in indigo with a white headband and a rolled-up plan. */
export function foreman(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#2f4868', '#f4eee0');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    const tap = Math.sin(t * 1.5) > 0.7 ? -0.5 : 0;
    R(c, px + 6, py + 5.5 + tap, 3, 3, '#f2e6c8');
    R(c, px + 6, py + 5.5 + tap, 0.75, 3, '#3d86c6');
}

/** A bundle's site manager: a carpenter in blue with a red headband, ticking a board. */
export function siteManager(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#2f5d9e', '#c8302a');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px + 5.5, py + 5, 3, 4, '#c8a878');
    R(c, px + 6, py + 5.5, 2, 3, '#f2e6c8');
    if (Math.sin(t * 1.3) > 0.6) R(c, px + 6.5, py + 6.5, 1, 0.5, '#2f5d9e');
}

/** The tester you asked, asleep at the door: a bubble at the nose grows and pops, as in a comic. */
export function dozingTester(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#3c5fa8', '#2a3550');
    R(c, x - 3, y + 9, 3, 2, '#c8a878');
    const k = (t * 0.5) % 1;
    const r = 0.5 + k * 2.5;
    if (k < 0.9) {
        R(c, x + 3 - r * 0.2, y + 2 - r / 2, r, r, 'rgba(200,235,250,.7)');
        R(c, x + 3, y + 2 - r / 2, Math.min(1, r / 2), 0.5, 'rgba(255,255,255,.9)');
    }
}

// ---------- animals ----------

type Shape = 'shiba' | 'calico' | 'crane' | 'tanuki' | 'monkey' | 'wagyu' | 'boar' | 'deer' | 'fox';

/** The pets and farm animals that become an animal of Japan; the rest stay as in the village. */
const JAPANESE: Partial<Record<Species, Shape>> = {
    dog: 'shiba',
    cat: 'calico',
    parrot: 'crane',
    guineaPig: 'tanuki',
    sheep: 'monkey',
    cow: 'wagyu',
    pig: 'boar',
    goat: 'deer',
    alpaca: 'fox',
};

/**
 * A pull request as an animal of Japan, 14 by 10 like the village's animals, the head on the right: a shiba, a
 * calico cat, a crane, a raccoon dog, a snow monkey, a black cow, a boar, a deer or a fox. Lying down is resting
 * with its eyes shut; grazing is the head down; sick is green and dizzy.
 */
export function animal(c: Ctx, sp: Species, x: number, y: number, o: AnimalOptions = {}): void {
    const shape = JAPANESE[sp];
    if (!shape) return villageAnimal(c, sp, x, y, o);
    x = Math.round(x);
    y = Math.round(y);
    c.save();
    if (o.flip) {
        c.translate(x * 2 + 14, 0);
        c.scale(-1, 1);
    }
    const b = o.lie ? 2 : 0,
        g = o.graze ? 2 : 0,
        st = o.step ? 1 : 0,
        wag = o.lie ? 0 : o.wag ? 1 : 0;
    const tint = (col: string): string => (o.sick ? mix(col, '#7ac060', 0.45) : col);
    const legs = (xs: number[], col: string, h = 2): void => {
        if (!o.lie) xs.forEach((lx, i) => R(c, x + lx, y + 10 - h, 1, h - (i % 2 ? st : 0), col));
    };
    const eye = (ex: number, ey: number): void => {
        if (o.lie) R(c, ex - 0.25, ey + 0.5, 1.5, 0.5, '#2a2233');
        else {
            R(c, ex, ey, 1, 1, '#2a2233');
            R(c, ex, ey, 0.5, 0.5, '#ffffff');
        }
    };
    R(c, x, y + 10, 14, 1, 'rgba(0,0,0,.2)');
    switch (shape) {
        case 'shiba':
        case 'fox': {
            // A shiba: red-brown with a cream belly and a curled tail; a fox: orange, a long bushy tail with a white tip.
            const fox = shape === 'fox';
            const coat = tint(fox ? '#e0782a' : '#c8763a'),
                cream = '#f4e6cc';
            legs([2, 4, 8, 10], fox ? '#2a2018' : coat);
            R(c, x + 1, y + 4 + b, 10, 4, coat);
            R(c, x + 2, y + 7 + b, 8, 1, cream);
            if (fox) {
                R(c, x - 2, y + 3 + b + wag, 4, 3, coat);
                R(c, x - 3, y + 4 + b + wag, 1.5, 1.5, cream);
            } else {
                R(c, x, y + 1 + b, 2, 3, coat);
                R(c, x + 1, y + 1 + b + wag * 0.5, 2, 1.5, coat);
                R(c, x + 1.5, y + 1.5 + b, 1, 1, cream);
            }
            const hy = y + 1 + b + g;
            R(c, x + 10, hy, 4, 4, coat);
            R(c, x + 12, hy + 2, 3, 2, cream);
            R(c, x + 10, hy + 3, 2, 1, cream);
            R(c, x + 10, hy - 1.5, 1, 1.5, coat);
            R(c, x + 12.5, hy - 1.5, 1, 1.5, coat);
            R(c, x + 14.5, hy + 2, 0.75, 0.75, '#2a2233');
            eye(x + 12, hy + 1);
            if (!fox) R(c, x + 10, hy + 4, 2, 0.75, '#c2412b');
            break;
        }
        case 'calico':
        case 'tanuki': {
            const cat = shape === 'calico';
            const coat = tint(cat ? '#f4eee0' : '#8a7458');
            legs([2, 4, 8, 10], cat ? coat : '#2a2018');
            R(c, x + 1, y + 4 + b, 10, 4, coat);
            if (cat) {
                R(c, x + 2, y + 4 + b, 3, 2, '#e0903a');
                R(c, x + 7, y + 5 + b, 2.5, 2, '#2a2018');
                R(c, x, y + 1 + b + wag, 1, 4, '#e0903a');
            } else {
                // A fat striped tail and a dark mask.
                R(c, x - 2, y + 4 + b, 3, 3, coat);
                R(c, x - 1.5, y + 4.5 + b, 0.75, 2, '#2a2018');
                R(c, x + 2, y + 7 + b, 8, 1, '#c8b49a');
            }
            const hy = y + 2 + b + g;
            R(c, x + 10, hy, 4, 4, coat);
            R(c, x + 10, hy - 1, 1, 1, cat ? '#e0903a' : coat);
            R(c, x + 13, hy - 1, 1, 1, coat);
            if (!cat) R(c, x + 11, hy + 1, 3, 1.5, '#2a2018');
            eye(x + 12, hy + 1);
            if (cat) R(c, x + 13.5, hy + 2, 0.75, 0.75, '#e8a8a8');
            else R(c, x + 13.75, hy + 2.5, 0.75, 0.75, '#2a2018');
            break;
        }
        case 'crane': {
            // A white crane with a red crown and black neck and tail, standing tall on thin legs.
            const white = tint('#f8f8f4');
            if (!o.lie) {
                R(c, x + 5, y + 6, 0.75, 4 - st, '#3a3f48');
                R(c, x + 8, y + 6, 0.75, 4, '#3a3f48');
            }
            R(c, x + 2, y + 2 + b + (o.lie ? 3 : 0), 9, 4, white);
            R(c, x + 1, y + 3 + b + (o.lie ? 3 : 0), 3, 2.5, '#2a2a2a');
            const hy = y - 3 + g * 2 + (o.lie ? 5 : 0);
            R(c, x + 10, hy + 2, 1, 4, '#2a2a2a');
            R(c, x + 10, hy, 2.5, 2.5, white);
            R(c, x + 10.5, hy - 0.5, 1.5, 1, '#d8302a');
            R(c, x + 12.5, hy + 1, 2, 0.75, '#b8a878');
            eye(x + 11, hy + 0.75);
            break;
        }
        case 'monkey': {
            // A snow monkey: grey-brown fur and a red face, often sitting.
            const fur = tint('#a8988a');
            R(c, x + 3, y + 3 + b, 8, 6, fur);
            R(c, x + 2, y + 5 + b, 1, 3, fur);
            legs([4, 9], '#8a7a6a');
            const hy = y + 1 + b + g;
            R(c, x + 9, hy, 5, 5, fur);
            R(c, x + 10.5, hy + 1, 3, 3, '#e8786a');
            eye(x + 11, hy + 1.5);
            R(c, x + 12.5, hy + 1.5, 0.75, 0.75, '#2a2233');
            R(c, x + 4, y + 3 + b, 5, 1, '#c8b8aa');
            break;
        }
        case 'wagyu': {
            // A black cow with short horns.
            const coat = tint('#2a2420');
            legs([2, 4, 8, 10], coat, 2.5);
            R(c, x + 1, y + 3 + b, 10, 5, coat);
            R(c, x + 1, y + 3 + b, 10, 0.75, '#4a4038');
            R(c, x, y + 4 + b, 1, 4, coat);
            const hy = y + 1 + b + g;
            R(c, x + 10, hy, 4, 5, coat);
            R(c, x + 12.5, hy + 3, 2, 2, '#5a4a40');
            R(c, x + 10, hy - 1, 1, 1, '#e8dcc0');
            R(c, x + 13, hy - 1, 1, 1, '#e8dcc0');
            if (o.lie) R(c, x + 11.75, hy + 1.5, 1.5, 0.5, '#ffffff');
            else {
                R(c, x + 12, hy + 1, 1, 1, '#ffffff');
                R(c, x + 12.25, hy + 1.25, 0.5, 0.5, '#2a2233');
            }
            break;
        }
        case 'boar': {
            // A wild boar: bristly brown with a ridge on the back, a snout and small tusks.
            const coat = tint('#6a4a32');
            legs([2, 4, 8, 10], '#3a2818');
            R(c, x + 1, y + 4 + b, 10, 4, coat);
            R(c, x + 2, y + 3 + b, 7, 1, '#4a3424');
            R(c, x, y + 4 + b + wag, 1, 1.5, coat);
            const hy = y + 3 + b + g;
            R(c, x + 10, hy, 4, 4, coat);
            R(c, x + 13.5, hy + 1.5, 1.5, 2, '#8a6a52');
            R(c, x + 13, hy + 3.5, 0.75, 1, '#f4eee0');
            R(c, x + 10.5, hy - 1, 1, 1, coat);
            eye(x + 12, hy + 0.75);
            break;
        }
        case 'deer': {
            // A deer with white spots, long legs, and a short tail.
            const coat = tint('#b07a4a');
            legs([2, 4, 8, 10], '#8a5a32', 3);
            R(c, x + 1, y + 3 + b, 10, 4, coat);
            for (const [dx, dy] of [
                [3, 4],
                [6, 3.5],
                [8, 5],
                [4.5, 5.5],
            ] as const)
                R(c, x + dx, y + dy + b, 0.75, 0.75, '#f4e6cc');
            R(c, x + 0.5, y + 3 + b + wag * 0.5, 1, 1.5, '#f4e6cc');
            const hy = y - 1 + b + g * 2;
            R(c, x + 10, hy + 2, 2, 3, coat);
            R(c, x + 11, hy, 3, 3, coat);
            R(c, x + 13.5, hy + 1.5, 1, 1, '#2a2233');
            R(c, x + 10.5, hy - 1, 1, 1.5, coat);
            eye(x + 12, hy + 0.75);
            break;
        }
    }
    if (o.sick && !o.lie) {
        R(c, x + 11, y - 3, 1, 1, '#7ac060');
        R(c, x + 13, y - 4, 1, 1, '#7ac060');
    }
    c.restore();
}

/** A kennel: a little wooden house with a tiled roof in the resident's colour and a dark round door. */
export function kennel(c: Ctx, x: number, y: number, roof = '#4a6890', occupant?: (c: Ctx) => void): void {
    R(c, x + 1, y + 12, 13, 1.5, 'rgba(0,0,0,.2)');
    R(c, x + 2, y + 4, 11, 8, '#b07a50');
    R(c, x + 2, y + 4, 1, 8, '#c89060');
    R(c, x + 12, y + 4, 1, 8, WOOD_D);
    R(c, x, y + 3, 15, 1.5, roof);
    R(c, x + 2, y + 1.5, 11, 1.5, roof);
    R(c, x + 4, y, 7, 1.5, roof);
    R(c, x - 0.5, y + 2, 1.5, 1.5, roof);
    R(c, x + 14, y + 2, 1.5, 1.5, roof);
    if (winterNow()) R(c, x + 2, y - 0.5, 11, 1.5, SNOW);
    R(c, x + 4, y + 6, 6, 6, '#2a2018');
    R(c, x + 5, y + 5, 4, 1, '#2a2018');
    if (occupant) {
        c.save();
        c.beginPath();
        c.rect(x + 4, y + 5, 6, 7);
        c.clip();
        occupant(c);
        c.restore();
    }
}

/** A pack's big kennel as a little house of two floors, one door above the other, 14 by 24 (ADR 0078). */
export function bigKennel(
    c: Ctx,
    x: number,
    y: number,
    roof: string,
    occupants: ((c: Ctx, dx: number, dy: number) => void)[],
    more = false,
): void {
    R(c, x + 1, y + 24, 13, 1.5, 'rgba(0,0,0,.2)');
    R(c, x + 2, y + 4, 11, 20, '#b07a50');
    R(c, x + 2, y + 4, 1, 20, '#c89060');
    R(c, x + 12, y + 4, 1, 20, WOOD_D);
    R(c, x + 1, y + 14, 13, 1.5, roof);
    R(c, x, y + 3, 15, 1.5, roof);
    R(c, x + 2, y + 1.5, 11, 1.5, roof);
    R(c, x + 4, y, 7, 1.5, roof);
    if (winterNow()) R(c, x + 2, y - 0.5, 11, 1.5, SNOW);
    const doors: [number, number, number][] = [
        [x + 4, y + 6, 6],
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
    if (more) {
        R(c, x + 10, y - 3, 5, 4, '#f2e6c8');
        R(c, x + 11, y - 2, 3, 0.75, '#2a2018');
        R(c, x + 12, y - 3, 0.75, 3, '#2a2018');
    }
}

/** The lamp beside a house: a paper lantern on a bamboo pole, capped in the resident's colour. */
export function lamp(c: Ctx, lx: number, ly: number, col: string, state: LampState, t: number, L: Lights): void {
    const waiting = state === 'waiting';
    const on = state === 'working' || (waiting && Math.floor(t * 2) % 2 === 0);
    const glass = on ? (waiting ? '#ff9a6a' : '#ffe6a8') : '#d8cbb0';
    if (on) {
        R(c, lx - 4, ly - 2, 16, 13, 'rgba(255,230,168,.18)');
        R(c, lx - 2, ly, 12, 9, 'rgba(255,230,168,.25)');
    }
    R(c, lx + 3, ly + 8, 1.5, 28, '#a8a050');
    R(c, lx + 3, ly + 8, 0.5, 28, '#d8d088');
    for (let k = 14; k < 36; k += 7) R(c, lx + 3, ly + k, 1.5, 0.5, '#6a6a2a');
    R(c, lx + 1, ly + 35, 6, 2, STONE);
    R(c, lx + 1, ly, 6, 1.5, col);
    R(c, lx + 1.5, ly + 1.5, 5, 6, glass);
    R(c, lx + 1, ly + 2.5, 6, 4, glass);
    for (const k of [2.5, 4, 5.5]) R(c, lx + 1, ly + k, 6, 0.4, 'rgba(120,90,60,.35)');
    R(c, lx + 1, ly + 7.5, 6, 1, col);
    if (on && L) L.push([lx + 1, ly + 1.5, 6, 6, glass]);
}

// ---------- bundles ----------

/** A bundle's site hut: a little wooden hut on stones, a curtain at the door and a paper lantern. */
export function siteHut(c: Ctx, x: number, y: number): void {
    const W = 40,
        H = 24,
        top = y - H;
    R(c, x + 1, y - 1, W - 2, 1, 'rgba(0,0,0,.18)');
    R(c, x + 3, y - 3, 4, 3, STONE);
    R(c, x + W - 7, y - 3, 4, 3, STONE);
    R(c, x + 1, top + 4, W - 2, H - 7, '#b07a50');
    for (let i = 3; i < H - 7; i += 3) R(c, x + 1, top + 4 + i, W - 2, 0.5, WOOD_D);
    R(c, x + W - 4, top + 4, 3, H - 7, WOOD_D);
    R(c, x - 1, top, W + 2, 4, TILE);
    R(c, x - 1, top, W + 2, 0.75, TILE_L);
    R(c, x - 2, top + 3, W + 4, 1, TILE_D);
    if (winterNow()) R(c, x - 1, top - 0.5, W + 2, 1.5, SNOW);
    shoji(c, x + 5, top + 7, 9, 6, null);
    slidingDoor(c, x + 22, top + 7, 9, 14, '#2f4868');
    lantern(c, x + 34, top + 6, null);
}

/** A finished bundle's memorial: a little stone guardian with a red bib on a plinth, a stone plaque in front. */
export function memorial(c: Ctx, x: number, y: number): void {
    const W = 16;
    R(c, x + 1, y - 1, W - 2, 1, 'rgba(0,0,0,.18)');
    base(c, x, y - 4, W, 3);
    R(c, x + 4, y - 3.5, 8, 1.5, '#7a776e');
    // The guardian: a round stone head and body, the bib, hands together.
    R(c, x + 5, y - 13, 6, 9, STONE);
    R(c, x + 4.5, y - 11, 7, 7, STONE);
    R(c, x + 5.5, y - 18, 5, 5, STONE);
    R(c, x + 6, y - 18.5, 4, 1, STONE);
    R(c, x + 5.5, y - 18, 1, 5, STONE_L);
    R(c, x + 6.5, y - 16, 0.75, 0.5, '#5a5850');
    R(c, x + 8.75, y - 16, 0.75, 0.5, '#5a5850');
    R(c, x + 4.5, y - 13, 7, 3.5, VERMILION);
    R(c, x + 5.5, y - 9.5, 5, 1, VERMILION);
    R(c, x + 4.5, y - 13, 7, 0.5, '#f07a5a');
    R(c, x + 7.5, y - 8, 1, 2, STONE_L);
    if (winterNow()) {
        R(c, x + 5.5, y - 19, 5, 1.5, SNOW);
        R(c, x, y - 4.5, W, 1, SNOW);
    }
}

// ---------- small things ----------

/** A moving van as a wooden hand cart with bundles in cloth and big wheels that turn while it drives. 34 by 20. */
export function movingVan(c: Ctx, x: number, y: number, t: number, L: Lights, driving = false): void {
    R(c, x + 1, y + 18, 33, 2, 'rgba(0,0,0,.18)');
    // The bed and the shafts to pull it by.
    R(c, x + 2, y + 9, 26, 3, WOOD);
    R(c, x + 2, y + 9, 26, 0.75, '#b07a50');
    R(c, x + 28, y + 10, 6, 1, WOOD_D);
    R(c, x + 33, y + 9, 1, 3, WOOD_D);
    // The load, tied in cloth.
    R(c, x + 3, y + 2, 9, 7, '#2f4868');
    R(c, x + 4, y + 1, 7, 1, '#2f4868');
    R(c, x + 6.5, y + 0.5, 2, 1, '#2f4868');
    R(c, x + 4, y + 4, 1, 1, '#f4eee0');
    R(c, x + 8, y + 6, 1, 1, '#f4eee0');
    R(c, x + 13, y + 4, 8, 5, '#c8302a');
    R(c, x + 13, y + 4, 8, 0.75, '#e0603a');
    R(c, x + 21, y + 1, 6, 8, '#c8a878');
    R(c, x + 21, y + 1, 6, 0.75, '#e8d0a8');
    if (!driving) R(c, x + 14, y + 1, 5, 3, '#3a7a66');
    // Two big wheels.
    const a = driving ? t * 4 : 0.3;
    for (const wx of [8, 22]) {
        const cx = x + wx,
            cy = y + 14;
        R(c, cx - 4, cy - 1, 8, 2, WOOD_D);
        R(c, cx - 1, cy - 4, 2, 8, WOOD_D);
        for (let k = 0; k < 4; k++) {
            const ang = a + (k * Math.PI) / 4;
            R(c, cx + Math.cos(ang) * 2.5 - 0.5, cy + Math.sin(ang) * 2.5 - 0.5, 1, 1, '#b07a50');
            R(c, cx - Math.cos(ang) * 2.5 - 0.5, cy - Math.sin(ang) * 2.5 - 0.5, 1, 1, '#b07a50');
        }
        R(c, cx - 1, cy - 1, 2, 2, BEAM);
    }
    lantern(c, x + 30, y + 3, L);
}

/** A mailbox: a round red post box on a short leg; a letter sticks out of the slot while one is unread. */
export function mailbox(c: Ctx, x: number, y: number, flagUp: boolean, t: number): void {
    R(c, x + 1, y + 13, 7, 1, 'rgba(0,0,0,.18)');
    R(c, x + 3, y + 10, 2, 4, '#3a3f48');
    R(c, x + 0.5, y + 1, 7, 9, VERMILION);
    R(c, x + 1, y, 6, 1, VERMILION);
    R(c, x + 0.5, y + 1, 1.5, 9, '#f07a5a');
    R(c, x + 6, y + 1, 1.5, 9, VERMILION_D);
    R(c, x, y - 0.5, 8, 1.5, '#3a3f48');
    R(c, x + 2, y + 3, 4, 1, '#2a2018');
    R(c, x + 2.5, y + 6, 3, 2, '#f4eee0');
    if (winterNow()) R(c, x, y - 1, 8, 1, SNOW);
    if (flagUp) {
        const wiggle = Math.floor(t * 2) % 2 ? 0.5 : 0;
        R(c, x + 2.5, y + 1.5 + wiggle, 3, 2, '#ffffff');
        R(c, x + 3, y + 2 + wiggle, 2, 0.5, '#c8302a');
    }
}

/** A sparrow as a little green white-eye: on the road pecking, or flying off with its wings up or down. */
export function bird(c: Ctx, x: number, y: number, pose: 'stand' | 'peck' | 'wingsUp' | 'wingsDown', facing: 1 | -1): void {
    const at = (dx: number, w: number): number => (facing === 1 ? x + dx : x - dx - w);
    const body = '#8aa83a',
        back = '#6a8a2a',
        belly = '#e8e4c0';
    if (pose === 'stand' || pose === 'peck') {
        R(c, at(-2, 5), y + 0.5, 5, 0.5, 'rgba(0,0,0,.18)');
        R(c, at(-0.5, 0.5), y - 1, 0.5, 1, '#5a5850');
        R(c, at(1, 0.5), y - 1, 0.5, 1, '#5a5850');
    }
    const hy = pose === 'peck' ? y - 2.5 : y - 4.5;
    R(c, at(-2, 4), y - 3.5, 4, 2.5, body);
    R(c, at(-3, 1.5), y - 4, 1.5, 1, back);
    R(c, at(-1.5, 3), y - 3.5, 3, 1, back);
    R(c, at(-1, 3), y - 2, 3, 1, belly);
    R(c, at(1.5, 2.5), hy, 2.5, 2, body);
    R(c, at(2.75, 1), hy + 0.25, 1, 1, '#ffffff');
    R(c, at(3, 0.5), hy + 0.5, 0.5, 0.5, '#2a2233');
    R(c, at(4, 1), hy + 1, 1, 0.5, '#3a3f48');
    if (pose === 'wingsUp') {
        R(c, at(-1, 2), y - 6, 2, 2.5, back);
        R(c, at(-0.5, 1), y - 7, 1, 1, back);
    } else if (pose === 'wingsDown') R(c, at(-1, 2.5), y - 1.5, 2.5, 2, back);
}

/** Weeds round a house nobody touched: tall grass, then moss on the walls, then bamboo shooting up to the roof. */
export function weeds(c: Ctx, x: number, y: number, level: 1 | 2 | 3, seed: number): void {
    let s = seed >>> 0;
    const rnd = (): number => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
    const winter = winterNow();
    const grass = winter ? '#a8a080' : currentSeason() === 'autumn' ? '#b0983a' : '#4f8e3c';
    const base0 = y + 46;
    const n = level === 1 ? 5 : 8;
    for (let i = 0; i < n; i++) {
        const tx = Math.round(x + 3 + rnd() * 40),
            ty = Math.round(base0 - 1 + rnd() * 3);
        R(c, tx, ty - 3, 0.75, 3, grass);
        R(c, tx + 1.5, ty - 4.5, 0.75, 4.5, grass);
        R(c, tx + 3, ty - 2.5, 0.75, 2.5, grass);
    }
    if (level >= 2)
        for (let i = 0; i < 7; i++) {
            const bx = x + 6 + rnd() * 36,
                by = y + 30 + rnd() * 12;
            R(c, bx, by, 2, 1.5, winter ? '#8a9a7a' : '#5a7a3a');
            R(c, bx + 0.5, by - 0.5, 1, 0.5, winter ? '#a8b898' : '#7a9a4a');
        }
    if (level === 3)
        for (const wx of [x + 3, x + 43]) {
            for (let k = 0; k < 26; k++) R(c, wx, y + 45 - k, 1.5, 1, k % 5 ? '#7aa04a' : '#4f7a2a');
            for (let k = 6; k < 26; k += 6) R(c, wx + 1.5, y + 44 - k, 2.5, 1, '#5a8a3a');
        }
}

/** A heap for the sweeper: petals in spring, cut grass in summer, maple leaves in autumn, snow in winter. */
export function leafPile(c: Ctx, x: number, y: number, size: 1 | 2 | 3): void {
    const season = currentSeason();
    const cols: Record<Season, [string, string, string]> = {
        spring: ['#f4b8c8', '#fce4ea', '#e890a8'],
        summer: ['#6aa84a', '#8ac060', '#4f8e3c'],
        autumn: ['#c8302a', '#e87a30', '#f0c040'],
        winter: [SNOW, '#ffffff', SNOW_S],
    };
    const [a, b2, d] = cols[season];
    const w = 4 + size * 3,
        h = 1 + size;
    R(c, x - w / 2, y, w, 0.5, 'rgba(0,0,0,.18)');
    for (let row = 0; row < h; row++) {
        const rw = w - row * 2.5;
        if (rw <= 0) break;
        R(c, x - rw / 2, y - row - 1, rw, 1, row % 2 ? a : b2);
    }
    for (let i = 0; i < 2 + size * 2; i++) R(c, x - w / 2 + ((i * 37) % 10) / (10 / w), y - 1 - (i % h), 1, 0.5, d);
}

/** The sweeper's broom: a bundle of bamboo twigs on a long handle. */
export function broom(c: Ctx, x: number, y: number, swish: number): void {
    const foot = x + 5 + swish * 2;
    for (let i = 0; i <= 8; i++) R(c, x + ((foot - x) * i) / 8, y + i, 1, 1, '#a8a050');
    for (let k = 0; k < 5; k++) R(c, foot - 2.5 + k * 1.2, y + 8 + (k % 2) * 0.5, 0.75, 2.5, '#c8b070');
    R(c, foot - 1, y + 8, 3, 0.75, '#6a6a2a');
}

/** A food bowl: a blue and white bowl of rice, emptier as it gets hungry, a grain of steam when it is long empty. 7 by 3. */
export function foodBowl(c: Ctx, x: number, y: number, hunger: 0 | 1 | 2 | 3, t = 0): void {
    R(c, x, y + 3, 7, 0.5, 'rgba(0,0,0,.18)');
    R(c, x, y + 1, 7, 2, '#f4f4f0');
    R(c, x + 1, y + 3, 5, 0.5, '#c8ccd4');
    R(c, x, y + 1.75, 7, 0.5, '#3a5a8a');
    const n = [4, 2, 0, 0][hunger] ?? 0;
    for (let i = 0; i < n; i++) R(c, x + 1 + i * 1.3, y + 0.25 + (i % 2) * 0.5, 1.25, 1, '#ffffff');
    if (hunger === 3 && Math.sin(t * 6) > 0) {
        R(c, x + 2, y - 1.5, 1, 1, '#2a2233');
        R(c, x + 4, y - 2.5, 1, 1, '#2a2233');
    }
}

/** A wooden plaque beside the barn with a tally of the animals inside, under a little roof. 22 by 19. */
export function barnTally(c: Ctx, x: number, y: number, count: number): void {
    R(c, x + 10, y + 13, 2, 6, BEAM);
    R(c, x - 1, y - 2, 24, 2, TILE);
    if (winterNow()) R(c, x - 1, y - 2.5, 24, 1, SNOW);
    R(c, x, y, 22, 14, BEAM);
    R(c, x + 1, y + 1, 20, 12, '#e8d0a8');
    const shown = Math.min(count, 20);
    for (let i = 0; i < shown; i++) {
        const group = Math.floor(i / 5);
        const gx = x + 3 + (group % 2) * 9,
            gy = y + 3 + Math.floor(group / 2) * 5;
        if (i % 5 < 4) R(c, gx + (i % 5) * 2, gy, 1, 4, '#2a2018');
        else for (let k = 0; k < 8; k++) R(c, gx - 1 + k, gy + 3 - Math.floor(k / 3), 1, 1, '#2a2018');
    }
}

/** The newspaper as a folded letter tied with a red cord, lying on the ground. 7 by 4. */
export function newspaper(c: Ctx, x: number, y: number): void {
    R(c, x + 0.5, y + 3.5, 7, 1, 'rgba(0,0,0,.18)');
    R(c, x, y + 0.5, 7, 3, '#f4eee0');
    R(c, x, y + 0.5, 7, 0.5, '#ffffff');
    R(c, x + 3, y + 0.5, 1, 3, VERMILION);
    R(c, x + 1, y + 1.5, 1.5, 0.5, '#2a2233');
    R(c, x + 4.5, y + 2, 2, 0.5, '#2a2233');
}

/** A lead between a helper and an animal: a straw rope. */
export function lead(c: Ctx, x0: number, y0: number, x1: number, y1: number): void {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
        const f = i / n;
        R(c, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * 3, 0.75, 0.75, i % 2 ? '#c8b070' : '#a8904a');
    }
}

/** A plot for sale: a tall wooden board on a post with writing down it and a red seal. */
export function forSale(c: Ctx, x: number, y: number): void {
    R(c, x + 53, y + 36, 2, 10, BEAM);
    R(c, x + 50, y + 20, 8, 17, BEAM);
    R(c, x + 51, y + 21, 6, 15, '#f2e6c8');
    for (const [dy, h] of [
        [23, 2],
        [26, 3],
        [30, 2],
    ] as const)
        R(c, x + 53.5, y + dy, 1, h, '#2a2018');
    R(c, x + 52.5, y + 33, 3, 2, VERMILION);
    R(c, x + 49, y + 19, 10, 1.5, TILE);
    if (winterNow()) R(c, x + 49, y + 18.5, 10, 1, SNOW);
}

/** A signpost that fell over: a wooden post with its board, lying in the grass. */
export function fallenSignpost(c: Ctx, x: number, y: number): void {
    R(c, x, y + 4, 16, 1.5, 'rgba(0,0,0,.18)');
    R(c, x, y + 2, 11, 1.5, WOOD);
    R(c, x + 10, y - 0.5, 6, 5, BEAM);
    R(c, x + 10.5, y, 5, 4, '#f2e6c8');
    R(c, x + 11.5, y + 1.75, 3, 0.5, '#2a2018');
    R(c, x + 2, y + 1, 1, 1, '#4f8e3c');
}

/** A pole for the bunting: a bamboo pole with a carp streamer that waves on top. */
export function partyPole(c: Ctx, x: number, y: number): void {
    R(c, x - 1, y, 4, 1, 'rgba(0,0,0,.18)');
    R(c, x, y - 22, 2, 22, '#a8a050');
    R(c, x, y - 22, 0.5, 22, '#d8d088');
    for (let k = 4; k < 22; k += 5) R(c, x, y - k, 2, 0.5, '#6a6a2a');
    R(c, x - 0.5, y - 25, 3, 3, '#c8a040');
    // The carp: a body of cloth with scales, an eye and a tail.
    R(c, x + 2, y - 21, 8, 4, VERMILION);
    R(c, x + 2, y - 21, 8, 0.75, '#f07a5a');
    R(c, x + 10, y - 22, 2, 2, VERMILION);
    R(c, x + 10, y - 18, 2, 2, VERMILION);
    R(c, x + 2.5, y - 20.5, 2, 3, '#ffffff');
    R(c, x + 3, y - 20, 1, 1, '#2a2233');
    for (const sx of [5.5, 7.5]) R(c, x + sx, y - 20, 1, 1.5, '#f0c040');
}

/** A decoration for a merged pull request, in a 16 pixel cell: one of Japan's own kinds, the same per look. */
export function decoration(c: Ctx, x: number, y: number, look: DecorationLook, t: number, L: Lights): void {
    let h = 0;
    for (const ch of look) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const winter = winterNow();
    R(c, x + 2, y + 14, 12, 2, 'rgba(0,0,0,.18)');
    switch (h % 6) {
        case 0: {
            // A small stone lantern with a light inside.
            R(c, x + 5, y + 12, 6, 2, STONE);
            R(c, x + 7, y + 8, 2, 4, STONE);
            R(c, x + 5.5, y + 5, 5, 3, STONE);
            R(c, x + 6.5, y + 5.5, 3, 2, '#ffe08a');
            R(c, x + 3.5, y + 3.5, 9, 1.5, '#8a877c');
            R(c, x + 6.5, y + 2, 3, 1.5, '#8a877c');
            if (winter) R(c, x + 3.5, y + 3, 9, 1, SNOW);
            if (L) L.push([x + 6.5, y + 5.5, 3, 2, '#ffe08a']);
            break;
        }
        case 1: {
            // A beckoning cat, its paw going up and down.
            const paw = Math.sin(t * 3 + x) > 0 ? 0 : 1;
            R(c, x + 4, y + 6, 8, 8, '#f8f8f4');
            R(c, x + 4, y + 6, 1, 1, '#f8f8f4');
            R(c, x + 4, y + 4.5, 1.5, 1.5, '#f8f8f4');
            R(c, x + 10.5, y + 4.5, 1.5, 1.5, '#f8f8f4');
            R(c, x + 5.5, y + 8, 1, 1, '#2a2233');
            R(c, x + 9.5, y + 8, 1, 1, '#2a2233');
            R(c, x + 4, y + 10, 8, 1, VERMILION);
            R(c, x + 7.5, y + 11, 1, 1, '#f0c040');
            R(c, x + 11.5, y + 4.5 + paw, 2, 3, '#f8f8f4');
            break;
        }
        case 2: {
            // A red wishing doll, one eye painted in.
            R(c, x + 4, y + 5, 8, 9, VERMILION);
            R(c, x + 5, y + 4, 6, 1, VERMILION);
            R(c, x + 5, y + 6, 6, 4, '#f8f0e0');
            R(c, x + 6, y + 7, 1.5, 1.5, '#2a2233');
            R(c, x + 8.5, y + 7, 1.5, 1.5, '#ffffff');
            R(c, x + 8.5, y + 7, 1.5, 0.5, '#2a2233');
            R(c, x + 5, y + 11, 6, 1, '#f0c040');
            break;
        }
        case 3: {
            // A little pond with a koi going round.
            R(c, x + 2, y + 9, 12, 5, '#8a877c');
            R(c, x + 3, y + 9.5, 10, 4, winter ? '#cfdce6' : '#2f6f7e');
            if (!winter) {
                const kx = x + 7 + Math.cos(t + x) * 3;
                R(c, kx, y + 11, 2.5, 1, '#f08a3a');
                R(c, kx + 0.5, y + 11, 1, 0.5, '#ffffff');
            }
            break;
        }
        case 4: {
            // A bonsai in a pot.
            R(c, x + 4, y + 11, 8, 3, '#7a4a32');
            R(c, x + 4, y + 11, 8, 0.75, '#a06a48');
            R(c, x + 7.5, y + 6, 1.5, 5, BEAM);
            R(c, x + 3, y + 4, 6, 3, '#2f5a3a');
            R(c, x + 8, y + 5, 5, 2.5, '#2f5a3a');
            R(c, x + 3.5, y + 4, 4, 1, '#4f7a4a');
            if (winter) R(c, x + 3, y + 3.5, 10, 1, SNOW);
            break;
        }
        default: {
            // A wind chime on a little stand, its strip swinging.
            const swing = Math.sin(t * 2 + x) * 1.2;
            R(c, x + 4, y + 3, 1, 11, BEAM);
            R(c, x + 4, y + 3, 7, 1, BEAM);
            R(c, x + 8.5, y + 4, 3, 3, ['#cfe8f0', '#f8c8d4', '#d8f0c8', '#f4e4a8'][h % 4] ?? '#cfe8f0');
            R(c, x + 9.5 + swing * 0.3, y + 7, 0.5, 2, '#2a2018');
            R(c, x + 9 + swing, y + 9, 2, 3.5, ['#3a5a8a', '#c8302a', '#3a7a66', '#a8501e'][h % 4] ?? '#3a5a8a');
        }
    }
}

// ---------- the sky and the pond ----------

/**
 * Over the pond: ripples that glint now and then, and here and there a koi swimming slow circles under the
 * surface; in winter the pond is iced over and only glints.
 */
export function twinkle(c: Ctx, points: [number, number, number][], t: number): void {
    const winter = winterNow();
    for (const [x, y, phase] of points) {
        if (!winter && phase > 5.7) {
            const a = t * 0.4 + phase * 3;
            const kx = x + Math.cos(a) * 4,
                ky = y + Math.sin(a) * 2.5;
            const dir = Math.sin(a) > 0 ? -1 : 1;
            const col = phase > 6 ? '#f4f0e8' : '#f08a3a';
            R(c, kx - 1.5, ky, 3.5, 1.5, col);
            R(c, kx - 0.5, ky, 1.5, 0.75, phase > 6 ? '#e8502a' : '#ffffff');
            R(c, dir === 1 ? kx - 2.5 : kx + 2, ky + 0.25, 1, 1, col);
            continue;
        }
        const f = (t * (0.2 + (phase % 1) * 0.1) + phase) % 1;
        if (f > 0.3) continue;
        const a = (f < 0.15 ? f / 0.15 : 1 - (f - 0.15) / 0.15) * 0.6;
        R(c, x - f * 6, y, 1 + f * 12, 0.5, `rgba(230,245,250,${a.toFixed(2)})`);
    }
}

/**
 * After a deploy the island gets a warm golden glow and a flight of cranes going round it in a wide ring, in
 * place of a rainbow.
 */
export function rainbow(c: Ctx, cx: number, cy: number, radius: number, alpha: number): void {
    const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = still ? 0 : Date.now() / 1000;
    // A warm glow over the island, golden at the heart.
    const glow = c.createRadialGradient(cx, cy - radius * 0.4, 0, cx, cy - radius * 0.4, radius * 1.1);
    glow.addColorStop(0, `rgba(255,240,170,${Math.min(0.8, alpha * 1.5).toFixed(2)})`);
    glow.addColorStop(1, 'rgba(255,236,180,0)');
    c.fillStyle = glow;
    c.fillRect(cx - radius * 1.2, cy - radius * 1.6, radius * 2.4, radius * 2.4);
    // The cranes: white with black wing tips and a red crown, wings beating, each turned the way it flies.
    for (let i = 0; i < 9; i++) {
        const a = now * 0.25 + (i / 9) * Math.PI * 2;
        const r = radius * (0.8 + (i % 2) * 0.12);
        const fx = cx + Math.cos(a) * r,
            fy = cy - radius * 0.55 + Math.sin(a) * r * 0.4;
        const dir = Math.sin(a) > 0 ? -1 : 1;
        const up = Math.sin(now * 5 + i) > 0;
        R(c, fx - 3, fy, 6, 1.5, '#ffffff');
        R(c, dir === 1 ? fx + 3 : fx - 5, fy - 0.5, 2, 1, '#ffffff');
        R(c, dir === 1 ? fx + 4 : fx - 5, fy - 1, 1, 0.75, '#d8302a');
        R(c, dir === 1 ? fx - 5 : fx + 3, fy + 0.5, 2, 0.5, '#2a2a2a');
        R(c, fx - 1.5, fy + (up ? -3 : 1), 3, 2.5, '#f4f4f0');
        R(c, fx - 1.5, fy + (up ? -3.5 : 3), 3, 0.75, '#2a2a2a');
    }
    c.globalAlpha = 1;
}

// ---------- portraits ----------

let librarianUrl: string | null = null;

/**
 * The librarian behind her desk in a kimono: black hair in a bun with a hairpin and a flower, round glasses, a
 * plum kimono with a golden sash, a scroll open in her hands.
 */
export function librarianImage(): string {
    if (librarianUrl) return librarianUrl;
    librarianUrl = portrait(c => {
        const hair = '#1e1820',
            skin = '#f1c9a0',
            shade = '#ddb08a',
            kimono = '#7a3a6a',
            kimonoD = '#5a2850',
            ink = '#2a2233';
        // The bun with a hairpin and a pink flower.
        R(c, 7, 0, 6, 3.5, hair);
        R(c, 12, 1, 5, 0.5, '#c8a040');
        R(c, 16, 0.5, 1.5, 1.5, '#f4a8bc');
        R(c, 4, 1.5, 2, 2, '#f4a8bc');
        R(c, 4.5, 2, 1, 1, '#fce4ea');
        R(c, 5, 3, 10, 3, hair);
        R(c, 4.5, 5, 2, 6, hair);
        R(c, 13.5, 5, 2, 6, hair);
        R(c, 6, 5, 8, 7, skin);
        R(c, 13, 5, 1, 7, shade);
        R(c, 6, 5, 8, 1, hair);
        R(c, 7, 10, 1, 1, '#e8a090');
        R(c, 12, 10, 1, 1, '#e8a090');
        R(c, 6.5, 7, 3, 2.5, ink);
        R(c, 10.5, 7, 3, 2.5, ink);
        R(c, 7, 7.5, 2, 1.5, '#dfeaf2');
        R(c, 11, 7.5, 2, 1.5, '#dfeaf2');
        R(c, 9.5, 7.5, 1, 0.5, ink);
        R(c, 7.5, 8, 1, 1, ink);
        R(c, 11.5, 8, 1, 1, ink);
        R(c, 9, 11, 2, 0.5, '#b0604f');
        R(c, 9, 12, 2, 1, shade);
        // The kimono crossed at the front, a white collar under it, the sash.
        R(c, 3, 13, 14, 9, kimono);
        R(c, 15, 13, 2, 9, kimonoD);
        R(c, 8, 13, 1.5, 1.5, '#f7f5ee');
        R(c, 9, 14, 1.5, 1.5, '#f7f5ee');
        R(c, 10.5, 13, 1.5, 1.5, '#f7f5ee');
        R(c, 7, 13, 1, 2, kimonoD);
        R(c, 12, 13, 1, 2, kimonoD);
        R(c, 3, 16, 14, 2, '#c8a040');
        R(c, 3, 16.75, 14, 0.5, '#e8c860');
        for (const [fx, fy] of [
            [5, 14],
            [14, 19],
            [6, 20],
        ] as const)
            R(c, fx, fy, 1, 1, '#f4a8bc');
        // The scroll, open, with lines of writing down it.
        R(c, 4, 18.5, 12, 3, '#f2e6c8');
        R(c, 3.5, 18, 1, 4, '#8a5a3a');
        R(c, 15.5, 18, 1, 4, '#8a5a3a');
        for (const x of [6, 8, 10, 12, 14]) R(c, x, 19, 0.5, 2, ink);
        R(c, 3, 19.5, 1.5, 2, skin);
        R(c, 15.5, 19.5, 1.5, 2, skin);
        R(c, 0, 21, 20, 1, '#8a5a3a');
    });
    return librarianUrl;
}

let scientistUrl: string | null = null;

/** The scientist at the tea house: goggles up, an indigo work coat with its sleeves tied back, a bowl of bright green tea that steams. */
export function scientistImage(): string {
    if (scientistUrl) return scientistUrl;
    scientistUrl = portrait(c => {
        R(c, 3, 13, 14, 9, '#2f4868');
        R(c, 15, 13, 2, 9, '#223650');
        R(c, 8, 13, 4, 2, '#f4eee0');
        R(c, 7, 13, 1.5, 5, '#3f5a80');
        R(c, 11.5, 13, 1.5, 5, '#3f5a80');
        // The cords that tie the sleeves back, crossing.
        for (let k = 0; k < 6; k++) {
            R(c, 3.5 + k, 13.5 + k * 0.8, 1, 0.75, VERMILION);
            R(c, 15.5 - k, 13.5 + k * 0.8, 1, 0.75, VERMILION);
        }
        scientistHead(c, '#9ad8e8', '#3a3f48');
        // The bowl with tea, a whisk beside it, steam going up.
        R(c, 6, 17.5, 8, 3.5, '#5a4a40');
        R(c, 6.5, 17, 7, 0.75, '#7a6a5a');
        R(c, 7, 17.25, 6, 0.75, '#6ac05a');
        R(c, 8, 17.25, 2, 0.5, '#a8e890');
        R(c, 7, 20.5, 6, 0.5, '#3a3028');
        R(c, 14.5, 16, 1, 4, '#c8b070');
        R(c, 14, 15, 2, 1, '#e0d090');
        R(c, 8.5, 15, 1, 1.5, 'rgba(255,255,255,.6)');
        R(c, 10.5, 14, 1, 1.5, 'rgba(255,255,255,.5)');
        scientistHands(c);
        R(c, 0, 21, 20, 1, '#8a5a3a');
    });
    return scientistUrl;
}
