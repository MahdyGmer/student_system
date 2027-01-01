# Plan 006: Safe Database Restore via rusqlite Backup API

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
- **Risk**: MED
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `750cf8f`, 2026-07-09

## Why this matters

Currently, when a database restore is requested, the application attempts to copy the backup file directly over the active database file (`database.sqlite`) using `std::fs::copy`. Because the SQLite database connection is kept open by Tauri throughout the application's lifecycle, on Windows this file is locked, leading to a permission error (`Access is denied` or `file is in use`). On other systems, overwriting the active file can corrupt the connection state. 

Using the SQLite Backup API allows us to dynamically copy the contents of the backup database file into the open destination database connection in memory/on disk without closing or corrupting the open connection handles.

## Current state

- **In-scope files**:
  - `src-tauri/src/commands.rs` — contains the restore commands `cmd_restore_backup` and `cmd_restore_backup_custom`.

- **Current code in `src-tauri/src/commands.rs`**:
```rust
#[tauri::command]
pub fn cmd_restore_backup(state: State<Database>, token: String, filename: String) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    auth::check_role(&_user, &["admin"])?;

    let backup_file = state.data_dir.join("backups").join(&filename);
    let db_path = state.db_dir.join("database.sqlite");

    if !backup_file.exists() {
        return Err("ملف النسخة الاحتياطية غير موجود".to_string());
    }

    std::fs::copy(&backup_file, &db_path).map_err(|e| format!("فشل استعادة النسخة: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn cmd_restore_backup_custom(state: State<Database>, token: String) -> Result<Option<String>, String> {
    let _user = auth::check_session(&state, &token)?;
    auth::check_role(&_user, &["admin"])?;

    let file_path = rfd::FileDialog::new()
        .add_filter("SQLite Database", &["sqlite", "db"])
        .pick_file();

    let path = match file_path {
        Some(p) => p,
        None => return Ok(None),
    };

    // Checkpoint WAL
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    let _ = conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");

    let db_path = state.db_dir.join("database.sqlite");
    std::fs::copy(&path, &db_path).map_err(|e| format!("فشل استعادة النسخة الاحتياطية: {}", e))?;

    Ok(Some(path.to_string_lossy().to_string()))
}
```

- **Exemplar for Backup API**:
  We already have a safe backup function in `src-tauri/src/db.rs` which can be used or adapted:
```rust
pub fn perform_backup(src_conn: &rusqlite::Connection, dest_path: &std::path::Path) -> Result<(), rusqlite::Error> { ... }
```
  For restoring, we want the inverse: open the source backup file, lock the destination active connection (`state.conn`), and perform backup from the source connection to the destination connection.

## Commands you will need

| Purpose     | Command        | Expected on success |
|-------------|----------------|---------------------|
| Build check | `cargo check`  | exit 0, compiled    |

## Scope

**In scope**:
- `src-tauri/src/commands.rs` (modify `cmd_restore_backup` and `cmd_restore_backup_custom`)

**Out of scope**:
- Direct file modification outside the command handlers.
- Modifying the frontend backup list logic.

## Steps

### Step 1: Implement Safe Restore Helper in `commands.rs` or `db.rs`
Instead of copying the database file directly, write a helper function to copy data via the Backup API from a source file into a locked destination connection:
```rust
fn perform_restore(src_path: &std::path::Path, dest_conn: &rusqlite::Connection) -> Result<(), rusqlite::Error> {
    let src_conn = rusqlite::Connection::open(src_path)?;
    let backup = rusqlite::backup::Backup::new(&src_conn, dest_conn)?;
    backup.run_to_completion(100, std::time::Duration::from_millis(10), None)?;
    Ok(())
}
```

**Verify**: Run `cargo check` to ensure the helper function compiles successfully.

### Step 2: Refactor `cmd_restore_backup` to use `perform_restore`
Update `cmd_restore_backup` to lock the connection and call `perform_restore`:
```rust
#[tauri::command]
pub fn cmd_restore_backup(state: State<Database>, token: String, filename: String) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    auth::check_role(&_user, &["admin"])?;

    let backup_file = state.data_dir.join("backups").join(&filename);
    if !backup_file.exists() {
        return Err("ملف النسخة الاحتياطية غير موجود".to_string());
    }

    let dest_conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    
    // Perform SQLite restore into the open active connection
    perform_restore(&backup_file, &dest_conn)
        .map_err(|e| format!("فشل استعادة النسخة الاحتياطية: {}", e))?;

    Ok(())
}
```

**Verify**: `cargo check` succeeds.

### Step 3: Refactor `cmd_restore_backup_custom` to use `perform_restore`
Update `cmd_restore_backup_custom` similarly:
```rust
#[tauri::command]
pub fn cmd_restore_backup_custom(state: State<Database>, token: String) -> Result<Option<String>, String> {
    let _user = auth::check_session(&state, &token)?;
    auth::check_role(&_user, &["admin"])?;

    let file_path = rfd::FileDialog::new()
        .add_filter("SQLite Database", &["sqlite", "db"])
        .pick_file();

    let path = match file_path {
        Some(p) => p,
        None => return Ok(None),
    };

    let dest_conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    
    // Perform SQLite restore into the open active connection
    perform_restore(&path, &dest_conn)
        .map_err(|e| format!("فشل استعادة النسخة الاحتياطية: {}", e))?;

    Ok(Some(path.to_string_lossy().to_string()))
}
```

**Verify**: `cargo check` succeeds.

## Done criteria

- [x] `cargo check` exits 0 with no compiler errors.
- [ ] Database can be restored successfully inside the Tauri runtime without locking errors.

## STOP conditions

- If the helper function cannot obtain the source connection due to SQLite errors, stop and report.
