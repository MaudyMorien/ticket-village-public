// Counting in workdays: the village's reminders wait for working days, not for the weekend.

/** Whole workdays (Monday to Friday) from one moment to another, in local time; 0 when `to` comes first. */
export function workdaysBetween(from: Date, to: Date): number {
    const day = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    let count = 0;
    for (let d = day(from); d < day(to); d.setDate(d.getDate() + 1)) {
        const weekday = d.getDay();
        if (weekday !== 0 && weekday !== 6) count++;
    }
    return count;
}
