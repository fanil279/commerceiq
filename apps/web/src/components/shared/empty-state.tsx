import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

type EmptyStateProps = {
    title: string;
    description: string;
    action?: ReactNode;
};

export function EmptyState({ title, description, action }: EmptyStateProps) {
    return (
        <div className="flex flex-col items-start gap-3 rounded-md border border-dashed border-border bg-surface px-5 py-8">
            <Inbox className="size-5 text-muted-foreground" aria-hidden="true" />
            <div className="space-y-1">
                <h2 className="text-sm font-semibold text-foreground">{title}</h2>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
            </div>
            {action}
        </div>
    );
}
