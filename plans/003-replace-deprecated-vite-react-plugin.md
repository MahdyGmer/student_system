# Plan 003: Replace Deprecated `@vitejs/plugin-react-oxc` with `@vitejs/plugin-react`

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 750cf8f..HEAD -- vite.config.js package.json`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tech-debt
- **Planned at**: commit `750cf8f`, 2026-07-08

## Why this matters

The Vite compilation outputs a deprecation warning: `@vitejs/plugin-react-oxc is deprecated. Please use @vitejs/plugin-react instead`. Since the standard `@vitejs/plugin-react` is already installed in `devDependencies` of [package.json](file:///d:/SCHOO_BSHIAR_KHIER/package.json), we should switch to it. This will prevent build logs from cluttering, ensure compatibility with future Vite updates, and remove unnecessary dependencies.

## Current state

- **In-scope files**:
  - `vite.config.js` — Vite configurations; uses the deprecated plugin.
  - `package.json` — Declares the project dependencies.

Excerpts from [vite.config.js](file:///d:/SCHOO_BSHIAR_KHIER/vite.config.js#L1-L10):
```javascript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-oxc';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
    plugins: [
        tailwindcss(),
        react(),
    ],
```

Excerpts from [package.json](file:///d:/SCHOO_BSHIAR_KHIER/package.json#L79-L80):
```json
        "@vitejs/plugin-react": "^4.2.1",
        "@vitejs/plugin-react-oxc": "^0.4.3",
```

## Commands you will need

| Purpose   | Command                  | Expected on success |
|-----------|--------------------------|---------------------|
| Install   | `npm install`            | exit 0              |
| Build     | `npm run build`          | exit 0, no warning  |
| Typecheck | `npx tsc --noEmit`       | exit 0              |

## Scope

**In scope**:
- `vite.config.js`
- `package.json`
- `package-lock.json`

**Out of scope**:
- None

## Steps

### Step 1: Update vite.config.js

Modify [vite.config.js](file:///d:/SCHOO_BSHIAR_KHIER/vite.config.js) to import react from `@vitejs/plugin-react` instead of `@vitejs/plugin-react-oxc`.

Change:
```javascript
import react from '@vitejs/plugin-react-oxc';
```
To:
```javascript
import react from '@vitejs/plugin-react';
```

**Verify**: `npx tsc --noEmit` exits with 0.

### Step 2: Uninstall @vitejs/plugin-react-oxc

Run `npm uninstall @vitejs/plugin-react-oxc` to remove the deprecated dependency from `package.json` and `package-lock.json`.

**Verify**: Check that `@vitejs/plugin-react-oxc` is removed from `package.json` devDependencies.

### Step 3: Verify the build

Run `npm run build` to compile the app and ensure the deprecation warning for `@vitejs/plugin-react-oxc` is gone.

**Verify**: The output should contain `vite v8.0.12 building client environment for production...` and build without the OXC deprecation warning message.

## Done criteria

- [ ] `@vitejs/plugin-react` is used in `vite.config.js`.
- [ ] `@vitejs/plugin-react-oxc` is removed from `package.json` and `node_modules`.
- [ ] `npm run build` succeeds without the OXC warning.

## STOP conditions

- If `@vitejs/plugin-react` fails to compile the React components due to build-time errors, stop and report.
