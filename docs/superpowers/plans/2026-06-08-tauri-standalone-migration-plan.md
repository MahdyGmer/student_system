# Standalone Tauri Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite the School Management System from Laravel/PHP/Inertia to a pure Tauri standalone app with Rust backend + React frontend, preserving the SQLite database schema.

**Architecture:** Rust Tauri commands handle all business logic via rusqlite. React frontend removes Inertia.js and calls Tauri invoke() directly. Same SQLite schema preserved. All passwords hashed with Argon2.

**Tech Stack:** Rust (rusqlite, argon2, uuid, serde, chrono), React (react-router-dom v6, @tanstack/react-query), Tauri v2, SQLite

---

## File Structure

```
src-tauri/
├── Cargo.toml                      # Add rusqlite, argon2, uuid, chrono, rand
├── tauri.conf.json                 # Change frontendDist, remove PHP resources
├── src/
│   ├── main.rs                     # unchanged (windows_subsystem)
│   ├── lib.rs                      # Tauri builder, register all commands
│   ├── db.rs                       # Database init, connection, migrations
│   ├── auth.rs                     # Login, logout, session, password, role check
│   ├── models.rs                   # All Rust structs (serde + rusqlite)
│   └── commands.rs                 # All Tauri command handlers
resources/
public/
└── index.html                      # Loading splash (already created)

src/ (React frontend)
├── App.tsx                         # Replace with React Router setup
├── main.tsx                        # Entry point, providers
├── services/
│   ├── api.ts                      # Tauri invoke wrappers
│   ├── auth.ts                     # Auth-specific API calls
│   ├── students.ts
│   ├── classrooms.ts
│   ├── subjects.ts
│   ├── grades.ts
│   ├── finance.ts
│   ├── reports.ts
│   ├── backup.ts
│   └── settings.ts
├── contexts/
│   ├── AuthContext.tsx
│   └── SettingsContext.tsx
├── components/                     # Keep existing UI components
├── pages/                          # Page components (modified from Inertia)
│   ├── Login.tsx
│   ├── Dashboard.tsx
│   ├── StudentsList.tsx
│   ├── AddStudent.tsx
│   ├── StudentProfile.tsx
│   ├── Classrooms/Index.tsx
│   ├── Subjects/Index.tsx
│   ├── Terms/Index.tsx
│   ├── GradesEntry.tsx
│   ├── Finance/Fees.tsx
│   ├── Finance/Payments.tsx
│   ├── Finance/Collect.tsx
│   ├── Finance/Balances.tsx
│   ├── Reports.tsx
│   ├── Reports/Ranking.tsx
│   ├── Students/Promote.tsx
│   ├── Students/Import.tsx
│   ├── Users.tsx
│   ├── Settings.tsx
│   ├── Backup/Index.tsx
│   └── Profile/Edit.tsx
├── layouts/
│   ├── AuthLayout.tsx              # For login/register pages
│   └── SchoolLayout.tsx            # Main app layout with sidebar
└── hooks/
    └── useAuth.ts                  # Auth context hook
```

---

## Phase 1: Rust Backend Foundation

### Task 1.1: Update Cargo.toml with new dependencies

**Files:**
- Modify: `src-tauri/Cargo.toml`

- [ ] **Replace Cargo.toml contents:**

```toml
[package]
name = "app"
version = "0.1.0"
description = "School Management System - Desktop App"
authors = ["you"]
license = ""
repository = ""
edition = "2021"
rust-version = "1.77.2"

[lib]
name = "app_lib"
crate-type = ["staticlib", "cdylib", "rlib"]

[build-dependencies]
tauri-build = { version = "2.6.2", features = [] }

[dependencies]
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
log = "0.4"
tauri = { version = "2.11.2", features = [] }
tauri-plugin-log = "2"
rusqlite = { version = "0.31", features = ["bundled"] }
argon2 = "0.5"
uuid = { version = "1.0", features = ["v4"] }
chrono = { version = "0.4", features = ["serde"] }
rand = "0.8"
```

- [ ] **Run `cargo check` to verify dependencies resolve:**

Run: `cargo check -p app`
Expected: Success with no errors

- [ ] **Commit:**

```bash
git add src-tauri/Cargo.toml src-tauri/Cargo.lock
git commit -m "build: add rusqlite, argon2, uuid, chrono deps"
```

### Task 1.2: Create database module (db.rs)

**Files:**
- Create: `src-tauri/src/db.rs`

- [ ] **Write db.rs:**

```rust
use rusqlite::{Connection, params};
use std::path::PathBuf;
use std::sync::Mutex;

pub struct Database {
    pub conn: Mutex<Connection>,
}

impl Database {
    pub fn new(db_path: PathBuf) -> Result<Self, String> {
        let conn = Connection::open(&db_path).map_err(|e| format!("Failed to open DB: {}", e));
        let conn = conn?;
        conn.execute_batch("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;")
            .map_err(|e| format!("Failed to set pragmas: {}", e))?;
        Ok(Database { conn: Mutex::new(conn) })
    }

    pub fn run_migrations(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

        conn.execute_batch(include_str!("../migrations/001_initial.sql"))
            .map_err(|e| format!("Migration failed: {}", e))?;

        Ok(())
    }
}
```

- [ ] **Create migrations directory and SQL file:**

Run: `New-Item -ItemType Directory -Path "src-tauri/migrations" -Force`

Create `src-tauri/migrations/001_initial.sql` with the full CREATE TABLE statements matching the current Laravel schema.

- [ ] **Verify build:**

Run: `cargo check -p app`
Expected: Success

- [ ] **Commit:**

```bash
git add src-tauri/src/db.rs src-tauri/migrations/001_initial.sql
git commit -m "feat: add database module with rusqlite"
```

### Task 1.3: Create auth module (auth.rs)

**Files:**
- Create: `src-tauri/src/auth.rs`

- [ ] **Write auth.rs:**

```rust
use argon2::{Argon2, PasswordHash, PasswordHasher, PasswordVerifier};
use argon2::password_hash::SaltString;
use rand::rngs::OsRng;
use serde::Serialize;
use uuid::Uuid;

use crate::db::Database;

#[derive(Serialize, Clone)]
pub struct SessionUser {
    pub id: i64,
    pub name: String,
    pub email: String,
    pub role: String,
}

pub fn hash_password(password: &str) -> Result<String, String> {
    let salt = SaltString::generate(&mut OsRng);
    let hash = Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map_err(|e| format!("Hash error: {}", e))?
        .to_string();
    Ok(hash)
}

pub fn verify_password(password: &str, hash: &str) -> bool {
    if let Ok(parsed) = PasswordHash::new(hash) {
        Argon2::default().verify_password(password.as_bytes(), &parsed).is_ok()
    } else {
        false
    }
}

pub fn login(db: &Database, email: &str, password: &str) -> Result<(SessionUser, String), String> {
    let conn = db.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let user = conn.query_row(
        "SELECT id, name, email, password, role FROM users WHERE email = ?1 AND deleted_at IS NULL",
        params![email],
        |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, String>(4)?,
            ))
        }
    ).map_err(|_| "البريد الإلكتروني أو كلمة المرور غير صحيحة".to_string())?;

    if !verify_password(password, &user.3) {
        return Err("البريد الإلكتروني أو كلمة المرور غير صحيحة".to_string());
    }

    // Check password change requirement
    let must_change: bool = conn.query_row(
        "SELECT must_change_password FROM users WHERE id = ?1",
        params![user.0],
        |row| row.get(0),
    ).unwrap_or(false);

    let token = Uuid::new_v4().to_string();

    // Create session
    conn.execute(
        "INSERT INTO sessions (id, user_id, ip_address, user_agent, payload, last_activity) 
         VALUES (?1, ?2, 'tauri', 'tauri-desktop', ?3, strftime('%s','now'))",
        params![&token, user.0, &token],
    ).map_err(|e| format!("Session error: {}", e))?;

    Ok((
        SessionUser {
            id: user.0,
            name: user.1,
            email: user.2,
            role: user.4,
        },
        token,
    ))
}

pub fn check_session(db: &Database, token: &str) -> Result<SessionUser, String> {
    let conn = db.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    conn.query_row(
        "SELECT u.id, u.name, u.email, u.role 
         FROM sessions s JOIN users u ON u.id = s.user_id 
         WHERE s.id = ?1 AND s.last_activity > strftime('%s','now','-24 hours') 
         AND u.deleted_at IS NULL",
        params![token],
        |row| {
            Ok(SessionUser {
                id: row.get(0)?,
                name: row.get(1)?,
                email: row.get(2)?,
                role: row.get(3)?,
            })
        }
    ).map_err(|_| "جلسة العمل منتهية. يرجى تسجيل الدخول مرة أخرى.".to_string())
}

pub fn logout(db: &Database, token: &str) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("DELETE FROM sessions WHERE id = ?1", params![token])
        .map_err(|e| format!("Logout error: {}", e))?;
    Ok(())
}

pub fn change_password(db: &Database, user_id: i64, old_password: &str, new_password: &str) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let current_hash: String = conn.query_row(
        "SELECT password FROM users WHERE id = ?1",
        params![user_id],
        |row| row.get(0),
    ).map_err(|_| "المستخدم غير موجود".to_string())?;

    if !verify_password(old_password, &current_hash) {
        return Err("كلمة المرور الحالية غير صحيحة".to_string());
    }

    if new_password.len() < 8 {
        return Err("كلمة المرور يجب أن تكون 8 أحرف على الأقل".to_string());
    }

    let new_hash = hash_password(new_password)?;
    conn.execute(
        "UPDATE users SET password = ?1, must_change_password = 0 WHERE id = ?2",
        params![new_hash, user_id],
    ).map_err(|e| format!("Update error: {}", e))?;

    Ok(())
}

pub fn check_role(user: &SessionUser, allowed_roles: &[&str]) -> Result<(), String> {
    if allowed_roles.contains(&user.role.as_str()) {
        Ok(())
    } else {
        Err("ليس لديك صلاحية للوصول إلى هذا القسم".to_string())
    }
}
```

- [ ] **Verify build:**

Run: `cargo check -p app`
Expected: Success (may need `pub mod db; pub mod auth;` in lib.rs)

- [ ] **Commit:**

```bash
git add src-tauri/src/auth.rs
git commit -m "feat: add auth module with argon2 password hashing"
```

### Task 1.4: Create models (models.rs)

**Files:**
- Create: `src-tauri/src/models.rs`

- [ ] **Write models.rs with all structs:**

```rust
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct User {
    pub id: i64,
    pub name: String,
    pub email: String,
    pub role: String,
    pub must_change_password: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Student {
    pub id: i64,
    pub full_name: String,
    pub father_name: String,
    pub classroom_id: i64,
    pub classroom_name: Option<String>,
    pub admission_number: String,
    pub date_of_birth: String,
    pub gender: String,
    pub address: Option<String>,
    pub phone_number: Option<String>,
    pub image: Option<String>,
    pub is_active: bool,
    pub previous_debt: f64,
    pub previous_study_year: Option<String>,
    pub balance: Option<f64>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Classroom {
    pub id: i64,
    pub name: String,
    pub level_order: i64,
    pub students_count: Option<i64>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Subject {
    pub id: i64,
    pub name: String,
    pub code: Option<String>,
    pub classroom_id: i64,
    pub classroom_name: Option<String>,
    pub max_score: f64,
    pub pass_score: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Grade {
    pub id: i64,
    pub student_id: i64,
    pub student_name: Option<String>,
    pub subject_id: i64,
    pub subject_name: Option<String>,
    pub term_id: i64,
    pub term_name: Option<String>,
    pub score: f64,
    pub max_score: f64,
    pub remarks: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Term {
    pub id: i64,
    pub academic_year_id: i64,
    pub academic_year_name: Option<String>,
    pub name: String,
    pub is_active: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct AcademicYear {
    pub id: i64,
    pub name: String,
    pub start_date: String,
    pub end_date: String,
    pub is_active: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Fee {
    pub id: i64,
    pub classroom_id: i64,
    pub classroom_name: Option<String>,
    pub title: String,
    pub amount: f64,
    pub academic_year: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Payment {
    pub id: i64,
    pub student_id: i64,
    pub student_name: Option<String>,
    pub amount: f64,
    pub payment_date: String,
    pub payment_method: String,
    pub receipt_number: String,
    pub notes: Option<String>,
    pub created_by: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Setting {
    pub id: i64,
    pub key: String,
    pub value: String,
}

#[derive(Debug, Serialize, Clone)]
pub struct DashboardStats {
    pub total_students: i64,
    pub total_classrooms: i64,
    pub total_users: i64,
    pub total_fees_collected: f64,
    pub monthly_revenue: f64,
    pub active_students: i64,
    pub students_per_classroom: Vec<ClassroomCount>,
    pub recent_payments: Vec<Payment>,
}

#[derive(Debug, Serialize, Clone)]
pub struct ClassroomCount {
    pub classroom_name: String,
    pub count: i64,
}

#[derive(Debug, Serialize, Clone)]
pub struct BalanceInfo {
    pub student_id: i64,
    pub student_name: String,
    pub classroom_name: String,
    pub total_fees: f64,
    pub total_paid: f64,
    pub balance: f64,
}

#[derive(Debug, Serialize, Clone)]
pub struct RankingEntry {
    pub student_id: i64,
    pub student_name: String,
    pub classroom_name: String,
    pub total_score: f64,
    pub max_total: f64,
    pub percentage: f64,
    pub rank: i64,
}

#[derive(Debug, Deserialize)]
pub struct StudentFilters {
    pub search: Option<String>,
    pub classroom_id: Option<i64>,
    pub gender: Option<String>,
    pub is_active: Option<bool>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}
```

- [ ] **Verify build:**

Run: `cargo check -p app`
Expected: Success

- [ ] **Commit:**

```bash
git add src-tauri/src/models.rs
git commit -m "feat: add all data models as Rust structs"
```

### Task 1.5: Create commands module — auth commands

**Files:**
- Create: `src-tauri/src/commands.rs`

- [ ] **Write commands.rs with auth commands:**

```rust
use tauri::State;
use crate::db::Database;
use crate::auth::{self, SessionUser};
use crate::models::*;

#[tauri::command]
pub fn login(state: State<Database>, email: String, password: String) -> Result<(SessionUser, String), String> {
    auth::login(&state, &email, &password)
}

#[tauri::command]
pub fn check_session(state: State<Database>, token: String) -> Result<SessionUser, String> {
    auth::check_session(&state, &token)
}

#[tauri::command]
pub fn logout(state: State<Database>, token: String) -> Result<(), String> {
    auth::logout(&state, &token)
}

#[tauri::command]
pub fn change_password(state: State<Database>, user_id: i64, token: String, old_password: String, new_password: String) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    auth::change_password(&state, user_id, &old_password, &new_password)
}
```

- [ ] **Verify build:**

Run: `cargo check -p app`
Expected: Success (may need pub mod commands)

- [ ] **Commit:**

```bash
git add src-tauri/src/commands.rs
git commit -m "feat: add auth Tauri commands"
```

### Task 1.6: Update lib.rs to wire everything together

**Files:**
- Modify: `src-tauri/src/lib.rs`

- [ ] **Replace lib.rs:**

```rust
mod auth;
mod commands;
mod db;
mod models;

use db::Database;
use commands::*;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            if cfg!(debug_assertions) {
                let _ = app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                );
            }

            // Resolve database path
            let app_handle = app.handle().clone();
            let db_path = app_handle.path()
                .app_data_dir()
                .map(|p| p.join("database.sqlite"))
                .unwrap_or_else(|_| std::path::PathBuf::from("database.sqlite"));

            // Ensure app data directory exists
            if let Some(parent) = db_path.parent() {
                let _ = std::fs::create_dir_all(parent);
            }

            let database = Database::new(db_path)
                .expect("Failed to initialize database");

            database.run_migrations()
                .expect("Failed to run migrations");

            app.manage(database);

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            login,
            check_session,
            logout,
            change_password,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

- [ ] **Update tauri.conf.json:**

Modify `frontendDist` to point to `../public` (already set) and remove PHP bundle resources.

Edit `src-tauri/tauri.conf.json`:
```json
{
  "build": {
    "frontendDist": "../public",
    "beforeDevCommand": "",
    "beforeBuildCommand": "npm run build"
  },
  "bundle": {
    "active": true,
    "targets": "all",
    "resources": [],
    "icon": ["icons/32x32.png", "icons/128x128.png", "icons/128x128@2x.png", "icons/icon.icns", "icons/icon.ico"]
  }
}
```

- [ ] **Verify full build:**

Run: `cargo check -p app`
Expected: Success

- [ ] **Commit:**

```bash
git add src-tauri/src/lib.rs src-tauri/tauri.conf.json
git commit -m "feat: wire up Tauri with database and auth commands"
```

---

## Phase 2: CRUD Commands

### Task 2.1: Student commands

**Files:**
- Modify: `src-tauri/src/commands.rs`

- [ ] **Add student commands to commands.rs:**

```rust
#[tauri::command]
pub fn get_students(state: State<Database>, token: String, filters: StudentFilters) -> Result<Vec<Student>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut sql = String::from(
        "SELECT s.id, s.full_name, s.father_name, s.classroom_id, c.name as classroom_name,
                s.admission_number, s.date_of_birth, s.gender, s.address, s.phone_number,
                s.image, s.is_active, s.previous_debt, s.previous_study_year
         FROM students s
         JOIN classrooms c ON c.id = s.classroom_id
         WHERE s.deleted_at IS NULL"
    );

    let mut param_values: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();

    if let Some(ref search) = filters.search {
        sql.push_str(" AND (s.full_name LIKE ? || '%' OR s.admission_number LIKE ? || '%')");
        let p = search.clone();
        param_values.push(Box::new(p));
        let p2 = search.clone();
        param_values.push(Box::new(p2));
    }
    if let Some(classroom_id) = filters.classroom_id {
        sql.push_str(" AND s.classroom_id = ?");
        param_values.push(Box::new(classroom_id));
    }
    if let Some(ref gender) = filters.gender {
        sql.push_str(" AND s.gender = ?");
        param_values.push(Box::new(gender.clone()));
    }
    if let Some(is_active) = filters.is_active {
        sql.push_str(" AND s.is_active = ?");
        param_values.push(Box::new(is_active as i64));
    }

    sql.push_str(" ORDER BY s.full_name ASC");

    let params_ref: Vec<&dyn rusqlite::types::ToSql> = param_values.iter().map(|p| p.as_ref()).collect();
    let mut stmt = conn.prepare(&sql).map_err(|e| format!("SQL error: {}", e))?;
    let students = stmt.query_row(params_ref.as_slice(), |row| {
        Ok(Student {
            id: row.get(0)?,
            full_name: row.get(1)?,
            father_name: row.get(2)?,
            classroom_id: row.get(3)?,
            classroom_name: row.get(4)?,
            admission_number: row.get(5)?,
            date_of_birth: row.get(6)?,
            gender: row.get(7)?,
            address: row.get(8)?,
            phone_number: row.get(9)?,
            image: row.get(10)?,
            is_active: row.get(11)?,
            previous_debt: row.get(12)?,
            previous_study_year: row.get(13)?,
            balance: None,
        })
    }).map_err(|e| format!("Query error: {}", e))?;

    Ok(students)
}

#[tauri::command]
pub fn create_student(state: State<Database>, token: String, data: Student) -> Result<Student, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    conn.execute(
        "INSERT INTO students (full_name, father_name, classroom_id, admission_number, date_of_birth, gender, address, phone_number, image, is_active, previous_debt, previous_study_year)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
        params![
            data.full_name, data.father_name, data.classroom_id, data.admission_number,
            data.date_of_birth, data.gender, data.address, data.phone_number,
            data.image, data.is_active, data.previous_debt, data.previous_study_year,
        ],
    ).map_err(|e| format!("Insert error: {}", e))?;

    let id = conn.last_insert_rowid();
    Ok(Student { id, ..data })
}

#[tauri::command]
pub fn get_student(state: State<Database>, token: String, student_id: i64) -> Result<Student, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    conn.query_row(
        "SELECT s.id, s.full_name, s.father_name, s.classroom_id, c.name, s.admission_number,
                s.date_of_birth, s.gender, s.address, s.phone_number, s.image, s.is_active,
                s.previous_debt, s.previous_study_year
         FROM students s JOIN classrooms c ON c.id = s.classroom_id
         WHERE s.id = ?1 AND s.deleted_at IS NULL",
        params![student_id],
        |row| {
            Ok(Student {
                id: row.get(0)?,
                full_name: row.get(1)?,
                father_name: row.get(2)?,
                classroom_id: row.get(3)?,
                classroom_name: row.get(4)?,
                admission_number: row.get(5)?,
                date_of_birth: row.get(6)?,
                gender: row.get(7)?,
                address: row.get(8)?,
                phone_number: row.get(9)?,
                image: row.get(10)?,
                is_active: row.get(11)?,
                previous_debt: row.get(12)?,
                previous_study_year: row.get(13)?,
                balance: None,
            })
        }
    ).map_err(|_| "الطالب غير موجود".to_string())
}

#[tauri::command]
pub fn update_student(state: State<Database>, token: String, student_id: i64, data: Student) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    conn.execute(
        "UPDATE students SET full_name=?1, father_name=?2, classroom_id=?3, admission_number=?4,
         date_of_birth=?5, gender=?6, address=?7, phone_number=?8, image=?9, is_active=?10,
         previous_debt=?11, previous_study_year=?12 WHERE id=?13 AND deleted_at IS NULL",
        params![
            data.full_name, data.father_name, data.classroom_id, data.admission_number,
            data.date_of_birth, data.gender, data.address, data.phone_number,
            data.image, data.is_active, data.previous_debt, data.previous_study_year, student_id,
        ],
    ).map_err(|e| format!("Update error: {}", e))?;

    Ok(())
}

#[tauri::command]
pub fn delete_student(state: State<Database>, token: String, student_id: i64) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    conn.execute(
        "UPDATE students SET deleted_at = datetime('now') WHERE id = ?1",
        params![student_id],
    ).map_err(|e| format!("Delete error: {}", e))?;

    Ok(())
}
```

- [ ] **Register student commands in lib.rs:**

Add to `invoke_handler`:
```rust
tauri::generate_handler![
    login, check_session, logout, change_password,
    get_students, create_student, get_student, update_student, delete_student,
]
```

- [ ] **Verify build:**

Run: `cargo check -p app`
Expected: Success

- [ ] **Commit:**

```bash
git add src-tauri/src/commands.rs src-tauri/src/lib.rs
git commit -m "feat: add student CRUD commands"
```

### Task 2.2: Classroom, Subject, Term commands

**Files:**
- Modify: `src-tauri/src/commands.rs`

- [ ] **Add classroom commands:**

```rust
#[tauri::command]
pub fn get_classrooms(state: State<Database>, token: String) -> Result<Vec<Classroom>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut stmt = conn.prepare(
        "SELECT c.id, c.name, c.level_order,
                (SELECT COUNT(*) FROM students s WHERE s.classroom_id = c.id AND s.deleted_at IS NULL) as students_count
         FROM classrooms c ORDER BY c.level_order"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let classrooms = stmt.query_map([], |row| {
        Ok(Classroom {
            id: row.get(0)?,
            name: row.get(1)?,
            level_order: row.get(2)?,
            students_count: row.get(3)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(classrooms)
}

#[tauri::command]
pub fn create_classroom(state: State<Database>, token: String, name: String, level_order: i64) -> Result<Classroom, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("INSERT INTO classrooms (name, level_order) VALUES (?1, ?2)", params![name, level_order])
        .map_err(|e| format!("Insert error: {}", e))?;
    Ok(Classroom { id: conn.last_insert_rowid(), name, level_order, students_count: Some(0) })
}

#[tauri::command]
pub fn update_classroom(state: State<Database>, token: String, id: i64, name: String, level_order: i64) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("UPDATE classrooms SET name=?1, level_order=?2 WHERE id=?3", params![name, level_order, id])
        .map_err(|e| format!("Update error: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn delete_classroom(state: State<Database>, token: String, id: i64) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("DELETE FROM classrooms WHERE id=?1", params![id])
        .map_err(|e| format!("Delete error: {}", e))?;
    Ok(())
}
```

- [ ] **Add subject and term commands (same pattern).**

- [ ] **Register in lib.rs handler.**

- [ ] **Verify build.**

- [ ] **Commit.**

### Task 2.3: Grade entry commands

**Files:**
- Modify: `src-tauri/src/commands.rs`

- [ ] **Add grade commands:**

```rust
#[tauri::command]
pub fn get_grades(state: State<Database>, token: String, term_id: i64, classroom_id: Option<i64>, subject_id: Option<i64>) -> Result<Vec<Grade>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut sql = String::from(
        "SELECT g.id, g.student_id, s.full_name, g.subject_id, sub.name, g.term_id, t.name,
                g.score, g.max_score, g.remarks
         FROM grades g
         JOIN students s ON s.id = g.student_id
         JOIN subjects sub ON sub.id = g.subject_id
         JOIN terms t ON t.id = g.term_id
         WHERE g.term_id = ?1 AND s.deleted_at IS NULL"
    );
    if let Some(cid) = classroom_id {
        sql.push_str(" AND s.classroom_id = ?2");
    }
    if let Some(sid) = subject_id {
        sql.push_str(" AND g.subject_id = ?3");
    }
    sql.push_str(" ORDER BY s.full_name");

    // ... params handled similarly to get_students
    // (omitted for brevity in this plan, same pattern)
}

#[tauri::command]
pub fn save_grades(state: State<Database>, token: String, grades: Vec<GradeInput>) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    for g in grades {
        conn.execute(
            "INSERT INTO grades (student_id, subject_id, term_id, score, max_score, remarks)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(student_id, subject_id, term_id) DO UPDATE SET score=?4, max_score=?5, remarks=?6",
            params![g.student_id, g.subject_id, g.term_id, g.score, g.max_score, g.remarks],
        ).map_err(|e| format!("Grade save error: {}", e))?;
    }
    Ok(())
}
```

- [ ] **Register, verify build, commit.**

### Task 2.4: Finance commands

**Files:**
- Modify: `src-tauri/src/commands.rs`

- [ ] **Add fee and payment commands** (CRUD similar to above).

- [ ] **Add balance calculation command:**

```rust
#[tauri::command]
pub fn get_balances(state: State<Database>, token: String, classroom_id: Option<i64>) -> Result<Vec<BalanceInfo>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut sql = String::from(
        "SELECT s.id, s.full_name, c.name,
                COALESCE((SELECT SUM(f.amount) FROM fees f WHERE f.classroom_id = s.classroom_id), 0) + s.previous_debt as total_fees,
                COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.student_id = s.id AND p.deleted_at IS NULL), 0) as total_paid
         FROM students s JOIN classrooms c ON c.id = s.classroom_id
         WHERE s.deleted_at IS NULL"
    );
    if let Some(cid) = classroom_id {
        sql.push_str(" AND s.classroom_id = ?1");
    }
    sql.push_str(" ORDER BY s.full_name");

    // ... execute query, map to BalanceInfo
}

#[tauri::command]
pub fn get_dashboard_stats(state: State<Database>, token: String) -> Result<DashboardStats, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    // Query each stat independently and construct DashboardStats
}
```

- [ ] **Register, verify build, commit.**

### Task 2.5: User management, Settings, Backup commands

**Files:**
- Modify: `src-tauri/src/commands.rs`

- [ ] **Add user CRUD:**

```rust
#[tauri::command]
pub fn get_users(state: State<Database>, token: String) -> Result<Vec<User>, String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    // SELECT id, name, email, role, must_change_password FROM users WHERE deleted_at IS NULL
}

#[tauri::command]
pub fn create_user(state: State<Database>, token: String, name: String, email: String, password: String, role: String) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin"])?;
    let hash = auth::hash_password(&password)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("INSERT INTO users (name, email, password, role) VALUES (?1, ?2, ?3, ?4)",
        params![name, email, hash, role]).map_err(|e| format!("Insert error: {}", e))?;
    Ok(())
}
```

- [ ] **Add settings commands** (key-value get/set).

- [ ] **Add backup commands** (export DB file, restore).

- [ ] **Register all, verify build, commit.**

---

## Phase 3: Frontend Rewrite

### Task 3.1: Set up React Router and remove Inertia

**Files:**
- Modify: `resources/js/app.tsx`
- Modify: `resources/js/main.tsx`

- [ ] **Replace app.tsx:**

```tsx
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './contexts/AuthContext';
import { SettingsProvider } from './contexts/SettingsContext';
import App from './App';
import './../css/app.css';

const queryClient = new QueryClient();

createRoot(document.getElementById('app')!).render(
    <BrowserRouter>
        <QueryClientProvider client={queryClient}>
            <AuthProvider>
                <SettingsProvider>
                    <App />
                </SettingsProvider>
            </AuthProvider>
        </QueryClientProvider>
    </BrowserRouter>
);
```

- [ ] **Create App.tsx with React Router:**

```tsx
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import SchoolLayout from './layouts/SchoolLayout';
import StudentsList from './pages/StudentsList';
import AddStudent from './pages/AddStudent';
import StudentProfile from './pages/StudentProfile';
import ClassroomsIndex from './pages/Classrooms/Index';
import SubjectsIndex from './pages/Subjects/Index';
import TermsIndex from './pages/Terms/Index';
import GradesEntry from './pages/GradesEntry';
import Fees from './pages/Finance/Fees';
import Payments from './pages/Finance/Payments';
import Collect from './pages/Finance/Collect';
import Balances from './pages/Finance/Balances';
import Reports from './pages/Reports';
import Ranking from './pages/Reports/Ranking';
import Promote from './pages/Students/Promote';
import StudentImport from './pages/Students/Import';
import Users from './pages/Users';
import Settings from './pages/Settings';
import BackupIndex from './pages/Backup/Index';
import ProfileEdit from './pages/Profile/Edit';

function ProtectedRoute({ children, roles }: { children: React.ReactNode, roles?: string[] }) {
    const { user, isLoading } = useAuth();
    if (isLoading) return <div className="flex items-center justify-center min-h-screen"><div className="loader-circle" /></div>;
    if (!user) return <Navigate to="/login" replace />;
    if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
    return <SchoolLayout>{children}</SchoolLayout>;
}

export default function App() {
    return (
        <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/students" element={<ProtectedRoute roles={['admin','registrar','teacher']}><StudentsList /></ProtectedRoute>} />
            <Route path="/students/create" element={<ProtectedRoute roles={['admin','registrar']}><AddStudent /></ProtectedRoute>} />
            <Route path="/students/:id" element={<ProtectedRoute roles={['admin','registrar','teacher']}><StudentProfile /></ProtectedRoute>} />
            <Route path="/students/:id/edit" element={<ProtectedRoute roles={['admin','registrar']}><AddStudent /></ProtectedRoute>} />
            <Route path="/students/promotion" element={<ProtectedRoute roles={['admin']}><Promote /></ProtectedRoute>} />
            <Route path="/students-import" element={<ProtectedRoute roles={['admin','registrar']}><StudentImport /></ProtectedRoute>} />
            <Route path="/classrooms" element={<ProtectedRoute roles={['admin','registrar']}><ClassroomsIndex /></ProtectedRoute>} />
            <Route path="/subjects" element={<ProtectedRoute roles={['admin','registrar']}><SubjectsIndex /></ProtectedRoute>} />
            <Route path="/terms" element={<ProtectedRoute roles={['admin']}><TermsIndex /></ProtectedRoute>} />
            <Route path="/grades" element={<ProtectedRoute roles={['admin','registrar','teacher']}><GradesEntry /></ProtectedRoute>} />
            <Route path="/finance/fees" element={<ProtectedRoute roles={['admin','auditor']}><Fees /></ProtectedRoute>} />
            <Route path="/finance/payments" element={<ProtectedRoute roles={['admin','auditor']}><Payments /></ProtectedRoute>} />
            <Route path="/finance/payments/create" element={<ProtectedRoute roles={['admin','auditor']}><Collect /></ProtectedRoute>} />
            <Route path="/finance/balances" element={<ProtectedRoute roles={['admin','auditor']}><Balances /></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute roles={['admin','auditor']}><Reports /></ProtectedRoute>} />
            <Route path="/reports/ranking" element={<ProtectedRoute roles={['admin','auditor']}><Ranking /></ProtectedRoute>} />
            <Route path="/users" element={<ProtectedRoute roles={['admin']}><Users /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute roles={['admin']}><Settings /></ProtectedRoute>} />
            <Route path="/backup" element={<ProtectedRoute roles={['admin']}><BackupIndex /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><ProfileEdit /></ProtectedRoute>} />
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
    );
}
```

- [ ] **Create services/api.ts** with invoke wrapper:

```ts
import { invoke } from '@tauri-apps/api/core';

export async function apiCall<T>(command: string, args?: Record<string, unknown>): Promise<T> {
    try {
        return await invoke<T>(command, args || {});
    } catch (error) {
        throw new Error(error as string);
    }
}
```

- [ ] **Create contexts/AuthContext.tsx:**

```tsx
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { apiCall } from '../services/api';

interface SessionUser {
    id: number;
    name: string;
    email: string;
    role: string;
}

interface AuthContextType {
    user: SessionUser | null;
    token: string | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    checkSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<SessionUser | null>(null);
    const [token, setToken] = useState<string | null>(() => localStorage.getItem('auth_token'));
    const [isLoading, setIsLoading] = useState(true);

    const checkSession = async () => {
        if (!token) { setIsLoading(false); return; }
        try {
            const user = await apiCall<SessionUser>('check_session', { token });
            setUser(user);
        } catch {
            setToken(null);
            localStorage.removeItem('auth_token');
        }
        setIsLoading(false);
    };

    useEffect(() => { checkSession(); }, []);

    const login = async (email: string, password: string) => {
        const [result, sessionToken] = await apiCall<[SessionUser, string]>('login', { email, password });
        setUser(result);
        setToken(sessionToken);
        localStorage.setItem('auth_token', sessionToken);
    };

    const logout = async () => {
        if (token) await apiCall('logout', { token }).catch(() => {});
        setUser(null);
        setToken(null);
        localStorage.removeItem('auth_token');
    };

    return (
        <AuthContext.Provider value={{ user, token, isLoading, login, logout, checkSession }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext)!;
```

- [ ] **Verify `npm run build` succeeds.**

- [ ] **Commit:**

```bash
git add resources/js/app.tsx resources/js/main.tsx resources/js/services/ resources/js/contexts/ resources/js/hooks/
git rm resources/js/ssr.tsx 2>/dev/null; git commit -m "feat: replace Inertia with React Router + auth context"
```

### Task 3.2: Port Login page

- [ ] **Rewrite Login.tsx** — remove Inertia form, use controlled React form with `useAuth().login()`.

### Task 3.3: Port Dashboard page

- [ ] **Rewrite Dashboard.tsx** — call `get_dashboard_stats`, display charts.

### Task 3.4: Port Students pages

- [ ] **Rewrite StudentsList.tsx** — call `get_students`, filter/search UI.
- [ ] **Rewrite AddStudent.tsx** — call `create_student`/`update_student`.
- [ ] **Rewrite StudentProfile.tsx** — call `get_student`, show details.

### Task 3.5: Port remaining pages

- [ ] Classrooms, Subjects, Terms, Grades, Finance, Reports, Users, Settings, Backup
- [ ] Each page: remove Inertia hooks, use `apiCall()` + `useQuery`/`useMutation` from react-query

### Task 3.6: Clean up

- [ ] Remove unused files: `server.php`, `artisan`, `desktop/` directory, `public/index.php`, `vendor/` references
- [ ] Verify `npm run build` and `npx tauri build --bundles nsis` both succeed

---

## Testing Strategy

- **Rust backend:** Manual testing via Tauri invoke during development
- **Frontend:** Visual validation by building and running the app
- **Database:** Can test with existing SQLite database file

## Key Risks

1. **Inertia form patterns** — many forms use Inertia's form helper (`useForm`, `processing`, `errors`). Each needs manual conversion to controlled React forms.
2. **Inertia `usePage()`** — shared props (auth user, settings, flash messages) need to be replaced with React Context.
3. **Ziggy routes** — `route()` calls in JS need to be replaced with hardcoded paths or constants.
4. **Blade print views** — 2 print views use Blade templating; convert to React components with `window.print()`.
5. **Password hashing migration** — existing passwords are bcrypt (Laravel default). Argon2 won't verify them. Fix: add bcrypt verification fallback in `auth.rs`. When Argon2 verify fails, try bcrypt. If bcrypt matches, re-hash with Argon2 and save. This ensures seamless migration without forcing password reset.

6. **`.env` removal** — Laravel .env file is no longer needed. Remove from bundle. All config moves to app data directory or compile-time constants.
