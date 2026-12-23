// Pixel drawing for the village. Every function draws in map pixels on the context it gets.
// Light comes from the top left: left faces are lighter, right faces and undersides darker.
import type { Building, DockerEnvironmentStatus, FarmAnimal, IssueType, Mood, Pet, Stage } from '../contract/index.js';
import type { Season } from './clock.js';
import { type Crystal, crystalSize, type DecorationLook, type Habit, MINERALS } from './decorations.js';
import type { BoothLook, FlatLook } from './layout.js';
import { TREES, type TreeLook } from './seasons.js';

/** The season the sprites are drawn for: snow on the roofs in winter. */
let season: Season = 'summer';
const seasonWatchers: ((s: Season) => void)[] = [];
export const setSeason = (s: Season): void => {
    if (s === season) return;
    season = s;
    for (const watch of seasonWatchers) watch(s);
};
export const currentSeason = (): Season => season;
/** Calls back whenever the season changes, so things drawn once (like the legend) can follow it. */
export const onSeasonChange = (watch: (s: Season) => void): void => {
    seasonWatchers.push(watch);
};

type Ctx = CanvasRenderingContext2D;
/** A lit window or lamp as [x, y, width, height, colour]; drawn as a glow at night. */
export type Light = [number, number, number, number, string?];
/** Where lit windows are collected while drawing, or null when the thing is dimmed. */
type Lights = Light[] | null;
export type Species = Pet | FarmAnimal;
export type LampState = 'none' | 'working' | 'waiting';
export type BubbleKind = Mood | 'wait';

/** The lamp of an environment in the generator, as the house on the map shows it too. */
export const ENV_COLORS: Record<DockerEnvironmentStatus['state'], string> = {
    up: '#5ec34a',
    partly: '#e0a030',
    down: '#5a5468',
    waiting: '#c8b070',
    restarting: '#f0d040',
    failed: '#d23b2b',
};

export const STAGE_COLOR: Record<Stage, string> = {
    todo: '#8e9886',
    progress: '#d9962b',
    review: '#8a6fd1',
    acc: '#3d86c6',
    staging: '#2a9d8f',
    done: '#4b9a46',
};
export const TYPE_COLOR: Record<IssueType, string> = { story: '#c0573e', bug: '#7d6aa0', spike: '#2f9a8c' };

// Half a map pixel is the smallest detail: the map is drawn zoomed in on a sharp screen, where that is still a crisp pixel or two.
const half = (v: number): number => Math.round(v * 2) / 2;

export const R = (c: Ctx, x: number, y: number, w: number, h: number, col: string): void => {
    c.fillStyle = col;
    c.fillRect(half(x), half(y), half(w), half(h));
};

export function mulberry32(seed: number): () => number {
    let a = seed;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** In winter the leaves are gone: a tree is bare, or now and then an evergreen pine; the same one each time. */
const isPine = (x: number, y: number): boolean => mulberry32(Math.round(x) * 7919 + Math.round(y) * 104729)() < 0.35;

/** A bare winter tree: a trunk forking into branches and twigs, with snow along the tops. */
function bareTree(c: Ctx, x: number, y: number): void {
    const bark = '#5a3d26';
    const lit = '#7d5638';
    const twig = '#6b4a30';
    const snow = '#f4f8fb';
    R(c, x + 4, y + 13, 13, 3, 'rgba(0,0,0,.15)');
    R(c, x + 6.5, y + 9, 3, 7, bark);
    R(c, x + 7, y + 5, 2, 4, bark);
    R(c, x + 6.5, y + 9, 1, 7, lit);
    R(c, x + 5.5, y + 15, 1.5, 1, bark);
    R(c, x + 9, y + 15, 1.5, 1, bark);
    // Branches spreading out, and a thinner one up the middle.
    R(c, x + 5, y + 6, 2, 1.5, bark);
    R(c, x + 3.5, y + 4, 2, 2, bark);
    R(c, x + 2.5, y + 2, 1.5, 2, bark);
    R(c, x + 9, y + 5.5, 2, 1.5, bark);
    R(c, x + 10.5, y + 3.5, 2, 2, bark);
    R(c, x + 12, y + 1.5, 1.5, 2, bark);
    R(c, x + 7.5, y + 1, 1, 4, bark);
    R(c, x + 4, y + 8, 2.5, 1, bark);
    R(c, x + 9.5, y + 8.5, 2.5, 1, bark);
    // Twigs.
    R(c, x + 1, y + 1, 1.5, 1, twig);
    R(c, x + 3.5, y + 0.5, 0.5, 1.5, twig);
    R(c, x + 13.5, y + 0.5, 1.5, 1, twig);
    R(c, x + 11, y, 0.5, 1.5, twig);
    R(c, x + 6, y, 1.5, 1, twig);
    R(c, x + 9, y + 0, 0.5, 1, twig);
    R(c, x + 1.5, y + 4.5, 1, 0.5, twig);
    R(c, x + 13, y + 4, 1.5, 0.5, twig);
    R(c, x + 2.5, y + 7.5, 1.5, 0.5, twig);
    R(c, x + 12, y + 8, 1.5, 0.5, twig);
    // Snow lying on the branches.
    R(c, x + 2.5, y + 1.5, 2, 0.5, snow);
    R(c, x + 11.5, y + 1, 2, 0.5, snow);
    R(c, x + 7.5, y + 0.5, 1.5, 0.5, snow);
    R(c, x + 3.5, y + 3.5, 1.5, 0.5, snow);
    R(c, x + 10.5, y + 3, 1.5, 0.5, snow);
    R(c, x + 4, y + 7.5, 1.5, 0.5, snow);
    R(c, x + 10, y + 8, 1.5, 0.5, snow);
}

/** An evergreen pine in the snow: three tiers of needles, each with snow on its shoulders. */
function pine(c: Ctx, x: number, y: number): void {
    const rim = '#1c3f30';
    const needles = '#2a5a44';
    const light = '#3a7458';
    const snow = '#f4f8fb';
    R(c, x + 3, y + 14, 12, 2.5, 'rgba(0,0,0,.18)');
    R(c, x + 7, y + 12, 2, 4, '#5a3d26');
    R(c, x + 7, y + 12, 0.5, 4, '#7d5638');
    // From the widest tier at the bottom to the tip.
    const tiers: [number, number, number][] = [
        [1, 8, 14],
        [2.5, 4, 11],
        [4.5, 0.5, 7],
    ];
    for (const [dx, dy, w] of tiers) {
        R(c, x + dx + w / 2 - 1, y + dy, 2, 1, rim);
        R(c, x + dx + 1.5, y + dy + 1, w - 3, 1.5, rim);
        R(c, x + dx, y + dy + 2.5, w, 2, rim);
        R(c, x + dx + 2, y + dy + 1, w - 4, 1.5, needles);
        R(c, x + dx + 0.5, y + dy + 2.5, w - 1, 1.5, needles);
        R(c, x + dx + 1, y + dy + 2.5, w / 2 - 1, 1, light);
        // Snow on the left shoulder, where the light falls, and a little on the right.
        R(c, x + dx + w / 2 - 1, y + dy, 1.5, 0.5, snow);
        R(c, x + dx + 0.5, y + dy + 2.5, w / 2 - 1, 0.5, snow);
        R(c, x + dx + w / 2 + 1.5, y + dy + 2.5, w / 4, 0.5, snow);
    }
}

export function tree(c: Ctx, x: number, y: number, look: TreeLook = TREES.summer): void {
    if (look === TREES.winter) {
        if (isPine(x, y)) pine(c, x, y);
        else bareTree(c, x, y);
        return;
    }
    // Shadow, trunk with bark and roots.
    R(c, x + 4, y + 13, 13, 3, 'rgba(0,0,0,.18)');
    R(c, x + 8, y + 12, 8, 1, 'rgba(0,0,0,.12)');
    R(c, x + 6, y + 10, 4, 6, '#5a3d26');
    R(c, x + 6, y + 10, 1, 6, '#7d5638');
    R(c, x + 8.5, y + 11, 0.5, 3, '#45301d');
    R(c, x + 5, y + 15, 1.5, 1, '#5a3d26');
    R(c, x + 9.5, y + 15, 1.5, 1, '#5a3d26');
    // Canopy: a dark rim, the leaves, and light from the top left.
    R(c, x + 2, y + 2, 12, 9, look.rim);
    R(c, x + 4, y, 8, 12, look.rim);
    R(c, x + 1, y + 4, 14, 5, look.rim);
    R(c, x + 2, y + 2, 11, 8, look.leaves);
    R(c, x + 4, y + 0.5, 7, 10.5, look.leaves);
    R(c, x + 1.5, y + 4, 12.5, 4, look.leaves);
    R(c, x + 4, y + 1, 5, 3, look.light);
    R(c, x + 3, y + 4, 3, 2, look.light);
    R(c, x + 7, y + 3.5, 2.5, 1.5, look.light);
    R(c, x + 10.5, y + 7.5, 2.5, 1.5, look.shade);
    R(c, x + 5, y + 8, 3, 1.5, look.shade);
    // Speckles of light and leaf edges.
    R(c, x + 5, y + 1, 2, 1, look.speckle);
    R(c, x + 3, y + 4, 1, 1, look.speckle);
    R(c, x + 4.5, y + 2.5, 0.5, 0.5, look.speckle);
    R(c, x + 8, y + 2, 1, 0.5, look.speckle);
    R(c, x + 2.5, y + 6, 0.5, 0.5, look.speckle);
    R(c, x + 12, y + 4.5, 0.5, 1, look.rim);
    R(c, x + 13.5, y + 6, 0.5, 1, look.rim);
    if (look.topping) {
        // Snow lies on top of the canopy; blossom is scattered over it.
        const snow = look === TREES.winter;
        if (snow) {
            R(c, x + 4, y, 7, 1.5, look.topping);
            R(c, x + 2, y + 2, 4, 1, look.topping);
            R(c, x + 9, y + 2.5, 4, 1, look.topping);
            R(c, x + 1, y + 4, 3, 1, look.topping);
            R(c, x + 11.5, y + 5, 3, 0.5, look.topping);
        } else {
            for (const [bx, by] of [
                [4, 2],
                [8.5, 1.5],
                [3, 5.5],
                [11, 4],
                [6.5, 6],
                [9.5, 8],
                [2, 7.5],
                [6, 3.5],
                [12.5, 6.5],
                [4.5, 9],
                [10, 1],
            ] as const) {
                R(c, x + bx, y + by, 1, 1, look.topping);
                R(c, x + bx + 0.5, y + by + 0.5, 0.5, 0.5, '#fbe4ec');
            }
        }
    }
}

// ---------- buildings ----------

export function win(c: Ctx, x: number, y: number, L: Lights, shutter = '#3f6f8f'): void {
    // Shutters, a frame with four panes, a sill and a box of flowers.
    R(c, x - 2, y, 2, 7, shutter);
    R(c, x + 7, y, 2, 7, shutter);
    R(c, x - 2, y + 2, 2, 0.5, 'rgba(0,0,0,.2)');
    R(c, x + 7, y + 2, 2, 0.5, 'rgba(0,0,0,.2)');
    R(c, x - 2, y + 4.5, 2, 0.5, 'rgba(0,0,0,.2)');
    R(c, x + 7, y + 4.5, 2, 0.5, 'rgba(0,0,0,.2)');
    R(c, x, y, 7, 7, '#7a4e31');
    R(c, x + 1, y + 1, 5, 5, '#9fd0ea');
    R(c, x + 1, y + 3.5, 5, 2.5, '#86bedc');
    R(c, x + 3, y + 1, 1, 5, '#7a4e31');
    R(c, x + 1, y + 3, 5, 1, '#7a4e31');
    R(c, x + 1, y + 1, 2, 1, '#d6eef8');
    R(c, x + 4, y + 1, 1, 0.5, '#d6eef8');
    R(c, x - 1, y + 7, 9, 1, '#c2a77c');
    R(c, x - 1, y + 7, 9, 0.5, '#dcc59a');
    R(c, x, y + 8, 7, 2, '#8a5a3b');
    R(c, x + 0.5, y + 7.5, 1, 1, '#f4a9bd');
    R(c, x + 2.5, y + 7, 1, 1, '#f3e27a');
    R(c, x + 4.5, y + 7.5, 1, 1, '#ffffff');
    R(c, x + 6, y + 7, 1, 1, '#f4a9bd');
    R(c, x + 1.5, y + 8, 4, 0.5, '#4f8a38');
    if (L) L.push([x + 1, y + 1, 5, 5]);
}

function house(c: Ctx, x: number, y: number, type: IssueType, stage: Stage, L: Lights): void {
    const bug = type === 'bug',
        broken = bug && stage !== 'done';
    const roof = bug ? '#7d6aa0' : '#c0573e',
        roofD = bug ? '#5a4a7c' : '#8f3b2a',
        roofL = bug ? '#9886ba' : '#d9775a';
    const roofS = bug ? '#6b5a8e' : '#a84a34';
    const shutter = bug ? '#5b7a4a' : '#3f6f8f';
    R(c, x + 5, y + 45, 40, 3, 'rgba(0,0,0,.18)');
    if (stage === 'progress') {
        R(c, x + 7, y + 33, 34, 13, '#e9d3a6');
        R(c, x + 7, y + 38, 34, 1, '#d3b98a');
        R(c, x + 7, y + 42, 34, 1, '#d3b98a');
        R(c, x + 34, y + 33, 7, 13, 'rgba(120,80,40,.14)');
        R(c, x + 20, y + 35, 8, 11, '#6b4128');
        for (let k = 0; k < 9; k += 2) {
            const hw = 3 + k * 2.6;
            R(c, x + 24 - hw, y + 6 + k * 2, 2, 2, roofD);
            R(c, x + 24 + hw - 2, y + 6 + k * 2, 2, 2, roofD);
        }
        R(c, x + 5, y + 16, 2, 30, '#9a6b3f');
        R(c, x + 41, y + 16, 2, 30, '#9a6b3f');
        R(c, x + 5, y + 23, 38, 2, '#b07d4c');
        R(c, x + 5, y + 31, 38, 2, '#b07d4c');
        R(c, x + 31, y + 43, 12, 2, '#c08a55');
        R(c, x + 33, y + 41, 10, 2, '#d39d66');
        // Planks with grain, cross braces, a ladder and a bucket of paint.
        for (const py of [23, 31]) {
            R(c, x + 5, y + py, 38, 0.5, '#d09a64');
            for (let i = 0; i < 38; i += 7) R(c, x + 5 + i, y + py + 0.5, 0.5, 1.5, '#8a5f36');
        }
        for (let i = 0; i < 8; i++) {
            R(c, x + 6 + i, y + 24 + i, 0.5, 0.5, '#8a5f36');
            R(c, x + 41 - i, y + 24 + i, 0.5, 0.5, '#8a5f36');
        }
        R(c, x + 2, y + 24, 0.5, 22, '#8a5f36');
        R(c, x + 4.5, y + 24, 0.5, 22, '#8a5f36');
        for (let i = 0; i < 22; i += 3) R(c, x + 2, y + 25 + i, 3, 0.5, '#a8754a');
        R(c, x + 14, y + 42, 3, 4, '#9aa0ab');
        R(c, x + 14, y + 42, 3, 1, '#4d8fc0');
        R(c, x + 13.5, y + 41.5, 4, 0.5, '#6b7280');
        return;
    }
    // Walls: painted planks, light on the left, the right side in shade.
    R(c, x + 7, y + 22, 34, 24, '#e9d3a6');
    for (let i = 0; i < 5; i++) {
        R(c, x + 7, y + 26.5 + i * 4, 34, 0.5, '#d3b98a');
        R(c, x + 7, y + 27 + i * 4, 34, 0.5, '#f2e2bd');
    }
    R(c, x + 34, y + 22, 7, 24, 'rgba(120,80,40,.14)');
    R(c, x + 7, y + 22, 1, 24, '#f4e4c0');
    R(c, x + 40.5, y + 22, 0.5, 21, 'rgba(90,60,30,.25)');
    // A foundation of stones.
    R(c, x + 6, y + 42, 36, 4, '#a8957a');
    for (let i = 0; i < 9; i++) {
        R(c, x + 6 + i * 4, y + 42, 3.5, 1.5, i % 2 ? '#b9a88c' : '#c2b196');
        R(c, x + 8 + i * 4, y + 44, 3.5, 1.5, i % 2 ? '#a08d72' : '#b3a185');
    }
    R(c, x + 6, y + 42, 36, 0.5, '#d3c4a8');
    // Chimney of bricks.
    R(c, x + 31, y + 8, 5, 10, '#8a5644');
    R(c, x + 34, y + 8, 2, 10, '#6e4234');
    for (let i = 0; i < 4; i++) R(c, x + 31, y + 10 + i * 2.5, 5, 0.5, '#6a3e30');
    R(c, x + 32.5, y + 9, 0.5, 1.5, '#a8705c');
    R(c, x + 30, y + 7, 7, 2, '#5e3428');
    R(c, x + 30, y + 7, 7, 0.5, '#7a4a3a');
    // The roof: rows of tiles, lit on the left.
    for (let k = 0; k < 9; k++) {
        const hw = 3 + k * 2.6;
        const ry = y + 6 + k * 2;
        R(c, x + 24 - hw, ry, hw, 2, roof);
        R(c, x + 24, ry, hw, 2, roofS);
        R(c, x + 24 - hw, ry + 1.5, hw * 2, 0.5, roofD);
        for (let tx = x + 24 - hw + (k % 2) * 1.5; tx < x + 24 + hw - 1; tx += 3) R(c, tx, ry + 0.5, 0.5, 1, roofD);
    }
    for (let k = 2; k < 9; k += 3) {
        const hw = 3 + k * 2.6;
        R(c, x + 26 - hw, y + 6 + k * 2, hw - 2, 0.5, roofL);
    }
    if (season === 'winter') {
        // Snow on the roof: thick on the top rows, a line along the eaves.
        for (let k = 0; k < 9; k++) {
            const hw = 3 + k * 2.6;
            const ry = y + 6 + k * 2;
            if (k < 4) {
                R(c, x + 24 - hw, ry, hw * 2, 2, k % 2 ? '#e8eff5' : '#f4f8fb');
                R(c, x + 24, ry, hw, 2, 'rgba(150,175,205,.25)');
            } else if (k % 2 === 0) {
                // Clumps lower down, where the snow slid off.
                R(c, x + 24 - hw + 2, ry, 4, 1, '#f4f8fb');
                R(c, x + 24 + hw - 7, ry + 0.5, 3, 1, '#e4edf4');
            }
        }
        R(c, x + 3, y + 22.5, 42, 1, '#f4f8fb');
        R(c, x + 30, y + 6.5, 7, 1, '#f4f8fb');
    }
    // Ridge and eaves.
    R(c, x + 22, y + 5.5, 4, 1, roofD);
    R(c, x + 22, y + 5.5, 2, 0.5, roofL);
    R(c, x + 3, y + 23, 42, 2, roofD);
    R(c, x + 3, y + 23, 42, 0.5, roofL);
    R(c, x + 4, y + 22, 3, 1, roofL);
    R(c, x + 7, y + 25, 34, 2, 'rgba(70,40,20,.22)');
    if (broken) {
        // The leaky roof: a hole, a loose tile and a patch.
        R(c, x + 13, y + 13, 7, 4, '#2a2233');
        R(c, x + 14, y + 14, 2, 1, '#3d3348');
        R(c, x + 12, y + 17, 9, 1, roofD);
        R(c, x + 26, y + 18, 5, 2, '#a8754a');
        R(c, x + 26, y + 18, 5, 0.5, '#c8925f');
        R(c, x + 27, y + 18.5, 0.5, 0.5, '#5a3d26');
        R(c, x + 29.5, y + 18.5, 0.5, 0.5, '#5a3d26');
    }
    // The door: a frame, two panels, a knob and a step.
    R(c, x + 19, y + 32, 10, 1, '#4a2c1a');
    R(c, x + 19, y + 32, 1, 12, '#4a2c1a');
    R(c, x + 28, y + 32, 1, 12, '#4a2c1a');
    R(c, x + 20, y + 33, 8, 13, '#6b4128');
    R(c, x + 21, y + 34, 6, 1, '#7d4d30');
    R(c, x + 25, y + 34, 3, 12, '#5a3520');
    R(c, x + 21, y + 35, 2.5, 4, '#7d4d30');
    R(c, x + 24.5, y + 35, 2.5, 4, '#62391f');
    R(c, x + 21, y + 40.5, 2.5, 4, '#7d4d30');
    R(c, x + 24.5, y + 40.5, 2.5, 4, '#62391f');
    R(c, x + 21, y + 35, 2.5, 0.5, '#94603d');
    R(c, x + 21, y + 40.5, 2.5, 0.5, '#94603d');
    R(c, x + 26, y + 39, 1, 1, '#e7c35a');
    R(c, x + 26, y + 39, 0.5, 0.5, '#fff1b8');
    R(c, x + 18, y + 45, 12, 2, '#c9b99d');
    R(c, x + 18, y + 45, 12, 0.5, '#ddd0b6');
    win(c, x + 10, y + 29, L, shutter);
    if (broken) {
        R(c, x + 31, y + 29, 7, 7, '#4f5d68');
        R(c, x + 32, y + 30, 2, 2, '#5f6e7a');
        R(c, x + 30, y + 30, 9, 2, '#a8754a');
        R(c, x + 30, y + 30, 9, 0.5, '#c8925f');
        R(c, x + 30, y + 34, 9, 2, '#a8754a');
        R(c, x + 30, y + 34, 9, 0.5, '#c8925f');
    } else win(c, x + 31, y + 29, L, shutter);
}

function tent(c: Ctx, x: number, y: number, stage: Stage, t: number, L: Lights): void {
    R(c, x + 4, y + 45, 40, 3, 'rgba(0,0,0,.18)');
    const half = stage === 'progress',
        k0 = half ? 9 : 0;
    for (let k = k0; k < 17; k++) {
        const hw = 1 + k * 1.25,
            yy = y + 12 + k * 2;
        R(c, x + 24 - hw, yy, hw, 2, '#48a798');
        R(c, x + 24, yy, hw, 2, '#2f7f76');
    }
    for (let k = Math.max(k0, 3); k < 17; k += 5) {
        const hw = 1 + k * 1.25;
        R(c, x + 24 - hw, y + 12 + k * 2, hw * 2, 1, '#e9e1c9');
    }
    if (half)
        for (let k = 0; k < 9; k++) {
            const hw = 1 + k * 1.25;
            R(c, x + 24 - hw, y + 12 + k * 2, 1, 2, '#8a6040');
            R(c, x + 23 + hw, y + 12 + k * 2, 1, 2, '#8a6040');
        }
    for (let k = 9; k < 17; k++) {
        const hw = (k - 8) * 0.8;
        R(c, x + 24 - hw, y + 12 + k * 2, hw * 2, 2, '#1d4440');
    }
    if (!half) {
        if (L) L.push([x + 22, y + 38, 4, 8]);
        R(c, x + 23, y + 4, 2, 9, '#6b4a2f');
        for (let i = 0; i < 7; i++) R(c, x + 25 + i, y + 4 + Math.round(Math.sin(t * 4 + i * 0.8)), 1, 4, '#f0c040');
    }
    // Seams from the top, guy ropes with pegs.
    if (!half) {
        for (const dx of [-6, 0, 6]) {
            for (let k = 2; k < 17; k++) R(c, x + 24 + (dx * k) / 16, y + 12 + k * 2, 0.5, 2, 'rgba(20,60,55,.35)');
        }
        for (let i = 0; i < 8; i++) {
            R(c, x + 6 - i * 0.5 + 2, y + 34 + i * 1.5, 0.5, 0.5, '#e9e1c9');
            R(c, x + 40 + i * 0.5, y + 34 + i * 1.5, 0.5, 0.5, '#e9e1c9');
        }
        R(c, x + 4, y + 45, 1, 1.5, '#6b4a2f');
        R(c, x + 43.5, y + 45, 1, 1.5, '#6b4a2f');
    }
    // A campfire stool and a lantern on a pole.
    R(c, x + 37, y + 30, 8, 3, '#5b6070');
    R(c, x + 37, y + 30, 8, 0.5, '#7a8090');
    R(c, x + 43, y + 29, 2, 5, '#3d4150');
    R(c, x + 39, y + 33, 1, 12, '#6b4a2f');
    R(c, x + 42, y + 33, 1, 12, '#6b4a2f');
    R(c, x + 39, y + 38, 4, 0.5, '#6b4a2f');
}

function plot(c: Ctx, x: number, y: number, type: IssueType): void {
    R(c, x + 6, y + 30, 36, 15, '#9b7148');
    for (let i = 0; i < 4; i++) R(c, x + 8, y + 33 + i * 3, 32, 1, '#82603c');
    const bp = 'rgba(228,242,255,.95)';
    if (type === 'spike') {
        for (let k = 0; k < 17; k += 2) {
            const hw = 1 + k * 1.25;
            R(c, x + 24 - hw, y + 12 + k * 2, 1, 1, bp);
            R(c, x + 23 + hw, y + 12 + k * 2, 1, 1, bp);
        }
        for (let i = 0; i < 40; i += 3) R(c, x + 4 + i, y + 45, 1, 1, bp);
    } else {
        for (let i = 0; i < 34; i += 3) {
            R(c, x + 7 + i, y + 22, 1, 1, bp);
            R(c, x + 7 + i, y + 45, 1, 1, bp);
        }
        for (let i = 0; i < 24; i += 3) {
            R(c, x + 7, y + 22 + i, 1, 1, bp);
            R(c, x + 40, y + 22 + i, 1, 1, bp);
        }
        for (let k = 0; k < 9; k += 2) {
            const hw = 3 + k * 2.6;
            R(c, x + 24 - hw, y + 6 + k * 2, 1, 1, bp);
            R(c, x + 23 + hw, y + 6 + k * 2, 1, 1, bp);
        }
    }
    // Stakes with string around the plot, a pile of planks and a few bricks.
    const stake = '#c8925f';
    for (const [sx, sy] of [
        [6, 29],
        [41, 29],
        [6, 45],
        [41, 45],
    ] as const) {
        R(c, x + sx, y + sy - 2, 1, 3, stake);
        R(c, x + sx, y + sy - 2, 1, 0.5, '#e0602c');
    }
    R(c, x + 7, y + 27.5, 34, 0.5, 'rgba(240,120,50,.8)');
    R(c, x + 6.5, y + 28, 0.5, 17, 'rgba(240,120,50,.8)');
    R(c, x + 41.5, y + 28, 0.5, 17, 'rgba(240,120,50,.8)');
    R(c, x + 30, y + 40, 9, 1.5, '#c08a55');
    R(c, x + 31, y + 38.5, 8, 1.5, '#d39d66');
    R(c, x + 30, y + 40, 9, 0.5, '#e0b07a');
    R(c, x + 11, y + 41, 3, 1.5, '#b24e37');
    R(c, x + 14.5, y + 41, 3, 1.5, '#c0573e');
    R(c, x + 12.5, y + 39.5, 3, 1.5, '#a84a34');
    // The sign with the blueprint.
    R(c, x + 2, y + 30, 2, 14, '#7a5434');
    R(c, x - 2, y + 25, 10, 7, '#d9b27a');
    R(c, x - 2, y + 25, 10, 0.5, '#ecd0a0');
    R(c, x - 2, y + 31, 10, 1, '#a9824f');
    R(c, x + 1, y + 27, 4, 3, TYPE_COLOR[type]);
    R(c, x - 1, y + 26.5, 1.5, 0.5, '#8a6040');
    R(c, x + 5.5, y + 28, 1.5, 0.5, '#8a6040');
    R(c, x + 5.5, y + 29.5, 1, 0.5, '#8a6040');
}

export interface PersonOptions {
    step?: number | boolean;
    clip?: boolean;
    hammer?: boolean;
    /** Brushing an animal on the right: how far along its back the brush is, 0 to 1. */
    brush?: number;
    /** A helper's backpack: how full its memory is (ADR 0030). */
    pack?: 'light' | 'heavy' | 'full';
    /** Sweat drops beside its head, at this time in seconds: its backpack is full. */
    sweat?: number;
    /** Waving with its right arm raised: 0 or 1, the hand to one side or the other. */
    wave?: number;
}

// Blue, yellow, red: they stand out against the grass and the helper's orange coat.
const PACK = {
    light: { color: '#4f8fd0', flap: '#2f5f99', top: 4.5, side: 1.5 },
    heavy: { color: '#f0c040', flap: '#b8891c', top: 3, side: 2 },
    full: { color: '#d23b2b', flap: '#962619', top: 0.5, side: 2.5 },
} as const;

/** The backpack behind a helper, seen from the front: it shows beside and above it, the bigger the fuller. */
function backpack(c: Ctx, x: number, y: number, size: keyof typeof PACK): void {
    const p = PACK[size];
    const left = x - p.side;
    const width = 7 + 2 * p.side;
    R(c, left - 0.5, y + p.top - 0.5, width + 1, 10 - p.top, '#2a2233');
    R(c, left, y + p.top, width, 9 - p.top, p.color);
    R(c, left, y + p.top, width, 1, p.flap);
    // A full one has a bedroll on top, sticking out on both sides of the hat.
    if (size === 'full') {
        R(c, x - 3.5, y - 1.5, 14, 2.5, '#2a2233');
        R(c, x - 3, y - 1, 13, 1.5, '#c9a46a');
        R(c, x - 3, y - 1, 13, 0.5, '#e2c48c');
    }
}
export function person(c: Ctx, x: number, y: number, body: string, hat: string, opt: PersonOptions = {}): void {
    x = Math.round(x) - 3;
    y = Math.round(y);
    R(c, x, y + 11, 7, 1, 'rgba(0,0,0,.22)');
    if (opt.pack) backpack(c, x, y, opt.pack);
    // Hat with a brim, hair under it, a face with shining eyes and a blush.
    R(c, x + 1, y, 5, 2, hat);
    R(c, x + 1.5, y, 2, 0.5, 'rgba(255,255,255,.3)');
    R(c, x + 0.5, y + 1.5, 6, 0.5, 'rgba(0,0,0,.3)');
    R(c, x + 1, y + 2, 5, 3, '#f1c9a0');
    R(c, x + 1, y + 2, 5, 0.5, '#6b4a2f');
    R(c, x + 5.5, y + 2, 0.5, 3, '#ddb08a');
    R(c, x + 2, y + 3, 1, 1, '#2a2233');
    R(c, x + 4, y + 3, 1, 1, '#2a2233');
    R(c, x + 2, y + 3, 0.5, 0.5, '#ffffff');
    R(c, x + 4, y + 3, 0.5, 0.5, '#ffffff');
    R(c, x + 1.5, y + 4, 0.5, 0.5, '#e8a090');
    R(c, x + 5, y + 4, 0.5, 0.5, '#e8a090');
    // Clothes with a collar, shade on the right, arms and hands.
    R(c, x, y + 5, 7, 4, body);
    R(c, x + 2, y + 5, 3, 0.5, 'rgba(255,255,255,.35)');
    R(c, x + 5.5, y + 5, 1.5, 4, 'rgba(0,0,0,.18)');
    R(c, x, y + 8.5, 7, 0.5, 'rgba(0,0,0,.25)');
    R(c, x - 0.5, y + 5.5, 1, 3, body);
    R(c, x - 0.5, y + 8.5, 1, 1, '#f1c9a0');
    if (opt.wave === undefined) {
        R(c, x + 6.5, y + 5.5, 1, 3, body);
        R(c, x + 6.5, y + 8.5, 1, 1, '#f1c9a0');
    } else if (opt.wave) {
        // The arm up beside its head, the hand tipped out.
        R(c, x + 7, y + 4, 1, 2.5, body);
        R(c, x + 7.5, y + 2, 1, 2.5, body);
        R(c, x + 8, y + 0.5, 1.5, 1.5, '#f1c9a0');
    } else {
        // The arm straight up, the hand above its shoulder.
        R(c, x + 6.5, y + 2, 1, 4.5, body);
        R(c, x + 6.5, y + 0.5, 1.5, 1.5, '#f1c9a0');
    }
    if (opt.pack) {
        // The straps over its shoulders.
        R(c, x + 1, y + 5, 0.75, 3.5, 'rgba(40,30,30,.55)');
        R(c, x + 5.25, y + 5, 0.75, 3.5, 'rgba(40,30,30,.55)');
    }
    if (opt.sweat !== undefined) {
        // Two drops that run down beside its head, one after the other.
        for (const [dx, phase] of [
            [-4.5, 0],
            [10, 0.5],
        ] as const) {
            const f = (opt.sweat * 1.1 + phase) % 1;
            const a = (1 - f * 0.7).toFixed(2);
            R(c, x + dx, y + 1 + f * 4, 1.5, 2, `rgba(90,170,235,${a})`);
            R(c, x + dx + 0.25, y + 0.5 + f * 4, 1, 0.75, `rgba(225,242,255,${a})`);
        }
    }
    const step = opt.step ? 1 : 0;
    R(c, x + 1, y + 9, 2, 2 - step, '#3a3346');
    R(c, x + 4, y + 9, 2, 1 + step, '#3a3346');
    R(c, x + 1, y + 10.5 - step, 2, 0.5, '#1d1a24');
    R(c, x + 4, y + 9.5 + step, 2, 0.5, '#1d1a24');
    if (opt.clip) {
        R(c, x + 6, y + 5, 3, 4, '#d9b27a');
        R(c, x + 7, y + 6, 1, 2, '#ffffff');
    }
    if (opt.hammer !== undefined) {
        const up = opt.hammer;
        R(c, x + 7, y + (up ? 1 : 5), 1, 4, '#8a6040');
        R(c, x + 6, y + (up ? 0 : 4), 3, 2, '#9aa0ab');
    }
    if (opt.brush !== undefined) {
        // The arm reaches out; the brush goes back and forth along the animal's back.
        const bx = x + 8 + Math.round(opt.brush * 7);
        R(c, x + 6.5, y + 3.5, 1, 2, body);
        R(c, x + 6.5, y + 3, bx - x - 6, 1, body);
        R(c, bx, y + 2.5, 1, 1, '#f1c9a0');
        R(c, bx + 1, y + 1.5, 4, 1.5, '#8a6040');
        R(c, bx + 1, y + 3, 4, 1, '#f3e2b8');
    }
}

/** A few loose hairs and a sparkle over an animal that is being brushed. */
export function brushFx(c: Ctx, x: number, y: number, t: number): void {
    const p = (t * 1.5) % 1;
    R(c, x + 6 + p * 4, y - 2 - p * 6, 1, 1, `rgba(240,225,190,${1 - p})`);
    R(c, x + 10 - p * 3, y - 1 - p * 5, 1, 1, `rgba(240,225,190,${1 - p})`);
    if (Math.floor(t * 2) % 3 === 0) {
        R(c, x + 13, y - 5, 1, 3, '#fff6c0');
        R(c, x + 12, y - 4, 3, 1, '#fff6c0');
    }
}

function beetle(c: Ctx, x: number, y: number, t: number): void {
    const bx = x + 24 + Math.cos(t * 2.3) * 16,
        by = y + 15 + Math.sin(t * 3.1) * 7;
    R(c, bx, by, 3, 2, '#2a1f2e');
    R(c, bx + 3, by, 1, 1, '#2a1f2e');
    if (Math.floor(t * 12) % 2) R(c, bx, by - 1, 2, 1, 'rgba(255,255,255,.85)');
}

/** `tester`: in Testing, whether the tester walks in front of it; not while it still has to be asked (ADR 0036). */
export function drawBuilding(c: Ctx, x: number, y: number, type: IssueType, stage: Stage, t: number, L: Lights, tester = true): void {
    if (stage === 'todo') {
        plot(c, x, y, type);
        return;
    }
    if (type === 'spike') tent(c, x, y, stage, t, L);
    else house(c, x, y, type, stage, L);
    if (type === 'bug' && stage !== 'done') beetle(c, x, y, t);
    if (stage === 'review') {
        R(c, x + 40, y + 40, 6, 6, '#c4cbd4');
        R(c, x + 40, y + 40, 6, 2, '#f0c040');
        R(c, x + 44, y + 35, 1, 5, '#8a6040');
        [
            [12, 24],
            [34, 41],
            [17, 40],
        ].forEach(([dx, dy], i) => {
            if (Math.sin(t * 3.2 + i * 2.1) > 0.4) {
                R(c, x + dx, y + dy - 1, 1, 3, '#ffffff');
                R(c, x + dx - 1, y + dy, 3, 1, '#ffffff');
            }
        });
    } else if (stage === 'acc' && tester) {
        person(c, x + 24 + Math.sin(t * 0.8) * 15, y + 36, '#3c5fa8', '#2a3550', { clip: true, step: Math.floor(t * 4) % 2 });
    } else if (stage === 'staging') {
        // Wrapped up like a present, waiting to be handed over in the next release.
        const ribbon = '#d23b2b',
            shade = '#a82a20';
        R(c, x + 7, y + 37, 34, 3, ribbon);
        R(c, x + 7, y + 39, 34, 1, shade);
        R(c, x + 13, y + 22, 3, 24, ribbon);
        R(c, x + 15, y + 22, 1, 24, shade);
        R(c, x + 9, y + 33, 4, 3, ribbon);
        R(c, x + 16, y + 33, 4, 3, ribbon);
        R(c, x + 13, y + 34, 3, 3, shade);
        R(c, x + 38, y + 41, 8, 5, '#c08a55');
        R(c, x + 38, y + 43, 8, 1, '#8a5a3b');
        R(c, x + 41, y + 41, 1, 5, ribbon);
    } else if (stage === 'done') {
        const fl = ['#f3e27a', '#f4a9bd', '#ffffff'];
        for (let i = 0; i < 6; i++) {
            R(c, x + 8 + i * 6, y + 46, 1, 2, '#3e7a37');
            R(c, x + 7 + i * 6, y + 44, 3, 2, fl[i % 3]);
        }
        if (type !== 'spike')
            for (let i = 0; i < 3; i++) {
                const p = (t * 0.35 + i / 3) % 1,
                    s = 2 + Math.round(p * 3);
                R(c, x + 33 - p * 3, y + 4 - p * 16, s, s, `rgba(236,236,242,${((1 - p) * 0.85).toFixed(2)})`);
            }
    }
}

// ---------- private projects ----------

// A windmill: a stone tower with a red cap and sails that turn.
function windmill(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 8, y + 45, 34, 3, 'rgba(0,0,0,.18)');
    for (let row = 0; row < 28; row++) {
        const half = 7 + Math.floor(row / 7);
        R(c, x + 24 - half, y + 18 + row, half, 1, '#ded2b6');
        R(c, x + 24, y + 18 + row, half, 1, '#bfb092');
        if (row % 5 === 4) R(c, x + 24 - half, y + 18 + row, half * 2, 1, '#c9ba9b');
    }
    R(c, x + 16, y + 13, 16, 6, '#b24e37');
    R(c, x + 24, y + 13, 8, 6, '#8f3b2a');
    R(c, x + 18, y + 11, 12, 2, '#c8644a');
    R(c, x + 21, y + 38, 6, 8, '#6b4128');
    R(c, x + 25, y + 42, 1, 1, '#e7c35a');
    R(c, x + 22, y + 26, 4, 5, '#7a4e31');
    R(c, x + 23, y + 27, 2, 3, '#ffd77a');
    if (L) L.push([x + 23, y + 27, 2, 3]);
    // Four sails around the hub; one turn every five seconds or so.
    const cx = x + 24,
        cy = y + 17;
    for (let blade = 0; blade < 4; blade++) {
        const a = t * 1.2 + (blade * Math.PI) / 2;
        const dx = Math.cos(a),
            dy = Math.sin(a);
        for (let r = 3; r < 19; r++) {
            R(c, cx + dx * r, cy + dy * r, 1, 1, '#6b4a2f');
            if (r > 6) R(c, cx + dx * r - dy * 2, cy + dy * r + dx * 2, 2, 2, '#efe7d2');
        }
    }
    R(c, cx - 1, cy - 1, 3, 3, '#3b3b46');
}

// A workshop: a plank shed with a slate roof, big doors, an anvil and a smoking chimney.
function workshop(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 4, y + 45, 42, 3, 'rgba(0,0,0,.18)');
    R(c, x + 34, y + 8, 5, 12, '#8a5644');
    R(c, x + 37, y + 8, 2, 12, '#6e4234');
    for (let i = 0; i < 3; i++) {
        const p = (t * 0.4 + i / 3) % 1,
            size = 2 + Math.round(p * 3);
        R(c, x + 36 - p * 4, y + 5 - p * 14, size, size, `rgba(210,210,218,${((1 - p) * 0.8).toFixed(2)})`);
    }
    R(c, x + 5, y + 24, 38, 22, '#a8754a');
    for (let i = 0; i < 38; i += 5) R(c, x + 5 + i, y + 24, 1, 22, '#8f6039');
    R(c, x + 36, y + 24, 7, 22, 'rgba(60,30,10,.18)');
    for (let k = 0; k < 7; k++) {
        const hw = 6 + k * 3.2;
        R(c, x + 24 - hw, y + 11 + k * 2, hw, 2, '#6f7584');
        R(c, x + 24, y + 11 + k * 2, hw, 2, '#555a68');
    }
    R(c, x + 2, y + 24, 44, 2, '#444856');
    R(c, x + 13, y + 30, 16, 16, '#5a3520');
    R(c, x + 14, y + 31, 7, 15, '#7d4d30');
    R(c, x + 22, y + 31, 6, 15, '#6b4128');
    for (let i = 0; i < 6; i++) {
        R(c, x + 15 + i, y + 32 + i * 2, 1, 2, '#9a6b3f');
        R(c, x + 27 - i, y + 32 + i * 2, 1, 2, '#9a6b3f');
    }
    win(c, x + 33, y + 30, L);
    R(c, x + 4, y + 41, 8, 2, '#3a3346');
    R(c, x + 6, y + 43, 4, 3, '#3a3346');
    R(c, x + 3, y + 40, 3, 1, '#5b5566');
}

// A treehouse: a cabin on a platform in a big tree, with a rope ladder.
function treehouse(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 8, y + 45, 34, 3, 'rgba(0,0,0,.2)');
    R(c, x + 20, y + 22, 9, 24, '#6b4a2f');
    R(c, x + 20, y + 22, 2, 24, '#8a6040');
    R(c, x + 17, y + 44, 15, 2, '#5a3d26');
    const sway = Math.round(Math.sin(t * 0.7));
    R(c, x + 6 + sway, y + 6, 36, 16, '#2f6a2c');
    R(c, x + 10 + sway, y + 1, 28, 24, '#2f6a2c');
    R(c, x + 4 + sway, y + 10, 40, 9, '#2f6a2c');
    R(c, x + 7 + sway, y + 6, 33, 13, '#3e7a37');
    R(c, x + 11 + sway, y + 2, 25, 19, '#3e7a37');
    R(c, x + 12 + sway, y + 3, 10, 4, '#55974a');
    R(c, x + 30 + sway, y + 8, 6, 3, '#55974a');
    R(c, x + 9, y + 29, 30, 2, '#8a6040');
    R(c, x + 9, y + 31, 30, 1, '#5a3d26');
    R(c, x + 10, y + 31, 1, 4, '#5a3d26');
    R(c, x + 37, y + 31, 1, 4, '#5a3d26');
    R(c, x + 13, y + 19, 21, 10, '#c08a55');
    for (let i = 0; i < 21; i += 4) R(c, x + 13 + i, y + 19, 1, 10, '#a8754a');
    for (let k = 0; k < 5; k++) {
        const hw = 3 + k * 2.6;
        R(c, x + 23.5 - hw, y + 10 + k * 2, hw * 2, 2, k % 2 ? '#b24e37' : '#c0573e');
    }
    R(c, x + 16, y + 22, 5, 5, '#7a4e31');
    R(c, x + 17, y + 23, 3, 3, '#ffd77a');
    if (L) L.push([x + 17, y + 23, 3, 3]);
    R(c, x + 26, y + 21, 5, 8, '#6b4128');
    for (let ly = 32; ly < 46; ly++) {
        R(c, x + 31, y + ly, 1, 1, '#c9a46a');
        R(c, x + 35, y + ly, 1, 1, '#c9a46a');
        if (ly % 3 === 0) R(c, x + 31, y + ly, 5, 1, '#a8824f');
    }
}

// The lighthouse on its rock in the sea: its lamp burns while the VPN to acc is on, and sweeps a beam.
export function lighthouse(c: Ctx, x: number, y: number, t: number, L: Lights, lit = true): void {
    // The rock with foam around it.
    const foam = Math.sin(t * 1.6) > 0 ? 0 : 1;
    R(c, x + 6 - foam, y + 43, 36 + foam * 2, 4, 'rgba(255,255,255,.55)');
    R(c, x + 8, y + 40, 32, 6, '#7d8478');
    R(c, x + 10, y + 38, 28, 3, '#8e9886');
    R(c, x + 12, y + 38, 8, 1, '#a3ab9a');
    R(c, x + 30, y + 41, 8, 3, '#6a7166');
    R(c, x + 4, y + 44, 5, 2, '#7d8478');
    R(c, x + 40, y + 43, 4, 2, '#6a7166');
    // The tower, red and white, wider at the foot.
    for (let row = 0; row < 26; row++) {
        const half = 4 + Math.floor(row / 7);
        const stripe = Math.floor(row / 6) % 2 === 0;
        R(c, x + 24 - half, y + 13 + row, half, 1, stripe ? '#f4efe2' : '#c94a35');
        R(c, x + 24, y + 13 + row, half, 1, stripe ? '#d8d0bd' : '#a23a29');
    }
    R(c, x + 22, y + 33, 4, 6, '#4a2c1a');
    R(c, x + 23, y + 22, 2, 3, lit ? '#ffd77a' : '#4f5d68');
    if (lit && L) L.push([x + 23, y + 22, 2, 3]);
    // Gallery, lamp room and cap.
    R(c, x + 16, y + 11, 16, 2, '#3b3b46');
    R(c, x + 17, y + 10, 1, 1, '#3b3b46');
    R(c, x + 30, y + 10, 1, 1, '#3b3b46');
    R(c, x + 19, y + 4, 10, 7, '#3b3b46');
    R(c, x + 20, y + 5, 8, 5, lit ? '#ffd77a' : '#5a6470');
    if (!lit) R(c, x + 21, y + 6, 2, 2, '#77818c');
    R(c, x + 23, y + 5, 1, 5, '#3b3b46');
    R(c, x + 20, y + 1, 8, 3, '#c94a35');
    R(c, x + 23, y - 1, 2, 2, '#3b3b46');
    if (!lit) return;
    if (L) L.push([x + 20, y + 5, 8, 5]);
    // The beam sweeps from side to side.
    const sweep = Math.sin(t * 1.5);
    const len = Math.round(Math.abs(sweep) * 22);
    if (len > 1) {
        R(c, sweep > 0 ? x + 28 : x + 20 - len, y + 6, len, 3, 'rgba(255,230,140,.45)');
        R(c, sweep > 0 ? x + 28 + len * 0.5 : x + 20 - len, y + 5, len * 0.5, 5, 'rgba(255,230,140,.2)');
    }
}

/** Mist drifting over the island while the VPN is off: you cannot see across. */
export function mist(c: Ctx, x: number, y: number, w: number, h: number, t: number): void {
    R(c, x, y, w, h, 'rgba(225,230,238,.42)');
    for (let i = 0; i < 9; i++) {
        const bx = x + ((((i * 97 + t * 6 * (i % 2 ? 1 : -1)) % w) + w) % w);
        const by = y + ((i * 53) % h);
        R(c, bx - 30, by, 60, 10, 'rgba(240,243,248,.35)');
        R(c, bx - 18, by - 5, 36, 6, 'rgba(240,243,248,.28)');
    }
}

// A Victorian house: tall and lilac, a front gable with lace trim, a turret with a pointed roof and a porch.
function victorian(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 3, y + 45, 42, 3, 'rgba(0,0,0,.18)');
    // Chimney with a thin curl of smoke.
    R(c, x + 9, y + 6, 4, 10, '#9a4a3a');
    R(c, x + 8, y + 5, 6, 2, '#7a3a2e');
    const p = (t * 0.35) % 1;
    R(c, x + 10 - p * 3, y + 2 - p * 9, 2, 2, `rgba(210,210,218,${((1 - p) * 0.7).toFixed(2)})`);
    // Main body: painted siding, shade on the right.
    R(c, x + 5, y + 20, 27, 25, '#a48cc0');
    for (let row = 22; row < 45; row += 3) R(c, x + 5, y + row, 27, 1, '#9178ad');
    R(c, x + 27, y + 20, 5, 25, 'rgba(40,20,60,.16)');
    // Steep front gable with white lace along the edge and a round window.
    for (let k = 0; k < 14; k++) {
        const hw = 1.5 + k * 1.05;
        R(c, x + 18.5 - hw, y + 6 + k, hw, 1, '#4a4458');
        R(c, x + 18.5, y + 6 + k, hw, 1, '#3a3546');
        R(c, x + 18.5 - hw - 1, y + 6 + k, 1, 1, '#f4efe2');
        R(c, x + 18.5 + hw, y + 6 + k, 1, 1, '#f4efe2');
    }
    for (let i = 0; i < 6; i++) R(c, x + 15.5 + i, y + 9 + Math.abs(i - 2.5), 1, 1, '#a48cc0');
    R(c, x + 16, y + 12, 5, 5, '#f4efe2');
    R(c, x + 17, y + 13, 3, 3, '#9fd0ea');
    if (L) L.push([x + 17, y + 13, 3, 3]);
    R(c, x + 2, y + 19, 32, 2, '#f4efe2');
    for (let i = 0; i < 32; i += 3) R(c, x + 3 + i, y + 21, 1, 1, '#f4efe2');
    // Turret on the right: a round tower with a pointed slate roof and a finial.
    R(c, x + 31, y + 16, 12, 29, '#b8a2d0');
    for (let row = 18; row < 45; row += 3) R(c, x + 31, y + row, 12, 1, '#a48cc0');
    R(c, x + 39, y + 16, 4, 29, 'rgba(40,20,60,.18)');
    for (let k = 0; k < 14; k++) {
        const hw = 0.5 + k * 0.48;
        R(c, x + 37 - hw, y + 2 + k, hw, 1, '#4a4458');
        R(c, x + 37, y + 2 + k, hw, 1, '#3a3546');
    }
    R(c, x + 30, y + 15, 14, 2, '#f4efe2');
    R(c, x + 36.5, y - 1, 1, 3, '#d8a630');
    for (const wy of [20, 30]) {
        R(c, x + 34, y + wy, 6, 7, '#f4efe2');
        R(c, x + 35, y + wy + 1, 4, 5, '#9fd0ea');
        R(c, x + 36.5, y + wy + 1, 1, 5, '#f4efe2');
        if (L) L.push([x + 35, y + wy + 1, 4, 5]);
    }
    // Tall windows in white frames on the main body.
    R(c, x + 7, y + 23, 6, 9, '#f4efe2');
    R(c, x + 8, y + 24, 4, 7, '#9fd0ea');
    R(c, x + 8, y + 27, 4, 1, '#f4efe2');
    R(c, x + 6, y + 22, 8, 1, '#f4efe2');
    if (L) L.push([x + 8, y + 24, 4, 7]);
    R(c, x + 23, y + 23, 6, 9, '#f4efe2');
    R(c, x + 24, y + 24, 4, 7, '#9fd0ea');
    R(c, x + 24, y + 27, 4, 1, '#f4efe2');
    R(c, x + 22, y + 22, 8, 1, '#f4efe2');
    if (L) L.push([x + 24, y + 24, 4, 7]);
    // The porch: a roof on white posts, spindles, and a red door with a lit transom.
    R(c, x + 3, y + 34, 30, 2, '#4a4458');
    R(c, x + 3, y + 36, 30, 1, '#f4efe2');
    R(c, x + 15, y + 37, 7, 8, '#7a2a3a');
    R(c, x + 15, y + 37, 7, 1, '#9fd0ea');
    R(c, x + 20, y + 41, 1, 1, '#e7c35a');
    for (let i = 0; i < 31; i += 6) R(c, x + 3 + i, y + 37, 1.5, 8, '#f4efe2');
    R(c, x + 3, y + 41, 12, 1, '#f4efe2');
    R(c, x + 22, y + 41, 11, 1, '#f4efe2');
    for (let i = 0; i < 12; i += 2) R(c, x + 4 + i, y + 41, 0.5, 3, '#f4efe2');
    for (let i = 0; i < 11; i += 2) R(c, x + 23 + i, y + 41, 0.5, 3, '#f4efe2');
    R(c, x + 2, y + 44, 33, 2, '#8a7a66');
    R(c, x + 15, y + 46, 7, 1, '#b9ad97');
}

// A Gothic chapel: grey stone, a steep roof, a rose window of stained glass and a spire with a bell.
function chapel(c: Ctx, x: number, y: number, t: number, L: Lights): void {
    R(c, x + 3, y + 45, 42, 3, 'rgba(0,0,0,.2)');
    const stone = '#b8ad9a',
        dark = '#9d917c',
        slate = '#4a4458';
    // The nave's gable end, facing you.
    R(c, x + 5, y + 24, 28, 21, stone);
    for (let row = 26; row < 45; row += 4) for (let i = (row / 4) % 2 ? 0 : 3; i < 28; i += 6) R(c, x + 5 + i, y + row, 0.5, 4, dark);
    for (let row = 26; row < 45; row += 4) R(c, x + 5, y + row, 28, 0.5, dark);
    for (let k = 0; k < 16; k++) {
        const hw = 1 + k * 0.95;
        R(c, x + 19 - hw, y + 8 + k, hw * 2, 1, stone);
        R(c, x + 19 - hw - 1.5, y + 8 + k, 1.5, 1, slate);
        R(c, x + 19 + hw, y + 8 + k, 1.5, 1, '#3a3546');
    }
    R(c, x + 18, y + 4, 2, 5, '#5a5048');
    R(c, x + 16.5, y + 5.5, 5, 1.5, '#5a5048');
    // Buttresses.
    for (const bx of [4, 31]) {
        R(c, x + bx, y + 28, 3, 17, dark);
        R(c, x + bx, y + 27, 3, 1, '#d6cdb9');
    }
    // Rose window: a ring of coloured glass that glows at night.
    const glass = ['#d23b2b', '#3d86c6', '#f3c22c', '#4b9a46', '#8a5ac8', '#3d86c6', '#f3c22c', '#d23b2b'];
    R(c, x + 14, y + 15, 10, 10, '#5a5048');
    R(c, x + 15, y + 14, 8, 12, '#5a5048');
    R(c, x + 13, y + 16, 12, 8, '#5a5048');
    glass.forEach((col, i) => {
        const a = (i / glass.length) * Math.PI * 2;
        R(c, x + 18.5 + Math.cos(a) * 3.4, y + 19.5 + Math.sin(a) * 3.4, 1.5, 1.5, col);
    });
    R(c, x + 18, y + 19, 2, 2, '#f3c22c');
    if (L) L.push([x + 15, y + 16, 8, 8]);
    // Pointed lancet windows and the arched door.
    const lancet = (lx: number, ly: number, w: number, h: number, fill: string): void => {
        R(c, x + lx, y + ly + 2, w, h - 2, fill);
        R(c, x + lx + 0.5, y + ly + 1, w - 1, 1, fill);
        R(c, x + lx + w / 2 - 0.5, y + ly, 1, 1, fill);
    };
    lancet(8, 28, 4, 10, '#5a5048');
    lancet(8.5, 29, 3, 8.5, '#3d6fa8');
    R(c, x + 9.5, y + 33, 1, 1, '#d23b2b');
    lancet(26, 28, 4, 10, '#5a5048');
    lancet(26.5, 29, 3, 8.5, '#3d6fa8');
    R(c, x + 27.5, y + 33, 1, 1, '#f3c22c');
    if (L) L.push([x + 9, y + 31, 2, 6], [x + 27, y + 31, 2, 6]);
    lancet(15, 33, 8, 12, '#5a5048');
    lancet(16, 34, 6, 11, '#6b4128');
    R(c, x + 18.5, y + 37, 1, 8, '#4a2c1a');
    R(c, x + 20, y + 40, 1, 1, '#e7c35a');
    // The spire on the right: a stone tower, a belfry with a swinging bell, a slate needle and a cross.
    R(c, x + 33, y + 20, 11, 25, stone);
    R(c, x + 40, y + 20, 4, 25, dark);
    for (let row = 22; row < 45; row += 4) R(c, x + 33, y + row, 11, 0.5, dark);
    R(c, x + 35, y + 23, 6, 7, '#2a2233');
    R(c, x + 35.5, y + 22, 5, 1, '#2a2233');
    const swing = Math.round(Math.sin(t * 1.2) * 0.6);
    R(c, x + 36.5 + swing, y + 25, 3, 3, '#d8a630');
    R(c, x + 36 + swing, y + 27.5, 4, 1, '#c08f22');
    R(c, x + 32, y + 19, 13, 2, '#d6cdb9');
    for (let k = 0; k < 18; k++) {
        const hw = 0.5 + k * 0.33;
        R(c, x + 38.5 - hw, y + 1 + k, hw, 1, slate);
        R(c, x + 38.5, y + 1 + k, hw, 1, '#3a3546');
    }
    R(c, x + 38, y - 4, 1, 5, '#d8a630');
    R(c, x + 36.5, y - 3, 4, 1, '#d8a630');
    R(c, x + 35, y + 39, 3, 6, '#6b4128');
    R(c, x + 35.5, y + 38, 2, 1, '#6b4128');
    // A path of flagstones to the door.
    R(c, x + 16, y + 45, 6, 1.5, '#a89a86');
}

/** A small sign above a reviewer's head: what they make of your pull request. */
export function reviewBadge(c: Ctx, x: number, y: number, state: 'requested' | 'approved' | 'changesRequested' | 'commented'): void {
    R(c, x - 1, y - 1, 7, 7, '#2a2233');
    R(c, x, y, 5, 5, '#ffffff');
    if (state === 'approved') {
        R(c, x, y + 2, 1, 1, '#4b9a46');
        R(c, x + 1, y + 3, 1, 1, '#4b9a46');
        R(c, x + 2, y + 2, 1, 1, '#4b9a46');
        R(c, x + 3, y + 1, 1, 1, '#4b9a46');
        R(c, x + 4, y, 1, 1, '#4b9a46');
    } else if (state === 'changesRequested') {
        R(c, x + 2, y, 1, 3, '#e08a1e');
        R(c, x + 2, y + 4, 1, 1, '#e08a1e');
    } else if (state === 'commented') {
        R(c, x, y + 2, 1, 1, '#2a2233');
        R(c, x + 2, y + 2, 1, 1, '#2a2233');
        R(c, x + 4, y + 2, 1, 1, '#2a2233');
    } else {
        // An hourglass: they were asked and you wait for them.
        R(c, x, y, 5, 1, '#8a6040');
        R(c, x + 1, y + 1, 3, 1, '#e2c060');
        R(c, x + 2, y + 2, 1, 1, '#e2c060');
        R(c, x + 1, y + 3, 3, 1, '#e2c060');
        R(c, x, y + 4, 5, 1, '#8a6040');
    }
}

// ---------- the acc island ----------

/** The colour of an acceptance app's pennant, by its place in ACC_APPS. */
export const APP_COLORS = ['#3d86c6', '#e08a1e', '#4b9a46', '#8a6fd1', '#c94a35'];

/** The pennant colour of an app, by its place among the apps. */
export const appColor = (apps: string[], app: string): string => APP_COLORS[apps.indexOf(app) % APP_COLORS.length] ?? '#8e9886';

/** The awning of each kind of booth: its stripe, the stripe between, and the dark edge on top. */
const AWNINGS: Record<BoothLook, [string, string, string]> = {
    fruit: ['#d23b2b', '#f4efe2', '#a82a20'],
    bread: ['#a8683a', '#f2dfb8', '#7a4a28'],
    flowers: ['#e27aa8', '#f8eef2', '#b0507e'],
    fish: ['#3d78b8', '#eef4f8', '#2a5688'],
    pottery: ['#c9703e', '#f4e6cf', '#94502a'],
    cheese: ['#e8b830', '#fbf3d6', '#b88a18'],
    toys: ['#7a5ab8', '#f6d04a', '#563e8a'],
    lemonade: ['#4b9a46', '#f2f6e6', '#357032'],
};

/** What lies on the counter of each kind of booth, between x + 5 and x + 27, standing on y + 18. */
function goods(c: Ctx, x: number, y: number, look: BoothLook): void {
    const b = y + 18;
    switch (look) {
        case 'fruit':
            // Oranges, apples and a bunch of grapes.
            [6, 9, 12].forEach(i => R(c, x + i, b - 3, 3, 3, '#e8902a'));
            [15, 18].forEach(i => R(c, x + i, b - 3, 3, 3, '#c83a2e'));
            R(c, x + 16.5, b - 5, 3, 2, '#c83a2e');
            R(c, x + 22, b - 4, 4, 2, '#7a4aa0');
            R(c, x + 22.5, b - 2, 3, 2, '#7a4aa0');
            R(c, x + 23.5, b - 5, 1, 1, '#4b9a46');
            break;
        case 'bread':
            // Loaves with cuts on top, and a baguette leaning on the back.
            [6, 13, 20].forEach(i => {
                R(c, x + i, b - 3, 6, 3, '#c98a45');
                R(c, x + i + 1, b - 4, 4, 1, '#d9a060');
                R(c, x + i + 2, b - 3, 1, 1, '#f2d6a0');
                R(c, x + i + 4, b - 3, 1, 1, '#f2d6a0');
            });
            R(c, x + 25, b - 8, 2, 8, '#d9a060');
            break;
        case 'flowers':
            // Pots with a flower each, in different colours.
            ['#e04a6a', '#f2c230', '#8a6fd1', '#f08a3a'].forEach((petal, i) => {
                const px = x + 6 + i * 5;
                R(c, px, b - 3, 4, 3, '#b8643a');
                R(c, px + 1.5, b - 6, 1, 3, '#4b9a46');
                R(c, px + 0.5, b - 8, 3, 2, petal);
                R(c, px + 1.5, b - 7.5, 1, 1, '#fff2a0');
            });
            break;
        case 'fish':
            // Fish on a bed of ice.
            R(c, x + 5, b - 2, 22, 2, '#e8f4fa');
            [6, 13, 20].forEach((i, n) => {
                R(c, x + i, b - 4, 5, 2, n % 2 ? '#8aa0b0' : '#b0c0cc');
                R(c, x + i + 5, b - 5, 1, 4, n % 2 ? '#8aa0b0' : '#b0c0cc');
                R(c, x + i + 1, b - 4, 1, 1, '#2a2233');
            });
            break;
        case 'pottery':
            // A jar, a vase and a bowl.
            R(c, x + 6, b - 6, 5, 6, '#c9703e');
            R(c, x + 7, b - 7, 3, 1, '#94502a');
            R(c, x + 6, b - 4, 5, 1, '#f4e6cf');
            R(c, x + 14, b - 8, 3, 8, '#3d78b8');
            R(c, x + 13, b - 4, 5, 4, '#3d78b8');
            R(c, x + 14.5, b - 9, 2, 1, '#2a5688');
            R(c, x + 20, b - 3, 7, 3, '#e2c060');
            R(c, x + 21, b - 1, 5, 1, '#b8943a');
            break;
        case 'cheese':
            // Two wheels and a wedge.
            R(c, x + 6, b - 4, 7, 4, '#f2c440');
            R(c, x + 6, b - 4, 7, 1, '#f8d870');
            R(c, x + 14, b - 6, 6, 6, '#e8a830');
            R(c, x + 14, b - 6, 6, 1, '#f2c440');
            R(c, x + 21, b - 3, 5, 3, '#f8d870');
            R(c, x + 23, b - 2, 1, 1, '#e8a830');
            R(c, x + 8, b - 2, 1, 1, '#d8a020');
            break;
        case 'toys':
            // A ball, a teddy bear and a stack of blocks.
            R(c, x + 6, b - 4, 4, 4, '#d23b2b');
            R(c, x + 6, b - 3, 4, 1, '#f4efe2');
            R(c, x + 13, b - 5, 5, 5, '#a8754a');
            R(c, x + 13, b - 7, 2, 2, '#a8754a');
            R(c, x + 16, b - 7, 2, 2, '#a8754a');
            R(c, x + 14.5, b - 4, 2, 1, '#2a2233');
            R(c, x + 21, b - 3, 3, 3, '#3d86c6');
            R(c, x + 24, b - 3, 3, 3, '#4b9a46');
            R(c, x + 22.5, b - 6, 3, 3, '#f2c230');
            break;
        case 'lemonade':
            // A jug and glasses, with lemons.
            R(c, x + 6, b - 7, 5, 7, '#f6e88a');
            R(c, x + 6, b - 7, 5, 1, '#e0eef4');
            R(c, x + 11, b - 6, 1, 3, '#e0eef4');
            [14, 18].forEach(i => {
                R(c, x + i, b - 4, 3, 4, '#f6e88a');
                R(c, x + i, b - 4, 3, 1, '#e0eef4');
            });
            R(c, x + 22, b - 3, 3, 3, '#f2d030');
            R(c, x + 24, b - 3, 3, 3, '#f2d030');
            break;
    }
}

/**
 * A market booth for one issue on acceptance, 32 by 30 pixels; a pennant per app that runs there. Its
 * awning and goods only make the island varied.
 */
export function booth(c: Ctx, x: number, y: number, pennants: string[], t: number, broken = false, look: BoothLook = 'fruit'): void {
    const [stripe, between, edge] = AWNINGS[look];
    R(c, x + 1, y + 28, 30, 2, 'rgba(0,0,0,.18)');
    R(c, x + 2, y + 8, 2, 20, '#6b4a2f');
    R(c, x + 28, y + 8, 2, 20, '#6b4a2f');
    R(c, x + 1, y + 18, 30, 10, '#a8754a');
    R(c, x + 1, y + 18, 30, 2, '#c08a55');
    for (let i = 4; i < 30; i += 6) R(c, x + 1 + i, y + 20, 1, 8, '#8a5a3b');
    goods(c, x, y, look);
    for (let i = 0; i < 32; i += 4) {
        R(c, x + i, y + 4, 4, 6, (i / 4) % 2 ? between : stripe);
        R(c, x + i + 1, y + 10, 2, 1, (i / 4) % 2 ? between : stripe);
    }
    R(c, x, y + 3, 32, 1, edge);
    pennants.forEach((color, i) => {
        const px = x + 4 + i * 8,
            wave = Math.round(Math.sin(t * 4 + i));
        R(c, px, y - 4, 1, 7, '#5a3d26');
        R(c, px + 1, y - 4 + wave, 4, 2, color);
        R(c, px + 1, y - 2 + wave, 2, 1, color);
    });
    if (broken) {
        // An environment answers with a server error: the booth smokes and gets a warning sign.
        smoke(c, x + 20, y - 2, t);
        warningSign(c, x + 25, y + 12);
    }
}

/** Dark smoke rising from (x, y): something is broken. */
export function smoke(c: Ctx, x: number, y: number, t: number): void {
    for (let i = 0; i < 4; i++) {
        const p = (t * 0.5 + i / 4) % 1,
            size = 3 + Math.round(p * 5);
        R(c, x + Math.sin(t + i) * 3 - p * 4, y - p * 22, size, size, `rgba(70,70,78,${((1 - p) * 0.75).toFixed(2)})`);
    }
}

/** An 8 by 8 warning sign with an exclamation mark. */
export function warningSign(c: Ctx, x: number, y: number): void {
    R(c, x, y, 8, 8, '#d23b2b');
    R(c, x + 1, y + 1, 6, 6, '#f4efe2');
    R(c, x + 3, y + 2, 2, 3, '#d23b2b');
    R(c, x + 3, y + 6, 2, 1, '#d23b2b');
}

// ---------- a private project's live site ----------

/** A flagpole 30 pixels high from (x, y), with a waving flag: green when a deploy just went live, red when it failed, white while it runs. */
export function deployFlag(c: Ctx, x: number, y: number, kind: 'live' | 'failed' | 'running', t: number): void {
    R(c, x + 1, y + 29, 4, 1.5, 'rgba(0,0,0,.2)');
    R(c, x + 2, y, 1, 30, '#5a3d26');
    R(c, x + 1.5, y - 1, 2, 1.5, '#e2c060');
    const color = kind === 'live' ? '#4b9a46' : kind === 'failed' ? '#d23b2b' : '#f4efe2';
    // The flag of a running deploy goes up and down the pole.
    const top = kind === 'running' ? y + 1 + Math.round((Math.sin(t * 2) + 1) * 6) : y + 1;
    for (let i = 0; i < 4; i++) {
        const wave = Math.round(Math.sin(t * 5 - i * 0.9));
        R(c, x + 3 + i * 2, top + wave, 2, 5, color);
    }
    if (kind === 'failed') {
        R(c, x + 5, top + 1, 1, 1, '#f4efe2');
        R(c, x + 7, top + 3, 1, 1, '#f4efe2');
        R(c, x + 6, top + 2, 1, 1, '#f4efe2');
        R(c, x + 5, top + 3, 1, 1, '#f4efe2');
        R(c, x + 7, top + 1, 1, 1, '#f4efe2');
    }
}

/** Up to three crates by the door: commits that are not live yet (the panel says how many). */
export function crates(c: Ctx, x: number, y: number, n: number): void {
    const shown = Math.min(3, n);
    const spots: [number, number][] = [
        [0, 6],
        [8, 6],
        [4, 0],
    ];
    for (let i = 0; i < shown; i++) {
        const [dx, dy] = spots[i]!;
        R(c, x + dx, y + dy + 6, 8, 1, 'rgba(0,0,0,.2)');
        R(c, x + dx, y + dy, 7, 6, '#b98a4e');
        R(c, x + dx, y + dy, 7, 1, '#d4a868');
        R(c, x + dx, y + dy + 2.5, 7, 0.5, '#8a5a3b');
        R(c, x + dx + 6, y + dy, 1, 6, '#8a5a3b');
        R(c, x + dx + 1, y + dy + 1, 5, 4, 'rgba(138,90,59,.25)');
    }
}

/** A padlock sign on a post: amber when the certificate runs out soon, red when it ran out or is not trusted. */
export function lockSign(c: Ctx, x: number, y: number, kind: 'warn' | 'bad'): void {
    R(c, x + 4, y + 8, 1, 8, '#5a3d26');
    R(c, x, y, 9, 9, kind === 'bad' ? '#d23b2b' : '#e8a830');
    R(c, x + 1, y + 1, 7, 7, '#f4efe2');
    R(c, x + 3, y + 2, 3, 1, '#3a3346');
    R(c, x + 3, y + 2, 1, 2, '#3a3346');
    R(c, x + 5, y + 2, 1, 2, '#3a3346');
    R(c, x + 2, y + 4, 5, 3, kind === 'bad' ? '#d23b2b' : '#e8a830');
    R(c, x + 4, y + 5, 1, 1, '#3a3346');
}

/** A signpost that fell over in the grass: the name no longer points at the server. */
export function fallenSignpost(c: Ctx, x: number, y: number): void {
    R(c, x, y + 4, 16, 1.5, 'rgba(0,0,0,.18)');
    R(c, x, y + 2, 12, 2, '#6b4a2f');
    R(c, x + 9, y - 1, 8, 5, '#a8754a');
    R(c, x + 9, y - 1, 8, 1, '#c08a55');
    R(c, x + 17, y, 1, 3, '#a8754a');
    R(c, x + 10, y + 1, 5, 0.5, '#5a3d26');
    R(c, x + 10, y + 2.5, 4, 0.5, '#5a3d26');
}

/** A snail crawling back and forth by the door: the site answers, but slowly. */
export function snail(c: Ctx, x: number, y: number, t: number): void {
    const dx = Math.round((Math.sin(t * 0.4) + 1) * 4);
    const sx = x + dx;
    R(c, sx, y + 4, 9, 1, 'rgba(0,0,0,.15)');
    R(c, sx, y + 3, 9, 1.5, '#c9b48a');
    R(c, sx + 7, y + 1, 2, 2, '#c9b48a');
    R(c, sx + 7.5, y - 0.5, 0.5, 1.5, '#8a7a5a');
    R(c, sx + 8.5, y - 0.5, 0.5, 1.5, '#8a7a5a');
    R(c, sx + 1, y - 1, 5, 4, '#b06a3a');
    R(c, sx + 2, y, 3, 2, '#d48a4e');
    R(c, sx + 3, y + 0.5, 1, 1, '#8a4a2a');
}

/** The boat between the village and the island, bobbing on the water. */
export function boat(c: Ctx, x: number, y: number, t: number): void {
    const bob = Math.round(Math.sin(t * 2));
    y += bob;
    R(c, x + 2, y + 14, 26, 2, 'rgba(255,255,255,.35)');
    R(c, x + 2, y + 9, 26, 3, '#8a5a3b');
    R(c, x + 4, y + 12, 22, 2, '#6b4128');
    R(c, x + 2, y + 9, 26, 1, '#a8754a');
    // Planks along the hull, a rope on the bow.
    R(c, x + 3, y + 10.5, 24, 0.5, '#6b4128');
    for (let i = 0; i < 24; i += 6) R(c, x + 4 + i, y + 9.5, 0.5, 2.5, '#6b4128');
    R(c, x + 25, y + 8, 2, 1, '#d9c9a0');
    R(c, x + 14, y - 10, 1, 19, '#5a3d26');
    // A sail with a red stripe, and a pennant.
    for (let k = 0; k < 9; k++) R(c, x + 15, y - 9 + k, 1 + k, 1, k === 5 ? '#d23b2b' : '#f4efe2');
    for (let k = 0; k < 9; k++) R(c, x + 15 + k, y - 9 + k, 1, 1, '#d8d0bd');
    R(c, x + 14, y - 12, 4, 2, '#3d86c6');
    R(c, x + 17.5, y - 11.5, 1, 1, '#3d86c6');
}

/** A rainbow over the island after a deploy, centred on (cx, cy). */
export function rainbow(c: Ctx, cx: number, cy: number, radius: number, alpha: number): void {
    const bands = ['#e0533d', '#f0a33a', '#f3d35c', '#5fb04f', '#4d8fc0', '#7a5fb0'];
    bands.forEach((color, i) => {
        const r = radius - i * 3;
        c.globalAlpha = alpha;
        for (let a = Math.PI; a <= Math.PI * 2; a += 0.02) R(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3, 3, color);
    });
    c.globalAlpha = 1;
}

/** A storm over an area: Redis on acceptance is (nearly) full. */
export function storm(c: Ctx, x: number, y: number, w: number, h: number, t: number): void {
    R(c, x, y, w, h, 'rgba(25,28,48,.32)');
    for (let i = 0; i < 6; i++) {
        const cx = x + ((i * 131 + t * 8) % w);
        R(c, cx - 30, y + 6 + (i % 2) * 8, 60, 12, 'rgba(70,72,88,.85)');
        R(c, cx - 18, y + (i % 2) * 8, 36, 8, 'rgba(85,88,104,.85)');
    }
    for (let i = 0; i < 60; i++) {
        const rx = x + ((i * 37) % w);
        const ry = y + ((i * 71 + t * 220) % h);
        R(c, rx, ry, 1, 5, 'rgba(190,210,240,.55)');
    }
    // Now and then, lightning.
    if ((t * 0.5) % 6 < 0.08) R(c, x, y, w, h, 'rgba(255,255,255,.35)');
}

/** One point of a crystal, `w` wide and `h` tall, standing on (cx, bottom), grown the way its mineral grows. */
function crystalPoint(
    c: Ctx,
    cx: number,
    bottom: number,
    w: number,
    h: number,
    habit: Habit,
    colors: readonly [string, string, string],
): void {
    const [body, light, dark] = colors;
    const tip = habit === 'point' ? Math.ceil(w / 2) + 1 : habit === 'wedge' ? 2 : 0;
    const left = cx - w / 2;
    // The prism: a light face on the left, a dark edge on the right.
    R(c, left, bottom - h + tip, w, h - tip, body);
    R(c, left, bottom - h + tip, Math.max(1, w / 2 - 0.5), h - tip, light);
    R(c, left + w - 1, bottom - h + tip, 1, h - tip, dark);
    if (habit === 'point') {
        // Quartz: the faces meet in a point.
        for (let k = 0; k < tip; k++) {
            const tw = Math.max(1, w - (k + 1) * (w / tip));
            R(c, cx - tw / 2, bottom - h + tip - k - 1, tw, 1, k % 2 ? body : light);
        }
    } else if (habit === 'wedge') {
        // Topaz: a low roof, and fine lines along the prism.
        R(c, left + 0.5, bottom - h + 1, w - 1, 1, light);
        R(c, cx - 1, bottom - h, 2, 1, body);
        for (let x = left + 1.5; x < left + w - 1; x += 1.5) R(c, x, bottom - h + tip + 1, 0.5, h - tip - 2, dark);
    } else {
        // Beryl: a flat top catching the light, and a bright line inside.
        R(c, left, bottom - h, w, 1, '#ffffff');
        R(c, cx - 0.25, bottom - h + 2, 0.5, h - 4, 'rgba(255,255,255,.7)');
    }
}

/**
 * The crystal of a season, standing on (x, bottom). It grows with the issues finished in its season: taller
 * and wider, and from size 3 more points grow beside it into a cluster. A glint now and then.
 */
export function crystal(c: Ctx, x: number, bottom: number, look: Crystal, t: number): void {
    const { habit, colors } = MINERALS[look.season];
    const size = crystalSize(look.count);
    // Citrine grows in clusters sooner than the others.
    const cluster = size + (look.season === 'summer' ? 1 : 0);
    const h = 3 + size * 2;
    const w = size >= 3 ? 3 : 2;
    // Side points beside it, taller as it grows; the biggest is a full cluster.
    const side = cluster >= 5 ? 0.85 : 0.65;
    if (cluster >= 3) crystalPoint(c, x - w / 2 - 1, bottom, 2, Math.round(h * side), habit, colors);
    if (cluster >= 4) crystalPoint(c, x + w / 2 + 1, bottom, 2, Math.round(h * (side + 0.08)), habit, colors);
    crystalPoint(c, x, bottom, w, h, habit, colors);
    if (Math.sin(t * 1.7 + x * 0.3) > 0.85) R(c, x - w / 2 + 0.5, bottom - h + 3, 1, 1, '#ffffff');
}

const crystalImages = new Map<string, string>();

/** Mixes two #rrggbb colours: t = 0 gives a, t = 1 gives b. */
function mixHex(a: string, b: string, t: number): string {
    const ch = (hex: string, i: number): number => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
    const out = [0, 1, 2].map(i => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t));
    return `#${out.map(v => v.toString(16).padStart(2, '0')).join('')}`;
}

/** One point of a crystal portrait: where it stands, how wide and tall, and how far its tip leans. */
interface PortraitPoint {
    cx: number;
    w: number;
    h: number;
    lean: number;
}

/**
 * The points of a crystal portrait on a 40 by 40 grid: one big column, growing with the size, and side
 * points leaning outwards once it grows into a cluster (citrine a size sooner).
 */
function portraitPoints(look: Crystal): PortraitPoint[] {
    const size = crystalSize(look.count);
    const cluster = size + (look.season === 'summer' ? 1 : 0);
    const w = [8, 9, 10, 11, 12][size - 1] ?? 12;
    const h = [18, 22, 27, 31, 35][size - 1] ?? 35;
    const points: PortraitPoint[] = [];
    const side = cluster >= 5 ? 0.72 : 0.55;
    if (cluster >= 5) points.push({ cx: 20 - w / 2 - 5, w: Math.round(w * 0.45), h: Math.round(h * 0.38), lean: -4 });
    if (cluster >= 3) points.push({ cx: 20 - w / 2 - 1, w: Math.round(w * 0.65), h: Math.round(h * side), lean: -4 });
    if (cluster >= 4) points.push({ cx: 20 + w / 2 + 1, w: Math.round(w * 0.6), h: Math.round(h * (side + 0.08)), lean: 4 });
    points.push({ cx: 20, w, h, lean: 0 });
    return points;
}

/**
 * Draws one point of a crystal portrait pixel by pixel: a prism with a light, a middle and a dark face, a
 * dark outline, and the termination of its mineral: a pointed tip (quartz), a chisel roof with fine lines
 * along the prism (topaz) or a flat top catching the light (beryl).
 */
function portraitPoint(c: Ctx, p: PortraitPoint, bottom: number, habit: Habit, colors: readonly [string, string, string]): void {
    const [body, light, dark] = colors;
    const half = p.w / 2;
    const tip = habit === 'point' ? Math.round(p.w * 0.9) : habit === 'wedge' ? Math.round(p.w * 0.45) : 2;
    const prismTop = bottom - p.h + tip;
    // Half the width at row y, and where the column stands there, or null above the point.
    const at = (y: number): { cx: number; hw: number } | null => {
        if (y > bottom || y < bottom - p.h) return null;
        const cx = p.cx + (p.lean * (bottom - y)) / p.h;
        if (y >= prismTop) return { cx, hw: half };
        const k = (prismTop - y) / (tip + 0.5);
        if (habit === 'point') return { cx, hw: Math.max(0.5, half * (1 - k)) };
        if (habit === 'wedge') return { cx, hw: half * 0.35 + half * 0.65 * (1 - k) };
        return { cx, hw: y === bottom - p.h ? half - 1 : half };
    };
    const inside = (x: number, y: number): boolean => {
        const row = at(y);
        return row !== null && Math.abs(x + 0.5 - row.cx) <= row.hw;
    };
    const outline = mixHex(dark, '#1a1428', 0.55);
    for (let y = bottom - p.h - 1; y <= bottom + 1; y++) {
        for (let x = Math.floor(p.cx - half - Math.abs(p.lean) - 2); x <= Math.ceil(p.cx + half + Math.abs(p.lean) + 2); x++) {
            if (inside(x, y)) {
                const row = at(y) as { cx: number; hw: number };
                const rel = (x + 0.5 - row.cx) / row.hw;
                let color = rel < -0.35 ? light : rel < 0.4 ? body : dark;
                if (y < prismTop) {
                    // The termination: lighter faces, the flat top of beryl almost white.
                    if (habit === 'flat') color = y === bottom - p.h ? '#ffffff' : mixHex(light, '#ffffff', 0.5);
                    else color = mixHex(color, '#ffffff', rel < -0.35 ? 0.35 : 0.15);
                } else {
                    // Fine lines along a topaz prism; a bright streak inside quartz and beryl.
                    if (habit === 'wedge' && Math.abs(rel) < 0.85 && Math.round((rel + 1) * half) % 3 === 0)
                        color = mixHex(color, dark, 0.45);
                    if (habit !== 'wedge' && rel >= -0.35 && rel < -0.05 && y > prismTop + 1 && y < prismTop + (bottom - prismTop) * 0.7)
                        color = mixHex(color, '#ffffff', 0.55);
                    // A deeper colour towards the foot.
                    if (y > bottom - 3) color = mixHex(color, dark, 0.35);
                }
                c.fillStyle = color;
                c.fillRect(x, y, 1, 1);
            } else if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) {
                c.fillStyle = outline;
                c.fillRect(x, y, 1, 1);
            }
        }
    }
    // A glint near the tip.
    const top = at(prismTop - 1);
    if (top) {
        c.fillStyle = '#ffffff';
        c.fillRect(Math.round(top.cx - top.hw * 0.5), prismTop - 1, 1, 1);
    }
}

/**
 * A crystal as a portrait for the museum's inside: 40 by 40 pixels with every facet, as a data URL, kept
 * per mineral and size. Shown at a whole multiple, so the pixels stay crisp.
 */
export function crystalImage(look: Crystal): string {
    const key = `${look.season}-${crystalSize(look.count)}`;
    const cached = crystalImages.get(key);
    if (cached) return cached;
    const canvas = document.createElement('canvas');
    canvas.width = 40;
    canvas.height = 40;
    const c = canvas.getContext('2d');
    if (!c) return '';
    const { habit, colors } = MINERALS[look.season];
    for (const p of portraitPoints(look)) portraitPoint(c, p, 38, habit, colors);
    const url = canvas.toDataURL();
    crystalImages.set(key, url);
    return url;
}

/**
 * The scientist's head for the laboratory's portrait, the same in every theme: dark curly hair, a warm brown face
 * with a smile, safety goggles pushed up on the forehead. On a canvas already scaled to the 20 by 22 grid.
 */
export function scientistHead(c: Ctx, goggles = '#9ad8e8', band = '#2a2233'): void {
    const hair = '#2e2018',
        skin = '#c68a5a',
        shade = '#a8703f';
    // Curls all round.
    R(c, 5, 1, 10, 4, hair);
    R(c, 4, 3, 2, 7, hair);
    R(c, 14, 3, 2, 7, hair);
    for (const [x, y] of [
        [5, 0.5],
        [8, 0],
        [11, 0.5],
        [4, 2],
        [15, 2],
    ] as const)
        R(c, x, y, 2, 1.5, '#4a3428');
    // The face.
    R(c, 6, 5, 8, 7, skin);
    R(c, 13, 5, 1, 7, shade);
    R(c, 7, 8, 1.5, 1.5, '#2a1a12');
    R(c, 11.5, 8, 1.5, 1.5, '#2a1a12');
    R(c, 7.25, 8, 0.5, 0.5, '#ffffff');
    R(c, 11.75, 8, 0.5, 0.5, '#ffffff');
    R(c, 6.5, 10, 1, 1, '#d88a6a');
    R(c, 12.5, 10, 1, 1, '#d88a6a');
    R(c, 8.5, 10.5, 3, 0.5, '#7a3a2a');
    R(c, 8, 10, 0.5, 0.5, '#7a3a2a');
    R(c, 11.5, 10, 0.5, 0.5, '#7a3a2a');
    // Goggles up on the forehead, on a band.
    R(c, 4, 4.5, 12, 1, band);
    R(c, 6, 3.5, 3.5, 2.5, band);
    R(c, 10.5, 3.5, 3.5, 2.5, band);
    R(c, 6.5, 4, 2.5, 1.5, goggles);
    R(c, 11, 4, 2.5, 1.5, goggles);
    R(c, 6.75, 4.1, 0.75, 0.5, 'rgba(255,255,255,.7)');
    R(c, 11.25, 4.1, 0.75, 0.5, 'rgba(255,255,255,.7)');
    R(c, 9, 12, 2, 1, shade);
}

/** The scientist's hands round something held up in front, at the bottom of the portrait. */
export function scientistHands(c: Ctx): void {
    R(c, 4, 18, 2, 2, '#c68a5a');
    R(c, 14, 18, 2, 2, '#c68a5a');
}

/** A portrait drawn on a canvas of 80 by 88 at four times, as a data URL; empty without a canvas. */
export function portrait(draw: (c: Ctx) => void): string {
    if (typeof document === 'undefined') return '';
    const canvas = document.createElement('canvas');
    canvas.width = 80;
    canvas.height = 88;
    const c = canvas.getContext('2d');
    if (!c) return '';
    c.scale(4, 4);
    draw(c);
    return canvas.toDataURL();
}

let scientistUrl: string | null = null;

/**
 * The scientist at the bench, as a portrait for the laboratory's details: goggles up, a white lab coat with pens
 * in the pocket over a teal shirt, a flask of something green that bubbles held up to look at.
 */
export function scientistImage(): string {
    if (scientistUrl) return scientistUrl;
    scientistUrl = portrait(c => {
        R(c, 3, 13, 14, 9, '#f4f6f8');
        R(c, 15, 13, 2, 9, '#c8ced6');
        R(c, 8, 13, 4, 4, '#2f9a8c');
        R(c, 7, 13, 1.5, 5, '#dde2e8');
        R(c, 11.5, 13, 1.5, 5, '#dde2e8');
        R(c, 13, 15, 2.5, 2.5, '#dde2e8');
        R(c, 13.5, 14, 0.5, 1.5, '#3d86c6');
        R(c, 14.5, 14, 0.5, 1.5, '#d23b2b');
        scientistHead(c);
        // The flask: a round bottom with a neck, green and bubbling.
        R(c, 8, 14, 4, 3.5, '#7a9aa4');
        R(c, 6.5, 16.5, 7, 5, '#7a9aa4');
        R(c, 8.5, 14.5, 3, 3, '#d8f0f4');
        R(c, 7, 17, 6, 4, '#d8f0f4');
        R(c, 7.5, 18, 5, 2.5, '#5fd49a');
        R(c, 8, 17.5, 4, 0.5, '#8fe8b8');
        R(c, 9, 18.5, 0.75, 0.75, '#e8fff2');
        R(c, 10.5, 16, 0.75, 0.75, '#e8fff2');
        R(c, 9.5, 13.5, 0.75, 0.75, '#e8fff2');
        R(c, 7.5, 17.5, 0.5, 2, 'rgba(255,255,255,.7)');
        scientistHands(c);
        R(c, 0, 21, 20, 1, '#6a7a88');
    });
    return scientistUrl;
}

let librarianUrl: string | null = null;

/**
 * The librarian behind her desk, as a portrait for the library's details (ADR 0071): auburn hair in a bun with
 * a pencil through it, round glasses, a plum cardigan over a white blouse, a book open in her hands. 20 by 22
 * pixels drawn at four times, as a data URL.
 */
export function librarianImage(): string {
    if (librarianUrl) return librarianUrl;
    const canvas = document.createElement('canvas');
    canvas.width = 80;
    canvas.height = 88;
    const c = canvas.getContext('2d');
    if (!c) return '';
    c.scale(4, 4);
    const hair = '#8a3f24',
        hairDark = '#6a2e1a',
        skin = '#f1c9a0',
        skinShade = '#ddb08a',
        cardigan = '#7a4a7a',
        cardiganDark = '#5e3760',
        ink = '#2a2233';
    // The bun with a pencil through it.
    R(c, 7, 0, 6, 3, hair);
    R(c, 8, 0, 3, 1, '#a8573a');
    R(c, 12, 0.5, 4, 0.5, '#f0c040');
    R(c, 15.5, 0.5, 1, 0.5, '#e8a8a8');
    // Hair around the face.
    R(c, 5, 3, 10, 3, hair);
    R(c, 4.5, 5, 2, 6, hair);
    R(c, 13.5, 5, 2, 6, hair);
    R(c, 5, 3, 10, 1, hairDark);
    // The face, with a blush.
    R(c, 6, 5, 8, 7, skin);
    R(c, 13, 5, 1, 7, skinShade);
    R(c, 6, 5, 8, 1, hair);
    R(c, 7, 10, 1, 1, '#e8a090');
    R(c, 12, 10, 1, 1, '#e8a090');
    // Round glasses, the eyes looking at you.
    R(c, 6.5, 7, 3, 2.5, ink);
    R(c, 10.5, 7, 3, 2.5, ink);
    R(c, 7, 7.5, 2, 1.5, '#dfeaf2');
    R(c, 11, 7.5, 2, 1.5, '#dfeaf2');
    R(c, 9.5, 7.5, 1, 0.5, ink);
    R(c, 7.5, 8, 1, 1, ink);
    R(c, 11.5, 8, 1, 1, ink);
    R(c, 7, 7.5, 0.5, 0.5, '#ffffff');
    R(c, 11, 7.5, 0.5, 0.5, '#ffffff');
    // A small smile.
    R(c, 9, 11, 2, 0.5, '#b0604f');
    // The neck, the blouse collar and the cardigan.
    R(c, 9, 12, 2, 1, skinShade);
    R(c, 3, 13, 14, 9, cardigan);
    R(c, 15, 13, 2, 9, cardiganDark);
    R(c, 8, 13, 4, 3, '#f7f5ee');
    R(c, 8, 13, 1, 1.5, '#dcd8cc');
    R(c, 11, 13, 1, 1.5, '#dcd8cc');
    R(c, 9.5, 14.5, 1, 6, cardiganDark);
    R(c, 10, 16.5, 0.5, 0.5, '#f0c040');
    R(c, 10, 18.5, 0.5, 0.5, '#f0c040');
    // The book open in her hands.
    R(c, 4, 17, 12, 4, '#c2412b');
    R(c, 4.5, 17.5, 5, 3, '#f7f5ee');
    R(c, 10.5, 17.5, 5, 3, '#f7f5ee');
    R(c, 10, 17, 0.5, 4, '#8a2a1e');
    for (const y of [18, 19, 20]) {
        R(c, 5, y, 4, 0.5, '#b8b2a4');
        R(c, 11, y, 4, 0.5, '#b8b2a4');
    }
    R(c, 3, 19, 2, 2, skin);
    R(c, 15, 19, 2, 2, skin);
    // The desk's edge.
    R(c, 0, 21, 20, 1, '#8a5a32');
    librarianUrl = canvas.toDataURL();
    return librarianUrl;
}

/**
 * The laboratory (ADR 0047): white tiles under a glass dome, flasks in the window and a big flask beside the
 * door that bubbles while a helper tests. 40 by 36 pixels from (x, y).
 */
export function laboratory(c: Ctx, x: number, y: number, t: number, L: Lights, busy = false): void {
    R(c, x + 2, y + 34, 36, 2, 'rgba(0,0,0,.2)');
    // The glass dome, with its ribs and a shine.
    c.fillStyle = '#a9d8e6';
    c.beginPath();
    c.arc(x + 17, y + 15, 12, Math.PI, 0);
    c.fill();
    c.strokeStyle = '#4a6a7a';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(x + 17, y + 15, 12, Math.PI, 0);
    c.stroke();
    for (const dx of [-6, 0, 6]) R(c, x + 17 + dx - 0.5, y + 4 + Math.abs(dx) / 2, 1, 11 - Math.abs(dx) / 2, 'rgba(74,106,122,.6)');
    R(c, x + 8, y + 10, 18, 1, 'rgba(74,106,122,.5)');
    R(c, x + 10, y + 7, 3, 2, 'rgba(255,255,255,.7)');
    R(c, x + 17, y + 2, 1, 2, '#4a6a7a');
    R(c, x + 16, y + 1, 3, 1, '#c0392b');
    // White tiled walls, shaded on the right.
    R(c, x + 3, y + 15, 28, 19, '#eef2f2');
    for (let row = 0; row < 4; row++) R(c, x + 3, y + 19 + row * 4, 28, 0.5, '#cfd8da');
    R(c, x + 27, y + 15, 4, 19, 'rgba(40,60,70,.15)');
    R(c, x + 2, y + 14, 30, 1.5, '#4a6a7a');
    // A teal door with a window.
    R(c, x + 6, y + 23, 8, 11, '#2f6b73');
    R(c, x + 7, y + 24, 6, 10, '#3f8790');
    R(c, x + 8, y + 25, 4, 3, '#a9d8e6');
    R(c, x + 11.5, y + 30, 1, 1, '#f0c040');
    // The window with flasks on the sill, glowing at night.
    R(c, x + 17, y + 18, 10, 8, '#4a6a7a');
    R(c, x + 18, y + 19, 8, 6, '#dff1f6');
    if (L) L.push([x + 18, y + 19, 8, 6, '#bff3c8']);
    R(c, x + 19, y + 22, 2, 3, '#4fc06a');
    R(c, x + 19.5, y + 20.5, 1, 1.5, '#9ab');
    R(c, x + 22, y + 21, 2, 4, '#a35bd0');
    R(c, x + 24.5, y + 23, 1.5, 2, '#f08a30');
    R(c, x + 17, y + 26, 10, 1, '#cfd8da');
    // The big flask beside the door, bubbling green.
    const fx = x + 35;
    const fy = y + 29;
    R(c, fx - 1, fy - 8, 2, 4, 'rgba(220,240,245,.9)');
    R(c, fx - 1.5, fy - 9, 3, 1, '#4a6a7a');
    c.fillStyle = 'rgba(220,240,245,.9)';
    c.beginPath();
    c.arc(fx, fy, 4.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#4fc06a';
    c.beginPath();
    c.arc(fx, fy, 4.5, 0.15 * Math.PI, 0.85 * Math.PI);
    c.fill();
    R(c, fx - 4, fy, 8, 1.5, '#4fc06a');
    if (L) L.push([fx - 3, fy - 1, 6, 4, '#7df59a']);
    R(c, fx - 2.5, fy - 3, 1.5, 1.5, 'rgba(255,255,255,.8)');
    // Bubbles rise while a helper tests.
    for (let k = 0; busy && k < 3; k++) {
        const p = (t * 0.6 + k / 3) % 1;
        R(
            c,
            Math.round((fx - 0.5 + Math.sin(p * 7 + k) * 1.2) * 2) / 2,
            Math.round((fy - 9 - p * 9) * 2) / 2,
            1,
            1,
            `rgba(125,245,154,${1 - p})`,
        );
    }
}

/**
 * The crystal museum: a white hall with columns and a pediment; the newest crystals stand in the four
 * lit showcases between the columns (the newest three), the empty ones wait for seasons to come.
 */
export function museum(c: Ctx, x: number, y: number, crystals: Crystal[], t: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(0,0,0,.2)');
    R(c, x + 2, y + 42, 44, 4, '#b9b4c8');
    R(c, x + 4, y + 39, 40, 3, '#d4d0de');
    R(c, x + 5, y + 18, 38, 21, '#ece8f2');
    R(c, x + 37, y + 18, 6, 21, 'rgba(60,40,90,.1)');
    // Entablature and pediment with a crystal on it.
    R(c, x + 3, y + 15, 42, 3, '#d4d0de');
    R(c, x + 3, y + 17, 42, 1, '#b9b4c8');
    for (let k = 0; k < 10; k++) {
        const hw = 2 + k * 2.1;
        R(c, x + 24 - hw, y + 5 + k, hw * 2, 1, k === 9 ? '#b9b4c8' : '#e4e0ec');
    }
    R(c, x + 22, y + 9, 4, 4, '#9a7ac8');
    R(c, x + 22, y + 9, 2, 4, '#c8b0ec');
    R(c, x + 23, y + 8, 2, 1, '#9a7ac8');
    R(c, x + 23, y + 13, 2, 1, '#9a7ac8');
    // Three wide showcases between four columns, lit from inside: the newest crystals.
    for (let i = 0; i < 3; i++) {
        const bx = x + 8.5 + i * 11.5;
        R(c, bx, y + 20, 8, 17, '#3a3448');
        R(c, bx + 0.5, y + 20.5, 7, 16, '#4a4260');
        R(c, bx + 0.5, y + 34, 7, 2.5, '#d4d0de');
        R(c, bx + 0.5, y + 34, 7, 0.5, '#ffffff');
        const gem = crystals[i];
        if (gem) {
            R(c, bx + 0.5, y + 20.5, 7, 13.5, 'rgba(255,240,200,.14)');
            c.save();
            c.beginPath();
            c.rect(bx + 0.5, y + 20.5, 7, 13.5);
            c.clip();
            crystal(c, bx + 4, y + 34, gem, t);
            c.restore();
            if (L) L.push([bx + 1, y + 22, 6, 11]);
        }
        R(c, bx + 0.5, y + 20.5, 0.5, 7, 'rgba(255,255,255,.18)');
    }
    for (let i = 0; i < 4; i++) {
        const cx = x + 4.5 + i * 11.5;
        R(c, cx, y + 18, 4, 21, '#faf8fc');
        R(c, cx + 1, y + 19, 0.5, 19, '#d4d0de');
        R(c, cx + 2.5, y + 19, 0.5, 19, '#d4d0de');
        R(c, cx - 0.5, y + 18, 5, 1.5, '#d4d0de');
        R(c, cx - 0.5, y + 37.5, 5, 1.5, '#d4d0de');
    }
}

/** The library: columns, a pediment and books in the windows, 48 by 48 pixels. */
export function library(c: Ctx, x: number, y: number, L: Lights): void {
    R(c, x + 2, y + 45, 46, 3, 'rgba(0,0,0,.2)');
    // Steps and floor.
    R(c, x + 2, y + 42, 44, 4, '#b9ad97');
    R(c, x + 4, y + 39, 40, 3, '#cfc5b2');
    // The building behind the columns.
    R(c, x + 6, y + 18, 36, 21, '#e4dccb');
    R(c, x + 34, y + 18, 8, 21, '#cbc1ad');
    // Windows with books, a door in the middle.
    for (const wx of [9, 31]) {
        R(c, x + wx, y + 22, 8, 12, '#5a4a3a');
        for (let i = 0; i < 6; i++)
            R(c, x + wx + 1 + i, y + 23 + (i % 2), 1, 5 - (i % 2), ['#c0573e', '#3d86c6', '#4b9a46', '#e2c060'][i % 4] ?? '#c0573e');
        R(c, x + wx + 1, y + 29, 6, 1, '#8a6040');
        R(c, x + wx + 1, y + 30, 6, 3, '#ffd77a');
        if (L) L.push([x + wx + 1, y + 30, 6, 3]);
    }
    R(c, x + 20, y + 26, 8, 13, '#6b4128');
    R(c, x + 24, y + 26, 1, 13, '#4a2c1a');
    // Columns.
    for (const cx of [5, 15, 30, 40]) {
        R(c, x + cx, y + 18, 3, 21, '#f4efe2');
        R(c, x + cx + 2, y + 18, 1, 21, '#d6cdbb');
        R(c, x + cx - 1, y + 17, 5, 2, '#d6cdbb');
    }
    // Pediment with an open book in it.
    R(c, x + 3, y + 15, 42, 3, '#cfc5b2');
    for (let k = 0; k < 10; k++) {
        const hw = 2 + k * 2.1;
        R(c, x + 24 - hw, y + 5 + k, hw, 1, '#e4dccb');
        R(c, x + 24, y + 5 + k, hw, 1, '#cbc1ad');
    }
    R(c, x + 20, y + 9, 4, 4, '#f4efe2');
    R(c, x + 24, y + 9, 4, 4, '#ece4d2');
    R(c, x + 24, y + 9, 1, 4, '#8a6040');
}

// ---------- moving van ----------

/**
 * A moving van at the door (ADR 0033): the issue has the deploy label, so its pull request may be merged.
 * 34 by 20 pixels from (x, y), the cab to the right, the back open with boxes, and a puff from the exhaust.
 */
export function movingVan(c: Ctx, x: number, y: number, t: number, L: Lights, driving = false): void {
    R(c, x + 1, y + 18, 33, 2, 'rgba(0,0,0,.22)');
    // The cargo box: white with a green band and a box on it.
    R(c, x, y + 1, 22, 15, '#4a3f35');
    R(c, x + 0.5, y + 1.5, 21, 14, '#f4efe2');
    R(c, x + 0.5, y + 1.5, 21, 1, '#ffffff');
    R(c, x + 0.5, y + 8, 21, 3, '#4b9a46');
    R(c, x + 9, y + 3, 5, 4, '#c49a62');
    R(c, x + 9, y + 4.5, 5, 0.5, '#8a6a3e');
    R(c, x + 11.25, y + 3, 0.5, 1.5, '#8a6a3e');
    if (driving) {
        // Loaded and closed: the back doors shut.
        R(c, x - 0.5, y + 1, 1.5, 15, '#d8d0be');
        R(c, x - 0.5, y + 8, 1.5, 1, '#8a8070');
    } else {
        // The open back: boxes stacked inside, one on the ramp.
        R(c, x - 1, y + 1, 1.5, 15, '#cfc5b2');
        R(c, x - 6, y + 13, 6, 3, '#9aa3a8');
        R(c, x - 6, y + 13, 6, 0.5, '#c4ccd0');
        R(c, x - 5, y + 9, 4, 4, '#c49a62');
        R(c, x - 5, y + 10.5, 4, 0.5, '#8a6a3e');
    }
    // The cab, with its window and a light.
    R(c, x + 22, y + 5, 11, 11, '#4a3f35');
    R(c, x + 22.5, y + 5.5, 10, 10, '#3d86c6');
    R(c, x + 25, y + 6.5, 6, 4, '#9fd0ea');
    R(c, x + 25, y + 6.5, 2, 1, '#d6eef8');
    R(c, x + 31.5, y + 12, 1.5, 1.5, '#ffd77a');
    if (L) L.push([x + 31.5, y + 12, 1.5, 1.5]);
    R(c, x + 22.5, y + 13, 10, 1, '#2f6a9a');
    // Wheels; driving, the hubs turn.
    const spoke = driving ? Math.floor(t * 12) % 2 : 0;
    for (const wx of [4, 26]) {
        R(c, x + wx, y + 15, 5, 5, '#2a2a2a');
        R(c, x + wx + 1.5, y + 16.5, 2, 2, '#9aa3a8');
        R(c, x + wx + 1.5 + spoke, y + 16.5 + spoke, 1, 1, '#5a6066');
    }
    if (driving) {
        // Exhaust left behind at the back as it pulls away.
        for (let i = 0; i < 3; i++) {
            const p = (t * 1.5 + i / 3) % 1;
            R(c, x - 3 - p * 10, y + 15 - p * 4, 2 + p * 3, 2 + p * 3, `rgba(220,220,220,${(0.6 * (1 - p)).toFixed(2)})`);
        }
        return;
    }
    // A puff of exhaust now and then: the engine runs, it is ready to go.
    const puff = (t * 0.8) % 1;
    if (puff < 0.6) R(c, x + 34 + puff * 6, y + 14 - puff * 5, 2 + puff * 2, 2 + puff * 2, `rgba(220,220,220,${0.6 - puff})`);
}

// ---------- flats ----------

/** A floor of a flat: its story's stage and the colour of who has it. */
export interface FlatFloor {
    stage: Stage;
    color: string | null;
    /** An open story blocks it (ADR 0051): a red and white barrier across the floor. */
    blocked?: boolean;
}

export const FLAT_W = 48;
const LOBBY_H = 14;
const FLOOR_H = 9;

/** How tall a flat is with this many floors, roof and crane included, in map pixels. */
export const flatHeight = (floors: number): number => LOBBY_H + floors * FLOOR_H + 14;

/**
 * An epic as a flat (ADR 0032), standing on (x, ground): a lobby, then a floor per story from the bottom up.
 * A built floor has its windows; curtains in the colour of who has the story, a stripe in its stage's colour.
 * A floor still to do is only scaffolding; while floors are open a crane stands on top, and the roof goes on
 * when none is left to do.
 */
export function flat(c: Ctx, x: number, ground: number, floors: FlatFloor[], look: FlatLook, t: number, L: Lights): void {
    const w = FLAT_W;
    const built = floors.filter(f => f.stage !== 'todo').length;
    const wallTop = ground - LOBBY_H - built * FLOOR_H;
    R(c, x - 2, ground - 1, w + 4, 3, 'rgba(0,0,0,.2)');
    // The lobby: a door in the middle with a light above, and a wide window on each side.
    R(c, x, ground - LOBBY_H, w, LOBBY_H, look.shade);
    R(c, x, ground - LOBBY_H, w, 1, look.trim);
    R(c, x + w / 2 - 5, ground - 11, 10, 11, look.trim);
    R(c, x + w / 2 - 4, ground - 10, 8, 10, look.door);
    R(c, x + w / 2 - 0.5, ground - 10, 1, 10, 'rgba(0,0,0,.3)');
    R(c, x + w / 2 - 1, ground - 13, 2, 1.5, '#ffd77a');
    if (L) L.push([x + w / 2 - 1, ground - 13, 2, 1.5]);
    for (const wx of [4, w - 16]) {
        R(c, x + wx, ground - 10, 12, 7, '#4a3f35');
        R(c, x + wx + 1, ground - 9, 10, 5, '#9fd0ea');
        R(c, x + wx + 1, ground - 6.5, 10, 2.5, '#86bedc');
    }
    // The floors that are built.
    const spots = look.windows === 3 ? [5, 20, 35] : [8, 32];
    // A barrier on a blocked floor: red and white, on two posts, in front of the right half.
    const barrier = (y: number): void => {
        const bx = x + w - 20;
        const by = y + FLOOR_H - 5;
        R(c, bx + 1, by + 1, 1, 4, '#4a3f35');
        R(c, bx + 16, by + 1, 1, 4, '#4a3f35');
        for (let k = 0; k < 18; k += 2) R(c, bx + k, by, 2, 1.5, k % 4 ? '#f4f0e6' : '#d23b2b');
    };
    floors.forEach((floor, i) => {
        const y = ground - LOBBY_H - (i + 1) * FLOOR_H;
        if (floor.stage === 'todo') {
            // Scaffolding: two poles, planks and a cross brace, no walls yet.
            R(c, x + 1, y, 1.5, FLOOR_H, '#a8754a');
            R(c, x + w - 2.5, y, 1.5, FLOOR_H, '#a8754a');
            R(c, x, y + FLOOR_H - 1.5, w, 1.5, '#c49a62');
            for (let k = 0; k < 8; k++) R(c, x + 3 + k * 5.4, y + 1 + k * 0.85, 2, 1, '#8a5a3b');
            if (floor.blocked) barrier(y);
            return;
        }
        R(c, x, y, w, FLOOR_H, look.wall);
        R(c, x + w - 6, y, 6, FLOOR_H, look.shade);
        R(c, x, y + FLOOR_H - 1, w, 1, look.trim);
        // The story's stage, down the left side.
        R(c, x, y + 1, 2, FLOOR_H - 2, STAGE_COLOR[floor.stage]);
        for (const wx of spots) {
            R(c, x + wx, y + 2, 8, 5, '#4a3f35');
            const lit = floor.stage !== 'done';
            R(c, x + wx + 0.5, y + 2.5, 7, 4, lit ? '#ffe9a8' : '#9fd0ea');
            if (lit && L) L.push([x + wx + 0.5, y + 2.5, 7, 4]);
            if (floor.color) {
                R(c, x + wx + 0.5, y + 2.5, 2, 4, floor.color);
                R(c, x + wx + 5.5, y + 2.5, 2, 4, floor.color);
            }
            if (look.balconies) {
                R(c, x + wx - 1, y + 7, 10, 1, look.trim);
                for (let b = 0; b < 10; b += 2) R(c, x + wx - 1 + b, y + 6, 0.5, 1, look.trim);
            }
        }
        // A plant on a finished floor.
        if (floor.stage === 'done') {
            R(c, x + spots[0]! + 1, y + 5, 2, 2, '#4f8a38');
            R(c, x + spots[0]! + 1.5, y + 4.5, 1, 1, '#6aa84f');
        }
        // A worker on the scaffold of a floor in progress.
        if (floor.stage === 'progress') {
            R(c, x - 2, y, 1.5, FLOOR_H, '#a8754a');
            R(c, x - 3, y + FLOOR_H - 1, 4, 1, '#c49a62');
        }
        if (floor.blocked && floor.stage !== 'done') barrier(y);
    });
    const top = ground - LOBBY_H - floors.length * FLOOR_H;
    const open = floors.some(f => f.stage === 'todo' || f.stage === 'progress');
    if (built === floors.length) drawFlatRoof(c, x, wallTop, look, t, L);
    if (open) {
        // A crane on top while the flat is still being built: a mast, a jib and a hook that sways.
        const mx = x + w - 10;
        R(c, mx, top - 12, 2, 12, '#e0a030');
        for (let k = 0; k < 12; k += 3) R(c, mx, top - 12 + k, 2, 0.5, '#9a6a1e');
        R(c, mx - 22, top - 13, 30, 1.5, '#e0a030');
        R(c, mx + 6, top - 12, 3, 3, '#5a5a5a');
        const sway = Math.sin(t * 1.3) * 1.5;
        R(c, mx - 16 + sway, top - 11.5, 0.5, 7, '#3a3a3a');
        R(c, mx - 17 + sway, top - 4.5, 2.5, 1.5, '#3a3a3a');
    }
}

function drawFlatRoof(c: Ctx, x: number, y: number, look: FlatLook, t: number, L: Lights): void {
    const w = FLAT_W;
    if (look.roof === 'pitched') {
        for (let k = 0; k < 9; k++) R(c, x - 2 + k * 2.6, y - k, w + 4 - k * 5.2, 1, k % 3 ? '#9a4a3a' : '#7f3a2e');
        return;
    }
    // A flat roof with a parapet.
    R(c, x - 1, y - 2, w + 2, 2, look.trim);
    R(c, x - 1, y - 2, w + 2, 0.5, 'rgba(255,255,255,.35)');
    if (look.roof === 'tank') {
        R(c, x + 8, y - 6, 1, 4, '#5a4a3a');
        R(c, x + 15, y - 6, 1, 4, '#5a4a3a');
        R(c, x + 7, y - 13, 10, 7, '#8a5a3b');
        R(c, x + 7, y - 13, 10, 1, '#a8754a');
        for (let k = 0; k < 10; k += 3) R(c, x + 7 + k, y - 12, 0.5, 6, '#6b4128');
        R(c, x + 6, y - 15, 12, 2, '#6b4128');
    } else if (look.roof === 'antenna') {
        R(c, x + w - 12, y - 14, 1, 12, '#5a5a5a');
        R(c, x + w - 15, y - 10, 7, 0.5, '#5a5a5a');
        R(c, x + w - 14, y - 7, 5, 0.5, '#5a5a5a');
        const on = Math.sin(t * 3) > 0;
        R(c, x + w - 12.5, y - 15, 2, 1.5, on ? '#ff4a3a' : '#8a2a22');
        if (on && L) L.push([x + w - 12.5, y - 15, 2, 1.5]);
        R(c, x + 6, y - 5, 6, 3, '#9aa3a8');
    } else if (look.roof === 'garden') {
        for (const bx of [3, 13, 25, 37]) {
            R(c, x + bx, y - 5, 7, 4, '#4f8a38');
            R(c, x + bx + 1, y - 6, 4, 2, '#6aa84f');
        }
        R(c, x + 21, y - 4, 1, 1, '#f4a9bd');
        R(c, x + 34, y - 4, 1, 1, '#f3e27a');
    } else {
        R(c, x + 30, y - 5, 8, 3, '#9aa3a8');
        R(c, x + 31, y - 6, 2, 1, '#7d868b');
    }
}

// ---------- decorations ----------

/** A decoration for a merged pull request, in a 16 pixel cell: one of the kinds of its season. */
export function decoration(c: Ctx, x: number, y: number, look: DecorationLook, t: number, L: Lights): void {
    R(c, x + 2, y + 14, 12, 2, 'rgba(0,0,0,.18)');
    switch (look) {
        // ---- spring ----
        case 'tulips': {
            R(c, x + 1, y + 10, 14, 5, '#8a5a3b');
            R(c, x + 1, y + 10, 14, 1, '#a8754a');
            const colors = ['#e0483e', '#f4a9bd', '#f3d33c', '#c8b4f2'];
            [2, 5, 8, 11].forEach((dx, i) => {
                const col = colors[(i + x) % colors.length] ?? '#e0483e';
                const tall = i % 2 ? 1 : 0;
                R(c, x + dx + 1, y + 6 - tall, 1, 4 + tall, '#3e7a37');
                R(c, x + dx, y + 8, 1, 2, '#55974a');
                R(c, x + dx, y + 4 - tall, 3, 3, col);
                R(c, x + dx, y + 3 - tall, 1, 1, col);
                R(c, x + dx + 2, y + 3 - tall, 1, 1, col);
                R(c, x + dx, y + 4 - tall, 1, 1, 'rgba(255,255,255,.4)');
            });
            break;
        }
        case 'birdhouse':
            R(c, x + 7, y + 8, 2, 7, '#6b4a2f');
            R(c, x + 4, y + 3, 8, 6, '#d9a35a');
            R(c, x + 4, y + 3, 2, 6, '#e8bb72');
            R(c, x + 3, y + 1, 10, 2, '#b24e37');
            R(c, x + 5, y, 6, 1, '#c8644a');
            R(c, x + 7, y + 4, 2, 2, '#3a2a1c');
            R(c, x + 6, y + 7, 4, 1, '#6b4a2f');
            if (Math.sin(t * 0.6 + x) > 0.2) {
                R(c, x + 10, y - 2, 3, 2, '#4d8fc0');
                R(c, x + 13, y - 2, 1, 1, '#e0a020');
            }
            break;
        case 'blossom tree':
            R(c, x + 5, y + 11, 6, 4, '#b24e37');
            R(c, x + 5, y + 11, 6, 1, '#c8644a');
            R(c, x + 7, y + 7, 2, 4, '#6b4a2f');
            R(c, x + 2, y + 1, 12, 7, '#f0a8c0');
            R(c, x + 3, y, 10, 1, '#f0a8c0');
            R(c, x + 3, y + 1, 5, 2, '#fbd3df');
            for (const [dx, dy] of [
                [4, 4],
                [9, 2],
                [11, 5],
                [6, 6],
                [2, 3],
            ])
                R(c, x + (dx ?? 0), y + (dy ?? 0), 1, 1, '#ffffff');
            R(c, x + 2, y + 7, 12, 1, '#d688a2');
            break;
        case 'beehive': {
            R(c, x + 3, y + 13, 10, 2, '#6b4a2f');
            [
                [5, 3, 6],
                [4, 5, 8],
                [3, 7, 10],
                [3, 9, 10],
                [4, 11, 8],
            ].forEach(([dx = 0, dy = 0, w = 0], i) => {
                R(c, x + dx, y + dy, w, 2, i % 2 ? '#c8963a' : '#e0b050');
                R(c, x + dx, y + dy + 1.5, w, 0.5, '#a87a2a');
            });
            R(c, x + 7, y + 10, 2, 2, '#3a2a1c');
            for (let b = 0; b < 3; b++) {
                const a = t * 2 + b * 2.1;
                R(c, x + 8 + Math.cos(a) * 6, y + 5 + Math.sin(a * 1.3) * 4, 1, 1, '#2a2233');
                R(c, x + 8.5 + Math.cos(a) * 6, y + 5 + Math.sin(a * 1.3) * 4, 0.5, 0.5, '#f3d33c');
            }
            break;
        }
        // ---- summer ----
        case 'sunflowers':
            [
                [3, 2],
                [8, 0],
                [12, 4],
            ].forEach(([dx = 0, dy = 0]) => {
                R(c, x + dx, y + dy + 4, 1, 11 - dy, '#3e7a37');
                R(c, x + dx - 2, y + dy + 7, 2, 1, '#55974a');
                R(c, x + dx - 2, y + dy, 5, 5, '#f3c22c');
                R(c, x + dx - 1, y + dy - 1, 3, 7, '#f3c22c');
                R(c, x + dx - 3, y + dy + 1, 7, 3, '#f3c22c');
                R(c, x + dx - 1, y + dy + 1, 3, 3, '#6b4128');
                R(c, x + dx - 1, y + dy + 1, 1, 1, '#8a5a3b');
            });
            break;
        case 'parasol': {
            R(c, x + 7, y + 4, 1, 11, '#d6d2ca');
            for (let row = 0; row < 4; row++) {
                const w = 4 + row * 3;
                for (let i = 0; i < w; i++) R(c, x + 7.5 - w / 2 + i, y + row, 1, 1, Math.floor(i / 2) % 2 ? '#ffffff' : '#e0483e');
            }
            R(c, x + 1, y + 4, 14, 1, 'rgba(0,0,0,.15)');
            R(c, x + 10, y + 11, 5, 1, '#3d86c6');
            R(c, x + 10, y + 10, 1, 1, '#3d86c6');
            R(c, x + 10, y + 12, 1, 3, '#8a8f99');
            R(c, x + 14, y + 12, 1, 3, '#8a8f99');
            break;
        }
        case 'flag': {
            const wave = Math.round(Math.sin(t * 3 + x));
            R(c, x + 4, y, 1, 15, '#8a8f99');
            R(c, x + 5, y + wave, 8, 5, ['#3d86c6', '#d23b2b', '#4b9a46'][x % 3] ?? '#3d86c6');
            break;
        }
        case 'bird bath':
            R(c, x + 6, y + 8, 4, 7, '#b9ad97');
            R(c, x + 2, y + 6, 12, 3, '#c7c3ba');
            R(c, x + 3, y + 6, 10, 1, '#4d8fc0');
            if (Math.sin(t * 0.7 + x) > 0.3) {
                R(c, x + 10, y + 3, 3, 2, '#7a5434');
                R(c, x + 13, y + 3, 1, 1, '#e0a020');
            }
            break;
        // ---- autumn ----
        case 'pumpkins': {
            const pumpkin = (px: number, py: number, w: number, h: number): void => {
                R(c, x + px, y + py + 1, w, h - 1, '#e07b24');
                R(c, x + px + 1, y + py, w - 2, h, '#e07b24');
                for (let i = 2; i < w - 1; i += 2) R(c, x + px + i, y + py + 1, 0.5, h - 2, '#b85a14');
                R(c, x + px + 1, y + py + 1, 1, h - 3, '#f5a04a');
                R(c, x + px + w / 2 - 0.5, y + py - 2, 1, 2, '#4a6a2a');
            };
            pumpkin(1, 8, 9, 7);
            pumpkin(9, 10, 6, 5);
            R(c, x + 12, y + 7, 2, 1, '#55974a');
            break;
        }
        case 'mushrooms':
            [
                [2, 7, 6],
                [9, 9, 5],
                [12, 4, 3],
            ].forEach(([dx = 0, dy = 0, w = 0]) => {
                R(c, x + dx + w / 2 - 1, y + dy + 2, 2, 13 - dy - 2, '#efe6d6');
                R(c, x + dx, y + dy, w, 3, '#d23b2b');
                R(c, x + dx + 1, y + dy - 1, w - 2, 1, '#d23b2b');
                R(c, x + dx + 1, y + dy, 1, 1, '#ffffff');
                if (w > 4) R(c, x + dx + w - 2, y + dy + 1, 1, 1, '#ffffff');
                R(c, x + dx, y + dy + 2.5, w, 0.5, '#9a2a1f');
            });
            break;
        case 'leaf pile': {
            // A round heap of loose leaves, a few blown off it, and the rake still standing in it.
            const leaves = ['#d9622b', '#e8a33a', '#b8452a', '#f0c040', '#c97a2a', '#a33a22'];
            [6, 9, 11, 12, 12, 12].forEach((w, row) => {
                for (let i = 0; i < w; i++) {
                    const pick = (i * 5 + row * 3 + x) % leaves.length;
                    R(c, x + 7 - w / 2 + i, y + 9 + row, 1, 1, leaves[pick] ?? '#d9622b');
                }
            });
            R(c, x + 5, y + 9, 3, 1, '#f5c96a');
            R(c, x + 3, y + 11, 1, 1, '#f5c96a');
            for (const [dx, dy, col] of [
                [0, 14, '#e8a33a'],
                [14, 12, '#b8452a'],
                [15, 14, '#f0c040'],
                [2, 7, '#d9622b'],
            ] as const)
                R(c, x + dx, y + dy, 1, 1, col);
            R(c, x + 12, y + 1, 1, 12, '#8a5a3b');
            R(c, x + 10, y + 1, 5, 1, '#5a5a60');
            for (let i = 0; i < 3; i++) R(c, x + 10 + i * 2, y + 2, 1, 1, '#5a5a60');
            break;
        }
        case 'lantern':
            R(c, x + 7, y + 4, 2, 11, '#3b3b46');
            R(c, x + 5, y + 1, 6, 4, '#2f2f38');
            R(c, x + 6, y + 2, 4, 2, '#ffd77a');
            if (L) L.push([x + 6, y + 2, 4, 2]);
            break;
        // ---- winter ----
        case 'snowman':
            R(c, x + 3, y + 9, 10, 6, '#f4f6fa');
            R(c, x + 4, y + 8, 8, 1, '#f4f6fa');
            R(c, x + 5, y + 3, 6, 5, '#f4f6fa');
            R(c, x + 3, y + 13, 10, 2, '#d8dee8');
            R(c, x + 5, y + 7, 6, 1, '#d8dee8');
            R(c, x + 4, y + 7, 8, 2, '#d23b2b');
            R(c, x + 10, y + 8, 2, 3, '#d23b2b');
            R(c, x + 6, y + 4, 1, 1, '#2a2233');
            R(c, x + 9, y + 4, 1, 1, '#2a2233');
            R(c, x + 7.5, y + 5, 3, 1, '#e07b24');
            R(c, x + 5, y + 2, 6, 1, '#2a2233');
            R(c, x + 6, y - 1, 4, 3, '#2a2233');
            R(c, x + 7.5, y + 10, 1, 1, '#2a2233');
            R(c, x + 7.5, y + 12, 1, 1, '#2a2233');
            R(c, x + 1, y + 7, 3, 1, '#6b4a2f');
            R(c, x + 12, y + 6, 3, 1, '#6b4a2f');
            break;
        case 'christmas tree': {
            R(c, x + 7, y + 12, 2, 3, '#6b4a2f');
            for (let row = 0; row < 11; row++) {
                const w = 2 + Math.floor(row * 1.1);
                R(c, x + 8 - w / 2, y + 1 + row, w, 1, row % 3 === 2 ? '#2c5e2a' : '#3e7a37');
            }
            R(c, x + 7, y - 1, 2, 2, '#f3d33c');
            const bulbs = ['#e0483e', '#f3d33c', '#6fb6f0', '#ff9ac0'];
            [
                [7, 4],
                [5, 7],
                [10, 6],
                [4, 10],
                [8, 9],
                [11, 10],
            ].forEach(([dx = 0, dy = 0], i) => {
                const on = Math.sin(t * 2 + i * 1.7) > -0.3;
                R(c, x + dx, y + dy, 1, 1, on ? (bulbs[i % bulbs.length] ?? '#f3d33c') : '#2c5e2a');
                if (on && L) L.push([x + dx, y + dy, 1, 1]);
            });
            break;
        }
        case 'sled':
            R(c, x + 1, y + 13, 14, 1, '#8a8f99');
            R(c, x, y + 12, 1, 1, '#8a8f99');
            R(c, x + 3, y + 11, 1, 2, '#6b4a2f');
            R(c, x + 12, y + 11, 1, 2, '#6b4a2f');
            R(c, x + 1, y + 10, 14, 1, '#b24e37');
            R(c, x + 2, y + 5, 6, 5, '#3d86c6');
            R(c, x + 4.5, y + 5, 1, 5, '#f3d33c');
            R(c, x + 2, y + 7, 6, 1, '#f3d33c');
            R(c, x + 8, y + 6, 5, 4, '#4b9a46');
            R(c, x + 10, y + 6, 1, 4, '#e0483e');
            R(c, x + 6, y + 2, 4, 3, '#e0483e');
            R(c, x + 7.5, y + 2, 1, 3, '#ffffff');
            break;
        // ---- spring, more ----
        case 'daffodils':
            [
                [2, 4],
                [6, 2],
                [10, 5],
                [13, 3],
            ].forEach(([dx = 0, dy = 0]) => {
                R(c, x + dx, y + dy + 3, 1, 12 - dy - 3, '#3e7a37');
                R(c, x + dx + 1, y + dy + 6, 1, 4, '#55974a');
                R(c, x + dx - 1, y + dy, 3, 3, '#f6e68a');
                R(c, x + dx - 2, y + dy + 1, 5, 1, '#f6e68a');
                R(c, x + dx, y + dy + 1, 1, 2, '#e8952a');
            });
            R(c, x + 1, y + 13, 14, 2, '#3e7a37');
            break;
        case 'watering can':
            R(c, x + 3, y + 7, 8, 7, '#4f9ac8');
            R(c, x + 3, y + 7, 2, 7, '#78b8e0');
            R(c, x + 3, y + 13, 8, 1, '#3a7aa4');
            R(c, x + 5, y + 4, 4, 1, '#3a7aa4');
            R(c, x + 4, y + 4, 1, 3, '#3a7aa4');
            R(c, x + 9, y + 4, 1, 3, '#3a7aa4');
            for (let i = 0; i < 4; i++) R(c, x + 11 + i, y + 9 - i, 1, 1.5, '#4f9ac8');
            R(c, x + 14, y + 5, 2, 2, '#3a7aa4');
            if (Math.sin(t * 2 + x) > 0) {
                R(c, x + 15, y + 8, 0.5, 1, '#a8d4f2');
                R(c, x + 14, y + 10, 0.5, 1, '#a8d4f2');
            }
            break;
        case 'bunny': {
            const hop = Math.max(0, Math.sin(t * 3 + x)) > 0.9 ? 1 : 0;
            const by = y - hop;
            R(c, x + 4, by + 9, 8, 5, '#e8e0d4');
            R(c, x + 3, by + 11, 2, 3, '#e8e0d4');
            R(c, x + 11, by + 7, 4, 4, '#e8e0d4');
            R(c, x + 11, by + 2, 1, 5, '#e8e0d4');
            R(c, x + 13, by + 2, 1, 5, '#e8e0d4');
            R(c, x + 11, by + 3, 0.5, 3, '#f4a9bd');
            R(c, x + 13, by + 3, 0.5, 3, '#f4a9bd');
            R(c, x + 13, by + 8, 1, 1, '#2a2233');
            R(c, x + 14.5, by + 9, 0.5, 0.5, '#f4a9bd');
            R(c, x + 2, by + 9, 2, 2, '#ffffff');
            R(c, x + 4, by + 13, 8, 1, '#cfc5b6');
            break;
        }
        case 'wheelbarrow': {
            R(c, x + 1, y + 7, 11, 4, '#b24e37');
            R(c, x + 2, y + 11, 9, 1, '#8a3a28');
            R(c, x + 1, y + 7, 11, 1, '#c8644a');
            const colors = ['#f6b8cb', '#ffffff', '#f6e68a', '#c8b4f2', '#e0483e'];
            for (let i = 0; i < 9; i++)
                R(c, x + 2 + i, y + 5 + (i % 3 === 1 ? -1 : 0), 1, 2, i % 2 ? '#3e7a37' : (colors[i % colors.length] ?? '#ffffff'));
            R(c, x + 2, y + 12, 3, 3, '#3b3b46');
            R(c, x + 3, y + 13, 1, 1, '#8a8f99');
            R(c, x + 12, y + 9, 4, 1, '#6b4a2f');
            R(c, x + 9, y + 12, 1, 3, '#6b4a2f');
            break;
        }
        // ---- summer, more ----
        case 'ice cream cart':
            R(c, x + 1, y + 7, 13, 6, '#f4efe2');
            R(c, x + 1, y + 7, 13, 1, '#ffffff');
            for (let i = 0; i < 13; i += 3) R(c, x + 1 + i, y + 9, 1.5, 3, '#f4a9bd');
            R(c, x + 2, y + 1, 1, 6, '#8a8f99');
            R(c, x + 12, y + 1, 1, 6, '#8a8f99');
            for (let i = 0; i < 14; i++) R(c, x + 1 + i, y, 1, 2, Math.floor(i / 2) % 2 ? '#ffffff' : '#6fb6f0');
            R(c, x + 6, y + 4, 2, 3, '#e8b870');
            R(c, x + 5.5, y + 3, 3, 1.5, '#f4a9bd');
            R(c, x + 2, y + 13, 2, 2, '#3b3b46');
            R(c, x + 11, y + 13, 2, 2, '#3b3b46');
            break;
        case 'beach ball': {
            const bounce = Math.abs(Math.sin(t * 2 + x)) * 2;
            const by = y + 4 - bounce;
            R(c, x + 2, by + 1, 7, 5, '#ffffff');
            R(c, x + 3, by, 5, 7, '#ffffff');
            R(c, x + 3, by, 2, 7, '#e0483e');
            R(c, x + 2, by + 1, 1, 5, '#e0483e');
            R(c, x + 7, by + 1, 2, 5, '#3d86c6');
            R(c, x + 5, by, 2, 1, '#f3d33c');
            R(c, x + 4, by + 1, 1, 1, 'rgba(255,255,255,.7)');
            R(c, x + 10, y + 9, 5, 6, '#f3d33c');
            R(c, x + 10, y + 9, 5, 1, '#f6e68a');
            R(c, x + 11, y + 6, 3, 1, '#e8952a');
            R(c, x + 10, y + 7, 1, 2, '#e8952a');
            R(c, x + 14, y + 7, 1, 2, '#e8952a');
            break;
        }
        case 'strawberries':
            R(c, x + 1, y + 10, 14, 5, '#8a5a3b');
            R(c, x + 1, y + 10, 14, 1, '#a8754a');
            for (const [dx, dy] of [
                [2, 6],
                [6, 5],
                [10, 6],
                [13, 7],
            ] as const) {
                R(c, x + dx - 1, y + dy, 4, 3, '#3e7a37');
                R(c, x + dx, y + dy - 1, 2, 1, '#55974a');
            }
            for (const [dx, dy] of [
                [3, 9],
                [7, 8],
                [11, 9],
                [5, 11],
                [12, 12],
            ] as const) {
                R(c, x + dx, y + dy, 2, 2, '#e0303e');
                R(c, x + dx + 0.5, y + dy + 2, 1, 0.5, '#e0303e');
                R(c, x + dx, y + dy - 0.5, 2, 0.5, '#55974a');
                R(c, x + dx + 0.5, y + dy + 0.5, 0.5, 0.5, '#ffe08a');
            }
            break;
        case 'fountain': {
            R(c, x + 1, y + 10, 14, 5, '#b9ad97');
            R(c, x + 1, y + 10, 14, 1, '#d6d2ca');
            R(c, x + 2, y + 11, 12, 2, '#4d8fc0');
            R(c, x + 7, y + 4, 2, 7, '#c7c3ba');
            R(c, x + 5, y + 4, 6, 1, '#b9ad97');
            const p = (t * 3) % 1;
            R(c, x + 7.5, y, 1, 4, '#a8d4f2');
            R(c, x + 4 - p * 2, y + 1 + p * 9, 1, 1, '#a8d4f2');
            R(c, x + 11 + p * 2, y + 1 + p * 9, 1, 1, '#a8d4f2');
            R(c, x + 6, y + 1 + p * 3, 1, 1, '#e8f6ff');
            R(c, x + 9, y + 1 + p * 3, 1, 1, '#e8f6ff');
            break;
        }
        // ---- autumn, more ----
        case 'scarecrow': {
            const sway = Math.round(Math.sin(t * 1.5 + x) * 0.6);
            R(c, x + 7, y + 3, 2, 12, '#6b4a2f');
            R(c, x + 2 + sway, y + 6, 12, 1, '#6b4a2f');
            R(c, x + 4, y + 6, 8, 5, '#4b7aa8');
            R(c, x + 7, y + 7, 2, 2, '#c8644a');
            R(c, x + 2 + sway, y + 7, 2, 1, '#e8c860');
            R(c, x + 12 + sway, y + 7, 2, 1, '#e8c860');
            R(c, x + 5, y + 11, 6, 1, '#e8c860');
            R(c, x + 6, y + 2, 4, 4, '#e8d4a0');
            R(c, x + 6.5, y + 3, 1, 1, '#2a2233');
            R(c, x + 8.5, y + 3, 1, 1, '#2a2233');
            R(c, x + 4, y + 1, 8, 1, '#8a5a3b');
            R(c, x + 6, y - 1, 4, 2, '#8a5a3b');
            break;
        }
        case 'apple basket':
            R(c, x + 2, y + 8, 12, 7, '#b8864a');
            for (let i = 0; i < 12; i += 2) R(c, x + 2 + i, y + 8, 1, 7, '#9a6a34');
            R(c, x + 2, y + 11, 12, 1, '#9a6a34');
            R(c, x + 1, y + 7, 14, 1, '#c89a5a');
            for (const [dx, dy, col] of [
                [3, 5, '#d23b2b'],
                [6, 4, '#e0483e'],
                [9, 5, '#8ab838'],
                [12, 5, '#d23b2b'],
                [7, 2, '#e0483e'],
            ] as const) {
                R(c, x + dx, y + dy, 3, 3, col);
                R(c, x + dx, y + dy, 1, 1, 'rgba(255,255,255,.45)');
            }
            R(c, x + 8, y + 1, 0.5, 1, '#6b4a2f');
            R(c, x + 13, y + 13, 2, 2, '#d23b2b');
            break;
        case 'squirrel': {
            const nib = Math.sin(t * 6 + x) > 0.6 ? 0.5 : 0;
            R(c, x + 2, y + 4, 4, 9, '#c0602a');
            R(c, x + 1, y + 2, 4, 4, '#c0602a');
            R(c, x + 2, y + 5, 2, 6, '#d98a4a');
            R(c, x + 6, y + 8, 5, 6, '#b0522a');
            R(c, x + 9, y + 5, 4, 4, '#b0522a');
            R(c, x + 10, y + 4, 1, 1, '#b0522a');
            R(c, x + 11, y + 6, 1, 1, '#2a2233');
            R(c, x + 8, y + 10, 3, 4, '#e8c8a0');
            R(c, x + 11, y + 9 - nib, 2, 2, '#8a5a3b');
            R(c, x + 11, y + 9 - nib, 2, 0.5, '#5a3a22');
            for (const dx of [13, 14.5]) R(c, x + dx, y + 13, 1.5, 2, '#8a5a3b');
            break;
        }
        case 'corn sheaves':
            for (const dx of [1, 8]) {
                R(c, x + dx + 1, y + 9, 5, 6, '#d8b048');
                R(c, x + dx + 2, y + 1, 3, 9, '#e8c860');
                R(c, x + dx, y + 2, 2, 5, '#d8b048');
                R(c, x + dx + 5, y + 2, 2, 5, '#d8b048');
                R(c, x + dx + 1, y + 8, 5, 1, '#8a5a3b');
                for (let i = 0; i < 5; i++) R(c, x + dx + 1 + i, y + 10, 0.5, 5, '#b8903a');
            }
            R(c, x + 6, y + 11, 3, 4, '#e07b24');
            R(c, x + 7, y + 10, 1, 1, '#4a6a2a');
            break;
        // ---- winter, more ----
        case 'gingerbread house':
            R(c, x + 2, y + 7, 12, 8, '#b8743a');
            R(c, x + 2, y + 7, 2, 8, '#c8864a');
            for (let row = 0; row < 6; row++) R(c, x + 2 + row, y + 7 - row, 12 - row * 2, 1, '#f4f6fa');
            for (let i = 0; i < 12; i += 2) R(c, x + 2 + i, y + 7, 1, 1, ['#e0483e', '#4b9a46', '#f3d33c'][i % 3] ?? '#e0483e');
            R(c, x + 7, y + 10, 3, 5, '#6b4128');
            R(c, x + 3, y + 9, 3, 3, '#ffd77a');
            R(c, x + 3, y + 10.5, 3, 0.5, '#f4f6fa');
            R(c, x + 11, y + 9, 2, 2, '#e0483e');
            R(c, x + 11, y + 12, 2, 2, '#4b9a46');
            if (L) L.push([x + 3, y + 9, 3, 3]);
            break;
        case 'igloo':
            [
                [5, 4, 6],
                [3, 6, 10],
                [2, 8, 12],
                [1, 10, 14],
                [1, 12, 14],
            ].forEach(([dx = 0, dy = 0, w = 0], i) => {
                R(c, x + dx, y + dy, w, 2, i % 2 ? '#e8f2fa' : '#f4f8fc');
                R(c, x + dx, y + dy + 1.5, w, 0.5, '#b8d0e4');
                for (let b = (i % 2) * 2 + 1; b < w; b += 4) R(c, x + dx + b, y + dy, 0.5, 2, '#b8d0e4');
            });
            R(c, x + 6, y + 10, 4, 4, '#2a3a50');
            R(c, x + 6, y + 9, 4, 1, '#dce8f2');
            R(c, x + 1, y + 14, 14, 1, '#d8e4ee');
            break;
        case 'bird feeder':
            R(c, x + 7, y + 7, 2, 8, '#6b4a2f');
            R(c, x + 3, y + 5, 10, 3, '#b8864a');
            R(c, x + 3, y + 7, 10, 1, '#8a5a3b');
            R(c, x + 4, y + 5, 8, 1, '#e8c860');
            R(c, x + 2, y + 2, 12, 2, '#8a5a3b');
            R(c, x + 2, y + 1, 12, 1, '#f4f6fa');
            if (Math.sin(t * 0.8 + x) > -0.2) {
                R(c, x + 10, y + 3, 3, 2, '#8a5a3b');
                R(c, x + 10, y + 4, 2, 1.5, '#e0483e');
                R(c, x + 12.5, y + 3, 0.5, 0.5, '#2a2233');
                R(c, x + 13, y + 3.5, 1, 0.5, '#e0a020');
            }
            break;
        case 'candy canes':
            [
                [3, 2],
                [8, 0],
                [12, 3],
            ].forEach(([dx = 0, dy = 0]) => {
                for (let i = 0; i < 15 - dy - 2; i++) R(c, x + dx, y + dy + 2 + i, 2, 1, Math.floor(i / 2) % 2 ? '#ffffff' : '#e0303e');
                R(c, x + dx, y + dy, 3, 2, '#e0303e');
                R(c, x + dx + 1, y + dy, 1, 1, '#ffffff');
                R(c, x + dx + 3, y + dy + 1, 1, 2, '#ffffff');
            });
            R(c, x + 1, y + 13, 14, 2, '#f4f6fa');
            break;
        default: {
            // ice lantern: a block of ice with a candle in it
            R(c, x + 3, y + 5, 10, 10, '#bfe0f2');
            R(c, x + 3, y + 5, 10, 1, '#e8f6ff');
            R(c, x + 3, y + 5, 2, 10, '#dcf0fc');
            R(c, x + 11, y + 6, 2, 9, '#9ccbe6');
            R(c, x + 6, y + 9, 4, 5, '#f4efe2');
            const flicker = Math.sin(t * 8 + x) > 0 ? 0 : 0.5;
            R(c, x + 5, y + 4, 6, 6, 'rgba(255,200,90,.35)');
            R(c, x + 7, y + 5 + flicker, 2, 3 - flicker, '#ff9a2a');
            R(c, x + 7.5, y + 6, 1, 2, '#ffe08a');
            R(c, x + 7.5, y + 8, 1, 1, '#2a2233');
            if (L) L.push([x + 6, y + 6, 4, 3]);
        }
    }
}

/** A private project's building. */
export function drawProjectBuilding(c: Ctx, x: number, y: number, building: Building, t: number, L: Lights): void {
    if (building === 'workshop') workshop(c, x, y, t, L);
    else if (building === 'treehouse') treehouse(c, x, y, t, L);
    else if (building === 'victorian') victorian(c, x, y, t, L);
    else if (building === 'chapel') chapel(c, x, y, t, L);
    else windmill(c, x, y, t, L);
}

// ---------- the village square ----------

/**
 * The clock tower, 32 by 66 pixels from (x, y). Its clock shows the real time; when the stand-up is near,
 * the bell swings and notes fly out.
 */
export function clockTower(c: Ctx, x: number, y: number, now: Date, ringing: boolean, t: number, L: Lights): void {
    R(c, x + 2, y + 63, 30, 3, 'rgba(0,0,0,.2)');
    // Body: stone, light on the left.
    R(c, x + 4, y + 24, 24, 40, '#c7b9a0');
    R(c, x + 4, y + 24, 3, 40, '#d9cdb6');
    R(c, x + 21, y + 24, 7, 40, '#ab9c82');
    for (let row = 28; row < 64; row += 6) R(c, x + 4, y + row, 24, 1, '#b3a58b');
    R(c, x + 2, y + 60, 28, 4, '#9d907a');
    R(c, x + 12, y + 50, 8, 14, '#6b4128');
    R(c, x + 12, y + 49, 8, 1, '#4a2c1a');
    R(c, x + 18, y + 57, 1, 1, '#e7c35a');
    // Clock face with the hour and minute hands at the real time.
    R(c, x + 7, y + 28, 18, 18, '#5a4a3a');
    R(c, x + 8, y + 29, 16, 16, '#f4efe2');
    for (const [dx, dy] of [
        [7, 1],
        [14, 7],
        [7, 14],
        [1, 7],
    ])
        R(c, x + 8 + dx, y + 29 + dy, 1, 1, '#5a4a3a');
    const cx = x + 15.5,
        cy = y + 36.5;
    const hand = (turns: number, len: number, col: string): void => {
        const a = turns * Math.PI * 2 - Math.PI / 2;
        for (let r = 0; r <= len; r += 0.5) R(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1, 1, col);
    };
    const minutes = now.getMinutes() + now.getSeconds() / 60;
    hand(((now.getHours() % 12) + minutes / 60) / 12, 4, '#2a2233');
    hand(minutes / 60, 6, '#2a2233');
    R(c, cx - 0.5, cy - 0.5, 2, 2, '#c2412b');
    // A small lantern above the door; the clock face itself must stay readable at night.
    R(c, x + 15, y + 46, 2, 2, '#ffd77a');
    if (L) L.push([x + 15, y + 46, 2, 2]);
    // Belfry with the bell.
    R(c, x + 3, y + 22, 26, 3, '#8a7a62');
    R(c, x + 5, y + 10, 22, 12, '#3b3346');
    R(c, x + 5, y + 10, 3, 12, '#8a7a62');
    R(c, x + 24, y + 10, 3, 12, '#6e604b');
    const swing = ringing ? Math.round(Math.sin(t * 9) * 3) : 0;
    R(c, x + 13 + swing, y + 12, 6, 2, '#d8a630');
    R(c, x + 12 + swing, y + 14, 8, 5, '#e8b83a');
    R(c, x + 12 + swing, y + 14, 2, 5, '#f6d27a');
    R(c, x + 11 + swing, y + 19, 10, 2, '#c08f22');
    R(c, x + 15 + swing * 2, y + 21, 2, 1, '#8a6418');
    // Roof and flag.
    for (let k = 0; k < 8; k++) {
        const hw = 2 + k * 1.75;
        R(c, x + 16 - hw, y + 2 + k, hw, 1, '#b24e37');
        R(c, x + 16, y + 2 + k, hw, 1, '#8f3b2a');
    }
    R(c, x + 15, y - 6, 1, 8, '#3b3b46');
    const wave = Math.round(Math.sin(t * 4));
    R(c, x + 16, y - 6, 6, 3 + wave, '#3d86c6');
    if (ringing) {
        // Notes fly up from the bell.
        for (let i = 0; i < 3; i++) {
            const p = (t * 0.8 + i / 3) % 1;
            const nx = x + (i % 2 ? 30 : -4) + (i % 2 ? p * 8 : -p * 8),
                ny = y + 14 - p * 18;
            const col = `rgba(255,236,150,${(1 - p).toFixed(2)})`;
            R(c, nx, ny, 2, 2, col);
            R(c, nx + 1, ny - 4, 1, 4, col);
            R(c, nx + 2, ny - 4, 2, 1, col);
        }
    }
}

/** A mailbox at the front of a house. The red flag goes up when there is a letter you did not open yet. */
export function mailbox(c: Ctx, x: number, y: number, flagUp: boolean, t: number): void {
    R(c, x + 1, y + 13, 7, 1, 'rgba(0,0,0,.18)');
    R(c, x + 3, y + 6, 2, 8, '#6b4a2f');
    R(c, x, y, 8, 6, '#3d6f8f');
    R(c, x, y, 8, 1, '#5a8db0');
    R(c, x, y + 1, 1, 5, '#5a8db0');
    R(c, x + 7, y + 1, 1, 5, '#2b5370');
    R(c, x + 2, y + 3, 4, 1, '#22303f');
    if (flagUp) {
        const wave = Math.round(Math.sin(t * 6) * 0.6);
        R(c, x + 8, y - 5, 1, 8, '#8a8f99');
        R(c, x + 9, y - 5 + wave, 4, 3, '#d23b2b');
    } else {
        R(c, x + 8, y + 2, 1, 3, '#8a8f99');
        R(c, x + 8, y + 4, 4, 1, '#a82a20');
    }
}

// Lamp post: frame in the resident's colour, light shows the helper.
// Off = no helper, steady = helper on the way or at work, blinking orange = helper waiting for you.
export function lamp(c: Ctx, lx: number, ly: number, col: string, state: LampState, t: number, L: Lights): void {
    const waiting = state === 'waiting';
    const on = state === 'working' || (waiting && Math.floor(t * 2) % 2 === 0);
    const glass = on ? (waiting ? '#ff9a6a' : '#ffd77a') : '#56606e';
    if (on) {
        R(c, lx - 4, ly - 2, 16, 13, 'rgba(255,215,120,.22)');
        R(c, lx - 2, ly, 12, 9, 'rgba(255,215,120,.3)');
    }
    // Post with a light edge, rings and a foot.
    R(c, lx + 3, ly + 8, 2, 28, '#3b3b46');
    R(c, lx + 3, ly + 8, 0.5, 27, '#5a5a6a');
    R(c, lx + 2.5, ly + 16, 3, 1, '#2f2f38');
    R(c, lx + 2, ly + 32, 4, 1.5, '#2f2f38');
    R(c, lx + 1, ly + 35, 6, 2, '#2f2f38');
    R(c, lx + 1, ly + 35, 6, 0.5, '#4a4a58');
    // Lantern: a pointed cap, a frame in the resident's colour and four panes.
    R(c, lx + 3, ly - 4, 2, 1.5, '#2f2f38');
    R(c, lx + 2, ly - 2.5, 4, 1.5, '#2f2f38');
    R(c, lx - 1, ly - 1, 10, 2, '#2f2f38');
    R(c, lx - 1, ly - 1, 10, 0.5, '#4a4a58');
    R(c, lx, ly + 1, 8, 7, col);
    R(c, lx + 1, ly + 2, 6, 5, glass);
    R(c, lx + 3.75, ly + 2, 0.5, 5, 'rgba(30,30,40,.6)');
    R(c, lx + 1, ly + 4.25, 6, 0.5, 'rgba(30,30,40,.6)');
    R(c, lx + 1.5, ly + 2.5, 1.5, 0.5, 'rgba(255,255,255,.5)');
    R(c, lx + 1, ly + 8, 6, 1, '#2f2f38');
    if (on && L) L.push([lx + 1, ly + 2, 6, 5, glass]);
}

export function forSale(c: Ctx, x: number, y: number): void {
    R(c, x + 53, y + 30, 2, 16, '#7a5434');
    R(c, x + 48, y + 26, 12, 8, '#f1ead8');
    R(c, x + 50, y + 28, 8, 1, '#b24e37');
    R(c, x + 50, y + 31, 5, 1, '#8e9886');
}

/** A pennant on a pole: the house is in the bundle shown on the map (ADR 0064). */
export function pennant(c: Ctx, x: number, y: number, t: number): void {
    R(c, x, y, 1, 16, '#5b3f26');
    R(c, x - 1, y - 1, 3, 1, '#d9b44a');
    const wave = Math.round(Math.sin(t / 300) * 1);
    for (let i = 0; i < 9; i++) {
        const h = Math.max(1, 6 - Math.floor((i * 6) / 9));
        R(c, x + 1 + i, y + 1 + Math.floor((6 - h) / 2) + (i > 4 ? wave : 0), 1, h, i % 3 === 2 ? '#c9452f' : '#f0c43a');
    }
}

export function cobweb(c: Ctx, x: number, y: number): void {
    const col = 'rgba(240,240,245,.9)';
    for (let i = 0; i < 7; i++) {
        R(c, x + i, y, 1, 1, col);
        R(c, x, y + i, 1, 1, col);
        if (i < 6) R(c, x + i, y + i, 1, 1, col);
    }
    [
        [3, 1],
        [4, 2],
        [1, 3],
        [2, 4],
        [5, 3],
        [3, 5],
    ].forEach(([a, b]) => R(c, x + a, y + b, 1, 1, col));
}

// ---------- animals ----------

export interface AnimalOptions {
    flip?: boolean;
    lie?: boolean;
    graze?: boolean;
    step?: number | boolean;
    wag?: number | boolean;
    sick?: boolean;
}
export function animal(c: Ctx, sp: Species, x: number, y: number, o: AnimalOptions = {}): void {
    x = Math.round(x);
    y = Math.round(y);
    c.save();
    if (o.flip) {
        c.translate(x * 2 + 14, 0);
        c.scale(-1, 1);
    }
    const b = o.lie ? 2 : 0,
        g = o.graze ? 2 : 0,
        st = o.step ? 1 : 0;
    const legs = (xs: number[], col: string): void => {
        if (!o.lie) xs.forEach((lx, i) => R(c, x + lx, y + 8, 1, 2 - (i % 2 ? st : 0), col));
    };
    R(c, x, y + 10, 14, 1, 'rgba(0,0,0,.2)');
    if (sp === 'dog') {
        legs([2, 4, 8, 10], '#5a3a24');
        const wag = o.lie ? 0 : o.wag ? 1 : 0;
        R(c, x, y + 3 + b, 1, 2, '#b07a4a');
        R(c, x - 1, y + 1 + b + wag, 1, 2, '#b07a4a');
        R(c, x + 1, y + 4 + b, 10, 4, '#b07a4a');
        R(c, x + 2, y + 7 + b, 8, 1, '#d9b07a');
        const hy = y + 1 + b + g;
        R(c, x + 10, hy, 4, 4, '#b07a4a');
        R(c, x + 13, hy + 2, 2, 2, '#d9b07a');
        R(c, x + 14, hy + 2, 1, 1, '#2a2233');
        R(c, x + 10, hy, 2, 3, '#7a4e2e');
        R(c, x + 12, hy + 1, 1, 1, '#2a2233');
        R(c, x + 10, hy + 4, 3, 1, '#c2412b');
        // A shine in the eye, a floppy ear, a tag on the collar, a light back and a patch.
        R(c, x + 12, hy + 1, 0.5, 0.5, '#ffffff');
        R(c, x + 10, hy + 2.5, 1.5, 1.5, '#6a4226');
        R(c, x + 11.5, hy + 4.5, 1, 1, '#f0c040');
        R(c, x + 1, y + 4 + b, 10, 0.5, '#c8925a');
        R(c, x + 5, y + 5 + b, 2.5, 1.5, '#8f5f36');
        R(c, x + 14, hy + 2, 0.5, 0.5, '#5a4050');
    } else if (sp === 'cat') {
        legs([2, 4, 8, 10], '#b8742e');
        R(c, x, y + 1 + b, 1, 4, '#e09a4a');
        R(c, x + 1, y + 1 + b, 1, 1, '#e09a4a');
        R(c, x + 1, y + 4 + b, 10, 4, '#e09a4a');
        R(c, x + 4, y + 4 + b, 1, 2, '#b8742e');
        R(c, x + 7, y + 4 + b, 1, 2, '#b8742e');
        const hy = y + 2 + b + g;
        R(c, x + 10, hy, 4, 4, '#e09a4a');
        R(c, x + 10, hy - 1, 1, 1, '#e09a4a');
        R(c, x + 13, hy - 1, 1, 1, '#e09a4a');
        R(c, x + 12, hy + 1, 1, 1, '#2a2233');
        R(c, x + 13, hy + 2, 1, 1, '#e8a8a8');
        // Green eyes, pink in the ears, whiskers and stripes on the back.
        R(c, x + 12, hy + 1, 1, 1, '#6fb04f');
        R(c, x + 12.25, hy + 1, 0.5, 1, '#2a2233');
        R(c, x + 10.25, hy - 0.5, 0.5, 0.5, '#e8a8a8');
        R(c, x + 13.25, hy - 0.5, 0.5, 0.5, '#e8a8a8');
        R(c, x + 14, hy + 2, 1.5, 0.5, 'rgba(255,255,255,.8)');
        R(c, x + 14, hy + 3, 1.5, 0.5, 'rgba(255,255,255,.6)');
        R(c, x + 2.5, y + 4 + b, 0.5, 1.5, '#b8742e');
        R(c, x + 9.5, y + 4 + b, 0.5, 1.5, '#b8742e');
        R(c, x + 1, y + 7.5 + b, 10, 0.5, '#f2c690');
    } else if (sp === 'rabbit') {
        if (!o.lie) {
            R(c, x + 4, y + 8, 2, 2, '#a8927a');
            R(c, x + 8, y + 8, 2, 2 - st, '#a8927a');
        }
        R(c, x + 2, y + 5 + b, 2, 2, '#ffffff');
        R(c, x + 3, y + 4 + b, 7, 4, '#c9b49a');
        R(c, x + 3, y + 7 + b, 7, 1, '#b39e84');
        const hy = y + 2 + b + g;
        R(c, x + 9, hy, 4, 4, '#c9b49a');
        R(c, x + 9, hy - 4, 1, 4, '#c9b49a');
        R(c, x + 11, hy - 4, 1, 4, '#c9b49a');
        R(c, x + 11, hy + 1, 1, 1, '#2a2233');
        R(c, x + 12, hy + 2, 1, 1, '#e8a8a8');
        // Pink inside the ears, a shine in the eye and a fluffy tail.
        R(c, x + 9.25, hy - 3.5, 0.5, 3, '#e8b4b4');
        R(c, x + 11.25, hy - 3.5, 0.5, 3, '#e8b4b4');
        R(c, x + 11, hy + 1, 0.5, 0.5, '#ffffff');
        R(c, x + 1.5, y + 4.5 + b, 1.5, 1.5, '#ffffff');
        R(c, x + 3.5, y + 4 + b, 6, 0.5, '#dcc8ae');
    } else if (sp === 'chicken') {
        if (!o.lie) {
            R(c, x + 5, y + 8, 1, 2, '#e0a020');
            R(c, x + 7, y + 8, 1, 2 - st, '#e0a020');
        }
        R(c, x + 2, y + 3 + b, 2, 3, '#ffffff');
        R(c, x + 3, y + 4 + b, 7, 4, '#ffffff');
        R(c, x + 3, y + 7 + b, 7, 1, '#e2ddd2');
        R(c, x + 5, y + 5 + b, 3, 2, '#e6e0d4');
        const hy = y + 1 + b + g;
        R(c, x + 8, hy, 3, 4, '#ffffff');
        R(c, x + 9, hy - 1, 2, 1, '#d23b2b');
        R(c, x + 11, hy + 1, 2, 1, '#e0a020');
        R(c, x + 10, hy + 3, 1, 1, '#d23b2b');
        R(c, x + 9, hy + 1, 1, 1, '#2a2233');
        // Feathers in the wing and tail, a shine in the eye.
        R(c, x + 5, y + 6 + b, 3, 0.5, '#cfc8ba');
        R(c, x + 5.5, y + 5.5 + b, 2, 0.5, '#d8d2c6');
        R(c, x + 1.5, y + 2.5 + b, 1, 1, '#f4f0e6');
        R(c, x + 2, y + 3 + b, 0.5, 2, '#d8d2c6');
        R(c, x + 9, hy + 1, 0.5, 0.5, '#ffffff');
    } else if (sp === 'parrot') {
        if (!o.lie) {
            R(c, x + 6, y + 8, 1, 2, '#5a5a66');
            R(c, x + 8, y + 8, 1, 2 - st, '#5a5a66');
        }
        // A long tail in red and blue that hangs down, an upright green body with a yellow belly and a blue wing.
        R(c, x + 3, y + 6 + b, 2, 1, '#d23b2b');
        R(c, x + 2, y + 7 + b, 2, 1, '#d23b2b');
        R(c, x + 1, y + 8 + b - b / 2, 2, 1, '#2f6fd0');
        R(c, x + 5, y + 2 + b, 5, 6, '#3fa34d');
        R(c, x + 8, y + 4 + b, 2, 4, '#e8c840');
        R(c, x + 4, y + 3 + b, 3, 4, '#2f6fd0');
        R(c, x + 4, y + 6 + b, 3, 1, '#d23b2b');
        const hy = y - 1 + b + g;
        R(c, x + 7, hy, 4, 4, '#3fa34d');
        R(c, x + 8, hy - 0.5, 2, 0.5, '#6cc070');
        R(c, x + 9, hy + 1, 1.5, 1.5, '#ffffff');
        R(c, x + 9.5, hy + 1.5, 0.5, 0.5, '#2a2233');
        // The hooked beak.
        R(c, x + 11, hy + 1, 1.5, 1, '#3a3346');
        R(c, x + 11, hy + 2, 2, 1, '#3a3346');
        R(c, x + 12, hy + 3, 1, 1, '#3a3346');
        R(c, x + 11, hy + 3, 1, 0.5, '#8a8a96');
    } else if (sp === 'turtle') {
        // Short stubby legs, a domed green shell with darker plates and a light rim, a head that pokes out.
        if (!o.lie) {
            R(c, x + 3, y + 8, 1.5, 1.5 - st / 2, '#7a9a4a');
            R(c, x + 8, y + 8, 1.5, 1.5, '#7a9a4a');
        }
        R(c, x + 1.5, y + 6.5 + b, 1, 1, '#7a9a4a');
        R(c, x + 2, y + 4 + b, 9, 4, '#4a7a3a');
        R(c, x + 3, y + 3 + b, 7, 1, '#4a7a3a');
        R(c, x + 4, y + 2.5 + b, 5, 0.5, '#5a8a46');
        R(c, x + 2, y + 7.5 + b, 9, 0.5, '#d9c46a');
        R(c, x + 4, y + 4 + b, 2, 2, '#365a2c');
        R(c, x + 7, y + 4 + b, 2, 2, '#365a2c');
        R(c, x + 5.5, y + 5.5 + b, 2, 1.5, '#365a2c');
        R(c, x + 4.5, y + 3.5 + b, 1, 0.5, '#7aa860');
        const hy = y + 4 + b + g;
        R(c, x + 11, hy + 1, 1.5, 2, '#7a9a4a');
        R(c, x + 12, hy, 2.5, 2.5, '#8aac56');
        R(c, x + 13, hy + 0.5, 1, 1, '#2a2233');
        R(c, x + 13, hy + 0.5, 0.5, 0.5, '#ffffff');
        R(c, x + 13.5, hy + 2, 1, 0.5, '#5a7a3a');
    } else if (sp === 'guineaPig') {
        if (!o.lie) {
            R(c, x + 3, y + 8, 1, 1.5, '#e8a8a8');
            R(c, x + 8, y + 8, 1, 1.5 - st / 2, '#e8a8a8');
        }
        // A round body without a tail, in white with ginger and dark patches, a blunt head with petal ears.
        R(c, x + 1, y + 4 + b, 10, 4, '#f4efe2');
        R(c, x + 2, y + 3 + b, 8, 1, '#f4efe2');
        R(c, x + 1, y + 7 + b, 10, 1, '#ddd6c6');
        R(c, x + 1, y + 4 + b, 3.5, 3, '#d9893a');
        R(c, x + 2, y + 3 + b, 2.5, 1, '#d9893a');
        R(c, x + 6, y + 3 + b, 2.5, 2.5, '#4a3a30');
        R(c, x + 2, y + 3 + b, 6, 0.5, 'rgba(255,255,255,.35)');
        const hy = y + 3 + b + g;
        R(c, x + 9.5, hy, 4, 4, '#d9893a');
        R(c, x + 12, hy + 1.5, 1.5, 2.5, '#f4efe2');
        R(c, x + 9.5, hy - 0.5, 1.5, 1, '#e8a8a8');
        R(c, x + 11, hy + 1, 1, 1, '#2a2233');
        R(c, x + 11, hy + 1, 0.5, 0.5, '#ffffff');
        R(c, x + 13, hy + 2.5, 0.5, 0.5, '#c27a7a');
    } else if (sp === 'pig') {
        legs([2, 4, 7, 9], '#c97a86');
        // A curly tail, a round pink body with a darker belly.
        R(c, x - 1, y + 3 + b, 1, 1, '#e79aa5');
        R(c, x - 0.5, y + 2 + b, 1, 1, '#e79aa5');
        R(c, x, y + 3 + b, 11, 5, '#f2b1bb');
        R(c, x + 1, y + 2 + b, 9, 1, '#f2b1bb');
        R(c, x, y + 7 + b, 11, 1, '#d9909c');
        R(c, x + 2, y + 3 + b, 7, 0.5, '#f9d0d6');
        const hy = y + 1 + b + g;
        R(c, x + 10, hy + 1, 4, 4, '#f2b1bb');
        R(c, x + 10, hy, 1.5, 1.5, '#d9909c');
        R(c, x + 12.5, hy, 1.5, 1.5, '#d9909c');
        R(c, x + 12, hy + 2, 1, 1, '#2a2233');
        R(c, x + 12, hy + 2, 0.5, 0.5, '#ffffff');
        // The snout with its nostrils, and a bit of mud on the side.
        R(c, x + 13, hy + 3, 2, 2, '#e48b98');
        R(c, x + 13.5, hy + 3.5, 0.5, 0.5, '#9a4a56');
        R(c, x + 14.5, hy + 3.5, 0.5, 0.5, '#9a4a56');
        R(c, x + 3, y + 6 + b, 2, 1, '#8a6a4a');
    } else if (sp === 'goat') {
        legs([2, 4, 7, 9], '#5a4636');
        // A short tail up, a brown coat with a light belly and a dark stripe down the back.
        R(c, x - 0.5, y + 2 + b, 1, 1.5, '#8a6a4a');
        R(c, x, y + 3 + b, 11, 4, '#a8825c');
        R(c, x, y + 7 + b, 11, 1, '#e8dcc6');
        R(c, x + 1, y + 3 + b, 9, 0.5, '#6a4e36');
        const hy = y + b + g;
        R(c, x + 9, hy + 2, 2, 3, '#a8825c');
        R(c, x + 10, hy, 3.5, 3, '#a8825c');
        R(c, x + 12.5, hy + 1, 2, 2, '#e8dcc6');
        R(c, x + 11.5, hy + 0.5, 1, 1, '#2a2233');
        R(c, x + 11.5, hy + 0.5, 0.5, 0.5, '#f0c040');
        // Horns that curl back, an ear that sticks out, a nostril and a beard.
        R(c, x + 10.5, hy - 1.5, 1, 1.5, '#d9c9a0');
        R(c, x + 9.5, hy - 2, 1.5, 0.5, '#d9c9a0');
        R(c, x + 9, hy + 1, 1.5, 0.5, '#8a6a4a');
        R(c, x + 14, hy + 1.5, 0.5, 0.5, '#5a4636');
        R(c, x + 12.5, hy + 3, 1, 1.5, '#e8dcc6');
    } else if (sp === 'alpaca') {
        legs([2, 4, 7, 9], '#8a7258');
        // A fluffy cream body with a tuft of a tail, a long upright neck and a small head with banana ears.
        R(c, x - 0.5, y + 3 + b, 1.5, 1.5, '#efe2c4');
        R(c, x, y + 3 + b, 11, 5, '#efe2c4');
        R(c, x + 1, y + 2 + b, 8, 1, '#efe2c4');
        R(c, x, y + 7 + b, 11, 1, '#d9c8a4');
        for (const [wx, wy] of [
            [1.5, 3],
            [4, 2.5],
            [6.5, 3],
            [2.5, 5],
            [5.5, 4.5],
            [8, 5],
        ] as const)
            R(c, x + wx, y + wy + b, 1, 0.5, '#fbf4e2');
        const hy = y - 4 + b + g;
        R(c, x + 9, hy + 3, 2.5, 6, '#efe2c4');
        R(c, x + 9, hy + 3, 0.5, 6, '#d9c8a4');
        R(c, x + 9.5, hy, 3.5, 3.5, '#efe2c4');
        R(c, x + 9.5, hy - 1.5, 1, 1.5, '#d9c8a4');
        R(c, x + 11.5, hy - 1.5, 1, 1.5, '#d9c8a4');
        R(c, x + 9.5, hy - 0.5, 3.5, 1, '#fbf4e2');
        R(c, x + 12.5, hy + 1.5, 1.5, 1.5, '#c8b48a');
        R(c, x + 11.5, hy + 1, 1, 1, '#2a2233');
        R(c, x + 11.5, hy + 1, 0.5, 0.5, '#ffffff');
        R(c, x + 13.5, hy + 2, 0.5, 0.5, '#5a4636');
    } else if (sp === 'horse') {
        legs([1, 3, 8, 10], '#4a2e1c');
        // A chestnut body with a dark tail and mane, a neck up and a long head with a white blaze.
        R(c, x - 1, y + 3 + b, 1.5, 4, '#3a2418');
        R(c, x - 1.5, y + 6 + b, 1, 2, '#3a2418');
        R(c, x, y + 3 + b, 12, 5, '#9a5a32');
        R(c, x, y + 7 + b, 12, 1, '#7a4426');
        R(c, x + 1, y + 3 + b, 10, 0.5, '#b8744a');
        const hy = y - 2 + b + g;
        R(c, x + 9, hy + 2, 3, 4, '#9a5a32');
        R(c, x + 10.5, hy, 3, 3, '#9a5a32');
        R(c, x + 12.5, hy + 1, 2.5, 3, '#9a5a32');
        R(c, x + 8.5, hy + 1, 1.5, 5, '#3a2418');
        R(c, x + 10, hy - 0.5, 1.5, 1.5, '#3a2418');
        R(c, x + 11, hy - 1.5, 1, 1.5, '#7a4426');
        R(c, x + 13, hy + 0.5, 1, 2.5, '#f4efe2');
        R(c, x + 11.5, hy + 1, 1, 1, '#2a2233');
        R(c, x + 11.5, hy + 1, 0.5, 0.5, '#ffffff');
        R(c, x + 14.5, hy + 3, 0.5, 0.5, '#3a2418');
        if (!o.lie) {
            R(c, x + 1, y + 9.5, 1, 0.5, '#2a2233');
            R(c, x + 10, y + 9.5, 1, 0.5, '#2a2233');
        }
    } else if (sp === 'cow') {
        legs([1, 3, 7, 9], '#6a5a50');
        R(c, x - 1, y + 3 + b, 1, 3, '#3a3346');
        R(c, x, y + 3 + b, 11, 5, '#f4f1ec');
        R(c, x, y + 7 + b, 11, 1, '#dcd6cc');
        R(c, x + 2, y + 4 + b, 3, 2, '#3a3346');
        R(c, x + 7, y + 5 + b, 2, 2, '#3a3346');
        const hy = y + 1 + b + g;
        R(c, x + 10, hy, 4, 5, '#f4f1ec');
        R(c, x + 10, hy + 3, 4, 2, '#e8a8a8');
        R(c, x + 10, hy - 1, 1, 1, '#d9c9a0');
        R(c, x + 13, hy - 1, 1, 1, '#d9c9a0');
        R(c, x + 12, hy + 1, 1, 1, '#2a2233');
        // Nostrils, a shine in the eye, a bell and a tuft on the tail.
        R(c, x + 11, hy + 4, 0.5, 0.5, '#a86a6a');
        R(c, x + 13, hy + 4, 0.5, 0.5, '#a86a6a');
        R(c, x + 12, hy + 1, 0.5, 0.5, '#ffffff');
        R(c, x + 11, hy + 5, 1.5, 1.5, '#e0a020');
        R(c, x + 11.5, hy + 6, 0.5, 0.5, '#8a6418');
        R(c, x - 1.5, y + 5.5 + b, 1, 1, '#3a3346');
        R(c, x, y + 3 + b, 11, 0.5, '#ffffff');
    } else {
        legs([2, 4, 7, 9], '#3a3346');
        R(c, x + 2, y + 2 + b, 8, 1, '#f3f1ea');
        R(c, x + 1, y + 3 + b, 10, 5, '#f3f1ea');
        R(c, x + 1, y + 7 + b, 10, 1, '#d9d4c8');
        R(c, x + 3, y + 3 + b, 1, 1, '#ffffff');
        R(c, x + 6, y + 4 + b, 1, 1, '#ffffff');
        const hy = y + 2 + b + g;
        R(c, x + 10, hy, 4, 4, '#3a3346');
        R(c, x + 10, hy - 1, 1, 1, '#3a3346');
        R(c, x + 12, hy + 1, 1, 1, '#ffffff');
        // Curls in the wool, an ear and a dark nose.
        for (const [wx, wy] of [
            [2, 3.5],
            [4.5, 3],
            [7, 3.5],
            [3, 5.5],
            [5.5, 5],
            [8, 5.5],
            [9.5, 4],
        ] as const) {
            R(c, x + wx, y + wy + b, 1, 0.5, '#ffffff');
            R(c, x + wx, y + wy + 0.5 + b, 1, 0.5, '#e0dbcf');
        }
        R(c, x + 13.5, hy + 0.5, 1, 1, '#3a3346');
        R(c, x + 12.5, hy + 1, 0.5, 0.5, '#2a2233');
        R(c, x + 13, hy + 3, 1, 0.5, '#24202c');
    }
    if (o.sick) R(c, x, y + 2 + b, 14, 7, 'rgba(120,200,70,.38)');
    c.restore();
}

export function bubble(c: Ctx, x: number, y: number, kind: BubbleKind): void {
    x = Math.round(x);
    y = Math.round(y);
    R(c, x - 1, y - 1, 11, 10, '#2a2233');
    R(c, x, y, 9, 8, '#ffffff');
    R(c, x + 2, y + 9, 3, 1, '#2a2233');
    R(c, x + 3, y + 10, 1, 1, '#2a2233');
    const ix = x + 1,
        iy = y + 1;
    if (kind === 'hungry') {
        R(c, ix, iy + 3, 7, 3, '#e2c060');
        R(c, ix + 1, iy + 1, 1, 2, '#c9a440');
        R(c, ix + 3, iy, 1, 3, '#c9a440');
        R(c, ix + 5, iy + 1, 1, 2, '#c9a440');
    } else if (kind === 'sick') {
        for (let i = 0; i < 6; i++) {
            R(c, ix + 1 + i, iy + i, 1, 1, '#c2412b');
            R(c, ix + 6 - i, iy + i, 1, 1, '#c2412b');
        }
    } else if (kind === 'restless') {
        const o = '#e08a1e';
        R(c, ix + 3, iy, 3, 1, o);
        R(c, ix + 2, iy + 1, 3, 1, o);
        R(c, ix + 1, iy + 2, 5, 1, o);
        R(c, ix + 3, iy + 3, 3, 1, o);
        R(c, ix + 2, iy + 4, 3, 1, o);
        R(c, ix + 1, iy + 5, 2, 1, o);
    } else if (kind === 'chatty') {
        R(c, ix + 1, iy + 3, 1, 1, '#2a2233');
        R(c, ix + 3, iy + 3, 1, 1, '#2a2233');
        R(c, ix + 5, iy + 3, 1, 1, '#2a2233');
    } else if (kind === 'wait') {
        R(c, ix + 2, iy + 1, 2, 4, '#c2412b');
        R(c, ix + 2, iy + 6, 2, 1, '#c2412b');
    }
}

export function moodFx(c: Ctx, mood: Mood | null, x: number, y: number, t: number): void {
    if (mood === 'sick')
        for (let i = 0; i < 2; i++) {
            const q = (t * 0.6 + i / 2) % 1;
            R(c, x + 11, y - 1 - q * 8, 2 + q * 2, 2 + q * 2, `rgba(140,210,90,${((1 - q) * 0.8).toFixed(2)})`);
        }
    if (mood === 'asleep') heart(c, x + 11, y - 2, t);
}

/** A small heart that floats up and fades: approved, ready to merge. */
export function heart(c: Ctx, x: number, y: number, t: number): void {
    const q = (t * 0.45) % 1,
        hx = x + Math.sin(q * 6) * 1,
        hy = y - q * 9,
        a = (1 - q * 0.8).toFixed(2);
    const col = `rgba(232,72,104,${a})`;
    R(c, hx, hy, 2, 1, col);
    R(c, hx + 3, hy, 2, 1, col);
    R(c, hx, hy + 1, 5, 1, col);
    R(c, hx + 1, hy + 2, 3, 1, col);
    R(c, hx + 2, hy + 3, 1, 1, col);
    R(c, hx + 0.5, hy + 0.5, 0.5, 0.5, `rgba(255,220,230,${a})`);
}

/**
 * A kennel, 14 by 12 pixels: a wooden box with a pitched roof and a dark doorway. `occupant` draws who lies
 * inside, clipped to the doorway.
 */
export function kennel(c: Ctx, x: number, y: number, roof = '#b24e37', occupant?: (c: Ctx) => void): void {
    R(c, x + 1, y + 12, 13, 1.5, 'rgba(0,0,0,.18)');
    R(c, x + 1, y + 4, 12, 8, '#c9955a');
    R(c, x + 1, y + 7, 12, 0.5, '#a8763f');
    R(c, x + 1, y + 10, 12, 0.5, '#a8763f');
    R(c, x + 12, y + 4, 1, 8, '#a8763f');
    R(c, x, y + 3, 14, 2, roof);
    R(c, x + 2, y + 1, 10, 2, roof);
    R(c, x + 4, y, 6, 1, roof);
    R(c, x + 3, y + 1.5, 8, 0.5, 'rgba(255,255,255,.18)');
    R(c, x + 4, y + 6, 6, 6, '#3a2a22');
    R(c, x + 5, y + 5, 4, 1, '#3a2a22');
    if (occupant) {
        c.save();
        c.beginPath();
        c.rect(x + 4, y + 5, 6, 7);
        c.clip();
        occupant(c);
        c.restore();
    }
}

/**
 * A big kennel for a pack (ADR 0078), 14 by 24 pixels: two storeys with a doorway each, where two kennels would
 * stand. `occupants` draw who looks out of the upper and the lower door, clipped to it; `more` puts a small sign
 * on the roof when there are more than fit.
 */
export function bigKennel(
    c: Ctx,
    x: number,
    y: number,
    roof: string,
    occupants: ((c: Ctx, dx: number, dy: number) => void)[],
    more = false,
): void {
    R(c, x + 1, y + 24, 13, 1.5, 'rgba(0,0,0,.18)');
    R(c, x + 1, y + 4, 12, 20, '#c9955a');
    for (const dy of [7, 10, 13, 16, 19, 22]) R(c, x + 1, y + dy, 12, 0.5, '#a8763f');
    R(c, x + 12, y + 4, 1, 20, '#a8763f');
    R(c, x, y + 3, 14, 2, roof);
    R(c, x + 2, y + 1, 10, 2, roof);
    R(c, x + 4, y, 6, 1, roof);
    R(c, x + 3, y + 1.5, 8, 0.5, 'rgba(255,255,255,.18)');
    // A ledge between the storeys.
    R(c, x, y + 13, 14, 1.5, roof);
    const doors: [number, number, number][] = [
        [x + 4, y + 6, 6],
        [x + 4, y + 17, 7],
    ];
    doors.forEach(([dx, dy, h], i) => {
        R(c, dx, dy, 6, h, '#3a2a22');
        R(c, dx + 1, dy - 1, 4, 1, '#3a2a22');
        const occupant = occupants[i];
        if (!occupant) return;
        c.save();
        c.beginPath();
        c.rect(dx, dy - 1, 6, h + 1);
        c.clip();
        occupant(c, dx - 7, dy - 3);
        c.restore();
    });
    if (more) {
        R(c, x + 10, y - 3, 5, 4, '#f3e2b8');
        R(c, x + 11, y - 2, 3, 0.75, '#5a4630');
        R(c, x + 12, y - 3, 0.75, 3, '#5a4630');
        R(c, x + 11, y - 2, 0.75, 0.75, '#5a4630');
    }
}

/** A lead between a helper's hand and an animal's collar, sagging a little. */
export function lead(c: Ctx, x0: number, y0: number, x1: number, y1: number): void {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
        const f = i / n;
        R(c, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * 3, 0.75, 0.75, '#8a3b2b');
    }
}

/**
 * A board beside the barn door with a tally of the animals inside (ADR 0034): a stroke each, every fifth
 * across the four before it. 22 by 19 pixels from (x, y); up to twenty strokes fit.
 */
export function barnTally(c: Ctx, x: number, y: number, count: number): void {
    R(c, x + 10, y + 13, 2, 6, '#6b4128');
    R(c, x, y, 22, 14, '#4a3f35');
    R(c, x + 1, y + 1, 20, 12, '#d6b07a');
    R(c, x + 1, y + 1, 20, 1, '#ead0a0');
    const shown = Math.min(count, 20);
    for (let i = 0; i < shown; i++) {
        const group = Math.floor(i / 5);
        const gx = x + 3 + (group % 2) * 9;
        const gy = y + 3 + Math.floor(group / 2) * 5;
        if (i % 5 < 4) R(c, gx + (i % 5) * 2, gy, 1, 4, '#2a2018');
        else for (let k = 0; k < 8; k++) R(c, gx - 1 + k, gy + 3 - Math.floor(k / 3), 1, 1, '#2a2018');
    }
}

/** The barn on the farm: a red barn with a white cross on its doors, a hay loft and a weather vane. 52 by 44 pixels. */
export function barn(c: Ctx, x: number, y: number): void {
    R(c, x + 2, y + 42, 50, 2, 'rgba(0,0,0,.18)');
    // Walls and planks.
    R(c, x + 4, y + 16, 44, 26, '#b8432f');
    for (let i = 6; i < 48; i += 4) R(c, x + i, y + 16, 0.5, 26, '#93321f');
    // Roof: a gambrel, darker on its lower slope.
    R(c, x + 2, y + 12, 48, 5, '#5a3a2a');
    R(c, x + 8, y + 6, 36, 7, '#6e4632');
    R(c, x + 14, y + 2, 24, 5, '#6e4632');
    R(c, x + 2, y + 16, 48, 1, 'rgba(0,0,0,.25)');
    R(c, x + 14, y + 3, 24, 0.5, 'rgba(255,255,255,.2)');
    // Hay loft.
    R(c, x + 21, y + 18, 10, 7, '#f1ead8');
    R(c, x + 22, y + 19, 8, 5, '#e2c060');
    R(c, x + 22, y + 22, 8, 1, '#c9a440');
    // Doors with a white cross.
    R(c, x + 16, y + 28, 20, 14, '#f1ead8');
    R(c, x + 17, y + 29, 9, 13, '#a83c2a');
    R(c, x + 26, y + 29, 9, 13, '#a83c2a');
    for (let i = 0; i < 9; i++) {
        R(c, x + 17 + i, y + 29 + i * 1.4, 1, 1, '#f1ead8');
        R(c, x + 25 - i, y + 29 + i * 1.4, 1, 1, '#f1ead8');
        R(c, x + 26 + i, y + 29 + i * 1.4, 1, 1, '#f1ead8');
        R(c, x + 34 - i, y + 29 + i * 1.4, 1, 1, '#f1ead8');
    }
    // A weather vane on the ridge.
    R(c, x + 26, y - 4, 0.5, 6, '#3a3346');
    R(c, x + 23, y - 3, 6, 0.5, '#3a3346');
    R(c, x + 27, y - 5, 3, 2, '#3a3346');
}

/** What the generator house shows: a lamp per environment, and whether docker runs. */
export interface GeneratorLook {
    lamps: string[];
    /** Docker answers: the flywheel turns and the chimney smokes. */
    running: boolean;
    /** A wake-up is going on: the lamps blink and sparks fly. */
    busy: boolean;
}

/**
 * The generator house below the library: a brick power house with a lightning sign over the door, a
 * flywheel on its side that turns while docker runs, smoke from the chimney, and a panel with one lamp per
 * docker environment. 40 by 34 pixels.
 */
export function generator(c: Ctx, x: number, y: number, look: GeneratorLook, t: number, L: Lights): void {
    R(c, x + 2, y + 32, 38, 2, 'rgba(0,0,0,.2)');
    // Brick walls with mortar lines.
    R(c, x + 2, y + 12, 28, 20, '#a5523c');
    for (let row = 0; row < 5; row++) {
        R(c, x + 2, y + 15 + row * 4, 28, 0.5, '#7e3c2c');
        for (let k = (row % 2) * 3; k < 28; k += 6) R(c, x + 2 + k, y + 12 + row * 4, 0.5, 3, '#7e3c2c');
    }
    R(c, x + 26, y + 12, 4, 20, 'rgba(40,10,0,.18)');
    // Chimney, with smoke while it runs.
    R(c, x + 21, y + 1, 5, 10, '#8a4434');
    R(c, x + 20, y + 0, 7, 2, '#5a2e24');
    if (look.running) {
        for (let k = 0; k < 3; k++) {
            const p = (t * 0.5 + k / 3) % 1;
            const r = 1.5 + p * 2.5;
            c.fillStyle = `rgba(200,200,210,${0.5 * (1 - p)})`;
            c.beginPath();
            c.arc(x + 23.5 + Math.sin(p * 6 + k) * 2, y - 1 - p * 12, r, 0, Math.PI * 2);
            c.fill();
        }
    }
    // A slate roof.
    for (let k = 0; k < 6; k++) R(c, x + 6 - k * 0.8, y + 6 + k, 22 + k * 1.6, 1, k % 2 ? '#4a4a5a' : '#5a5a6c');
    R(c, x + 1, y + 11, 30, 1.5, '#3a3a48');
    // The door, and a yellow lightning sign above it.
    R(c, x + 5, y + 21, 8, 11, '#4a3020');
    R(c, x + 6, y + 22, 6, 10, '#6a4630');
    R(c, x + 10.5, y + 27, 1, 1, '#f0c040');
    R(c, x + 5, y + 14, 8, 6, '#2a2233');
    R(c, x + 9.5, y + 14.5, 2, 1, '#f0c040');
    R(c, x + 8.5, y + 15.5, 2, 1, '#f0c040');
    R(c, x + 7.5, y + 16.5, 4, 1, '#f0c040');
    R(c, x + 8.5, y + 17.5, 2, 1, '#f0c040');
    R(c, x + 7.5, y + 18.5, 2, 1, '#f0c040');
    // The panel with a lamp per environment.
    const n = Math.max(1, look.lamps.length);
    const pw = 4 + n * 3;
    const px = x + 21 - pw / 2;
    R(c, px, y + 16, pw, 8, '#2a2233');
    R(c, px + 0.5, y + 16.5, pw - 1, 7, '#3c3448');
    look.lamps.forEach((color, i) => {
        const lx = px + 2.5 + i * 3;
        const blink = look.busy && Math.sin(t * 8 + i) > 0;
        R(c, lx, y + 18, 2, 2, blink ? '#ffffff' : color);
        R(c, lx, y + 18, 1, 1, 'rgba(255,255,255,.5)');
        if (L && color !== '#5a5468') L.push([lx, y + 18, 2, 2, color]);
    });
    R(c, px + 2, y + 21.5, pw - 4, 1, '#5a5468');
    // The flywheel on its side, turning while docker runs, with a belt into the wall.
    const wx = x + 34;
    const wy = y + 25;
    R(c, x + 30, y + 23, 4, 1, '#3a3a48');
    R(c, x + 30, y + 27, 4, 1, '#3a3a48');
    c.strokeStyle = '#4a4a58';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(wx, wy, 4.5, 0, Math.PI * 2);
    c.stroke();
    const turn = look.running ? t * (look.busy ? 9 : 3) : 0.4;
    c.strokeStyle = '#7a7a8c';
    c.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
        const a = turn + (k * Math.PI) / 3;
        c.beginPath();
        c.moveTo(wx - Math.cos(a) * 4, wy - Math.sin(a) * 4);
        c.lineTo(wx + Math.cos(a) * 4, wy + Math.sin(a) * 4);
        c.stroke();
    }
    R(c, wx - 1, wy - 1, 2, 2, '#c8c8d4');
    R(c, wx - 1, wy + 5, 2, 3, '#3a3a48');
    // Sparks while it wakes the village up.
    if (look.busy) {
        for (let k = 0; k < 4; k++) {
            const p = (t * 2 + k / 4) % 1;
            R(c, wx + Math.cos(k * 1.7) * (5 + p * 5), wy - 3 - p * 6 + Math.sin(k * 2.3) * 2, 1, 1, p < 0.5 ? '#fff3a0' : '#f0a030');
        }
    }
}

/**
 * Weeds around a house that has not changed in a while (ADR 0036): tufts of grass along the front, then
 * nettles among them, then ivy climbing both walls. The seed keeps each house's weeds in their place.
 */
export function weeds(c: Ctx, x: number, y: number, level: 1 | 2 | 3, seed: number): void {
    const rnd = mulberry32(seed);
    const base = y + 46;
    // Tall grass gone to seed, paler than the lawn so it shows, with a dandelion here and there.
    const tufts = level === 1 ? 5 : 8;
    for (let i = 0; i < tufts; i++) {
        const tx = Math.round(x + 3 + rnd() * 40);
        const ty = Math.round(base - 1 + rnd() * 3);
        R(c, tx, ty - 5, 1, 5, '#8fa63a');
        R(c, tx - 1, ty - 3, 1, 3, '#b8cc5a');
        R(c, tx + 1, ty - 4, 1, 4, '#b8cc5a');
        R(c, tx + 2, ty - 2, 1, 2, '#8fa63a');
        R(c, tx, ty - 6, 1, 1, '#d9c98a');
        if (i % 3 === 0) {
            R(c, tx + 3, ty - 3, 1, 3, '#5f8a2a');
            R(c, tx + 2, ty - 5, 3, 2, '#f0c838');
            R(c, tx + 3, ty - 5, 1, 1, '#d89a20');
        }
    }
    if (level >= 2) {
        // Nettles: taller stalks with jagged dark leaves, against the wall and beside the door.
        for (const nx of [x + 6 + Math.round(rnd() * 4), x + 33 + Math.round(rnd() * 6), x + 15 + Math.round(rnd() * 3)]) {
            R(c, nx + 1, base - 9, 1, 9, '#3d6b2a');
            for (const ly of [base - 8, base - 5, base - 2]) {
                R(c, nx - 1, ly, 2, 2, '#2f5a22');
                R(c, nx + 2, ly - 1, 2, 2, '#2f5a22');
                R(c, nx - 1, ly, 1, 1, '#4f8a38');
                R(c, nx + 3, ly - 1, 1, 1, '#4f8a38');
            }
        }
    }
    if (level === 3) {
        // Ivy: a vine up each wall with leaves on both sides, the left one higher.
        for (const [vx, top] of [
            [x + 8, y + 18],
            [x + 39, y + 26],
        ] as const) {
            for (let vy = base - 1; vy > top; vy -= 1) R(c, vx + Math.round(Math.sin(vy * 0.7)), vy, 1, 1, '#3d6b2a');
            for (let vy = base - 3; vy > top; vy -= 3) {
                const side = Math.round(vy / 3) % 2 ? -2 : 2;
                R(c, vx + side, vy, 2, 2, '#2f6b2a');
                R(c, vx + side + (side > 0 ? 1 : 0), vy, 1, 1, '#58a04a');
            }
        }
    }
}

/**
 * A little sign by the door of your house in Testing while the tester still has to be asked (ADR 0036): a board
 * with a clipboard and a question mark that nods now and then.
 */
export function askTesterSign(c: Ctx, x: number, y: number, t: number): void {
    const nod = Math.floor(t * 1.2) % 4 === 0 ? 1 : 0;
    R(c, x + 4, y + 6, 1, 8, '#7a5434');
    R(c, x - 0.5, y - 0.5 + nod, 10, 8, '#2a2233');
    R(c, x, y + nod, 9, 7, '#f4efe2');
    // A clipboard on the left, a red question mark on the right.
    R(c, x + 1, y + 1 + nod, 3, 5, '#d9b27a');
    R(c, x + 1.5, y + 2 + nod, 2, 0.5, '#ffffff');
    R(c, x + 1.5, y + 3 + nod, 2, 0.5, '#ffffff');
    R(c, x + 2, y + 0.5 + nod, 1, 1, '#8a6040');
    R(c, x + 5, y + 1 + nod, 3, 1, '#d23b2b');
    R(c, x + 7, y + 2 + nod, 1, 1, '#d23b2b');
    R(c, x + 6, y + 3 + nod, 1, 1, '#d23b2b');
    R(c, x + 6, y + 5 + nod, 1, 1, '#d23b2b');
}

/** Little z's rising and fading beside a head: someone dozing off, such as a tester that needs a poke (ADR 0036). */
export function snooze(c: Ctx, x: number, y: number, t: number): void {
    for (let i = 0; i < 3; i++) {
        const f = (t * 0.5 + i / 3) % 1;
        const zx = Math.round(x + f * 5);
        const zy = Math.round(y - f * 9);
        // A z on whole pixels: a bar, a diagonal, a bar; the last one a size bigger.
        const size = i === 2 ? 4 : 3;
        c.globalAlpha = 1 - f * 0.8;
        R(c, zx, zy, size, 1, '#2a2233');
        for (let d = 1; d < size - 1; d++) R(c, zx + size - 1 - d, zy + d, 1, 1, '#2a2233');
        R(c, zx, zy + size - 1, size, 1, '#2a2233');
        c.globalAlpha = 1;
    }
}

/** The tester you asked, dozing at the door with the clipboard down: it has been a while, give them a poke. */
export function dozingTester(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#3c5fa8', '#2a3550', {});
    R(c, x - 3, y + 9, 3, 2, '#d9b27a');
    snooze(c, x + 4, y - 2, t);
}

/** A little sparrow on the road, map pixels at (x, y) for its feet: pecking, hopping, or flying off with its wings up or down. */
export function bird(c: Ctx, x: number, y: number, pose: 'stand' | 'peck' | 'wingsUp' | 'wingsDown', facing: 1 | -1): void {
    const at = (dx: number, w: number): number => (facing === 1 ? x + dx : x - dx - w);
    const body = '#8a6440';
    const back = '#6a4a2e';
    const belly = '#e2cfae';
    if (pose === 'stand' || pose === 'peck') {
        R(c, at(-2, 5), y + 0.5, 5, 0.5, 'rgba(0,0,0,.18)');
        R(c, at(-0.5, 0.5), y - 1, 0.5, 1, '#c07a3a');
        R(c, at(1, 0.5), y - 1, 0.5, 1, '#c07a3a');
    }
    const hy = pose === 'peck' ? y - 2.5 : y - 4.5;
    // Body, tail and the darker back.
    R(c, at(-2, 4), y - 3.5, 4, 2.5, body);
    R(c, at(-3, 1.5), y - 4, 1.5, 1, back);
    R(c, at(-1.5, 3), y - 3.5, 3, 1, back);
    R(c, at(-1, 3), y - 2, 3, 1, belly);
    // Head with an eye and a beak.
    R(c, at(1.5, 2.5), hy, 2.5, 2, body);
    R(c, at(2, 1.5), hy, 1.5, 0.5, back);
    R(c, at(3, 0.5), hy + 0.5, 0.5, 0.5, '#2a2233');
    R(c, at(4, 1), hy + 1, 1, 0.5, '#e0a020');
    if (pose === 'wingsUp') {
        R(c, at(-1, 2), y - 6, 2, 2.5, back);
        R(c, at(-0.5, 1), y - 7, 1, 1, back);
    } else if (pose === 'wingsDown') {
        R(c, at(-1, 2.5), y - 1.5, 2.5, 2, back);
    }
}

/** A rolled-up newspaper with a band round it, lying on the ground; (x, y) is its top left, 7 by 4 pixels. */
export function newspaper(c: Ctx, x: number, y: number): void {
    R(c, x + 0.5, y + 3.5, 7, 1, 'rgba(0,0,0,.2)');
    R(c, x, y + 0.5, 7, 3, '#b8b2a2');
    R(c, x + 0.5, y, 6, 3, '#f2eee2');
    R(c, x + 0.5, y + 2.5, 6, 0.5, '#d4cdbc');
    // Lines of print showing at the end, and the red band.
    R(c, x + 1.5, y + 1, 1.5, 0.5, '#7a7468');
    R(c, x + 4.5, y + 1.5, 1.5, 0.5, '#7a7468');
    R(c, x + 3, y, 1, 3.5, '#c2412b');
}

/** The colours of the party: flags, lanterns, confetti and fireworks. */
export const PARTY_COLOURS = ['#e0412b', '#f0c040', '#3d86c6', '#4b9a46', '#c060c0', '#f08a30'];

/** A pole for the bunting, standing at (x, y) with its foot there, 22 pixels high. */
export function partyPole(c: Ctx, x: number, y: number): void {
    R(c, x - 1, y, 4, 1, 'rgba(0,0,0,.2)');
    R(c, x, y - 22, 2, 22, '#8a5a3b');
    R(c, x, y - 22, 0.5, 22, '#b07a50');
    R(c, x - 0.5, y - 23, 3, 1.5, '#f0c040');
}

/**
 * Bunting hanging from (x0, y0) to (x1, y1), sagging in the middle: little flags in turn, and a paper lantern
 * every fourth, which goes into `lights` so it glows at night.
 */
export function bunting(c: Ctx, x0: number, y0: number, x1: number, y1: number, L: Lights, sway = 0): void {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(2, Math.round(len));
    const sag = Math.min(14, len / 8);
    const at = (u: number): [number, number] => [
        x0 + (x1 - x0) * u,
        y0 + (y1 - y0) * u + sag * 4 * u * (1 - u) + sway * Math.sin(u * Math.PI),
    ];
    for (let i = 0; i <= steps; i++) {
        const [x, y] = at(i / steps);
        R(c, x, y, 1, 0.5, '#5a4a3a');
    }
    const flags = Math.floor(len / 6);
    for (let i = 1; i < flags; i++) {
        const [x, y] = at(i / flags);
        if (i % 4 === 0) {
            // A round paper lantern on a short string.
            R(c, x, y, 0.5, 1.5, '#5a4a3a');
            R(c, x - 1.5, y + 1.5, 3.5, 4, '#d8402c');
            R(c, x - 1, y + 1.5, 2.5, 4, '#f05a3c');
            R(c, x - 0.5, y + 2, 1, 2, '#ffb070');
            R(c, x - 1, y + 1, 2.5, 0.5, '#2a2233');
            R(c, x - 1, y + 5.5, 2.5, 0.5, '#2a2233');
            L?.push([x - 1.5, y + 1.5, 3.5, 4, '#ffb050']);
            continue;
        }
        const col = PARTY_COLOURS[i % PARTY_COLOURS.length] ?? '#e0412b';
        R(c, x - 1.5, y + 0.5, 3, 1, col);
        R(c, x - 1, y + 1.5, 2, 1, col);
        R(c, x - 0.5, y + 2.5, 1, 1, col);
        R(c, x - 1.5, y + 0.5, 1, 1, 'rgba(255,255,255,.3)');
    }
}

/** Confetti left on the ground after the party: `count` bits scattered over the area, the same ones each time. */
export function confetti(c: Ctx, x: number, y: number, w: number, h: number, count: number): void {
    const rnd = mulberry32(2024);
    for (let i = 0; i < 90; i++) {
        const cx = x + rnd() * w;
        const cy = y + rnd() * h;
        const col = PARTY_COLOURS[Math.floor(rnd() * PARTY_COLOURS.length)] ?? '#f0c040';
        const flat = rnd() < 0.5;
        if (i >= count) continue;
        R(c, cx, cy, flat ? 1 : 0.5, flat ? 0.5 : 1, col);
    }
}

/** A broom held by someone sweeping at (x, y), the hands; `swish` from -1 to 1 moves the bristles to and fro. */
export function broom(c: Ctx, x: number, y: number, swish: number): void {
    const foot = x + 5 + swish * 2;
    for (let i = 0; i <= 8; i++) R(c, x + ((foot - x) * i) / 8, y + i, 1, 1, '#a07040');
    R(c, foot - 2, y + 8, 5, 2, '#d8b860');
    R(c, foot - 2, y + 9.5, 5, 0.5, '#b09040');
    R(c, foot - 2.5, y + 10, 1, 0.5, 'rgba(200,190,170,.6)');
}

/**
 * A heap of leaves and dust on the cobbles, bottom middle at (x, y): what the sweeper has to sweep away (ADR 0060).
 * `size` 1 to 3 makes it bigger.
 */
export function leafPile(c: Ctx, x: number, y: number, size: 1 | 2 | 3): void {
    const w = 4 + size * 3;
    const h = 1 + size;
    R(c, x - w / 2, y, w, 0.5, 'rgba(0,0,0,.2)');
    for (let row = 0; row < h; row++) {
        const rw = w - row * 2.5;
        if (rw <= 0) break;
        R(c, x - rw / 2, y - row - 1, rw, 1, row % 2 ? '#8a6a3a' : '#a07a40');
    }
    const rnd = mulberry32(60 + size);
    for (let i = 0; i < 3 + size * 3; i++) {
        const lx = x - w / 2 + rnd() * w;
        const ly = y - 1 - rnd() * h;
        R(c, lx, ly, 1, 1, ['#c86a30', '#d8a040', '#a04a28', '#8a9a40'][i % 4] ?? '#c86a30');
    }
}

/**
 * A food bowl on the ground, 7 by 3 pixels from (x, y): full, half, empty, or empty with flies buzzing over it
 * (ADR 0039). `t` moves the flies.
 */
export function foodBowl(c: Ctx, x: number, y: number, hunger: 0 | 1 | 2 | 3, t = 0): void {
    R(c, x, y + 3, 7, 0.5, 'rgba(0,0,0,.2)');
    const kibble = (dots: [number, number][]): void => {
        for (const [dx, dy] of dots) R(c, x + dx, y + dy, 1, 1, '#9a6a34');
        R(c, x + dots[0]![0], y + dots[0]![1], 0.5, 0.5, '#c8925a');
    };
    // A heap of kibble above the rim when full, a few bits when half; empty shows the dark inside.
    R(c, x, y, 7, 1, '#e8584a');
    R(c, x + 1, y, 5, 1, hunger >= 2 ? '#4a2020' : '#7a4e22');
    if (hunger === 0)
        kibble([
            [2, -1.5],
            [3, -2],
            [4, -1.5],
            [1.5, -0.5],
            [2.5, -0.5],
            [3.5, -1],
            [4.5, -0.5],
        ]);
    if (hunger === 1)
        kibble([
            [2, -0.5],
            [4, -0.5],
        ]);
    R(c, x + 0.5, y + 1, 6, 1.5, '#c2412b');
    R(c, x + 1, y + 2.5, 5, 0.5, '#8a2a20');
    R(c, x + 1, y + 1, 1.5, 0.5, 'rgba(255,255,255,.35)');
    if (hunger === 3) {
        for (const [ph, r] of [
            [0, 3.5],
            [2.1, 2.5],
        ] as const) {
            const fx = Math.round(x + 3 + Math.cos(t * 4 + ph) * r);
            const fy = Math.round(y - 4 + Math.sin(t * 6 + ph) * 1.5);
            R(c, fx, fy, 1, 1, '#2a2233');
            R(c, fx - 0.5, fy - 1, 1, 0.5, 'rgba(230,240,255,.9)');
            R(c, fx + 0.5, fy - 1, 1, 0.5, 'rgba(230,240,255,.9)');
        }
    }
}

/** The postman: a blue uniform and cap, a leather bag on his hip, and a letter in his hand while he has one to bring. */
export function postman(c: Ctx, x: number, y: number, step: number, carrying: boolean): void {
    person(c, x, y, '#3a5f9a', '#24365e', { step });
    const px = Math.round(x) - 3;
    const py = Math.round(y);
    // The peak of the cap, a gold badge and the strap across the chest.
    R(c, px + 4, py + 1.5, 3, 0.5, '#1a2440');
    R(c, px + 3, py + 0.5, 1, 0.5, '#f0c040');
    for (let i = 0; i < 4; i++) R(c, px + 1 + i, py + 5 + i, 1, 0.5, '#6b4a2f');
    // The bag on his left hip, with its flap.
    R(c, px - 2, py + 7.5, 3.5, 3, '#8a5a3b');
    R(c, px - 2, py + 7.5, 3.5, 1, '#6b4228');
    R(c, px - 1, py + 8, 1, 0.5, '#d8b860');
    if (carrying) {
        // A letter in his right hand.
        R(c, px + 6.5, py + 7, 3, 2, '#f4f0e6');
        R(c, px + 6.5, py + 7, 3, 0.5, '#c8c0b0');
        R(c, px + 7.5, py + 7.5, 1, 0.5, '#c2412b');
    }
}

/**
 * The mayor's house on the square (ADR 0044): white walls under a slate-blue roof with a flag, columns by the door,
 * and a notice board on the wall with a note for every thing up to you (at most six). 44 by 46 pixels from (x, y).
 */
export function mayorHouse(c: Ctx, x: number, y: number, notes: number, L: Lights): void {
    R(c, x + 2, y + 45, 44, 3, 'rgba(0,0,0,.2)');
    // The flag on the roof.
    R(c, x + 21, y - 6, 1, 10, '#4a4048');
    R(c, x + 22, y - 6, 6, 4, '#d23b2b');
    R(c, x + 22, y - 4, 6, 1, '#ffffff');
    // Roof: slate blue, lighter on the left.
    for (let i = 0; i < 12; i++) R(c, x + 10 - i * 0.9 + 1, y + 2 + i, 22 + i * 1.8, 1, i < 2 ? '#5a74a8' : '#3c5590');
    R(c, x, y + 14, 44, 1.5, '#2a3c6a');
    R(c, x + 4, y + 4, 4, 6, '#3c5590');
    R(c, x + 18, y + 6, 8, 5, '#f4efe2');
    R(c, x + 19, y + 7, 6, 3, '#9fd0ea');
    // Walls, light on the left.
    R(c, x + 2, y + 15, 40, 30, '#f2ede0');
    R(c, x + 2, y + 15, 3, 30, '#ffffff');
    R(c, x + 36, y + 15, 6, 30, '#d8d0bc');
    R(c, x + 2, y + 42, 40, 3, '#b8ae98');
    // Two windows with a light at night.
    for (const wx of [6, 30]) {
        R(c, x + wx, y + 19, 8, 9, '#5a4a3a');
        R(c, x + wx + 1, y + 20, 6, 7, '#9fd0ea');
        R(c, x + wx + 1, y + 23, 6, 0.5, '#5a4a3a');
        R(c, x + wx + 3.75, y + 20, 0.5, 7, '#5a4a3a');
        if (L) L.push([x + wx + 1, y + 20, 6, 7]);
    }
    // The door between two columns, with steps.
    R(c, x + 16, y + 30, 2, 13, '#ffffff');
    R(c, x + 26, y + 30, 2, 13, '#d8d0bc');
    R(c, x + 15, y + 29, 14, 1.5, '#b8ae98');
    R(c, x + 18, y + 31, 8, 12, '#3c5590');
    R(c, x + 18, y + 31, 4, 12, '#4a64a0');
    R(c, x + 24, y + 37, 1, 1, '#f0c040');
    R(c, x + 16, y + 43, 12, 1.5, '#c8c0aa');
    R(c, x + 15, y + 44.5, 14, 1.5, '#b0a890');
    // The notice board on the wall: cork, with a note pinned on for every thing up to you.
    R(c, x + 4, y + 30, 10, 10, '#6b4a2f');
    R(c, x + 5, y + 31, 8, 8, '#c8a070');
    const spots: [number, number, string][] = [
        [5.5, 31.5, '#fff4a8'],
        [9, 31.5, '#ffffff'],
        [5.5, 35, '#a8d8f0'],
        [9, 35, '#f8c8d8'],
        [7, 33, '#c8f0b0'],
        [10, 33.5, '#fff4a8'],
    ];
    for (const [dx, dy, col] of spots.slice(0, Math.min(notes, spots.length))) {
        R(c, x + dx, y + dy, 3, 3, col);
        R(c, x + dx + 1, y + dy, 1, 0.5, '#d23b2b');
    }
}

/** The foreman of an epic's flat (ADR 0050): a yellow helmet, an orange vest and a roll of plans under his arm. */
export function foreman(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#e8742a', '#f2c230', {});
    const px = Math.round(x) - 3;
    const py = Math.round(y);
    // The helmet's ridge and brim.
    R(c, px + 3, py - 0.5, 1, 1, '#f7d860');
    R(c, px, py + 1.5, 7, 0.5, '#c99a1a');
    // Reflecting stripes on the vest.
    R(c, px + 1, py + 7, 5, 0.5, '#f4f0e6');
    R(c, px + 1, py + 8.5, 5, 0.5, '#f4f0e6');
    // A roll of plans that he taps now and then.
    const tap = Math.sin(t * 1.5) > 0.7 ? -0.5 : 0;
    R(c, px + 6, py + 6 + tap, 3, 1.5, '#dfe9f2');
    R(c, px + 8.5, py + 6 + tap, 0.5, 1.5, '#5b8bc0');
}

/** A bundle's site hut (ADR 0067): a white cabin on blocks with blue trim; (x, y) is its left and the ground. */
export const SITE_W = 40;
export const SITE_H = 24;
export function siteHut(c: Ctx, x: number, y: number): void {
    const top = y - SITE_H;
    R(c, x + 1, y - 1, SITE_W - 2, 1, 'rgba(0,0,0,.25)');
    // Blocks under the cabin.
    R(c, x + 3, y - 4, 5, 4, '#7d776c');
    R(c, x + SITE_W - 8, y - 4, 5, 4, '#7d776c');
    // The cabin with its ribs.
    R(c, x, top + 2, SITE_W, SITE_H - 6, '#ece7da');
    for (let i = 4; i < SITE_W; i += 6) R(c, x + i, top + 2, 1, SITE_H - 6, '#d3cbb8');
    R(c, x - 1, top, SITE_W + 2, 2, '#34588c');
    R(c, x, y - 6, SITE_W, 2, '#34588c');
    // Two windows and a door.
    for (const wx of [x + 4, x + 15]) {
        R(c, wx, top + 6, 8, 6, '#34588c');
        R(c, wx + 1, top + 7, 6, 4, '#a9d3ef');
        R(c, wx + 1, top + 7, 2, 1, '#e6f4fd');
    }
    R(c, x + 28, top + 5, 8, 13, '#34588c');
    R(c, x + 29, top + 6, 6, 12, '#4a72a8');
    R(c, x + 34, top + 12, 1, 1, '#f0c43a');
    // A step in front of the door.
    R(c, x + 27, y - 4, 10, 2, '#8e8879');
}

/** A finished bundle's memorial stone (ADR 0074): a grey stone on a plinth with a gold plaque and a white helmet on top. */
export const MEMORIAL_W = 16;
export const MEMORIAL_H = 18;
export function memorial(c: Ctx, x: number, y: number): void {
    R(c, x + 1, y - 1, MEMORIAL_W - 2, 1, 'rgba(0,0,0,.25)');
    // The plinth.
    R(c, x, y - 4, MEMORIAL_W, 3, '#8e8879');
    R(c, x, y - 4, MEMORIAL_W, 1, '#a9a393');
    // The stone, lit from the left.
    R(c, x + 2, y - 15, MEMORIAL_W - 4, 11, '#9a9a96');
    R(c, x + 2, y - 15, 2, 11, '#b4b4af');
    R(c, x + MEMORIAL_W - 4, y - 15, 2, 11, '#7d7d79');
    // The gold plaque.
    R(c, x + 4, y - 11, MEMORIAL_W - 8, 4, '#c9a227');
    R(c, x + 5, y - 10, MEMORIAL_W - 10, 0.5, '#f0d77a');
    R(c, x + 5, y - 8.5, MEMORIAL_W - 10, 0.5, '#f0d77a');
    // The site manager's white helmet, left on top.
    R(c, x + 5, y - 18, 6, 2, '#f4f4f0');
    R(c, x + 4, y - 16, 8, 1, '#c9c9c2');
    R(c, x + 7, y - 18.5, 2, 0.5, '#ffffff');
}

/** A bundle's site manager (ADR 0067): a white helmet, a blue jacket and a clipboard he ticks off now and then. */
export function siteManager(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#2f5d9e', '#f4f4f0', {});
    const px = Math.round(x) - 3;
    const py = Math.round(y);
    // The helmet's ridge and brim.
    R(c, px + 3, py - 0.5, 1, 1, '#ffffff');
    R(c, px, py + 1.5, 7, 0.5, '#c9c9c2');
    // A clipboard with a sheet, and a pen that ticks.
    R(c, px + 5.5, py + 5, 3, 4, '#8a5a32');
    R(c, px + 6, py + 5.5, 2, 3, '#f7f5ee');
    const tick = Math.sin(t * 1.3) > 0.6 ? 0.5 : 0;
    R(c, px + 6.5, py + 6.5 + tick, 1, 0.5, '#2f5d9e');
}

/** The mayor: a dark coat with a red sash, a gold chain of office and a top hat; (x, y) as for a person. */
export function mayor(c: Ctx, x: number, y: number, t: number): void {
    person(c, x, y, '#2e2a3a', '#1a1822', {});
    const px = Math.round(x) - 3;
    const py = Math.round(y);
    // A top hat on the cap.
    R(c, px + 1.5, py - 3, 4, 3, '#1a1822');
    R(c, px + 1.5, py - 1, 4, 0.5, '#8a2a2a');
    R(c, px + 0.5, py, 6, 0.5, '#1a1822');
    // The sash and the chain with its medal.
    for (let i = 0; i < 4; i++) R(c, px + 1 + i, py + 5 + i, 1, 0.5, '#d23b2b');
    R(c, px + 1.5, py + 5, 4, 0.5, '#f0c040');
    R(c, px + 2.5, py + 5.5, 2, 0.5, '#f0c040');
    R(c, px + 3, py + 6, 1, 1, '#f0c040');
    // Now and then he lifts his hat a little.
    if (Math.sin(t * 0.7) > 0.96) R(c, px + 1.5, py - 4, 4, 1, '#1a1822');
}

/** Stars that twinkle over the background: the village has none; a theme may draw them (ADR 0079). */
export function twinkle(_c: Ctx, _stars: [number, number, number][], _t: number): void {}
