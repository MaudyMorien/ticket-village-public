// Themes (ADR 0079): the same village in another world. A theme only draws differently; what is where and
// what it does stays the same. A theme replaces drawing functions of sprites.ts by name; what it does not
// replace is drawn as in the village.
import * as space from './space.js';
import * as village from './sprites.js';

export type ThemeId = 'village' | 'space';

type Sprites = typeof village;

export const THEMES: Record<ThemeId, { name: string; sprites: Partial<Sprites> }> = {
    village: { name: 'Village', sprites: {} },
    space: {
        name: 'Space station',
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

/** The next theme, for the button in the bar. */
export function nextTheme(id: ThemeId): ThemeId {
    const ids = Object.keys(THEMES) as ThemeId[];
    return ids[(ids.indexOf(id) + 1) % ids.length] ?? 'village';
}
