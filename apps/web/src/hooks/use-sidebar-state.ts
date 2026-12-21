'use client';

import { useCallback, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'commerceiq.sidebar.collapsed';
const CHANGE_EVENT = 'commerceiq-sidebar-change';

function subscribe(onStoreChange: () => void) {
    window.addEventListener('storage', onStoreChange);
    window.addEventListener(CHANGE_EVENT, onStoreChange);
    return () => {
        window.removeEventListener('storage', onStoreChange);
        window.removeEventListener(CHANGE_EVENT, onStoreChange);
    };
}

function getSnapshot() {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
}

function getServerSnapshot() {
    return false;
}

export function useSidebarState() {
    const collapsed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

    const toggleCollapsed = useCallback(() => {
        const next = !getSnapshot();
        window.localStorage.setItem(STORAGE_KEY, String(next));
        window.dispatchEvent(new Event(CHANGE_EVENT));
    }, []);

    return { collapsed, toggleCollapsed };
}
