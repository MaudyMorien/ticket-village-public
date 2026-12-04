// The postman: a new Jira comment is not just a flag on the mailbox, someone brings it (ADR 0042). He walks from
// the crossroads to each house with new mail, and the flag goes up when he gets there.
import type { House } from './layout.js';
import { crossroads } from './map.js';
import { toDeliver } from './mail-round.js';
import { prefs, reduceMotion, st, unreadMail } from './state.js';

/** The letters brought so far, by id; kept in the browser like the read marks. */
const KEY = 'mailDelivered';
const KEEP = 500;

export interface Postman {
    x: number;
    y: number;
    path: [number, number][];
    /** The house he is on his way to, and whether he is there. */
    to: House | null;
    /** The houses still to go to after this one. */
    rounds: House[];
}

let postman: Postman | null = null;
let delivered: Set<string> | null = null;

const remember = (): void => prefs.set(KEY, [...(delivered ?? [])].slice(-KEEP));

/** Letters at a house that he has not brought yet: the mailbox does not count them until he has. */
export function undelivered(house: House): number {
    if (!delivered) return 0;
    return unreadMail(house).filter(letter => !delivered?.has(letter.id)).length;
}

/** The way from the crossroads to a house's mailbox, and back. */
function routeTo(house: House): [number, number][] {
    const start = crossroads();
    const [mx, my] = [house.hx + 4, house.hy + 44];
    return [
        [start.x, house.roadY],
        [house.gateX, house.roadY],
        [house.gateX, house.pathY],
        [mx, house.pathY],
        [mx, my],
    ];
}

/** After the world loaded: sends him out with what came in. The very first time, all the mail counts as brought. */
export function syncPostman(): void {
    const houses = st.lay?.houses ?? [];
    if (!delivered) {
        const known = prefs.get<string[] | null>(KEY, null);
        delivered = new Set(known ?? houses.flatMap(h => h.mail.map(l => l.id)));
        if (!known) remember();
    }
    const due = toDeliver(houses, delivered);
    if (reduceMotion) {
        for (const house of due) for (const letter of house.mail) delivered.add(letter.id);
        remember();
        return;
    }
    if (!due.length) return;
    if (!postman) {
        const start = crossroads();
        postman = { x: start.x, y: start.y, path: [], to: null, rounds: [] };
    }
    const planned = new Set([postman.to?.key, ...postman.rounds.map(h => h.key)]);
    postman.rounds.push(...due.filter(house => !planned.has(house.key)));
}

const SPEED = 50; // map pixels per second: a bit quicker than the helpers, he has a round to do

/** Moves him along; at a mailbox the letters count as brought and he goes on to the next, or back and away. */
export function updatePostman(dt: number): void {
    if (!postman) return;
    if (!postman.path.length) {
        if (postman.to) {
            // At the mailbox: the letters are in, the flag goes up. Back to the road, and to the next house or away.
            for (const letter of postman.to.mail) delivered?.add(letter.id);
            remember();
            postman.path = routeTo(postman.to).reverse().slice(1);
            postman.to = null;
            if (!postman.rounds.length) postman.path.push([crossroads().x, crossroads().y]);
            return;
        }
        const next = postman.rounds.shift();
        if (!next) {
            // Back at the crossroads with an empty bag.
            postman = null;
            return;
        }
        // The house may have moved since he set out; take it as it stands now.
        postman.to = st.lay?.houses.find(h => h.key === next.key) ?? next;
        postman.path = routeTo(postman.to);
        return;
    }
    let move = SPEED * dt;
    while (move > 0 && postman.path.length) {
        const [tx, ty] = postman.path[0] ?? [postman.x, postman.y];
        const d = Math.hypot(tx - postman.x, ty - postman.y);
        if (d <= move) {
            postman.x = tx;
            postman.y = ty;
            postman.path.shift();
            move -= d;
        } else {
            postman.x += ((tx - postman.x) / d) * move;
            postman.y += ((ty - postman.y) / d) * move;
            move = 0;
        }
    }
}

/** Where he is and whether he walks, for drawing; null when he is not out. */
export const postmanNow = (): { x: number; y: number; walking: boolean; carrying: boolean } | null =>
    postman ? { x: postman.x, y: postman.y, walking: postman.path.length > 0, carrying: !!postman.to || postman.rounds.length > 0 } : null;
