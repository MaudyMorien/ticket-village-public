// Themes (ADR 0079): the same village in another world. A theme only draws differently; what is where and
// what it does stays the same. A theme replaces drawing functions of sprites.ts by name; what it does not
// replace is drawn as in the village.
import type { Season } from './clock.js';
import * as candy from './candy.js';
import * as cyber from './cyber.js';
import * as fantasy from './fantasy.js';
import * as japan from './japan.js';
import * as sea from './sea.js';
import * as space from './space.js';
import * as village from './sprites.js';

export type ThemeId = 'village' | 'space' | 'sea' | 'japan' | 'cyber' | 'candy' | 'fantasy';

type Sprites = typeof village;
type Ctx = CanvasRenderingContext2D;

/** The tile kinds of the map, as map.ts names them. */
export type TileKind = 'g' | 'v' | 'm' | 'p' | 's' | 'w' | 'd' | 'i' | 'k';

/**
 * What a theme brings besides its sprites (ADR 0080): its own ground, the things that lie on it, and the colours
 * of the page around the map. The village has none of this; it draws its own ground, with the seasons.
 */
export interface World {
    /** Whether it follows the seasons (ADR 0081); without, it is drawn as in summer all year. */
    seasons?: boolean;
    /** One tile of 16 by 16; `same` says whether a neighbour is the same kind. */
    tile(c: Ctx, px: number, py: number, t: TileKind, same: (dx: number, dy: number) => boolean, rnd: () => number, season: Season): void;
    /** Where the village has hedges around your villages. */
    wall(c: Ctx, x: number, y: number, w: number, h: number, season: Season): void;
    /** A post of the low fences around the pens and other villages, and the colour of their rails. */
    post(c: Ctx, px: number, py: number): void;
    rail: string;
    bale(c: Ctx, px: number, py: number): void;
    trough(c: Ctx, x: number, y: number): void;
    bench(c: Ctx, bx: number, by: number): void;
    tub(c: Ctx, fx: number, fy: number): void;
    terrace(c: Ctx, x0: number, x1: number, top: number, edge: number, foot: number, sx: number, sw: number, season: Season): void;
    /** Around the map, where there is no map. */
    fill: string;
    /** The ground in the legend, in this season. */
    legendGround(season: Season): { village: string; meadow: string };
    /** What the lighthouse is called here. */
    lighthouseName: string;
    /** Over the whole view, under the night: the water of the underwater city, say. Drawn in screen pixels. */
    overlay?(c: Ctx, w: number, h: number, t: number): void;
    /** The terminals' colours. */
    terminal: { background: string; foreground: string; cursor: string; selectionBackground: string };
}

export const THEMES: Record<ThemeId, { name: string; sprites: Partial<Sprites>; world?: World }> = {
    village: { name: 'Village', sprites: {} },
    space: {
        name: 'Space station',
        world: {
            tile: space.spaceTile,
            wall: space.spaceWall,
            post: space.spacePost,
            rail: '#7a6fc0',
            bale: space.spaceBale,
            trough: space.spaceTrough,
            bench: space.spaceBench,
            tub: space.spaceTub,
            terrace: space.spaceTerrace,
            fill: '#0c0b24',
            legendGround: () => ({ village: '#6b5a92', meadow: '#1f5a5e' }),
            lighthouseName: 'Beacon',
            terminal: { background: '#0f0d24', foreground: '#ece8ff', cursor: '#5fe0d0', selectionBackground: '#3c3470' },
        },
        sprites: {
            drawBuilding: space.drawBuilding,
            person: space.person,
            animal: space.animal,
            tree: space.tree,
            kennel: space.kennel,
            bigKennel: space.bigKennel,
            lamp: space.lamp,
            library: space.library,
            generator: space.generator,
            clockTower: space.clockTower,
            mayorHouse: space.mayorHouse,
            museum: space.museum,
            laboratory: space.laboratory,
            barn: space.barn,
            boat: space.boat,
            lighthouse: space.lighthouse,
            booth: space.booth,
            flat: space.flat,
            drawProjectBuilding: space.drawProjectBuilding,
            mayor: space.mayor,
            rainbow: space.rainbow,
            twinkle: space.twinkle,
            postman: space.postman,
            foreman: space.foreman,
            siteManager: space.siteManager,
            dozingTester: space.dozingTester,
            siteHut: space.siteHut,
            memorial: space.memorial,
            movingVan: space.movingVan,
            mailbox: space.mailbox,
            bird: space.bird,
            weeds: space.weeds,
            leafPile: space.leafPile,
            broom: space.broom,
            foodBowl: space.foodBowl,
            barnTally: space.barnTally,
            newspaper: space.newspaper,
            lead: space.lead,
            forSale: space.forSale,
            fallenSignpost: space.fallenSignpost,
            partyPole: space.partyPole,
            decoration: space.decoration,
            librarianImage: space.librarianImage,
            scientistImage: space.scientistImage,
        },
    },
    sea: {
        name: 'Underwater city',
        world: {
            tile: sea.seaTile,
            wall: sea.seaWall,
            post: sea.seaPost,
            rail: '#d8c8a0',
            bale: sea.seaBale,
            trough: sea.seaTrough,
            bench: sea.seaBench,
            tub: sea.seaTub,
            terrace: sea.seaTerrace,
            fill: '#0b2746',
            legendGround: () => ({ village: '#94bab0', meadow: '#2a6a64' }),
            overlay: sea.water,
            lighthouseName: 'Lighthouse',
            terminal: { background: '#0a1e30', foreground: '#e0f4f8', cursor: '#ffa860', selectionBackground: '#1f4a60' },
        },
        sprites: {
            drawBuilding: sea.drawBuilding,
            tree: sea.tree,
            twinkle: sea.twinkle,
            library: sea.library,
            generator: sea.generator,
            clockTower: sea.clockTower,
            mayorHouse: sea.mayorHouse,
            museum: sea.museum,
            laboratory: sea.laboratory,
            barn: sea.barn,
            boat: sea.boat,
            lighthouse: sea.lighthouse,
            booth: sea.booth,
            flat: sea.flat,
            drawProjectBuilding: sea.drawProjectBuilding,
            person: sea.person,
            animal: sea.animal,
            kennel: sea.kennel,
            bigKennel: sea.bigKennel,
            lamp: sea.lamp,
            mayor: sea.mayor,
            postman: sea.postman,
            foreman: sea.foreman,
            siteManager: sea.siteManager,
            dozingTester: sea.dozingTester,
            siteHut: sea.siteHut,
            memorial: sea.memorial,
            movingVan: sea.movingVan,
            mailbox: sea.mailbox,
            bird: sea.bird,
            weeds: sea.weeds,
            leafPile: sea.leafPile,
            broom: sea.broom,
            foodBowl: sea.foodBowl,
            barnTally: sea.barnTally,
            newspaper: sea.newspaper,
            lead: sea.lead,
            forSale: sea.forSale,
            fallenSignpost: sea.fallenSignpost,
            partyPole: sea.partyPole,
            decoration: sea.decoration,
            rainbow: sea.rainbow,
            librarianImage: sea.librarianImage,
            scientistImage: sea.scientistImage,
        },
    },
    japan: {
        name: 'Japanese village',
        world: {
            seasons: true,
            tile: japan.japanTile,
            wall: japan.japanWall,
            post: japan.japanPost,
            rail: '#a8a050',
            bale: japan.japanBale,
            trough: japan.japanTrough,
            bench: japan.japanBench,
            tub: japan.japanTub,
            terrace: japan.japanTerrace,
            fill: '#5f9a48',
            legendGround: season =>
                season === 'winter' ? { village: '#e6ecf2', meadow: '#e4ecf2' } : { village: '#d8d4c8', meadow: '#7ab858' },
            lighthouseName: 'Lighthouse',
            terminal: { background: '#1e1a16', foreground: '#f2ece0', cursor: '#d8452e', selectionBackground: '#4a3a2a' },
        },
        sprites: {
            drawBuilding: japan.drawBuilding,
            tree: japan.tree,
            library: japan.library,
            generator: japan.generator,
            clockTower: japan.clockTower,
            mayorHouse: japan.mayorHouse,
            museum: japan.museum,
            laboratory: japan.laboratory,
            barn: japan.barn,
            boat: japan.boat,
            lighthouse: japan.lighthouse,
            booth: japan.booth,
            flat: japan.flat,
            drawProjectBuilding: japan.drawProjectBuilding,
            person: japan.person,
            animal: japan.animal,
            kennel: japan.kennel,
            bigKennel: japan.bigKennel,
            lamp: japan.lamp,
            mayor: japan.mayor,
            postman: japan.postman,
            foreman: japan.foreman,
            siteManager: japan.siteManager,
            dozingTester: japan.dozingTester,
            siteHut: japan.siteHut,
            memorial: japan.memorial,
            movingVan: japan.movingVan,
            mailbox: japan.mailbox,
            bird: japan.bird,
            weeds: japan.weeds,
            leafPile: japan.leafPile,
            broom: japan.broom,
            foodBowl: japan.foodBowl,
            barnTally: japan.barnTally,
            newspaper: japan.newspaper,
            lead: japan.lead,
            forSale: japan.forSale,
            fallenSignpost: japan.fallenSignpost,
            partyPole: japan.partyPole,
            decoration: japan.decoration,
            twinkle: japan.twinkle,
            rainbow: japan.rainbow,
            librarianImage: japan.librarianImage,
            scientistImage: japan.scientistImage,
        },
    },
    candy: {
        name: 'Sugar Town',
        world: {
            seasons: true,
            tile: candy.candyTile,
            wall: candy.candyWall,
            post: candy.candyPost,
            rail: '#d0303a',
            bale: candy.candyBale,
            trough: candy.candyTrough,
            bench: candy.candyBench,
            tub: candy.candyTub,
            terrace: candy.candyTerrace,
            fill: '#a8e8c8',
            legendGround: season =>
                season === 'winter'
                    ? { village: '#ecdcc4', meadow: '#eef2f8' }
                    : { village: '#e8c48a', meadow: season === 'spring' ? '#f8c8d8' : season === 'autumn' ? '#e8b070' : '#a8e8c8' },
            overlay: candy.sprinkles,
            lighthouseName: 'Lighthouse',
            terminal: { background: '#2a1e24', foreground: '#fff4f8', cursor: '#ff6a9a', selectionBackground: '#5a3a4a' },
        },
        sprites: {
            drawBuilding: candy.drawBuilding,
            tree: candy.tree,
            library: candy.library,
            generator: candy.generator,
            clockTower: candy.clockTower,
            mayorHouse: candy.mayorHouse,
            museum: candy.museum,
            laboratory: candy.laboratory,
            barn: candy.barn,
            boat: candy.boat,
            lighthouse: candy.lighthouse,
            booth: candy.booth,
            flat: candy.flat,
            drawProjectBuilding: candy.drawProjectBuilding,
            person: candy.person,
            animal: candy.animal,
            kennel: candy.kennel,
            bigKennel: candy.bigKennel,
            lamp: candy.lamp,
            mayor: candy.mayor,
            postman: candy.postman,
            foreman: candy.foreman,
            siteManager: candy.siteManager,
            dozingTester: candy.dozingTester,
            siteHut: candy.siteHut,
            memorial: candy.memorial,
            movingVan: candy.movingVan,
            mailbox: candy.mailbox,
            bird: candy.bird,
            weeds: candy.weeds,
            leafPile: candy.leafPile,
            broom: candy.broom,
            foodBowl: candy.foodBowl,
            barnTally: candy.barnTally,
            newspaper: candy.newspaper,
            lead: candy.lead,
            forSale: candy.forSale,
            fallenSignpost: candy.fallenSignpost,
            partyPole: candy.partyPole,
            decoration: candy.decoration,
            twinkle: candy.twinkle,
            rainbow: candy.rainbow,
            librarianImage: candy.librarianImage,
            scientistImage: candy.scientistImage,
        },
    },
    fantasy: {
        name: 'Elderglen',
        world: {
            seasons: true,
            tile: fantasy.fantasyTile,
            wall: fantasy.fantasyWall,
            post: fantasy.fantasyPost,
            rail: '#7a6a58',
            bale: fantasy.fantasyBale,
            trough: fantasy.fantasyTrough,
            bench: fantasy.fantasyBench,
            tub: fantasy.fantasyTub,
            terrace: fantasy.fantasyTerrace,
            fill: '#5f9e48',
            legendGround: season =>
                season === 'winter'
                    ? { village: '#e8eef4', meadow: '#e8eef4' }
                    : {
                          village: season === 'autumn' ? '#9a9a48' : '#5f9e48',
                          meadow: season === 'spring' ? '#78b85a' : season === 'autumn' ? '#9a9a48' : '#5f9e48',
                      },
            overlay: fantasy.motes,
            lighthouseName: 'Lighthouse',
            terminal: { background: '#1e1a14', foreground: '#f0e8d4', cursor: '#8ad8ff', selectionBackground: '#3a3424' },
        },
        sprites: {
            drawBuilding: fantasy.drawBuilding,
            tree: fantasy.tree,
            library: fantasy.library,
            generator: fantasy.generator,
            clockTower: fantasy.clockTower,
            mayorHouse: fantasy.mayorHouse,
            museum: fantasy.museum,
            laboratory: fantasy.laboratory,
            barn: fantasy.barn,
            boat: fantasy.boat,
            lighthouse: fantasy.lighthouse,
            booth: fantasy.booth,
            flat: fantasy.flat,
            drawProjectBuilding: fantasy.drawProjectBuilding,
            person: fantasy.person,
            animal: fantasy.animal,
            kennel: fantasy.kennel,
            bigKennel: fantasy.bigKennel,
            lamp: fantasy.lamp,
            mayor: fantasy.mayor,
            postman: fantasy.postman,
            foreman: fantasy.foreman,
            siteManager: fantasy.siteManager,
            dozingTester: fantasy.dozingTester,
            siteHut: fantasy.siteHut,
            memorial: fantasy.memorial,
            movingVan: fantasy.movingVan,
            mailbox: fantasy.mailbox,
            bird: fantasy.bird,
            weeds: fantasy.weeds,
            leafPile: fantasy.leafPile,
            broom: fantasy.broom,
            foodBowl: fantasy.foodBowl,
            barnTally: fantasy.barnTally,
            newspaper: fantasy.newspaper,
            lead: fantasy.lead,
            forSale: fantasy.forSale,
            fallenSignpost: fantasy.fallenSignpost,
            partyPole: fantasy.partyPole,
            decoration: fantasy.decoration,
            twinkle: fantasy.twinkle,
            rainbow: fantasy.rainbow,
            librarianImage: fantasy.librarianImage,
            scientistImage: fantasy.scientistImage,
        },
    },
    cyber: {
        name: 'Cybercity',
        world: {
            tile: cyber.cyberTile,
            wall: cyber.cyberWall,
            post: cyber.cyberPost,
            rail: '#3ae0f0',
            bale: cyber.cyberBale,
            trough: cyber.cyberTrough,
            bench: cyber.cyberBench,
            tub: cyber.cyberTub,
            terrace: cyber.cyberTerrace,
            fill: '#0d0b18',
            legendGround: () => ({ village: '#2a2738', meadow: '#16231e' }),
            overlay: cyber.rain,
            lighthouseName: 'Beacon',
            terminal: { background: '#0a0814', foreground: '#e8f6ff', cursor: '#ff3ea5', selectionBackground: '#3a1a4a' },
        },
        sprites: {
            drawBuilding: cyber.drawBuilding,
            tree: cyber.tree,
            library: cyber.library,
            generator: cyber.generator,
            clockTower: cyber.clockTower,
            mayorHouse: cyber.mayorHouse,
            museum: cyber.museum,
            laboratory: cyber.laboratory,
            barn: cyber.barn,
            boat: cyber.boat,
            lighthouse: cyber.lighthouse,
            booth: cyber.booth,
            flat: cyber.flat,
            drawProjectBuilding: cyber.drawProjectBuilding,
            person: cyber.person,
            animal: cyber.animal,
            kennel: cyber.kennel,
            bigKennel: cyber.bigKennel,
            lamp: cyber.lamp,
            mayor: cyber.mayor,
            postman: cyber.postman,
            foreman: cyber.foreman,
            siteManager: cyber.siteManager,
            dozingTester: cyber.dozingTester,
            siteHut: cyber.siteHut,
            memorial: cyber.memorial,
            movingVan: cyber.movingVan,
            mailbox: cyber.mailbox,
            bird: cyber.bird,
            weeds: cyber.weeds,
            leafPile: cyber.leafPile,
            broom: cyber.broom,
            foodBowl: cyber.foodBowl,
            barnTally: cyber.barnTally,
            newspaper: cyber.newspaper,
            lead: cyber.lead,
            forSale: cyber.forSale,
            fallenSignpost: cyber.fallenSignpost,
            partyPole: cyber.partyPole,
            decoration: cyber.decoration,
            twinkle: cyber.twinkle,
            rainbow: cyber.rainbow,
            librarianImage: cyber.librarianImage,
            scientistImage: cyber.scientistImage,
        },
    },
};

const KEY = 'ticket-village:theme';

/** The theme: `?theme=space` in the address, else the one you chose, else the village. */
function chosen(): ThemeId {
    if (typeof location === 'undefined') return 'village';
    const asked = new URLSearchParams(location.search).get('theme');
    if (asked && asked in THEMES) return asked as ThemeId;
    try {
        const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown;
        if (typeof kept === 'string' && kept in THEMES) return kept as ThemeId;
    } catch {
        // No storage, or something else in it: the village.
    }
    return 'village';
}

export const theme: ThemeId = chosen();

// The page's own frames and windows follow the theme in CSS, under `:root[data-world]`.
if (typeof document !== 'undefined') document.documentElement.dataset.world = theme;

/** The drawing functions of the theme, falling back to the village's. */
export const D: Sprites = { ...village, ...THEMES[theme].sprites };

/** The theme's own ground and page colours, or nothing in the village. */
export const world: World | undefined = THEMES[theme].world;

/** Keeps another theme and reloads the page to draw it. */
export function chooseTheme(id: ThemeId): void {
    try {
        localStorage.setItem(KEY, JSON.stringify(id));
    } catch {
        // Not kept: it holds until the page is reloaded.
    }
    const url = new URL(location.href);
    url.searchParams.delete('theme');
    location.href = url.toString();
}
