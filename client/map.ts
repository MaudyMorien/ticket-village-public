// Map geometry and the background: where the villages, roads and pens are, in tiles of T pixels.
import type { Season } from './clock.js';
import { GROUND, TREES } from './seasons.js';
import {
    spaceBale,
    spaceBench,
    spacePost,
    spaceTerrace,
    spaceTile,
    type SpaceTile as SpaceTileKind,
    spaceTrough,
    spaceTub,
    spaceWall,
} from './space.js';
import { type Light, mulberry32, R } from './sprites.js';
import { D, theme } from './theme.js';

export interface Pen {
    id: 'shelter' | 'farm';
    name: string;
    note: string;
    vx: number;
    vy: number;
    w: number;
    h: number;
}

export interface Background {
    canvas: HTMLCanvasElement;
    lanterns: Light[];
    /** Stars in open space that twinkle over the background (the space station theme, ADR 0079). */
    stars: [number, number, number][];
}

type Tile = 'g' | 'v' | 'm' | 'p' | 's' | 'w' | 'd' | 'i' | 'k';

/** The acc island east of the village, across the sea. In tiles. */
export interface Island {
    vx: number;
    vy: number;
    w: number;
    h: number;
}

/** The village square next to the pens, where the clock tower stands. In tiles. */
export interface Square {
    vx: number;
    vy: number;
    w: number;
    h: number;
}

/** A 2D context with smoothing off, so pixels stay sharp. */
export function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
    const c = canvas.getContext('2d');
    if (!c) throw new Error('This browser cannot draw on a canvas.');
    c.imageSmoothingEnabled = false;
    return c;
}

export const T = 16;

// The map grows with the team: PLOT_COLS fenced plots side by side, a road below every row of plots
// and a road between the columns. The second row is the hub: the shelter, the village square and
// the farm; the villages are above and below it. A village is as deep as its streets of six houses,
// and a row of plots as deep as its deepest village. configureMap() sets the size; read the `let` values
// through an import (they are live bindings), never copy them.
export const HOUSES_PER_ROW = 6;
export const PLOT_W = 1 + HOUSES_PER_ROW * 5; // 31 tiles: six houses with their lamp posts
/** The depth of a plot with this many streets of houses: a path below each, and the fence. */
export const plotDepth = (streets: number): number => 2 + streets * 5;
/** The depth of the hub plots and of a village with two streets. */
export const PLOT_H = plotDepth(2);
const COL_STRIDE = PLOT_W + 4; // tree, two road tiles, tree
/** The top of every row of plots, and how deep it is. */
let ROW_TOPS: number[] = [2];
let ROW_DEPTHS: number[] = [PLOT_H];
/** The streets of the village in a plot slot, by slot. */
let SLOT_STREETS = new Map<number, number>();
export let PLOT_COLS = 3;
export let PLOT_ROWS = 2;
/** The width of the mainland; the sea and the acc island lie east of it. */
export let LAND_COLS = PLOT_COLS * COL_STRIDE - 2;
export let COLS = LAND_COLS;
export let ROWS = 41;
export let W = COLS * T;
export let H = ROWS * T;
export let PENS: Pen[] = [];
export let SQUARE: Square | null = null;
/** The plot row of the pens and the square. */
export let HUB_ROW = 0;
export let ISLAND: Island | null = null;
/** The plot the square lies in. */
let SQUARE_PLOT: { vx: number; vy: number } | null = null;
/** Where the boat moors, in map pixels: at the village and at the island. */
export let PIERS: { land: { x: number; y: number }; island: { x: number; y: number } } | null = null;
/** The lighthouse on its rock in the sea, just above the village pier: whether the VPN to acc is on. */
export let LIGHTHOUSE: { x: number; y: number } | null = null;
const SEA_W = 6;
const ISLAND_W = 24;
/** Where a booth on the island stands: three in a row, top left first. In map pixels. */
export const boothPos = (index: number): { x: number; y: number } | null => {
    if (!ISLAND) return null;
    const row = Math.floor(index / 3);
    const y = (ISLAND.vy + 3 + row * 6) * T;
    return y + 3 * T > (ISLAND.vy + ISLAND.h - 2) * T ? null : { x: (ISLAND.vx + 2 + (index % 3) * 7) * T, y };
};
/** How many plots hold a village; the plots after them are woods. */
export let VILLAGE_COUNT = Number.POSITIVE_INFINITY;
/** How many plots the epic district takes, on the rows after the villages (ADR 0032). */
export let EPIC_PLOTS = 0;
/** Flats side by side on an epic plot, and the tile row of the pavement they stand on. */
export const FLATS_PER_PLOT = 6;
export const FLAT_STEP = 5;
export const flatGroundRow = (vy: number): number => vy + PLOT_H - 2;
const SQUARE_W = 15;
const SQUARE_H = 7;
/**
 * Where things stand along the bottom of the square, in pixels from its left edge: a bench, the clock tower,
 * the mayor's house (ADR 0044) and a bench, spread evenly between the flower tubs.
 */
export const SQUARE_ROW = { benches: [14, 198], tower: 67, mayor: 126 } as const;

export const plotPos = (index: number): { vx: number; vy: number } => ({
    vx: 1 + (index % PLOT_COLS) * COL_STRIDE,
    vy: ROW_TOPS[Math.floor(index / PLOT_COLS)] ?? 2,
});
/** How deep the plot in a slot is: its village's streets, or the whole row for the hub and the woods. */
export const plotH = (index: number): number => {
    const streets = SLOT_STREETS.get(index);
    return streets ? plotDepth(streets) : (ROW_DEPTHS[plotRowOf(index)] ?? PLOT_H);
};
/** How many streets of houses the village in a slot has. */
export const plotStreets = (index: number): number => SLOT_STREETS.get(index) ?? 2;
export const plotRowOf = (index: number): number => Math.floor(index / PLOT_COLS);
// First of the two road rows below plot row r.
export const roadRow = (r: number): number => (ROW_TOPS[r] ?? 2) + (ROW_DEPTHS[r] ?? PLOT_H);
// First of the two tiles of the vertical road right of plot column c.
export const roadCol = (c: number): number => 1 + c * COL_STRIDE + PLOT_W + 1;
// Where helpers come out: the first crossing of the main roads.
export const crossroads = (): { x: number; y: number } => ({ x: (roadCol(0) + 1) * T, y: (roadRow(0) + 1) * T });

/** The tile column of a pen's gate, in the middle of its bottom fence. */
export const penGate = (pen: Pen): number => pen.vx + Math.floor(pen.w / 2);

/** The kennels in the shelter, six in a row and four rows, as the top left of each 14 by 12 pixels. */
export function shelterKennels(): { x: number; y: number }[] {
    const pen = PENS[0];
    if (!pen) return [];
    return Array.from({ length: 24 }, (_, i) => ({
        x: (pen.vx + 1) * T + 46 + (i % 6) * 72,
        y: (pen.vy + 1) * T + 18 + Math.floor(i / 6) * 37,
    }));
}

/** How much bigger than its sprite the barn is drawn: it holds the merged animals of a sprint (ADR 0034). */
export const BARN_SCALE = 2;
/** The barn on the farm, top right: 52 by 44 pixels of sprite from here, times BARN_SCALE. */
export function barnSpot(): { x: number; y: number } | null {
    const pen = PENS[1];
    return pen ? { x: (pen.vx + pen.w) * T - 52 * BARN_SCALE - 12, y: (pen.vy + 1) * T + 14 } : null;
}

/** Where the library stands: on the grass left of the square, 48 by 48 pixels from here. */
export function librarySpot(): { x: number; y: number } | null {
    if (!SQUARE || !SQUARE_PLOT) return null;
    return { x: (SQUARE_PLOT.vx + 2) * T, y: (SQUARE.vy + 1) * T };
}

/** The generator house below the library: the docker environments of your projects. 40 by 34 pixels from here. */
export function generatorSpot(): { x: number; y: number } | null {
    if (!SQUARE || !SQUARE_PLOT) return null;
    return { x: (SQUARE_PLOT.vx + 2) * T + 4, y: (SQUARE.vy + 5) * T + 8 };
}

/** The crystal museum on the other side of the square, across from the library. */
export function museumSpot(): { x: number; y: number } | null {
    if (!SQUARE || !SQUARE_PLOT) return null;
    return { x: (SQUARE_PLOT.vx + PLOT_W - 5) * T, y: (SQUARE.vy + 1) * T };
}

/** The laboratory below the museum, across from the generator: where helpers test issues (ADR 0047). 40 by 36 pixels. */
export function labSpot(): { x: number; y: number } | null {
    if (!SQUARE || !SQUARE_PLOT) return null;
    return { x: (SQUARE_PLOT.vx + PLOT_W - 5) * T + 4, y: (SQUARE.vy + 5) * T + 6 };
}

/**
 * The spots around the square where decorations stand, nearest first, as the top left of a 16 pixel
 * cell in map pixels: the top row of the cobbles, and every other tile of the grass around it, but not
 * on the path or under the sign.
 */
export function decorationSlots(): { x: number; y: number }[] {
    if (!SQUARE || !SQUARE_PLOT) return [];
    const sq = SQUARE;
    const plot = SQUARE_PLOT;
    const mid = sq.vx + Math.floor(sq.w / 2);
    const library = librarySpot();
    const museum = museumSpot();
    const generator = generatorSpot();
    const lab = labSpot();
    const clear = (spot: { x: number; y: number } | null, x: number, y: number): boolean =>
        !(spot && x * T >= spot.x - T && x * T < spot.x + 3 * T && y * T >= spot.y - T && y * T < spot.y + 3 * T);
    const free = (x: number, y: number): boolean =>
        clear(library, x, y) &&
        clear(museum, x, y) &&
        clear(generator, x, y) &&
        clear(lab, x, y) &&
        !(x >= sq.vx - 1 && x <= sq.vx + sq.w && y >= sq.vy - 1 && y <= sq.vy + sq.h) &&
        !(x >= mid - 2 && x <= mid + 1 && y >= sq.vy + sq.h) &&
        !(x <= plot.vx + 9 && y <= plot.vy + 1);
    const cx = sq.vx + sq.w / 2;
    const cy = sq.vy + sq.h / 2;
    const slots: { x: number; y: number; d: number }[] = [];
    const add = (x: number, y: number): void => {
        slots.push({ x: x * T, y: y * T, d: Math.hypot((x - cx) / 2, y - cy) });
    };
    // On the top row of the cobbles, above the tower, between the flower tubs in the corners.
    for (let x = sq.vx + 2; x <= sq.vx + sq.w - 3; x += 2) add(x, sq.vy);
    // And on the grass around the square.
    for (let y = plot.vy + 1; y <= plot.vy + PLOT_H - 2; y += 2)
        for (let x = plot.vx + 1; x <= plot.vx + PLOT_W - 2; x += 2) if (free(x, y)) add(x, y);
    return slots.sort((a, b) => a.d - b.d).map(({ x, y }) => ({ x, y }));
}

/** The plot slots of the hub row, which hold no village. */
export const isHubSlot = (index: number): boolean => plotRowOf(index) === HUB_ROW;

/** How many whole plot rows the epic district takes. */
const epicRows = (): number => Math.ceil(EPIC_PLOTS / PLOT_COLS);

/** The plot rows of the epic district: right below the hub row, above the villages of your colleagues (ADR 0075). */
const isEpicRow = (row: number): boolean => row > HUB_ROW && row <= HUB_ROW + epicRows();

/** The plot slots that hold a village, in order: every slot outside the hub row and the epic district, as far as there are villages. */
export const villageSlots = (): number[] =>
    Array.from({ length: PLOT_ROWS * PLOT_COLS }, (_, i) => i)
        .filter(i => !isHubSlot(i) && !isEpicRow(plotRowOf(i)))
        .slice(0, VILLAGE_COUNT);

/**
 * The plot slots of the epic district: whole rows right below the hub row, so the flats stand together in a
 * district of their own, close to your own village (ADR 0075).
 */
export const epicSlots = (): number[] =>
    Array.from({ length: PLOT_ROWS * PLOT_COLS }, (_, i) => i)
        .filter(i => isEpicRow(plotRowOf(i)))
        .slice(0, EPIC_PLOTS);

export interface MapOptions {
    /** How many plots hold a village; the rest grows into woods. */
    villages?: number;
    /** The plot row of the pens and the square; the second from the top by default. */
    hubRow?: number;
    /** How many plots the epic district takes. */
    epicPlots?: number;
    /** How many streets of six houses each village has, by its place among the villages; two by default. */
    streets?: number[];
    /** Add the sea and the acc island in the east. */
    island?: boolean;
    /** How many of the first villages are yours: they get a hedge instead of a fence. */
    hedged?: number;
    /** The village that stands on a hill with stairs, by its place among the villages (your private village). */
    hill?: number;
}

/** How many of the first villages get a hedge around them. */
let HEDGED = 0;
/** The village on a hill, or -1. */
let HILL = -1;

/** What the ground depends on besides its size: which plots are villages, epics or woods, how deep each village is, the hedges and the hill. */
export const mapShape = (): string => `${W}x${H}:${VILLAGE_COUNT}:${EPIC_PLOTS}:${HEDGED}:${HILL}:${[...SLOT_STREETS.values()].join(',')}`;

/** Sets the size of the map. */

export function configureMap(plotRows: number, plotCols = 3, options: MapOptions = {}): void {
    HEDGED = options.hedged ?? 0;
    HILL = options.hill ?? -1;
    VILLAGE_COUNT = options.villages ?? Number.POSITIVE_INFINITY;
    EPIC_PLOTS = options.epicPlots ?? 0;
    PLOT_COLS = Math.max(2, plotCols);
    PLOT_ROWS = Math.max(2, plotRows);
    HUB_ROW = Math.min(Math.max(0, options.hubRow ?? 1), PLOT_ROWS - 1);
    SLOT_STREETS = new Map(villageSlots().map((slot, n) => [slot, Math.max(1, options.streets?.[n] ?? 2)]));
    ROW_DEPTHS = Array.from({ length: PLOT_ROWS }, (_, r) => {
        const depths = Array.from({ length: PLOT_COLS }, (_, c) => SLOT_STREETS.get(r * PLOT_COLS + c))
            .filter((s): s is number => s !== undefined)
            .map(plotDepth);
        return r === HUB_ROW || !depths.length ? PLOT_H : Math.max(...depths);
    });
    // Each row starts below the road under the one above it, with a row of trees in between.
    ROW_TOPS = [2];
    for (let r = 1; r < PLOT_ROWS; r++) ROW_TOPS.push(ROW_TOPS[r - 1] + ROW_DEPTHS[r - 1] + 3);
    LAND_COLS = PLOT_COLS * COL_STRIDE - 2;
    COLS = options.island ? LAND_COLS + SEA_W + ISLAND_W + 2 : LAND_COLS;
    W = COLS * T;
    ROWS = roadRow(PLOT_ROWS - 1) + 3;
    H = ROWS * T;
    if (options.island) {
        // The island lies across from the hub row, as high as three rows of plots where the map allows.
        const hubY = plotPos(HUB_ROW * PLOT_COLS).vy;
        const vy = Math.max(2, hubY - 10);
        ISLAND = { vx: LAND_COLS + SEA_W, vy, w: ISLAND_W, h: Math.min(ROWS - 3 - vy, PLOT_H + 20) };
        // The piers lie in line with the road below the hub row.
        const pierY = roadRow(HUB_ROW) * T + 4;
        PIERS = { land: { x: (LAND_COLS + 1) * T, y: pierY }, island: { x: (ISLAND.vx - 3) * T, y: pierY } };
        LIGHTHOUSE = { x: (LAND_COLS + 1) * T, y: (roadRow(HUB_ROW) - 4) * T };
    } else {
        ISLAND = null;
        PIERS = null;
        LIGHTHOUSE = null;
    }
    const first = HUB_ROW * PLOT_COLS;
    const left = plotPos(first);
    const right = plotPos(first + PLOT_COLS - 1);
    PENS = [
        { id: 'shelter', name: 'Shelter', note: 'review requests', vx: left.vx, vy: left.vy, w: PLOT_W, h: PLOT_H },
        { id: 'farm', name: 'Farm', note: 'yours without a house', vx: right.vx, vy: right.vy, w: PLOT_W, h: PLOT_H },
    ];
    // Between the pens; a map of two columns has no room for it.
    const middle = plotPos(first + 1);
    SQUARE_PLOT = PLOT_COLS > 2 ? middle : null;
    SQUARE =
        PLOT_COLS > 2
            ? {
                  vx: middle.vx + Math.floor((PLOT_W - SQUARE_W) / 2),
                  vy: middle.vy + Math.floor((PLOT_H - SQUARE_H) / 2),
                  w: SQUARE_W,
                  h: SQUARE_H,
              }
            : null;
}
configureMap(2);

// ---------- ground ----------

/** A small plant on the village ground, 6 by 7: a bush, a clump of flowers, a stone or a mushroom, by the season. */
function sprout(c: CanvasRenderingContext2D, x: number, y: number, kind: number, season: Season): void {
    const look = TREES[season];
    const winter = season === 'winter';
    R(c, x, y + 6, 6, 1, 'rgba(0,0,0,.15)');
    if (kind === 0 || (winter && kind !== 2)) {
        // A round bush, with snow on it in winter.
        R(c, x, y + 2, 6, 4.5, look.rim);
        R(c, x + 0.5, y + 2.5, 5, 3.5, look.leaves);
        R(c, x + 1, y + 2.5, 2.5, 1.5, look.light);
        if (look.topping) R(c, x + 1, y + 2, winter ? 4 : 1, winter ? 1 : 1, look.topping);
    } else if (kind === 1) {
        // A clump of flowers in the season's colours.
        const dots = GROUND[season].dots;
        for (const [dx, dy, i] of [
            [0.5, 3, 0],
            [2.5, 1.5, 1],
            [4, 3.5, 2],
        ] as const) {
            R(c, x + dx + 0.25, y + dy + 1, 0.5, 6 - dy - 1, '#3e7a37');
            R(c, x + dx, y + dy, 1.5, 1.5, dots[i % dots.length] ?? '#f3d33c');
        }
    } else if (kind === 2) {
        // A stone.
        R(c, x + 1, y + 3.5, 4.5, 3, '#9a948a');
        R(c, x + 1.5, y + 3, 3, 1, '#b8b2a6');
        R(c, x + 4.5, y + 4, 1, 2.5, '#7a756c');
    } else if (season === 'autumn') {
        // A mushroom.
        R(c, x + 2.5, y + 3.5, 1, 3, '#efe6d2');
        R(c, x + 1, y + 2, 4, 2, '#c2412b');
        R(c, x + 2, y + 2.5, 0.75, 0.5, '#ffffff');
    } else {
        // A tuft of tall grass.
        R(c, x + 1, y + 2.5, 0.75, 4, look.rim);
        R(c, x + 2.5, y + 1.5, 0.75, 5, look.leaves);
        R(c, x + 4, y + 3, 0.75, 3.5, look.rim);
    }
}

/** The background is drawn at twice the map's resolution, so the ground can have details of half a map pixel. */
export const BG_SCALE = 2;

export function buildBackground(season: Season = 'summer'): Background {
    const ground = GROUND[season];
    const canvas = document.createElement('canvas');
    canvas.width = W * BG_SCALE;
    canvas.height = H * BG_SCALE;
    const c = context2d(canvas);
    c.scale(BG_SCALE, BG_SCALE);
    const rnd = mulberry32(11);
    const lanterns: Light[] = [];
    const plants: [number, number, number, number][] = [];
    const plantRnd = mulberry32(91);
    const stars: [number, number, number][] = [];
    const starRnd = mulberry32(77);
    // g: grass, v: village, m: meadow (pens), p: path, s: the cobbles of the square.
    const g: Tile[][] = Array.from({ length: ROWS }, () => Array<Tile>(COLS).fill('g'));
    const set = (x: number, y: number, v: Tile): void => {
        if (x >= 0 && y >= 0 && x < COLS && y < ROWS) g[y][x] = v;
    };
    const isT = (x: number, y: number, t: Tile): boolean => x >= 0 && y >= 0 && x < COLS && y < ROWS && g[y][x] === t;
    // The villages: every plot but those of the hub row, as far as there are villages; the rest is woods.
    const plots = villageSlots().map(i => ({ ...plotPos(i), h: plotH(i), streets: plotStreets(i), road: roadRow(plotRowOf(i)) }));
    const used = new Set([...villageSlots(), ...epicSlots()]);
    const district = epicSlots().map(i => ({ ...plotPos(i), road: roadRow(plotRowOf(i)) }));
    const woods = Array.from({ length: PLOT_ROWS * PLOT_COLS }, (_, i) => i)
        .filter(i => !isHubSlot(i) && !used.has(i))
        .map(i => ({ ...plotPos(i), h: plotH(i) }));
    const roads = Array.from({ length: PLOT_ROWS }, (_, r) => roadRow(r));
    const sideRoads = Array.from({ length: PLOT_COLS - 1 }, (_, c) => roadCol(c));
    const gateOf = (v: { vx: number }): number => v.vx + Math.floor(PLOT_W / 2);

    plots.forEach(v => {
        for (let y = v.vy; y < v.vy + v.h; y++) for (let x = v.vx; x < v.vx + PLOT_W; x++) set(x, y, 'v');
    });
    PENS.forEach(p => {
        for (let y = p.vy; y < p.vy + p.h; y++) for (let x = p.vx; x < p.vx + p.w; x++) set(x, y, 'm');
    });
    // The epic district: open ground with a pavement in front of the flats and a way down to the road.
    district.forEach(v => {
        for (let y = v.vy; y < v.road; y++) for (let x = v.vx; x < v.vx + PLOT_W; x++) set(x, y, 'v');
        for (let x = v.vx; x < v.vx + PLOT_W; x++) set(x, flatGroundRow(v.vy), 's');
        const mid = gateOf(v);
        for (let y = flatGroundRow(v.vy) + 1; y < v.road; y++) set(mid, y, 'p');
    });
    if (SQUARE) {
        const sq = SQUARE;
        for (let y = sq.vy; y < sq.vy + sq.h; y++) for (let x = sq.vx; x < sq.vx + sq.w; x++) set(x, y, 's');
        // A path from the square down to the road below it.
        const mid = sq.vx + Math.floor(sq.w / 2);
        for (let y = sq.vy + sq.h; y < roadRow(HUB_ROW); y++) {
            set(mid, y, 'p');
            set(mid - 1, y, 'p');
        }
    }
    roads.forEach(row => {
        for (let x = 0; x < LAND_COLS; x++) {
            set(x, row, 'p');
            set(x, row + 1, 'p');
        }
    });
    if (ISLAND) {
        // The sea, and the island in it: sand around grass, with its corners left to the water.
        for (let y = 0; y < ROWS; y++) for (let x = LAND_COLS; x < COLS; x++) set(x, y, 'w');
        const { vx, vy, w, h } = ISLAND;
        for (let y = vy; y < vy + h; y++)
            for (let x = vx; x < vx + w; x++) {
                const edgeX = x === vx || x === vx + w - 1;
                const edgeY = y === vy || y === vy + h - 1;
                if (edgeX && edgeY) continue;
                const shore = x <= vx + 1 || x >= vx + w - 2 || y <= vy + 1 || y >= vy + h - 2;
                set(x, y, shore ? 'd' : 'i');
            }
        // Piers: one from the end of the road into the sea, one from the island towards it.
        const pierRow = roadRow(HUB_ROW);
        for (const x of [LAND_COLS, LAND_COLS + 1, vx - 2, vx - 1]) {
            set(x, pierRow, 'k');
            set(x, pierRow + 1, 'k');
        }
    }
    sideRoads.forEach(col => {
        for (let y = 1; y < ROWS - 1; y++) {
            set(col, y, 'p');
            set(col + 1, y, 'p');
        }
    });
    plots.forEach(v => {
        for (let street = 0; street < v.streets; street++)
            for (let x = v.vx + 1; x <= v.vx + PLOT_W - 2; x++) set(x, v.vy + 5 + street * 5, 'p');
        // Every village opens at the bottom onto the road below it, across the grass when it is less deep than its row.
        for (let y = v.vy + 5; y < v.road; y++) set(gateOf(v), y, 'p');
    });

    for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
            const px = x * T,
                py = y * T,
                t = g[y][x];
            if (theme === 'space') {
                if (t === 'w' && starRnd() < 0.5) stars.push([px + 1 + starRnd() * 14, py + 1 + starRnd() * 14, starRnd() * Math.PI * 2]);
                spaceTile(c, px, py, t as SpaceTileKind, (dx, dy) => isT(x + dx, y + dy, t), rnd);
                continue;
            }
            if (t === 'p') {
                R(c, px, py, T, T, '#cfa86c');
                if (!isT(x, y - 1, 'p')) R(c, px, py, T, 1, '#b48d56');
                if (!isT(x, y + 1, 'p')) R(c, px, py + T - 1, T, 1, '#b48d56');
                if (!isT(x - 1, y, 'p')) R(c, px, py, 1, T, '#b48d56');
                if (!isT(x + 1, y, 'p')) R(c, px + T - 1, py, 1, T, '#b48d56');
                if (!isT(x, y - 1, 'p')) R(c, px, py + 1, T, 2, 'rgba(90,60,20,.18)');
                if (!isT(x - 1, y, 'p')) R(c, px + 1, py, 2, T, 'rgba(90,60,20,.12)');
                if (!isT(x, y + 1, 'p')) R(c, px, py + T - 2, T, 1, '#dcbd85');
                // Sand with pebbles: each a dark underside and a light top.
                for (let k = 0; k < 6; k++) {
                    const sx = px + 1.5 + rnd() * 12,
                        sy = py + 2.5 + rnd() * 11;
                    const big = rnd() < 0.3;
                    R(c, sx, sy, big ? 2 : 1, big ? 1 : 0.5, '#a9844f');
                    R(c, sx, sy - 0.5, big ? 1.5 : 0.5, 0.5, '#e8d2a2');
                }
                for (let k = 0; k < 4; k++) R(c, px + rnd() * 15.5, py + rnd() * 15.5, 0.5, 0.5, rnd() < 0.5 ? '#bf9a62' : '#ddc290');
                // Stones along the edges where the path meets the grass.
                const edgeStones = (sx: number, sy: number, horizontal: boolean): void => {
                    for (let k = 0; k < 4; k++) {
                        const o = 1 + k * 4 + rnd();
                        if (horizontal) R(c, px + o, sy, 2.5, 1, rnd() < 0.5 ? '#b9ad97' : '#a69a84');
                        else R(c, sx, py + o, 1, 2.5, rnd() < 0.5 ? '#b9ad97' : '#a69a84');
                    }
                };
                if (!isT(x, y - 1, 'p') && !isT(x, y - 1, 'k')) edgeStones(0, py + 1, true);
                if (!isT(x, y + 1, 'p') && !isT(x, y + 1, 'k')) edgeStones(0, py + T - 2, true);
                continue;
            }
            if (t === 'w') {
                R(c, px, py, T, T, '#3f7fb3');
                if (rnd() < 0.6) R(c, px + rnd() * 10, py + rnd() * 14, 4 + rnd() * 3, 1, '#5b97c6');
                if (!isT(x - 1, y, 'w') && !isT(x - 1, y, 'k')) R(c, px, py, 2, T, '#e9e2c8');
                continue;
            }
            if (t === 'd') {
                R(c, px, py, T, T, '#e3cf9a');
                for (let k = 0; k < 4; k++) R(c, px + rnd() * 15, py + rnd() * 15, 1, 1, rnd() < 0.5 ? '#cdb47a' : '#f1e3b8');
                if (isT(x, y - 1, 'w')) R(c, px, py, T, 2, '#f4f0e0');
                if (isT(x, y + 1, 'w')) R(c, px, py + T - 2, T, 2, '#f4f0e0');
                if (isT(x - 1, y, 'w')) R(c, px, py, 2, T, '#f4f0e0');
                if (isT(x + 1, y, 'w')) R(c, px + T - 2, py, 2, T, '#f4f0e0');
                continue;
            }
            if (t === 'k') {
                R(c, px, py, T, T, '#3f7fb3');
                R(c, px, py + 1, T, T - 2, '#a8754a');
                for (let k = 0; k < T; k += 4) R(c, px + k, py + 1, 1, T - 2, '#8a5a3b');
                R(c, px + 1, py + T - 2, 2, 3, '#5a3d26');
                continue;
            }
            if (t === 's') {
                R(c, px, py, T, T, '#b9b1a1');
                for (let k = 0; k < 8; k++) {
                    const sx = px + (k % 4) * 4 + ((Math.floor(k / 4) * 2) % 4),
                        sy = py + Math.floor(k / 4) * 8 + 1;
                    R(c, sx, sy, 3, 6, rnd() < 0.5 ? '#c9c2b3' : '#aaa292');
                    R(c, sx, sy + 6, 3, 1, '#968e7e');
                }
                if (!isT(x, y - 1, 's')) R(c, px, py, T, 1, '#8f8778');
                if (!isT(x, y + 1, 's')) R(c, px, py + T - 1, T, 1, '#8f8778');
                if (!isT(x - 1, y, 's') && !isT(x - 1, y, 'p')) R(c, px, py, 1, T, '#8f8778');
                if (!isT(x + 1, y, 's')) R(c, px + T - 1, py, 1, T, '#8f8778');
                continue;
            }
            R(c, px, py, T, T, t === 'g' ? ground.open : t === 'm' || t === 'i' ? ground.meadow : ground.village);
            if (rnd() < 0.5)
                R(c, px + rnd() * 8, py + rnd() * 8, 8 + rnd() * 6, 6 + rnd() * 5, rnd() < 0.5 ? ground.patches[0] : ground.patches[1]);
            // Blades of grass, thin and light-tipped.
            for (let k = 0; k < ground.blades_per_tile; k++) {
                const gx = px + rnd() * 15,
                    gy = py + 1 + rnd() * 14;
                R(c, gx, gy, 0.5, 1.5, rnd() < 0.5 ? ground.blades[0] : ground.blades[1]);
                R(c, gx, gy - 0.5, 0.5, 0.5, ground.tip);
            }
            // Tufts: three blades leaning out.
            for (let k = 0; k < (season === 'winter' ? 1 : 2); k++) {
                const gx = px + 1 + rnd() * 12,
                    gy = py + 2 + rnd() * 11;
                R(c, gx, gy, 0.5, 2, ground.tufts[0]);
                R(c, gx + 1, gy - 1, 0.5, 3, ground.tufts[1]);
                R(c, gx + 2, gy, 0.5, 2, ground.tufts[0]);
                R(c, gx + 1, gy - 1.5, 0.5, 0.5, ground.tuftTip);
                R(c, gx - 0.5, gy + 2, 3.5, 0.5, 'rgba(30,60,20,.18)');
            }
            // Now and then something on the ground: a flower, a fallen leaf or a sparkle in the snow, or clover.
            const bloom = rnd();
            const dot = ground.dots[Math.floor(rnd() * ground.dots.length)] ?? '#ffffff';
            if (bloom < ground.dotChance && ground.flowers) {
                // A little flower, now and then two or three together: four petals around a heart, on a stem.
                const n = 1 + Math.floor(rnd() * rnd() * 3.5);
                const cx = px + 3 + rnd() * 8,
                    cy = py + 3 + rnd() * 8;
                for (let k = 0; k < n; k++) {
                    const petal = k ? (ground.dots[Math.floor(rnd() * ground.dots.length)] ?? dot) : dot;
                    const fx = cx + (k ? (rnd() - 0.5) * 7 : 0),
                        fy = cy + (k ? (rnd() - 0.5) * 6 : 0);
                    const heart = petal === '#f3d33c' || petal === '#f6e68a' ? '#e0782a' : '#f3c93c';
                    R(c, fx + 1, fy + 2.5, 0.5, 1.5, ground.tufts[0]);
                    R(c, fx + 1.5, fy + 3, 1, 0.5, ground.tufts[1]);
                    R(c, fx + 1, fy, 1, 1, petal);
                    R(c, fx, fy + 1, 1, 1, petal);
                    R(c, fx + 2, fy + 1, 1, 1, petal);
                    R(c, fx + 1, fy + 2, 1, 1, petal);
                    R(c, fx + 1, fy + 1, 1, 1, heart);
                    R(c, fx + 1, fy, 0.5, 0.5, 'rgba(255,255,255,.65)');
                }
            } else if (bloom < ground.dotChance) {
                const fx = px + 2 + rnd() * 11,
                    fy = py + 2 + rnd() * 11;
                if (season === 'winter') R(c, fx, fy, 0.5, 0.5, dot);
                else {
                    R(c, fx, fy, 1.5, 1, dot);
                    R(c, fx + 0.5, fy + 1, 0.5, 0.5, 'rgba(60,30,10,.3)');
                }
            } else if (bloom < ground.dotChance + 0.05 && season !== 'winter') {
                const fx = px + 2 + rnd() * 11,
                    fy = py + 2 + rnd() * 11;
                R(c, fx, fy, 1, 1, '#4f9a3c');
                R(c, fx + 1, fy + 0.5, 1, 1, '#58a544');
                R(c, fx + 0.5, fy + 1, 1, 1, '#4a9136');
            }
            // Now and then a little plant, so empty ground is not bare (ADR 0079 does the same on the planet).
            const grow = plantRnd();
            if (grow < (t === 'v' ? 0.07 : t === 'g' ? 0.1 : 0))
                plants.push([px + 1 + plantRnd() * 6, py + 2 + plantRnd() * 5, Math.floor(plantRnd() * 4), 1 + Math.floor(plantRnd() * 2)]);
        }
    // The plants go on after the ground, so the next tile does not paint over them.
    for (const [x, y, kind, n] of plants) for (let k = 0; k < n; k++) sprout(c, x + k * 5, y + (k % 2) * 3, kind, season);

    // A village on a hill: a raised terrace for the buildings, a stone wall in front and stairs down to the path.
    const hill = plots[HILL];
    if (hill) {
        const x0 = (hill.vx + 1) * T,
            x1 = (hill.vx + PLOT_W - 1) * T,
            top = hill.vy * T + 6,
            edge = (hill.vy + 4) * T + 1,
            foot = (hill.vy + 5) * T,
            bottom = (hill.vy + hill.h - 1) * T;
        if (theme === 'space') spaceTerrace(c, x0, x1, top, edge, foot, (hill.vx + Math.floor(PLOT_W / 2)) * T - 1, T + 2);
        else {
            // The terrace catches more sun; the land below lies a little in its shadow.
            R(c, x0, top, x1 - x0, edge - top, 'rgba(255,255,210,.16)');
            R(c, x0, foot, x1 - x0, bottom - foot, 'rgba(0,30,0,.05)');
            // Its rim: light along the top, slopes on the sides.
            R(c, x0, top, x1 - x0, 1, 'rgba(255,255,230,.35)');
            R(c, x0, top, 2, edge - top, ground.tufts[1]);
            R(c, x1 - 2, top, 2, edge - top, ground.tufts[1]);
            R(c, x0 + 2, top + 1, 1, edge - top - 1, 'rgba(255,255,230,.25)');
            // The wall: three courses of stones on earth, grass hanging over the edge.
            R(c, x0, edge, x1 - x0, foot - edge, '#7c5c40');
            for (let course = 0; course < 3; course++) {
                const y = edge + 1.5 + course * 4.5;
                for (let x = x0 + (course % 2) * 3 - 3; x < x1; x += 6) {
                    const sx0 = Math.max(x0, x + 0.5),
                        w = Math.min(x1, x + 5.5) - sx0;
                    if (w <= 0) continue;
                    R(c, sx0, y, w, 4, ['#aa9b86', '#9c8c77', '#b3a690'][Math.floor(rnd() * 3)] ?? '#aa9b86');
                    R(c, sx0, y, w, 0.5, '#cbc0ac');
                    R(c, sx0, y + 3.5, w, 0.5, '#7d6f5e');
                }
            }
            R(c, x0, edge - 0.5, x1 - x0, 2, ground.tufts[1]);
            for (let x = x0; x < x1; x += 2.5)
                R(c, x + rnd() * 1.5, edge + 1, 1, 1 + rnd() * 2.5, rnd() < 0.5 ? ground.tufts[0] : ground.tufts[1]);
            R(c, x0, edge - 1, x1 - x0, 0.5, ground.tip);
            R(c, x0, foot, x1 - x0, 2.5, 'rgba(0,0,0,.2)');
            // Stairs down in the middle, to the gate, between two low side walls.
            const sx = (hill.vx + Math.floor(PLOT_W / 2)) * T - 1;
            const sw = T + 2;
            R(c, sx - 3, edge - 4, sw + 6, foot - edge + 6, '#6e5e4c');
            for (let y = edge - 4, i = 0; y < foot + 2; y += 3, i++) {
                R(c, sx, y, sw, 3, i % 2 ? '#cfc5b1' : '#ddd4c1');
                R(c, sx, y, sw, 0.5, '#eee7d8');
                R(c, sx, y + 2.5, sw, 0.5, '#8f8270');
            }
            R(c, sx - 3, edge - 5, 3, foot - edge + 7, '#b0a28c');
            R(c, sx - 3, edge - 5, 3, 1, '#d4c9b4');
            R(c, sx + sw, edge - 5, 3, foot - edge + 7, '#8a7b66');
            R(c, sx + sw, edge - 5, 3, 1, '#c2b6a0');
            R(c, sx + sw + 3, edge - 4, 1, foot - edge + 6, 'rgba(0,0,0,.2)');
        }
    }

    // Hay bales on the farm, a water trough in the shelter.
    const [shelterPen, farmPen] = PENS as [Pen, Pen];
    const py0 = shelterPen.vy + shelterPen.h - 7;
    const farmRight = farmPen.vx + farmPen.w;
    [
        [farmRight - 5, py0 + 5],
        [farmRight - 3, py0 + 4],
    ].forEach(([x, y]) => {
        const px = x * T,
            py = y * T;
        if (theme === 'space') return spaceBale(c, px, py);
        R(c, px + 1, py + 13, 14, 2, 'rgba(0,0,0,.15)');
        R(c, px + 1, py + 4, 14, 10, '#e2c060');
        R(c, px + 1, py + 7, 14, 1, '#c9a440');
        R(c, px + 1, py + 11, 14, 1, '#c9a440');
        R(c, px + 2, py + 3, 12, 1, '#efd27c');
    });
    const barn = barnSpot();
    if (barn) {
        c.save();
        c.translate(barn.x, barn.y);
        c.scale(BARN_SCALE, BARN_SCALE);
        D.barn(c, 0, 0);
        c.restore();
    }
    const ty0 = (py0 + 5) * T;
    const troughX = (shelterPen.vx + shelterPen.w - 4) * T;
    if (theme === 'space') spaceTrough(c, troughX, ty0);
    else {
        R(c, troughX, ty0 + 13, 26, 2, 'rgba(0,0,0,.15)');
        R(c, troughX, ty0 + 7, 26, 7, '#8a5a3b');
        R(c, troughX + 2, ty0 + 8, 22, 3, '#4d8fc0');
    }

    if (SQUARE) {
        // Benches at both ends of the row (SQUARE_ROW) and flower tubs on the corners.
        const sx = SQUARE.vx * T,
            sy = SQUARE.vy * T,
            sw = SQUARE.w * T,
            sh = SQUARE.h * T;
        for (const bx of SQUARE_ROW.benches.map(b => sx + b)) {
            const by = sy + sh - 30;
            if (theme === 'space') {
                spaceBench(c, bx, by);
                continue;
            }
            R(c, bx, by + 7, 28, 2, 'rgba(0,0,0,.18)');
            R(c, bx, by, 28, 3, '#9a6b3f');
            R(c, bx, by + 3, 28, 1, '#7a5434');
            R(c, bx, by - 5, 28, 2, '#a8754a');
            R(c, bx + 2, by + 4, 2, 4, '#5a3d26');
            R(c, bx + 24, by + 4, 2, 4, '#5a3d26');
        }
        for (const [fx, fy] of [
            [sx + 6, sy + 6],
            [sx + sw - 18, sy + 6],
            [sx + 6, sy + sh - 16],
            [sx + sw - 18, sy + sh - 16],
        ]) {
            if (theme === 'space') {
                spaceTub(c, fx, fy);
                continue;
            }
            R(c, fx, fy + 4, 12, 8, '#8a5a3b');
            R(c, fx, fy + 4, 12, 2, '#a8754a');
            R(c, fx + 1, fy, 10, 5, '#3e7a37');
            R(c, fx + 2, fy + 1, 2, 2, '#f4a9bd');
            R(c, fx + 7, fy, 2, 2, '#f3e27a');
            R(c, fx + 5, fy + 2, 2, 2, '#ffffff');
        }
    }

    const fenced = [
        ...plots.map((v, i) => ({ vx: v.vx, vy: v.vy, w: PLOT_W, h: v.h, gate: gateOf(v), gateTop: false, hedge: i < HEDGED })),
        // The shelter and the farm open at the bottom: approved animals leave the shelter, strays come into the farm.
        ...PENS.map(p => ({ vx: p.vx, vy: p.vy, w: p.w, h: p.h, gate: penGate(p), gateTop: false, hedge: false })),
    ];
    const leaves = TREES[season];
    // A hedge seen from above: a light top with a bumpy edge, a darker front, and the season on it.
    const hedge = (x: number, y: number, w: number, h: number): void => {
        if (theme === 'space') return spaceWall(c, x, y, w, h);
        const along = w >= h;
        const top = along ? h * 0.6 : h;
        R(c, x, y, w, h, leaves.rim);
        R(c, x + 0.5, y + 0.5, w - 1, top - 0.5, leaves.leaves);
        if (along) {
            // The front face: shade with upright leaves.
            R(c, x + 0.5, y + top, w - 1, h - top - 0.5, leaves.shade);
            for (let i = 1; i < w - 1; i += 2) R(c, x + i, y + top + 0.5, 0.5, h - top - 1.5, leaves.rim);
        }
        // Bumps of leaves along the top, with light on them.
        const len = along ? w : h;
        for (let i = 0; i < len - 2; i += 4) {
            const bx = along ? x + i + 0.5 : x - 0.5,
                by = along ? y - 0.5 : y + i + 0.5;
            R(c, bx, by, along ? 3 : w + 1, along ? top : 3, leaves.leaves);
            R(c, bx + 0.5, by + 0.5, along ? 2 : 2.5, along ? 1.5 : 1.5, leaves.light);
            if (rnd() < 0.5) R(c, bx + 1, by + 1, 0.5, 0.5, leaves.speckle);
        }
        R(c, x, y + h - 0.5, w, 1, 'rgba(0,0,0,.22)');
        if (season === 'winter' && leaves.topping) {
            // A blanket of snow on top, green showing here and there.
            R(c, x, y - 0.5, along ? w : w * 0.5, along ? top * 0.5 : h, leaves.topping);
            for (let i = 0; i < len; i += 5)
                R(c, along ? x + i + 2 : x + w * 0.5, along ? y + top * 0.5 : y + i + 2, 1, 0.5, leaves.topping);
        } else if (leaves.topping) {
            for (let i = 1; i < len - 1; i += 4)
                R(c, along ? x + i : x + 1.5 + (i % 3), along ? y + 1 + (i % 3) : y + i, 1, 1, leaves.topping);
        }
    };
    fenced.forEach(v => {
        const x0 = v.vx * T + 3,
            y0 = v.vy * T + 3,
            x1 = (v.vx + v.w) * T - 4,
            y1 = (v.vy + v.h) * T - 4;
        const gx0 = v.gate * T,
            gx1 = (v.gate + 1) * T;
        if (v.hedge) {
            // Your villages are hedged in, with an opening at the gate.
            hedge(x0 - 3, y0 + 4, 8, y1 - y0 - 1);
            hedge(x1 - 2, y0 + 4, 8, y1 - y0 - 1);
            hedge(x0 - 3, y0 - 3, x1 - x0 + 9, 10);
            hedge(x0 - 3, y1 - 2, gx0 - 2 - (x0 - 3), 10);
            hedge(gx1 + 1, y1 - 2, x1 + 6 - (gx1 + 1), 10);
            return;
        }
        const rail = theme === 'space' ? '#7a6fc0' : '#a8754a',
            post = '#74482c';
        for (let x = x0; x < x1; x++) {
            const inGate = x >= gx0 && x < gx1;
            if (!(v.gateTop && inGate)) {
                R(c, x, y0 + 2, 1, 2, rail);
                R(c, x, y0 + 2, 1, 0.5, '#c8925f');
                R(c, x, y0 + 4, 1, 1, 'rgba(0,0,0,.14)');
            }
            if (!(!v.gateTop && inGate)) {
                R(c, x, y1 + 2, 1, 2, rail);
                R(c, x, y1 + 2, 1, 0.5, '#c8925f');
                R(c, x, y1 + 4, 1, 1, 'rgba(0,0,0,.14)');
            }
        }
        for (let y = y0; y < y1 + 4; y++) {
            R(c, x0, y, 2, 1, rail);
            R(c, x1, y, 2, 1, rail);
        }
        // Posts with a lighter cap and a dark side.
        const fencePost = (px: number, py: number): void => {
            if (theme === 'space') return spacePost(c, px, py);
            R(c, px, py, 3, 6, post);
            R(c, px, py, 3, 1, '#9a6b45');
            R(c, px + 2, py + 1, 1, 5, '#5a3520');
        };
        for (let x = x0; x <= x1; x += 16) {
            if (!(v.gateTop && x >= gx0 - 2 && x < gx1)) fencePost(x, y0);
            if (!(!v.gateTop && x >= gx0 - 2 && x < gx1)) fencePost(x, y1);
        }
        for (let y = y0; y <= y1; y += 16) {
            fencePost(x0, y);
            fencePost(x1, y);
        }
    });

    const trees: [number, number][] = [];
    const onSideRoad = (x: number): boolean => sideRoads.some(col => x === col || x === col + 1);
    for (let x = 0; x < LAND_COLS; x++) {
        if (onSideRoad(x)) continue;
        if (rnd() < 0.85) trees.push([x * T, -2]);
        if (rnd() < 0.85) trees.push([x * T, (ROWS - 1) * T]);
    }
    const nearRoad = (y: number): boolean => roads.some(row => y >= row - 1 && y <= row + 2);
    for (let y = 1; y < ROWS - 1; y++) {
        if (roads.some(row => y === row || y === row + 1)) continue;
        if (rnd() < 0.75) trees.push([0, y * T]);
        if (rnd() < 0.75) trees.push([(LAND_COLS - 1) * T, y * T]);
        if (y === 1 || nearRoad(y)) continue;
        sideRoads.forEach(col => {
            if (rnd() < 0.45) trees.push([(col - 1) * T, y * T]);
            if (rnd() < 0.45) trees.push([(col + 2) * T, y * T]);
        });
    }
    for (const wood of woods) {
        for (let y = wood.vy; y < wood.vy + wood.h - 1; y += 2)
            for (let x = wood.vx; x < wood.vx + PLOT_W - 1; x += 2) {
                if (rnd() < 0.72) trees.push([(x + rnd()) * T, (y + rnd()) * T]);
            }
    }
    if (ISLAND) {
        const { vx, vy, w, h } = ISLAND;
        for (const [x, y] of [
            [vx + 2, vy + h - 4],
            [vx + w - 4, vy + h - 4],
            [vx + w - 4, vy + 2],
        ])
            trees.push([x * T, y * T]);
    }
    trees.sort((a, b) => a[1] - b[1]).forEach(([x, y]) => D.tree(c, x, y, TREES[season]));

    roads.forEach(row =>
        sideRoads.forEach(col =>
            [
                [col - 1, row - 1],
                [col + 2, row - 1],
                [col - 1, row + 2],
                [col + 2, row + 2],
            ].forEach(([x, y]) => {
                const px = x * T,
                    py = y * T;
                R(c, px + 7, py + 4, 2, 11, '#3b3b46');
                R(c, px + 5, py + 1, 6, 4, '#2f2f38');
                R(c, px + 6, py + 2, 4, 2, '#f6d27a');
                lanterns.push([px + 6, py + 2, 4, 2]);
            }),
        ),
    );
    return { canvas, lanterns, stars };
}
