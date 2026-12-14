// Bundles (ADR 0064): issues you put together yourself, by a name you choose. They live in the village only.

/** Bundle name to issue keys. */
export type Bundles = Record<string, string[]>;

export const MAX_NAME = 40;

/** A name as you typed it, with its spaces tidied; null when it is empty or too long. */
export function bundleName(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const name = raw.trim().replace(/\s+/g, ' ');
    return name && name.length <= MAX_NAME ? name : null;
}

/**
 * The bundles with the issue put in or taken out. Names match whatever their case, so "spraypay" finds
 * "SprayPay"; a bundle left without issues is gone.
 */
export function withIssue(bundles: Bundles, name: string, key: string, inside: boolean): Bundles {
    const known = Object.keys(bundles).find(n => n.toLowerCase() === name.toLowerCase());
    const at = known ?? name;
    const keys = (bundles[at] ?? []).filter(k => k !== key);
    if (inside) keys.push(key);
    const next = { ...bundles };
    if (keys.length) next[at] = keys;
    else delete next[at];
    return next;
}
