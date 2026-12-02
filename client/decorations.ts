// What an issue that went to done earns: a decoration of the season it went to done in.
// At the change of season the square is cleared and you start earning the new season's ones.
import type { Decoration } from '../contract/index.js';
import { type Season, seasonOf, seasonStart } from './clock.js';

export type DecorationLook =
    | 'tulips'
    | 'birdhouse'
    | 'blossom tree'
    | 'beehive'
    | 'sunflowers'
    | 'parasol'
    | 'flag'
    | 'bird bath'
    | 'pumpkins'
    | 'mushrooms'
    | 'leaf pile'
    | 'lantern'
    | 'snowman'
    | 'christmas tree'
    | 'sled'
    | 'ice lantern'
    | 'daffodils'
    | 'watering can'
    | 'bunny'
    | 'wheelbarrow'
    | 'ice cream cart'
    | 'beach ball'
    | 'strawberries'
    | 'fountain'
    | 'scarecrow'
    | 'apple basket'
    | 'squirrel'
    | 'corn sheaves'
    | 'gingerbread house'
    | 'igloo'
    | 'bird feeder'
    | 'candy canes';

export const DECORATION_LOOKS: Record<Season, readonly DecorationLook[]> = {
    spring: ['tulips', 'birdhouse', 'blossom tree', 'beehive', 'daffodils', 'watering can', 'bunny', 'wheelbarrow'],
    summer: ['sunflowers', 'parasol', 'flag', 'bird bath', 'ice cream cart', 'beach ball', 'strawberries', 'fountain'],
    autumn: ['pumpkins', 'mushrooms', 'leaf pile', 'lantern', 'scarecrow', 'apple basket', 'squirrel', 'corn sheaves'],
    winter: ['snowman', 'christmas tree', 'sled', 'ice lantern', 'gingerbread house', 'igloo', 'bird feeder', 'candy canes'],
};

/** How the panel names it. */
export const DECORATION_NAMES: Record<DecorationLook, string> = {
    tulips: 'A bed of tulips',
    birdhouse: 'A birdhouse',
    'blossom tree': 'A blossom tree',
    beehive: 'A beehive',
    sunflowers: 'Sunflowers',
    parasol: 'A parasol',
    flag: 'A flag',
    'bird bath': 'A bird bath',
    pumpkins: 'Pumpkins',
    mushrooms: 'Mushrooms',
    'leaf pile': 'A pile of leaves',
    lantern: 'A lantern',
    snowman: 'A snowman',
    'christmas tree': 'A Christmas tree',
    sled: 'A sled with presents',
    'ice lantern': 'An ice lantern',
    daffodils: 'Daffodils',
    'watering can': 'A watering can',
    bunny: 'A bunny',
    wheelbarrow: 'A wheelbarrow full of flowers',
    'ice cream cart': 'An ice cream cart',
    'beach ball': 'A beach ball and a bucket',
    strawberries: 'A strawberry patch',
    fountain: 'A fountain',
    scarecrow: 'A scarecrow',
    'apple basket': 'A basket of apples',
    squirrel: 'A squirrel with acorns',
    'corn sheaves': 'Corn sheaves',
    'gingerbread house': 'A gingerbread house',
    igloo: 'An igloo',
    'bird feeder': 'A bird feeder with a robin',
    'candy canes': 'Candy canes',
};

const hash = (text: string): number => [...text].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);

/** The decoration a done issue earns: one of its season's kinds, always the same one. */
export function lookOf(d: Decoration): DecorationLook {
    const looks = DECORATION_LOOKS[seasonOf(new Date(d.doneAt))];
    return looks[hash(d.key) % looks.length] ?? looks[0] ?? 'flag';
}

/** What a past season leaves in the crystal museum: one crystal, as big as the issues you finished in it. */
export interface Crystal {
    season: Season;
    /** When the season began, in ms. */
    start: number;
    /** Such as "Autumn 2026" or "Winter 2026/27". */
    name: string;
    count: number;
    /** The issues that made it grow, in the order they went to done. */
    issues: Decoration[];
}

/** How a mineral grows: a pointed hexagonal prism (quartz), a roof-shaped top (topaz) or a flat top (beryl). */
export type Habit = 'point' | 'wedge' | 'flat';

/** Each season has its own real crystal: its name, how it grows and its colours (body, light facet, dark facet). */
export const MINERALS: Record<Season, { name: string; habit: Habit; colors: readonly [string, string, string] }> = {
    spring: { name: 'Rose quartz', habit: 'point', colors: ['#f4a6c0', '#fcd6e4', '#c87494'] },
    summer: { name: 'Citrine', habit: 'point', colors: ['#f0b830', '#fbe08a', '#c08a1a'] },
    autumn: { name: 'Imperial topaz', habit: 'wedge', colors: ['#e88a3a', '#f8c07a', '#b0581e'] },
    winter: { name: 'Aquamarine', habit: 'flat', colors: ['#8fd4e8', '#dcf4fc', '#5aa4c4'] },
};

/** A crystal's colours per season: body, light facet, dark facet. */
export const CRYSTAL_COLORS: Record<Season, readonly [string, string, string]> = {
    spring: MINERALS.spring.colors,
    summer: MINERALS.summer.colors,
    autumn: MINERALS.autumn.colors,
    winter: MINERALS.winter.colors,
};

/** The issues a crystal needs for each size: from a single small point to a big cluster. */
export const CRYSTAL_STEPS = [1, 15, 30, 50, 75] as const;

/** Its size from 1 to 5: a crystal grows with the issues finished in its season. */
export const crystalSize = (count: number): 1 | 2 | 3 | 4 | 5 =>
    (CRYSTAL_STEPS.filter(step => count >= step).length || 1) as 1 | 2 | 3 | 4 | 5;

const seasonName = (season: Season, start: Date): string => {
    const name = season[0]?.toUpperCase() + season.slice(1);
    const year = start.getFullYear();
    return season === 'winter' ? `${name} ${year}/${String((year + 1) % 100).padStart(2, '0')}` : `${name} ${year}`;
};

const crystalAt = (start: number, issues: Decoration[]): Crystal => {
    const season = seasonOf(new Date(start));
    return { season, start, name: seasonName(season, new Date(start)), count: issues.length, issues };
};

/** The crystals of the seasons before the current one, oldest first: one per season with at least one done issue. */
export function crystalsOf(decorations: Decoration[], now: Date): Crystal[] {
    const current = seasonStart(now).getTime();
    const bySeason = new Map<number, Decoration[]>();
    for (const d of decorations) {
        const start = seasonStart(new Date(d.doneAt)).getTime();
        if (start < current) bySeason.set(start, [...(bySeason.get(start) ?? []), d]);
    }
    return [...bySeason.entries()].sort(([a], [b]) => a - b).map(([start, issues]) => crystalAt(start, issues));
}

/** The crystal this season is growing: it joins the museum when the season ends. */
export function growingCrystal(decorations: Decoration[], now: Date): Crystal {
    const start = seasonStart(now).getTime();
    return crystalAt(
        start,
        decorations.filter(d => Date.parse(d.doneAt) >= start),
    );
}

/** How many more issues a crystal needs for its next size, or null at the biggest. */
export function toNextSize(count: number): number | null {
    const next = CRYSTAL_STEPS.find(step => step > count);
    return next === undefined ? null : next - count;
}
