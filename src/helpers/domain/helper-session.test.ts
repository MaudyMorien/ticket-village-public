import assert from 'node:assert/strict';
import { findIssueKey } from '../../shared-kernel/issue-key.js';
import { describe, it } from 'node:test';
import type { ProjectId } from '../../shared-kernel/project-id.js';
import {
    asksSomething,
    bundleMark,
    ended,
    findBundle,
    type HelperSession,
    LAB_MARK,
    LIBRARY_MARK,
    labelMark,
    linkIssue,
    nextSession,
} from './helper-session.js';

const base = {
    event: 'SessionStart',
    cwd: '/repo',
    branch: '',
    prompt: '',
    message: '',
    lastMessage: '',
    terminalId: null,
    project: null,
    now: 1000,
};

describe('linkIssue', () => {
    it('takes the key from the first message over the branch', () => {
        assert.deepEqual(linkIssue(null, 'Pak CAM-9052 op', 'feature/CAM-9670'), { key: 'CAM-9052', keySource: 'prompt' });
    });
    it('falls back to the branch when the first message has no key', () => {
        assert.deepEqual(linkIssue(null, 'kijk even mee', 'feature/CAM-9670'), { key: 'CAM-9670', keySource: 'branch' });
    });
    it('keeps a key from the first message when later messages mention other issues', () => {
        const previous = { key: 'CAM-9052', keySource: 'prompt', firstPrompt: 'Pak CAM-9052 op' } as HelperSession;
        assert.deepEqual(linkIssue(previous, 'kijk ook naar CAM-1', 'feature/CAM-9670'), { key: 'CAM-9052', keySource: 'prompt' });
    });
    it('follows the branch when it was the source and the branch changes', () => {
        const previous = { key: 'CAM-9670', keySource: 'branch', firstPrompt: 'kijk even mee' } as HelperSession;
        assert.deepEqual(linkIssue(previous, '', 'feature/CAM-9777'), { key: 'CAM-9777', keySource: 'branch' });
    });
    it('takes a later key when neither the first message nor the branch had one', () => {
        const previous = { key: null, keySource: null, firstPrompt: 'kijk even mee' } as HelperSession;
        assert.deepEqual(linkIssue(previous, 'het gaat om CAM-12', 'develop'), { key: 'CAM-12', keySource: 'prompt' });
    });
});

describe('linkIssue with a manual link', () => {
    it('keeps a key you chose in the village over the branch', () => {
        const previous = { key: 'CAM-9052', keySource: 'manual', firstPrompt: 'x' } as HelperSession;
        assert.deepEqual(linkIssue(previous, 'Pak CAM-1 op', 'feature/CAM-9670'), { key: 'CAM-9052', keySource: 'manual' });
    });
    it('keeps "no issue" when you unlinked it', () => {
        const previous = { key: null, keySource: 'manual', firstPrompt: '' } as HelperSession;
        assert.deepEqual(linkIssue(previous, '', 'feature/CAM-9670'), { key: null, keySource: 'manual' });
    });
});

describe('nextSession', () => {
    it('is working after a prompt and remembers the first prompt', () => {
        const next = nextSession('s1', {}, { ...base, event: 'UserPromptSubmit', prompt: 'Pak CAM-9052 op' });
        assert.equal(next.state, 'working');
        assert.equal(next.firstPrompt, 'Pak CAM-9052 op');
        assert.equal(next.key, 'CAM-9052');
    });
    it('waits for you after a stop that ends with a question, with the last message', () => {
        const next = nextSession(
            's1',
            { state: 'working', firstPrompt: 'x' },
            { ...base, event: 'Stop', lastMessage: 'Klaar. Zal ik pushen?' },
        );
        assert.equal(next.state, 'waiting');
        assert.equal(next.lastMessage, 'Klaar. Zal ik pushen?');
        assert.equal(next.waitingReason, 'Finished its turn with a question for you.');
    });
    it('is idle after a stop that asks nothing, even with a question earlier on', () => {
        const next = nextSession(
            's1',
            { state: 'working', firstPrompt: 'x' },
            { ...base, event: 'Stop', lastMessage: 'Waarom faalde het? Door de cache.\n\nHet staat op master.' },
        );
        assert.equal(next.state, 'idle');
        assert.equal(next.waitingReason, '');
        assert.equal(next.lastMessage, 'Waarom faalde het? Door de cache.\n\nHet staat op master.');
    });
    it('does not start waiting on the reminder that nothing happened, but keeps waiting on it', () => {
        const reminder = { ...base, event: 'Notification', message: 'Claude is waiting for your input' };
        assert.equal(nextSession('s1', { state: 'idle' }, reminder).state, 'idle');
        assert.equal(
            nextSession('s1', { state: 'waiting', waitingReason: 'Finished its turn with a question for you.' }, reminder).state,
            'waiting',
        );
    });
    it('waits for you on a notification, with its text', () => {
        const next = nextSession(
            's1',
            { state: 'working' },
            { ...base, event: 'Notification', message: 'Claude needs your permission to use Bash' },
        );
        assert.equal(next.state, 'waiting');
        assert.equal(next.waitingReason, 'Claude needs your permission to use Bash');
    });
    it('clears the last message when you answer', () => {
        const next = nextSession(
            's1',
            { state: 'waiting', lastMessage: 'old', firstPrompt: 'x' },
            { ...base, event: 'UserPromptSubmit', prompt: 'ja' },
        );
        assert.equal(next.lastMessage, '');
        assert.equal(next.firstPrompt, 'x');
    });
    it('records the village terminal it runs in', () => {
        assert.equal(nextSession('s1', {}, { ...base, terminalId: 't-1' }).terminalId, 't-1');
    });
});

describe('ended', () => {
    it('keeps the first end time', () => {
        const session = nextSession('s1', {}, base);
        assert.equal(ended(session, 5000).endedAt, 5000);
        assert.equal(ended(ended(session, 5000), 9000).endedAt, 5000);
    });
});

describe('nextSession and pull requests', () => {
    const review = 'Review https://github.com/acme/shop-admin/pull/2677';
    it('links a session to the pull request in its first message, not to the branch it sits on', () => {
        const next = nextSession('s1', {}, { ...base, event: 'UserPromptSubmit', prompt: review, branch: 'feature/CAM-9800' });
        assert.deepEqual(next.pr, { repo: 'acme/shop-admin', num: 2677 });
        assert.equal(next.key, null);
    });
    it('keeps the key named in a pull request task', () => {
        const prompt = 'De CI van https://github.com/acme/shop/pull/12 (CAM-7) faalt.';
        const next = nextSession('s1', {}, { ...base, event: 'UserPromptSubmit', prompt, branch: 'feature/CAM-9800' });
        assert.equal(next.key, 'CAM-7');
        assert.equal(next.pr?.num, 12);
    });
    it('finds the pull request of a session recorded before, from its first message', () => {
        const previous = { key: 'CAM-9800', keySource: 'branch', firstPrompt: review } as Partial<HelperSession>;
        const next = nextSession('s1', previous, { ...base, event: 'Stop', branch: 'feature/CAM-9800' });
        assert.equal(next.pr?.num, 2677);
        assert.equal(next.key, null);
    });
});

describe('nextSession and private projects', () => {
    const VILLAGE = 'ticket-village' as ProjectId;
    it('belongs to the project whose folder it runs in', () => {
        assert.equal(nextSession('s1', {}, { ...base, project: VILLAGE }).project, VILLAGE);
        assert.equal(nextSession('s1', { project: VILLAGE }, base).project, null);
    });
    it('keeps a project you chose, wherever it runs', () => {
        const chosen = { key: null, keySource: 'manual' as const, project: VILLAGE };
        assert.equal(nextSession('s1', chosen, { ...base, cwd: '/elsewhere' }).project, VILLAGE);
        const none = { key: null, keySource: 'manual' as const, project: null };
        assert.equal(nextSession('s1', none, { ...base, project: VILLAGE }).project, null);
    });
});

describe('asksSomething', () => {
    it('looks at the last paragraph only', () => {
        assert.equal(asksSomething('Gedaan.\n\nZal ik committen en pushen?'), true);
        assert.equal(asksSomething('Wat ging er mis? Niets.\n\nHerlaad de pagina.'), false);
        assert.equal(asksSomething('Welke wil je:\n\n- A\n- B?'), true);
        assert.equal(asksSomething(''), false);
    });
});

describe('nextSession and bundles', () => {
    it("is a bundle's foreman by the mark in its first message, and belongs to none of the issues it names", () => {
        const prompt = `${bundleMark('SprayPay')} Read CAM-9670 and CAM-9676.`;
        assert.equal(findBundle(prompt), 'SprayPay');
        assert.equal(findBundle('Pak CAM-1 op'), null);
        const first = nextSession('s1', {}, { ...base, event: 'UserPromptSubmit', prompt, branch: 'feature/CAM-1' });
        assert.deepEqual([first.bundle, first.key], ['SprayPay', null]);
        const later = nextSession('s1', first, { ...base, event: 'Stop', branch: 'feature/CAM-1' });
        assert.deepEqual([later.bundle, later.key], ['SprayPay', null]);
    });
    it('leaves its bundle when you link it by hand', () => {
        const linked = { firstPrompt: `${bundleMark('SprayPay')} Go`, key: null, keySource: 'manual' as const, project: null };
        assert.equal(nextSession('s1', linked, { ...base, event: 'Stop' }).bundle, null);
    });
});

describe('nextSession and the library', () => {
    it('stands at the library by the mark, whatever issue or pull request it names', () => {
        const prompt = `${LIBRARY_MARK} Help me with this: CAM-9856 should be solved after CAM-9017, see https://github.com/o/r/pull/12`;
        const first = nextSession('s1', {}, { ...base, event: 'UserPromptSubmit', prompt, branch: 'feature/CAM-1' });
        assert.deepEqual([first.library, first.key, first.pr], [true, null, null]);
        assert.deepEqual(first.mentions, ['CAM-9856', 'CAM-9017']);
        const later = nextSession('s1', first, { ...base, event: 'UserPromptSubmit', prompt: 'And CAM-2?', branch: 'feature/CAM-1' });
        assert.deepEqual([later.library, later.key], [true, null]);
    });
    it('stands at the library after a start that came before its first message', () => {
        const started = nextSession('s1', {}, { ...base, event: 'SessionStart', prompt: '' });
        assert.equal(started.library, false);
        const next = nextSession('s1', started, { ...base, event: 'UserPromptSubmit', prompt: `${LIBRARY_MARK} About CAM-9856?` });
        assert.deepEqual([next.library, next.key, next.mentions], [true, null, ['CAM-9856']]);
    });
    it('leaves the library when you link it by hand', () => {
        const linked: Partial<HelperSession> = {
            library: true,
            key: findIssueKey('CAM-5'),
            keySource: 'manual',
            firstPrompt: `${LIBRARY_MARK} x`,
        };
        const next = nextSession('s1', linked, { ...base, event: 'Stop', lastMessage: 'Done.' });
        assert.deepEqual([next.library, next.key], [false, 'CAM-5']);
    });
});

describe('nextSession and the laboratory', () => {
    it('stands at the laboratory by the mark, whatever issue it names, until you link it by hand', () => {
        const prompt = `${LAB_MARK} Look into this: why does the export from CAM-9856 stop?`;
        const first = nextSession('s1', {}, { ...base, event: 'UserPromptSubmit', prompt, branch: 'feature/CAM-1' });
        assert.deepEqual([first.lab, first.key, first.library], [true, null, false]);
        const linked = { ...first, key: findIssueKey('CAM-5'), keySource: 'manual' as const };
        assert.deepEqual([nextSession('s1', linked, { ...base, event: 'Stop' }).lab], [false]);
    });
});

describe('nextSession and label groups', () => {
    it("is a label group's foreman by the mark, and belongs to none of the issues it names", () => {
        const started = nextSession('s1', {}, { ...base, event: 'SessionStart', prompt: '' });
        const next = nextSession('s1', started, {
            ...base,
            event: 'UserPromptSubmit',
            prompt: `${labelMark('security')} Order CAM-9908 and CAM-9909.`,
            branch: 'feature/CAM-1',
        });
        assert.deepEqual([next.labelGroup, next.key, next.library], ['security', null, false]);
    });
});
