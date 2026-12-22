import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Issue, Project, PullRequest, World } from '../contract/index.js';
import { DECORATION_LOOKS } from './decorations.js';
import {
    BOOTH_LOOKS,
    boothLooks,
    flatLook,
    KENNEL_X,
    labelFlatKey,
    labelFlatsOf,
    layoutWorld,
    MAX_FLOORS,
    MAX_MEMORIALS,
    movingOut,
} from './layout.js';
import { HOUSES_PER_ROW, mapShape, PENS, PLOT_W, T } from './map.js';

const issue = (key: string, over: Partial<Issue> = {}): Issue => ({
    key,
    title: `Title of ${key}`,
    type: 'story',
    status: 'progress',
    statusName: 'In Progress',
    owner: 'me',
    ownerName: null,
    epic: null,
    updated: '2026-12-01T09:00:00.000Z',
    mail: [],
    ...over,
});

const pr = (num: number, over: Partial<PullRequest> = {}): PullRequest => ({
    repo: 'acme/ticket-village',
    short: 'ticket-village',
    pet: 'dog',
    farm: 'sheep',
    num,
    title: `PR ${num}`,
    url: `https://github.com/acme/ticket-village/pull/${num}`,
    key: null,
    draft: false,
    idleDays: 0,
    author: 'me',
    place: 'house',
    mood: 'hungry',
    mergedAt: null,
    myReview: null,
    project: null,
    reviewers: [],
    ...over,
});

const world = (issues: Issue[], prs: PullRequest[] = [], projects: Project[] = []): World => ({
    generatedAt: 0,
    standupTime: null,
    acc: null,
    sprint: null,
    decorations: [],
    jira: { ok: true, error: null, configured: true, site: null, me: null },
    github: { ok: true, error: null, configured: true },
    issues,
    prs,
    projects,
});

describe('layoutWorld', () => {
    it('puts your houses in street order by issue number', () => {
        const lay = layoutWorld(world([issue('CAM-10'), issue('CAM-9'), issue('ABC-200')]));
        const mine = lay.houses.filter(h => h.village.owner === 'me');
        assert.deepEqual(
            mine.map(h => h.key),
            ['ABC-200', 'CAM-9', 'CAM-10'],
        );
        assert.ok(mine[0].hx < mine[1].hx && mine[1].hx < mine[2].hx);
    });

    it('gives colleagues a village with only their open work', () => {
        const lay = layoutWorld(
            world([
                issue('CAM-1', { owner: 'acc-1', ownerName: 'Sam Jansen' }),
                issue('CAM-2', { owner: 'acc-1', ownerName: 'Sam Jansen', status: 'done' }),
            ]),
        );
        const village = lay.villages.find(v => v.owner === 'acc-1');
        assert.equal(village?.name, 'Sam Jansen');
        assert.deepEqual(
            village?.members.map(i => i.key),
            ['CAM-1'],
        );
        assert.equal(lay.people['acc-1']?.ini, 'SJ');
    });

    it('collects unassigned work in "Up for grabs"', () => {
        const lay = layoutWorld(world([issue('CAM-3', { owner: null })]));
        assert.deepEqual(
            lay.villages.find(v => v.id === 'unowned')?.members.map(i => i.key),
            ['CAM-3'],
        );
    });

    it('puts your PR next to its house, and three or more as a pack in one big kennel', () => {
        const two = layoutWorld(
            world(
                [issue('CAM-4')],
                [1, 2].map(num => pr(num, { key: 'CAM-4', place: 'house' })),
            ),
        );
        assert.ok(two.housePrs.every(p => !p.pack));
        assert.equal(two.housePrs[0].house, two.houses[0]);
        const prs = [1, 2, 3].map(num => pr(num, { key: 'CAM-4', place: 'house', mood: num === 3 ? 'sick' : 'asleep' }));
        const lay = layoutWorld(world([issue('CAM-4')], prs));
        assert.deepEqual(
            lay.housePrs.map(p => [p.num, p.pack?.slot]),
            [
                [1, 1],
                [2, 2],
                [3, 0],
            ],
        );
        assert.equal(new Set(lay.housePrs.map(p => `${p.kennel?.x},${p.kennel?.y}`)).size, 1);
        assert.deepEqual(lay.farm, []);
    });

    it('gives each review request a kennel in the shelter and shows how many did not fit', () => {
        const prs = Array.from({ length: 26 }, (_, i) => pr(i + 1, { place: 'shelter', author: 'gh:someone' }));
        const lay = layoutWorld(world([], prs));
        assert.equal(lay.shelter.length, 24);
        assert.equal(lay.hidden.shelter, 2);
        assert.ok(lay.shelter.every(p => p.kennel));
        assert.equal(new Set(lay.shelter.map(p => `${p.kennel?.x},${p.kennel?.y}`)).size, 24);
    });

    it('keeps a leaving PR in the shelter until it is gone, after the ones that still wait', () => {
        const prs = Array.from({ length: 25 }, (_, i) => pr(i + 1, { place: i < 2 ? 'leaving' : 'shelter', author: 'gh:someone' }));
        const lay = layoutWorld(world([], prs));
        assert.deepEqual(lay.shelter.map(p => p.num).slice(-2), [25, 1]);
        assert.equal(lay.hidden.shelter, 1);
    });

    it('gives the shelter kennels in order of arrival, the oldest first', () => {
        const lay = layoutWorld(
            world(
                [],
                [
                    pr(1, { place: 'shelter', author: 'gh:a', openedAt: '2026-12-02T10:00:00Z' }),
                    pr(2, { place: 'shelter', author: 'gh:b', openedAt: '2026-11-20T10:00:00Z' }),
                    pr(3, { place: 'shelter', author: 'gh:c', openedAt: '2026-11-28T10:00:00Z' }),
                ],
            ),
        );
        assert.deepEqual(
            lay.shelter.map(p => p.num),
            [2, 3, 1],
        );
    });

    it('gives the first kennels to the ones waiting longest for your review, then the ones waiting for their author (ADR 0055)', () => {
        const lay = layoutWorld(
            world(
                [],
                [
                    pr(1, { place: 'shelter', author: 'gh:a', openedAt: '2026-10-01T10:00:00Z', askedAt: '2026-12-09T10:00:00Z' }),
                    pr(2, { place: 'shelter', author: 'gh:b', openedAt: '2026-12-01T10:00:00Z', askedAt: '2026-12-02T10:00:00Z' }),
                    pr(3, { place: 'shelter', author: 'gh:c', openedAt: '2026-11-05T10:00:00Z' }),
                ],
            ),
        );
        assert.deepEqual(
            lay.shelter.map(p => p.num),
            [2, 1, 3],
        );
    });

    it('puts your open PRs without a house on the farm, and the merged ones in the barn', () => {
        const lay = layoutWorld(world([], [pr(1, { mood: 'merged' }), pr(2)]));
        assert.deepEqual(
            lay.farm.map(p => p.num),
            [2],
        );
        assert.equal(lay.farm[0].kennel, null);
        assert.equal(lay.barn?.inside, 1);
    });

    it('lets a merged PR graze at its house, after the open ones, and only sends the houseless to the barn', () => {
        const prs = [
            pr(1, { key: 'CAM-4', mood: 'merged' }),
            pr(2, { key: 'CAM-4', place: 'house' }),
            pr(3, { key: 'CAM-4', place: 'house' }),
            pr(4, { key: 'CAM-5', mood: 'merged' }),
            pr(5, { key: 'CAM-9', mood: 'merged' }),
        ];
        const lay = layoutWorld(world([issue('CAM-4'), issue('CAM-5')], prs));
        assert.deepEqual(
            lay.housePrs.map(p => p.num),
            [2, 3, 4],
        );
        assert.ok(lay.housePrs[2].kennel);
        assert.deepEqual(lay.farm, []);
        assert.equal(lay.barn?.inside, 2);
    });

    it('keeps the kennel of the last house in a row inside the plot, clear of the hedge', () => {
        const keys = Array.from({ length: HOUSES_PER_ROW }, (_, i) => `CAM-${i + 1}`);
        const lay = layoutWorld(
            world(
                keys.map(key => issue(key)),
                [pr(1, { key: keys.at(-1)! })],
            ),
        );
        const village = lay.villages[0]!;
        const kennel = lay.housePrs[0]!.kennel!;
        const hedge = (village.vx + PLOT_W) * T - 6;
        assert.ok(kennel.x + 14 <= hedge, `kennel ends at ${kennel.x + 14}, hedge starts at ${hedge}`);
        assert.equal(kennel.x, lay.housePrs[0]!.house!.hx + KENNEL_X);
    });

    it('gives a PR at its house a kennel of its own', () => {
        const lay = layoutWorld(world([issue('CAM-4')], [pr(1, { key: 'CAM-4' }), pr(2, { key: 'CAM-4' })]));
        const [a, b] = lay.housePrs;
        assert.ok(a.kennel && b.kennel);
        assert.notDeepEqual(a.kennel, b.kennel);
    });

    it('puts your private projects in a village of their own, right after yours, with their PRs', () => {
        const projects: Project[] = [
            { id: 'ticket-village', name: 'Ticket Village', building: 'windmill', repo: 'me/ticket-village', with: [], live: null },
            { id: 'mtg-oracle', name: 'MTG-Oracle', building: 'workshop', repo: 'friend/MTG-Oracle', with: ['Robin'], live: null },
        ];
        const lay = layoutWorld(
            world(
                [issue('CAM-1'), issue('CAM-2', { owner: 'acc-1', ownerName: 'Sam' })],
                [pr(5, { place: 'house', project: 'mtg-oracle', key: 'CAM-1' })],
                projects,
            ),
        );
        assert.deepEqual(
            lay.villages.slice(0, 3).map(v => v.id),
            ['me', 'private', 'acc-1'],
        );
        assert.deepEqual(
            lay.projectHouses.map(p => p.id),
            ['mtg-oracle', 'ticket-village'],
        );
        assert.equal(lay.housePrs[0]?.house, lay.projectHouses[0]);
    });

    it('makes a village as many streets deep as its houses need, so all of them fit', () => {
        const many = Array.from({ length: 20 }, (_, n) => issue(`CAM-${n + 1}`));
        const lay = layoutWorld(world(many));
        const mine = lay.villages.find(v => v.id === 'me');
        assert.equal(mine?.streets, 4);
        assert.equal(mine?.hidden, 0);
        assert.equal(lay.houses.filter(h => h.village === mine).length, 20);
        const rows = new Set(lay.houses.map(h => h.hy));
        assert.equal(rows.size, 4);
    });

    it('gives the private village one street that grows with your projects', () => {
        const project = (n: number): Project => ({
            id: `p${n}`,
            name: `P${n}`,
            building: 'workshop',
            repo: `me/p${n}`,
            with: [],
            live: null,
        });
        const one = layoutWorld(world([issue('CAM-1')], [], [project(1)]));
        assert.equal(one.villages.find(v => v.id === 'private')?.streets, 1);
        const seven = layoutWorld(
            world(
                [issue('CAM-1')],
                [],
                Array.from({ length: 7 }, (_, n) => project(n)),
            ),
        );
        assert.equal(seven.villages.find(v => v.id === 'private')?.streets, 2);
    });

    it('keeps the shelter, the square and the farm in the second row', () => {
        const colleagues = Array.from({ length: 8 }, (_, n) => issue(`CAM-${n + 1}`, { owner: `acc-${n}` }));
        const lay = layoutWorld(world([issue('CAM-100'), ...colleagues]));
        const top = Math.min(...lay.villages.map(v => v.vy));
        assert.ok(lay.villages.filter(v => v.vy === top).length === 3);
        for (const pen of PENS) assert.ok(pen.vy > top && lay.villages.some(v => v.vy > pen.vy));
    });

    it('builds a flat for every epic with a story in the village, its floors done first from the bottom', () => {
        const epic = { key: 'CAM-8815', name: 'Tag-a-lot' };
        const lay = layoutWorld(
            world([
                issue('CAM-3', { epic, status: 'todo' }),
                issue('CAM-1', { epic, status: 'progress' }),
                issue('CAM-2', { epic, status: 'done', owner: 'acc-1' }),
                issue('CAM-9', { epic: { key: 'CAM-7000', name: 'Gone' }, status: 'done', owner: 'acc-1' }),
            ]),
        );
        assert.deepEqual(
            lay.flats.map(f => f.key),
            ['CAM-8815'],
        );
        const flat = lay.flats[0]!;
        assert.deepEqual(
            flat.floors.map(f => f.key),
            ['CAM-2', 'CAM-1', 'CAM-3'],
        );
        assert.equal(flat.done, 1);
        assert.equal(flat.total, 3);
        const mine = lay.villages.find(v => v.owner === 'me')!;
        assert.ok(flat.hy > mine.vy * T, 'the district lies below your village');
    });

    it('keeps the work going on when an epic has more stories than floors', () => {
        const epic = { key: 'CAM-1', name: 'Big' };
        const done = Array.from({ length: 9 }, (_, n) => issue(`CAM-${n + 10}`, { epic, status: 'done' }));
        const lay = layoutWorld(world([...done, issue('CAM-50', { epic, status: 'progress' })]));
        const flat = lay.flats[0]!;
        assert.equal(flat.floors.length, 8);
        assert.equal(flat.hidden, 2);
        assert.equal(flat.floors.at(-1)?.key, 'CAM-50');
    });

    it('gives flats looks of their own that stay the same', () => {
        const looks = ['CAM-1', 'CAM-2', 'CAM-3', 'CAM-4', 'CAM-5', 'CAM-6'].map(key => JSON.stringify(flatLook(key)));
        assert.ok(new Set(looks).size > 3);
        assert.equal(JSON.stringify(flatLook('CAM-1')), looks[0]);
    });

    it('redraws the ground when a village gets another street, also when its row does not get deeper', () => {
        const colleague = Array.from({ length: 30 }, (_, n) => issue(`CAM-${n + 100}`, { owner: 'acc-1' }));
        const mine = (count: number): Issue[] => Array.from({ length: count }, (_, n) => issue(`CAM-${n + 1}`));
        layoutWorld(world([...mine(24), ...colleague]));
        const before = mapShape();
        layoutWorld(world([...mine(25), ...colleague]));
        assert.notEqual(mapShape(), before);
    });

    it('parks a moving van at a house with the deploy label until its pull request is merged', () => {
        const ready = issue('CAM-1', { deploy: true, status: 'review' });
        assert.equal(movingOut(ready, []), true);
        assert.equal(movingOut(ready, [pr(1, { key: 'CAM-1', mood: 'hungry' })]), true);
        assert.equal(movingOut(ready, [pr(1, { key: 'CAM-1', mood: 'merged' })]), false);
        assert.equal(movingOut({ ...ready, status: 'staging' }, []), false);
        // On Staging before the merge: the van waits while its pull request is open.
        assert.equal(movingOut({ ...ready, status: 'staging' }, [pr(1, { key: 'CAM-1', mood: 'asleep' })]), true);
        assert.equal(movingOut({ ...ready, status: 'staging' }, [pr(1, { key: 'CAM-1', mood: 'merged' })]), false);
        assert.equal(movingOut({ ...ready, status: 'done' }, [pr(1, { key: 'CAM-1', mood: 'asleep' })]), false);
        assert.equal(movingOut(issue('CAM-2'), []), false);
        const lay = layoutWorld(world([ready, issue('CAM-2')]));
        assert.deepEqual(
            lay.moving.map(h => h.key),
            ['CAM-1'],
        );
    });

    it('puts the merged animals without a house in the barn, and lists all you merged there', () => {
        const lay = layoutWorld(
            world(
                [issue('CAM-1')],
                [
                    pr(1, { key: 'CAM-1', mood: 'merged', mergedAt: '2026-12-01T10:00:00Z' }),
                    pr(2, { key: 'CAM-404', mood: 'merged', mergedAt: '2026-12-02T10:00:00Z' }),
                    pr(3, { key: 'CAM-405', mood: 'hungry' }),
                ],
            ),
        );
        assert.deepEqual(
            lay.farm.map(p => p.num),
            [3],
        );
        assert.deepEqual(
            lay.barn?.merged.map(p => p.num),
            [2, 1],
        );
        assert.equal(lay.barn?.inside, 1);
        assert.deepEqual(
            lay.housePrs.map(p => p.num),
            [1],
        );
    });

    it('has no private village without projects', () => {
        assert.ok(!layoutWorld(world([issue('CAM-1')])).villages.some(v => v.id === 'private'));
    });

    it('puts the clock tower in the middle of the village square', () => {
        const lay = layoutWorld(world([issue('CAM-1')]));
        assert.ok(lay.tower);
        assert.ok(lay.tower.hx > 0 && lay.tower.hy > 0);
    });

    it('keeps the middle row for the pens and the square, with villages above and below', () => {
        const colleagues = ['a', 'b', 'c', 'd', 'e'].map((owner, i) => issue(`CAM-${i + 10}`, { owner, ownerName: owner }));
        const lay = layoutWorld(world([issue('CAM-1'), ...colleagues]));
        // Six villages need two rows; with the hub that makes three, and the hub is the middle one.
        assert.equal(lay.plotRows, 3);
        assert.deepEqual([...new Set(lay.villages.map(v => v.row))].sort(), [0, 2]);
        assert.ok(lay.tower && lay.tower.hy > lay.villages[0]!.vy * 16 && lay.tower.hy < lay.villages.at(-1)!.vy * 16);
        assert.equal(lay.villages.length, 6);
    });

    it('puts the acc island east of the land, with a booth per issue on acceptance', () => {
        const plain = layoutWorld(world([issue('CAM-1')]));
        assert.deepEqual(plain.booths, []);
        const acc = {
            ok: true,
            error: null,
            booths: [
                {
                    key: 'CAM-1',
                    title: 'One',
                    stage: 'acc' as const,
                    apps: [{ app: 'Website', url: null, deployedAt: 1, health: 'unknown' as const, status: null }],
                },
                {
                    key: 'CAM-2',
                    title: 'Two',
                    stage: 'review' as const,
                    apps: [{ app: 'CAT', url: null, deployedAt: 2, health: 'broken' as const, status: 500 }],
                },
            ],
            storm: false,
            consumers: 2,
            redis: null,
            lastDeployAt: 2,
            vpn: { up: true, via: 'utun5' },
        };
        const lay = layoutWorld({ ...world([issue('CAM-1')]), acc });
        assert.equal(lay.booths.length, 2);
        assert.ok(lay.booths.every(b => b.hx > Math.max(...lay.villages.map(v => v.vx)) * 16));
        assert.deepEqual(lay.accApps, ['CAT', 'Website']);
    });

    it('puts decorations around the square, off the cobbles, and shows the newest when they do not fit', () => {
        const merged = Array.from({ length: 200 }, (_, i) => ({
            key: `CAM-${i + 1}`,
            title: `Issue ${i + 1}`,
            url: 'u',
            doneAt: new Date(Date.UTC(2026, 11, 2) + i * 3600000).toISOString(),
        }));
        const lay = layoutWorld({ ...world([issue('CAM-1')]), decorations: merged, generatedAt: Date.parse('2027-01-15T12:00:00Z') });
        const tower = lay.tower!;
        assert.ok(lay.decorations.length > 15);
        assert.equal(lay.decorations.length + lay.hiddenDecorations, 200);
        assert.equal(lay.decorations.at(-1)?.key, 'CAM-200');
        const spots = new Set(lay.decorations.map(d => `${d.hx},${d.hy}`));
        assert.equal(spots.size, lay.decorations.length);
        // None stands on the tower.
        assert.ok(
            lay.decorations.every(d => d.hx + 16 <= tower.hx || d.hx >= tower.hx + 32 || d.hy + 16 <= tower.hy || d.hy >= tower.hy + 66),
        );
    });

    it('shows only the decorations of this season, of its kinds, and stores the rest', () => {
        const pr = (num: number, doneAt: string) => ({ key: `CAM-${num}`, title: 't', url: 'u', doneAt });
        const lay = layoutWorld({
            ...world([issue('CAM-1')]),
            decorations: [
                pr(1, '2026-10-20T10:00:00Z'),
                pr(2, '2026-11-30T22:00:00Z'),
                pr(3, '2026-12-01T09:00:00Z'),
                pr(4, '2027-01-02T09:00:00Z'),
            ],
            generatedAt: Date.parse('2027-01-15T12:00:00Z'),
        });
        assert.equal(lay.season, 'winter');
        assert.deepEqual(
            lay.decorations.map(d => d.key),
            ['CAM-3', 'CAM-4'],
        );
        assert.equal(lay.storedDecorations, 2);
        assert.equal(lay.hiddenDecorations, 0);
        assert.ok(lay.decorations.every(d => DECORATION_LOOKS.winter.includes(d.look)));
    });

    it('sends reviewers to your house: asked ones, and ones that reviewed in the last two days', () => {
        const now = Date.parse('2026-12-01T12:00:00Z');
        const lay = layoutWorld({
            ...world(
                [issue('CAM-4')],
                [
                    pr(1, {
                        key: 'CAM-4',
                        place: 'house',
                        reviewers: [
                            { login: 'alex', name: 'Alex', state: 'requested', at: null },
                            { login: 'sam', name: 'Sam', state: 'approved', at: '2026-12-01T09:00:00Z' },
                            { login: 'old', name: 'Old', state: 'approved', at: '2026-11-01T09:00:00Z' },
                        ],
                    }),
                    pr(2, {
                        key: 'CAM-4',
                        place: 'house',
                        reviewers: [{ login: 'sam', name: 'Sam', state: 'commented', at: '2026-12-01T10:00:00Z' }],
                    }),
                ],
            ),
            generatedAt: now,
        });
        assert.deepEqual(
            lay.visitors.map(v => [v.login, v.state, v.pr.num]),
            [
                ['alex', 'requested', 1],
                ['sam', 'commented', 2],
            ],
        );
        assert.ok(lay.visitors.every(v => v.hy === lay.houses[0]!.hy + 46));
    });

    it('puts the library and the museum on the square, with no decoration on them', () => {
        const merged = Array.from({ length: 60 }, (_, i) => ({
            key: `CAM-${i}`,
            title: 't',
            url: 'u',
            doneAt: '2026-12-02T00:00:00Z',
        }));
        const lay = layoutWorld({ ...world([issue('CAM-1')]), decorations: merged, generatedAt: Date.parse('2026-12-03T00:00:00Z') });
        const lib = lay.library!;
        assert.ok(lib);
        assert.ok(lay.decorations.every(d => d.hx + 16 <= lib.hx || d.hx >= lib.hx + 48 || d.hy + 16 <= lib.hy || d.hy >= lib.hy + 48));
        const museum = lay.museum!;
        assert.ok(museum);
        assert.ok(museum.hx > lib.hx + 48);
        assert.ok(
            lay.decorations.every(
                d => d.hx + 16 <= museum.hx || d.hx >= museum.hx + 48 || d.hy + 16 <= museum.hy || d.hy >= museum.hy + 48,
            ),
        );
    });

    it('gives booths different looks while there are unused ones, and each issue the same one every time', () => {
        const keys = Array.from({ length: BOOTH_LOOKS.length + 2 }, (_, i) => `CAM-${9700 + i}`);
        const looks = boothLooks(keys);
        assert.equal(new Set(looks.slice(0, BOOTH_LOOKS.length)).size, BOOTH_LOOKS.length);
        assert.deepEqual(boothLooks(keys), looks);
        assert.equal(boothLooks([keys[3]!])[0], boothLooks([keys[3]!, keys[0]!])[0]);
    });

    it('gives every bundle a site hut in the epic district, after the flats', () => {
        const lay = layoutWorld(world([issue('CAM-1')]), [
            { name: 'SprayPay', keys: ['CAM-1', 'CAM-2'] },
            { name: 'Gent', keys: ['CAM-3'] },
        ]);
        assert.deepEqual(
            lay.sites.map(site => [site.kind, site.name, site.keys.length]),
            [
                ['site', 'SprayPay', 2],
                ['site', 'Gent', 1],
            ],
        );
        assert.equal(lay.sites[0]!.hy, lay.sites[1]!.hy);
        assert.ok(lay.sites[1]!.hx > lay.sites[0]!.hx);
        assert.ok(lay.sites[0]!.roadY > lay.sites[0]!.hy);
    });
});

describe('labelFlatsOf', () => {
    it('lists the ordered issues first, the rest by key, and puts the first to do on the lowest open floor', () => {
        const issues = [issue('CAM-3'), issue('CAM-1'), issue('CAM-2', { status: 'done' }), issue('CAM-10')];
        const [flat] = labelFlatsOf([{ label: 'security', issues, order: ['CAM-10', 'CAM-2'] }]);
        assert.equal(flat?.key, labelFlatKey('Security'));
        assert.deepEqual(
            flat?.list?.map(f => f.key),
            ['CAM-10', 'CAM-2', 'CAM-1', 'CAM-3'],
        );
        assert.deepEqual(
            flat?.floors.map(f => f.key),
            ['CAM-2', 'CAM-10', 'CAM-1', 'CAM-3'],
        );
        assert.deepEqual([flat?.done, flat?.total, flat?.hidden], [1, 4, 0]);
    });
    it('keeps the open issues on the floors before the done ones, and skips an empty group', () => {
        const open = Array.from({ length: MAX_FLOORS + 2 }, (_, i) => issue(`CAM-${i + 1}`));
        const flats = labelFlatsOf([
            { label: 'security', issues: [...open, issue('CAM-99', { status: 'done' })], order: [] },
            { label: 'empty', issues: [], order: [] },
        ]);
        assert.equal(flats.length, 1);
        assert.equal(flats[0]?.floors.length, MAX_FLOORS);
        assert.ok(flats[0]?.floors.every(f => f.status !== 'done'));
        assert.equal(flats[0]?.hidden, 3);
    });
});

describe('memorial stones', () => {
    it('puts the newest finished bundles after the huts, as many as fit', () => {
        const finished = Array.from({ length: MAX_MEMORIALS + 2 }, (_, i) => ({
            name: `B${i}`,
            keys: ['CAM-1'],
            finishedAt: '2026-12-21T10:00:00Z',
        }));
        const lay = layoutWorld(world([issue('CAM-4')]), [{ name: 'Open', keys: ['CAM-4'] }], finished);
        assert.deepEqual(
            lay.sites.map(s => [s.name, Boolean(s.finishedAt)]),
            [['Open', false], ...finished.slice(0, MAX_MEMORIALS).map(f => [f.name, true])],
        );
    });
});

describe('the epic district', () => {
    it('lies right below the hub row, above the villages that do not fit in the top row (ADR 0075)', () => {
        const epic = { key: 'CAM-1', name: 'Epic' };
        const people = ['acc-1', 'acc-2', 'acc-3', 'acc-4', 'acc-5'];
        const lay = layoutWorld(world([issue('CAM-2', { epic }), ...people.map((owner, n) => issue(`CAM-${n + 10}`, { owner }))]));
        const flat = lay.flats[0]!;
        const rows = [...new Set(lay.villages.map(v => v.vy))].sort((a, b) => a - b);
        assert.ok(rows.length >= 2);
        assert.ok(flat.hy > rows[0]! * T && flat.hy < rows[1]! * T);
    });
});
