import { findIssueKeys, type IssueKey } from '../../shared-kernel/issue-key.js';

/** Port: the order to take a label's work items in, per label (ADR 0073). */
export interface LabelOrderStore {
    all(): Record<string, IssueKey[]>;
    save(orders: Record<string, IssueKey[]>): void;
}

export const MAX_ORDERED = 200;

/**
 * A helper sets the order of a label group once you agreed with it (ADR 0073): the keys first to last. An
 * empty list forgets the order.
 */
export class OrderLabelGroup {
    private readonly store: LabelOrderStore;
    private readonly labels: string[];

    constructor(store: LabelOrderStore, labels: string[]) {
        this.store = store;
        this.labels = labels;
    }

    execute(label: string, keys: string[]): IssueKey[] {
        const known = this.labels.find(l => l.toLowerCase() === label.toLowerCase());
        if (!known) throw new RangeError(`The village follows no label ${label}; add it to JIRA_LABEL_GROUPS.`);
        const order = findIssueKeys(keys.join(' ').toUpperCase());
        if (order.length > MAX_ORDERED) throw new RangeError(`At most ${MAX_ORDERED} issues in an order.`);
        const orders = this.store.all();
        if (order.length) orders[known] = order;
        else delete orders[known];
        this.store.save(orders);
        return order;
    }
}
