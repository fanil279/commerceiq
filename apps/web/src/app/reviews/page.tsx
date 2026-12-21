import { AnalysisFoundationPage } from '@/features/analysis/analysis-foundation-page';

export default function ReviewsPage() {
    return (
        <AnalysisFoundationPage
            title="Reviews"
            description="Customer review analysis will use the reviews API when that endpoint is available."
            unavailableTitle="Review analysis is not available yet"
            unavailableDescription="The reviews endpoint has not been implemented. No sample review scores are shown."
        />
    );
}
