'use client';

import { ORDER_STATUSES } from '@commerceiq/shared';
import { DateFilter } from '@/components/shared/date-filter';
import { ErrorState } from '@/components/shared/error-state';
import { SearchField } from '@/components/shared/search-field';
import { SelectFilter } from '@/components/shared/select-filter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useFilterOptions } from '@/hooks/use-filter-options';
import type { AnalyticsFilterState } from '@/lib/analytics-api';
import { getErrorMessage, isNotFoundError } from '@/lib/api-error';

type AnalyticsFiltersProps = {
    filters: AnalyticsFilterState;
    dateError?: string;
    showStatus?: boolean;
    showCustomerState?: boolean;
    showSellerState?: boolean;
    showSellerId?: boolean;
    showCategory?: boolean;
    showSearch?: boolean;
    searchLabel?: string;
    searchPlaceholder?: string;
    periodLabel?: string;
    onChange: (patch: Partial<AnalyticsFilterState>) => void;
    onReset: () => void;
};

export function AnalyticsFilters({
    filters,
    dateError,
    showStatus = true,
    showCustomerState = false,
    showSellerState = false,
    showSellerId = false,
    showCategory = false,
    showSearch = false,
    searchLabel = 'Search',
    searchPlaceholder = 'Search',
    periodLabel,
    onChange,
    onReset,
}: AnalyticsFiltersProps) {
    const options = useFilterOptions();
    const customerStates = options.data?.customerStates ?? [];
    const sellerStates = options.data?.sellerStates ?? [];
    const categories = options.data?.categories ?? [];

    return (
        <div className="space-y-3">
            {options.isError && !isNotFoundError(options.error) ? (
                <ErrorState
                    title="Unable to load filter options"
                    message={getErrorMessage(options.error)}
                    onRetry={() => options.refetch()}
                />
            ) : null}
            <Card>
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                    <div>
                        <CardTitle>Filters</CardTitle>
                        {periodLabel ? (
                            <p className="mt-1 text-sm text-muted-foreground">{periodLabel}</p>
                        ) : null}
                    </div>
                    <Button type="button" variant="outline" onClick={onReset}>
                        Clear filters
                    </Button>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <div className="md:col-span-2">
                        <DateFilter
                            startDate={filters.startDate}
                            endDate={filters.endDate}
                            onStartDateChange={(startDate) => onChange({ startDate })}
                            onEndDateChange={(endDate) => onChange({ endDate })}
                            error={dateError}
                        />
                    </div>
                    {showStatus ? (
                        <SelectFilter
                            id="status-filter"
                            label="Order status"
                            value={filters.status}
                            onValueChange={(status) => onChange({ status })}
                            options={[
                                { value: 'all', label: 'All statuses' },
                                ...ORDER_STATUSES.map((status) => ({
                                    value: status,
                                    label: status,
                                })),
                            ]}
                        />
                    ) : null}
                    {showCustomerState ? (
                        <SelectFilter
                            id="customer-state-filter"
                            label="Customer state"
                            value={filters.customerState}
                            onValueChange={(customerState) => onChange({ customerState })}
                            options={[
                                { value: 'all', label: 'All customer states' },
                                ...customerStates.map((state) => ({ value: state, label: state })),
                            ]}
                        />
                    ) : null}
                    {showSellerState ? (
                        <SelectFilter
                            id="seller-state-filter"
                            label="Seller state"
                            value={filters.sellerState}
                            onValueChange={(sellerState) => onChange({ sellerState })}
                            options={[
                                { value: 'all', label: 'All seller states' },
                                ...sellerStates.map((state) => ({ value: state, label: state })),
                            ]}
                        />
                    ) : null}
                    {showSellerId ? (
                        <SearchField
                            id="seller-id-filter"
                            label="Seller identifier"
                            value={filters.sellerId}
                            placeholder="Seller ID"
                            onChange={(sellerId) => onChange({ sellerId })}
                        />
                    ) : null}
                    {showCategory ? (
                        <SelectFilter
                            id="category-filter"
                            label="Category"
                            value={filters.category}
                            onValueChange={(category) => onChange({ category })}
                            options={[
                                { value: 'all', label: 'All categories' },
                                ...categories.map((category) => ({
                                    value: category,
                                    label: category,
                                })),
                            ]}
                        />
                    ) : null}
                    {showSearch ? (
                        <SearchField
                            id="analytics-search"
                            label={searchLabel}
                            value={filters.search}
                            placeholder={searchPlaceholder}
                            onChange={(search) => onChange({ search })}
                        />
                    ) : null}
                </CardContent>
            </Card>
        </div>
    );
}
