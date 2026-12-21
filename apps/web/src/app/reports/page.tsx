import { AnalysisFoundationPage } from '@/features/analysis/analysis-foundation-page';

export default function ReportsPage() {
    return (
        <AnalysisFoundationPage
            title="Reports"
            description="Decision-support reports will use the reports API when that endpoint is available."
            unavailableTitle="Reports are not available yet"
            unavailableDescription="The reports endpoint has not been implemented. No sample report figures are shown."
        />
    );
}
