import { Group, Vector3 } from 'three';
import { expect, it } from 'vite-plus/test';

import { LIVE, STILL, cornerOf, modelAt } from '../lib/capsule';
import type { Frame } from '../lib/capsule';
import { LEVEL } from '../lib/tilt';
import type { Vector } from '../lib/tilt';
import { cameraFor, tilt } from './device';

/** Where a point of the 3D models is in the drawing, by way of a picture of them. */
function throughPicture(point: Vector, frame: Frame, up: Vector) {
    const models = new Group();
    tilt(models, up);
    models.updateMatrixWorld();
    const seen = new Vector3(...point).applyMatrix4(models.matrixWorld).project(cameraFor(frame));
    const [left, top] = cornerOf(frame);

    return [left + ((seen.x + 1) / 2) * frame.width, top + ((1 - seen.y) / 2) * frame.height];
}

it.each<[string, Frame, Vector]>([
    ['level, saved', STILL, LEVEL],
    ['level, live', LIVE, LEVEL],
    ['on its side', LIVE, [1, 0, 0]],
    ['tilted both ways', LIVE, [0.48, -0.6, 0.64]],
])('shows the models where the drawing puts them: %s', (_, frame, up) => {
    for (const point of [
        [0, 0, 0],
        [50, 0, 0],
        [0, 20, 0],
        [-40, 10, -64],
    ] as Vector[]) {
        const seen = throughPicture(point, frame, up);
        modelAt(point, up).forEach((value, index) => expect(seen[index]).toBeCloseTo(value, 3));
    }
});
