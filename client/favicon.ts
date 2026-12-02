// The favicon and the tab title: the village's house, with a little lamp when something waits for you,
// so you see it with the village in a tab in the background.

const HOUSE = [
    '................',
    '..........kk....',
    '......kk..kr....',
    '.....krrk.kr....',
    '....krrrrkkr....',
    '...krrrrrrrk....',
    '..krrrrrrrrrk...',
    '.kRRRRRRRRRRRk..',
    'kkkkkkkkkkkkkkk.',
    '.kccccccccccck..',
    '.kcyyckddkcyyck.',
    '.kcyyckddkcyyck.',
    '.kccccdddkccck..',
    '.kccccddddccck..',
    'gggggggggggggggg',
    'GGGGGGGGGGGGGGGG',
];
const LAMP = ['..kkk..', '.kfffk.', 'kfwfffk', 'kfffffk', 'kfffffk', '.kfffk.', '..kkk..'];
const COLORS: Record<string, string> = {
    k: '#2a2233',
    r: '#c0573e',
    R: '#8f3b2a',
    c: '#f1e2bd',
    y: '#ffd77a',
    d: '#6b4128',
    g: '#7bb35a',
    G: '#4f8a38',
    w: '#ffffff',
};

/** What the lamp on the favicon tells, most urgent first. */
export type Signal = 'waiting' | 'standup' | 'mail' | null;
const LAMP_COLOR: Record<Exclude<Signal, null>, string> = { waiting: '#ff8a4a', standup: '#f0c040', mail: '#e0412b' };

const rects = (rows: readonly string[], ox: number, oy: number, colors: Record<string, string>): string =>
    rows
        .flatMap((row, y) =>
            [...row].flatMap((ch, x) =>
                colors[ch] ? [`<rect x="${ox + x}" y="${oy + y}" width="1" height="1" fill="${colors[ch]}"/>`] : [],
            ),
        )
        .join('');

/** The favicon as SVG: the house, and a lamp in the top right corner for a signal. */
export function faviconSvg(signal: Signal): string {
    const lamp = signal ? rects(LAMP, 9, 0, { ...COLORS, f: LAMP_COLOR[signal] }) : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${rects(HOUSE, 0, 0, COLORS)}${lamp}</svg>`;
}

let shown: string | null = null;

/** Updates the favicon and the tab title; only touches the page when something changed. */
export function showInTab(signal: Signal, waiting: number): void {
    const key = `${signal}:${waiting}`;
    if (key === shown) return;
    shown = key;
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
    }
    link.type = 'image/svg+xml';
    link.href = `data:image/svg+xml,${encodeURIComponent(faviconSvg(signal))}`;
    document.title = waiting ? `(${waiting}) Ticket Village` : 'Ticket Village';
}
