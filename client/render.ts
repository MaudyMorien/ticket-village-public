// The canvas loop: background, sprites with outline and shadow, selection, night, what falls in each season and a summer bird.
// The canvas is as big as the part of the map you see. Every frame draws only what is in view, at the
// zoom times the screen's pixel density, so pixel art stays sharp at every zoom and a big map stays light.
import type { Animal } from './layout.js';
import { waveFrame } from './wave.js';
import * as M from './map.js';
import { context2d } from './map.js';
import { PART_OF_DAY_HOUR, type Season, SEASONS, seasonOf, type Sky, skyAt, skyByClock } from './clock.js';
import * as S from './sprites.js';
import { D, world } from './theme.js';
import { festivity, type Festivity } from './festivity.js';
import { postmanNow, undelivered, updatePostman } from './postman.js';
import { liveSigns, type LiveSigns } from './live.js';
import {
    allPrs,
    bundled,
    generatorShown,
    sweeperShown,
    lampState,
    mayorBoard,
    paperWaiting,
    prefs,
    rectOf,
    reduceMotion,
    selected,
    st,
    towerRinging,
    unreadMail,
} from './state.js';
import { sweepRows } from './sweep.js';

const { R } = S;
const WALK_SPEED = 42; // map pixels per second

interface Pose {
    x: number;
    y: number;
    flip?: boolean;
    step?: number;
    lie?: boolean;
    graze?: boolean;
}

/** The part of the map in view: the scroll position and size in CSS pixels, and the zoom. */
export interface Camera {
    zoom: number;
    left: number;
    top: number;
    width: number;
    height: number;
}

export interface Renderer {
    canvas: HTMLCanvasElement;
    /** Rebuilds the canvases when the map changed size; true when it did. */
    resize(): boolean;
    /** Draws once when animation is off; with animation on the next frame picks the change up. */
    redraw(): void;
    start(): void;
}

/** Pets at your house and in the shelter; yours without a house are farm animals on the farm (ADR 0029). */
const species = (pr: Animal): S.Species => (pr.place === 'house' && !pr.house ? pr.farm : pr.pet);
/** Ready to merge: it lies in its kennel at the house. */
const inKennel = (pr: Animal): boolean => pr.place === 'house' && !!pr.house && pr.mood === 'asleep' && !pr.draft && !pr.pack;
const prId = (pr: Animal): string => `${pr.repo}#${pr.num}`;

// An animal you approved walks out of the shelter once, with the helper that held its lead or else its author; after that it is gone.
const LEAVE_SPEED = 22;
const gone = new Set(prefs.get<string[]>('leftShelter', []));
const leavingSince = new Map<string, number>();
function markGone(pr: Animal): void {
    if (gone.has(prId(pr))) return;
    gone.add(prId(pr));
    prefs.set('leftShelter', [...gone].slice(-200));
}

/** Where a leaving animal is: down to the gate row, along it to the gate, out onto the road and away. Null once gone. */
function leavingPose(pr: Animal, t: number): Pose | null {
    const pen = M.PENS[0];
    if (!pen || reduceMotion || gone.has(prId(pr))) {
        markGone(pr);
        return null;
    }
    const start = leavingSince.get(prId(pr)) ?? t;
    leavingSince.set(prId(pr), start);
    const inside = (pen.vy + pen.h - 1) * T - 4;
    const gateX = M.penGate(pen) * T + 2;
    const out = (pen.vy + pen.h) * T + 10;
    const points: [number, number][] = [
        [pr.bx, pr.by],
        [pr.bx, inside],
        [gateX, inside],
        [gateX, out],
        [gateX + 220, out],
    ];
    let d = (t - start) * LEAVE_SPEED;
    for (let i = 1; i < points.length; i++) {
        const [x0, y0] = points[i - 1]!;
        const [x1, y1] = points[i]!;
        const len = Math.hypot(x1 - x0, y1 - y0);
        if (d <= len) {
            const f = len ? d / len : 1;
            return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, flip: x1 < x0, step: Math.floor(t * 6) % 2 };
        }
        d -= len;
    }
    markGone(pr);
    return null;
}
const BOAT_STAYS = 10 * 60 * 1000;
const RAINBOW_STAYS = 60 * 60 * 1000;
const { T } = M;
const recent = (at: number | null, within: number): boolean => at !== null && Date.now() - at < within;

function prPose(pr: Animal, t: number): Pose {
    if (pr.place === 'shelter') return { x: pr.bx + Math.sin(t * 0.7 + pr.ph) * 2, y: pr.by, step: Math.floor(t * 3 + pr.ph) % 2 };
    if (pr.house) {
        if (pr.mood === 'merged') {
            // Done: it grazes in front of its kennel.
            const graze = Math.sin(t * 0.8 + pr.ph) > 0.2;
            const k = t * 0.3 + pr.ph;
            return { x: pr.bx + Math.sin(k) * 3, y: pr.by, flip: Math.cos(k) < 0, graze, step: graze ? 0 : Math.floor(t * 4) % 2 };
        }
        if (pr.mood === 'restless')
            return { x: pr.bx + Math.sin(t * 5) * 2, y: pr.by, flip: Math.cos(t * 5) < 0, step: Math.floor(t * 8) % 2 };
        return { x: pr.bx, y: pr.by, flip: true, lie: pr.mood === 'asleep' };
    }
    if (pr.mood !== 'merged') {
        return { x: pr.bx + Math.sin(t * 0.5 + pr.ph) * 10, y: pr.by, flip: Math.cos(t * 0.5 + pr.ph) < 0, step: Math.floor(t * 5) % 2 };
    }
    const k = t * 0.25 + pr.ph;
    const graze = Math.sin(t * 0.8 + pr.ph) > 0.2;
    return {
        x: pr.bx + Math.sin(k) * 18,
        y: pr.by + Math.sin(t * 0.17 + pr.ph) * 4,
        flip: Math.cos(k) < 0,
        graze,
        step: graze ? 0 : Math.floor(t * 4) % 2,
    };
}

export function createRenderer(canvas: HTMLCanvasElement, camera: () => Camera | null): Renderer {
    let W = M.W;
    let H = M.H;
    let shape = M.mapShape();
    const cv = canvas;
    const mainCtx = context2d(cv);
    // Everything standing on the ground is drawn on a sprite layer first, then gets an outline and a drop shadow.
    const spr = document.createElement('canvas');
    const sctx = context2d(spr);
    const sil = document.createElement('canvas');
    const silctx = context2d(sil);
    // The season by the date; `?season=autumn` in the address shows another one.
    const asked = new URLSearchParams(location.search).get('season') as Season | null;
    // A theme without seasons (ADR 0079, 0080, 0081) has no snow, blossom or leaves; it is drawn as in summer.
    const fixed = world && !world.seasons ? 'summer' : asked && SEASONS.includes(asked) ? asked : null;
    let season: Season = fixed ?? seasonOf(new Date());
    D.setSeason(season);
    let bg = M.buildBackground(season);
    // At midnight on the first of March, June, September and December the season changes by itself.
    if (!fixed)
        setInterval(() => {
            const now = seasonOf(new Date());
            if (now === season) return;
            season = now;
            D.setSeason(season);
            bg = M.buildBackground(season);
            redraw();
        }, 60 * 1000);

    // The device pixels of the canvas, and how many of them make one map pixel.
    let PW = 0;
    let PH = 0;
    let scale = 1;
    /** Fits the canvases to the view; resizing a canvas clears it and resets its context. */
    function fit(cam: Camera): void {
        const dpr = window.devicePixelRatio || 1;
        const pw = Math.max(1, Math.round(cam.width * dpr));
        const ph = Math.max(1, Math.round(cam.height * dpr));
        scale = cam.zoom * dpr;
        if (pw === PW && ph === PH) return;
        PW = pw;
        PH = ph;
        for (const c of [cv, spr, sil]) {
            c.width = PW;
            c.height = PH;
        }
        cv.style.width = `${cam.width}px`;
        cv.style.height = `${cam.height}px`;
        for (const x of [mainCtx, sctx, silctx]) x.imageSmoothingEnabled = false;
    }
    /** Draw in map pixels from here on: the camera's scroll and zoom. */
    const onMap = (c: CanvasRenderingContext2D, cam: Camera): void => {
        const dpr = window.devicePixelRatio || 1;
        c.setTransform(scale, 0, 0, scale, -cam.left * dpr, -cam.top * dpr);
    };
    /** Draw in device pixels of the canvas itself. */
    const onScreen = (c: CanvasRenderingContext2D): void => c.setTransform(1, 0, 0, 1, 0, 0);

    /** The light over the village: by the clock, unless you picked a part of the day. */
    function sky(): Sky {
        return st.mode === 'auto' ? skyByClock(new Date()) : skyAt(PART_OF_DAY_HOUR[st.mode]);
    }
    /** When a lamp comes on as dusk deepens, from 0 to 0.5 of the dark: each its own moment, so they light one by one. */
    const lampAt = (x: number, y: number): number =>
        (((Math.imul(Math.round(x), 73856093) ^ Math.imul(Math.round(y), 19349663)) >>> 0) % 1000) / 2000;

    const srnd = D.mulberry32(3);
    /** What falls over the view per season: snow, cherry blossom, autumn leaves; nothing in summer. */
    const FALL: Record<Season, { count: number; colours: string[]; speed: number; sway: number }> = {
        winter: { count: 90, colours: ['rgba(255,255,255,.85)'], speed: 1, sway: 1 },
        spring: { count: 45, colours: ['#f9c9d8', '#f4a9c2', '#fde3ec'], speed: 0.6, sway: 2.5 },
        autumn: { count: 35, colours: ['#d9662b', '#c0412b', '#e8a33a', '#9a5a2a', '#e0c040'], speed: 0.8, sway: 3 },
        summer: { count: 0, colours: [], speed: 0, sway: 0 },
    };
    // Each in fractions of the view's width and height; a colour and a phase of its own, so they tumble out of step.
    const flakes = Array.from({ length: 90 }, () => ({
        x: srnd(),
        y: srnd(),
        v: 0.02 + srnd() * 0.03,
        p: srnd() * 6,
        s: srnd() < 0.25 ? 2 : 1,
        k: srnd(),
    }));

    // Now and then in summer a sparrow lands on the road, hops and pecks about, and flies off again.
    const BIRD_EVERY: [number, number] = [25, 70];
    let bird: { x: number; y: number; facing: 1 | -1; until: number; hop: number; flying: number } | null = null;
    let nextBird = 8 + srnd() * 20;
    /** A spot on a road in view, in map pixels, or null when no road is in sight. */
    function roadSpot(cam: Camera): { x: number; y: number } | null {
        const x0 = Math.max(cam.left / cam.zoom + 30, 8);
        const x1 = Math.min((cam.left + cam.width) / cam.zoom - 30, M.LAND_COLS * M.T - 8);
        const y0 = cam.top / cam.zoom + 30;
        const y1 = (cam.top + cam.height) / cam.zoom - 10;
        if (x1 <= x0) return null;
        const rows = Array.from({ length: M.PLOT_ROWS }, (_, r) => M.roadRow(r)).filter(row => {
            const y = (row + 1) * M.T;
            return y > y0 && y < y1;
        });
        if (!rows.length) return null;
        const row = rows[Math.floor(srnd() * rows.length)];
        return { x: x0 + srnd() * (x1 - x0), y: row * M.T + 8 + srnd() * 16 };
    }
    function updateBird(dt: number, t: number): void {
        if (bird) {
            if (bird.flying) {
                bird.flying += dt;
                bird.x += bird.facing * 60 * dt;
                bird.y -= 45 * dt;
                if (bird.flying > 4) bird = null;
            } else if (t > bird.until) bird.flying = 0.01;
            else if (t > bird.hop) {
                // A little hop, sometimes turning round.
                if (srnd() < 0.3) bird.facing = bird.facing === 1 ? -1 : 1;
                bird.x += bird.facing * (2 + srnd() * 3);
                bird.hop = t + 0.6 + srnd() * 1.6;
            }
            return;
        }
        nextBird -= dt;
        if (nextBird > 0 || season !== 'summer' || reduceMotion || sky().dark > 0.5) return;
        nextBird = BIRD_EVERY[0] + srnd() * (BIRD_EVERY[1] - BIRD_EVERY[0]);
        const cam = camera();
        const spot = cam && roadSpot(cam);
        if (spot) bird = { ...spot, facing: srnd() < 0.5 ? 1 : -1, until: t + 8 + srnd() * 10, hop: t + 1, flying: 0 };
    }
    function drawBird(t: number): void {
        if (!bird) return;
        const flap = Math.floor(t * 12) % 2 === 0;
        const pose = bird.flying
            ? flap
                ? 'wingsUp'
                : 'wingsDown'
            : t > bird.hop - 0.4
              ? 'stand'
              : Math.sin(t * 9) > 0.3
                ? 'peck'
                : 'stand';
        // Just after a hop it is a pixel up in the air.
        const lift = !bird.flying && t > bird.hop - 0.15 ? 1 : 0;
        D.bird(sctx, Math.round(bird.x), Math.round(bird.y) - lift, pose, bird.facing);
    }

    // The square on the sprint's last day and the morning after (ADR 0038): asked once a second, like the bell.
    let fest: { at: number; value: Festivity } = { at: 0, value: null };
    const festive = (): Festivity => {
        if (Date.now() - fest.at > 1000) fest = { at: Date.now(), value: festivity(st.world?.sprint ?? null, new Date()) };
        return fest.value;
    };
    /** The square in map pixels, or null when the map has none. */
    const squareRect = (): { x: number; y: number; w: number; h: number } | null =>
        M.SQUARE ? { x: M.SQUARE.vx * T, y: M.SQUARE.vy * T, w: M.SQUARE.w * T, h: M.SQUARE.h * T } : null;
    // Fireworks: rockets go up from the square and burst into sparks that fall and fade.
    const rockets: { x: number; y: number; vy: number; burstY: number; col: string }[] = [];
    let sparks: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];
    let nextRocket = 1;
    const SPARK_LIFE = 1.4;
    function updateFireworks(dt: number): void {
        const sq = squareRect();
        if (sq && !reduceMotion && festive()?.kind === 'party') {
            nextRocket -= dt;
            if (nextRocket <= 0) {
                nextRocket = 0.8 + srnd() * 2;
                rockets.push({
                    x: sq.x + 30 + srnd() * (sq.w - 60),
                    y: sq.y + sq.h - 16,
                    vy: -95 - srnd() * 35,
                    burstY: sq.y - 20 - srnd() * 60,
                    col: S.PARTY_COLOURS[Math.floor(srnd() * S.PARTY_COLOURS.length)] ?? '#f0c040',
                });
            }
        }
        for (let i = rockets.length - 1; i >= 0; i--) {
            const r = rockets[i];
            if (!r) continue;
            r.y += r.vy * dt;
            if (r.y > r.burstY) continue;
            rockets.splice(i, 1);
            const n = 22;
            for (let k = 0; k < n; k++) {
                const a = (k / n) * Math.PI * 2 + srnd() * 0.2;
                const v = 22 + srnd() * 16;
                sparks.push({
                    x: r.x,
                    y: r.y,
                    vx: Math.cos(a) * v,
                    vy: Math.sin(a) * v,
                    life: SPARK_LIFE,
                    col: k % 5 === 0 ? '#fff4c0' : r.col,
                });
            }
        }
        for (const p of sparks) {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 28 * dt;
            p.vx *= 1 - dt;
            p.life -= dt;
        }
        sparks = sparks.filter(p => p.life > 0);
    }
    function drawFireworks(night: number): void {
        for (const r of rockets) {
            R(mainCtx, r.x, r.y, 1, 2, '#ffe9a0');
            R(mainCtx, r.x, r.y + 2, 1, 2, 'rgba(255,200,120,.4)');
        }
        for (const p of sparks) {
            mainCtx.globalAlpha = Math.min(1, p.life / (SPARK_LIFE * 0.5));
            if (night > 0.3) R(mainCtx, p.x - 1, p.y - 1, 3, 3, 'rgba(255,230,170,.18)');
            R(mainCtx, p.x, p.y, 1, 1, p.col);
        }
        mainCtx.globalAlpha = 1;
    }

    // A van that was parked and whose pull request is now merged drives off, once (ADR 0041). The vans are
    // remembered across reloads, so one that left while the page was closed still drives off when you come back.
    let parked = new Set(prefs.get<string[]>('vansParked', []));
    const departing = new Map<string, { x: number; y: number; since: number }>();
    let vansOf: unknown = null;
    const DRIVE_OFF = 7;
    function trackVans(lay: NonNullable<typeof st.lay>, t: number): void {
        if (vansOf === lay) return;
        vansOf = lay;
        const now = new Set(lay.moving.map(house => house.key));
        for (const key of parked) {
            if (now.has(key)) continue;
            const house = lay.houses.find(h => h.key === key);
            const merged = (st.world?.prs ?? []).some(pr => pr.key === key && pr.mood === 'merged');
            if (house && merged && !reduceMotion) departing.set(key, { x: house.hx + 10, y: house.hy + 60, since: t });
        }
        if (now.size !== parked.size || [...now].some(key => !parked.has(key))) {
            parked = now;
            prefs.set('vansParked', [...now]);
        }
    }
    function drawDeparting(t: number): void {
        for (const [key, van] of departing) {
            const e = t - van.since;
            if (e > DRIVE_OFF) {
                departing.delete(key);
                continue;
            }
            // The engine starts, then it pulls away, faster and faster, and is gone down the street.
            const go = Math.max(0, e - 1);
            sctx.globalAlpha = e > DRIVE_OFF - 1.5 ? Math.max(0, (DRIVE_OFF - e) / 1.5) : 1;
            D.movingVan(sctx, Math.round(van.x + 6 * go * go), van.y, t, null, true);
            sctx.globalAlpha = 1;
        }
    }

    /** The sprite layer onto the map with a drop shadow and an outline of one map pixel. */
    function composite(): void {
        onScreen(silctx);
        onScreen(mainCtx);
        silctx.globalCompositeOperation = 'source-over';
        silctx.clearRect(0, 0, PW, PH);
        silctx.drawImage(spr, 0, 0);
        silctx.globalCompositeOperation = 'source-in';
        silctx.fillStyle = '#1d1a2a';
        silctx.fillRect(0, 0, PW, PH);
        silctx.globalCompositeOperation = 'source-over';
        const px = Math.max(1, Math.round(scale));
        mainCtx.globalAlpha = 0.22;
        mainCtx.drawImage(sil, 3 * px, 2 * px);
        mainCtx.globalAlpha = 0.7;
        for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
        ] as const)
            mainCtx.drawImage(sil, dx * px, dy * px);
        mainCtx.globalAlpha = 1;
        mainCtx.drawImage(spr, 0, 0);
    }

    function update(dt: number, t: number): void {
        // Helpers you are done with: they wave first, then walk out and are gone at the crossroads.
        const now = performance.now();
        for (const leaver of st.leavers) {
            if (now < leaver.waveUntil) continue;
            let move = WALK_SPEED * dt;
            while (move > 0 && leaver.path.length) {
                const [tx, ty] = leaver.path[0]!;
                const d = Math.hypot(tx - leaver.x, ty - leaver.y);
                if (d <= move) {
                    leaver.x = tx;
                    leaver.y = ty;
                    leaver.path.shift();
                    move -= d;
                } else {
                    leaver.x += ((tx - leaver.x) / d) * move;
                    leaver.y += ((ty - leaver.y) / d) * move;
                    move = 0;
                }
            }
        }
        st.leavers = st.leavers.filter(leaver => leaver.path.length > 0 || now < leaver.waveUntil);
        for (const helper of st.helpers.values()) {
            // A full backpack slows it down.
            let move = WALK_SPEED * dt * (helper.session.memory?.backpack === 'full' ? 0.6 : 1);
            while (move > 0 && helper.path.length) {
                const [tx, ty] = helper.path[0];
                const dx = tx - helper.x;
                const dy = ty - helper.y;
                const d = Math.hypot(dx, dy);
                if (d <= move) {
                    helper.x = tx;
                    helper.y = ty;
                    helper.path.shift();
                    move -= d;
                } else {
                    helper.x += (dx / d) * move;
                    helper.y += (dy / d) * move;
                    move = 0;
                }
            }
        }
        updateBird(dt, t);
        updateFireworks(dt);
        updatePostman(dt);
        const fall = FALL[season];
        if (fall.count)
            for (const f of flakes.slice(0, fall.count)) {
                f.y += f.v * fall.speed * dt;
                f.x += Math.sin(t + f.p) * 0.003 * fall.sway * dt;
                if (f.y > 1) {
                    f.y = 0;
                    f.x = srnd();
                }
            }
    }

    function bracket(rect: [number, number, number, number], col: string, off: number): void {
        const [x0, y0, x1, y1] = [rect[0] - off, rect[1] - off, rect[2] + off, rect[3] + off];
        for (const [x, y, sx, sy] of [
            [x0, y0, 1, 1],
            [x1, y0, -1, 1],
            [x0, y1, 1, -1],
            [x1, y1, -1, -1],
        ]) {
            R(mainCtx, sx > 0 ? x : x - 5, sy > 0 ? y : y - 1, 6, 2, col);
            R(mainCtx, sx > 0 ? x : x - 1, sy > 0 ? y : y - 5, 2, 6, col);
        }
    }

    // Whether the bell rings and the paper lies there changes by the minute; no need to ask every frame.
    let ringing = { at: 0, value: false, paper: false };
    const bell = (): boolean => {
        if (Date.now() - ringing.at > 1000) ringing = { at: Date.now(), value: towerRinging(), paper: paperWaiting() };
        return ringing.value;
    };

    // How many notes hang on the mayor's board: what is up to you, counted once a second (ADR 0044).
    let notes = { at: 0, n: 0 };
    const boardNotes = (): number => {
        if (Date.now() - notes.at > 1000) notes = { at: Date.now(), n: mayorBoard()?.mine.length ?? 0 };
        return notes.n;
    };

    // Reading the read marks from storage every frame is wasteful; once a second is plenty.
    let unread = { at: 0, counts: new Map<string, number>() };
    const unreadCounts = (): Map<string, number> => {
        if (Date.now() - unread.at > 1000) {
            // Letters the postman has not brought yet do not raise the flag (ADR 0042).
            unread = {
                at: Date.now(),
                counts: new Map((st.lay?.houses ?? []).map(h => [h.key, unreadMail(h).length - undelivered(h)])),
            };
        }
        return unread.counts;
    };

    function draw(t: number): void {
        const cam = camera();
        if (!cam || cam.width <= 0 || cam.height <= 0) return;
        fit(cam);
        // What is in view, in map pixels, with a margin for what sticks out of its spot.
        const vx0 = cam.left / cam.zoom - 40;
        const vy0 = cam.top / cam.zoom - 40;
        const vx1 = vx0 + cam.width / cam.zoom + 120;
        const vy1 = vy0 + cam.height / cam.zoom + 120;
        const seen = (x: number, y: number): boolean => x >= vx0 - 80 && x <= vx1 && y >= vy0 - 80 && y <= vy1;

        const { dark: night, glow } = sky();
        const lights: S.Light[] = [];
        onScreen(mainCtx);
        mainCtx.globalAlpha = 1;
        mainCtx.fillStyle = world?.fill ?? '#79b35a';
        mainCtx.fillRect(0, 0, PW, PH);
        onMap(mainCtx, cam);
        mainCtx.drawImage(bg.canvas, 0, 0, bg.canvas.width / M.BG_SCALE, bg.canvas.height / M.BG_SCALE);
        if (bg.stars.length) D.twinkle(mainCtx, bg.stars, reduceMotion ? 0 : t);
        const party = festive();
        const sq = squareRect();
        // The morning after: confetti on the cobbles, less of it as the sweeping goes on.
        if (party?.kind === 'cleanup' && sq)
            D.confetti(mainCtx, sq.x + 4, sq.y + 4, sq.w - 8, sq.h - 8, Math.round(90 * (1 - party.swept)));
        onScreen(sctx);
        sctx.clearRect(0, 0, PW, PH);
        onMap(sctx, cam);
        // Beside a private project's building: how its live site is doing (ADR 0025).
        const drawLive = (hx: number, hy: number, signs: LiveSigns): void => {
            if (signs.cobweb) {
                D.cobweb(sctx, hx + 6, hy + 18);
                D.cobweb(sctx, hx + 36, hy + 20);
            }
            if (signs.flag) D.deployFlag(sctx, hx - 7, hy + 14, signs.flag, t);
            if (signs.lock) D.lockSign(sctx, hx - 12, hy + 30, signs.lock);
            if (signs.crates) D.crates(sctx, hx + 2, hy + 36, signs.crates);
            if (signs.fallenSign) D.fallenSignpost(sctx, hx + 28, hy + 46);
            if (signs.snail) D.snail(sctx, hx + 12, hy + 45, t);
            if (signs.smoke) {
                D.smoke(sctx, hx + 26, hy + 4, t);
                D.warningSign(sctx, hx + 38, hy + 24);
            }
        };
        const lay = st.lay;
        if (lay) {
            const mail = unreadCounts();
            lay.houses
                .filter(it => seen(it.hx, it.hy))
                .sort((a, b) => a.hy - b.hy)
                .forEach(it => {
                    D.drawBuilding(sctx, it.hx, it.hy, it.type, it.status, t, lights, it.testerAskedAt !== null && !it.pokeTester);
                    // Weeds on a house that has not changed in a while; a sign while its tester is not asked yet (ADR 0036).
                    if (it.overgrown) D.weeds(sctx, it.hx, it.hy, it.overgrown, Number(it.key.split('-').pop()) || 1);
                    if (it.testerAskedAt === null) D.askTesterSign(sctx, it.hx + 9, it.hy + 34, t);
                    if (it.pokeTester) D.dozingTester(sctx, it.hx + 14, it.hy + 36, t);
                    if (bundled(it.key)) D.pennant(sctx, it.hx + 4, it.hy - 14, reduceMotion ? 0 : t);
                    if (it.owner) D.lamp(sctx, it.hx + 49, it.hy + 10, lay.people[it.owner].color, lampState(it), t, lights);
                    else D.forSale(sctx, it.hx, it.hy);
                    // Your mailbox always stands; someone else's only when a letter there mentions you.
                    const unread = mail.get(it.key) ?? 0;
                    if (it.owner === 'me' || unread) D.mailbox(sctx, it.hx - 1, it.hy + 33, unread > 0, t);
                });
            // A moving van in front of a house whose pull request may be merged (ADR 0033).
            for (const it of lay.moving) {
                if (!seen(it.hx, it.hy)) continue;
                D.movingVan(sctx, it.hx + 10, it.hy + 60, t, lights);
            }
            trackVans(lay, t);
            drawDeparting(t);
            // The epic district: a flat per epic (ADR 0032).
            for (const f of lay.flats) {
                if (!seen(f.hx, f.hy - 60)) continue;
                const floors = f.floors.map(floor => ({
                    stage: floor.status,
                    color: floor.owner ? (lay.people[floor.owner]?.color ?? null) : null,
                    blocked: Boolean(floor.blockedBy?.length),
                }));
                D.flat(sctx, f.hx, f.hy, floors, f.look, t, lights);
                // The foreman of an epic with work left (ADR 0050).
                if (f.done < f.total) D.foreman(sctx, f.hx + S.FLAT_W + 6, f.hy - 12, reduceMotion ? 0 : t);
            }
            // A site hut per bundle, with its site manager in front (ADR 0067); the shown bundle flies a pennant.
            for (const site of lay.sites) {
                if (!seen(site.hx, site.hy - S.SITE_H)) continue;
                // A finished bundle leaves a memorial stone (ADR 0074).
                if (site.finishedAt) {
                    D.memorial(sctx, site.hx + 12, site.hy);
                    continue;
                }
                D.siteHut(sctx, site.hx, site.hy);
                D.siteManager(sctx, site.hx - 6, site.hy - 12, reduceMotion ? 0 : t);
                if (site.name === st.bundleShown) D.pennant(sctx, site.hx + S.SITE_W - 4, site.hy - S.SITE_H - 15, reduceMotion ? 0 : t);
            }
            sctx.globalAlpha = 1;
            for (const d of lay.decorations) if (seen(d.hx, d.hy)) D.decoration(sctx, d.hx, d.hy, d.look, t, lights);
            if (lay.library) D.library(sctx, lay.library.hx, lay.library.hy, lights);
            if (lay.generator && generatorShown() && st.generator) {
                const g = st.generator;
                D.generator(
                    sctx,
                    lay.generator.hx,
                    lay.generator.hy,
                    { lamps: g.environments.map(e => S.ENV_COLORS[e.state]), running: g.engine === 'up', busy: g.busy },
                    t,
                    lights,
                );
            }
            if (lay.barn) D.barnTally(sctx, lay.barn.hx - 26, lay.barn.hy + 44 * M.BARN_SCALE - 19, lay.barn.inside);
            if (lay.lab) D.laboratory(sctx, lay.lab.hx, lay.lab.hy, reduceMotion ? 0 : t, lights, st.testing > 0);
            if (lay.museum) D.museum(sctx, lay.museum.hx, lay.museum.hy, lay.museum.crystals.slice(-3), t, lights);
            if (lay.tower) {
                D.clockTower(sctx, lay.tower.hx, lay.tower.hy, new Date(), bell(), t, lights);
                // This morning's paper on the step, until you read the stand-up (ADR 0037).
                if (ringing.paper) D.newspaper(sctx, lay.tower.hx + 21, lay.tower.hy + 60);
            }
            if (lay.mayor) {
                D.mayorHouse(sctx, lay.mayor.hx, lay.mayor.hy, boardNotes(), lights);
                D.mayor(sctx, lay.mayor.hx + 36, lay.mayor.hy + 35, reduceMotion ? 0 : t);
            }
            if (party?.kind === 'party' && sq) {
                D.partyPole(sctx, sq.x + 6, sq.y + 14);
                D.partyPole(sctx, sq.x + sq.w - 8, sq.y + 14);
            }
            if (party?.kind === 'cleanup' && sq) {
                // Someone sweeps the left half of the square, to and fro.
                const span = sq.w / 2 - 50;
                const along = reduceMotion ? 0.5 : (Math.sin(t * 0.25) + 1) / 2;
                const x = sq.x + 24 + along * span;
                const y = sq.y + sq.h - 30;
                D.person(sctx, x, y, '#5a8ac0', '#3a3346', { step: reduceMotion ? 0 : Math.floor(t * 3) % 2 });
                D.broom(sctx, x + 3, y + 7, reduceMotion ? 0 : Math.sin(t * 5));
            }
            // The sweeper by his heap of worktrees that can go (ADR 0060); now and then he sweeps a little.
            if (lay.sweeper && sweeperShown() && seen(lay.sweeper.hx, lay.sweeper.hy)) {
                const { hx, hy } = lay.sweeper;
                const n = st.sweeper ? sweepRows(st.sweeper).length : 0;
                D.leafPile(sctx, hx + 16, hy + 17, n > 15 ? 3 : n > 5 ? 2 : 1);
                const sweeping = !reduceMotion && (!!st.sweeper?.sweeping || t % 6 < 1.5);
                D.person(sctx, hx, hy, '#5a8ac0', '#3a3346');
                D.broom(sctx, hx + 3, hy + 7, sweeping ? Math.sin(t * 6) : 0.6);
            }
            for (const b of lay.booths) {
                if (!seen(b.hx, b.hy)) continue;
                const pennants = b.apps.map(app => D.appColor(lay.accApps, app.app));
                D.booth(
                    sctx,
                    b.hx,
                    b.hy,
                    pennants,
                    t,
                    b.apps.some(app => app.health === 'broken'),
                    b.look,
                );
            }
            if (M.PIERS && lay.acc) {
                // The boat lies at the island right after one of your deploys, and at the village otherwise.
                const docked = recent(lay.acc.lastDeployAt, BOAT_STAYS) ? M.PIERS.island : M.PIERS.land;
                D.boat(sctx, docked.x, docked.y, t);
            }
            // The lighthouse burns while the VPN is on (or when it cannot be told).
            if (M.LIGHTHOUSE && lay.acc && seen(M.LIGHTHOUSE.x, M.LIGHTHOUSE.y))
                D.lighthouse(sctx, M.LIGHTHOUSE.x, M.LIGHTHOUSE.y, t, lights, lay.acc.vpn?.up !== false);
            // A tester walks past your booths that are in Testing.
            const testing = lay.booths.filter(b => b.stage === 'acc');
            if (testing.length) {
                const leg = (t * 0.25) % testing.length;
                const from = testing[Math.floor(leg)]!;
                const to = testing[(Math.floor(leg) + 1) % testing.length]!;
                const f = leg % 1;
                const walking = Math.floor(t * 4) % 2;
                D.person(sctx, from.hx + 16 + (to.hx - from.hx) * f, from.hy + 36 + (to.hy - from.hy) * f, '#3c5fa8', '#2a3550', {
                    clip: true,
                    step: walking,
                });
            }
            for (const project of lay.projectHouses) {
                if (!seen(project.hx, project.hy)) continue;
                D.drawProjectBuilding(sctx, project.hx, project.hy, project.building, t, lights);
                D.lamp(sctx, project.hx + 49, project.hy + 10, lay.people.me.color, lampState(project), t, lights);
                if (project.live) drawLive(project.hx, project.hy, liveSigns(project.live, Date.now()));
            }
            // The shelter's kennels, also the empty ones.
            const occupied = new Set(lay.shelter.filter(pr => pr.place === 'shelter').map(pr => `${pr.kennel?.x},${pr.kennel?.y}`));
            for (const k of M.shelterKennels()) {
                if (seen(k.x, k.y) && !occupied.has(`${k.x},${k.y}`)) D.kennel(sctx, k.x, k.y, '#5b7fa6');
            }
            for (const pr of allPrs()) {
                // A pack shares one big kennel (ADR 0078): the one in front draws it with the two in its doors.
                if (pr.pack && pr.pack.slot > 0) {
                    pr.cx = pr.cy = -9999;
                    continue;
                }
                if (pr.pack && pr.kennel && seen(pr.kennel.x, pr.kennel.y)) {
                    const mates = lay.housePrs.filter(p => p.house === pr.house && p.pack && p.pack.slot > 0);
                    mates.sort((a, b) => a.pack!.slot - b.pack!.slot);
                    D.bigKennel(
                        sctx,
                        pr.kennel.x,
                        pr.kennel.y,
                        '#b24e37',
                        mates.slice(0, 2).map(m => (c, dx, dy) => D.animal(c, species(m), dx, dy, { lie: m.mood === 'asleep' })),
                        pr.pack.size > 3,
                    );
                } else if (pr.kennel && pr.place !== 'leaving' && seen(pr.kennel.x, pr.kennel.y)) {
                    const k = pr.kennel;
                    const sp = species(pr);
                    // Ready to merge: it lies in its kennel, with a heart over the roof.
                    D.kennel(
                        sctx,
                        k.x,
                        k.y,
                        pr.place === 'shelter' ? '#5b7fa6' : '#b24e37',
                        inKennel(pr) ? c => D.animal(c, sp, k.x - 3, k.y + 3, { lie: true }) : undefined,
                    );
                }
                if (inKennel(pr) && pr.kennel) {
                    pr.cx = pr.kennel.x;
                    pr.cy = pr.kennel.y + 2;
                    D.heart(sctx, pr.kennel.x + 5, pr.kennel.y - 3, t + pr.ph);
                    continue;
                }
                const pose = pr.place === 'leaving' ? leavingPose(pr, t) : prPose(pr, t);
                if (!pose) {
                    pr.cx = pr.cy = -9999;
                    continue;
                }
                pr.cx = pose.x;
                pr.cy = pose.y;
                if (!seen(pose.x, pose.y)) continue;
                // Waiting for a review: its food bowl, emptier by the workdays (ADR 0039). In front of its nose at
                // its house, where it stands still; below its spot elsewhere, where it wanders.
                if (pr.hunger !== undefined && pr.place !== 'leaving') {
                    const [bx, by] = pr.house ? [pr.bx - 8, pr.by + 7] : [pr.bx + 4, pr.by + 12];
                    D.foodBowl(sctx, bx, by, pr.hunger, reduceMotion ? 0 : t + pr.ph);
                }
                D.animal(sctx, species(pr), pose.x, pose.y, { ...pose, wag: Math.floor(t * 6 + pr.ph) % 2, sick: pr.mood === 'sick' });
                D.moodFx(sctx, pr.mood, pose.x, pose.y, t);
                if (pr.place === 'leaving') {
                    // The helper that prepared the review walks it out on its lead; when you approved alone, its
                    // author comes to fetch it, in their own colour.
                    const helped = [...st.sessions, ...st.history].some(
                        s => s.pr && `${s.pr.repo}#${s.pr.num}`.toLowerCase() === prId(pr).toLowerCase(),
                    );
                    const author = lay.people[pr.author];
                    const [shirt, hair] = helped ? ['#e07a3c', '#f3d35c'] : [author?.color ?? '#5a6f8f', '#3a3346'];
                    // Behind the animal, whichever way it walks.
                    const hx = pose.flip ? pose.x + 16 : pose.x - 12;
                    D.person(sctx, hx, pose.y - 7, shirt, hair, { step: Math.floor(t * 6) % 2 });
                    D.lead(sctx, hx + 5, pose.y - 2, pose.x + (pose.flip ? 2 : 12), pose.y + 5);
                }
                if (pr.house && pr.idleDays >= 3 && pr.mood !== 'asleep' && pr.mood !== 'merged')
                    D.cobweb(sctx, pr.house.hx + 54, pr.house.hy + 19);
            }
        }
        // Reviewers visiting your houses, shifting from foot to foot.
        for (const v of lay?.visitors ?? []) {
            if (!seen(v.hx, v.hy)) continue;
            D.person(sctx, v.hx, v.hy - 9, v.color, '#3a3346', { step: Math.floor(t * 1.5 + v.hx) % 2 });
        }

        for (const helper of st.helpers.values()) {
            if (!seen(helper.x, helper.y)) continue;
            const walking = helper.path.length > 0;
            // A helper that adopted an animal in the shelter brushes it while it works (looking it over), and
            // holds it on a lead while it waits; at a house it hammers.
            const adopted = helper.pr?.place === 'shelter' && !walking ? helper.pr : null;
            const working = !walking && helper.session.state === 'working';
            const brushing = adopted && working && !reduceMotion;
            const pack = helper.session.memory?.backpack;
            D.person(sctx, helper.x, helper.y - 9, '#e07a3c', '#f3d35c', {
                pack: pack && pack !== 'none' ? pack : undefined,
                sweat: pack === 'full' && !reduceMotion ? t : undefined,
                step: walking ? Math.floor(t * 6) % 2 : 0,
                wave: !walking && helper.session.state === 'waiting' && !reduceMotion ? waveFrame(helper, t) : undefined,
                hammer: working && !adopted ? Math.floor(t * 4) % 2 === 0 : undefined,
                brush: brushing ? (Math.sin(t * 5) + 1) / 2 : adopted && working ? 0.5 : undefined,
            });
            if (brushing) D.brushFx(sctx, adopted.cx, adopted.cy, t);
            else if (adopted && !working) D.lead(sctx, helper.x + 5, helper.y - 4, adopted.cx + 12, adopted.cy + 5);
        }
        for (const leaver of st.leavers) {
            if (!seen(leaver.x, leaver.y)) continue;
            const waving = performance.now() < leaver.waveUntil;
            D.person(sctx, leaver.x, leaver.y - 9, '#e07a3c', '#f3d35c', {
                pack: leaver.pack,
                step: waving ? 0 : Math.floor(t * 6) % 2,
                wave: waving ? Math.floor(t * 4) % 2 : undefined,
            });
        }
        drawBird(t);
        const post = postmanNow();
        if (post) D.postman(sctx, post.x, post.y - 9, post.walking ? Math.floor(t * 6) % 2 : 0, post.carrying);
        composite();
        onMap(mainCtx, cam);
        if (party?.kind === 'party' && sq && lay?.tower) {
            // Bunting from the poles in the top corners to the clock tower.
            const sway = reduceMotion ? 0 : Math.sin(t * 1.3) * 0.8;
            const { hx, hy } = lay.tower;
            D.bunting(mainCtx, sq.x + 7, sq.y - 8, hx + 5, hy + 22, lights, sway);
            D.bunting(mainCtx, hx + 27, hy + 22, sq.x + sq.w - 7, sq.y - 8, lights, sway);
        }

        const sel = selected();
        if (st.hover && st.hover !== sel) bracket(rectOf(st.hover), 'rgba(255,255,255,.85)', 0);
        if (sel) bracket(rectOf(sel), '#f0c040', Math.round(Math.sin(t * 4)) + 1);

        const island = M.ISLAND;
        if (lay?.acc && island) {
            const [ix, iy, iw, ih] = [(island.vx - 2) * T, island.vy * T, (island.w + 4) * T, island.h * T];
            if (lay.acc.vpn?.up === false) D.mist(mainCtx, ix, iy, iw, ih, t);
            else if (lay.acc.storm) D.storm(mainCtx, ix, iy, iw, ih, t);
            else if (recent(lay.acc.lastDeployAt, RAINBOW_STAYS))
                D.rainbow(mainCtx, (island.vx + island.w / 2) * T, (island.vy + 7) * T, (island.w / 2 - 2) * T, 0.45);
        }

        // The vignette and the night lie over the view, not over the map.
        onScreen(mainCtx);
        const vignette = mainCtx.createRadialGradient(PW / 2, PH / 2, Math.min(PW, PH) * 0.45, PW / 2, PH / 2, Math.max(PW, PH) * 0.75);
        vignette.addColorStop(0, 'rgba(10,15,30,0)');
        vignette.addColorStop(1, 'rgba(10,15,30,.22)');
        mainCtx.fillStyle = vignette;
        mainCtx.fillRect(0, 0, PW, PH);
        // A theme's own layer over everything, such as the water under the sea (ADR 0080).
        world?.overlay?.(mainCtx, PW, PH, reduceMotion ? 0 : t);
        if (glow[3] > 0) {
            // Sunrise and sunset: a warm wash under the dark, so the colour still shows as it darkens.
            mainCtx.fillStyle = `rgba(${glow[0]},${glow[1]},${glow[2]},${glow[3].toFixed(3)})`;
            mainCtx.fillRect(0, 0, PW, PH);
        }
        if (night > 0) {
            mainCtx.fillStyle = `rgba(14,20,56,${(0.58 * night).toFixed(3)})`;
            mainCtx.fillRect(0, 0, PW, PH);
            onMap(mainCtx, cam);
            for (const [x, y, w, h, col] of [...lights, ...bg.lanterns]) {
                if (!seen(x, y)) continue;
                const lit = Math.min(1, Math.max(0, (night - lampAt(x, y)) * 4));
                if (!lit) continue;
                mainCtx.globalAlpha = lit;
                R(mainCtx, x - 7, y - 7, w + 14, h + 14, 'rgba(255,196,90,.07)');
                R(mainCtx, x - 3, y - 3, w + 6, h + 6, 'rgba(255,200,95,.14)');
                R(mainCtx, x, y, w, h, col || '#ffd77a');
            }
            mainCtx.globalAlpha = 1;
        }
        onMap(mainCtx, cam);
        drawFireworks(night);
        for (const pr of allPrs()) {
            if (pr.draft || !['hungry', 'sick', 'restless', 'chatty'].includes(pr.mood)) continue;
            D.bubble(mainCtx, pr.cx + 3, pr.cy - 13 + (reduceMotion ? 0 : Math.round(Math.sin(t * 3 + pr.ph))), pr.mood);
        }
        for (const v of lay?.visitors ?? []) D.reviewBadge(mainCtx, v.hx - 2, v.hy - 17, v.state);
        for (const helper of st.helpers.values()) {
            if (helper.session.state !== 'waiting' || helper.path.length) continue;
            D.bubble(mainCtx, helper.x - 4, helper.y - 25 + (reduceMotion ? 0 : Math.round(Math.sin(t * 5))), 'wait');
        }
        const fall = FALL[season];
        if (fall.count && !reduceMotion) {
            onScreen(mainCtx);
            const px = (window.devicePixelRatio || 1) * 1.5;
            for (const f of flakes.slice(0, fall.count)) {
                mainCtx.fillStyle = fall.colours[Math.floor(f.k * fall.colours.length)];
                const x = Math.round(f.x * PW);
                const y = Math.round(f.y * PH);
                if (season === 'winter') {
                    mainCtx.fillRect(x, y, f.s * px, f.s * px);
                    continue;
                }
                // A petal or leaf tumbles: flat, then on its edge, then flat the other way.
                const turn = Math.sin(t * 2.5 + f.p * 3);
                const w = (f.s + 1) * px;
                if (turn > 0.35) mainCtx.fillRect(x, y, w, px);
                else if (turn < -0.35) mainCtx.fillRect(x, y, px, w);
                else {
                    mainCtx.fillRect(x, y, px, px);
                    mainCtx.fillRect(x + px, y + px, px, px);
                }
            }
        }
    }

    let last = performance.now() / 1000;
    function frame(now: number): void {
        const t = now / 1000;
        const dt = Math.min(0.05, t - last);
        last = t;
        update(dt, t);
        draw(t);
        requestAnimationFrame(frame);
    }

    const redraw = (): void => {
        if (reduceMotion) draw(0);
    };

    return {
        canvas: cv,
        resize() {
            // The ground changes with the villages too, not only with the size of the map.
            if (M.mapShape() !== shape) {
                shape = M.mapShape();
                bg = M.buildBackground(season);
            }
            if (M.H === H && M.W === W) return false;
            W = M.W;
            H = M.H;
            return true;
        },
        redraw,
        start() {
            if (reduceMotion) draw(0);
            else requestAnimationFrame(frame);
        },
    };
}
