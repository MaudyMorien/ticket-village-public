// Typed calls to the HTTP API. Every shape comes from the contract, so a change on the server breaks this build.
import type {
    ErrorResponse,
    LinkSessionRequest,
    OkResponse,
    OpenSessionRequest,
    OpenSessionResponse,
    SendTaskRequest,
    SendTaskResponse,
    SessionsResponse,
    Standup,
    BookResponse,
    LibraryResponse,
    StartTerminalRequest,
    StartTerminalResponse,
    Tasks,
    TerminalInputRequest,
    TerminalResizeRequest,
    TerminalsResponse,
    World,
    GeneratorStatus,
    WakeRequest,
    PowerServerResponse,
    NewIssueRequest,
    NewIssueResponse,
    MoveIssueRequest,
    SweeperStatus,
    SweepRequest,
    BundleRequest,
    BundlesResponse,
    BookDayRequest,
    TimesheetResponse,
    FinishBundleRequest,
    IssueDescriptionResponse,
} from '../contract/index.js';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
    const res = await fetch(url, init);
    const body: unknown = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((body as Partial<ErrorResponse>).error || res.statusText);
    return body as T;
}

const post = <T>(url: string, body: unknown = {}): Promise<T> =>
    request<T>(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const terminalUrl = (id: string, action: string): string => `/api/terminals/${encodeURIComponent(id)}/${action}`;

export const api = {
    world: (fresh: boolean): Promise<World> => request(`/api/world${fresh ? '?fresh=1' : ''}`),
    standup: (fresh: boolean): Promise<Standup> => request(`/api/standup${fresh ? '?fresh=1' : ''}`),
    library: (): Promise<LibraryResponse> => request('/api/library'),
    book: (id: string): Promise<BookResponse> => request(`/api/library/book?id=${encodeURIComponent(id)}`),
    sessions: (): Promise<SessionsResponse> => request('/api/sessions'),
    tasks: (): Promise<Tasks> => request('/api/tasks'),
    generator: (): Promise<GeneratorStatus> => request('/api/generator'),
    powerServer: (project: string): Promise<PowerServerResponse> => post(`/api/projects/${encodeURIComponent(project)}/server/power`),
    sweeper: (): Promise<SweeperStatus> => request('/api/sweeper'),
    sweep: (order: SweepRequest): Promise<SweeperStatus> => post('/api/sweeper/sweep', order),
    bundles: (): Promise<BundlesResponse> => request('/api/bundles'),
    bundle: (change: BundleRequest): Promise<BundlesResponse> => post('/api/bundles', change),
    timesheet: (from: string, said: { total: string; off: string }): Promise<TimesheetResponse> =>
        request(
            `/api/timesheet?from=${encodeURIComponent(from)}${said.total ? `&total=${encodeURIComponent(said.total)}` : ''}${said.off ? `&off=${encodeURIComponent(said.off)}` : ''}`,
        ),
    bookDay: (body: BookDayRequest): Promise<{ ok: true }> => post('/api/timesheet/book', body),
    finishBundle: (body: FinishBundleRequest): Promise<BundlesResponse> => post('/api/bundles/finish', body),
    wake: (name: string | null = null): Promise<GeneratorStatus> => post('/api/generator/wake', { name } satisfies WakeRequest),
    sendTask: (task: SendTaskRequest): Promise<SendTaskResponse> => post('/api/tasks/send', task),
    description: (key: string): Promise<IssueDescriptionResponse> => request(`/api/issues/${encodeURIComponent(key)}/description`),
    createIssue: (issue: NewIssueRequest): Promise<NewIssueResponse> => post('/api/issues', issue),
    moveIssue: (key: string, to: MoveIssueRequest['to']): Promise<OkResponse> =>
        post(`/api/issues/${encodeURIComponent(key)}/stage`, { to } satisfies MoveIssueRequest),
    askTester: (key: string, asked: boolean): Promise<OkResponse> => post(`/api/issues/${encodeURIComponent(key)}/tester`, { asked }),
    linkSession: (id: string, link: LinkSessionRequest): Promise<OkResponse> => post(`/api/sessions/${encodeURIComponent(id)}/link`, link),

    /** Also resolves when the app did not open: the answer then carries the command to run yourself. */
    async openSession(id: string): Promise<{ ok: boolean; body: OpenSessionResponse }> {
        const res = await fetch('/api/open-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id } satisfies OpenSessionRequest),
        });
        const body = (await res.json().catch(() => ({}))) as OpenSessionResponse;
        return { ok: res.ok, body };
    },

    terminals: (): Promise<TerminalsResponse> => request('/api/terminals'),
    startTerminal: (start: StartTerminalRequest): Promise<StartTerminalResponse> => post('/api/terminals', start),
    cancelQueued: (id: string): Promise<OkResponse> => post(`/api/queue/${encodeURIComponent(id)}/cancel`),
    handOver: (sessionId: string): Promise<OkResponse> => post(`/api/sessions/${encodeURIComponent(sessionId)}/handover`),
    terminalInput: (id: string, input: TerminalInputRequest): Promise<OkResponse> => post(terminalUrl(id, 'input'), input),
    resizeTerminal: (id: string, size: TerminalResizeRequest): Promise<OkResponse> => post(terminalUrl(id, 'resize'), size),
    closeTerminal: (id: string): Promise<OkResponse> => post(terminalUrl(id, 'close')),
    /** Server-sent events: base64 output as messages, then an `exit` event. */
    terminalStream: (id: string): EventSource => new EventSource(terminalUrl(id, 'stream')),
};
