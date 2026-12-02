import type { Relation } from './pull-request.js';

/** The state of a pull request. Drawn as the animal's mood. */
export type Health = 'waiting' | 'ciFailing' | 'conflict' | 'changesRequested' | 'approved' | 'merged';

export type CheckOutcome = 'passed' | 'failed' | 'pending';

/** What the code host tells about an open pull request. */
export interface ReviewSignals {
    checks: CheckOutcome[];
    conflicting: boolean;
    decision: 'approved' | 'changesRequested' | null;
}

export const NO_SIGNALS: ReviewSignals = { checks: [], conflicting: false, decision: null };

/**
 * The health of a pull request, most urgent first: failing CI, then a conflict, then the review.
 * A pull request someone asked you to review waits for you, whatever else is going on with it.
 */
export function healthOf(relation: Relation, signals: ReviewSignals): Health {
    if (relation === 'recentlyMerged') {
        return 'merged';
    }
    if (relation === 'reviewRequested' || relation === 'reviewedByMe') {
        return 'waiting';
    }
    if (signals.checks.includes('failed')) {
        return 'ciFailing';
    }
    if (signals.conflicting) {
        return 'conflict';
    }
    if (signals.decision === 'changesRequested') {
        return 'changesRequested';
    }
    if (signals.decision === 'approved') {
        return 'approved';
    }
    return 'waiting';
}
