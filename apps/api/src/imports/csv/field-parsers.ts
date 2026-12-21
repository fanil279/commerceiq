import { ORDER_STATUSES, type OrderStatus } from '@commerceiq/shared';

const TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
const INTEGER_PATTERN = /^-?\d+$/;
const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/;

export function isMissing(value: string | undefined): boolean {
    return value === undefined || value.trim() === '';
}

export function parseRequiredText(value: string | undefined): string | null {
    if (isMissing(value)) {
        return null;
    }

    return value!.trim();
}

export function parseOptionalText(value: string | undefined): string | null {
    if (isMissing(value)) {
        return null;
    }

    return value!.trim();
}

export function parseRequiredInteger(value: string | undefined): number | null {
    if (isMissing(value) || !INTEGER_PATTERN.test(value!.trim())) {
        return null;
    }

    return Number.parseInt(value!.trim(), 10);
}

export function parseOptionalInteger(value: string | undefined): number | null | undefined {
    if (isMissing(value)) {
        return null;
    }

    if (!INTEGER_PATTERN.test(value!.trim())) {
        return undefined;
    }

    return Number.parseInt(value!.trim(), 10);
}

export function parseRequiredDecimal(value: string | undefined): string | null {
    if (isMissing(value) || !DECIMAL_PATTERN.test(value!.trim())) {
        return null;
    }

    return value!.trim();
}

export function parseRequiredTimestamp(value: string | undefined): Date | null {
    if (isMissing(value) || !TIMESTAMP_PATTERN.test(value!.trim())) {
        return null;
    }

    return parseSourceTimestamp(value!.trim());
}

export function parseOptionalTimestamp(value: string | undefined): Date | null | undefined {
    if (isMissing(value)) {
        return null;
    }

    if (!TIMESTAMP_PATTERN.test(value!.trim())) {
        return undefined;
    }

    return parseSourceTimestamp(value!.trim());
}

export function parseSourceTimestamp(value: string): Date {
    const [datePart, timePart] = value.split(' ');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hour, minute, second] = timePart.split(':').map(Number);

    return new Date(Date.UTC(year, month - 1, day, hour, minute, second));
}

export function parseOrderStatus(value: string | undefined): OrderStatus | null {
    const text = parseRequiredText(value);
    if (!text) {
        return null;
    }

    return (ORDER_STATUSES as readonly string[]).includes(text) ? (text as OrderStatus) : null;
}

export function isNegativeDecimal(value: string): boolean {
    return Number.parseFloat(value) < 0;
}

export function headersMatch(actual: string[], expected: readonly string[]): boolean {
    if (actual.length !== expected.length) {
        return false;
    }

    return expected.every((header, index) => actual[index] === header);
}
