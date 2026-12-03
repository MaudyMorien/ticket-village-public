/**
 * How full a helper's memory is, drawn as the backpack it carries (ADR 0030). Every step a helper takes reads
 * its whole context again: the fuller it is, the slower and more costly each step, and the sooner Claude Code
 * squeezes it. A full backpack is the moment to start a fresh helper.
 */
export type Backpack = 'none' | 'light' | 'heavy' | 'full';

/** From this share of the context window on, the backpack is light, heavy and full. */
export const BACKPACK_STEPS: readonly [Backpack, number][] = [
    ['full', 0.75],
    ['heavy', 0.5],
    ['light', 0.25],
];

export interface HelperMemory {
    /** Tokens in the context at the last answer. */
    used: number;
    /** The context window it is measured against. */
    window: number;
    backpack: Backpack;
}

/** The memory of a helper, or null when nothing was measured yet. */
export function memoryOf(used: number | null | undefined, window: number): HelperMemory | null {
    if (!used || used <= 0 || window <= 0) return null;
    const share = used / window;
    const backpack = BACKPACK_STEPS.find(([, from]) => share >= from)?.[0] ?? 'none';
    return { used, window, backpack };
}
