import * as THREE from 'three';

import { PIVOT, TILT, TURN, UNITS_PER_MM } from '../lib/capsule';
import type { Frame } from '../lib/capsule';
import type { Vector } from '../lib/tilt';
import { createRenderer, release, studio, sunlight } from './scene';
import { createStaging } from './staging';

/** When the tour shows the whole device. */
const WHOLE = 10.5;
const PIXELS_PER_UNIT = 4;
const FAR = 600;

/** Looks at the models as the drawing of the capsule looks at its own points. */
export function cameraFor({ width, height, middle: [x, y, z] }: Frame): THREE.Camera {
    const [right, top] = [width / 2 / UNITS_PER_MM, height / 2 / UNITS_PER_MM];
    const camera = new THREE.OrthographicCamera(-right, right, top, -top, 1, 2 * FAR);
    const level = FAR * Math.sqrt(1 - TILT ** 2);
    camera.position.set(x + level * Math.sin(TURN), y + FAR * TILT, z + level * Math.cos(TURN));
    camera.lookAt(x, y, z);
    camera.updateMatrixWorld();

    return camera;
}

/** Tilts the models around the middle of the payload volume, as `rotate` does in the drawing. */
export function tilt(models: THREE.Object3D, [x, y, z]: Vector) {
    const pivot = new THREE.Vector3(...PIVOT);
    models.quaternion.setFromUnitVectors(new THREE.Vector3(x, z, y), new THREE.Vector3(0, 1, 0));
    models.position.copy(pivot.clone().negate().applyQuaternion(models.quaternion).add(pivot));
}

/** The whole device on a canvas that shows `frame`. Throws if the browser has no 3D graphics. */
export function createDevice(canvas: HTMLCanvasElement, frame: Frame) {
    const renderer = createRenderer(canvas);
    const staging = createStaging();
    staging.moveTo(WHOLE);
    [...staging.readings, ...staging.waves].forEach((item) => {
        item.visible = false;
    });
    const models = new THREE.Group().add(staging.board);
    const scene = new THREE.Scene();
    scene.environment = studio(renderer);
    scene.add(sunlight(), models);
    const camera = cameraFor(frame);
    renderer.setSize(frame.width * PIXELS_PER_UNIT, frame.height * PIXELS_PER_UNIT, false);

    return {
        draw(up: Vector) {
            tilt(models, up);
            renderer.render(scene, camera);
        },
        dispose() {
            release(scene);
            scene.environment?.dispose();
            renderer.dispose();
        },
    };
}

export type Device = ReturnType<typeof createDevice>;
