# Plan 009: Transaction-Safe Student Promotion Logic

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

- **Priority**: P2
- **Effort**: S
- **Risk**: MED
- **Depends on**: none
- **Category**: correctness
- **Planned at**: commit `750cf8f`, 2026-07-09

## Why this matters

The `cmd_promote_students` command loops through selected student IDs and executes `UPDATE students` and `INSERT INTO student_enrollments` statements individually. Because it does not run inside a database transaction:
1. If the operation fails in the middle of the loop, the database is left in a partially-updated, inconsistent state (some students promoted, others not).
2. It suffers from poor performance because SQLite executes a disk sync for each separate update statement outside a transaction.

Wrapping the loop inside a single SQLite transaction guarantees atomicity (all-or-nothing execution) and significantly improves performance.

## Current state

- **In-scope files**:
  - `src-tauri/src/commands.rs` — contains `cmd_promote_students` (lines 2280-2306).

- **Current code in `src-tauri/src/commands.rs`**:
```rust
    let mut count = 0i64;
    for sid in &student_ids {
        // Update student's classroom, add previous classroom's fees to previous_debt, and activate student
        let updated = conn.execute(
            "UPDATE students 
             SET previous_debt = previous_debt + ?1,
                 classroom_id = ?2,
                 is_active = 1 
             WHERE id = ?3 AND deleted_at IS NULL",
            rusqlite::params![from_classroom_fees, to_classroom_id, sid],
        ).map_err(|e| format!("خطأ في الترقية: {}", e))?;

        if updated > 0 {
            // Create enrollment record
            let _ = conn.execute(
                "INSERT OR IGNORE INTO student_enrollments (student_id, classroom_id, academic_year_id, status)
                 VALUES (?1, ?2, ?3, 'promoted')",
                rusqlite::params![sid, from_classroom_id, academic_year_id],
            );
            count += 1;
        }
    }

    Ok(count)
```

## Commands you will need

| Purpose     | Command        | Expected on success |
|-------------|----------------|---------------------|
| Build check | `cargo check`  | exit 0, compiled    |

## Scope

**In scope**:
- Wrapping the database updates inside `cmd_promote_students` in a transaction.

## Steps

### Step 1: Wrap loop inside a Transaction
Modify `cmd_promote_students` to get a mutable lock and start a transaction:
```rust
#[tauri::command]
pub fn cmd_promote_students(state: State<Database>, token: String, student_ids: Vec<i64>, from_classroom_id: i64, to_classroom_id: i64) -> Result<i64, String> {
    let _user = auth::check_session(&state, &token)?;
    auth::check_role(&_user, &["admin"])?;

    let mut conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    // ... (keep academic year and terms fetching/validations here using &conn) ...
    // Note: Since conn is locked as mutable, stmt prepares and queries will use &mut *conn or &conn.
```
Then, wrap the promotion logic in a transaction:
```rust
    let tx = conn.transaction().map_err(|e| format!("فشل بدء العملية: {}", e))?;

    let mut count = 0i64;
    for sid in &student_ids {
        let updated = tx.execute(
            "UPDATE students 
             SET previous_debt = previous_debt + ?1,
                 classroom_id = ?2,
                 is_active = 1 
             WHERE id = ?3 AND deleted_at IS NULL",
            rusqlite::params![from_classroom_fees, to_classroom_id, sid],
        ).map_err(|e| format!("خطأ في الترقية: {}", e))?;

        if updated > 0 {
            let _ = tx.execute(
                "INSERT OR IGNORE INTO student_enrollments (student_id, classroom_id, academic_year_id, status)
                 VALUES (?1, ?2, ?3, 'promoted')",
                rusqlite::params![sid, from_classroom_id, academic_year_id],
            );
            count += 1;
        }
    }

    tx.commit().map_err(|e| format!("فشل حفظ التعديلات: {}", e))?;

    Ok(count)
}
```

**Verify**: `cargo check` succeeds.

## Done criteria

- [x] `cargo check` exits 0.
- [ ] Student promotions commit completely or roll back completely on failure.
