import { AnalysisFoundationPage } from '@/features/analysis/analysis-foundation-page';

export default function DeliveryPage() {
    return (
        <AnalysisFoundationPage
            title="Delivery"
            description="Delivery performance analysis will use the delivery API when that endpoint is available."
            unavailableTitle="Delivery analysis is not available yet"
            unavailableDescription="The delivery endpoint has not been implemented. No sample delivery rates are shown."
        />
    );
}
