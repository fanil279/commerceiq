const INTEGER_PATTERN = /^-?\d+$/;
const NUMBER_PATTERN = /^-?\d+(\.\d+)?$/;
const TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}:\d{2})?$/;

export type InferredType = 'integer' | 'numeric' | 'timestamp' | 'string' | 'empty';

export function inferValueType(value: string): InferredType {
    if (INTEGER_PATTERN.test(value)) {
        return 'integer';
    }
    if (NUMBER_PATTERN.test(value)) {
        return 'numeric';
    }
    if (TIMESTAMP_PATTERN.test(value) && !Number.isNaN(Date.parse(value.replace(' ', 'T')))) {
        return 'timestamp';
    }
    return 'string';
}

export function mergeTypes(current: InferredType, next: InferredType): InferredType {
    if (current === 'empty') {
        return next;
    }
    if (current === next) {
        return current;
    }
    if (
        (current === 'integer' && next === 'numeric') ||
        (current === 'numeric' && next === 'integer')
    ) {
        return 'numeric';
    }
    return 'string';
}

export function parseTimestamp(value: string): Date | null {
    if (!TIMESTAMP_PATTERN.test(value)) {
        return null;
    }
    const parsed = new Date(value.replace(' ', 'T'));
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}
