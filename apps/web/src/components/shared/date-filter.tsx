'use client';

import { FormField } from '@/components/shared/form-field';
import { Input } from '@/components/ui/input';

type DateFilterProps = {
    startDate: string;
    endDate: string;
    onStartDateChange: (value: string) => void;
    onEndDateChange: (value: string) => void;
    disabled?: boolean;
    error?: string;
};

export function DateFilter({
    startDate,
    endDate,
    onStartDateChange,
    onEndDateChange,
    disabled = false,
    error,
}: DateFilterProps) {
    return (
        <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="start-date" label="Start date">
                <Input
                    id="start-date"
                    type="date"
                    value={startDate}
                    disabled={disabled}
                    onChange={(event) => onStartDateChange(event.target.value)}
                />
            </FormField>
            <FormField id="end-date" label="End date" error={error}>
                <Input
                    id="end-date"
                    type="date"
                    value={endDate}
                    disabled={disabled}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'end-date-error' : undefined}
                    onChange={(event) => onEndDateChange(event.target.value)}
                />
            </FormField>
        </div>
    );
}
