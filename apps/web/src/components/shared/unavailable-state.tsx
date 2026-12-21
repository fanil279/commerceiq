import { CircleOff } from 'lucide-react';

type UnavailableStateProps = {
    title: string;
    description: string;
};

export function UnavailableState({ title, description }: UnavailableStateProps) {
    return (
        <div className="rounded-md border border-border bg-surface px-5 py-8">
            <div className="flex items-start gap-3">
                <CircleOff className="mt-0.5 size-5 text-muted-foreground" aria-hidden="true" />
                <div className="space-y-1">
                    <h2 className="text-sm font-semibold text-foreground">{title}</h2>
                    <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
                        {description}
                    </p>
                </div>
            </div>
        </div>
    );
}
