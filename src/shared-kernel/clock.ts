/** The current time, as a port, so use cases that look back in time can be tested. */
export interface Clock {
    now(): number;
}

export const systemClock: Clock = { now: () => Date.now() };
