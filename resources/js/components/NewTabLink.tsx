export default function NewTabLink({ url, children }: { url: string; children: string }) {
    return (
        <a href={url} className="underline" target="_blank" rel="noreferrer">
            {children}
        </a>
    );
}
