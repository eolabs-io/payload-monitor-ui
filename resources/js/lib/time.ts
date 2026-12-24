const UNITS = [
    { name: 'day', seconds: 86_400 },
    { name: 'h', seconds: 3600 },
    { name: 'min', seconds: 60 },
    { name: 's', seconds: 1 },
];

export function ago(elapsedMs: number): string {
    const seconds = Math.floor(elapsedMs / 1000);
    const unit = UNITS.find((candidate) => seconds >= candidate.seconds);
    if (!unit) {
        return 'just now';
    }
    const count = Math.floor(seconds / unit.seconds);

    return `${count} ${unit.name}${unit.name === 'day' && count > 1 ? 's' : ''} ago`;
}
