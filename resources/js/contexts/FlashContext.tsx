import { createContext, useContext, useState, ReactNode, useCallback } from 'react';

interface FlashState {
    message: string;
    type: 'success' | 'error';
}

interface FlashContextType {
    flash: FlashState | null;
    setFlash: (message: string, type: 'success' | 'error') => void;
    clearFlash: () => void;
}

const FlashContext = createContext<FlashContextType | null>(null);

export function FlashProvider({ children }: { children: ReactNode }) {
    const [flash, setFlashState] = useState<FlashState | null>(null);

    const setFlash = useCallback((message: string, type: 'success' | 'error') => {
        setFlashState({ message, type });
    }, []);

    const clearFlash = useCallback(() => {
        setFlashState(null);
    }, []);

    return (
        <FlashContext.Provider value={{ flash, setFlash, clearFlash }}>
            {children}
        </FlashContext.Provider>
    );
}

export const useFlash = () => {
    const ctx = useContext(FlashContext);
    if (!ctx) throw new Error('useFlash must be used within FlashProvider');
    return ctx;
};
