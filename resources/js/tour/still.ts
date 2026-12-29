import * as THREE from 'three';

import { PICTURE, TILT, TURN } from '../lib/capsule';
import { createRenderer, studio, sunlight } from './scene';
import { createStaging } from './staging';

/** When the tour shows the whole device. */
const WHOLE = 10.5;
const PIXELS_PER_UNIT = 4;
const FAR = 600;

/** Looks at the models as the drawing of the capsule looks at its own points. */
export function stillCamera(): THREE.Camera {
    const { width, height, unitsPerMm, middleZ } = PICTURE;
    const [right, top] = [width / 2 / unitsPerMm, height / 2 / unitsPerMm];
    const camera = new THREE.OrthographicCamera(-right, right, top, -top, 1, 2 * FAR);
    const level = FAR * Math.sqrt(1 - TILT ** 2);
    camera.position.set(level * Math.sin(TURN), FAR * TILT, middleZ + level * Math.cos(TURN));
    camera.lookAt(0, 0, middleZ);
    camera.updateMatrixWorld();

    return camera;
}

/** The whole device as it lies in the drawing of the capsule. `scripts/draw-device.mjs` saves it. */
export function drawStill(): string {
    const canvas = document.createElement('canvas');
    const renderer = createRenderer(canvas);
    const staging = createStaging();
    staging.moveTo(WHOLE);
    [...staging.readings, ...staging.waves].forEach((item) => {
        item.visible = false;
    });
    const scene = new THREE.Scene();
    scene.environment = studio(renderer);
    scene.add(sunlight(), staging.board);

    renderer.setSize(PICTURE.width * PIXELS_PER_UNIT, PICTURE.height * PIXELS_PER_UNIT, false);
    renderer.render(scene, stillCamera());

    return canvas.toDataURL('image/webp', 0.9);
}
