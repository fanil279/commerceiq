const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL;

export function getApiBaseUrl(): string {
    if (!apiBaseUrl) {
        throw new Error('NEXT_PUBLIC_API_URL is not configured.');
    }

    return apiBaseUrl;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
        ...init,
        headers: {
            Accept: 'application/json',
            ...init?.headers,
        },
    });

    if (!response.ok) {
        throw new Error(`API request failed with status ${response.status}`);
    }

    return (await response.json()) as T;
}
