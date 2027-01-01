# Tauri Standalone Migration Design

## Overview

Migrate the School Management System from Laravel+PHP+Inertia to a pure Tauri standalone desktop app with Rust backend and React frontend. All business logic moves to Rust Tauri commands. The existing SQLite database schema is preserved.

## Architecture

```
┌─────────────────────────────────────────────┐
│              Tauri Desktop App               │
│  ┌───────────────────────────────────────┐  │
│  │       React Frontend (Vite)           │  │
│  │  • 34 page components (ported)        │  │
│  │  • React Router v6 for navigation     │  │
│  │  • Context API for shared state       │  │
│  │    (auth user, settings, permissions) │  │
│  │  • API layer: invoke() calls Rust     │  │
│  │  • No Inertia.js dependency           │  │
│  └──────────────┬────────────────────────┘  │
│                 │ @tauri-apps/api invoke     │
│  ┌──────────────▼────────────────────────┐  │
│  │         Rust Backend                  │  │
│  │                                       │  │
│  │  Tauri Commands (per domain):         │  │
│  │  • auth (login, logout, password)     │  │
│  │  • users (CRUD, roles)               │  │
│  │  • students (CRUD, search, export)    │  │
│  │  • classrooms (CRUD)                  │  │
│  │  • subjects (CRUD)                    │  │
│  │  • grades (entry, reports)            │  │
│  │  • terms/academic_years (CRUD)        │  │
│  │  • fees (CRUD)                        │  │
│  │  • payments (CRUD, receipts)          │  │
│  │  • finance (balances, stats)          │  │
│  │  • reports (ranking, certificates)    │  │
│  │  • backup (export, restore)           │  │
│  │  • settings (school config)           │  │
│  │                                       │  │
│  │  Core modules:                        │  │
│  │  • rusqlite (SQLite driver)           │  │
│  │  • argon2 (password hashing)          │  │
│  │  • serde (JSON serialization)         │  │
│  │  • uuid (session tokens)              │  │
│  └──────────────┬────────────────────────┘  │
│                 │ rusqlite                   │
│  ┌──────────────▼────────────────────────┐  │
│  │   SQLite Database (existing schema)   │  │
│  │   • 22 tables (same as Laravel)       │  │
│  │   • Stored in app data directory      │  │
│  └───────────────────────────────────────┘  │
└─────────────────────────────────────────────┘
```

## Components

### 1. Database Layer (Rust)

- **Crate:** `rusqlite` with `bundled` feature
- **Location:** `src-tauri/src/db/`
- **Schema:** Same as current Laravel migrations
- **Migrations:** Run on app startup via a migration runner in Rust
- **Data directory:** Tauri's app data dir (`resolve_path(BaseDirectory::AppData, "database.sqlite")`)

#### Module structure:
```
db/
├── mod.rs          # DB initialization, connection pool
├── migrations.rs   # Run schema migrations
└── schema.rs       # Table definitions / consts
```

### 2. Auth Module (Rust)

- **Crate:** `argon2` for password hashing
- **Login:** Verify credentials against `users` table, return session token
- **Sessions:** Simple UUID token stored in `sessions` table (same as Laravel)
- **Permissions:** Check user role on each command via a `SessionUser` struct passed from frontend
- **Commands:**
  - `login(email, password)` → session token + user info
  - `logout(token)` → clear session
  - `check_session(token)` → current user info (called on app startup)
  - `change_password(old, new)` → update password

### 3. Domain Modules (Rust)

Each Laravel controller becomes a Tauri command module:

```
src-tauri/src/
├── main.rs
├── lib.rs              # Tauri builder, command registration
├── db/                 # Database layer
├── auth.rs             # Auth commands
├── models/             # Rust structs matching DB tables
│   ├── mod.rs
│   ├── user.rs
│   ├── student.rs
│   ├── classroom.rs
│   ├── subject.rs
│   ├── grade.rs
│   ├── term.rs
│   ├── fee.rs
│   ├── payment.rs
│   └── setting.rs
└── commands/           # Tauri invoke handlers
    ├── mod.rs
    ├── students.rs
    ├── classrooms.rs
    ├── subjects.rs
    ├── grades.rs
    ├── terms.rs
    ├── finance.rs
    ├── users.rs
    ├── reports.rs
    ├── backup.rs
    └── settings.rs
```

### 4. Frontend Architecture

**Removed dependencies:**
- `@inertiajs/react` — replaced with direct API calls
- `@headlessui/react` — optionally keep if used (check)
- `tightenco/ziggy` — routes now handled by React Router

**Added dependencies:**
- `react-router-dom` v6 — frontend routing
- `@tauri-apps/api` — already installed (invoke, path, fs)
- `@tanstack/react-query` — server state management

**Key changes from Inertia:**
- Remove `usePage()`, `router`, `Link` from Inertia
- Replace `router.get()`, `router.post()`, `router.delete()` with `invoke()`
- Add API service layer: `services/api.js`
- Add React Context for: `AuthContext`, `SettingsContext`
- Replace Inertia `<Link>` with React Router `<Link>`
- Form submissions: controlled React forms → `invoke()` → update state

#### Service layer pattern (frontend):
```js
// services/students.js
import { invoke } from '@tauri-apps/api/core';
export const getStudents = (filters) => invoke('get_students', { filters });
export const createStudent = (data) => invoke('create_student', { data });
export const updateStudent = (id, data) => invoke('update_student', { id, data });
export const deleteStudent = (id) => invoke('delete_student', { id });
```

### 5. File Storage

- Student images stored in `{app_data}/storage/students/`
- Use `@tauri-apps/plugin-fs` or Tauri's filesystem access
- Photo upload: select file via dialog, copy to app data dir

### 6. Backup

- Same as Laravel: copy SQLite file, zip with images
- Rust `zip` crate for creating archives
- Backup location: `{app_data}/backups/`

## Data Flow

### Before (Laravel + Inertia):
```
User clicks "Save" → Inertia form submit → HTTP POST → PHP Controller → 
Eloquent → SQLite → Response → Inertia redirect → Page re-render
```

### After (Tauri + Rust):
```
User clicks "Save" → React form submit → invoke('create_student') → 
Rust command → rusqlite → SQLite → Return JSON → React state update → Re-render
```

## Database Schema

Preserve the exact same SQLite schema (22 tables). Run migrations at first startup to create tables if they don't exist.

## Error Handling

- Rust commands return `Result<T, String>` 
- Frontend catches errors and displays in UI (current validation error pattern)
- Validation: each Rust command validates input before DB operations

## Security

- Passwords hashed with Argon2 (replacing Laravel's bcrypt)
- Session tokens as UUID v4, stored in `sessions` table
- Role check on every command: `admin` has full access, `teacher` limited, `registrar` limited, `auditor` read-only
- File operations restricted to app data directory

## Out of Scope (for this migration)

- Multi-device sync
- Cloud backup
- Email/password reset (kept as local-only)
- Livewire/Vite legacy code removal
