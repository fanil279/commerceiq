import { AnalysisFoundationPage } from '@/features/analysis/analysis-foundation-page';

export default function CategoriesPage() {
    return (
        <AnalysisFoundationPage
            title="Categories"
            description="Product-category analysis will use the categories API when that endpoint is available."
            unavailableTitle="Category analysis is not available yet"
            unavailableDescription="The categories endpoint has not been implemented. No sample category totals are shown."
        />
    );
}
