# Plan 002: Implement Transaction-Safe SQLite Database Backups

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 750cf8f..HEAD -- src-tauri/src/`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: reliability
- **Planned at**: commit `750cf8f`, 2026-07-08

## Why this matters

The auto-backup thread in [lib.rs](file:///d:/SCHOO_BSHIAR_KHIER/src-tauri/src/lib.rs) and the manual backup commands in [commands.rs](file:///d:/SCHOO_BSHIAR_KHIER/src-tauri/src/commands.rs) currently copy the SQLite file on disk using `std::fs::copy`. If a write transaction is committed or in progress at the exact moment the copy occurs, the copied file can end up corrupt (e.g. invalid headers or half-written WAL pages).
Replacing this with the native `rusqlite` backup API ensures that database page copies are performed safely in a transactionally-consistent state, protecting the user's data from accidental corruption.

## Current state

- **In-scope files**:
  - `src-tauri/src/db.rs` — Contains the `Database` structure. We will implement `perform_backup` here.
  - `src-tauri/src/lib.rs` — Contains the background auto-backup scheduler.
  - `src-tauri/src/commands.rs` — Contains the manual backup commands.

Excerpts from [lib.rs](file:///d:/SCHOO_BSHIAR_KHIER/src-tauri/src/lib.rs#L123-L127):
```rust
                        // Checkpoint WAL and copy
                        if conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);").is_ok() {
                            let _ = std::fs::copy(&auto_backup_path, &backup_file);
                        }
```

Excerpts from [commands.rs](file:///d:/SCHOO_BSHIAR_KHIER/src-tauri/src/commands.rs#L1739-L1741):
```rust
    let db_path = state.data_dir.join("database.sqlite");
    std::fs::copy(&db_path, &backup_file).map_err(|e| format!("فشل النسخ الاحتياطي: {}", e))?;
```

And lines 1778-1780:
```rust
    let db_path = state.data_dir.join("database.sqlite");
    std::fs::copy(&db_path, &dest_path).map_err(|e| format!("فشل النسخ الاحتياطي: {}", e))?;
```

## Commands you will need

| Purpose   | Command                     | Expected on success |
|-----------|-----------------------------|---------------------|
| Build Rust| `cargo check --manifest-path src-tauri/Cargo.toml` | exit 0, no errors   |
| Build App | `npm run build`             | exit 0              |

## Scope

**In scope**:
- `src-tauri/src/db.rs` (modify)
- `src-tauri/src/lib.rs` (modify)
- `src-tauri/src/commands.rs` (modify)

**Out of scope**:
- `src-tauri/src/auth.rs`
- `src-tauri/src/models.rs`

## Steps

### Step 1: Implement Backup Helper in db.rs

Add a method `perform_backup` to the `Database` impl or as a helper in `src-tauri/src/db.rs`.

Add the helper function:
```rust
pub fn perform_backup(src_conn: &rusqlite::Connection, dest_path: &std::path::Path) -> Result<(), rusqlite::Error> {
    let mut dest_conn = rusqlite::Connection::open(dest_path)?;
    // Use rusqlite backup API to copy pages safely
    let backup = rusqlite::backup::Backup::new(src_conn, &mut dest_conn)?;
    backup.run_to_completion(100, std::time::Duration::from_millis(10), None)?;
    Ok(())
}
```
*Note*: `run_to_completion` copies pages in batches and handles locking gracefully.

**Verify**: `cargo check --manifest-path src-tauri/Cargo.toml` passes.

### Step 2: Refactor Background Thread Auto-Backup in lib.rs

In `src-tauri/src/lib.rs`, replace the file-copy operation with our new `perform_backup` helper.

Change:
```rust
                        // Checkpoint WAL and copy
                        if conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);").is_ok() {
                            let _ = std::fs::copy(&auto_backup_path, &backup_file);
                        }
```
To:
```rust
                        // Safe backup using rusqlite API
                        if let Err(e) = db::Database::perform_backup(&conn, &backup_file) {
                            println!("[Auto-Backup] Error: {:?}", e);
                        }
```

**Verify**: `cargo check --manifest-path src-tauri/Cargo.toml` passes.

### Step 3: Refactor Manual Backup Commands in commands.rs

In `src-tauri/src/commands.rs`, update `cmd_create_backup` and `cmd_create_backup_custom` to use the helper.
Acquire the database lock first from `state.conn.lock()` to get the connection object, then perform the backup.

In `cmd_create_backup`:
Change:
```rust
    let db_path = state.data_dir.join("database.sqlite");
    std::fs::copy(&db_path, &backup_file).map_err(|e| format!("فشل النسخ الاحتياطي: {}", e))?;
```
To:
```rust
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    db::Database::perform_backup(&conn, &backup_file)
        .map_err(|e| format!("فشل النسخ الاحتياطي: {}", e))?;
```

In `cmd_create_backup_custom`:
Change:
```rust
    let db_path = state.data_dir.join("database.sqlite");
    std::fs::copy(&db_path, &dest_path).map_err(|e| format!("فشل النسخ الاحتياطي: {}", e))?;
```
To:
```rust
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    db::Database::perform_backup(&conn, &dest_path)
        .map_err(|e| format!("فشل النسخ الاحتياطي: {}", e))?;
```

**Verify**: `cargo check --manifest-path src-tauri/Cargo.toml` passes.

### Step 4: Build test

Run full build to ensure the entire desktop backend compiles.

**Verify**: `npm run build` and `npx tsc --noEmit` succeed.

## Done criteria

- [ ] All database file backup operations use the `rusqlite::backup::Backup` API.
- [ ] No occurrences of `std::fs::copy` are used on active sqlite database files.
- [ ] Rust project compiles without errors.

## STOP conditions

- If the version of `rusqlite` in `Cargo.toml` does not support `rusqlite::backup`, stop and report (unlikely as it has been a core feature for many versions).
