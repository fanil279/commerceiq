const integerFormatter = new Intl.NumberFormat('en-GB');
const currencyFormatter = new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 2,
});
const decimalFormatter = new Intl.NumberFormat('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

export function formatInteger(value: number): string {
    return integerFormatter.format(value);
}

export function formatCurrency(value: number | null): string {
    return value === null ? 'Unavailable' : currencyFormatter.format(value);
}

export function formatPercent(value: number | null): string {
    return value === null ? 'Unavailable' : `${(value * 100).toFixed(2)}%`;
}

export function formatDecimal(value: number | null, digits = 2): string {
    if (value === null) {
        return 'Unavailable';
    }
    return value.toLocaleString('en-GB', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    });
}

export function formatDays(value: number | null): string {
    return value === null ? 'Unavailable' : `${decimalFormatter.format(value)} days`;
}

export function formatScore(value: number | null): string {
    return value === null ? 'Unavailable' : `${decimalFormatter.format(value)} / 5`;
}

export function formatTimestamp(value: string | null): string {
    if (!value) {
        return 'Unavailable';
    }
    return value.replace('T', ' ').slice(0, 19);
}

export function formatDelayDays(value: number | null): string {
    if (value === null) {
        return 'Unavailable';
    }
    if (value === 0) {
        return '0 days';
    }
    return `${value > 0 ? '+' : ''}${integerFormatter.format(value)} days`;
}

export function formatDeliveryOutcome(
    value: 'on_time' | 'late' | 'excluded' | 'not_applicable',
): string {
    if (value === 'on_time') {
        return 'On time';
    }
    if (value === 'late') {
        return 'Late';
    }
    if (value === 'excluded') {
        return 'Excluded';
    }
    return 'Not delivered';
}
