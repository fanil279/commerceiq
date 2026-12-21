import { AnalysisFoundationPage } from '@/features/analysis/analysis-foundation-page';

export default function OrdersPage() {
    return (
        <AnalysisFoundationPage
            title="Orders"
            description="Order analysis will use the orders API when that endpoint is available."
            unavailableTitle="Order analysis is not available yet"
            unavailableDescription="The orders endpoint has not been implemented. No sample order metrics are shown."
        />
    );
}
