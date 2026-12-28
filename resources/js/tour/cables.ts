import * as THREE from 'three';

import { LINE, across, along } from '../lib/tour';
import type { SensorBoard } from './sensorBoards';
import { box, solid } from './shapes';
import type { Paint, Paints } from './shapes';

export interface Cable {
    mesh: THREE.Mesh;
    curve: THREE.CatmullRomCurve3;
    /** Seconds after the first board that it starts to grow, and how long it takes. */
    start: number;
    time: number;
}

const SEGMENTS = 72;
const SIDES = 8;
const INDICES_PER_SEGMENT = SIDES * 6;

export function growCable(cable: Cable, share: number) {
    cable.mesh.visible = share > 0.004;
    cable.mesh.geometry.setDrawRange(0, Math.round(SEGMENTS * share) * INDICES_PER_SEGMENT);
}

/**
 * The wires between the boards, as docs/TAGS.md in the firmware describes them. `data` is the data wire from the
 * main board to the last sensor board, piece by piece. `plugs` are the wires' ends on the main board.
 */
export function buildCables(parent: THREE.Object3D, paints: Paints, boards: SensorBoard[]) {
    const cables: Cable[] = [];
    const data: Cable[] = [];
    const plugs = new THREE.Group();
    parent.add(plugs);

    function add(points: [number, number, number][], paint: Paint, start: number, time: number): Cable {
        const path = points.map((point) => new THREE.Vector3(...point));
        const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal');
        const mesh = solid(parent, new THREE.TubeGeometry(curve, SEGMENTS, 0.52, SIDES, false), paint);
        mesh.frustumCulled = false;
        const cable = { mesh, curve, start, time };
        cables.push(cable);

        return cable;
    }

    /** In the order of a Qwiic cable. `pin` counts from the left end of the header's back row: pins 20, 18, 16 and 14. */
    const wires = [
        { paint: paints.ground, pin: 3 },
        { paint: paints.supply, pin: 2 },
        { paint: paints.data, pin: 1 },
        { paint: paints.clock, pin: 0 },
    ];
    const headerZ = along(211) - 1.4;
    wires.forEach(({ paint, pin }, wire) => {
        const { left, socketZ: z } = boards[0];
        const x = across(425) + (pin - 4.5) * 2.72;
        const offset = wire - 1.5;
        box(plugs, [2.45, 12, 2.45], paints.plastic, [x, 7.5, headerZ]);
        const first = add(
            [
                [x, 19, headerZ],
                [x - 1, 22, headerZ - 3],
                [x - 9, 14, headerZ - 12 - wire * 0.9],
                [-76, 4, -43 - wire * 1.1],
                [left - 7 - wire, 2, z + 15 - wire],
                [left - 9 - wire * 0.8, 1.6, z + 4],
                [left - 4, 1.5, z + offset],
                [left, 1.5, z + offset],
            ],
            paint,
            1.15,
            0.8,
        );
        const others = boards.slice(1).map((board, index) => {
            const before = boards[index];

            return add(
                [
                    [before.right, 1.5, before.socketZ + offset],
                    [before.right + 3, 2.6, before.socketZ + offset],
                    [
                        (before.right + board.left) / 2,
                        4.4 + wire * 0.25,
                        (before.socketZ + board.socketZ) / 2 + offset + 2.5,
                    ],
                    [board.left - 3, 2.6, board.socketZ + offset],
                    [board.left, 1.5, board.socketZ + offset],
                ],
                paint,
                1.25 + index * 0.12,
                0.4,
            );
        });
        if (paint === paints.data) {
            data.push(first, ...others);
        }
    });

    // Two wires from the power board take the place of jumper JP9.
    const [jumperX, jumperZ, terminalZ] = [across(657), along(507), LINE.z + 9.9];
    for (const { side, paint } of [
        { side: -1, paint: paints.powerIn },
        { side: 1, paint: paints.powerOut },
    ]) {
        box(plugs, [2.45, 12, 2.45], paints.plastic, [jumperX + side * 1.27, 3, jumperZ]);
        add(
            [
                [jumperX + side * 1.27, 15, jumperZ],
                [jumperX + side * 1.5, 21, jumperZ - 3],
                [jumperX + 3 + side * 2, 27, jumperZ - 24],
                [side * 4.6, 20, terminalZ + 16],
                [side * 3.6, 5, terminalZ + 5],
                [side * 3.6, 2.8, terminalZ - 0.5],
            ],
            paint,
            1.7,
            0.8,
        );
    }

    return { cables, data, plugs };
}
