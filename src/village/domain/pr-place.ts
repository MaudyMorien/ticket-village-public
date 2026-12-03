import type { PullRequest } from '../../review/domain/pull-request.js';

/** Where a pull request animal is: at its house, in the shelter, leaving the shelter, or on the farm. */
export type PrPlace = 'house' | 'shelter' | 'leaving' | 'farm';

/** How long an animal you approved is seen leaving the shelter, before it is gone for good. */
export const LEAVING_FOR = 24 * 3600 * 1000;

/**
 * Where a pull request lives in the village, from its relation to you (ADR 0024):
 * - yours, open: at its house, or as a stray at the farm when it has none (the page decides that);
 * - someone else's that waits for your review, or that you reviewed without approving: in the shelter;
 * - someone else's you approved: leaving the shelter, for a day; then gone;
 * - yours, merged this sprint: on the farm, which the page shows at its house when that is in the village
 *   (ADR 0028). Merged before the sprint started: gone.
 * Null means: not in the village.
 */
export function placeOf(
    pr: Pick<PullRequest, 'relation' | 'myReview' | 'mergedAt'>,
    sprintStart: number | null,
    now: number,
): PrPlace | null {
    switch (pr.relation) {
        case 'mine':
            return 'house';
        case 'reviewRequested':
            return 'shelter';
        case 'reviewedByMe': {
            if (pr.myReview?.state !== 'approved') return 'shelter';
            const at = pr.myReview.at ? Date.parse(pr.myReview.at) : NaN;
            return now - at < LEAVING_FOR ? 'leaving' : null;
        }
        case 'recentlyMerged': {
            const merged = pr.mergedAt ? Date.parse(pr.mergedAt) : NaN;
            return sprintStart !== null && merged < sprintStart ? null : 'farm';
        }
    }
}
