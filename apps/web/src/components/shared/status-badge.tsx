import { Badge } from '@/components/ui/badge';

type StatusBadgeProps = {
    status: 'running' | 'succeeded' | 'failed' | 'unavailable' | 'ready';
};

const STATUS_LABEL: Record<StatusBadgeProps['status'], string> = {
    running: 'Running',
    succeeded: 'Succeeded',
    failed: 'Failed',
    unavailable: 'Unavailable',
    ready: 'Ready',
};

export function StatusBadge({ status }: StatusBadgeProps) {
    if (status === 'failed') {
        return <Badge variant="destructive">{STATUS_LABEL[status]}</Badge>;
    }

    if (status === 'succeeded' || status === 'ready') {
        return (
            <Badge className="bg-success text-primary-foreground hover:bg-success/90">
                {STATUS_LABEL[status]}
            </Badge>
        );
    }

    if (status === 'running') {
        return (
            <Badge className="bg-warning text-primary-foreground hover:bg-warning/90">
                {STATUS_LABEL[status]}
            </Badge>
        );
    }

    return <Badge variant="secondary">{STATUS_LABEL[status]}</Badge>;
}
