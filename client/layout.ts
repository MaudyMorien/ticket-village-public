// Turns the world (issues and PRs) into positions on the map.
import { type Season, seasonOf, seasonStart } from './clock.js';
import { type Crystal, crystalsOf, type DecorationLook, growingCrystal, lookOf } from './decorations.js';
import type {
    AccBooth,
    AccIsland,
    Bundle,
    Decoration,
    FinishedBundle,
    Issue,
    LabelGroupView,
    Project,
    PullRequest,
    Reviewer,
    Stage,
    World,
} from '../contract/index.js';
import {
    boothPos,
    configureMap,
    decorationSlots,
    epicSlots,
    FLAT_STEP,
    flatGroundRow,
    FLATS_PER_PLOT,
    librarySpot,
    barnSpot,
    generatorSpot,
    museumSpot,
    labSpot,
    HOUSES_PER_ROW,
    PENS,
    type Pen,
    PLOT_W,
    plotPos,
    plotRowOf,
    roadRow,
    shelterKennels,
    SQUARE,
    SQUARE_ROW,
    T,
    villageSlots,
} from './map.js';

/** What a flat looks like: picked from its epic's key, so every flat looks its own and keeps its look. */
export interface FlatLook {
    wall: string;
    shade: string;
    trim: string;
    roof: 'flat' | 'tank' | 'pitched' | 'antenna' | 'garden';
    windows: 2 | 3;
    balconies: boolean;
    door: string;
}

/** A story on a floor of its epic's flat. */
export interface Floor {
    key: string;
    title: string;
    status: Stage;
    owner: string | null;
    /** Open issues that block this story, and the ones it blocks or relates to (ADR 0051). */
    blockedBy?: string[];
    blocks?: string[];
    relates?: string[];
}

/** An epic as a flat in the epic district (ADR 0032): a floor per story, from the bottom up as they get done. */
export interface Flat {
    kind: 'flat';
    key: string;
    name: string;
    /** Bottom to top: the done stories first, the ones still to do on top. */
    floors: Floor[];
    /** Stories that did not fit on the floors. */
    hidden: number;
    done: number;
    total: number;
    look: FlatLook;
    /** The left of the flat and the ground it stands on, in map pixels. */
    hx: number;
    hy: number;
    /** The road below the district, where helpers walk to the flat. */
    roadY?: number;
    /** A label group's flat (ADR 0073): its label, and every issue in its order, first to do first. */
    label?: string;
    list?: Floor[];
}

/** A bundle's site hut in the epic district, with its site manager in front (ADR 0067). */
export interface Site {
    kind: 'site';
    name: string;
    keys: string[];
    /** The left of the hut and the ground it stands on, in map pixels. */
    hx: number;
    hy: number;
    /** The road below the district, where helpers walk to the hut. */
    roadY: number;
    /** A finished bundle (ADR 0074): a memorial stone instead of a hut, and when it was finished. */
    finishedAt?: string;
}

/** The most memorial stones of finished bundles in the epic district, the newest. */
export const MAX_MEMORIALS = 6;

/** Someone with a village: you, a colleague or a pull request author. */
export interface Resident {
    name: string;
    ini: string;
    color: string;
}
/** Residents by `'me'`, Jira account id or `gh:<login>`. */
export type People = Record<string, Resident>;

export interface Village {
    id: string;
    name: string;
    owner: string | null;
    members: Issue[];
    /** Your private projects, in the private village. */
    projects?: Project[];
    /** Issues that did not fit. */
    hidden: number;
    /** Streets of six houses: how deep the village is. */
    streets: number;
    vx: number;
    vy: number;
    row: number;
}

/** A work item on its plot. */
export interface House extends Issue {
    kind: 'issue';
    village: Village;
    hx: number;
    hy: number;
    /** The village path in front of the house, the gate and the road below the village: a helper's way in. */
    pathY: number;
    gateX: number;
    roadY: number;
}

/** A private project on its plot in your private village. */
export interface ProjectHouse extends Project {
    kind: 'project';
    village: Village;
    hx: number;
    hy: number;
    pathY: number;
    gateX: number;
    roadY: number;
}

/**
 * The mayor's house on the square, right of the clock tower (ADR 0044): everything that waits, in one list, and
 * a helper sent from there. The house is 44 by 46 pixels from `hx, hy`; the mayor stands in front of it.
 */
export interface MayorHouse {
    kind: 'mayor';
    hx: number;
    hy: number;
}

/** The clock tower on the village square: the stand-up. `hx, hy` is the top left of its 32 by 66 pixels. */
export interface Tower {
    kind: 'tower';
    hx: number;
    hy: number;
}

/** One of your issues with environments on acceptance, as a booth on the acc island. */
/** What a booth on the acc island sells. Only for variety: it says nothing about the issue. */
export const BOOTH_LOOKS = ['fruit', 'bread', 'flowers', 'fish', 'pottery', 'cheese', 'toys', 'lemonade'] as const;
export type BoothLook = (typeof BOOTH_LOOKS)[number];

export interface Booth extends AccBooth {
    kind: 'booth';
    /** What it sells, with an awning to match; chosen by its issue, so a booth keeps its look. */
    look: BoothLook;
    hx: number;
    hy: number;
}

/** An issue of yours that went to done, as a decoration around the square of the season it went to done in. */
export interface Ornament extends Decoration {
    kind: 'decoration';
    look: DecorationLook;
    hx: number;
    hy: number;
}

/** A reviewer at the door of a house, for one of its pull requests: asked and waited for, or who just reviewed. */
export interface Visitor extends Reviewer {
    kind: 'visitor';
    pr: Animal;
    color: string;
    hx: number;
    hy: number;
}

/** The library on the square: the memory notes of Claude Code, as books. */
export interface Library {
    kind: 'library';
    hx: number;
    hy: number;
}

/** The generator house below the library: wakes up the docker environments of your projects. */
export interface GeneratorHouse {
    kind: 'generator';
    hx: number;
    hy: number;
}

/** The sweeper on the square, by a heap of worktrees that can go (ADR 0060). `hx, hy` is the top of his hat. */
export interface SweeperSpot {
    kind: 'sweeper';
    hx: number;
    hy: number;
}

/** The laboratory below the museum: start a helper that tests an issue (ADR 0047). */
export interface Lab {
    kind: 'lab';
    hx: number;
    hy: number;
}

/** The crystal museum across the square: a crystal for every season gone by, as big as what you finished in it. */
/** The barn on the farm (ADR 0034): your pull requests merged this sprint, the farm's merged animals inside. */
export interface Barn {
    kind: 'barn';
    hx: number;
    hy: number;
    /** Yours merged this sprint, the newest first: the ones at a house too. */
    merged: Animal[];
    /** How many of them sleep inside: the merged ones without a house. */
    inside: number;
}

export interface Museum {
    kind: 'museum';
    hx: number;
    hy: number;
    crystals: Crystal[];
    /** This season's crystal, still growing. */
    growing: Crystal;
}

/** Where a helper can work and a pet can live: a work item's house or a private project's building. */
export type Place = House | ProjectHouse;

/** A pull request as an animal. `bx, by` is its spot, `cx, cy` where it is in the current frame. */
export interface Animal extends PullRequest {
    kind: 'pr';
    /** Phase, so animals don't all move in step. */
    ph: number;
    house: Place | null;
    /** The top left of its kennel: at its house, or in the shelter; null on the farm. */
    kennel: { x: number; y: number } | null;
    /**
     * Three or more pull requests at one house share a big kennel (ADR 0078): `slot` 0 stands in front of it,
     * the next two look out of its doors, the rest are only in the house's panel.
     */
    pack?: { size: number; slot: number };
    bx: number;
    by: number;
    cx: number;
    cy: number;
}

export interface Layout {
    people: People;
    plotRows: number;
    villages: Village[];
    houses: House[];
    projectHouses: ProjectHouse[];
    /** The epics with a story in the village, as flats in the epic district. */
    flats: Flat[];
    /** Your bundles, as site huts after the flats (ADR 0067). */
    sites: Site[];
    housePrs: Animal[];
    /** Houses with the deploy label whose pull request is not merged yet: a moving van waits at the door (ADR 0033). */
    moving: House[];
    /** Other people's pull requests: waiting for your review, reviewed without approval, or leaving. */
    shelter: Animal[];
    /** Yours without a house on the map, open or merged this sprint. */
    farm: Animal[];
    hidden: { shelter: number; farm: number };
    tower: Tower | null;
    mayor: MayorHouse | null;
    /** The acc island, when acceptance is set up; booths that did not fit are left out. */
    acc: AccIsland | null;
    booths: Booth[];
    /** The acceptance apps on the booths, sorted: an app's place is its pennant colour. */
    accApps: string[];
    /** Reviewers visiting your houses. */
    visitors: Visitor[];
    library: Library | null;
    museum: Museum | null;
    barn: Barn | null;
    generator: GeneratorHouse | null;
    sweeper: SweeperSpot | null;
    lab: Lab | null;
    /**
     * This season's decorations that fit around the square, oldest nearest; `hiddenDecorations` did not fit.
     * The ones from earlier seasons went into storage at the change of season: `storedDecorations`.
     */
    decorations: Ornament[];
    hiddenDecorations: number;
    storedDecorations: number;
    season: Season;
}

const STATUS_ORDER: Record<Stage, number> = { progress: 0, review: 1, acc: 2, staging: 3, todo: 4, done: 5 };
const CLOSED = new Set<Stage>(['staging', 'done']);
/** The most streets of six houses a village gets; what does not fit shows as "+n more". */
const MAX_STREETS = 8;
const MAX_COLLEAGUES = 8;
const PALETTE = ['#3f73b5', '#b8476f', '#4f8a2a', '#7a5fb0', '#2a8a7e', '#b24e37', '#5a6f8f', '#9a6a1e'];
/** The streets a village needs for this many buildings: at least `least`, at most MAX_STREETS. */
const streetsFor = (count: number, least: number): number => Math.min(MAX_STREETS, Math.max(least, Math.ceil(count / HOUSES_PER_ROW)));
const VILLAGES_PER_ROW = 3;
// The pens are as big as a village: three rows of animals.
const FARM_SLOTS = 18;
/** The most floors a flat gets; more stories show as "+n". */
export const MAX_FLOORS = 8;
/** From the bottom of a flat up: done stories first, then the way back along the board. */
const FLOOR_ORDER: Record<Stage, number> = { done: 0, staging: 1, acc: 2, review: 3, progress: 4, todo: 5 };
const FLAT_WALLS: [string, string][] = [
    ['#c9714f', '#a85a3d'],
    ['#e2d3b0', '#c4b48f'],
    ['#9aa3a8', '#7d868b'],
    ['#7f9fbf', '#62819f'],
    ['#e6c36a', '#c6a24c'],
    ['#b7c99a', '#97ab7b'],
    ['#d9a3a8', '#b9858a'],
    ['#f1ede4', '#d3cec2'],
];
const FLAT_TRIMS = ['#f4efe2', '#4a3f35', '#2f4f6f', '#7a2e2e'];
const FLAT_ROOFS: FlatLook['roof'][] = ['flat', 'tank', 'pitched', 'antenna', 'garden'];
const FLAT_DOORS = ['#6b4128', '#2f5f8a', '#7a2e2e', '#3f6f3a'];
/** Which pull request at a house needs you most, first: it stands in front of a big kennel (ADR 0078). */
const URGENCY: Animal['mood'][] = ['sick', 'restless', 'hungry', 'chatty', 'asleep', 'merged'];

/** Where a pet's kennel stands, right of its house's left edge: 14 wide, it ends before the hedge at 74. */
export const KENNEL_X = 59;

// CAM-9017 before CAM-9786: project key first, then the number as a number.
const byNumber = (a: { key: string }, b: { key: string }): number => {
    const [pa = '', na] = a.key.split('-');
    const [pb = '', nb] = b.key.split('-');
    return pa.localeCompare(pb) || Number(na) - Number(nb);
};
const hash = (text: string): number => [...text].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
const initials = (name: string): string =>
    (name || '?')
        .split(/[\s._-]+/)
        .filter(Boolean)
        .map(word => word[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

export function resident(id: string, name?: string | null): Resident {
    if (id === 'me') {
        return { name: 'You', ini: 'you', color: '#c98a12' };
    }
    return { name: name || id, ini: initials(name || id), color: PALETTE[hash(id) % PALETTE.length] };
}

interface Group {
    id: string;
    name: string;
    owner: string | null;
    members: Issue[];
    projects?: Project[];
    streets: number;
}

export function layoutWorld(world: World, bundles: Bundle[] = [], finished: FinishedBundle[] = []): Layout {
    const people: People = { me: resident('me') };
    for (const issue of world.issues) {
        if (issue.owner && !people[issue.owner]) {
            people[issue.owner] = resident(issue.owner, issue.ownerName);
        }
    }
    for (const pr of world.prs) {
        if (!people[pr.author]) {
            people[pr.author] = resident(pr.author, pr.authorName);
        }
    }

    const sortIssues = (list: Issue[]): Issue[] => list.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);

    // One village per person, as many streets deep as its houses need. You come first; colleagues
    // get their open work, so Staging and Done stay out of their village. Issues without an owner
    // share an "Up for grabs" village.
    const groups: Group[] = [];
    // Houses stand in street order: by issue number, left to right, street by street. When there are
    // more issues than fit, the least relevant (Done, then Staging) are left out first.
    const myRoom = MAX_STREETS * HOUSES_PER_ROW;
    const mineAll = sortIssues(world.issues.filter(issue => issue.owner === 'me'));
    const mine = [...mineAll.slice(0, myRoom).sort(byNumber), ...mineAll.slice(myRoom)];
    groups.push({ id: 'me', name: 'Your village', owner: 'me', members: mine, streets: streetsFor(mine.length, 2) });
    // Your private projects get a village of their own, right after yours.
    if (world.projects.length) {
        groups.push({
            id: 'private',
            name: 'Your private village',
            owner: 'me',
            members: [],
            projects: [...world.projects].sort((a, b) => a.name.localeCompare(b.name)),
            // It starts with one street and grows with your projects.
            streets: streetsFor(world.projects.length, 1),
        });
    }
    const open = (issue: Issue): boolean => !CLOSED.has(issue.status);
    const colleagues = new Map<string, Issue[]>();
    for (const issue of world.issues) {
        if (issue.owner && issue.owner !== 'me' && open(issue)) {
            const list = colleagues.get(issue.owner) ?? [];
            list.push(issue);
            colleagues.set(issue.owner, list);
        }
    }
    [...colleagues.entries()]
        .sort((a, b) => b[1].length - a[1].length)
        .slice(0, MAX_COLLEAGUES)
        .forEach(([owner, members]) =>
            groups.push({
                id: owner,
                name: people[owner].name,
                owner,
                members: sortIssues(members),
                streets: streetsFor(members.length, 2),
            }),
        );
    const unowned = sortIssues(world.issues.filter(issue => !issue.owner && open(issue)));
    if (unowned.length)
        groups.push({ id: 'unowned', name: 'Up for grabs', owner: null, members: unowned, streets: streetsFor(unowned.length, 2) });

    // The epics with a story in a house get a flat each in the epic district (ADR 0032).
    const housed = new Set(groups.flatMap(group => group.members.slice(0, group.streets * HOUSES_PER_ROW).map(issue => issue.key)));
    // The label groups get a flat each after the epics (ADR 0073), your bundles a site hut after those (ADR 0067).
    const epics = [...epicsOf(world.issues, housed), ...labelFlatsOf(world.labelGroups ?? [])];
    // A finished bundle leaves a memorial stone after the huts (ADR 0074).
    const memorials = finished.slice(0, MAX_MEMORIALS);
    const epicPlots = Math.ceil((epics.length + bundles.length + memorials.length) / FLATS_PER_PLOT);

    // One row more than the villages need: the hub with the pens and the square, second from the top.
    // Then whole rows for the epic district.
    const plotRows = Math.max(2, Math.ceil(groups.length / VILLAGES_PER_ROW) + 1 + Math.ceil(epicPlots / VILLAGES_PER_ROW));
    // What is left of the last row grows into woods.
    // Your villages, the private one too, come first: they get a hedge.
    const hedged = groups.findIndex(group => group.owner !== 'me');
    configureMap(plotRows, VILLAGES_PER_ROW, {
        villages: groups.length,
        island: world.acc !== null,
        hedged: hedged === -1 ? groups.length : hedged,
        // Your private village stands on a hill.
        hill: groups.findIndex(group => group.id === 'private'),
        streets: groups.map(group => group.streets),
        epicPlots,
    });
    const slots = villageSlots();
    const villages: Village[] = groups.map((group, n) => ({
        ...group,
        hidden: Math.max(0, group.members.length + (group.projects?.length ?? 0) - group.streets * HOUSES_PER_ROW),
        ...plotPos(slots[n] ?? n),
        row: plotRowOf(slots[n] ?? n),
    }));
    // Where the plot in a slot of a village is, and the way to it.
    const plotAt = (village: Village, slot: number) => {
        const i = slot % HOUSES_PER_ROW;
        const j = Math.floor(slot / HOUSES_PER_ROW);
        return {
            village,
            hx: (village.vx + 1 + i * 5) * T,
            hy: (village.vy + 1 + j * 5) * T,
            pathY: (village.vy + 5 + j * 5 + 0.5) * T,
            gateX: (village.vx + Math.floor(PLOT_W / 2) + 0.5) * T,
            roadY: (roadRow(village.row) + 1) * T,
        };
    };
    const districtSlots = epicSlots();
    const lotAt = (n: number) => {
        const slot = districtSlots[Math.floor(n / FLATS_PER_PLOT)] ?? districtSlots[0];
        const plot = slot === undefined ? { vx: 0, vy: 0 } : plotPos(slot);
        return {
            hx: (plot.vx + 1 + (n % FLATS_PER_PLOT) * FLAT_STEP) * T + 16,
            hy: flatGroundRow(plot.vy) * T + 4,
            roadY: slot === undefined ? 0 : (roadRow(plotRowOf(slot)) + 1) * T,
        };
    };
    const flats: Flat[] = epics.map((epic, n) => {
        return { ...epic, ...lotAt(n) };
    });
    const sites: Site[] = [
        ...bundles.map((bundle, i) => ({ kind: 'site' as const, name: bundle.name, keys: bundle.keys, ...lotAt(epics.length + i) })),
        ...memorials.map((done, i) => ({
            kind: 'site' as const,
            name: done.name,
            keys: done.keys,
            finishedAt: done.finishedAt,
            ...lotAt(epics.length + bundles.length + i),
        })),
    ];
    const houses: House[] = [];
    const projectHouses: ProjectHouse[] = [];
    villages.forEach(village => {
        // members are ordered by relevance, so the slice keeps the most relevant; then street order.
        village.members
            .slice(0, village.streets * HOUSES_PER_ROW)
            .sort(byNumber)
            .forEach((issue, slot) => houses.push({ ...issue, kind: 'issue', ...plotAt(village, slot) }));
        (village.projects ?? [])
            .slice(0, village.streets * HOUSES_PER_ROW)
            .forEach((project, slot) => projectHouses.push({ ...project, kind: 'project', ...plotAt(village, slot) }));
    });

    // Your PRs live next to the house of their issue or the building of their project, merged ones too; without
    // a house on the map they go to the farm. Other people's are in the shelter (ADR 0029). Open ones go first,
    // so a merged one never takes the kennel of an open one.
    const houseByKey = new Map(houses.map(house => [house.key, house]));
    const projectById = new Map(projectHouses.map(house => [house.id, house]));
    const perHouse = new Map<Place, number>();
    const housePrs: Animal[] = [];
    const shelter: Animal[] = [];
    const farm: Animal[] = [];
    const merged = (pr: { mood: string }): number => (pr.mood === 'merged' ? 1 : 0);
    const openFirst = [...world.prs].sort((a, b) => merged(a) - merged(b));
    for (const raw of openFirst) {
        const pr: Animal = { ...raw, kind: 'pr', ph: (raw.num % 97) / 15, house: null, kennel: null, bx: 0, by: 0, cx: 0, cy: 0 };
        const house =
            pr.place !== 'house' ? undefined : pr.project ? projectById.get(pr.project) : pr.key ? houseByKey.get(pr.key) : undefined;
        // Every open one goes home, three or more as a pack; a merged one only while there is a kennel free.
        if (house && (pr.mood !== 'merged' || (perHouse.get(house) ?? 0) < 2)) {
            const n = (perHouse.get(house) ?? 0) + 1;
            perHouse.set(house, n);
            // In front of its own kennel, between the lamp post and the next house; the kennel stays clear of the
            // hedge beside the last house of a row (the plot ends 74 pixels right of it, the hedge starts there).
            place(pr, house.hx + 52, house.hy + 37 - (Math.min(n, 2) - 1) * 12);
            pr.kennel = { x: house.hx + KENNEL_X, y: house.hy + 31 - (Math.min(n, 2) - 1) * 12 };
            pr.house = house;
            housePrs.push(pr);
        } else if (pr.place === 'shelter' || pr.place === 'leaving') {
            shelter.push(pr);
        } else {
            farm.push(pr);
        }
    }
    // Three or more at one house share a big kennel where two kennels stand (ADR 0078): the one that needs you
    // most in front, the next two in its doors.
    for (const [house, size] of perHouse) {
        if (size < 3) continue;
        housePrs
            .filter(pr => pr.house === house)
            .sort((a, b) => URGENCY.indexOf(a.mood) - URGENCY.indexOf(b.mood) || a.num - b.num)
            .forEach((pr, slot) => {
                place(pr, house.hx + 52, house.hy + 37);
                pr.kennel = { x: house.hx + KENNEL_X, y: house.hy + 19 };
                pr.pack = { size, slot };
            });
    }
    // The deploy label says the pull request may be merged: a moving van waits until it is (ADR 0033).
    const moving = houses.filter(house => movingOut(house, world.prs));
    // Open ones first, near the gate; then the merged ones.
    farm.sort((a, b) => merged(a) - merged(b));
    // The ones that still wait for you get a kennel first; leaving ones take what is left.
    // The one that has waited for you longest gets the first kennel, top left, by when your review was asked.
    // Then the ones you reviewed that wait for their author, by when they were opened; leaving ones last (ADR 0055).
    const since = (pr: Animal): string => pr.askedAt ?? pr.openedAt ?? '9999';
    const rank = (pr: Animal): number => (pr.place === 'leaving' ? 2 : pr.askedAt ? 0 : 1);
    shelter.sort((a, b) => rank(a) - rank(b) || since(a).localeCompare(since(b)) || a.num - b.num);

    const [, farmPen] = PENS as [Pen, Pen];
    const kennels = shelterKennels();
    const shownShelter = shelter.slice(0, kennels.length);
    shownShelter.forEach((pr, i) => {
        const k = kennels[i]!;
        pr.kennel = k;
        place(pr, k.x - 16, k.y + 6);
    });
    // Merged ones without a house go into the barn; the farm keeps the open ones (ADR 0034).
    const inBarn = farm.filter(pr => pr.mood === 'merged');
    const field = farm.filter(pr => pr.mood !== 'merged');
    const yoursMerged = [...housePrs, ...inBarn]
        .filter(pr => pr.author === 'me' && pr.mood === 'merged')
        .sort((a, b) => (b.mergedAt ?? '').localeCompare(a.mergedAt ?? ''));
    const barnAt = barnSpot();
    const shownFarm = field.slice(0, FARM_SLOTS);
    shownFarm.forEach((pr, i) => place(pr, (farmPen.vx + 1) * T + 10 + (i % 6) * 62, (farmPen.vy + 1) * T + 24 + Math.floor(i / 6) * 40));

    return {
        people,
        plotRows,
        villages,
        houses,
        projectHouses,
        flats,
        sites,
        housePrs,
        moving,
        shelter: shownShelter,
        farm: shownFarm,
        hidden: { shelter: shelter.length - shownShelter.length, farm: field.length - shownFarm.length },
        barn: barnAt ? { kind: 'barn', hx: barnAt.x, hy: barnAt.y, merged: yoursMerged, inside: inBarn.length } : null,
        acc: world.acc,
        visitors: visitorsAt(housePrs, world.generatedAt),
        library: (() => {
            const at = librarySpot();
            return at ? { kind: 'library' as const, hx: at.x, hy: at.y } : null;
        })(),
        generator: (() => {
            const at = generatorSpot();
            return at ? { kind: 'generator' as const, hx: at.x, hy: at.y } : null;
        })(),
        // Right of the mayor's house, above the bench: the free part of the square.
        sweeper: SQUARE ? { kind: 'sweeper' as const, hx: SQUARE.vx * T + 196, hy: SQUARE.vy * T + 28 } : null,
        lab: (() => {
            const at = labSpot();
            return at ? { kind: 'lab' as const, hx: at.x, hy: at.y } : null;
        })(),
        museum: (() => {
            const at = museumSpot();
            const now = new Date(world.generatedAt || Date.now());
            return at
                ? {
                      kind: 'museum' as const,
                      hx: at.x,
                      hy: at.y,
                      crystals: crystalsOf(world.decorations, now),
                      growing: growingCrystal(world.decorations, now),
                  }
                : null;
        })(),
        ...ornaments(world.decorations, new Date(world.generatedAt || Date.now())),
        accApps: [...new Set((world.acc?.booths ?? []).flatMap(b => b.apps.map(app => app.app)))].sort(),
        booths: (() => {
            const looks = boothLooks((world.acc?.booths ?? []).map(booth => booth.key));
            return (world.acc?.booths ?? []).flatMap((booth, i) => {
                const at = boothPos(i);
                return at ? [{ ...booth, kind: 'booth' as const, look: looks[i]!, hx: at.x, hy: at.y }] : [];
            });
        })(),
        tower: SQUARE ? { kind: 'tower', hx: SQUARE.vx * T + SQUARE_ROW.tower, hy: (SQUARE.vy + SQUARE.h) * T - 74 } : null,
        mayor: SQUARE ? { kind: 'mayor', hx: SQUARE.vx * T + SQUARE_ROW.mayor, hy: (SQUARE.vy + SQUARE.h) * T - 62 } : null,
    };
}

/**
 * A look per booth: each issue has its own favourite, so a booth keeps its look, and a look another booth
 * already has is skipped while there are unused ones, so the island stays varied.
 */
/**
 * Whether a moving van waits at a house: it has the deploy label and is not done, and its pull request is still
 * open. An issue can go to Staging before its pull request is merged; with an open pull request in the village the
 * van waits there too. Without any pull request known for it, Staging counts as merged (ADR 0040).
 */
export function movingOut(house: Issue, prs: PullRequest[]): boolean {
    if (!house.deploy || house.status === 'done') return false;
    const own = prs.filter(pr => pr.key === house.key);
    if (own.some(pr => pr.mood === 'merged')) return false;
    return own.length > 0 || !CLOSED.has(house.status);
}

/** The epics with at least one story in a house, each with its floors; in order of their key. */
export function epicsOf(issues: Issue[], housed: Set<string>): Omit<Flat, 'hx' | 'hy'>[] {
    const byEpic = new Map<string, { name: string; stories: Issue[] }>();
    for (const issue of issues) {
        if (!issue.epic) continue;
        const entry = byEpic.get(issue.epic.key) ?? { name: issue.epic.name, stories: [] };
        entry.stories.push(issue);
        byEpic.set(issue.epic.key, entry);
    }
    return [...byEpic.entries()]
        .filter(([, { stories }]) => stories.some(story => housed.has(story.key)))
        .sort(([a], [b]) => byNumber({ key: a }, { key: b }))
        .map(([key, { name, stories }]) => {
            // The work going on matters most when not every story fits; then bottom up as they get done.
            const shown = [...stories]
                .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || byNumber(a, b))
                .slice(0, MAX_FLOORS)
                .sort((a, b) => FLOOR_ORDER[a.status] - FLOOR_ORDER[b.status] || byNumber(a, b));
            return {
                kind: 'flat' as const,
                key,
                name,
                floors: shown.map(story => ({
                    key: story.key,
                    title: story.title,
                    status: story.status,
                    owner: story.owner,
                    ...(story.blockedBy ? { blockedBy: story.blockedBy } : {}),
                    ...(story.blocks ? { blocks: story.blocks } : {}),
                    ...(story.relates ? { relates: story.relates } : {}),
                })),
                hidden: stories.length - shown.length,
                done: stories.filter(story => story.status === 'done').length,
                total: stories.length,
                look: flatLook(key),
            };
        });
}

/** The key of a label group's flat (ADR 0073); no issue key looks like it. */
export const labelFlatKey = (label: string): string => `label:${label.toLowerCase()}`;

const floorOf = (issue: Issue): Floor => ({
    key: issue.key,
    title: issue.title,
    status: issue.status,
    owner: issue.owner,
    ...(issue.blockedBy ? { blockedBy: issue.blockedBy } : {}),
    ...(issue.blocks ? { blocks: issue.blocks } : {}),
    ...(issue.relates ? { relates: issue.relates } : {}),
});

/**
 * A flat per label group with an issue (ADR 0073). Its issues in the order the foreman set, the rest after
 * them by key. The floors hold the first to do from the bottom up, on top of the last ones done.
 */
export function labelFlatsOf(groups: LabelGroupView[]): Omit<Flat, 'hx' | 'hy'>[] {
    return groups
        .filter(group => group.issues.length)
        .map(group => {
            const rank = new Map(group.order.map((key, i) => [key, i]));
            const list = [...group.issues].sort((a, b) => (rank.get(a.key) ?? Infinity) - (rank.get(b.key) ?? Infinity) || byNumber(a, b));
            const done = list.filter(issue => issue.status === 'done');
            const open = list.filter(issue => issue.status !== 'done').slice(0, MAX_FLOORS);
            const shown = [...done.slice(Math.max(0, done.length - (MAX_FLOORS - open.length))), ...open];
            const key = labelFlatKey(group.label);
            return {
                kind: 'flat' as const,
                key,
                name: group.label,
                label: group.label,
                floors: shown.map(floorOf),
                list: list.map(floorOf),
                hidden: list.length - shown.length,
                done: done.length,
                total: list.length,
                look: flatLook(key),
            };
        });
}

/** A look of its own for every flat, from its epic's key. */
export function flatLook(key: string): FlatLook {
    const h = hash(key);
    const [wall, shade] = FLAT_WALLS[h % FLAT_WALLS.length] ?? FLAT_WALLS[0]!;
    return {
        wall,
        shade,
        trim: FLAT_TRIMS[(h >>> 3) % FLAT_TRIMS.length] ?? '#f4efe2',
        roof: FLAT_ROOFS[(h >>> 5) % FLAT_ROOFS.length] ?? 'flat',
        windows: (h >>> 8) % 2 ? 3 : 2,
        balconies: ((h >>> 9) & 1) === 1,
        door: FLAT_DOORS[(h >>> 10) % FLAT_DOORS.length] ?? '#6b4128',
    };
}

export function boothLooks(keys: string[]): BoothLook[] {
    const used = new Set<BoothLook>();
    return keys.map(key => {
        if (used.size === BOOTH_LOOKS.length) used.clear();
        let i = hash(key) % BOOTH_LOOKS.length;
        while (used.has(BOOTH_LOOKS[i]!)) i = (i + 1) % BOOTH_LOOKS.length;
        used.add(BOOTH_LOOKS[i]!);
        return BOOTH_LOOKS[i]!;
    });
}

function place(pr: Animal, x: number, y: number): void {
    pr.bx = pr.cx = x;
    pr.by = pr.cy = y;
}

/** This season's decorations, as many as fit around the square: the newest, in the order they went to done. */
function ornaments(
    decorations: Decoration[],
    now: Date,
): Pick<Layout, 'decorations' | 'hiddenDecorations' | 'storedDecorations' | 'season'> {
    const from = seasonStart(now).getTime();
    const current = decorations.filter(d => Date.parse(d.doneAt) >= from);
    const slots = decorationSlots();
    const shown = current.slice(Math.max(0, current.length - slots.length));
    return {
        decorations: shown.map((d, i) => ({
            ...d,
            kind: 'decoration',
            look: lookOf(d),
            hx: slots[i]?.x ?? 0,
            hy: slots[i]?.y ?? 0,
        })),
        hiddenDecorations: current.length - shown.length,
        storedDecorations: decorations.length - current.length,
        season: seasonOf(now),
    };
}

/** A review counts as a visit for two days; a request until it is answered. */
const VISIT_FOR = 2 * 24 * 3600 * 1000;
const MAX_VISITORS = 3;

/** The reviewers at each house: one figure per person, at most three, in front of the house next to the door. */
function visitorsAt(housePrs: Animal[], now: number): Visitor[] {
    const byHouse = new Map<Place, Map<string, Visitor>>();
    for (const pr of housePrs) {
        if (!pr.house) continue;
        const here = byHouse.get(pr.house) ?? new Map<string, Visitor>();
        byHouse.set(pr.house, here);
        for (const r of pr.reviewers) {
            const visiting = r.state === 'requested' || (r.at !== null && now - Date.parse(r.at) < VISIT_FOR);
            if (!visiting || (here.get(r.login)?.state === 'requested' && r.state !== 'requested')) continue;
            here.set(r.login, { ...r, kind: 'visitor', pr, color: resident(`gh:${r.login}`, r.name).color, hx: 0, hy: 0 });
        }
    }
    return [...byHouse.entries()].flatMap(([house, here]) =>
        [...here.values()].slice(0, MAX_VISITORS).map((v, i) => ({ ...v, hx: house.hx + 42 + i * 8, hy: house.hy + 46 })),
    );
}
