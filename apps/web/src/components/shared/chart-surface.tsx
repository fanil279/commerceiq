import type { ReactNode } from 'react';

type ChartSurfaceProps = {
    title: string;
    description?: string;
    children?: ReactNode;
};

export function ChartSurface({ title, description, children }: ChartSurfaceProps) {
    return (
        <section className="rounded-md border border-border bg-surface p-4 shadow-panel">
            <div className="mb-4 space-y-1">
                <h2 className="text-sm font-semibold text-foreground">{title}</h2>
                {description ? (
                    <p className="text-sm text-muted-foreground">{description}</p>
                ) : null}
            </div>
            <div className="min-h-48">{children}</div>
        </section>
    );
}
