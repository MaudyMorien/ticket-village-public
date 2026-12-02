// What a terminal answers on its own when a program asks about it: device attributes, mode reports,
// the cursor position, colours, its version. xterm.js sends such answers as if you typed them.

// DA1 and DA2 (ESC [ ? 1 ; 2 c, ESC [ > 0 ; 276 ; 0 c), DECRQM (ESC [ ? 2026 ; 0 $ y), the cursor
// position (ESC [ 12 ; 40 R), OSC colour answers and DCS answers such as the version.
const ESC = String.fromCharCode(27);
const BEL = String.fromCharCode(7);
const REPORTS = new RegExp(
    [
        `${ESC}\\[[?>=]?[\\d;]*c`,
        `${ESC}\\[\\??[\\d;]*\\$y`,
        `${ESC}\\[\\d+;\\d+R`,
        `${ESC}\\][^${BEL}${ESC}]*(?:${BEL}|${ESC}\\\\)`,
        `${ESC}P[^${ESC}]*${ESC}\\\\`,
    ].join('|'),
    'g',
);

/**
 * Leaves out the terminal's own answers. While old output is replayed the questions in it are old too:
 * tmux asked them when it attached, long ago, and an answer now would land in the helper as typed text.
 */
export const withoutReports = (data: string): string => data.replace(REPORTS, '');
