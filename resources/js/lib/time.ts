const UNITS = [
    { name: 'day', seconds: 86_400 },
    { name: 'h', seconds: 3600 },
    { name: 'min', seconds: 60 },
    { name: 's', seconds: 1 },
];

/** A length of time in its largest whole unit. */
export function duration(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const unit = UNITS.find((candidate) => seconds >= candidate.seconds) ?? UNITS[UNITS.length - 1];
    const count = Math.floor(seconds / unit.seconds);

    return `${count} ${unit.name}${unit.name === 'day' && count > 1 ? 's' : ''}`;
}

export function ago(elapsedMs: number): string {
    return elapsedMs < 1000 ? 'just now' : `${duration(elapsedMs)} ago`;
}
