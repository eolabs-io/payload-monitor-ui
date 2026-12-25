import { describe, expect, it } from 'vite-plus/test';

import { chartsFor, columnsOf, formatValue, valueOf } from './readings';

const base = { id: 'SF1-8f3a21c4-1', utc_ms: 1 };

/** The names in Sample::columns, in the firmware's app/core/sampling/sample.cpp. */
const SENT = [
    'TT-101_degC',
    'TT-102_degC',
    'PT-103_bar',
    'MT-104_%RH',
    'VT-105X_m/s2',
    'VT-105Y_m/s2',
    'VT-105Z_m/s2',
    'ST-106X_deg/s',
    'ST-106Y_deg/s',
    'ST-106Z_deg/s',
    'XT-107X_uT',
    'XT-107Y_uT',
    'XT-107Z_uT',
    'AT-109_407nm_counts',
    'AT-109_424nm_counts',
    'AT-109_450nm_counts',
    'AT-109_473nm_counts',
    'AT-109_516nm_counts',
    'AT-109_546nm_counts',
    'AT-109_560nm_counts',
    'AT-109_596nm_counts',
    'AT-109_636nm_counts',
    'AT-109_687nm_counts',
    'AT-109_748nm_counts',
    'AT-109_855nm_counts',
    'AT-109_clear_counts',
    'ET-110_V',
    'IT-111_A',
    'JT-112_W',
];

describe('chartsFor', () => {
    it('always shows the known instruments', () => {
        expect(chartsFor([]).map((chart) => chart.title)).toEqual([
            'Temperature',
            'Air pressure',
            'Humidity',
            'Acceleration',
            'Rotation',
            'Magnetic field',
            'Light, violet to blue',
            'Light, blue to green',
            'Light, green to red',
            'Light, red to near infrared',
            'Light, all visible',
            'Chip voltage',
            'Chip current',
            'Chip power',
        ]);
    });

    it('knows every reading the firmware sends', () => {
        expect(chartsFor([Object.assign({}, base, ...SENT.map((name) => ({ [name]: 1 })))])).toEqual(chartsFor([]));
    });

    it('never puts more lines in a chart than there are colours', () => {
        expect(Math.max(...chartsFor([]).map(({ series }) => series.length))).toBe(3);
    });

    it('names light bands by wavelength', () => {
        const light = chartsFor([]).filter(({ tag }) => tag === 'AT-109');
        expect(light[0]).toMatchObject({ unit: 'counts', decimals: 1 });
        expect(light[0].series[0]).toEqual({ name: 'AT-109_407nm_counts', label: '407 nm' });
        expect(light.flatMap(({ series }) => series)).toHaveLength(13);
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
