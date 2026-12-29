import * as THREE from 'three';

import {
    LINE,
    PARTS,
    SENSOR_BOARDS,
    across,
    along,
    antennaAt,
    boardGrowth,
    cableGrowth,
    cameraAt,
    chapterAt,
    labelOpacity,
    liftOf,
} from '../lib/tour';
import type { PartName } from '../lib/tour';
import { buildCables, growCable } from './cables';
import { buildMainBoard } from './mainBoard';
import { buildSensorBoards } from './sensorBoards';
import { createPaints } from './shapes';

/** A part to point at, as a share of the picture's width and height. */
export interface Pointer {
    part: PartName;
    x: number;
    y: number;
    opacity: number;
}

/** How far the viewer has turned the boards, in degrees. */
export interface Drag {
    turn: number;
    tilt: number;
}

const RADIANS = Math.PI / 180;

export function aim(camera: THREE.Camera, time: number, drag: Drag) {
    const view = cameraAt(time);
    const turn = view.turn + drag.turn;
    const tilt = Math.min(85, Math.max(8, view.tilt + drag.tilt));
    const level = view.distance * Math.cos(tilt * RADIANS);
    camera.position.set(
        view.x + level * Math.sin(turn * RADIANS),
        view.y + view.distance * Math.sin(tilt * RADIANS),
        view.z + level * Math.cos(turn * RADIANS),
    );
    camera.lookAt(view.x, view.y, view.z);
    camera.updateMatrixWorld();

    return { turn, tilt, zoom: view.zoom };
}

const glowing = (opacity: number) =>
    new THREE.MeshBasicMaterial({ color: 0x4da0ff, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });

function radioWave() {
    const wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 8, 72), glowing(0));
    wave.rotation.x = Math.PI / 2;
    wave.position.set(across(1130), 2, along(355));

    return wave;
}

/** The six boards and their cables, and how they move. */
export function createStaging() {
    const paints = createPaints();
    const { board, parts, cap } = buildMainBoard(paints);
    const sensors = buildSensorBoards(paints);
    sensors.forEach(({ group }) => board.add(group));
    const { cables, data, plugs } = buildCables(board, paints, sensors);
    const readings = Array.from(
        { length: 10 },
        () => new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), glowing(1)),
    );
    const waves = Array.from({ length: 3 }, radioWave);
    board.add(...readings, ...waves);
    const models = new Map([...parts, ...SENSOR_BOARDS.map((name, index) => [name, sensors[index]] as const)]);

    function moveParts(time: number) {
        parts.forEach(({ group, lift }, name) => {
            group.position.y = lift * liftOf(name, time);
        });
        sensors.forEach(({ group, x }, index) => {
            const share = boardGrowth(index, time);
            group.visible = share > 0.002;
            group.position.set(x, (1 - share) * 42, LINE.z - (1 - share) * 30);
            group.scale.setScalar(0.35 + 0.65 * share);
        });
    }

    function moveCables(time: number) {
        cables.forEach((cable) => growCable(cable, cableGrowth(cable, time)));
        const plugged = cableGrowth({ start: 0.7, time: 0.4 }, time);
        plugs.visible = plugged > 0.004;
        plugs.position.y = (1 - plugged) * 22;
        cap.visible = plugged < 0.99;
        cap.position.y = plugged * 26;
        cap.scale.setScalar(Math.max(0.01, 1 - plugged));
    }

    /** Readings travel along the data wire, from the sensor boards to the main board. */
    function moveReadings(time: number) {
        const connected = data.every((cable) => cableGrowth(cable, time) > 0.995);
        readings.forEach((reading, index) => {
            reading.visible = connected;
            const travelled = (time * 0.85 + index * 0.5) % data.length;
            const piece = Math.floor(travelled);
            data[data.length - 1 - piece].curve.getPointAt(1 - (travelled - piece), reading.position);
        });
    }

    function shine(time: number) {
        const { glow, sending } = antennaAt(time);
        paints.antenna.emissiveIntensity = glow * 2.2;
        paints.status.emissiveIntensity = time % 1 < 0.12 ? 3 : 0;
        waves.forEach((wave, index) => {
            const share = (time * 0.55 + index / waves.length) % 1;
            wave.scale.setScalar(4 + share * 20);
            wave.material.opacity = sending ? glow * 0.8 * (1 - share) * Math.min(1, share * 6) : 0;
        });
    }

    return {
        board,
        models,
        readings,
        waves,
        cap,
        moveTo(time: number) {
            moveParts(time);
            moveCables(time);
            moveReadings(time);
            shine(time);
        },
        /** Where the parts to point at are in the picture, from left to right. */
        pointers(time: number, camera: THREE.Camera): Pointer[] {
            const spot = new THREE.Vector3();

            return chapterAt(time)
                .parts.flatMap((part) => {
                    const model = models.get(part);
                    const opacity = labelOpacity(part, time);
                    if (!model || opacity === 0) {
                        return [];
                    }
                    spot.copy(model.group.position).add(model.label).project(camera);

                    return [{ part, opacity, x: (spot.x + 1) / 2, y: (1 - spot.y) / 2 }];
                })
                .toSorted((a, b) => a.x - b.x || PARTS[a.part].id.localeCompare(PARTS[b.part].id));
        },
    };
}
