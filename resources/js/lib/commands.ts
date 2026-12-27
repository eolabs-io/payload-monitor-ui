/** What a board says that it runs. The firmware's docs/api.md explains each part. */
export interface Firmware {
    version: string;
    on_trial: boolean;
    problem: string | null;
}

export interface Command {
    id: string;
    device: string;
    /** The last three are only for an update. */
    status: 'waiting' | 'done' | 'rejected' | 'updating' | 'installed' | 'failed';
    /** Why the update failed. */
    problem?: string;
    set_sample_interval_s?: number;
    set_send_interval_s?: number;
    sample_now?: boolean;
    update_firmware?: { version: string; size: number };
}

const STATUS = {
    waiting: '◷ Waiting',
    done: '✓ Done',
    rejected: '✕ Rejected',
    updating: '◷ Updating',
    installed: '✓ Installed',
    failed: '✕ Failed',
};

export function describe(command: Command): string {
    return [
        command.set_sample_interval_s !== undefined && `sample every ${command.set_sample_interval_s} s`,
        command.set_send_interval_s !== undefined && `send every ${command.set_send_interval_s} s`,
        command.sample_now && 'sample now',
        command.update_firmware && `update to firmware ${command.update_firmware.version}`,
    ]
        .filter(Boolean)
        .join(', ');
}

export function outcome({ status, problem }: Command): string {
    return problem === undefined ? STATUS[status] : `${STATUS[status]}: ${problem}`;
}

export function firmwareInWords(firmware: Firmware | null): string {
    if (firmware === null) {
        return 'It has not said which firmware it runs, so it cannot be updated from here.';
    }

    return `Runs firmware ${firmware.version}${firmware.on_trial ? ', on trial until it reaches this server' : ''}.`;
}
