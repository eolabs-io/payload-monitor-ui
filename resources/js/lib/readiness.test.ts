import { describe, expect, it } from 'vite-plus/test';

import { basicChecks, blockers, eventText, rangeText, valueText } from './readiness';
import type { Limit, Readiness } from './readiness';

const air: Limit = {
    subject: 'TT-102',
    title: 'Air temperature',
    unit: '°C',
    decimals: 1,
    low: 10,
    high: 35,
    value: 22,
    state: 'within',
};
const stack: Limit = {
    subject: 'stack_free_min_bytes',
    title: 'Least free stack',
    unit: 'bytes',
    decimals: 0,
    low: 256,
    high: null,
    value: 1536,
    state: 'within',
};
const fit: Readiness = { go: true, in_contact: true, fresh: true, problems: [], limits: [air, stack] };
const event = { id: 1, utc_ms: 1, subject: 'TT-102', kind: 'outside', value: 36.04 } as const;

describe('rangeText and valueText', () => {
    it('say what is allowed and what it is', () => {
        expect(rangeText(air)).toBe('10 to 35 °C');
        expect(rangeText(stack)).toBe('At least 256 bytes');
        expect(rangeText({ ...air, low: null })).toBe('At most 35 °C');
        expect(valueText(air)).toBe('22.0 °C');
        expect(valueText({ ...air, value: null })).toBe('Not known');
    });
});

describe('basicChecks', () => {
    it('are all fine for a fit board', () => {
        expect(basicChecks(fit)).toEqual([
            { id: null, name: 'Contact with the board', result: 'ok', detail: 'Calling on time' },
            { id: null, name: 'Fresh readings', result: 'ok', detail: 'Recent enough to judge by' },
            { id: null, name: 'Every part works', result: 'ok', detail: 'No problems reported' },
        ]);
    });

    it('name the parts that do not work', () => {
        expect(basicChecks({ ...fit, problems: ['XT-107', 'clock'] })[2]).toMatchObject({
            result: 'problem',
            detail: 'XT-107 magnetic field, clock not synced in the last hour',
        });
    });

    it('do not claim to know anything about a silent board', () => {
        const silent = { ...fit, in_contact: false, fresh: false };
        expect(basicChecks(silent).map(({ result }) => result)).toEqual(['problem', 'problem', 'unknown']);
    });
});

describe('blockers', () => {
    it('are none for a fit board', () => {
        expect(blockers(fit)).toEqual([]);
    });

    it('list every broken part and every limit that is not kept', () => {
        const limits: Limit[] = [
            { ...air, state: 'outside' },
            { ...stack, value: null, state: 'missing' },
        ];
        expect(blockers({ ...fit, problems: ['XT-107'], limits })).toEqual([
            'XT-107 magnetic field',
            'Air temperature',
            'Least free stack',
        ]);
    });

    it('name a part once when its value is missing too', () => {
        const limits: Limit[] = [{ ...air, value: null, state: 'missing' }];
        const problems = ['TT-102', 'XT-107'];
        expect(blockers({ ...fit, problems, limits })).toEqual(['XT-107 magnetic field', 'Air temperature']);
        expect(blockers({ ...fit, problems, limits, fresh: false })).toEqual([
            'No fresh readings',
            'TT-102 temperature',
            'XT-107 magnetic field',
        ]);
    });

    it('do not repeat the cause as a list of unknown values', () => {
        const limits: Limit[] = [
            { ...air, value: null, state: 'missing' },
            { ...stack, state: 'outside' },
        ];
        expect(blockers({ ...fit, fresh: false, limits })).toEqual(['No fresh readings', 'Least free stack']);
        expect(blockers({ ...fit, in_contact: false, fresh: false, limits })).toEqual(['No contact with the board']);
    });
});

describe('eventText', () => {
    it('says what happened, in words', () => {
        const limits = [air, stack];
        expect(eventText(event, limits)).toBe('Air temperature left its limits: 36.0 °C');
        expect(eventText({ ...event, kind: 'within', value: 30 }, limits)).toBe(
            'Air temperature is back within its limits: 30.0 °C',
        );
        expect(eventText({ ...event, kind: 'missing', value: null }, limits)).toBe('Air temperature has no value');
        expect(eventText({ ...event, subject: 'boot', kind: 'restarted', value: 4 }, limits)).toBe(
            'The board restarted. Cause: watchdog',
        );
    });

    it('still shows an event about a limit that no longer exists', () => {
        expect(eventText({ ...event, subject: 'LT-113' }, [air])).toBe('LT-113 left its limits: 36.04');
    });
});
