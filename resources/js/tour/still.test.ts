import { Vector3 } from 'three';
import { expect, it } from 'vite-plus/test';

import { LABELS, PICTURE, PICTURE_AT, VOLUME, project } from '../lib/capsule';
import { LINE } from '../lib/tour';
import { stillCamera } from './still';

/** Where a point of the 3D models, in millimetres, is in the drawing, by way of the picture. */
function throughPicture(x: number, y: number, z: number) {
    const seen = new Vector3(x, y, z).project(stillCamera());

    return [
        PICTURE_AT.x + ((seen.x + 1) / 2) * PICTURE.width,
        PICTURE_AT.y + ((1 - seen.y) / 2) * PICTURE.height,
    ] as const;
}

it('looks at the device as the drawing looks at the capsule', () => {
    const metres = PICTURE.unitsPerMm / 120;

    for (const [x, y, z] of [
        [0, 0, PICTURE.middleZ],
        [50, 0, 0],
        [0, 20, 0],
        [-40, 10, -64],
    ]) {
        const [left, top] = project([x * metres, (z - PICTURE.middleZ) * metres, y * metres], VOLUME.level);
        const [seenLeft, seenTop] = throughPicture(x, y, z);
        expect(seenLeft).toBeCloseTo(left, 3);
        expect(seenTop).toBeCloseTo(top, 3);
    }
});

it('puts each name straight above or below its board', () => {
    const at = (id: string) => LABELS.find((label) => label.id === id);
    const [firstX, firstY] = throughPicture(-2 * LINE.step, 0, LINE.z);
    const [mainX, mainY] = throughPicture(-20, 0, 27);

    expect(at('A2')?.x).toBeCloseTo(firstX, 3);
    expect(at('A2')?.y).toBeLessThan(firstY);
    expect(at('A1')?.x).toBeCloseTo(mainX, 3);
    expect(at('A1')?.y).toBeGreaterThan(mainY);
});
