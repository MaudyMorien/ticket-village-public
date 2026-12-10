/**
 * A waiting helper waves now and then to get your attention, more often the longer it waits: every eight
 * seconds at first, every five after a minute, every three after five minutes. It waves for about a second,
 * each helper at its own moment. Undefined while it does not wave, else the frame of the wave.
 */
export function waveFrame(helper: { id: string; session: { updatedAt: number } }, t: number, now = Date.now()): number | undefined {
    const waited = now - helper.session.updatedAt;
    const every = waited > 5 * 60_000 ? 3 : waited > 60_000 ? 5 : 8;
    let offset = 0;
    for (const ch of helper.id) offset = (offset * 31 + ch.charCodeAt(0)) % 997;
    const at = (t + offset / 97) % every;
    return at < 1.2 ? Math.floor(at * 4) % 2 : undefined;
}
