import { describe, expect, it } from 'vite-plus/test';

import { FIRST_LETTERS, INSTRUMENTS, SECOND_LETTERS, chipRows } from './design';

describe('INSTRUMENTS', () => {
    it('lists every tag once, in the order of their numbers', () => {
        expect(INSTRUMENTS.map(({ tag }) => tag)).toEqual([
            'TT-101',
            'TT-102',
            'PT-103',
            'MT-104',
            'VT-105',
            'ST-106',
            'XT-107',
            'UR-108',
            'AT-109',
            'ET-110',
            'IT-111',
            'JT-112',
        ]);
    });

    it('takes the unit from the readings', () => {
        expect(INSTRUMENTS[4]).toEqual({ tag: 'VT-105', name: 'Acceleration, X Y Z', unit: 'm/s²' });
        expect(INSTRUMENTS[7]).toEqual({ tag: 'UR-108', name: 'Data recorder', unit: undefined });
    });

    it('explains every letter that a tag uses, and no others', () => {
        const letters = (place: number) => [...new Set(INSTRUMENTS.map(({ tag }) => tag[place]))].sort();
        expect(letters(0)).toEqual(FIRST_LETTERS.map(({ letter }) => letter));
        expect(letters(1)).toEqual(SECOND_LETTERS.map(({ letter }) => letter).sort());
    });
});

describe('chipRows', () => {
    it('gives each chip on the bus its own address', () => {
        const rows = chipRows();
        expect(new Set(rows.map(({ address }) => address)).size).toBe(7);
        expect(rows[3]).toEqual({
            assembly: 'A3',
            board: 'SparkFun SEN-19895',
            url: 'https://www.sparkfun.com/products/19895',
            chip: 'MMC5983MA',
            address: '0x30',
            tags: ['XT-107'],
        });
    });
});
