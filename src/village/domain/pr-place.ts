import type { PullRequest } from '../../review/domain/pull-request.js';

/**
 * Where a pull request animal is: yours at their house, other people's in the shelter, or leaving the shelter.
 * The page sends yours without a house on the map to the farm (ADR 0029).
 */
export type PrPlace = 'house' | 'shelter' | 'leaving';

/** How long an animal you approved is seen leaving the shelter, before it is gone for good. */
export const LEAVING_FOR = 24 * 3600 * 1000;

/**
 * Where a pull request lives in the village, from its relation to you (ADR 0024, ADR 0029):
 * - yours, open or merged this sprint: at its house; on the farm when its house is not on the map (the page
 *   decides that). Merged before the sprint started: gone;
 * - someone else's that waits for your review, or that you reviewed without approving: in the shelter;
 * - someone else's you approved: leaving the shelter, for a day; then gone.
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
            return sprintStart !== null && merged < sprintStart ? null : 'house';
        }
    }
}
