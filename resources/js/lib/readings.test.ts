import { describe, expect, it } from 'vite-plus/test';

import { chartsFor, columnsOf, formatValue, valueOf } from './readings';

const base = { id: 'SF1-8f3a21c4-1', utc_ms: 1 };

describe('chartsFor', () => {
    it('always shows the known instruments', () => {
        expect(chartsFor([]).map((chart) => chart.title)).toEqual([
            'Temperature',
            'Air pressure',
            'Humidity',
            'Acceleration',
            'Rotation',
            'Magnetic field',
        ]);
    });

    it('adds a chart for a reading it does not know', () => {
        const extra = chartsFor([{ ...base, 'TT-101_degC': 1, 'LT-109_mm': 4 }]).at(-1);
        expect(extra).toMatchObject({ title: 'LT-109', unit: 'mm', series: [{ name: 'LT-109_mm' }] });
    });
});

describe('columnsOf', () => {
    it('lists every measurement once, in the order boards send them', () => {
        expect(
            columnsOf([
                { ...base, b: 1, a: null },
                { ...base, b: 1, c: 2 },
            ]),
        ).toEqual(['b', 'a', 'c']);
    });
});

describe('valueOf and formatValue', () => {
    it('treats missing and null alike', () => {
        expect(valueOf({ ...base, a: null }, 'a')).toBeNull();
        expect(valueOf(base, 'a')).toBeNull();
        expect(valueOf({ ...base, a: 0 }, 'a')).toBe(0);
        expect(valueOf(null, 'a')).toBeNull();
        expect(formatValue(0.5, 1)).toBe('0.5');
        expect(formatValue(null, 2)).toBe('–');
        expect(formatValue(-0.0491, 2)).toBe('−0.05');
        expect(formatValue(-0.001, 2)).toBe('0.00');
    });
});
