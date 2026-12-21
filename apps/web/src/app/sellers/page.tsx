import { AnalysisFoundationPage } from '@/features/analysis/analysis-foundation-page';

export default function SellersPage() {
    return (
        <AnalysisFoundationPage
            title="Sellers"
            description="Seller comparisons will use the sellers API when that endpoint is available."
            unavailableTitle="Seller comparison is not available yet"
            unavailableDescription="The sellers endpoint has not been implemented. No sample seller rankings are shown."
        />
    );
}
