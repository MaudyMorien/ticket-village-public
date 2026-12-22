// The legend under the map, or under the terminals beside it, drawn with the same sprites as the village.
import type { Mood } from '../contract/index.js';
import { byId } from './dom.js';
import { context2d } from './map.js';
import { BUILDING_NAMES, STAGES } from './panel.js';
import { GROUND } from './seasons.js';
import * as S from './sprites.js';
import { D, theme } from './theme.js';

type Ctx = CanvasRenderingContext2D;

/** A legend item blown up in a dialog of its own, pixels kept sharp; a click or Esc closes it. */
function enlarge(source: HTMLCanvasElement, label: string, group: string): void {
    let dialog = document.getElementById('legendZoom') as HTMLDialogElement | null;
    if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.id = 'legendZoom';
        dialog.className = 'legend-zoom';
        dialog.setAttribute('aria-label', 'Legend item, enlarged');
        dialog.addEventListener('click', () => dialog?.close());
        document.body.appendChild(dialog);
    }
    const big = document.createElement('canvas');
    big.width = source.width;
    big.height = source.height;
    context2d(big).drawImage(source, 0, 0);
    // As large as fits: whole steps of the drawing's own pixels, at most about 480 by 360.
    const scale = Math.max(2, Math.min(8, Math.floor(Math.min(480 / source.width, 360 / source.height))));
    big.style.width = `${source.width * scale}px`;
    const title = document.createElement('p');
    title.className = 'legend-zoom-group';
    title.textContent = group;
    const caption = document.createElement('p');
    caption.className = 'legend-zoom-label';
    caption.textContent = label;
    dialog.replaceChildren(title, big, caption);
    dialog.showModal();
}

function legendItem(parent: HTMLElement, label: string, drawFn: (x: Ctx) => void, width = 64, height = 54, cls = ''): void {
    const figure = document.createElement('figure');
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    if (cls) c.className = cls;
    drawFn(context2d(c));
    figure.appendChild(c);
    const caption = document.createElement('figcaption');
    caption.textContent = label;
    figure.appendChild(caption);
    // Click (or Enter) to see it larger.
    figure.tabIndex = 0;
    figure.setAttribute('role', 'button');
    figure.title = 'Click to enlarge';
    const open = (): void => enlarge(c, label, parent.parentElement?.querySelector('h3')?.textContent ?? '');
    figure.addEventListener('click', open);
    figure.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open();
        }
    });
    parent.appendChild(figure);
}

/** The ground of the village in the current season; `meadow` is the lighter grass of the pens. */
const grass = (x: Ctx, w: number, h: number, kind: 'village' | 'meadow' = 'village'): void => {
    x.fillStyle = theme === 'space' ? (kind === 'meadow' ? '#1f5a5e' : '#6b5a92') : GROUND[D.currentSeason()][kind];
    x.fillRect(0, 0, w, h);
};

const LAMPS: [string, S.LampState][] = [
    ['No helper', 'none'],
    ['Helper at work', 'working'],
    ['Waiting for you', 'waiting'],
];

const BACKPACKS: [string, 'light' | 'heavy' | 'full'][] = [
    ['Memory a quarter full', 'light'],
    ['Half full', 'heavy'],
    ['Full: start a fresh one', 'full'],
];

const ANIMALS: [string, S.Species, Mood | null][] = [
    ['Pet: dog', 'dog', null],
    ['Pet: cat', 'cat', null],
    ['Pet: rabbit', 'rabbit', null],
    ['Pet: chicken', 'chicken', null],
    ['Pet: parrot', 'parrot', null],
    ['Pet: turtle', 'turtle', null],
    ['Pet: guinea pig', 'guineaPig', null],
    ['Farm: sheep', 'sheep', null],
    ['Farm: cow', 'cow', null],
    ['Farm: pig', 'pig', null],
    ['Farm: goat', 'goat', null],
    ['Farm: alpaca', 'alpaca', null],
    ['Farm: horse', 'horse', null],
    ['Needs review', 'dog', 'hungry'],
    ['CI failing', 'dog', 'sick'],
    ['Conflict', 'dog', 'restless'],
    ['Changes asked', 'dog', 'chatty'],
    ['Ready: in its kennel', 'dog', 'asleep'],
    ['Merged: grazes at its house', 'dog', 'merged'],
];

const BOWLS: [string, 0 | 1 | 2 | 3][] = [
    ['Bowl full: review asked today', 0],
    ['Half empty: a workday', 1],
    ['Empty: 3 workdays, poke', 2],
    ['Flies: 5 workdays', 3],
];

/** The signs beside a private project's building for its live site, each drawn on its own. */
const LIVE: [string, (x: Ctx) => void][] = [
    ['Deploy went live', x => D.deployFlag(x, 12, 3, 'live', 0.4)],
    ['Deploy failed', x => D.deployFlag(x, 12, 3, 'failed', 0.4)],
    ['Not live yet', x => D.crates(x, 8, 14, 3)],
    ['Certificate runs out', x => D.lockSign(x, 11, 8, 'warn')],
    ['Name points elsewhere', x => D.fallenSignpost(x, 7, 18)],
    ['Slow', x => D.snail(x, 10, 18, 0)],
    ['Server idle', x => D.cobweb(x, 12, 10)],
    [
        'Broken or down',
        x => {
            D.smoke(x, 12, 26, 1.2);
            D.warningSign(x, 12, 18);
        },
    ],
];

const ROWS = ['legType', 'legStage', 'legCare', 'legLamp', 'legPack', 'legPr', 'legFlat', 'legLive'];

/** Draws the legend in the current season, and again whenever the season changes. */
export function drawLegend(): void {
    paint();
    D.onSeasonChange(paint);
}

function paint(): void {
    for (const row of ROWS) byId(row).replaceChildren();
    const types = byId('legType');
    legendItem(types, 'Story: house', x => {
        grass(x, 64, 54);
        D.drawBuilding(x, 8, 3, 'story', 'done', 0.6, null);
    });
    legendItem(types, 'Bug: leaky roof', x => {
        grass(x, 64, 54);
        D.drawBuilding(x, 8, 3, 'bug', 'review', 0.6, null);
    });
    legendItem(types, 'Spike: scouting tent', x => {
        grass(x, 64, 54);
        D.drawBuilding(x, 8, 3, 'spike', 'done', 0.6, null);
    });
    for (const building of ['windmill', 'workshop', 'treehouse', 'victorian', 'chapel'] as const)
        legendItem(types, `Private project: ${BUILDING_NAMES[building].toLowerCase()}`, x => {
            grass(x, 64, 54);
            D.drawProjectBuilding(x, 8, 3, building, 0.6, null);
        });
    for (const [key, label] of STAGES)
        legendItem(byId('legStage'), label, x => {
            grass(x, 64, 54);
            D.drawBuilding(x, 8, 3, 'story', key, 0.6, null);
        });
    // Testing: whether its tester was asked; weeds after workdays without a change in Jira (ADR 0036).
    // Close up, like the animals: the figure is what tells them apart.
    const TESTERS: [string, (x: CanvasRenderingContext2D) => void][] = [
        ['Tester to ask', x => D.askTesterSign(x, 11, 9, 0.6)],
        ['Tester asked', x => D.person(x, 16, 10, '#3c5fa8', '#2a3550', { clip: true })],
        ['Tester to poke', x => D.dozingTester(x, 13, 12, 0.4)],
    ];
    for (const [label, draw] of TESTERS)
        legendItem(
            byId('legCare'),
            label,
            x => {
                grass(x, 32, 30, 'meadow');
                draw(x);
            },
            32,
            30,
            'sm',
        );
    for (const [label, level] of [
        ['Quiet 3 workdays', 1],
        ['Quiet 5 workdays', 2],
        ['Quiet 10 workdays', 3],
    ] as const)
        legendItem(byId('legCare'), label, x => {
            grass(x, 64, 54);
            D.drawBuilding(x, 8, 3, 'story', 'review', 0.6, null);
            D.weeds(x, 8, 3, level, 7);
        });
    for (const [label, state] of LAMPS)
        legendItem(
            byId('legLamp'),
            label,
            x => {
                grass(x, 20, 44);
                D.lamp(x, 6, 5, '#c98a12', state, 0, null);
            },
            20,
            44,
            'lamp',
        );
    for (const [label, pack] of BACKPACKS)
        legendItem(
            byId('legPack'),
            label,
            x => {
                grass(x, 24, 26);
                D.person(x, 12, 9, '#e07a3c', '#f3d35c', { pack, sweat: pack === 'full' ? 0.3 : undefined });
            },
            24,
            26,
            'sm',
        );
    // An epic as a flat: still being built, and finished with its roof on (ADR 0032).
    const FLATS: [string, S.FlatFloor[], 'tank' | 'garden'][] = [
        [
            'Epic: a floor per story',
            [
                { stage: 'done', color: null },
                { stage: 'review', color: '#3f73b5' },
                { stage: 'progress', color: '#b8476f' },
                { stage: 'todo', color: null },
            ],
            'tank',
        ],
        [
            'All stories done',
            [
                { stage: 'done', color: null },
                { stage: 'done', color: null },
                { stage: 'done', color: null },
            ],
            'garden',
        ],
    ];
    for (const [label, floors, roof] of FLATS)
        legendItem(
            byId('legFlat'),
            label,
            x => {
                grass(x, 64, 84);
                D.flat(
                    x,
                    8,
                    80,
                    floors,
                    { wall: '#c9714f', shade: '#a85a3d', trim: '#f4efe2', roof, windows: 3, balconies: roof === 'garden', door: '#6b4128' },
                    0,
                    null,
                );
            },
            64,
            84,
        );
    for (const [label, drawSign] of LIVE)
        legendItem(
            byId('legLive'),
            label,
            x => {
                grass(x, 32, 30, 'meadow');
                drawSign(x);
            },
            32,
            30,
            'sm',
        );
    // The deploy label: a moving van waits until the pull request is merged (ADR 0033); added after the animals.
    const van = (): void =>
        legendItem(
            byId('legPr'),
            'Deploy: may be merged',
            x => {
                grass(x, 48, 30, 'meadow');
                D.movingVan(x, 10, 6, 0.3, null);
            },
            48,
            30,
            'sm',
        );
    for (const [label, species, mood] of ANIMALS)
        legendItem(
            byId('legPr'),
            label,
            x => {
                grass(x, 32, 30, 'meadow');
                if (mood === 'asleep') {
                    D.kennel(x, 9, 14, '#b24e37', c => D.animal(c, species, 6, 17, { lie: true }));
                    D.heart(x, 14, 10, 0.3);
                    return;
                }
                D.animal(x, species, 9, 16, { graze: mood === 'merged', sick: mood === 'sick' });
                D.moodFx(x, mood, 9, 16, 0.4);
                if (mood === 'hungry' || mood === 'sick' || mood === 'restless' || mood === 'chatty') D.bubble(x, 12, 3, mood);
            },
            32,
            30,
            'sm',
        );
    // The food bowl of an animal waiting for a review, emptier by the workdays (ADR 0039).
    for (const [label, hunger] of BOWLS)
        legendItem(
            byId('legPr'),
            label,
            x => {
                grass(x, 32, 30, 'meadow');
                D.animal(x, 'dog', 13, 13, { flip: true });
                D.foodBowl(x, 5, 20, hunger, 0.6);
            },
            32,
            30,
            'sm',
        );
    van();
}
