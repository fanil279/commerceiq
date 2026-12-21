import { EmptyState } from '@/components/shared/empty-state';

export function InvalidDateState({ message }: { message: string }) {
    return <EmptyState title="Date range is invalid" description={message} />;
}
