'use client';

import { FormField } from '@/components/shared/form-field';
import { Input } from '@/components/ui/input';

type SearchFieldProps = {
    id: string;
    label: string;
    value: string;
    placeholder?: string;
    onChange: (value: string) => void;
};

export function SearchField({ id, label, value, placeholder, onChange }: SearchFieldProps) {
    return (
        <FormField id={id} label={label}>
            <Input
                id={id}
                type="search"
                value={value}
                placeholder={placeholder}
                onChange={(event) => onChange(event.target.value)}
            />
        </FormField>
    );
}
