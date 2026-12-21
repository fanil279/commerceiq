import type { ReactNode } from 'react';

type SectionHeaderProps = {
    title: string;
    description?: string;
    actions?: ReactNode;
};

export function SectionHeader({ title, description, actions }: SectionHeaderProps) {
    return (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
                <h2 className="text-base font-semibold text-foreground">{title}</h2>
                {description ? (
                    <p className="text-sm leading-6 text-muted-foreground">{description}</p>
                ) : null}
            </div>
            {actions}
        </div>
    );
}
