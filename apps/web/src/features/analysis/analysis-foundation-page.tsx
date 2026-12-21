'use client';

import { useState } from 'react';
import { ChartSurface } from '@/components/shared/chart-surface';
import { DateFilter } from '@/components/shared/date-filter';
import { PageHeader } from '@/components/shared/page-header';
import { SelectFilter } from '@/components/shared/select-filter';
import { UnavailableState } from '@/components/shared/unavailable-state';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type AnalysisFoundationPageProps = {
    title: string;
    description: string;
    unavailableTitle: string;
    unavailableDescription: string;
};

export function AnalysisFoundationPage({
    title,
    description,
    unavailableTitle,
    unavailableDescription,
}: AnalysisFoundationPageProps) {
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [status, setStatus] = useState('all');
    const dateError =
        startDate && endDate && endDate < startDate
            ? 'End date must be on or after the start date.'
            : undefined;

    return (
        <div className="space-y-6">
            <PageHeader
                title={title}
                description={description}
                breadcrumbs={[{ href: '/', label: 'Workspace' }, { label: title }]}
            />
            <Card>
                <CardHeader>
                    <CardTitle>Filters</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 lg:grid-cols-[1fr_16rem]">
                    <DateFilter
                        startDate={startDate}
                        endDate={endDate}
                        onStartDateChange={setStartDate}
                        onEndDateChange={setEndDate}
                        error={dateError}
                    />
                    <SelectFilter
                        id="status-filter"
                        label="Order status"
                        value={status}
                        onValueChange={setStatus}
                        options={[
                            { value: 'all', label: 'All statuses' },
                            { value: 'delivered', label: 'Delivered' },
                            { value: 'canceled', label: 'Canceled' },
                        ]}
                    />
                </CardContent>
            </Card>
            <UnavailableState title={unavailableTitle} description={unavailableDescription} />
            <ChartSurface
                title="Analytical visualisation"
                description="Chart surfaces stay empty until a verified analytical endpoint is available."
            >
                <UnavailableState
                    title="No chart series to display"
                    description="This surface will render Recharts visualisations after the corresponding API is implemented. Placeholder metrics are not used."
                />
            </ChartSurface>
        </div>
    );
}
