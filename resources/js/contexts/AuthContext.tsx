import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { apiCall, getToken, setToken as saveToken, clearToken } from '../services/api';

interface SessionUser {
    id: number;
    name: string;
    email: string;
    role: string;
    permissions?: string[] | null;
}

interface AuthContextType {
    user: SessionUser | null;
    token: string | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<SessionUser | null>(null);
    const [token, setTokenState] = useState<string | null>(() => getToken());
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const check = async () => {
            const t = getToken();
            if (!t) { setIsLoading(false); return; }
            try {
                const u = await apiCall<SessionUser>('cmd_check_session', { token: t });
                setUser(u);
                setTokenState(t);
            } catch {
                clearToken();
                setTokenState(null);
            }
            setIsLoading(false);
        };
        check();
    }, []);

    const login = useCallback(async (email: string, password: string) => {
        const result = await apiCall<[SessionUser, string]>('cmd_login', { email, password });
        const [loggedInUser, sessionToken] = result;
        setUser(loggedInUser);
        setTokenState(sessionToken);
        saveToken(sessionToken);
    }, []);

    const logout = useCallback(async () => {
        const t = getToken();
        if (t) await apiCall('cmd_logout', { token: t }).catch(() => {});
        setUser(null);
        setTokenState(null);
        clearToken();
    }, []);

    return (
        <AuthContext.Provider value={{ user, token, isLoading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
};
