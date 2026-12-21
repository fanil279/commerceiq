type KpiCardProps = {
    label: string;
    value: string;
    note?: string;
};

export function KpiCard({ label, value, note }: KpiCardProps) {
    return (
        <article className="rounded-md border border-border bg-surface px-4 py-3 shadow-panel">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">{label}</p>
            <p className="mt-2 text-xl font-semibold tracking-tight text-foreground">{value}</p>
            {note ? <p className="mt-1 text-xs leading-5 text-muted-foreground">{note}</p> : null}
        </article>
    );
}
