// Sugar Town: the same village drawn in sweets. Frosting for grass, biscuit in the villages, liquorice paths,
// a square of chocolate, fields of gumdrops in the pens and a river of lemonade. Issues are gingerbread houses with
// icing on the edges and a roof of candy in their type's colour. It follows the seasons: pastel blossom in spring,
// caramel in autumn and powdered sugar for snow in winter. Every function here stands in for the one of the same
// name in sprites.ts and draws in the same box, so layout, clicks and behaviour stay the same.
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

const ICING = '#fffaf4';
const SUGAR = '#f4f6fa';
const GINGER = '#c07838';
const GINGER_L = '#d8945a';
const GINGER_D = '#8a5226';
const CHOC = '#5a3420';
const CHOC_L = '#7a4a2e';
const CHOC_D = '#3e2214';
const LIQUORICE = '#2a1e24';
const LIT = '#ffe6a0';
const SPRINKLES = ['#ff6a9a', '#ffd040', '#6ad0f0', '#8ae07a', '#c08af0', '#ffffff'];
/** The colour of each type: the candy on a house's roof. */
const TYPE_CANDY: Record<IssueType, string> = { story: '#f0607a', bug: '#9a6ad0', spike: '#40b898' };
const TYPE_CANDY_D: Record<IssueType, string> = { story: '#c03a58', bug: '#7048a8', spike: '#2a8a70' };
const TYPE_CANDY_L: Record<IssueType, string> = { story: '#ff9ab0', bug: '#c09af0', spike: '#7ae0c0' };

/** The frosting on the meadows, per season: pink in spring, mint in summer, caramel in autumn, powdered sugar in winter. */
const FROSTING: Record<Season, [string, string, string]> = {
    spring: ['#f8c8d8', '#f0b0c8', '#fde0ea'],
    summer: ['#a8e8c8', '#8ad8b0', '#c8f4dc'],
    autumn: ['#e8b070', '#d89a58', '#f4c890'],
    winter: ['#eef2f8', '#dfe6f0', '#ffffff'],
};

const pick = <T>(list: readonly T[], r: number): T => list[Math.floor(r * list.length) % list.length]!;

// ---------- ground ----------

/**
 * One tile of the town, 16 by 16: frosting with sprinkles on the meadows, biscuit with crumbs in the villages,
 * liquorice for the paths, squares of chocolate on the square, rows of gumdrops in the pens, lemonade with
 * bubbles in the river and a wafer quay along it. Powdered sugar dusts it all in winter.
 */
export function candyTile(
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
    const dust = (n: number): void => {
        if (!winter) return;
        for (let k = 0; k < n; k++) R(c, px + rnd() * 15, py + rnd() * 15, 1, 1, 'rgba(255,255,255,.75)');
    };
    if (t === 'p' || t === 'k') {
        // A path of liquorice: dark bands with ridges, a shine along them, edged in a lace of red liquorice.
        R(c, px, py, T, T, '#5a3a48');
        const along = same(1, 0) || same(-1, 0);
        for (let k = 1; k < T; k += 3) R(c, along ? px + k : px, along ? py : py + k, along ? 0.75 : T, along ? T : 0.75, '#6a4858');
        R(c, along ? px : px + 4, along ? py + 4 : py, along ? T : 1, along ? 1 : T, 'rgba(255,255,255,.12)');
        const lace = (x: number, y: number, w: number, h: number): void => {
            R(c, x, y, w, h, '#d0303a');
            R(c, x, y, w > h ? w : 0.5, w > h ? 0.5 : h, '#f06a6a');
        };
        if (!same(0, -1)) lace(px, py, T, 1.5);
        if (!same(0, 1)) lace(px, py + T - 1.5, T, 1.5);
        if (!same(-1, 0)) lace(px, py, 1.5, T);
        if (!same(1, 0)) lace(px + T - 1.5, py, 1.5, T);
        dust(3);
        return;
    }
    if (t === 'w') {
        // Lemonade: pale yellow, bubbles rising, a slice of lemon floating now and then. Ice floes in winter.
        R(c, px, py, T, T, winter ? '#f4ecb8' : '#f8e070');
        R(c, px, py, T, 4, winter ? '#f8f2cc' : '#fae88a');
        for (let k = 0; k < 4; k++) {
            const bx = px + rnd() * 14,
                by = py + rnd() * 14;
            R(c, bx, by, 1.5, 1.5, 'rgba(255,255,255,.7)');
            R(c, bx + 0.25, by + 0.25, 0.5, 0.5, '#ffffff');
        }
        if (rnd() < 0.08) {
            const lx = px + 3 + rnd() * 6,
                ly = py + 3 + rnd() * 6;
            R(c, lx, ly, 6, 6, '#f8d030');
            R(c, lx + 1, ly - 0.5, 4, 7, '#f8d030');
            R(c, lx + 1, ly + 1, 4, 4, '#fff4a0');
            R(c, lx + 2.75, ly + 1, 0.5, 4, '#f8d030');
            R(c, lx + 1, ly + 2.75, 4, 0.5, '#f8d030');
        }
        if (winter && rnd() < 0.3) R(c, px + rnd() * 8, py + rnd() * 10, 6 + rnd() * 3, 3, 'rgba(255,255,255,.8)');
        return;
    }
    if (t === 's') {
        // The square: a bar of chocolate, one block per tile, a bevel lit at the top left.
        R(c, px, py, T, T, CHOC_D);
        R(c, px + 1, py + 1, T - 2, T - 2, CHOC);
        R(c, px + 1, py + 1, T - 2, 1, CHOC_L);
        R(c, px + 1, py + 1, 1, T - 2, CHOC_L);
        R(c, px + 3, py + 3, T - 6, T - 6, '#64402a');
        if (winter) {
            R(c, px + 2, py + 2, 5, 2, 'rgba(255,255,255,.8)');
            R(c, px + 9, py + 10, 4, 2, 'rgba(255,255,255,.7)');
        }
        return;
    }
    if (t === 'd') {
        // The quay: a wafer, its grid pressed in, cream between the layers at the water's edge.
        R(c, px, py, T, T, '#e8c080');
        for (let k = 0; k < T; k += 4) {
            R(c, px + k, py, 0.75, T, '#c89a58');
            R(c, px, py + k, T, 0.75, '#c89a58');
        }
        const cream = (x: number, y: number, w: number, h: number): void => R(c, x, y, w, h, ICING);
        if (!same(0, -1)) cream(px, py, T, 1);
        if (!same(0, 1)) cream(px, py + T - 1, T, 1);
        if (!same(-1, 0)) cream(px, py, 1, T);
        if (!same(1, 0)) cream(px + T - 1, py, 1, T);
        dust(3);
        return;
    }
    if (t === 'm' || t === 'i') {
        // A field of gumdrops in rows, on brown sugar; bare with a dusting in winter.
        R(c, px, py, T, T, '#c89060');
        for (let k = 0; k < 6; k++) R(c, px + rnd() * 15, py + rnd() * 15, 1, 0.75, '#b07848');
        if (winter) {
            dust(10);
            return;
        }
        const cols =
            season === 'autumn'
                ? ['#f08a30', '#d0503a', '#f0c040']
                : season === 'spring'
                  ? ['#ffb0d0', '#c0a0ff', '#a0e8d0']
                  : ['#ff5a7a', '#5ac0ff', '#7ad860', '#ffd040'];
        for (let row = 0; row < 3; row++)
            for (let k = 0; k < 3; k++) {
                const gx = px + 1.5 + k * 5 + (row % 2) * 2,
                    gy = py + 2 + row * 5;
                const col = pick(cols, rnd());
                R(c, gx, gy + 1, 3, 2, col);
                R(c, gx + 0.5, gy, 2, 1, col);
                R(c, gx + 0.75, gy + 0.25, 0.75, 0.75, 'rgba(255,255,255,.6)');
            }
        return;
    }
    if (t === 'v') {
        // Biscuit inside the villages: golden, docked with little holes, a crumb here and there.
        R(c, px, py, T, T, winter ? '#ecdcc4' : '#e8c48a');
        for (let k = 0; k < 4; k++)
            R(c, px + 2 + (k % 2) * 8 + rnd(), py + 3 + Math.floor(k / 2) * 8 + rnd(), 1, 1, winter ? '#d4c0a4' : '#c89a5a');
        for (let k = 0; k < 3; k++) R(c, px + rnd() * 15, py + rnd() * 15, 1, 0.75, '#d4a86a');
        dust(6);
        return;
    }
    // The meadows: frosting in the season's colour with sprinkles on it.
    const [base, dark, light] = FROSTING[season];
    R(c, px, py, T, T, base);
    for (let k = 0; k < 4; k++) R(c, px + rnd() * 14, py + rnd() * 14, 2.5, 1, rnd() < 0.5 ? dark : light);
    const n = winter ? 2 : 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) {
        const sx = px + rnd() * 15,
            sy = py + rnd() * 15;
        const col = pick(SPRINKLES, rnd());
        if (rnd() < 0.5) R(c, sx, sy, 1.5, 0.5, col);
        else R(c, sx, sy, 0.5, 1.5, col);
    }
}

/** Where the village has hedges: a low wall of wafers with frosting piped along the top, sugar on it in winter. */
export function candyWall(c: Ctx, x: number, y: number, w: number, h: number, season: Season): void {
    R(c, x, y + h - 1, w, 1.5, 'rgba(0,0,0,.2)');
    R(c, x, y, w, h, '#e8c080');
    const along = w >= h;
    for (let k = 0; k < (along ? w : h); k += 3) R(c, along ? x + k : x, along ? y : y + k, along ? 0.5 : w, along ? h : 0.5, '#c89a58');
    const top = season === 'winter' ? ICING : (FROSTING[season][0] ?? ICING);
    if (along) {
        R(c, x, y - 1, w, 2, top);
        for (let k = 0; k < w; k += 2) R(c, x + k, y + 1, 1, 0.75, top);
    } else R(c, x + w / 2 - 1, y, 2, h, top);
}

/** A post of the low fences: a candy cane; the rails are red liquorice. */
export function candyPost(c: Ctx, px: number, py: number): void {
    R(c, px, py, 3, 7, ICING);
    for (let k = 0; k < 7; k += 2) R(c, px, py + k, 3, 1, '#e03040');
    R(c, px + 2, py, 1, 7, 'rgba(0,0,0,.12)');
    R(c, px + 1, py - 1, 3, 1.5, '#e03040');
    R(c, px + 3, py - 0.5, 1, 2, ICING);
    if (currentSeason() === 'winter') R(c, px, py - 1.5, 3, 1, SUGAR);
}

/** Marshmallows stacked where the farm has hay bales, one tile. */
export function candyBale(c: Ctx, px: number, py: number): void {
    R(c, px + 1, py + 13, 14, 2, 'rgba(0,0,0,.18)');
    for (const [dx, dy, col] of [
        [1, 8, '#fff4f8'],
        [8, 8, '#ffd0e0'],
        [4.5, 3, '#fff4f8'],
    ] as const) {
        R(c, px + dx, py + dy, 7, 6, col);
        R(c, px + dx, py + dy, 7, 1, '#ffffff');
        R(c, px + dx + 6, py + dy, 1, 6, 'rgba(0,0,0,.08)');
    }
}

/** A trough of milk chocolate where the shelter has its trough, 26 wide. */
export function candyTrough(c: Ctx, x: number, y: number): void {
    R(c, x, y + 13, 26, 2, 'rgba(0,0,0,.2)');
    R(c, x + 1, y + 5, 24, 9, GINGER_D);
    R(c, x + 1, y + 5, 24, 1, GINGER_L);
    R(c, x + 2, y + 6, 22, 3, '#8a5434');
    R(c, x + 2, y + 6, 22, 0.75, '#a86a44');
    for (let k = 4; k < 22; k += 6) R(c, x + 2 + k, y + 9, 1.5, 1.5, '#8a5434');
}

/** A bench of wafer on chocolate legs on the square, 28 wide. */
export function candyBench(c: Ctx, bx: number, by: number): void {
    R(c, bx, by + 7, 28, 2, 'rgba(0,0,0,.2)');
    R(c, bx, by, 28, 3, '#e8c080');
    for (let k = 0; k < 28; k += 3) R(c, bx + k, by, 0.5, 3, '#c89a58');
    R(c, bx, by - 0.5, 28, 0.75, ICING);
    R(c, bx + 2, by + 3, 2, 4, CHOC);
    R(c, bx + 24, by + 3, 2, 4, CHOC);
    R(c, bx, by - 5, 28, 2, '#e8c080');
    R(c, bx, by - 5, 28, 0.5, ICING);
}

/** A cupcake on a corner of the square, a cherry on top. 12 wide. */
export function candyTub(c: Ctx, fx: number, fy: number): void {
    R(c, fx + 2, fy + 7, 8, 5, '#f0a0c0');
    for (let k = 0; k < 8; k += 2) R(c, fx + 2 + k, fy + 7, 0.75, 5, '#d07898');
    R(c, fx + 1, fy + 4, 10, 3.5, ICING);
    R(c, fx + 2.5, fy + 2, 7, 2.5, ICING);
    R(c, fx + 4, fy + 0.5, 4, 2, ICING);
    for (let k = 0; k < 4; k++) R(c, fx + 2.5 + k * 2, fy + 3 + (k % 2) * 2, 1, 0.5, SPRINKLES[k] ?? '#ff6a9a');
    R(c, fx + 5, fy - 1.5, 2.5, 2.5, '#d8202a');
    R(c, fx + 5.5, fy - 1, 0.75, 0.75, '#ff8a8a');
    R(c, fx + 6.5, fy - 3, 0.5, 1.5, '#5a8a3a');
}

/** Your private village up on a cake: a layer of sponge and cream, icing dripping over the edge, chocolate steps. */
export function candyTerrace(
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
    R(c, x0, edge, x1 - x0, foot - edge, '#f0d090');
    const mid = edge + (foot - edge) / 2;
    R(c, x0, mid - 1, x1 - x0, 2.5, '#ff9ab8');
    R(c, x0, mid + 1.5, x1 - x0, 0.75, '#e8b870');
    const icing = season === 'winter' ? SUGAR : ICING;
    R(c, x0, edge - 1, x1 - x0, 2.5, icing);
    for (let x = x0 + 2; x < x1; x += 5) R(c, x, edge + 1, 2, 1.5 + ((x * 7) % 3), icing);
    for (let x = x0 + 4; x < x1; x += 9) R(c, x, edge - 1.5, 1.5, 0.5, SPRINKLES[Math.floor(x / 9) % SPRINKLES.length] ?? '#ff6a9a');
    R(c, x0, foot, x1 - x0, 2.5, 'rgba(0,0,0,.18)');
    R(c, sx - 3, edge - 4, sw + 6, foot - edge + 6, CHOC_D);
    for (let y = edge - 4; y < foot + 2; y += 3) {
        R(c, sx, y, sw, 3, CHOC);
        R(c, sx, y, sw, 0.75, CHOC_L);
    }
    void top;
}

// ---------- in place of trees ----------

/** A dusting of powdered sugar on top of something in winter. */
function sugarCap(c: Ctx, x: number, y: number, w: number): void {
    if (currentSeason() !== 'winter') return;
    R(c, x, y, w, 1.5, SUGAR);
    R(c, x + 1, y - 0.5, w - 2, 0.5, '#ffffff');
}

/**
 * Where the woods are: lollipop trees, trees of candy floss, big candy canes, gumdrop bushes and toffee apple
 * trees. The candy floss is pink in spring, the gumdrops turn caramel in autumn. 16 by 16.
 */
export function tree(c: Ctx, x: number, y: number, _look?: TreeLook): void {
    const season = currentSeason();
    const kind = Math.abs(Math.floor(x * 7 + y * 13)) % 5;
    R(c, x + 3, y + 14, 11, 2, 'rgba(0,0,0,.18)');
    if (kind === 0) {
        // A lollipop: a swirl on a white stick.
        R(c, x + 7.25, y + 8, 1.5, 7, ICING);
        const cols = season === 'autumn' ? ['#f08a30', '#ffd8a0'] : season === 'spring' ? ['#ff9ac0', '#ffffff'] : ['#e8304a', '#ffffff'];
        R(c, x + 3, y + 1, 10, 8, cols[0]!);
        R(c, x + 4, y, 8, 10, cols[0]!);
        R(c, x + 5, y + 2, 6, 1, cols[1]!);
        R(c, x + 10, y + 3, 1, 4, cols[1]!);
        R(c, x + 5, y + 7, 6, 1, cols[1]!);
        R(c, x + 5, y + 4, 1, 3, cols[1]!);
        R(c, x + 7, y + 4, 2, 2, cols[1]!);
        R(c, x + 4.5, y + 1, 2, 1, 'rgba(255,255,255,.7)');
        sugarCap(c, x + 4, y - 0.5, 8);
        return;
    }
    if (kind === 1) {
        // A tree of candy floss on a stick of rock.
        R(c, x + 7, y + 9, 2, 6, '#f8d8e0');
        R(c, x + 7, y + 10, 2, 1, '#e06a8a');
        R(c, x + 7, y + 13, 2, 1, '#e06a8a');
        const [floss, deep] =
            season === 'summer'
                ? ['#9ad8ff', '#6ab8f0']
                : season === 'autumn'
                  ? ['#ffc890', '#f0a060']
                  : season === 'winter'
                    ? ['#f4f0ff', '#dcd4f0']
                    : ['#ffb0d0', '#f088b0'];
        R(c, x + 2, y + 3, 12, 7, deep);
        R(c, x + 3, y + 1, 10, 10, deep);
        R(c, x + 3, y + 2, 10, 6, floss);
        R(c, x + 5, y + 1, 6, 8, floss);
        R(c, x + 5, y + 2, 3, 2, '#ffffff');
        return;
    }
    if (kind === 2) {
        // A big candy cane, its hook to the right.
        for (let k = 0; k < 13; k++) R(c, x + 6, y + 2 + k, 3, 1, k % 3 === 0 ? '#e03040' : ICING);
        R(c, x + 6, y, 6, 3, ICING);
        R(c, x + 7, y, 1.5, 3, '#e03040');
        R(c, x + 10, y + 1, 2, 4, ICING);
        R(c, x + 10, y + 2.5, 2, 1, '#e03040');
        R(c, x + 8.5, y + 2, 0.5, 13, 'rgba(0,0,0,.1)');
        sugarCap(c, x + 6, y - 1, 6);
        return;
    }
    if (kind === 3) {
        // A bush of gumdrops, sugared all over.
        const cols =
            season === 'autumn'
                ? ['#f08a30', '#d0503a', '#f0c040']
                : season === 'spring'
                  ? ['#ffb0d0', '#c0a0ff', '#a0e8d0']
                  : ['#ff5a7a', '#5ac0ff', '#7ad860', '#ffd040'];
        for (const [dx, dy, i] of [
            [2, 8, 0],
            [8, 8, 1],
            [5, 3, 2],
            [10, 3, 3],
        ] as const) {
            const col = cols[i % cols.length]!;
            R(c, x + dx, y + dy + 1, 5, 5, col);
            R(c, x + dx + 1, y + dy, 3, 1, col);
            R(c, x + dx + 1, y + dy + 1, 1, 1, 'rgba(255,255,255,.7)');
            R(c, x + dx + 3, y + dy + 3, 0.5, 0.5, 'rgba(255,255,255,.6)');
        }
        sugarCap(c, x + 5, y + 2.5, 9);
        return;
    }
    // A toffee apple tree: a trunk of chocolate, a round crown with shiny red apples on sticks.
    R(c, x + 7, y + 9, 2, 6, CHOC);
    R(c, x + 7, y + 9, 0.5, 6, CHOC_L);
    const leaf = season === 'autumn' ? ['#e0903a', '#c8702a'] : season === 'winter' ? ['#e8eef4', '#d0d8e4'] : ['#7ad070', '#5ab058'];
    R(c, x + 2, y + 2, 12, 8, leaf[1]!);
    R(c, x + 3, y + 1, 10, 9, leaf[0]!);
    for (const [ax, ay] of [
        [4, 4],
        [9, 3],
        [7, 7],
    ] as const) {
        R(c, x + ax, y + ay, 2.5, 2.5, '#c81e2a');
        R(c, x + ax + 0.5, y + ay + 0.5, 0.75, 0.75, '#ff8a8a');
        R(c, x + ax + 1, y + ay - 1, 0.5, 1, '#e8c890');
    }
}

// ---------- the gingerbread houses ----------

/** A window of a gingerbread house, framed in icing, lit at night. */
function window(c: Ctx, x: number, y: number, L: Lights): void {
    R(c, x - 0.75, y - 0.75, 5.5, 5.5, ICING);
    R(c, x, y, 4, 4, LIT);
    R(c, x + 1.75, y, 0.5, 4, ICING);
    R(c, x, y + 1.75, 4, 0.5, ICING);
    if (L) L.push([x, y, 4, 4]);
}

/** A roof of candy in the type's colour: rows of round sweets, icing dripping from the eaves, sugar on top in winter. */
function roof(c: Ctx, x: number, y: number, w: number, h: number, type: IssueType): void {
    const col = TYPE_CANDY[type],
        dark = TYPE_CANDY_D[type],
        light = TYPE_CANDY_L[type];
    for (let row = 0; row < h; row++) {
        const inset = ((h - row) / h) * (w / 2 - 3);
        const rw = w - inset * 2;
        R(c, x + inset, y + row, rw, 1, row % 3 === 2 ? dark : col);
        if (row % 3 === 0) for (let k = inset + 1 + (row % 2) * 2; k < w - inset - 1; k += 4) R(c, x + k, y + row, 1.5, 1, light);
    }
    R(c, x - 1, y + h, w + 2, 2, ICING);
    for (let k = 0; k < w + 2; k += 3) R(c, x - 1 + k, y + h + 2, 1.5, 1 + (k % 2), ICING);
    if (currentSeason() === 'winter') {
        R(c, x + w / 2 - 6, y - 0.5, 12, 2, SUGAR);
        R(c, x + w / 2 - 9, y + 1.5, 18, 1, SUGAR);
    }
}

/** The plot of an issue not started yet: a square marked out in sprinkles and a lollipop in the type's colour. */
function plot(c: Ctx, x: number, y: number, type: IssueType): void {
    for (let k = 0; k < 28; k += 2.5) {
        R(c, x + 10 + k, y + 30, 1.5, 0.75, SPRINKLES[Math.floor(k) % SPRINKLES.length] ?? '#ff6a9a');
        R(c, x + 10 + k, y + 44, 1.5, 0.75, SPRINKLES[Math.floor(k + 2) % SPRINKLES.length] ?? '#ff6a9a');
    }
    for (let k = 0; k < 14; k += 2.5) {
        R(c, x + 10, y + 30 + k, 0.75, 1.5, SPRINKLES[Math.floor(k + 1) % SPRINKLES.length] ?? '#ff6a9a');
        R(c, x + 37, y + 30 + k, 0.75, 1.5, SPRINKLES[Math.floor(k + 3) % SPRINKLES.length] ?? '#ff6a9a');
    }
    R(c, x + 23.25, y + 26, 1.5, 12, ICING);
    R(c, x + 20, y + 19, 8, 8, TYPE_CANDY[type]);
    R(c, x + 21, y + 18, 6, 10, TYPE_CANDY[type]);
    R(c, x + 22, y + 20, 4, 1, '#ffffff');
    R(c, x + 25, y + 21, 1, 3, '#ffffff');
    R(c, x + 22, y + 24, 4, 1, '#ffffff');
    R(c, x + 22, y + 19, 1.5, 1, 'rgba(255,255,255,.7)');
}

/** A house being built: walls of gingerbread half up, a piping bag over them squeezing icing along a seam. */
function building(c: Ctx, x: number, y: number, type: IssueType, t: number): void {
    R(c, x + 8, y + 44, 32, 2, 'rgba(0,0,0,.18)');
    R(c, x + 10, y + 30, 28, 15, GINGER);
    R(c, x + 10, y + 30, 28, 1, GINGER_L);
    R(c, x + 34, y + 30, 4, 15, GINGER_D);
    R(c, x + 10, y + 29, 28, 1.5, ICING);
    // A side wall standing up, leaning on a prop of rock.
    R(c, x + 12, y + 14, 3, 16, GINGER);
    R(c, x + 12, y + 14, 1, 16, GINGER_L);
    R(c, x + 15, y + 16, 9, 1, '#f8d8e0');
    R(c, x + 23, y + 16, 1, 14, '#f8d8e0');
    // The roof's sweets in a pile, waiting.
    for (let k = 0; k < 4; k++)
        R(c, x + 28 + (k % 2) * 3, y + 25 - Math.floor(k / 2) * 2.5, 2.5, 2.5, k % 2 ? TYPE_CANDY_L[type] : TYPE_CANDY[type]);
    // The piping bag, moving along the top of the wall.
    const bx = x + 16 + (Math.sin(t * 1.2) + 1) * 8;
    R(c, bx, y + 18, 5, 4, '#f4f0ff');
    R(c, bx + 1, y + 22, 3, 2, '#f4f0ff');
    R(c, bx + 2, y + 24, 1, 2, '#c8c0d8');
    R(c, bx + 1, y + 17, 3, 1, TYPE_CANDY[type]);
    R(c, bx + 2.25, y + 26, 0.5, 3, ICING);
}

/** A finished house: walls of gingerbread with icing on every edge, lit windows, a door of chocolate, a candy roof. */
function house(c: Ctx, x: number, y: number, type: IssueType, L: Lights): void {
    R(c, x + 6, y + 45, 38, 3, 'rgba(0,0,0,.18)');
    R(c, x + 9, y + 24, 30, 22, GINGER);
    R(c, x + 9, y + 24, 1, 22, GINGER_L);
    R(c, x + 34, y + 24, 5, 22, GINGER_D);
    for (let k = 0; k < 5; k++) R(c, x + 12 + k * 6, y + 44, 3, 1, ICING);
    window(c, x + 13, y + 29, L);
    window(c, x + 31, y + 29, L);
    // The door of chocolate, arched, with a gumdrop for a knob.
    R(c, x + 20, y + 33, 8, 13, CHOC);
    R(c, x + 21, y + 32, 6, 1, CHOC);
    R(c, x + 20, y + 33, 8, 0.75, CHOC_L);
    R(c, x + 23.75, y + 33, 0.5, 13, CHOC_D);
    R(c, x + 19, y + 31, 10, 1, ICING);
    R(c, x + 19, y + 31, 1, 15, ICING);
    R(c, x + 28, y + 31, 1, 15, ICING);
    R(c, x + 25.5, y + 39, 1.5, 1.5, '#7ad860');
    // A sweet on each corner of the walls.
    for (const cx of [8, 38]) {
        R(c, x + cx, y + 24, 2, 22, ICING);
        for (let k = 0; k < 22; k += 4) R(c, x + cx, y + 25 + k, 2, 1.5, SPRINKLES[(k / 4 + cx) % SPRINKLES.length] ?? '#ff6a9a');
    }
    roof(c, x + 4, y + 8, 40, 14, type);
    // A chimney of rock with a puff.
    R(c, x + 31, y + 6, 4, 7, '#f8d8e0');
    R(c, x + 31, y + 8, 4, 1, '#e06a8a');
    R(c, x + 31, y + 11, 4, 1, '#e06a8a');
    R(c, x + 30.5, y + 5, 5, 1.5, ICING);
}

/** A spike: a candy floss stall, a drum where a cloud of floss turns while it is being tried out. */
function flossStall(c: Ctx, x: number, y: number, stage: Stage, t: number): void {
    R(c, x + 10, y + 45, 28, 3, 'rgba(0,0,0,.18)');
    const col = TYPE_CANDY.spike;
    R(c, x + 13, y + 32, 22, 13, ICING);
    for (let k = 0; k < 22; k += 4) R(c, x + 13 + k, y + 32, 2, 13, col);
    R(c, x + 13, y + 32, 22, 1, '#ffffff');
    R(c, x + 12, y + 30, 24, 2.5, TYPE_CANDY_D.spike);
    R(c, x + 17, y + 25, 14, 5, '#d8dce8');
    R(c, x + 17, y + 25, 14, 1, '#ffffff');
    if (stage === 'progress') return;
    // The floss, rising out of the drum and turning.
    const s = Math.sin(t * 2);
    R(c, x + 18 + s, y + 16, 12, 9, '#ffb0d0');
    R(c, x + 20 + s, y + 14, 8, 12, '#ffb0d0');
    R(c, x + 20 + s * 1.5, y + 17, 4, 3, '#ffd8e8');
    R(c, x + 23.5, y + 25, 1, 4, ICING);
}

/** At a bug: an ant marching along the front with a crumb bigger than itself. */
function ant(c: Ctx, x: number, y: number, t: number): void {
    const ax = x + 8 + ((t * 6) % 34);
    R(c, ax, y + 42, 2, 1.5, '#2a1a1a');
    R(c, ax + 2, y + 42.25, 1.5, 1.25, '#2a1a1a');
    R(c, ax + 3.5, y + 41.75, 1.5, 1.5, '#2a1a1a');
    const step = Math.floor(t * 10) % 2 ? 0.5 : 0;
    for (const lx of [0.5, 2, 3.5]) R(c, ax + lx + step, y + 43.5, 0.5, 1, '#2a1a1a');
    R(c, ax + 4.5, y + 41, 0.5, 0.75, '#2a1a1a');
    R(c, ax + 1, y + 38.5, 4, 3, '#e8c48a');
    R(c, ax + 1.5, y + 38.5, 1, 1, '#c89a5a');
}

/** Wrapped for launch: a ribbon round the house in its type's colour, tied in a bow on the roof. */
function ribbon(c: Ctx, x: number, y: number, type: IssueType): void {
    const col = TYPE_CANDY_L[type],
        dark = TYPE_CANDY_D[type];
    R(c, x + 23, y + 10, 2.5, 36, col);
    R(c, x + 8, y + 37, 32, 2.5, col);
    R(c, x + 18, y + 4, 5, 4, col);
    R(c, x + 25.5, y + 4, 5, 4, col);
    R(c, x + 22.5, y + 5, 3.5, 3, dark);
    R(c, x + 20, y + 8, 2, 4, col);
    R(c, x + 26.5, y + 8, 2, 4, col);
}

export function drawBuilding(c: Ctx, x: number, y: number, type: IssueType, stage: Stage, t: number, L: Lights, tester = true): void {
    if (stage === 'todo') {
        plot(c, x, y, type);
        return;
    }
    if (type === 'spike') flossStall(c, x, y, stage, t);
    else if (stage === 'progress') building(c, x, y, type, t);
    else house(c, x, y, type, L);
    if (type === 'bug' && stage !== 'done') ant(c, x, y, t);
    if (stage === 'review') {
        // A sparkle on the roof, as if someone checks the icing.
        const k = (t * 0.8) % 1;
        c.globalAlpha = 1 - k;
        const sx = x + 14 + k * 20,
            sy = y + 10 - Math.sin(k * Math.PI) * 4;
        R(c, sx, sy - 1.5, 0.75, 4, '#ffffff');
        R(c, sx - 1.5, sy, 4, 0.75, '#ffffff');
        c.globalAlpha = 1;
    } else if (stage === 'acc' && tester) {
        person(c, x + 24 + Math.sin(t * 0.8) * 15, y + 36, '#3c5fa8', '#2a3550', { clip: true, step: Math.floor(t * 4) % 2 });
    } else if (stage === 'staging') {
        ribbon(c, x, y, type);
    } else if (stage === 'done') {
        // A border of gumdrops along the front.
        for (let i = 0; i < 6; i++) {
            const gx = x + 4 + i * 7 + (i > 2 ? 2 : 0);
            if (i === 2 || i === 3) continue;
            const col = SPRINKLES[i % 5] ?? '#ff6a9a';
            R(c, gx, y + 44, 3.5, 2, col);
            R(c, gx + 0.5, y + 43.25, 2.5, 1, col);
            R(c, gx + 0.75, y + 43.5, 0.75, 0.5, 'rgba(255,255,255,.7)');
        }
    }
}

// ---------- the town's buildings ----------

/** A wall of gingerbread, w by h, lit at the left, in shade at the right, a line of icing along the foot. */
function ginger(c: Ctx, x: number, y: number, w: number, h: number): void {
    R(c, x, y, w, h, GINGER);
    R(c, x, y, 1, h, GINGER_L);
    R(c, x + w - Math.min(5, w / 5), y, Math.min(5, w / 5), h, GINGER_D);
    for (let k = 1; k < w - 1; k += 3) R(c, x + k, y + h - 1.5, 1.5, 0.75, ICING);
}

/** Icing piped along an edge: a line with drips under it, dusted with sugar in winter. */
function icing(c: Ctx, x: number, y: number, w: number): void {
    R(c, x, y, w, 1.5, ICING);
    for (let k = 0; k < w; k += 3) R(c, x + k, y + 1.5, 1.5, 0.75 + ((k * 7) % 3) * 0.5, ICING);
}

/** A door of chocolate, arched, framed in icing, w wide and h high. */
function door(c: Ctx, x: number, y: number, w: number, h: number): void {
    R(c, x - 1, y - 1, w + 2, h + 1, ICING);
    R(c, x, y, w, h, CHOC);
    R(c, x + 1, y - 1, w - 2, 1, CHOC);
    R(c, x, y, w, 0.75, CHOC_L);
    R(c, x + w / 2 - 0.25, y, 0.5, h, CHOC_D);
    R(c, x + w - 2, y + h / 2, 1, 1, '#7ad860');
}

/** A striped awning of candy, w wide, scalloped at the bottom. */
function awning(c: Ctx, x: number, y: number, w: number, col: string): void {
    for (let k = 0; k < w; k += 4) {
        R(c, x + k, y, 2, 4, col);
        R(c, x + k + 2, y, 2, 4, ICING);
        R(c, x + k + 0.5, y + 4, 3, 1, k % 8 ? ICING : col);
    }
}

/** The library: a hall of gingerbread whose front is a shelf of wafer books, a book of white chocolate on the roof. 48 by 48. */
export function library(c: Ctx, x: number, y: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(0,0,0,.18)');
    ginger(c, x + 3, y + 16, 42, 30);
    R(c, x + 1, y + 13, 46, 4, CHOC);
    R(c, x + 1, y + 13, 46, 1, CHOC_L);
    icing(c, x + 1, y + 16.5, 46);
    for (const sx of [6, 30]) {
        R(c, x + sx, y + 21, 12, 17, CHOC_D);
        for (let row = 0; row < 3; row++)
            for (let k = 0; k < 6; k++) {
                const h = 4 + ((k + row) % 2);
                R(c, x + sx + 0.5 + k * 1.9, y + 22 + row * 5.5 + (5 - h), 1.6, h, SPRINKLES[(k + row * 2) % 5] ?? '#ff6a9a');
            }
    }
    door(c, x + 20, y + 34, 8, 12);
    window(c, x + 22, y + 24, L);
    // The open book on the roof.
    R(c, x + 12, y + 5, 24, 8, '#d8c8b0');
    R(c, x + 13, y + 4, 10.5, 8, '#fff4e4');
    R(c, x + 24.5, y + 4, 10.5, 8, '#fff4e4');
    R(c, x + 23.5, y + 4, 1, 9, CHOC);
    for (const ly of [6, 8, 10]) {
        R(c, x + 15, y + ly, 7, 0.5, CHOC_L);
        R(c, x + 26, y + ly, 7, 0.5, CHOC_L);
    }
    R(c, x + 30, y + 2, 2, 3, '#e03040');
    sugar(c, x + 13, y + 3.5, 22);
}

/** Powdered sugar along a top edge in winter. */
function sugar(c: Ctx, x: number, y: number, w: number): void {
    if (currentSeason() !== 'winter') return;
    R(c, x, y, w, 1.5, SUGAR);
}

/** The generator as a mixer: a big bowl of batter with a whisk that turns while docker runs, a gumball per environment. 40 by 34. */
export function generator(c: Ctx, x: number, y: number, look: GeneratorLook, t: number, L: Lights): void {
    R(c, x + 1, y + 32, 38, 2, 'rgba(0,0,0,.18)');
    // The stand with its lamps.
    R(c, x + 22, y + 8, 16, 25, '#f0a0c0');
    R(c, x + 22, y + 8, 16, 1, '#ffc8dc');
    R(c, x + 35, y + 8, 3, 25, '#d07898');
    R(c, x + 6, y + 2, 32, 7, '#f0a0c0');
    R(c, x + 6, y + 2, 32, 1, '#ffc8dc');
    look.lamps.slice(0, 8).forEach((col, i) => {
        const off = look.busy && Math.floor(t * 4 + i) % 2 === 0;
        const lx = x + 24 + (i % 3) * 4,
            ly = y + 13 + Math.floor(i / 3) * 5;
        R(c, lx, ly, 3, 3, off ? '#c890a8' : col);
        R(c, lx + 0.5, ly + 0.5, 1, 1, 'rgba(255,255,255,.6)');
    });
    // The whisk, turning.
    R(c, x + 13, y + 9, 1.5, 8, '#c8ccd8');
    const w = look.running ? Math.sin(t * 12) * 3 : 0;
    for (let k = 0; k < 3; k++) R(c, x + 11 + w * (k - 1) * 0.5 + k * 1.5, y + 16, 0.75, 6, '#e8ecf4');
    // The bowl of batter.
    R(c, x + 2, y + 20, 22, 10, '#d8dce8');
    R(c, x + 4, y + 30, 18, 2, '#b8bcc8');
    R(c, x + 2, y + 20, 22, 1, '#ffffff');
    R(c, x + 3, y + 19, 20, 2, look.running ? '#fff0c0' : '#f0e0b0');
    if (look.running) {
        R(c, x + 6 + Math.sin(t * 6) * 3, y + 19, 4, 1, '#ffe090');
        if (L) L.push([x + 3, y + 19, 20, 2, LIT]);
    }
}

/** The clock tower: a tower of rock in stripes, a cookie for a face with the real time, a chocolate bell that swings when it rings. 32 by 66. */
export function clockTower(c: Ctx, x: number, y: number, now: Date, ringing: boolean, t: number, L: Lights): void {
    R(c, x + 2, y + 63, 30, 3, 'rgba(0,0,0,.18)');
    R(c, x + 8, y + 18, 16, 46, '#f8e8ee');
    for (let k = 0; k < 46; k += 6) R(c, x + 8, y + 18 + k, 16, 2.5, '#e8506a');
    R(c, x + 21, y + 18, 3, 46, 'rgba(0,0,0,.1)');
    door(c, x + 13, y + 53, 6, 11);
    // The face: a round biscuit with icing marks and hands of liquorice.
    const cx = x + 16,
        cy = y + 30;
    for (let dy = -7; dy <= 7; dy++) {
        const half = Math.round(Math.sqrt(49 - dy * dy));
        R(c, cx - half, cy + dy, half * 2, 1, '#e8c48a');
    }
    for (let dy = -6; dy <= 6; dy++) {
        const half = Math.round(Math.sqrt(36 - dy * dy));
        R(c, cx - half, cy + dy, half * 2, 1, '#f4dcb0');
    }
    for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2;
        R(c, cx + Math.sin(a) * 5 - 0.5, cy - Math.cos(a) * 5 - 0.5, 1, 1, h % 3 ? '#c89a5a' : '#e8506a');
    }
    const hand = (a: number, len: number): void => {
        for (let r = 0; r < len; r += 0.5) R(c, cx + Math.sin(a) * r - 0.5, cy - Math.cos(a) * r - 0.5, 1, 1, LIQUORICE);
    };
    hand(((now.getHours() % 12) / 12 + now.getMinutes() / 720) * Math.PI * 2, 3);
    hand((now.getMinutes() / 60) * Math.PI * 2, 4.5);
    if (L) L.push([cx - 6, cy - 6, 12, 12, LIT]);
    // The top: a cone of icing and the bell.
    R(c, x + 6, y + 16, 20, 3, ICING);
    for (let row = 0; row < 8; row++) {
        const half = 1 + row * 1.1;
        R(c, x + 16 - half, y + 3 + row, half * 2, 1, '#ff9ab8');
    }
    R(c, x + 15, y + 0.5, 2, 2.5, '#d8202a');
    const swing = ringing ? Math.sin(t * 10) * 2 : 0;
    R(c, x + 14 + swing, y + 11, 4, 4, CHOC);
    R(c, x + 13.5 + swing, y + 14, 5, 1, CHOC_D);
    R(c, x + 15.5 + swing * 1.4, y + 15, 1, 1, '#e8c890');
    if (ringing && Math.floor(t * 6) % 2 === 0) {
        R(c, x + 7, y + 11, 3, 0.75, '#ffffff');
        R(c, x + 22, y + 11, 3, 0.75, '#ffffff');
    }
    sugar(c, x + 11, y + 3, 10);
}

/** The mayor's house: a cake of three tiers with a cherry on top, a board of chocolate beside the door with a line per note. 44 by 46. */
export function mayorHouse(c: Ctx, x: number, y: number, notes: number, L: Lights): void {
    R(c, x + 2, y + 43, 42, 3, 'rgba(0,0,0,.18)');
    const tier = (tx: number, ty: number, w: number, h: number, col: string, cream: string): void => {
        R(c, tx, ty, w, h, col);
        R(c, tx, ty + h / 2, w, 1.5, cream);
        R(c, tx + w - 3, ty, 3, h, 'rgba(0,0,0,.08)');
        icing(c, tx - 1, ty - 1, w + 2);
    };
    tier(x + 8, y + 28, 30, 16, '#f8d8e0', '#ff9ab8');
    tier(x + 12, y + 16, 22, 12, '#fff0f4', '#ff9ab8');
    tier(x + 16, y + 8, 14, 8, '#f8d8e0', '#ff9ab8');
    R(c, x + 21.5, y + 3, 3, 3, '#d8202a');
    R(c, x + 22, y + 3.5, 1, 1, '#ff8a8a');
    R(c, x + 23, y + 1, 0.5, 2, '#5a8a3a');
    door(c, x + 19, y + 35, 8, 9);
    window(c, x + 12, y + 31, L);
    window(c, x + 30, y + 31, L);
    window(c, x + 21, y + 19, L);
    sugar(c, x + 16, y + 7, 14);
    // The noticeboard of chocolate.
    R(c, x + 1, y + 26, 0.75, 18, CHOC_D);
    R(c, x + 7.5, y + 26, 0.75, 18, CHOC_D);
    R(c, x, y + 24, 9.5, 10, CHOC);
    R(c, x + 0.75, y + 24.75, 8, 8.5, CHOC_L);
    for (let i = 0; i < Math.min(notes, 6); i++) R(c, x + 1.5, y + 25.5 + i * 1.4, 4 + (i % 3), 0.75, ICING);
}

/** The crystal museum: a sweet shop with three big jars on the shelf, the newest crystals inside like rock candy. 48 by 48. */
export function museum(c: Ctx, x: number, y: number, crystals: Crystal[], t: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(0,0,0,.18)');
    ginger(c, x + 3, y + 16, 42, 30);
    awning(c, x + 1, y + 11, 46, '#c08af0');
    R(c, x + 5, y + 38, 38, 3, CHOC);
    R(c, x + 5, y + 38, 38, 0.75, CHOC_L);
    for (let i = 0; i < 3; i++) {
        const bx = x + 7 + i * 12.5;
        R(c, bx - 0.5, y + 20, 9, 18, 'rgba(255,255,255,.45)');
        R(c, bx + 1, y + 18, 6, 2.5, '#e8506a');
        R(c, bx + 1, y + 18, 6, 0.75, '#ff8aa0');
        const gem = crystals[i];
        if (gem) {
            c.save();
            c.beginPath();
            c.rect(bx, y + 21, 8, 16.5);
            c.clip();
            crystal(c, bx + 4, y + 37.5, gem, t);
            c.restore();
            if (L) L.push([bx + 1, y + 23, 6, 14]);
        }
        R(c, bx + 0.5, y + 21, 0.75, 14, 'rgba(255,255,255,.7)');
    }
    R(c, x + 20, y + 3, 8, 8, '#c08af0');
    R(c, x + 21, y + 2, 6, 10, '#c08af0');
    R(c, x + 22, y + 4, 2, 2, '#ffffff');
    R(c, x + 23.25, y + 10, 1.5, 2, ICING);
}

/** The laboratory: a sweet kitchen with a dome of sugar glass, a flask of syrup beside it that bubbles pink while a helper tests. 40 by 36. */
export function laboratory(c: Ctx, x: number, y: number, t: number, L: Lights, busy = false): void {
    R(c, x + 1, y + 34, 38, 2, 'rgba(0,0,0,.18)');
    ginger(c, x + 2, y + 18, 30, 17);
    for (let row = 0; row < 12; row++) {
        const half = Math.round(Math.sqrt(1 - ((11 - row) / 12) ** 2) * 12);
        R(c, x + 17 - half, y + 6 + row, half * 2, 1, row % 4 === 0 ? '#b0e0f0' : '#d0f0f8');
    }
    R(c, x + 11, y + 8, 4, 2, '#ffffff');
    icing(c, x + 4, y + 17.5, 26);
    door(c, x + 13, y + 25, 7, 9);
    window(c, x + 5, y + 23, L);
    window(c, x + 25, y + 23, L);
    sugar(c, x + 10, y + 6, 14);
    // The flask.
    R(c, x + 34, y + 12, 3, 6, '#e8f4fa');
    R(c, x + 32, y + 18, 7, 16, '#e8f4fa');
    R(c, x + 33, y + 23, 5, 10, busy ? '#ff6a9a' : '#d8a0b8');
    R(c, x + 33.5, y + 19, 1, 12, 'rgba(255,255,255,.8)');
    if (busy) {
        for (let k = 0; k < 3; k++) {
            const rise = (t * 6 + k * 4) % 14;
            R(c, x + 35 + Math.sin(t * 2 + k), y + 32 - rise, 1.5, 1.5, 'rgba(255,230,240,.9)');
        }
        if (L) L.push([x + 33, y + 23, 5, 10, '#ff6a9a']);
    }
}

/** The barn: gingerbread walls under a roof striped like a candy cane, a big door of chocolate bars. 52 by 44. */
export function barn(c: Ctx, x: number, y: number): void {
    R(c, x + 1, y + 42, 50, 2, 'rgba(0,0,0,.18)');
    ginger(c, x + 4, y + 18, 44, 25);
    for (let row = 0; row < 14; row++) {
        const inset = 14 - row;
        R(c, x + 2 + inset, y + 4 + row, 48 - inset * 2, 1, Math.floor((row + inset) / 2) % 2 ? '#e03040' : ICING);
    }
    for (let k = 0; k < 48; k += 4) R(c, x + 2 + k, y + 18, 2, 2, k % 8 ? '#e03040' : ICING);
    R(c, x + 16, y + 24, 20, 19, CHOC);
    for (let k = 0; k < 20; k += 5) R(c, x + 16 + k, y + 24, 0.75, 19, CHOC_D);
    R(c, x + 16, y + 33, 20, 0.75, CHOC_D);
    R(c, x + 16, y + 24, 20, 0.75, CHOC_L);
    R(c, x + 15, y + 23, 22, 1, ICING);
    R(c, x + 23, y + 10, 6, 5, CHOC_D);
    R(c, x + 23.5, y + 10.5, 5, 4, LIT);
    if (currentSeason() === 'winter') {
        R(c, x + 16, y + 3.5, 20, 2, SUGAR);
        R(c, x + 10, y + 7, 32, 1, SUGAR);
    }
}

/** The boat: a hull of chocolate with a white rim, a sail of wafer and a pennant like a candy cane. */
export function boat(c: Ctx, x: number, y: number, t: number): void {
    const bob = Math.round(Math.sin(t * 2));
    y += bob;
    R(c, x + 4, y + 13 - bob, 26, 1.5, 'rgba(0,0,0,.15)');
    R(c, x + 2, y + 7, 30, 5, CHOC);
    R(c, x + 4, y + 12, 26, 1, CHOC_D);
    R(c, x + 2, y + 7, 30, 1, ICING);
    for (let k = 4; k < 30; k += 6) R(c, x + k, y + 9, 2, 2, SPRINKLES[k % 5] ?? '#ff6a9a');
    R(c, x + 16, y - 10, 1, 17, '#f8e8ee');
    R(c, x + 17, y - 9, 10, 14, '#e8c080');
    for (let k = 0; k < 14; k += 3) R(c, x + 17, y - 9 + k, 10, 0.5, '#c89a58');
    for (let k = 0; k < 10; k += 3) R(c, x + 17 + k, y - 9, 0.5, 14, '#c89a58');
    R(c, x + 12, y - 11, 4, 2, '#e03040');
    R(c, x + 13, y - 11, 1, 2, ICING);
}

/** The lighthouse: a tall candy cane of a tower, red and white, with a gumdrop lamp whose beam sweeps while the VPN is on. */
export function lighthouse(c: Ctx, x: number, y: number, t: number, L: Lights, lit = true): void {
    R(c, x + 10, y + 42, 28, 4, '#e8c080');
    R(c, x + 10, y + 42, 28, 1, ICING);
    for (let row = 0; row < 36; row++) {
        const half = 6 - row * 0.06;
        R(c, x + 24 - half, y + 6 + row, half * 2, 1, Math.floor((row + 2) / 5) % 2 ? '#e03040' : ICING);
    }
    R(c, x + 27, y + 6, 2, 36, 'rgba(0,0,0,.08)');
    door(c, x + 22, y + 35, 4, 7);
    R(c, x + 16, y + 3, 16, 3, CHOC);
    R(c, x + 16, y + 3, 16, 0.75, CHOC_L);
    R(c, x + 19, y - 3, 10, 6, lit ? '#fff6c0' : '#e8d8c0');
    R(c, x + 19, y - 3, 1, 6, ICING);
    R(c, x + 28, y - 3, 1, 6, ICING);
    for (let row = 0; row < 4; row++) R(c, x + 20 + row, y - 7 + row, 8 - row * 2, 1, '#e03040');
    R(c, x + 23, y - 8, 2, 1.5, '#7ad860');
    sugar(c, x + 20, y - 7.5, 8);
    if (!lit) return;
    if (L) L.push([x + 19, y - 3, 10, 6, '#fff6c0']);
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
            `rgba(255,246,200,${(0.45 * (1 - f)).toFixed(2)})`,
        );
    }
}

/** A market booth on the island: a sweet stall with a striped awning, jars on the counter, a little flag per app. 32 by 30. */
export function booth(c: Ctx, x: number, y: number, pennants: string[], t: number, broken = false, look: BoothLook = 'fruit'): void {
    const accent = SPRINKLES[Math.abs(look.length * 7 + look.charCodeAt(0)) % 5] ?? '#ff6a9a';
    R(c, x + 1, y + 28, 30, 2, 'rgba(0,0,0,.18)');
    R(c, x + 2, y + 6, 1.5, 22, '#f8e8ee');
    R(c, x + 28.5, y + 6, 1.5, 22, '#f8e8ee');
    for (let k = 6; k < 28; k += 4) {
        R(c, x + 2, y + k, 1.5, 1.5, '#e03040');
        R(c, x + 28.5, y + k, 1.5, 1.5, '#e03040');
    }
    R(c, x + 1, y + 18, 30, 10, '#e8c080');
    for (let k = 0; k < 30; k += 3) R(c, x + 1 + k, y + 18, 0.5, 10, '#c89a58');
    R(c, x + 1, y + 18, 30, 1, ICING);
    for (const [bx, i] of [
        [5, 0],
        [13, 1],
        [21, 2],
    ] as const) {
        R(c, x + bx, y + 12, 6, 6, 'rgba(255,255,255,.5)');
        R(c, x + bx + 0.5, y + 14, 5, 4, SPRINKLES[(i + look.length) % 5] ?? '#ff6a9a');
        R(c, x + bx + 1, y + 11, 4, 1.5, '#e8506a');
    }
    awning(c, x, y + 3, 32, accent);
    pennants.forEach((color, i) => {
        const px = x + 4 + i * 8;
        R(c, px, y - 5, 0.75, 8, ICING);
        const wave = Math.sin(t * 3 + i) > 0 ? 0.5 : 0;
        R(c, px + 1, y - 5 + wave, 4, 3, color);
    });
    if (broken) {
        // A broken booth: its awning sags on one side and an ant is at the jars.
        R(c, x + 26, y + 3, 6, 6, 'rgba(0,0,0,.15)');
        ant(c, x - 4, y - 25, t);
    }
}

const LOBBY = 14;
const FLOOR = 9;

/** An epic as a layer cake (ADR 0032): a gingerbread base, a layer of sponge per story with cream in its stage colour, a crane of piping to do. */
export function flat(c: Ctx, x: number, ground: number, floors: FlatFloor[], look: FlatLook, t: number, L: Lights): void {
    const w = FLAT_W;
    R(c, x - 2, ground - 1, w + 4, 3, 'rgba(0,0,0,.18)');
    ginger(c, x, ground - LOBBY, w, LOBBY);
    door(c, x + w / 2 - 4, ground - 11, 8, 11);
    window(c, x + 6, ground - 10, L);
    window(c, x + w - 10, ground - 10, L);
    const spots = look.windows === 3 ? [8, 22, 36] : [11, 33];
    floors.forEach((floor, i) => {
        const y = ground - LOBBY - (i + 1) * FLOOR;
        if (floor.stage === 'todo') {
            for (let k = 0; k < w; k += 4) R(c, x + k, y + FLOOR - 1, 2, 1, SPRINKLES[(k / 4) % 5] ?? '#ff6a9a');
            R(c, x + 3, y, 1, FLOOR, '#f8e8ee');
            R(c, x + w - 4, y, 1, FLOOR, '#f8e8ee');
            return;
        }
        R(c, x + 1, y, w - 2, FLOOR, i % 2 ? '#f4dcb0' : '#f0d0a0');
        R(c, x + w - 5, y, 4, FLOOR, 'rgba(0,0,0,.08)');
        R(c, x + 1, y + FLOOR - 2, w - 2, 2, STAGE_COLOR[floor.stage]);
        R(c, x + 1, y + FLOOR - 2, w - 2, 0.5, 'rgba(255,255,255,.5)');
        for (const sx of spots) {
            R(c, x + sx - 0.5, y + 1, 5, 5, ICING);
            R(c, x + sx, y + 1.5, 4, 4, floor.color ?? LIT);
            if (L) L.push([x + sx, y + 1.5, 4, 4]);
        }
        if (floor.blocked) for (let k = 0; k < 3; k++) ant(c, x - 4 + k * 12, y - 37, t + k);
    });
    const open = floors.some(f => f.stage !== 'done');
    const roofY = ground - LOBBY - floors.length * FLOOR;
    icing(c, x, roofY - 1, w);
    if (open) {
        // A piping bag on a crane of rock, squeezing the next layer.
        R(c, x + 8, roofY - 14, 2, 14, '#f8e8ee');
        R(c, x + 8, roofY - 14, 28, 2, '#f8e8ee');
        for (let k = 0; k < 28; k += 4) R(c, x + 8 + k, roofY - 14, 2, 2, '#e8506a');
        R(c, x + 33, roofY - 12, 0.5, 4, ICING);
        R(c, x + 31, roofY - 8, 5, 4, '#f4f0ff');
        R(c, x + 32.5, roofY - 4, 2, 2, '#c8c0d8');
        R(c, x + 33.25, roofY - 2, 0.5, 1 + Math.abs(Math.sin(t * 3)), ICING);
    } else {
        // Done: candles and a cherry on top.
        for (const cx of [10, 18, 30, 38]) {
            R(c, x + cx, roofY - 6, 1.5, 5, cx % 4 ? '#6ad0f0' : '#ff9ab8');
            R(c, x + cx, roofY - 8 + (Math.sin(t * 8 + cx) > 0 ? 0.5 : 0), 1.5, 2, '#ffb040');
            if (L) L.push([x + cx, roofY - 8, 1.5, 2, '#ffb040']);
        }
        R(c, x + w / 2 - 2, roofY - 6, 4, 4, '#d8202a');
        R(c, x + w / 2 - 1.5, roofY - 5.5, 1, 1, '#ff8a8a');
        R(c, x + w / 2, roofY - 8, 0.5, 2, '#5a8a3a');
    }
}

// ---------- your private projects ----------

/** A windmill of gingerbread with sails of wafer that turn. */
function windmill(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 8, y + 45, 34, 3, 'rgba(0,0,0,.18)');
    for (let row = 0; row < 26; row++) {
        const half = 7 + row * 0.25;
        R(c, x + 25 - half, y + 20 + row, half * 2, 1, row % 6 === 0 ? GINGER_D : GINGER);
    }
    for (let row = 0; row < 7; row++) R(c, x + 25 - row * 1.2 - 1, y + 13 + row, row * 2.4 + 2, 1, '#e03040');
    door(c, x + 22, y + 37, 6, 9);
    window(c, x + 23, y + 26, L);
    const cx = x + 25,
        cy = y + 18;
    for (let k = 0; k < 4; k++) {
        const ang = t * 0.8 + (k * Math.PI) / 2;
        for (let r = 2; r < 16; r++) {
            R(c, cx + Math.cos(ang) * r - 1, cy + Math.sin(ang) * r - 1, 2.5, 2.5, r % 3 ? '#f8e8ee' : '#e8506a');
        }
    }
    R(c, cx - 1.5, cy - 1.5, 3, 3, '#d8202a');
}

/** A chocolate factory: a long hall, a tall chimney puffing pink smoke, a river of chocolate pouring out. */
function chocolateFactory(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.18)');
    R(c, x + 4, y + 22, 40, 24, CHOC);
    R(c, x + 4, y + 22, 40, 1, CHOC_L);
    for (let k = 0; k < 40; k += 8) {
        for (let row = 0; row < 5; row++) R(c, x + 4 + k + row, y + 17 + row, 8 - row * 2 + row, 1, '#8a5434');
    }
    icing(c, x + 4, y + 21.5, 40);
    window(c, x + 9, y + 27, L);
    window(c, x + 17, y + 27, L);
    window(c, x + 33, y + 27, L);
    door(c, x + 24, y + 36, 7, 10);
    R(c, x + 36, y + 4, 6, 18, '#f8e8ee');
    for (let k = 0; k < 18; k += 4) R(c, x + 36, y + 4 + k, 6, 2, '#e8506a');
    for (let k = 0; k < 3; k++) {
        const rise = (t * 5 + k * 5) % 15;
        R(c, x + 37 + Math.sin(t + k) * 2, y + 2 - rise, 4 - rise / 5, 3 - rise / 7, `rgba(255,170,200,${(0.8 - rise / 18).toFixed(2)})`);
    }
    R(c, x + 6, y + 40, 12, 6, '#7a4a2e');
    R(c, x + 6, y + 40, 12, 1, '#a06a44');
}

/** A house up in a tree of candy floss, a ladder of liquorice down. */
function flossTreehouse(c: Ctx, x: number, y: number, _t: number, L: Lights): void {
    R(c, x + 6, y + 45, 38, 3, 'rgba(0,0,0,.18)');
    R(c, x + 22, y + 20, 5, 26, '#f8e8ee');
    for (let k = 0; k < 26; k += 5) R(c, x + 22, y + 20 + k, 5, 2, '#e8506a');
    for (const [cx, cy, w] of [
        [12, 6, 18],
        [37, 4, 18],
        [25, 0, 20],
    ] as const) {
        R(c, x + cx - w / 2, y + cy, w, 10, '#f088b0');
        R(c, x + cx - w / 2 + 2, y + cy - 1, w - 4, 12, '#ffb0d0');
        R(c, x + cx - w / 2 + 3, y + cy + 1, w / 3, 2, '#ffd8e8');
    }
    ginger(c, x + 14, y + 16, 22, 12);
    R(c, x + 12, y + 13, 26, 3, '#7ad860');
    R(c, x + 12, y + 13, 26, 1, '#a8f0a0');
    window(c, x + 18, y + 19, L);
    window(c, x + 28, y + 19, L);
    R(c, x + 31, y + 28, 0.75, 18, LIQUORICE);
    R(c, x + 34, y + 28, 0.75, 18, LIQUORICE);
    for (let k = 30; k < 46; k += 3) R(c, x + 31, y + k, 3.75, 0.75, '#d0303a');
}

/** An ice cream parlour: a pink front with a striped awning and a giant cone on the roof. */
function iceCreamParlour(c: Ctx, x: number, y: number, _t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.18)');
    R(c, x + 6, y + 20, 38, 26, '#ffd0e0');
    R(c, x + 6, y + 20, 1, 26, '#ffe4ee');
    R(c, x + 40, y + 20, 4, 26, '#f0b0c8');
    awning(c, x + 4, y + 22, 42, '#6ad0f0');
    window(c, x + 10, y + 32, L);
    window(c, x + 36, y + 32, L);
    door(c, x + 21, y + 33, 8, 13);
    // The cone with three scoops.
    for (let row = 0; row < 10; row++) R(c, x + 21 + row * 0.4, y + 10 + row, 8 - row * 0.8, 1, row % 2 ? '#d89a58' : '#e8b870');
    R(c, x + 19, y + 6, 12, 5, '#fff4e0');
    R(c, x + 18, y + 2, 7, 5, '#ff9ab8');
    R(c, x + 25, y + 2, 7, 5, '#a8e8c8');
    R(c, x + 21.5, y - 2, 7, 5, '#8a5434');
    R(c, x + 24, y - 4, 2, 2, '#d8202a');
    sugar(c, x + 21.5, y - 2.5, 7);
}

/** A chapel of meringue: white swirls for walls, windows of coloured sugar glass, a spire of piped meringue. */
function meringueChapel(c: Ctx, x: number, y: number, _t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.18)');
    R(c, x + 10, y + 22, 30, 24, '#fff8f0');
    for (let k = 0; k < 30; k += 5) R(c, x + 10 + k, y + 22, 2, 24, '#f4ece0');
    R(c, x + 36, y + 22, 4, 24, '#ece0d0');
    for (let row = 0; row < 12; row++) {
        const half = 1 + row * 1.2;
        R(c, x + 25 - half, y + 10 + row, half * 2, 1, row % 3 ? '#fff8f0' : '#f4ece0');
    }
    for (let row = 0; row < 10; row++) R(c, x + 25 - row * 0.3, y + row, row * 0.6 + 1, 1, '#ffeef4');
    for (const wx of [13, 31]) {
        R(c, x + wx, y + 27, 6, 9, '#ff9ab8');
        R(c, x + wx, y + 27, 3, 4.5, '#6ad0f0');
        R(c, x + wx + 3, y + 31.5, 3, 4.5, '#ffd040');
        R(c, x + wx + 1, y + 26, 4, 1, '#ff9ab8');
        if (L) L.push([x + wx, y + 27, 6, 9, '#ff9ab8']);
    }
    door(c, x + 21, y + 34, 8, 12);
}

export function drawProjectBuilding(c: Ctx, x: number, y: number, building: Building, t: number, L: Lights): void {
    if (building === 'workshop') chocolateFactory(c, x, y, t, L);
    else if (building === 'treehouse') flossTreehouse(c, x, y, t, L);
    else if (building === 'victorian') iceCreamParlour(c, x, y, t, L);
    else if (building === 'chapel') meringueChapel(c, x, y, t, L);
    else windmill(c, x, y, t, L);
}

// ---------- people ----------

/**
 * A helper or a colleague in Sugar Town: a baker in a white hat with a band in their hat colour, an apron in
 * their colour over a white jacket, a sweet in the pocket. The same box and options as the village's person.
 */
export function person(c: Ctx, x: number, y: number, body: string, hat: string, opt: PersonOptions = {}): void {
    x = Math.round(x) - 3;
    y = Math.round(y);
    R(c, x, y + 11, 7, 1, 'rgba(0,0,0,.18)');
    if (opt.pack) {
        // A bag of sweets on the back, coloured by how full the helper's memory is.
        const pack = { light: '#6ab8f0', heavy: '#ffd040', full: '#f0405a' }[opt.pack];
        R(c, x - 2.5, y + 4, 4, 5.5, pack);
        R(c, x - 2, y + 3, 3, 1, pack);
        R(c, x - 1.5, y + 2.5, 2, 0.75, ICING);
        R(c, x - 2, y + 5, 1, 2, 'rgba(255,255,255,.5)');
    }
    // The hat: a tall puff of white with a band.
    R(c, x + 1, y - 2.5, 5, 2.5, ICING);
    R(c, x + 0.5, y - 2, 6, 1.5, ICING);
    R(c, x + 1, y - 0.5, 5, 1, hat);
    R(c, x + 4.5, y - 2.5, 1.5, 2, 'rgba(0,0,0,.06)');
    // The face, rosy, with a curl of hair.
    R(c, x + 1, y + 0.5, 5, 4, '#f4c8a0');
    R(c, x + 1, y + 0.5, 1, 1.5, '#8a5226');
    R(c, x + 4.5, y + 2, 0.75, 0.75, '#2a2233');
    R(c, x + 2.5, y + 2, 0.75, 0.75, '#2a2233');
    R(c, x + 4.75, y + 3.25, 1, 0.5, '#f09090');
    // The white jacket and the apron in their colour.
    R(c, x + 0.5, y + 4.5, 6, 5.5, '#f8f4f0');
    R(c, x + 1.5, y + 5.5, 4, 4.5, body);
    R(c, x + 1.5, y + 5.5, 4, 0.5, 'rgba(255,255,255,.35)');
    R(c, x + 2.5, y + 7.5, 2, 1, 'rgba(0,0,0,.12)');
    R(c, x + 3, y + 7, 1, 1, SPRINKLES[body.length % 5] ?? '#ff6a9a');
    R(c, x + 5.5, y + 4.5, 1, 5.5, 'rgba(0,0,0,.08)');
    R(c, x - 0.5, y + 5, 1, 3.5, '#f8f4f0');
    if (opt.wave === undefined) R(c, x + 6.5, y + 5, 1, 3.5, '#f8f4f0');
    else if (opt.wave) {
        R(c, x + 7, y + 3.5, 1, 2.5, '#f8f4f0');
        R(c, x + 7.5, y + 1.5, 1, 2, '#f4c8a0');
    } else {
        R(c, x + 6.5, y + 1.5, 1, 5, '#f8f4f0');
        R(c, x + 6.5, y + 0.5, 1, 1, '#f4c8a0');
    }
    if (opt.sweat !== undefined && Math.floor(opt.sweat * 3) % 2 === 0) {
        // Flustered: drops of syrup beside the head.
        R(c, x + 7, y, 1, 1.5, '#ff9ab8');
        R(c, x - 1, y + 1, 1, 1.5, '#ff9ab8');
    }
    const step = opt.step ? 1 : 0;
    R(c, x + 1.5, y + 10, 1.5, 1 - step * 0.5, '#5a4a6a');
    R(c, x + 4, y + 10, 1.5, 0.5 + step * 0.5, '#5a4a6a');
    R(c, x + 1, y + 10.75 - step * 0.5, 2.5, 0.75, CHOC);
    R(c, x + 3.5, y + 10.75, 2.5, 0.75, CHOC);
    if (opt.clip) {
        // A recipe card to note what was tasted.
        R(c, x + 6, y + 5, 3, 4, '#fff4e4');
        R(c, x + 6, y + 5, 3, 0.75, '#ff9ab8');
        R(c, x + 6.5, y + 6.5, 2, 0.5, CHOC_L);
        R(c, x + 6.5, y + 7.5, 1.5, 0.5, CHOC_L);
    }
    if (opt.hammer !== undefined) {
        // A rolling pin.
        const up = opt.hammer;
        R(c, x + 6, y + (up ? 0 : 4), 4, 2, '#e8c080');
        R(c, x + 5.5, y + (up ? 0.5 : 4.5), 0.75, 1, CHOC);
        R(c, x + 10, y + (up ? 0.5 : 4.5), 0.75, 1, CHOC);
    }
    if (opt.brush !== undefined) {
        // A pastry brush.
        const bx = x + 8 + Math.round(opt.brush * 7);
        R(c, x + 6.5, y + 3, bx - x - 6, 1, '#e8c080');
        R(c, bx + 1, y + 2, 3, 2, '#ffd040');
    }
}

/** The mayor: a tall golden hat, a sash of red liquorice and a big lollipop for a sceptre. */
export function mayor(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#c03a58', '#e0b040');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px + 0.5, py + 5, 6, 0.75, '#d0303a');
    R(c, px + 1, py - 3.5, 5, 1, '#e0b040');
    const lift = Math.sin(t * 0.9) > 0.6 ? -1 : 0;
    R(c, px + 7.5, py + 1 + lift, 0.75, 8, ICING);
    R(c, px + 6, py - 2 + lift, 4, 4, '#ff6a9a');
    R(c, px + 7, py - 1 + lift, 2, 2, '#ffffff');
}

/** The postman: a red apron, a hat with a blue band and a satchel of chocolate letters while there is mail. */
export function postman(c: Ctx, x: number, y: number, step: number, carrying: boolean): void {
    person(c, x, y, '#d8303a', '#3d6ab8', { step });
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px - 2, py + 6, 3, 4, CHOC);
    R(c, px - 2, py + 6, 3, 0.75, CHOC_L);
    if (carrying) {
        R(c, px + 6, py + 6, 4, 3, '#fff4e4');
        R(c, px + 6, py + 6, 4, 0.75, '#ff9ab8');
        R(c, px + 7.5, py + 7, 1, 1, '#d8202a');
    }
}

/** The foreman of a tower: an orange apron, a yellow band and a big recipe it checks now and then. */
export function foreman(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#f08a30', '#ffd040');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    const tap = Math.sin(t * 1.5) > 0.7 ? -0.5 : 0;
    R(c, px + 6, py + 5 + tap, 4, 4, '#fff4e4');
    R(c, px + 6.5, py + 6 + tap, 3, 0.5, CHOC_L);
    R(c, px + 6.5, py + 7.25 + tap, 2, 0.5, CHOC_L);
}

/** A bundle's site manager: a blue apron, a white band, ticking things off on a card. */
export function siteManager(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#3d6ab8', '#ffffff');
    const px = Math.round(x) - 3,
        py = Math.round(y);
    R(c, px + 5.5, py + 5, 3, 4, '#fff4e4');
    R(c, px + 5.5, py + 5, 3, 0.75, '#6ab8f0');
    if (Math.sin(t * 1.3) > 0.6) R(c, px + 6.5, py + 6.5, 1, 0.5, '#3d6ab8');
}

/** The tester you asked, asleep at the door, a lollipop in its hand and a Z of icing drifting up. */
export function dozingTester(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#3c5fa8', '#ff9ab8');
    R(c, x - 3, y + 9, 3, 2, '#e8c080');
    const k = (t * 0.4) % 1;
    const zx = x + 4 + k * 3,
        zy = y - 3 - k * 8;
    c.globalAlpha = 1 - k;
    R(c, zx, zy, 2.5, 0.5, '#ff6a9a');
    R(c, zx + 1.5, zy + 0.5, 0.75, 0.75, '#ff6a9a');
    R(c, zx + 0.75, zy + 1.25, 0.75, 0.75, '#ff6a9a');
    R(c, zx, zy + 2, 2.5, 0.5, '#ff6a9a');
    c.globalAlpha = 1;
}

// ---------- gummy animals ----------

/** Mixes two colours `#rrggbb` by f from 0 to 1. */
function mix(a: string, b: string, f: number): string {
    const p = (h: string, i: number): number => parseInt(h.slice(i, i + 2), 16);
    const ch = (i: number): string =>
        Math.round(p(a, i) + (p(b, i) - p(a, i)) * Math.max(0, Math.min(1, f)))
            .toString(16)
            .padStart(2, '0');
    return `#${ch(1)}${ch(3)}${ch(5)}`;
}

type Gummy = {
    body: string;
    w: number;
    h: number;
    legs: number;
    ears?: 'up' | 'long' | 'horns' | 'round';
    /** Something special: a beak and wings, a macaron shell, marshmallow fluff, a long neck. */
    extra?: 'bird' | 'shell' | 'fluff' | 'neck' | 'snout';
};

/** Each kind of animal as a gummy sweet: its jelly colour and shape. */
const GUMMY: Record<Species, Gummy> = {
    dog: { body: '#f0a040', w: 10, h: 4.5, legs: 2, ears: 'round' },
    cat: { body: '#c080f0', w: 9, h: 4, legs: 2, ears: 'up' },
    rabbit: { body: '#ffb0d0', w: 7, h: 4.5, legs: 1.5, ears: 'long' },
    chicken: { body: '#ffd840', w: 6, h: 5, legs: 2, extra: 'bird' },
    parrot: { body: '#50d090', w: 6, h: 5, legs: 2, extra: 'bird' },
    turtle: { body: '#7ad860', w: 10, h: 3, legs: 1, extra: 'shell' },
    guineaPig: { body: '#e8a070', w: 8, h: 4, legs: 1, ears: 'round' },
    sheep: { body: '#fff4f8', w: 10, h: 5, legs: 2, extra: 'fluff' },
    cow: { body: '#f4f4f8', w: 11, h: 5, legs: 2.5, ears: 'horns', extra: 'snout' },
    pig: { body: '#ff8ab0', w: 10, h: 5, legs: 1.5, ears: 'up', extra: 'snout' },
    goat: { body: '#e8e0d0', w: 9, h: 4, legs: 2.5, ears: 'horns' },
    alpaca: { body: '#fff0d8', w: 8, h: 4.5, legs: 3, ears: 'up', extra: 'neck' },
    horse: { body: '#c06a40', w: 11, h: 4.5, legs: 3, extra: 'neck' },
};

/**
 * A pull request as a gummy animal, 14 by 10 like the village's animals, the head on the right: soft jelly with
 * a shine on its back, the sheep a marshmallow, the turtle under a macaron. Lying down it sinks flat; grazing is
 * the head down; sick is pale and a little green, with a drop of syrup.
 */
export function animal(c: Ctx, sp: Species, x: number, y: number, o: AnimalOptions = {}): void {
    x = Math.round(x);
    y = Math.round(y);
    const k = GUMMY[sp] ?? GUMMY.dog;
    c.save();
    if (o.flip) {
        c.translate(x * 2 + 14, 0);
        c.scale(-1, 1);
    }
    const g = o.graze ? 1.5 : 0,
        st = o.step ? 1 : 0,
        wag = o.lie ? 0 : o.wag ? 1 : 0;
    const body = o.sick ? mix(k.body, '#c0e0a0', 0.55) : k.body;
    const dark = mix(body, '#5a2a3a', 0.3);
    const light = mix(body, '#ffffff', 0.55);
    R(c, x + 1, y + 10, 12, 1, 'rgba(0,0,0,.15)');
    const legs = o.lie ? 0 : k.legs;
    const top = y + 10 - legs - k.h;
    if (legs)
        for (const [i, lx] of [1.5, 3.5, k.w - 2, k.w].entries()) {
            const h = legs - (i % 2 ? st * 0.5 : 0);
            R(c, x + lx, y + 10 - h, 1.5, h, dark);
        }
    // The body: rounded jelly.
    R(c, x + 1, top + 0.5, k.w, k.h - 0.5, body);
    R(c, x + 1.5, top, k.w - 1, k.h, body);
    R(c, x + 2, top + 0.5, k.w - 3, 1, light);
    R(c, x + 1.5, top + k.h - 1, k.w - 1, 1, dark);
    R(c, x + 0.5, top + 1 - wag, 1, 1.5, body);
    if (k.extra === 'shell') {
        // A macaron for a shell: two biscuits and cream.
        R(c, x + 2, top - 3, k.w - 2, 2, '#ff9ab8');
        R(c, x + 2, top - 1.25, k.w - 2, 0.75, ICING);
        R(c, x + 2, top - 0.5, k.w - 2, 1.5, '#ff9ab8');
        R(c, x + 3, top - 3, 3, 0.5, '#ffc8dc');
    }
    if (k.extra === 'fluff')
        for (const [dx, dy] of [
            [1, -1],
            [4, -1.5],
            [7, -1],
            [2.5, 1.5],
            [6, 1.5],
        ] as const) {
            R(c, x + dx, top + dy, 3, 3, '#ffffff');
            R(c, x + dx + 2, top + dy + 2, 1, 1, '#f0e4ec');
        }
    // The head.
    const neck = k.extra === 'neck' && !o.lie ? 3 : 0;
    const hx = x + k.w - 1,
        hy = top - 2 - neck + g + (o.lie ? 1 : 0);
    if (neck) R(c, hx, hy + 2, 2.5, neck + 1, body);
    R(c, hx, hy, 4, 4, k.extra === 'fluff' ? '#f8d8e0' : body);
    R(c, hx + 0.5, hy, 2, 0.75, light);
    R(c, hx + 2.5, hy + 1, 1, 1, o.lie ? dark : '#3a1a2a');
    if (!o.lie) R(c, hx + 2.75, hy + 1, 0.4, 0.4, '#ffffff');
    if (k.extra === 'bird') {
        R(c, hx + 4, hy + 1.5, 1.5, 1, '#f08a30');
        R(c, x + 3, top + 1.5, 4, 2, dark);
        if (sp === 'chicken') R(c, hx + 1, hy - 1, 2, 1, '#f0405a');
        else R(c, hx + 0.5, hy - 1, 1.5, 1, '#ffd040');
    }
    if (k.extra === 'snout') R(c, hx + 3, hy + 2, 2, 1.5, sp === 'pig' ? '#ff6a98' : '#ffc8d0');
    if (k.ears === 'up') {
        R(c, hx + 0.5, hy - 1.5, 1, 1.5, body);
        R(c, hx + 2.5, hy - 1.5, 1, 1.5, body);
    } else if (k.ears === 'long') {
        R(c, hx + 0.5, hy - 3.5, 1, 3.5, body);
        R(c, hx + 2, hy - 3, 1, 3, body);
        R(c, hx + 0.75, hy - 3, 0.5, 2.5, light);
    } else if (k.ears === 'round') {
        R(c, hx - 0.5, hy - 0.5, 1.5, 1.5, dark);
    } else if (k.ears === 'horns') {
        R(c, hx, hy - 1.5, 1, 1.5, '#fff4e4');
        R(c, hx + 3, hy - 1.5, 1, 1.5, '#fff4e4');
    }
    if (o.sick && !o.lie) R(c, hx + 4, hy + 3, 1, 1.5, '#9ad7ff');
    c.restore();
}

/** A kennel: a little gingerbread house with icing on the roof and a doorway, the roof in the resident's colour. */
export function kennel(c: Ctx, x: number, y: number, roof = '#ff6a9a', occupant?: (c: Ctx) => void): void {
    R(c, x + 1, y + 12, 13, 1.5, 'rgba(0,0,0,.18)');
    R(c, x + 2, y + 5, 11, 7, GINGER);
    R(c, x + 11, y + 5, 2, 7, GINGER_D);
    for (let row = 0; row < 5; row++) R(c, x + 1 + (4 - row) * 1.2, y + row, 13 - (4 - row) * 2.4, 1, roof);
    R(c, x + 1, y + 5, 13, 1, ICING);
    R(c, x + 5, y + 7, 5, 5, CHOC_D);
    R(c, x + 4.5, y + 6.5, 6, 0.75, ICING);
    if (occupant) {
        c.save();
        c.beginPath();
        c.rect(x + 5, y + 7, 5, 5);
        c.clip();
        occupant(c);
        c.restore();
    }
    sugar(c, x + 4, y, 7);
}

/** A pack's big kennel: a gingerbread house of two floors, a doorway on each, 14 by 24 (ADR 0078). */
export function bigKennel(
    c: Ctx,
    x: number,
    y: number,
    roof: string,
    occupants: ((c: Ctx, dx: number, dy: number) => void)[],
    more = false,
): void {
    R(c, x + 1, y + 24, 13, 1.5, 'rgba(0,0,0,.18)');
    R(c, x + 2, y + 5, 11, 19, GINGER);
    R(c, x + 11, y + 5, 2, 19, GINGER_D);
    for (let row = 0; row < 5; row++) R(c, x + 1 + (4 - row) * 1.2, y + row, 13 - (4 - row) * 2.4, 1, roof);
    R(c, x + 1, y + 5, 13, 1, ICING);
    R(c, x + 2, y + 14, 11, 1, ICING);
    const doors: [number, number, number][] = [
        [x + 4, y + 7, 6],
        [x + 4, y + 17, 7],
    ];
    doors.forEach(([dx, dy, h], i) => {
        R(c, dx, dy, 6, h, CHOC_D);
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
        R(c, x + 10, y - 3, 5, 4, ICING);
        R(c, x + 11, y - 1.5, 3, 0.75, roof);
        R(c, x + 12, y - 2.5, 0.75, 3, roof);
    }
}

/** The lamp beside a house: a lollipop on a striped stick, its round sweet glowing in the resident's colour. */
export function lamp(c: Ctx, lx: number, ly: number, col: string, state: LampState, t: number, L: Lights): void {
    const waiting = state === 'waiting';
    const on = state === 'working' || (waiting && Math.floor(t * 2) % 2 === 0);
    if (on) {
        R(c, lx - 4, ly - 2, 16, 13, 'rgba(255,240,200,.16)');
        R(c, lx - 2, ly, 12, 9, 'rgba(255,240,200,.22)');
    }
    for (let k = 0; k < 28; k++) R(c, lx + 3, ly + 8 + k, 1.5, 1, k % 4 < 2 ? ICING : col);
    R(c, lx + 1, ly + 35, 6, 2, '#e8c080');
    const sweet = on ? (waiting ? '#ffb080' : mix(col, '#ffffff', 0.45)) : col;
    R(c, lx, ly + 1, 8, 7, sweet);
    R(c, lx + 1, ly, 6, 9, sweet);
    R(c, lx + 2, ly + 2, 4, 1, 'rgba(255,255,255,.7)');
    R(c, lx + 5, ly + 3, 1, 3, 'rgba(255,255,255,.5)');
    R(c, lx + 2, ly + 6, 4, 1, 'rgba(255,255,255,.5)');
    if (on && L) L.push([lx, ly + 1, 8, 7, sweet]);
    sugar(c, lx + 1, ly - 0.5, 6);
}

// ---------- bundles ----------

/** A bundle's site hut: a shed of wafer with an icing roof, a lit window and a striped door. */
export function siteHut(c: Ctx, x: number, y: number): void {
    const W = 40,
        H = 24,
        top = y - H;
    R(c, x + 1, y - 1, W - 2, 1, 'rgba(0,0,0,.18)');
    R(c, x, top + 6, W, H - 7, '#e8c080');
    for (let k = 0; k < W; k += 4) R(c, x + k, top + 6, 0.75, H - 7, '#c89a58');
    for (let k = 0; k < H - 7; k += 4) R(c, x, top + 6 + k, W, 0.75, '#c89a58');
    R(c, x - 1, top + 3, W + 2, 3, ICING);
    for (let k = 0; k < W; k += 3) R(c, x + k, top + 6, 1.5, 1 + (k % 2), ICING);
    R(c, x + 4, top + 10, 10, 6, LIT);
    R(c, x + 4, top + 10, 10, 0.75, ICING);
    R(c, x + 26, top + 9, 8, 12, '#f8e8ee');
    for (let k = 0; k < 12; k += 3) R(c, x + 26, top + 9 + k, 8, 1.5, '#e8506a');
    sugar(c, x, top + 2.5, W);
}

/** A finished bundle's memorial: a tall slab of white chocolate on a biscuit, a cherry on top. */
export function memorial(c: Ctx, x: number, y: number): void {
    const W = 16;
    R(c, x + 1, y - 1, W - 2, 1, 'rgba(0,0,0,.18)');
    R(c, x, y - 4, W, 3, '#e8c080');
    R(c, x, y - 4, W, 0.75, '#f4d8a0');
    R(c, x + 4, y - 18, 8, 14, '#fff4e4');
    R(c, x + 4, y - 18, 1, 14, '#ffffff');
    R(c, x + 10, y - 18, 2, 14, '#ece0cc');
    R(c, x + 6, y - 14, 4, 0.5, '#d8c8b0');
    R(c, x + 6, y - 12, 4, 0.5, '#d8c8b0');
    R(c, x + 6.5, y - 21, 3, 3, '#d8202a');
    R(c, x + 7, y - 20.5, 1, 1, '#ff8a8a');
}

// ---------- small things ----------

/** A moving van as an ice cream van: pink with a big cone on the roof, open at the back while it waits. 34 by 20. */
export function movingVan(c: Ctx, x: number, y: number, t: number, L: Lights, driving = false): void {
    const bob = driving ? Math.round(Math.sin(t * 8) * 0.4) : 0;
    R(c, x + 2, y + 18, 31, 2, 'rgba(0,0,0,.18)');
    y += bob;
    R(c, x + 1, y + 4, 22, 11, '#ffd0e0');
    R(c, x + 1, y + 4, 22, 1, '#ffe8f0');
    for (let k = 0; k < 22; k += 4) R(c, x + 1 + k, y + 11, 2, 1.5, SPRINKLES[k % 5] ?? '#ff6a9a');
    R(c, x + 23, y + 7, 10, 8, '#ffd0e0');
    R(c, x + 25, y + 8, 6, 3.5, '#b0e0f0');
    R(c, x + 33, y + 11, 1.5, 2, '#fff6c0');
    if (L) L.push([x + 33, y + 11, 1.5, 2]);
    // The cone on the roof.
    for (let row = 0; row < 4; row++) R(c, x + 10 + row * 0.5, y + row, 4 - row, 1, '#e8b870');
    R(c, x + 9, y - 3, 6, 3, '#a8e8c8');
    if (!driving) {
        R(c, x + 2, y + 6, 8, 5, '#2a1e24');
        R(c, x + 3, y + 8, 3, 3, '#e8c080');
        R(c, x + 6.5, y + 7.5, 2.5, 3.5, '#ff9ab8');
    }
    for (const wx of [5, 27]) {
        R(c, x + wx, y + 14, 4, 4, LIQUORICE);
        R(c, x + wx + 1.25, y + 15.25, 1.5, 1.5, '#ff9ab8');
    }
}

/** A mailbox shaped like a cupcake on a stick of rock; a cherry pops up while a letter is unread. */
export function mailbox(c: Ctx, x: number, y: number, flagUp: boolean, t: number): void {
    R(c, x + 1, y + 13, 7, 1, 'rgba(0,0,0,.18)');
    for (let k = 0; k < 7; k++) R(c, x + 3.5, y + 6 + k, 1.5, 1, k % 2 ? '#e8506a' : ICING);
    R(c, x + 1, y + 3, 7, 4, '#f0a0c0');
    for (let k = 0; k < 7; k += 2) R(c, x + 1 + k, y + 3, 0.75, 4, '#d07898');
    R(c, x, y + 1, 9, 2.5, ICING);
    R(c, x + 1, y, 7, 1, ICING);
    R(c, x + 2, y + 4.5, 5, 0.75, CHOC_D);
    const pop = flagUp ? (Math.floor(t * 2) % 2 ? -1 : -1.5) : 0;
    if (flagUp) {
        R(c, x + 3.5, y - 2 + pop, 2, 2, '#d8202a');
        R(c, x + 4.75, y - 3 + pop, 0.5, 1, '#5a8a3a');
    }
}

/** A sparrow as a little bird of marzipan: pecking at crumbs, or flying off with its wings up or down. */
export function bird(c: Ctx, x: number, y: number, pose: 'stand' | 'peck' | 'wingsUp' | 'wingsDown', facing: 1 | -1): void {
    const at = (dx: number, w: number): number => (facing === 1 ? x + dx : x - dx - w);
    const body = '#ffb0c8',
        back = '#f080a8';
    if (pose === 'stand' || pose === 'peck') {
        R(c, at(-2, 5), y + 0.5, 5, 0.5, 'rgba(0,0,0,.15)');
        R(c, at(-0.5, 0.5), y - 1, 0.5, 1, '#f08a30');
        R(c, at(1, 0.5), y - 1, 0.5, 1, '#f08a30');
    }
    const hy = pose === 'peck' ? y - 2.5 : y - 4.5;
    R(c, at(-2, 4), y - 3.5, 4, 2.5, body);
    R(c, at(-3, 1.5), y - 4, 1.5, 1, back);
    R(c, at(-1.5, 3), y - 3.5, 3, 1, back);
    R(c, at(1.5, 2.5), hy, 2.5, 2, body);
    R(c, at(3, 0.5), hy + 0.5, 0.5, 0.5, '#3a1a2a');
    R(c, at(4, 1), hy + 1, 1, 0.5, '#ffd040');
    if (pose === 'wingsUp') {
        R(c, at(-1, 2), y - 6, 2, 2.5, back);
        R(c, at(-0.5, 1), y - 7, 1, 1, back);
    } else if (pose === 'wingsDown') R(c, at(-1, 2.5), y - 1.5, 2.5, 2, back);
}

/** Weeds round a house nobody touched: wrappers on the ground, then cobwebs of spun sugar, then the icing melts and drips. */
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
        const col = SPRINKLES[Math.floor(rnd() * 5)] ?? '#ff6a9a';
        R(c, tx, ty - 1, 2, 1.5, col);
        R(c, tx - 0.75, ty - 1, 0.75, 0.75, col);
        R(c, tx + 2, ty - 0.25, 0.75, 0.75, col);
    }
    if (level >= 2)
        for (const [wx, wy] of [
            [x + 9, y + 24],
            [x + 36, y + 26],
        ]) {
            for (let k = 0; k < 5; k++) R(c, wx + k, wy + k, 1, 0.5, 'rgba(255,255,255,.75)');
            for (let k = 0; k < 5; k++) R(c, wx + 4 - k, wy + k, 1, 0.5, 'rgba(255,255,255,.75)');
            R(c, wx, wy + 2, 5, 0.5, 'rgba(255,255,255,.6)');
        }
    if (level === 3)
        for (let i = 0; i < 6; i++) {
            const dx = x + 8 + rnd() * 32;
            const len = 3 + rnd() * 5;
            R(c, dx, y + 22, 1.5, len, ICING);
            R(c, dx - 0.25, y + 22 + len, 2, 1.5, ICING);
        }
}

/** A heap of crumbs and wrappers for the sweeper. */
export function leafPile(c: Ctx, x: number, y: number, size: 1 | 2 | 3): void {
    const w = 4 + size * 3,
        h = 1 + size;
    R(c, x - w / 2, y, w, 0.5, 'rgba(0,0,0,.15)');
    for (let row = 0; row < h; row++) {
        const rw = w - row * 2.5;
        if (rw <= 0) break;
        R(c, x - rw / 2, y - row - 1, rw, 1, row % 2 ? '#d8a868' : '#c89058');
    }
    for (let i = 0; i < 2 + size * 2; i++)
        R(c, x - w / 2 + ((i * 37) % 10) / (10 / w), y - 1 - (i % h), 1, 0.75, SPRINKLES[i % 5] ?? '#ff6a9a');
}

/** The sweeper's broom: a stick of rock with bristles of candy floss. */
export function broom(c: Ctx, x: number, y: number, swish: number): void {
    const foot = x + 5 + swish * 2;
    for (let i = 0; i <= 8; i++) R(c, x + ((foot - x) * i) / 8, y + i, 1, 1, i % 2 ? '#e8506a' : ICING);
    R(c, foot - 2.5, y + 8.5, 6, 2, '#ffb0d0');
    R(c, foot - 2, y + 10.5, 5, 0.5, '#f088b0');
}

/** A food bowl: a little cup of biscuit with sweets in it, fewer as it gets hungry, an empty cup that wobbles when long empty. 7 by 3. */
export function foodBowl(c: Ctx, x: number, y: number, hunger: 0 | 1 | 2 | 3, t = 0): void {
    const wob = hunger === 3 && Math.sin(t * 6) > 0 ? 0.5 : 0;
    R(c, x, y + 3, 7, 0.5, 'rgba(0,0,0,.15)');
    R(c, x + wob, y + 1, 7, 2, '#e8c080');
    R(c, x + 0.5 + wob, y + 1, 6, 0.5, '#f4d8a0');
    const n = [4, 2, 1, 0][hunger] ?? 0;
    for (let i = 0; i < n; i++) R(c, x + 1 + i * 1.3, y + 0.25, 1, 1, SPRINKLES[i] ?? '#ff6a9a');
}

/** A chalkboard of chocolate beside the barn with a tally of the animals, strokes of icing in groups of five. 22 by 19. */
export function barnTally(c: Ctx, x: number, y: number, count: number): void {
    R(c, x + 4, y + 13, 1.5, 6, '#e8c080');
    R(c, x + 16.5, y + 13, 1.5, 6, '#e8c080');
    R(c, x, y, 22, 14, '#e8c080');
    R(c, x + 1, y + 1, 20, 12, CHOC);
    const shown = Math.min(count, 20);
    for (let i = 0; i < shown; i++) {
        const group = Math.floor(i / 5);
        const gx = x + 3 + (group % 2) * 9,
            gy = y + 3 + Math.floor(group / 2) * 5;
        if (i % 5 < 4) R(c, gx + (i % 5) * 2, gy, 1, 4, ICING);
        else for (let k = 0; k < 8; k++) R(c, gx - 1 + k, gy + 3 - Math.floor(k / 3), 1, 1, '#ff9ab8');
    }
}

/** The newspaper: a bar of chocolate in its paper wrapper, lying on the ground. 7 by 4. */
export function newspaper(c: Ctx, x: number, y: number): void {
    R(c, x + 0.5, y + 3.5, 7, 1, 'rgba(0,0,0,.15)');
    R(c, x, y + 0.5, 7, 3, '#e8302a');
    R(c, x + 2, y + 0.5, 3, 3, '#ffd040');
    R(c, x + 5, y + 0.5, 2, 3, '#c0c4d0');
    R(c, x + 5.5, y + 1, 1, 2, CHOC);
}

/** A lead between a helper and an animal: a lace of red liquorice. */
export function lead(c: Ctx, x0: number, y0: number, x1: number, y1: number): void {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
        const f = i / n;
        R(c, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * 3, 0.75, 0.75, '#d0303a');
    }
}

/** A plot for sale: a sign of biscuit on a stick of rock, a heart of icing on it. */
export function forSale(c: Ctx, x: number, y: number): void {
    for (let k = 0; k < 12; k++) R(c, x + 53, y + 34 + k, 1.5, 1, k % 2 ? '#e8506a' : ICING);
    R(c, x + 47, y + 25, 14, 9, '#e8c080');
    R(c, x + 47, y + 25, 14, 1, '#f4d8a0');
    for (let k = 0; k < 14; k += 2) R(c, x + 47 + k, y + 34, 1, 0.75, ICING);
    R(c, x + 51, y + 27, 2, 2, '#ff6a9a');
    R(c, x + 54, y + 27, 2, 2, '#ff6a9a');
    R(c, x + 51.5, y + 28.5, 4, 2, '#ff6a9a');
    R(c, x + 52.5, y + 30.5, 2, 1, '#ff6a9a');
}

/** A signpost that fell over: a candy cane lying on the ground with a broken biscuit sign. */
export function fallenSignpost(c: Ctx, x: number, y: number): void {
    R(c, x, y + 4, 16, 1.5, 'rgba(0,0,0,.15)');
    for (let k = 0; k < 9; k++) R(c, x + k, y + 2, 1, 1.5, k % 2 ? '#e03040' : ICING);
    R(c, x + 8, y, 7, 4, '#e8c080');
    R(c, x + 12, y, 0.5, 4, '#c89a58');
    R(c, x + 3, y + 3.5, 1, 1, '#e8c080');
}

/** A pole for the bunting: a tall candy cane with a gumdrop on top. */
export function partyPole(c: Ctx, x: number, y: number): void {
    R(c, x - 1, y, 4, 1, 'rgba(0,0,0,.15)');
    for (let k = 0; k < 22; k++) R(c, x, y - 22 + k, 2, 1, k % 4 < 2 ? '#e03040' : ICING);
    R(c, x - 1, y - 25, 4, 3, '#7ad860');
    R(c, x - 0.5, y - 26, 3, 1, '#7ad860');
    R(c, x - 0.25, y - 24.5, 1, 1, '#ffffff');
}

/** A decoration for a merged pull request, in a 16 pixel cell: one of the town's own sweets, the same per look. */
export function decoration(c: Ctx, x: number, y: number, look: DecorationLook, t: number, L: Lights): void {
    let h = 0;
    for (const ch of look) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    R(c, x + 2, y + 14, 12, 2, 'rgba(0,0,0,.15)');
    switch (h % 6) {
        case 0: {
            // A swirl lollipop stuck in the ground.
            R(c, x + 7.5, y + 7, 1, 7, ICING);
            R(c, x + 4, y + 1, 8, 7, '#ff6a9a');
            R(c, x + 5, y, 6, 9, '#ff6a9a');
            R(c, x + 6, y + 2, 4, 1, '#ffffff');
            R(c, x + 9, y + 3, 1, 3, '#ffffff');
            R(c, x + 6, y + 6, 4, 1, '#ffffff');
            break;
        }
        case 1: {
            // A stack of three macarons.
            for (const [dy, col] of [
                [10, '#a8e8c8'],
                [6, '#ffb0d0'],
                [2, '#c8a8f0'],
            ] as const) {
                R(c, x + 4, y + dy, 8, 1.5, col);
                R(c, x + 4, y + dy + 1.5, 8, 0.75, ICING);
                R(c, x + 4, y + dy + 2.25, 8, 1.5, col);
            }
            break;
        }
        case 2: {
            // A gingerbread man waving.
            const wave = Math.sin(t * 3 + x) > 0 ? -1 : 0;
            R(c, x + 6, y + 2, 4, 4, GINGER);
            R(c, x + 5.5, y + 6, 5, 5, GINGER);
            R(c, x + 3.5, y + 6.5 + wave, 2, 1.5, GINGER);
            R(c, x + 10.5, y + 6.5, 2, 1.5, GINGER);
            R(c, x + 5.5, y + 11, 2, 3, GINGER);
            R(c, x + 8.5, y + 11, 2, 3, GINGER);
            R(c, x + 6.75, y + 3.25, 0.75, 0.75, ICING);
            R(c, x + 8.5, y + 3.25, 0.75, 0.75, ICING);
            R(c, x + 7, y + 4.75, 2, 0.5, ICING);
            R(c, x + 7.75, y + 7, 0.75, 0.75, '#ff6a9a');
            R(c, x + 7.75, y + 9, 0.75, 0.75, '#7ad860');
            break;
        }
        case 3: {
            // A cupcake with a candle.
            R(c, x + 4, y + 9, 8, 5, '#6ad0f0');
            for (let k = 0; k < 8; k += 2) R(c, x + 4 + k, y + 9, 0.75, 5, '#4ab0d8');
            R(c, x + 3, y + 6, 10, 3.5, '#ffb0d0');
            R(c, x + 5, y + 4.5, 6, 2, '#ffb0d0');
            R(c, x + 7.5, y + 1.5, 1, 3, '#ffd040');
            R(c, x + 7.5, y + 0.5 - (Math.sin(t * 8 + x) > 0 ? 0.5 : 0), 1, 1.25, '#ffb040');
            if (L) L.push([x + 7.5, y, 1, 1.5, '#ffb040']);
            break;
        }
        case 4: {
            // A jar of jelly beans.
            R(c, x + 4, y + 3, 8, 11, 'rgba(255,255,255,.55)');
            R(c, x + 5, y + 1.5, 6, 1.5, '#e8506a');
            for (let i = 0; i < 12; i++)
                R(c, x + 4.5 + (i % 4) * 1.8, y + 7 + Math.floor(i / 4) * 2.2, 1.5, 1, SPRINKLES[i % 5] ?? '#ff6a9a');
            R(c, x + 4.5, y + 4, 0.75, 9, 'rgba(255,255,255,.8)');
            break;
        }
        default: {
            // A doughnut with icing and sprinkles, standing on its side against a stick.
            R(c, x + 3, y + 3, 10, 10, '#e8b070');
            R(c, x + 4, y + 2, 8, 12, '#e8b070');
            R(c, x + 3.5, y + 3, 9, 6, '#ff9ab8');
            R(c, x + 6.5, y + 6, 3, 4, '#c89a58');
            for (let i = 0; i < 5; i++) R(c, x + 4.5 + i * 1.6, y + 3.5 + (i % 2), 1, 0.5, SPRINKLES[i] ?? '#ffffff');
        }
    }
}

// ---------- the lemonade, the sky and what falls ----------

/** Now and then a few sprinkles tumble down over the town, turning as they fall. Drawn over the view. */
export function sprinkles(c: Ctx, w: number, h: number, t: number): void {
    const n = Math.min(60, Math.round((w * h) / 40000));
    for (let i = 0; i < n; i++) {
        const sx = ((i * 7919) % w) + Math.sin(t * 0.7 + i) * 6;
        const speed = 18 + ((i * 31) % 14);
        const sy = (((i * 104729) % h) + t * speed) % (h + 10);
        const col = SPRINKLES[i % 5] ?? '#ff6a9a';
        c.globalAlpha = 0.8;
        if (Math.floor(t * 2 + i) % 2) R(c, sx, sy, 2.5, 1, col);
        else R(c, sx, sy, 1, 2.5, col);
    }
    c.globalAlpha = 1;
}

/** On the lemonade: bubbles that rise and pop, and a fizz of light where the sun catches it. */
export function twinkle(c: Ctx, points: [number, number, number][], t: number): void {
    for (const [x, y, phase] of points) {
        const k = (t * 0.6 + phase) % 1;
        c.globalAlpha = 0.85 * (1 - k);
        const r = 0.75 + k * 1.25;
        R(c, x - r / 2, y - k * 4 - r / 2, r, r, '#ffffff');
        if (Math.sin(t * 2 + phase * 7) > 0.9) {
            c.globalAlpha = 0.9;
            R(c, x + 3, y - 1.5, 0.5, 3, '#fffbe0');
            R(c, x + 1.75, y - 0.25, 3, 0.5, '#fffbe0');
        }
    }
    c.globalAlpha = 1;
}

/**
 * After a deploy a rainbow of sweet ribbons arcs over the island, each band a stripe of a candy, and balloons
 * of sugar drift up round it.
 */
export function rainbow(c: Ctx, cx: number, cy: number, radius: number, alpha: number): void {
    const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = still ? 0 : Date.now() / 1000;
    c.lineWidth = 3;
    ['#ff6a9a', '#ffb040', '#ffe060', '#7ad860', '#6ad0f0', '#c08af0'].forEach((col, i) => {
        c.globalAlpha = alpha;
        c.strokeStyle = col;
        c.beginPath();
        c.arc(cx, cy, radius - i * 3, Math.PI, 0);
        c.stroke();
        // White dashes, as if every band were a stick of rock.
        c.globalAlpha = alpha * 0.5;
        c.strokeStyle = '#ffffff';
        c.lineWidth = 1;
        c.setLineDash([2, 6]);
        c.beginPath();
        c.arc(cx, cy, radius - i * 3, Math.PI, 0);
        c.stroke();
        c.setLineDash([]);
        c.lineWidth = 3;
    });
    c.globalAlpha = Math.min(1, alpha * 1.8);
    for (let i = 0; i < 8; i++) {
        const rise = ((now * 8 + i * 23) % (radius * 1.2)) | 0;
        const bx = cx + (i - 3.5) * (radius / 4) + Math.sin(now + i) * 3,
            by = cy - rise;
        const col = SPRINKLES[i % 5] ?? '#ff6a9a';
        R(c, bx - 2, by - 3, 4, 5, col);
        R(c, bx - 1.5, by - 3.5, 3, 6, col);
        R(c, bx - 1, by - 2.5, 1, 1, '#ffffff');
        R(c, bx - 0.25, by + 2.5, 0.5, 3, 'rgba(255,255,255,.7)');
    }
    c.globalAlpha = 1;
}

// ---------- portraits ----------

let librarianUrl: string | null = null;

/**
 * The librarian behind her desk in Sugar Town: hair of strawberry pink in two buns, round glasses, a cardigan of
 * mint with buttons of sweets, a book of wafer in her hands.
 */
export function librarianImage(): string {
    if (librarianUrl) return librarianUrl;
    librarianUrl = portrait(c => {
        const hair = '#f07a9a',
            hairD = '#d05a7a',
            skin = '#f4c8a0',
            shade = '#e0a880',
            ink = '#5a2a3a';
        R(c, 3, 1, 4, 4, hair);
        R(c, 13, 1, 4, 4, hair);
        R(c, 3.5, 1.5, 1.5, 1, '#ffb0c8');
        R(c, 5, 3, 10, 3, hair);
        R(c, 4.5, 5, 2, 6, hair);
        R(c, 13.5, 5, 2, 6, hairD);
        R(c, 6, 5, 8, 7, skin);
        R(c, 13, 5, 1, 7, shade);
        R(c, 6, 5, 8, 1, hair);
        R(c, 7, 10, 1.5, 1, '#ff9aa8');
        R(c, 11.5, 10, 1.5, 1, '#ff9aa8');
        // Round glasses.
        R(c, 6.5, 7, 3, 2.5, ink);
        R(c, 10.5, 7, 3, 2.5, ink);
        R(c, 7, 7.5, 2, 1.5, '#fff8f0');
        R(c, 11, 7.5, 2, 1.5, '#fff8f0');
        R(c, 7.75, 7.75, 0.75, 0.75, ink);
        R(c, 11.75, 7.75, 0.75, 0.75, ink);
        R(c, 9.5, 7.5, 1, 0.5, ink);
        R(c, 9, 11, 2, 0.5, '#c0505a');
        R(c, 9, 12, 2, 1, shade);
        // A sprinkle for a hair clip.
        R(c, 13, 3, 2, 0.75, '#ffd040');
        // The mint cardigan with sweets for buttons.
        R(c, 3, 13, 14, 9, '#a8e8c8');
        R(c, 15, 13, 2, 9, '#88d0b0');
        R(c, 8, 13, 4, 2, ICING);
        R(c, 9.75, 15, 0.5, 6, '#88d0b0');
        R(c, 10.5, 15.5, 1, 1, '#ff6a9a');
        // The book of wafer.
        R(c, 4, 17, 12, 4, '#e8c080');
        for (let k = 4; k < 16; k += 2) R(c, k, 17, 0.5, 4, '#c89a58');
        R(c, 9.75, 17, 0.5, 4, CHOC);
        R(c, 4, 17, 12, 0.5, ICING);
        R(c, 3, 19, 2, 2, skin);
        R(c, 15, 19, 2, 2, skin);
        R(c, 0, 21, 20, 1, CHOC);
    });
    return librarianUrl;
}

let scientistUrl: string | null = null;

/** The scientist in Sugar Town: a white coat with sprinkles on it, goggles of pink sugar glass, a beaker of fizzing syrup. */
export function scientistImage(): string {
    if (scientistUrl) return scientistUrl;
    scientistUrl = portrait(c => {
        R(c, 3, 13, 14, 9, '#fff8f4');
        R(c, 15, 13, 2, 9, '#ece0dc');
        R(c, 8, 13, 4, 3, '#ff9ab8');
        for (const [sx, sy, col] of [
            [4, 15, '#6ad0f0'],
            [14, 16, '#ffd040'],
            [5, 19, '#7ad860'],
            [15, 19, '#c08af0'],
        ] as const)
            R(c, sx, sy, 1.5, 0.5, col);
        scientistHead(c, '#ffb0d0', '#c03a58');
        // The beaker of syrup, fizzing.
        R(c, 7, 15.5, 6, 6, 'rgba(255,255,255,.75)');
        R(c, 7.5, 17.5, 5, 3.5, '#ff6a9a');
        R(c, 7.5, 17.5, 5, 0.5, '#ffb0c8');
        R(c, 6.5, 15, 7, 0.75, '#ffffff');
        R(c, 8.5, 18.5, 0.75, 0.75, '#ffffff');
        R(c, 10.5, 19.5, 0.75, 0.75, '#ffffff');
        R(c, 9.5, 14, 1, 1, 'rgba(255,255,255,.8)');
        R(c, 11, 13, 1, 1, 'rgba(255,255,255,.6)');
        scientistHands(c);
        R(c, 0, 21, 20, 1, CHOC);
    });
    return scientistUrl;
}
