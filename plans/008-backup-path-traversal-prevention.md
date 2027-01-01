# Plan 008: Backup Path Traversal Prevention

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

The command handlers `cmd_restore_backup` and `cmd_delete_backup` construct a file path by directly joining the user-supplied `filename` parameter with the application's backups directory (`state.data_dir.join("backups").join(&filename)`). 

If a user supplies a path containing directory traversal sequences (e.g. `../../`), they could traverse outside the backups folder and delete or read/restore any SQLite file on the filesystem. Sanitizing the filename parameter to extract only the base name ensures that all file operations are securely confined to the backups directory.

## Current state

- **In-scope files**:
  - `src-tauri/src/commands.rs` — contains Tauri command handlers.

- **Current code in `src-tauri/src/commands.rs`**:
  In `cmd_restore_backup` (line 1778):
```rust
#[tauri::command]
pub fn cmd_restore_backup(state: State<Database>, token: String, filename: String) -> Result<(), String> {
...
    let backup_file = state.data_dir.join("backups").join(&filename);
```
  In `cmd_delete_backup` (line 1827):
```rust
#[tauri::command]
pub fn cmd_delete_backup(state: State<Database>, token: String, filename: String) -> Result<(), String> {
...
    let backup_file = state.data_dir.join("backups").join(&filename);
```

## Commands you will need

| Purpose     | Command        | Expected on success |
|-------------|----------------|---------------------|
| Build check | `cargo check`  | exit 0, compiled    |

## Scope

**In scope**:
- Sanitizing the `filename` parameter in `cmd_restore_backup` and `cmd_delete_backup` inside `src-tauri/src/commands.rs`.

## Steps

### Step 1: Sanitize filename in `cmd_restore_backup`
Update `cmd_restore_backup` to extract the base name:
```rust
#[tauri::command]
pub fn cmd_restore_backup(state: State<Database>, token: String, filename: String) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    auth::check_role(&_user, &["admin"])?;

    // Extract base filename to prevent path traversal
    let safe_filename = std::path::Path::new(&filename)
        .file_name()
        .and_then(|f| f.to_str())
        .ok_or_else(|| "اسم الملف غير صالح".to_string())?;

    let backup_file = state.data_dir.join("backups").join(safe_filename);
    ...
```

**Verify**: `cargo check` succeeds.

### Step 2: Sanitize filename in `cmd_delete_backup`
Update `cmd_delete_backup` similarly:
```rust
#[tauri::command]
pub fn cmd_delete_backup(state: State<Database>, token: String, filename: String) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    auth::check_role(&_user, &["admin"])?;

    // Extract base filename to prevent path traversal
    let safe_filename = std::path::Path::new(&filename)
        .file_name()
        .and_then(|f| f.to_str())
        .ok_or_else(|| "اسم الملف غير صالح".to_string())?;

    let backup_file = state.data_dir.join("backups").join(safe_filename);
    ...
```

**Verify**: `cargo check` succeeds.

## Done criteria

- [x] `cargo check` exits 0.
- [ ] Relative paths containing `..` or `/` in `filename` parameters are successfully neutralized.
