// Which houses the postman goes to (ADR 0042): a plain function, so it can be tested without a page.
import type { House } from './layout.js';

/** The houses with letters the postman has yet to bring, in the order he goes. */
/** Only mailboxes you see: your own houses, and someone else's where a letter mentions you. */
export function toDeliver(houses: House[], delivered: ReadonlySet<string>): House[] {
    return houses.filter(
        house => (house.owner === 'me' || house.mail.some(l => l.mentionsYou)) && house.mail.some(l => !delivered.has(l.id)),
    );
}
