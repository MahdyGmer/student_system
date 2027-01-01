import '../css/app.css';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './contexts/AuthContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { FlashProvider } from './contexts/FlashContext';
import RoutesConfig from './RoutesConfig';

const queryClient = new QueryClient();

createRoot(document.getElementById('app')!).render(
    <BrowserRouter>
        <QueryClientProvider client={queryClient}>
            <AuthProvider>
                <SettingsProvider>
                    <FlashProvider>
                        <RoutesConfig />
                    </FlashProvider>
                </SettingsProvider>
            </AuthProvider>
        </QueryClientProvider>
    </BrowserRouter>
);
