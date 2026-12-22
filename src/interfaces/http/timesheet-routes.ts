import type { BookDayRequest, TimesheetResponse } from '../../../contract/index.js';
import type { BookDay, GetTimesheet } from '../../time/application/timesheet.js';
import { BadRequest, readJson, type RequestGuard, requireVillage, type Route, sendJson } from './http.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** What you said about days: `total` and `off` as `YYYY-MM-DD:minutes`, comma separated. */
export function daysSaid(params: URLSearchParams): Record<string, { total?: number; off?: number }> {
    const said: Record<string, { total?: number; off?: number }> = {};
    for (const field of ['total', 'off'] as const) {
        for (const part of (params.get(field) ?? '').split(',')) {
            const [date, value] = part.split(':');
            const minutes = Number(value);
            if (!date || !DATE.test(date) || !Number.isFinite(minutes) || minutes < 0 || minutes > 16 * 60) continue;
            (said[date] ??= {})[field] = minutes;
        }
    }
    return said;
}

/**
 * GET /api/timesheet?from=YYYY-MM-DD[&total=date:min,…][&off=date:min,…]: a week of your hours, booked and
 * proposed, with the length of a day and time off where you said so (ADR 0076).
 * POST /api/timesheet/book { date, lines }: books the lines of a day in Tempo, from the village only.
 */
export const timesheetRoutes =
    (timesheet: Pick<GetTimesheet, 'execute'>, bookDay: Pick<BookDay, 'execute'>, guard: RequestGuard): Route =>
    async (req, res, url) => {
        if (url.pathname === '/api/timesheet' && req.method === 'GET') {
            const from = url.searchParams.get('from') ?? '';
            if (!DATE.test(from)) throw new BadRequest(400, 'Give the first day as from=YYYY-MM-DD.');
            sendJson(res, 200, (await timesheet.execute(from, 7, daysSaid(url.searchParams))) satisfies TimesheetResponse);
            return true;
        }
        if (url.pathname === '/api/timesheet/book' && req.method === 'POST') {
            requireVillage(guard, req, 'Only the village itself can book hours.');
            const body = (await readJson(req)) as Partial<BookDayRequest>;
            const lines = Array.isArray(body.lines) ? body.lines : [];
            try {
                await bookDay.execute(
                    typeof body.date === 'string' ? body.date : '',
                    lines.map(line => ({
                        key: typeof line?.key === 'string' ? line.key : '',
                        minutes: typeof line?.minutes === 'number' ? line.minutes : 0,
                        description: typeof line?.description === 'string' ? line.description : '',
                    })),
                );
            } catch (err) {
                if (err instanceof RangeError) throw new BadRequest(400, err.message);
                throw err;
            }
            sendJson(res, 200, { ok: true });
            return true;
        }
        return false;
    };
