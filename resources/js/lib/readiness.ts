import { problemName, restartCause } from './device';
import type { Check } from './instruments';
import { formatValue } from './readings';

/** A value and what it must stay within. The server judges it. */
export interface Limit {
    /** The tag of the instrument, or the name of the value in the board's status. */
    subject: string;
    title: string;
    unit: string;
    decimals: number;
    low: number | null;
    high: number | null;
    value: number | null;
    state: 'within' | 'outside' | 'missing';
}

export interface Readiness {
    go: boolean;
    in_contact: boolean;
    /** Whether the latest reading is recent enough to judge by. */
    fresh: boolean;
    problems: string[];
    limits: Limit[];
}

export interface LoggedEvent {
    id: number;
    utc_ms: number;
    /** A limit's subject, or `boot`. */
    subject: string;
    kind: 'outside' | 'missing' | 'within' | 'restarted';
    /** The value that crossed the limit, or the causes of the restart. */
    value: number | null;
}

export function rangeText({ low, high, unit }: Limit): string {
    if (low !== null && high !== null) {
        return `${low} to ${high} ${unit}`;
    }

    return low === null ? `At most ${high} ${unit}` : `At least ${low} ${unit}`;
}

export function valueText({ value, decimals, unit }: Pick<Limit, 'value' | 'decimals' | 'unit'>): string {
    return value === null ? 'Not known' : `${formatValue(value, decimals)} ${unit}`;
}

/** What must be true before the limits mean anything. */
export function basicChecks({ in_contact, fresh, problems }: Readiness): Check[] {
    const parts: Pick<Check, 'result' | 'detail'> = in_contact
        ? {
              result: problems.length === 0 ? 'ok' : 'problem',
              detail: problems.map(problemName).join(', ') || 'No problems reported',
          }
        : { result: 'unknown', detail: 'Not known' };

    return [
        {
            id: null,
            name: 'Contact with the board',
            result: in_contact ? 'ok' : 'problem',
            detail: in_contact ? 'Calling on time' : 'It has not called when it should',
        },
        {
            id: null,
            name: 'Fresh readings',
            result: fresh ? 'ok' : 'problem',
            detail: fresh ? 'Recent enough to judge by' : 'None, or too old to judge by',
        },
        { id: null, name: 'Every part works', ...parts },
    ];
}

/** What stands in the way of a GO, without what merely follows from it. */
export function blockers({ in_contact, fresh, problems, limits }: Readiness): string[] {
    if (!in_contact) {
        return ['No contact with the board'];
    }
    const broken = limits.filter(({ state }) => state === 'outside' || (state === 'missing' && fresh));
    const parts = problems.filter((problem) => broken.every(({ subject }) => subject !== problem));

    return [...(fresh ? [] : ['No fresh readings']), ...parts.map(problemName), ...broken.map(({ title }) => title)];
}

export function eventText({ subject, kind, value }: LoggedEvent, limits: Limit[]): string {
    if (kind === 'restarted') {
        return `The board restarted. Cause: ${restartCause(value)}`;
    }
    const limit = limits.find((candidate) => candidate.subject === subject);
    const title = limit?.title ?? subject;
    if (kind === 'missing') {
        return `${title} has no value`;
    }
    const shown = limit ? valueText({ ...limit, value }) : value;

    return `${title} ${kind === 'outside' ? 'left its limits' : 'is back within its limits'}: ${shown}`;
}
