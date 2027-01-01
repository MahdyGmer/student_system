import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
    plugins: [
        tailwindcss(),
        react(),
    ],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './resources/js'),
        },
    },
    build: {
        outDir: 'dist',
    },
    server: {
        host: '127.0.0.1',
        watch: {
            ignored: [
                '**/src-tauri/target/**',
                '**/src-tauri/gen/**',
                '**/storage/**',
                '**/vendor/**',
                '**/node_modules/**',
            ],
        },
    },
});
