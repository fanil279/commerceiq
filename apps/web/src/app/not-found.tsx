import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';

export default function NotFound() {
    return (
        <div className="space-y-6">
            <PageHeader
                title="Page not found"
                description="The requested CommerceIQ view is not part of the current application routes."
            />
            <EmptyState
                title="This route is unavailable"
                description="Use the sidebar to open workspace, import or one of the analytical sections."
            />
        </div>
    );
}
