import { AnalysisFoundationPage } from '@/features/analysis/analysis-foundation-page';

export default function DashboardPage() {
    return (
        <AnalysisFoundationPage
            title="Dashboard"
            description="Operational KPIs will appear here after the dashboard API is implemented."
            unavailableTitle="Dashboard metrics are not available yet"
            unavailableDescription="The dashboard endpoint has not been implemented. This page does not display placeholder or fabricated KPI values."
        />
    );
}
