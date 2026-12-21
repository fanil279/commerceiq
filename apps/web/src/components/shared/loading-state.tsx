import { Skeleton } from '@/components/ui/skeleton';

type LoadingStateProps = {
    label?: string;
};

export function LoadingState({ label = 'Loading' }: LoadingStateProps) {
    return (
        <div className="space-y-3" role="status" aria-live="polite" aria-label={label}>
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <span className="sr-only">{label}</span>
        </div>
    );
}
