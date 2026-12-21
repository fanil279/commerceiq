import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

type ErrorStateProps = {
    title?: string;
    message: string;
    onRetry?: () => void;
};

export function ErrorState({
    title = 'Unable to load this view',
    message,
    onRetry,
}: ErrorStateProps) {
    return (
        <div
            className="flex flex-col items-start gap-3 rounded-md border border-border bg-surface px-5 py-6"
            role="alert"
        >
            <div className="flex items-center gap-2 text-destructive">
                <AlertCircle className="size-4" aria-hidden="true" />
                <h2 className="text-sm font-semibold">{title}</h2>
            </div>
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{message}</p>
            {onRetry ? (
                <Button type="button" variant="outline" onClick={onRetry}>
                    Try again
                </Button>
            ) : null}
        </div>
    );
}
