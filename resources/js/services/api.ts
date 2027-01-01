import { invoke } from '@tauri-apps/api/core';

function toCamel(s: string): string {
    return s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

function isTauriAvailable(): boolean {
    return typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);
}

export async function apiCall<T>(command: string, args?: Record<string, unknown>): Promise<T> {
    if (!isTauriAvailable()) {
        throw new Error('عذراً، يجب فتح النظام من داخل تطبيق بشائر الخير المكتبي (Tauri Desktop) للوصول لقاعدة البيانات. (استخدم npx tauri dev لتشغيل التطبيق المكتبي).');
    }
    try {
        const converted: Record<string, unknown> = {};
        if (args) {
            for (const key in args) {
                converted[toCamel(key)] = args[key];
            }
        }
        return await invoke<T>(command, converted);
    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }
        throw new Error(String(error));
    }
}

export function getToken(): string | null {
    return localStorage.getItem('auth_token');
}

export function setToken(token: string) {
    localStorage.setItem('auth_token', token);
}

export function clearToken() {
    localStorage.removeItem('auth_token');
}
