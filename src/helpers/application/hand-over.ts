import type { Clock } from '../../shared-kernel/clock.js';
import { memoryOf } from '../domain/backpack.js';
import type { HelperSession } from '../domain/helper-session.js';
import { HelperRequestError, type HelperRuntime, type SessionStore, type TerminalSize } from './ports.js';
import type { HelperStarter } from './start-queue.js';

export interface HandOverSettings {
    /** Where a helper starts when its predecessor's folder is not known. */
    cwd: string;
    /** The tokens a helper's model can hold, to see when a backpack is full. */
    contextWindow: number;
    /** Hand over by itself when a helper with a heavy or full backpack finishes its turn. */
    auto: boolean;
}

/** What the old helper is asked, typed into its terminal. Short, so the new one gets all of it. */
export const HANDOVER_PROMPT =
    'Your memory is getting full, so a fresh helper will take over this work. Write a handover for it in at most ' +
    '150 words: what is done, what is still open, the branch and the files that matter, and the next step. ' +
    'Do not change anything else now.';

/** A helper that does not finish its handover within this time is left alone. */
export const HANDOVER_GIVES_UP = 20 * 60_000;

const SIZE: TerminalSize = { cols: 120, rows: 40 };

/** The first message of the new helper: the old one's first message, and its handover. */
export function takeOverPrompt(old: Pick<HelperSession, 'firstPrompt' | 'lastMessage'>): string {
    return [
        old.firstPrompt,
        'You take over from a previous helper on this work, whose memory was full. Its handover:',
        old.lastMessage,
        'Look at the current state of the branch and carry on from there.',
    ]
        .filter(Boolean)
        .join('\n\n');
}

/**
 * Hands a helper's work over to a fresh one (ADR 0031): the old helper writes a handover in its own terminal,
 * and when its turn is done a new helper starts on the same work, in the same folder, with that handover; then
 * the old terminal ends. With `auto`, a helper whose backpack is heavy does this by itself when it finishes a
 * turn, never in the middle of one and never while it asks you something.
 *
 * Only helpers in village terminals: the village cannot type into or end a session in the Claude app. What is
 * pending lives in memory: a restart of the village forgets it, and the old helper simply stays.
 */
export class HandOver {
    private readonly store: SessionStore;
    private readonly runtime: HelperRuntime;
    private readonly starter: HelperStarter;
    private readonly end: (terminalId: string) => void;
    private readonly settings: HandOverSettings;
    private readonly clock: Clock;
    /** Sessions asked for a handover, with when. */
    private readonly pending = new Map<string, number>();
    /** Sessions that handed over, or were asked to: auto does not ask them again. */
    private readonly asked = new Set<string>();

    constructor(
        store: SessionStore,
        runtime: HelperRuntime,
        starter: HelperStarter,
        end: (terminalId: string) => void,
        settings: HandOverSettings,
        clock: Clock,
    ) {
        this.store = store;
        this.runtime = runtime;
        this.starter = starter;
        this.end = end;
        this.settings = settings;
        this.clock = clock;
    }

    /** Whether helpers hand over by themselves. */
    get auto(): boolean {
        return this.settings.auto;
    }

    /** The sessions writing a handover now. */
    writing(): string[] {
        return [...this.pending.keys()];
    }

    /** Asks a helper for its handover; the fresh helper starts when it is written (see `tick`). */
    async request(sessionId: string): Promise<void> {
        const session = this.store.running().find(s => s.id === sessionId);
        if (!session) throw new HelperRequestError('notFound', 'That helper is not running.');
        if (!session.key && !session.project) {
            throw new HelperRequestError('invalid', 'That helper has no issue or project to hand over.');
        }
        if (!this.inVillage(session)) {
            throw new HelperRequestError('invalid', 'That helper does not run in a village terminal; start a fresh one yourself.');
        }
        if (this.pending.has(sessionId)) throw new HelperRequestError('invalid', 'That helper is already writing its handover.');
        // Marked before typing, so the next tick does not ask again while the keys go in.
        this.pending.set(sessionId, this.clock.now());
        this.asked.add(sessionId);
        try {
            await this.runtime.type(session.terminalId!, HANDOVER_PROMPT);
        } catch (err) {
            this.pending.delete(sessionId);
            throw err;
        }
    }

    /** Called every few seconds: starts the fresh helpers whose handover is written, and asks heavy ones by itself. */
    tick(): void {
        const now = this.clock.now();
        for (const [id, at] of this.pending) {
            const session = this.store.find(id);
            if (!session || session.endedAt || now - at > HANDOVER_GIVES_UP) {
                this.pending.delete(id);
                continue;
            }
            // Its turn after the request is done: it said something since, and works no more.
            if (session.state === 'working' || session.updatedAt <= at || !session.lastMessage) continue;
            this.pending.delete(id);
            this.takeOver(session);
        }
        if (!this.settings.auto) return;
        for (const session of this.store.running()) {
            if (this.asked.has(session.id) || session.state !== 'idle' || !(session.key || session.project)) continue;
            const backpack = memoryOf(session.context, this.settings.contextWindow)?.backpack;
            if ((backpack !== 'heavy' && backpack !== 'full') || !this.inVillage(session)) continue;
            this.request(session.id).catch(() => {
                // It ended or its terminal went in the meantime; nothing to hand over.
            });
        }
    }

    private takeOver(old: HelperSession): void {
        this.starter.start({
            key: old.project ? null : old.key,
            project: old.project,
            title: `${old.project ?? old.key ?? 'Helper'} ⇢`,
            cwd: old.cwd || this.settings.cwd,
            prompt: takeOverPrompt(old),
            resume: null,
            worktree: null,
            size: SIZE,
        });
        if (old.terminalId) this.end(old.terminalId);
    }

    private inVillage(session: HelperSession): boolean {
        return !!session.terminalId && this.runtime.list().some(t => t.id === session.terminalId && t.alive);
    }
}
