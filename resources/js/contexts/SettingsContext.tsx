import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { apiCall, getToken } from '../services/api';
import { useAuth } from './AuthContext';

interface Setting {
    id: number;
    key: string;
    value: string;
}

interface SettingsContextType {
    settings: Record<string, string>;
    isLoading: boolean;
    getSetting: (key: string, defaultValue?: string) => string;
    refresh: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextType | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
    const [settings, setSettings] = useState<Record<string, string>>({});
    const [isLoading, setIsLoading] = useState(true);
    const { token } = useAuth();

    const refresh = useCallback(async () => {
        const t = getToken();
        if (!t) {
            try {
                const list = await apiCall<Setting[]>('cmd_get_public_settings', {});
                const map: Record<string, string> = {};
                list.forEach(s => { map[s.key] = s.value; });
                setSettings(map);
            } catch { /* ignore */ }
            setIsLoading(false);
            return;
        }
        try {
            const list = await apiCall<Setting[]>('cmd_get_settings', { token: t });
            const map: Record<string, string> = {};
            list.forEach(s => { map[s.key] = s.value; });
            setSettings(map);
        } catch { /* ignore */ }
        setIsLoading(false);
    }, []);

    useEffect(() => { 
        refresh(); 
    }, [token, refresh]);

    const getSetting = (key: string, defaultValue = '') => settings[key] || defaultValue;

    return (
        <SettingsContext.Provider value={{ settings, isLoading, getSetting, refresh }}>
            {children}
        </SettingsContext.Provider>
    );
}

export const useSettings = () => {
    const ctx = useContext(SettingsContext);
    if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
    return ctx;
};
