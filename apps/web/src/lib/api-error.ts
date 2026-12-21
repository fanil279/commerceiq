export class ApiError extends Error {
    readonly status: number;
    readonly details: unknown;

    constructor(message: string, status: number, details?: unknown) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.details = details;
    }
}

export function getErrorMessage(error: unknown): string {
    if (error instanceof ApiError) {
        if (error.status === 0) {
            return error.message;
        }
        if (error.status === 400) {
            return error.message || 'The analytical filters are invalid.';
        }
        if (error.status === 404) {
            return error.message || 'The requested analytical resource was not found.';
        }
        if (error.status >= 500) {
            return 'The analytical API returned an unexpected server error.';
        }
        return error.message;
    }

    if (error instanceof Error) {
        return error.message;
    }

    return 'An unexpected error occurred.';
}

export function isNotFoundError(error: unknown): boolean {
    return error instanceof ApiError && error.status === 404;
}
