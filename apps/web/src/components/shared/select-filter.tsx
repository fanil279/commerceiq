'use client';

import { FormField } from '@/components/shared/form-field';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export type SelectOption = {
    value: string;
    label: string;
};

type SelectFilterProps = {
    id: string;
    label: string;
    value: string;
    options: SelectOption[];
    placeholder?: string;
    disabled?: boolean;
    onValueChange: (value: string) => void;
};

export function SelectFilter({
    id,
    label,
    value,
    options,
    placeholder = 'Select',
    disabled = false,
    onValueChange,
}: SelectFilterProps) {
    return (
        <FormField id={id} label={label}>
            <Select
                value={value}
                items={Object.fromEntries(options.map((option) => [option.value, option.label]))}
                onValueChange={(next) => {
                    if (typeof next === 'string') {
                        onValueChange(next);
                    }
                }}
                disabled={disabled}
            >
                <SelectTrigger id={id} className="w-full min-w-44">
                    <SelectValue placeholder={placeholder} />
                </SelectTrigger>
                <SelectContent>
                    {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </FormField>
    );
}
