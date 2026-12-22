// Pixel icons for buttons and chips, drawn from little 9 by 9 maps so they match the village.

const PALETTE: Record<string, string> = {
    // Outlines follow the text colour, so they show on light and dark buttons.
    k: 'currentColor',
    d: '#2a2233',
    w: '#ffffff',
    c: '#f4efe2',
    y: '#f0c040',
    o: '#e08a1e',
    b: '#9a663c',
    g: '#4b9a46',
    r: '#d23b2b',
    u: '#7b94c8',
    p: '#e8a8a8',
    s: '#9aa0ab',
};

const MAPS = {
    bell: ['....y....', '...yyy...', '..yyyyy..', '..yyyyy..', '..yyyyy..', '.yyyyyyy.', 'kkkkkkkkk', '....k....', '.........'],
    letter: ['.........', 'kkkkkkkkk', 'kcwwwwwck', 'kwcwwwcwk', 'kwwcwcwwk', 'kwwwcwwwk', 'kwwwwwwwk', 'kkkkkkkkk', '.........'],
    lantern: ['...kkk...', '..kkkkk..', '..kyyyk..', '..kyyyk..', '..kyoyk..', '..kkkkk..', '....k....', '....k....', '...kkk...'],
    paw: ['..b...b..', '.bb...bb.', '....b....', '...bbb...', '.b.....b.', '..bbbbb..', '.bbbbbbb.', '.bbbbbbb.', '..bb.bb..'],
    sheep: ['.........', '..cccc...', '.cccccckk', 'cccccccwk', 'ccccccckk', '.ccccccc.', '..k...k..', '..k...k..', '.........'],
    refresh: ['...kkkk..', '..k....k.', '.k....kkk', '.k.....k.', '.k.......', '.k.....k.', 'kkk....k.', '.k....k..', '..kkkk...'],
    sun: ['....y....', '.y..y..y.', '..yyyyy..', '..yyyyy..', 'yyyyyyyyy', '..yyyyy..', '..yyyyy..', '.y..y..y.', '....y....'],
    dawn: ['....y....', '.y..y..y.', '...yyy...', '.y.yyy.y.', '..yyyyy..', '.yyyyyyy.', 'kkkkkkkkk', '.........', '.........'],
    dusk: ['.........', '.........', '...ooo...', '..ooooo..', '.ooooooo.', 'ppppppppp', 'kkkkkkkkk', '.........', '.........'],
    moon: ['...uuu...', '..uu.....', '.uu......', '.uu......', '.uu......', '.uu......', '.uu....u.', '..uuuuuu.', '...uuuu..'],
    clock: ['..kkkkk..', '.kccccck.', 'kcccdccck', 'kcccdccck', 'kcccddcck', 'kccccccck', '.kccccck.', '..kkkkk..', '.........'],
    soundOn: ['.....k...', '....kk..k', '.kkkkk.k.', '.kkkkk.k.', '.kkkkk.k.', '.kkkkk.k.', '....kk..k', '.....k...', '.........'],
    soundOff: ['.....k...', '....kk...', '.kkkkkr.r', '.kkkkk.r.', '.kkkkkr.r', '.kkkkk...', '....kk...', '.....k...', '.........'],
    musicOn: ['....kkkkk', '....kkkkk', '....k...k', '....k...k', '....k...k', '..kkk.kkk', '.kkkkkkkk', '.kkk.kkk.', '.........'],
    musicOff: ['....kkkkk', '....kkkkk', '....k...k', 'r...k...k', '.r..k...k', '..rkk.kkk', '.kkrkkkkk', '.kkkrkkk.', '.....r...'],
    bird: ['.........', '....bbb..', '...bbdbyy', '..bbbbb..', 'bbbbbbb..', '.bbbbbb..', '..k..k...', '..k..k...', '.........'],
    birdOff: ['.........', '....bbb..', '...bbdbyy', 'r.bbbbb..', 'brbbbbb..', '.brbbbb..', '..r..k...', '..kr.k...', '....r....'],
    terminal: ['kkkkkkkkk', 'k.......k', 'k.g.....k', 'k..g....k', 'k.g..gg.k', 'k.......k', 'kkkkkkkkk', '.........', '.........'],
    house: ['....r....', '...rrr...', '..rrrrr..', '.rrrrrrr.', '..ccccc..', '..cbcuc..', '..cbcuc..', '..cbccc..', '.........'],
    check: ['.........', '........g', '.......gg', '......gg.', 'g....gg..', 'gg..gg...', '.gggg....', '..gg.....', '.........'],
    legend: ['.........', 'r.kkkkkk.', '.........', 'g.kkkkkk.', '.........', 'u.kkkkkk.', '.........', 'y.kkkkkk.', '.........'],
    planet: ['.........', '...uuu...', '..uuuuu.y', '.uuuuuyy.', '.uuuyyuu.', '.yyuuuuu.', 'y.uuuuu..', '...uuu...', '.........'],
    warning: ['....r....', '...rrr...', '...rwr...', '..rrwrr..', '..rrwrr..', '.rrrrrrr.', '.rrrwrrr.', 'rrrrrrrrr', '.........'],
} as const;

export type IconName = keyof typeof MAPS;

/** An icon as inline SVG: one rectangle per run of pixels, kept sharp at any size. */
export function icon(name: IconName, size = 18): string {
    const rows = MAPS[name];
    const rects: string[] = [];
    rows.forEach((row, y) => {
        let x = 0;
        while (x < row.length) {
            const ch = row[x] ?? '.';
            let run = 1;
            while (row[x + run] === ch) run++;
            const fill = PALETTE[ch];
            if (fill) rects.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${fill}"/>`);
            x += run;
        }
    });
    return `<svg class="pi" viewBox="0 0 9 9" width="${size}" height="${size}" shape-rendering="crispEdges" aria-hidden="true">${rects.join('')}</svg>`;
}

/** Puts an icon in front of an element's text; the text itself is set elsewhere. */
export function withIcon(el: HTMLElement, name: IconName, text: string): void {
    el.innerHTML = `${icon(name)}<span>${text}</span>`;
}

/** A button with only an icon; what it is and does shows when you hover over it, and screen readers read it. */
export function iconOnly(el: HTMLElement, name: IconName, label: string): void {
    el.innerHTML = icon(name);
    el.title = label;
    el.setAttribute('aria-label', label);
    el.classList.add('icon-only');
}
