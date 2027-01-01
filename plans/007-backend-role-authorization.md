# Plan 007: Role-Based Authorization Checks on State-Mutating Tauri Command Handlers

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 750cf8f..HEAD -- src-tauri/src/commands.rs`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: security
- **Planned at**: commit `750cf8f`, 2026-07-09

## Why this matters

Currently, several state-mutating Tauri command handlers (like student creation/update/deletion, payment creation/deletion, and fee creation/deletion) only verify that a user session is valid via `auth::check_session`. They do not call `auth::check_role` to check whether the user has authorization to perform these actions. This means any authenticated user (e.g. a user with a `teacher` or `auditor` role) can invoke these backend commands via IPC directly, bypassing the frontend restrictions.

Adding explicit `check_role` calls aligns the Tauri backend security with the frontend permissions.

## Current state

- **In-scope files**:
  - `src-tauri/src/commands.rs` — contains Tauri command handlers.

- **Current code pattern inside `src-tauri/src/commands.rs`**:
  Example of missing check in `cmd_create_student` (line 535):
```rust
#[tauri::command]
pub fn cmd_create_student(state: State<Database>, token: String, ...) -> Result<serde_json::Value, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
```
  Example of existing check in `cmd_delete_classroom` (line 634):
```rust
#[tauri::command]
pub fn cmd_delete_classroom(state: State<Database>, token: String, id: i64) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar"])?;
```

## Commands you will need

| Purpose     | Command        | Expected on success |
|-------------|----------------|---------------------|
| Build check | `cargo check`  | exit 0, compiled    |

## Scope

**In scope**:
- The following handlers inside `src-tauri/src/commands.rs`:
  - `cmd_create_student`
  - `cmd_update_student`
  - `cmd_delete_student`
  - `cmd_import_students`
  - `cmd_create_payment`
  - `cmd_delete_payment`
  - `cmd_create_fee`
  - `cmd_delete_fee`

## Steps

### Step 1: Add role check to student management handlers
Add `let _user = auth::check_role(&_user, &["admin", "registrar"])?;` inside:
1. `cmd_create_student` (immediately after `check_session`)
2. `cmd_update_student` (immediately after `check_session`)
3. `cmd_delete_student` (immediately after `check_session`)
4. `cmd_import_students` (immediately after `check_session`)

**Verify**: `cargo check` succeeds.

### Step 2: Add role check to payment management handlers
Add `let _user = auth::check_role(&_user, &["admin", "registrar"])?;` inside:
1. `cmd_create_payment` (immediately after `check_session`)
2. `cmd_delete_payment` (immediately after `check_session`)

**Verify**: `cargo check` succeeds.

### Step 3: Add role check to fee management handlers
Add `let _user = auth::check_role(&_user, &["admin"])?;` inside:
1. `cmd_create_fee` (immediately after `check_session`)
2. `cmd_delete_fee` (immediately after `check_session`)

**Verify**: `cargo check` succeeds.

## Done criteria

- [x] `cargo check` exits 0.
- [ ] Non-admin/non-registrar users are successfully blocked from adding/deleting students, payments, and fees.
