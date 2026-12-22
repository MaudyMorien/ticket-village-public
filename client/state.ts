// The page state: what the server told us, what you selected, and the helpers walking around.
import type {
    BookResponse,
    Bundle,
    FinishedBundle,
    GeneratorStatus,
    HelperRoom,
    Letter,
    LibraryResponse,
    QueuedHelperInfo,
    Session,
    Standup,
    TimesheetResponse,
    SweeperStatus,
    Tasks,
    World,
} from '../contract/index.js';
import { type Board, boardOf } from './overview.js';
import { api } from './api.js';
import { sweepBytes, sweepRows } from './sweep.js';
import {
    type Animal,
    type Barn,
    type Booth,
    type Flat,
    type Site,
    type House,
    type Layout,
    labelFlatKey,
    layoutWorld,
    type Library,
    type GeneratorHouse,
    type SweeperSpot,
    type Lab,
    type Museum,
    type Ornament,
    type Place,
    type MayorHouse,
    type Tower,
} from './layout.js';
import { BARN_SCALE, crossroads, roadCol, T } from './map.js';
import { FLAT_W, flatHeight, type LampState, SITE_H, SITE_W } from './sprites.js';

/** A Claude Code session at work, drawn as a figure walking to the house of its work item. */
export interface Helper {
    kind: 'helper';
    id: string;
    session: Session;
    /** The house of its work item or the building of its private project. */
    home: Place | null;
    /** The pull request it works on, when that animal is on the map: it stands beside it. */
    pr: Animal | null;
    x: number;
    y: number;
    /** Points still to walk to, in order. */
    path: [number, number][];
    tx: number | null;
    ty: number | null;
}

/** A helper you are done with, waving goodbye and walking out of the village; only drawn, never clicked. */
export interface Leaver {
    x: number;
    y: number;
    path: [number, number][];
    /** Until when it waves before it walks off (performance.now()). */
    waveUntil: number;
    pack: 'light' | 'heavy' | 'full' | undefined;
}

/** How long a helper you are done with waves before it walks off. */
export const GOODBYE_MS = 1400;

/** Anything you can click on the map. */
export type Selectable =
    | Place
    | Animal
    | Helper
    | Tower
    | MayorHouse
    | Booth
    | Ornament
    | Library
    | Museum
    | GeneratorHouse
    | SweeperSpot
    | Lab
    | Flat
    | Site
    | Barn;
type SelectionRef =
    | { kind: 'tower' }
    | { kind: 'mayor' }
    | { kind: 'library' }
    | { kind: 'museum' }
    | { kind: 'barn' }
    | { kind: 'generator' }
    | { kind: 'sweeper' }
    | { kind: 'lab' }
    | { kind: 'decoration'; key: string }
    | { kind: 'booth'; key: string }
    | { kind: 'issue'; key: string }
    | { kind: 'flat'; key: string }
    | { kind: 'site'; name: string }
    | { kind: 'project'; id: string }
    | { kind: 'pr'; repo: string; num: number }
    | { kind: 'helper'; id: string };
export type TimeMode = 'auto' | 'dawn' | 'day' | 'dusk' | 'night';

/** Your choices, remembered per browser. */
export const prefs = {
    get<T>(key: string, fallback: T): T {
        try {
            const v = localStorage.getItem(`ticket-village:${key}`);
            return v === null ? fallback : (JSON.parse(v) as T);
        } catch {
            return fallback;
        }
    },
    set(key: string, value: unknown): void {
        try {
            localStorage.setItem(`ticket-village:${key}`, JSON.stringify(value));
        } catch {
            /* private window */
        }
    },
};

export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const st = {
    world: null as World | null,
    lay: null as Layout | null,
    sessions: [] as Session[],
    history: [] as Session[],
    tasks: null as Tasks | null,
    worktree: Boolean(prefs.get('worktree', false)),
    /** Helpers from the laboratory whose terminal still runs (ADR 0047): its flask bubbles while there are any. */
    testing: 0,
    helpers: new Map<string, Helper>(),
    leavers: [] as Leaver[],
    selRef: null as SelectionRef | null,
    hover: null as Selectable | null,
    mode: prefs.get<TimeMode>('mode', 'auto'),
    waitingIds: new Set<string>(),
    /** Helpers waiting in line to start, and how busy the computer is. */
    queued: [] as QueuedHelperInfo[],
    room: null as HelperRoom | null,
    /** Helpers with a full backpack hand over by themselves (AUTO_HANDOVER). */
    autoHandover: false,
    /** The stand-up, once the clock tower was opened; `standupError` when it could not be read. */
    standup: null as Standup | null,
    standupError: null as string | null,
    /** What the clock tower shows: the stand-up or your hours (ADR 0076). */
    towerTab: 'standup' as 'standup' | 'hours',
    /** The week of the timesheet, by its Monday, and what was read for it. */
    timesheetFrom: null as string | null,
    timesheet: null as TimesheetResponse | null,
    timesheetError: null as string | null,
    /** What you said about days, in minutes: how long you worked, and time off (ADR 0076). */
    timesheetSaid: {} as Record<string, { worked?: number; off?: number }>,
    /** The library's shelves once it was opened, and the book you are reading in it. */
    shelves: null as LibraryResponse['shelves'] | null,
    book: null as BookResponse | null,
    /** The crystal you look at in the museum, by the start of its season. */
    crystal: null as number | null,
    libraryError: null as string | null,
    /** How the docker environments are doing; null until read or when the server could not tell. */
    generator: null as GeneratorStatus | null,
    /** The worktrees that can go (ADR 0060); null until read. */
    sweeper: null as SweeperStatus | null,
    /** What you ticked in the sweeper's panel, by the keys of `sweepRows`. */
    sweepTicked: new Set<string>(),
    /** Your bundles of issues, and the one shown on the map (ADR 0064). */
    bundles: [] as Bundle[],
    /** The bundles you finished, the last first: memorial stones in the epic district (ADR 0074). */
    finishedBundles: [] as FinishedBundle[],
    bundleShown: prefs.get<string | null>('bundle', null),
    /** The map was laid out again outside a world read: the page fits it and rebuilds the labels. */
    relaid: false,
};

/** The sweeper comes to the square from this many worktrees that can go, or this many bytes of anything he offers. */
export const SWEEP_FROM = { worktrees: 5, bytes: 2e9 } as const;

/** Whether the sweeper stands on the square: while he sweeps, or once enough can go (ADR 0060). */
export const sweeperShown = (): boolean => {
    const sweeper = st.sweeper;
    if (!st.lay?.sweeper || !sweeper) return false;
    const bytes = sweepBytes(sweepRows(sweeper));
    return !!sweeper.sweeping || sweeper.worktrees.length >= SWEEP_FROM.worktrees || bytes >= SWEEP_FROM.bytes;
};

/**
 * Reads what the sweeper found and forgets ticks on worktrees that are no longer offered. Resolves to the
 * sweep that just finished, if one did.
 */
export async function loadSweeper(): Promise<SweeperStatus['last']> {
    const wasSweeping = !!st.sweeper?.sweeping;
    st.sweeper = await api.sweeper();
    const offered = new Set(sweepRows(st.sweeper).map(row => row.key));
    for (const path of st.sweepTicked) if (!offered.has(path)) st.sweepTicked.delete(path);
    return wasSweeping && !st.sweeper.sweeping ? st.sweeper.last : null;
}

/** Reads your bundles; forgets the shown one when it is gone. */
export async function loadBundles(): Promise<void> {
    const answer = await api.bundles();
    setBundles(answer.bundles, answer.finished);
}

export function setBundles(bundles: Bundle[], finished: FinishedBundle[] = st.finishedBundles): void {
    st.bundles = bundles;
    st.finishedBundles = finished;
    // Every bundle has a site hut in the epic district (ADR 0067): lay the map out again.
    if (st.world) {
        st.lay = layoutWorld(st.world, bundles, finished);
        st.relaid = true;
        syncHelpers();
    }
    if (st.bundleShown && !bundles.some(b => b.name === st.bundleShown)) showBundle(null);
}

export function showBundle(name: string | null): void {
    st.bundleShown = name;
    prefs.set('bundle', name);
}

/** The bundle shown on the map, if any. */
export const shownBundle = (): Bundle | null => st.bundles.find(b => b.name === st.bundleShown) ?? null;

/** Whether the map marks this issue: it is in the shown bundle. */
export const bundled = (key: string): boolean => shownBundle()?.keys.includes(key) ?? false;

/** Whether the generator house stands on the map: only with environments in DOCKER_ENVS. */
export const generatorShown = (): boolean => !!st.lay?.generator && !!st.generator?.environments.length;

/** Whether the village sleeps: docker is off, or an environment is not (fully) up, and nothing is waking it. */
export const villageAsleep = (): boolean =>
    !!st.generator?.environments.length &&
    !st.generator.busy &&
    (st.generator.engine !== 'up' || st.generator.environments.some(e => e.state !== 'up'));

/** Reads the generator; resolves to true when a wake-up just finished. */
export async function loadGenerator(): Promise<boolean> {
    const wasBusy = st.generator?.busy ?? false;
    st.generator = await api.generator();
    return wasBusy && !st.generator.busy;
}

// ---------- change notifications ----------
const listeners: (() => void)[] = [];
export const onChange = (listener: () => void): void => {
    listeners.push(listener);
};
/** Something in the state changed: redraw what depends on it. */
export function changed(): void {
    for (const listener of listeners) listener();
}

// ---------- selection ----------
export const allPrs = (): Animal[] => (st.lay ? [...st.lay.housePrs, ...st.lay.shelter, ...st.lay.farm] : []);

function resolve(ref: SelectionRef | null): Selectable | null {
    if (!ref || !st.lay) return null;
    if (ref.kind === 'tower') return st.lay.tower;
    if (ref.kind === 'mayor') return st.lay.mayor;
    if (ref.kind === 'library') return st.lay.library;
    if (ref.kind === 'museum') return st.lay.museum;
    if (ref.kind === 'barn') return st.lay.barn;
    if (ref.kind === 'generator') return generatorShown() ? st.lay.generator : null;
    if (ref.kind === 'sweeper') return sweeperShown() ? st.lay.sweeper : null;
    if (ref.kind === 'lab') return st.lay.lab;
    if (ref.kind === 'decoration') return st.lay.decorations.find(d => d.key === ref.key) || null;
    if (ref.kind === 'booth') return st.lay.booths.find(b => b.key === ref.key) || null;
    if (ref.kind === 'issue') return st.lay.houses.find(h => h.key === ref.key) || null;
    if (ref.kind === 'flat') return st.lay.flats.find(f => f.key === ref.key) || null;
    if (ref.kind === 'site') return siteOf(ref.name) || null;
    if (ref.kind === 'project') return st.lay.projectHouses.find(h => h.id === ref.id) || null;
    if (ref.kind === 'pr') return allPrs().find(p => p.repo === ref.repo && p.num === ref.num) || null;
    return st.helpers.get(ref.id) || null;
}
export const selected = (): Selectable | null => resolve(st.selRef);

export function select(obj: Selectable | null): void {
    st.selRef = !obj
        ? null
        : obj.kind === 'tower' || obj.kind === 'mayor' || obj.kind === 'lab'
          ? { kind: obj.kind }
          : obj.kind === 'library'
            ? { kind: 'library' }
            : obj.kind === 'museum' || obj.kind === 'barn'
              ? { kind: obj.kind }
              : obj.kind === 'generator' || obj.kind === 'sweeper'
                ? { kind: obj.kind }
                : obj.kind === 'decoration'
                  ? { kind: 'decoration', key: obj.key }
                  : obj.kind === 'booth'
                    ? { kind: 'booth', key: obj.key }
                    : obj.kind === 'site'
                      ? { kind: 'site', name: obj.name }
                      : obj.kind === 'issue' || obj.kind === 'flat'
                        ? { kind: obj.kind, key: obj.key }
                        : obj.kind === 'project'
                          ? { kind: 'project', id: obj.id }
                          : obj.kind === 'pr'
                            ? { kind: 'pr', repo: obj.repo, num: obj.num }
                            : { kind: 'helper', id: obj.id };
    changed();
}

/** Your issues in street order, to choose from when you move a helper. */
export const myIssues = (): { key: string; title: string }[] =>
    (st.lay?.houses ?? [])
        .filter(h => h.owner === 'me')
        .map(h => ({ key: h.key, title: h.title }))
        .sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));

/** Your private projects, to choose from when you move a helper. */
export const myProjects = (): { id: string; name: string }[] => (st.lay?.projectHouses ?? []).map(p => ({ id: p.id, name: p.name }));

/** The box around a thing on the map, in map pixels: [left, top, right, bottom]. */
export function rectOf(obj: Selectable): [number, number, number, number] {
    if (obj.kind === 'issue' || obj.kind === 'project') return [obj.hx - 3, obj.hy - 1, obj.hx + 64, obj.hy + 50];
    // The flat with its foreman beside the door.
    if (obj.kind === 'flat') return [obj.hx - 3, obj.hy - flatHeight(obj.floors.length), obj.hx + FLAT_W + 12, obj.hy + 2];
    // The hut with its site manager in front.
    if (obj.kind === 'site') return [obj.hx - 2, obj.hy - SITE_H - 3, obj.hx + SITE_W + 2, obj.hy + 2];
    if (obj.kind === 'tower') return [obj.hx - 2, obj.hy - 8, obj.hx + 34, obj.hy + 66];
    if (obj.kind === 'mayor') return [obj.hx - 2, obj.hy - 8, obj.hx + 46, obj.hy + 60];
    if (obj.kind === 'library' || obj.kind === 'museum') return [obj.hx, obj.hy + 2, obj.hx + 48, obj.hy + 48];
    if (obj.kind === 'barn') return [obj.hx, obj.hy - 8, obj.hx + 52 * BARN_SCALE, obj.hy + 44 * BARN_SCALE];
    if (obj.kind === 'generator') return [obj.hx, obj.hy, obj.hx + 40, obj.hy + 34];
    if (obj.kind === 'sweeper') return [obj.hx - 5, obj.hy - 2, obj.hx + 24, obj.hy + 19];
    if (obj.kind === 'lab') return [obj.hx, obj.hy, obj.hx + 40, obj.hy + 36];
    if (obj.kind === 'decoration') return [obj.hx, obj.hy, obj.hx + 16, obj.hy + 16];
    if (obj.kind === 'booth') return [obj.hx - 2, obj.hy - 6, obj.hx + 34, obj.hy + 31];
    if (obj.kind === 'pr') return [obj.cx - 4, obj.cy - 4, obj.cx + 18, obj.cy + 13];
    return [obj.x - 6, obj.y - 12, obj.x + 6, obj.y + 4];
}

// ---------- helpers ----------
/** Gives every active session a figure and sends it to the door of its house. */
// An active bundle's hut before the memorial stone of a finished one by that name.
const siteOf = (name: string | null | undefined) =>
    name
        ? (st.lay?.sites.find(site => !site.finishedAt && site.name.toLowerCase() === name.toLowerCase()) ??
          st.lay?.sites.find(site => site.name.toLowerCase() === name.toLowerCase()))
        : undefined;

const flatOf = (key: string | null) => (key ? st.lay?.flats.find(f => f.key === key) : undefined);

export function syncHelpers(): void {
    // Helpers at work or waiting for you; an idle one only when it adopted an animal in the shelter: it holds
    // the lead until you review. An animal leaving the shelter takes its helper along (drawn by the renderer).
    const animalFor = (s: Session): Animal | null => (s.pr && s.keySource !== 'manual' ? animalOf(s.pr) : null);
    const active = st.sessions.filter(s => {
        const pr = animalFor(s);
        if (pr?.place === 'leaving') return false;
        return s.state === 'working' || s.state === 'waiting' || (s.state === 'idle' && pr?.place === 'shelter');
    });
    const seen = new Set<string>();
    const perHome: Record<string, number> = {};
    let homeless = 0;
    for (const session of active) {
        seen.add(session.id);
        // A pull request from its first message, unless you linked it by hand: it goes to that animal's
        // house, or stands beside it in the pen. Otherwise a private project wins over a key, as on the server.
        const pr = session.pr && session.keySource !== 'manual' ? animalOf(session.pr) : null;
        const home: Place | null = pr
            ? pr.house
            : (session.project
                  ? st.lay?.projectHouses.find(h => h.id === session.project)
                  : st.lay?.houses.find(h => h.key === session.key)) || null;
        const flat = home ? undefined : flatOf(session.labelGroup ? labelFlatKey(session.labelGroup) : session.key);
        const site = home || flat ? undefined : siteOf(session.bundle);
        const library = home || flat || site || !session.library ? null : st.lay?.library;
        const lab = home || flat || site || library || !session.lab ? null : st.lay?.lab;
        let tx: number;
        let ty: number;
        if (lab) {
            // A question from the laboratory stands left of its door (ADR 0077).
            const n = (perHome.lab = (perHome.lab || 0) + 1);
            tx = lab.hx - 12 - (n - 1) * 10;
            ty = lab.hy + 30;
        } else if (library) {
            // A session about a topic stands right of the library, where it was started (ADR 0071).
            const n = (perHome.library = (perHome.library || 0) + 1);
            tx = library.hx + 50 + (n - 1) * 10;
            ty = library.hy + 40;
        } else if (pr && !home) {
            // Beside the animal, close enough to brush it; a second helper stands behind the first.
            const n = (perHome[pen(pr)] = (perHome[pen(pr)] || 0) + 1);
            tx = pr.bx - 6 - (n - 1) * 10;
            ty = pr.by + 10;
        } else if (home) {
            // At the front door; a second and third helper stand beside the first.
            const id = homeId(home);
            const n = (perHome[id] = (perHome[id] || 0) + 1);
            const side = n === 1 ? 0 : (n % 2 === 0 ? -1 : 1) * Math.ceil((n - 1) / 2);
            tx = home.hx + 24 + side * 11;
            ty = home.hy + 44;
        } else if (flat) {
            // A helper of an epic stands beside its flat, next to the foreman (ADR 0065).
            const id = `flat:${flat.key}`;
            const n = (perHome[id] = (perHome[id] || 0) + 1);
            tx = flat.hx + FLAT_W + 18 + (n - 1) * 10;
            ty = flat.hy - 2;
        } else if (site) {
            // A bundle's foreman helper stands right of its site hut (ADR 0067).
            const id = `site:${site.name}`;
            const n = (perHome[id] = (perHome[id] || 0) + 1);
            tx = site.hx + SITE_W + 8 + (n - 1) * 10;
            ty = site.hy - 12;
        } else {
            tx = (roadCol(0) - 2) * T - homeless * 14;
            ty = 15 * T;
            homeless++;
        }
        let helper = st.helpers.get(session.id);
        if (!helper) {
            const start = crossroads();
            helper = { kind: 'helper', id: session.id, session, home, pr, x: start.x, y: start.y, path: [], tx: null, ty: null };
            st.helpers.set(session.id, helper);
        }
        helper.session = session;
        helper.home = home;
        helper.pr = pr;
        if (helper.tx !== tx || helper.ty !== ty) {
            helper.tx = tx;
            helper.ty = ty;
            // Down the main road to the village's road, along it to the gate, through the gate onto the
            // village path in front of the house, and up to the front door.
            // To the epic district: down the main road to the district's road, along it, and up to the flat or hut.
            const districtRoad = (flat?.roadY ?? site?.roadY) || null;
            helper.path = home
                ? [
                      [crossroads().x, home.roadY],
                      [home.gateX, home.roadY],
                      [home.gateX, home.pathY],
                      [tx, home.pathY],
                      [tx, ty],
                  ]
                : districtRoad
                  ? [
                        [crossroads().x, districtRoad],
                        [tx, districtRoad],
                        [tx, ty],
                    ]
                  : [[tx, ty]];
            if (reduceMotion) {
                helper.x = tx;
                helper.y = ty;
                helper.path = [];
            }
        }
    }
    for (const [id, helper] of [...st.helpers]) {
        if (seen.has(id)) continue;
        st.helpers.delete(id);
        if (!reduceMotion) st.leavers.push(leaverOf(helper));
    }
}

/** A helper on its way out: it waves, then walks back the way it came, through the gate to the crossroads. */
function leaverOf(helper: Helper): Leaver {
    const out = crossroads();
    const home = helper.home;
    const pack = helper.session.memory?.backpack;
    return {
        x: helper.x,
        y: helper.y,
        path: home
            ? [
                  [helper.x, home.pathY],
                  [home.gateX, home.pathY],
                  [home.gateX, home.roadY],
                  [out.x, home.roadY],
                  [out.x, out.y],
              ]
            : [[out.x, out.y]],
        waveUntil: performance.now() + GOODBYE_MS,
        pack: pack && pack !== 'none' ? pack : undefined,
    };
}

const pen = (pr: Animal): string => `pr:${pr.repo}#${pr.num}`;

/** The animal of a pull request, when it is on the map. */
function animalOf(ref: { repo: string; num: number }): Animal | null {
    const lay = st.lay;
    if (!lay) return null;
    const repo = ref.repo.toLowerCase();
    return [...lay.housePrs, ...lay.shelter, ...lay.farm].find(p => p.num === ref.num && p.repo.toLowerCase() === repo) ?? null;
}

/** The helpers working on a pull request. */
export const helpersForPr = (pr: Animal): Helper[] => [...st.helpers.values()].filter(h => h.pr === pr);

const homeId = (home: Place): string => (home.kind === 'project' ? `project:${home.id}` : home.key);

export const helpersFor = (place: Place): Helper[] =>
    [...st.helpers.values()].filter(h => h.home !== null && homeId(h.home) === homeId(place));

export function lampState(place: Place): LampState {
    let state: LampState = 'none';
    for (const helper of helpersFor(place)) {
        if (helper.session.state === 'waiting') return 'waiting';
        state = 'working';
    }
    return state;
}

// ---------- mail ----------
/** The newest letter you opened, per issue: Jira does not know what you read, your browser does. */
const seenMail = (): Record<string, string> => prefs.get<Record<string, string>>('mailSeen', {});

/** The letters at a house you did not open yet. */
export function unreadMail(house: House): Letter[] {
    const seen = seenMail()[house.key];
    return house.mail.filter(letter => !seen || Date.parse(letter.at) > Date.parse(seen));
}

/** Remembers the letters at a house as read; forgets issues that left the sprint. */
export function markMailRead(house: House): void {
    const latest = house.mail.at(-1)?.at;
    if (!latest) return;
    const keys = new Set(st.lay?.houses.map(h => h.key) ?? []);
    const seen = Object.fromEntries(Object.entries(seenMail()).filter(([key]) => keys.has(key)));
    prefs.set('mailSeen', { ...seen, [house.key]: latest });
}

// ---------- loading ----------
export async function loadWorld(fresh: boolean): Promise<World> {
    const world = await api.world(fresh);
    st.world = world;
    st.lay = layoutWorld(world, st.bundles, st.finishedBundles);
    syncHelpers();
    return world;
}

/** Reads the sessions; resolves to true when a helper started waiting for you since the last time. */
export async function loadSessions(): Promise<boolean> {
    const { sessions, history = [], queued = [], room = null, autoHandover = false } = await api.sessions();
    st.autoHandover = autoHandover;
    st.queued = queued;
    st.room = room;
    const waitingNow = new Set(sessions.filter(s => s.state === 'waiting').map(s => s.id));
    const someoneNew = [...waitingNow].some(id => !st.waitingIds.has(id));
    st.history = history;
    st.waitingIds = waitingNow;
    st.sessions = sessions;
    syncHelpers();
    return someoneNew;
}

export async function loadShelves(): Promise<void> {
    try {
        st.shelves = (await api.library()).shelves;
        st.libraryError = null;
    } catch (err) {
        st.libraryError = (err as Error).message;
    }
}

export async function loadBook(id: string): Promise<void> {
    try {
        st.book = await api.book(id);
        st.libraryError = null;
    } catch (err) {
        st.libraryError = (err as Error).message;
    }
}

/** The Monday of the week a day is in, as YYYY-MM-DD in local time. */
export function mondayOf(day: Date): string {
    const d = new Date(day.getFullYear(), day.getMonth(), day.getDate() - ((day.getDay() + 6) % 7));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Reads a week of your hours (ADR 0076); the current week when none is chosen. */
export async function loadTimesheet(from: string | null = st.timesheetFrom): Promise<void> {
    const week = from ?? mondayOf(new Date());
    if (week !== st.timesheetFrom) st.timesheet = null;
    st.timesheetFrom = week;
    try {
        const said = Object.entries(st.timesheetSaid);
        const list = (pick: (d: { worked?: number; off?: number }) => number | undefined) =>
            said.flatMap(([date, d]) => (pick(d) === undefined ? [] : [`${date}:${pick(d)}`])).join(',');
        const sheet = await api.timesheet(week, {
            // A day you said you worked on lasts that long plus the time off.
            total: list(d => (d.worked === undefined ? undefined : d.worked + (d.off ?? 0))),
            off: list(d => d.off),
        });
        if (st.timesheetFrom === week) st.timesheet = sheet;
        st.timesheetError = null;
    } catch (err) {
        st.timesheetError = (err as Error).message;
    }
}

export async function loadStandup(fresh: boolean): Promise<void> {
    try {
        st.standup = await api.standup(fresh);
        st.standupError = null;
    } catch (err) {
        st.standupError = (err as Error).message;
    }
}

const today = (now: Date): string => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
const BELL_BEFORE = 15; // minutes

/** The clock tower rings on workdays from a quarter before the stand-up until you open it. */
export function towerRinging(now = new Date()): boolean {
    const time = st.world?.standupTime;
    if (!time || now.getDay() === 0 || now.getDay() === 6) return false;
    if (prefs.get<string | null>('standupOpened', null) === today(now)) return false;
    const [h = 0, m = 0] = time.split(':').map(Number);
    return now.getHours() * 60 + now.getMinutes() >= h * 60 + m - BELL_BEFORE;
}

/** The hour the paper is delivered on a workday; it lies at the tower until you open the stand-up. */
const PAPER_FROM = 6;
export function paperWaiting(now = new Date()): boolean {
    if (now.getDay() === 0 || now.getDay() === 6 || now.getHours() < PAPER_FROM) return false;
    return prefs.get<string | null>('standupOpened', null) !== today(now);
}

/** The mayor's board: what is up to you and what waits for others, from what the village knows now (ADR 0044). */
export function mayorBoard(): Board | null {
    if (!st.lay) return null;
    return boardOf({
        lay: st.lay,
        helpers: [...st.helpers.values()],
        queued: st.queued,
        unread: house => unreadMail(house).length,
        standup: towerRinging() ? (st.world?.standupTime ?? null) : null,
    });
}

/** Remembers that you opened today's stand-up, so the bell stops. */
export const standupOpened = (now = new Date()): void => prefs.set('standupOpened', today(now));

export async function loadTasks(): Promise<void> {
    st.tasks = await api.tasks();
}
