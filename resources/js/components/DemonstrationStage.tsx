import type { Demonstration } from '../lib/demonstrations';

/** The recording of a demonstration: the screen, with the camera's picture in its top right corner. */
export default function DemonstrationStage({ demonstration }: { demonstration: Demonstration }) {
    const { claim, screen, camera, recording } = demonstration;

    if (recording) {
        return (
            <video
                key={recording.video}
                src={recording.video}
                className="aspect-video w-full rounded-xl border border-axis bg-black"
                aria-label={`${claim}. ${screen}, with ${camera.toLowerCase()} in the corner.`}
                controls
                muted
                playsInline
                preload="metadata"
            />
        );
    }

    return (
        <div className="well relative aspect-video bg-group! p-0!">
            <div className="absolute inset-0 grid content-end justify-items-start p-3 sm:content-center sm:justify-items-center sm:p-4 sm:text-center">
                <p className="font-semibold sm:text-xl">Not recorded yet</p>
                <p className="text-xs text-muted sm:mt-1 sm:text-sm">{screen}</p>
            </div>
            <p className="absolute top-3 right-3 grid aspect-video w-2/5 place-items-center rounded-lg border border-axis bg-surface p-2 text-center text-xs text-muted sm:top-4 sm:right-4 sm:w-1/4 sm:text-sm">
                {camera}
            </p>
        </div>
    );
}
