import { ApiError } from '@/lib/api-error';

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL;

export type QueryValue = string | number | boolean | undefined | null;

export function getApiBaseUrl(): string {
    if (!apiBaseUrl) {
        throw new Error('NEXT_PUBLIC_API_URL is not configured.');
    }

    return apiBaseUrl;
}

export function buildApiUrl(path: string, query?: Record<string, QueryValue>): string {
    const url = new URL(path, `${getApiBaseUrl()}/`);

    if (query) {
        for (const [key, value] of Object.entries(query)) {
            if (value !== undefined && value !== null && value !== '') {
                url.searchParams.set(key, String(value));
            }
        }
    }

    return url.toString();
}

async function parseError(response: Response): Promise<ApiError> {
    let details: unknown;
    let message = `API request failed with status ${response.status}`;

    try {
        details = await response.json();
        if (
            details &&
            typeof details === 'object' &&
            'message' in details &&
            (typeof details.message === 'string' || Array.isArray(details.message))
        ) {
            message = Array.isArray(details.message) ? details.message.join(' ') : details.message;
        }
    } catch {
        details = undefined;
    }

    if (response.status >= 500) {
        message = 'The analytical API returned an unexpected server error.';
    }

    return new ApiError(message, response.status, details);
}

export async function apiFetch<T>(
    path: string,
    init?: RequestInit,
    query?: Record<string, QueryValue>,
): Promise<T> {
    const headers = new Headers(init?.headers);
    if (!headers.has('Accept')) {
        headers.set('Accept', 'application/json');
    }

    let response: Response;
    try {
        response = await fetch(buildApiUrl(path, query), {
            ...init,
            headers,
        });
    } catch (error) {
        throw new ApiError(
            'The analytical API is unavailable. Confirm the backend is running and NEXT_PUBLIC_API_URL is correct.',
            0,
            error,
        );
    }

    if (!response.ok) {
        throw await parseError(response);
    }

    if (response.status === 204) {
        return undefined as T;
    }

    return (await response.json()) as T;
}

export async function apiUpload<T>(path: string, formData: FormData): Promise<T> {
    return apiFetch<T>(path, {
        method: 'POST',
        body: formData,
    });
}
