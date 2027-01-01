# Plan 004: Standardize SQL Query Parameter Indexing in Rust Commands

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
- **Risk**: LOW
- **Depends on**: none
- **Category**: tech-debt
- **Planned at**: commit `750cf8f`, 2026-07-08

## Why this matters

The Tauri Rust commands build dynamic SQL queries using query parameters (`?1`, `?2`, etc.). However, the parameter index mapping is implemented inconsistently across functions: some manually hardcode `?1` and `?2` based on branches (e.g. `cmd_get_students`), some use `param_values.len() + 1`, and others maintain a `param_idx` counter.
This manual matching is brittle and makes adding new search filters extremely error-prone. Standardizing all dynamic query builders to use a single, incrementing `param_idx` counter simplifies the code and eliminates off-by-one index mismatch bugs.

## Current state

- **In-scope files**:
  - `src-tauri/src/commands.rs` — Contains the Rust Tauri commands.

Excerpts of dynamic parameter construction:
1. `cmd_get_students` (lines 43-66):
```rust
    let mut param_values: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();

    if let Some(ref q) = search {
        sql.push_str(" AND (s.full_name LIKE ?1 || '%' OR s.admission_number LIKE ?1 || '%')");
        param_values.push(Box::new(q.clone()));
    }
    if let Some(cid) = classroom_id {
        if search.is_some() {
            sql.push_str(" AND s.classroom_id = ?2");
        } else {
            sql.push_str(" AND s.classroom_id = ?1");
        }
        param_values.push(Box::new(cid));
    }
    if let Some(ref g) = gender {
        let idx = param_values.len() + 1;
        sql.push_str(&format!(" AND s.gender = ?{}", idx));
        param_values.push(Box::new(g.clone()));
    }
    if let Some(active) = is_active {
        let idx = param_values.len() + 1;
        sql.push_str(&format!(" AND s.is_active = ?{}", idx));
        param_values.push(Box::new(active as i64));
    }
```

2. `cmd_get_report_students` (lines 141-162):
```rust
        if let Some(cid) = classroom_id {
            sql.push_str(" AND s.classroom_id = ?1");
            param_values.push(Box::new(cid));
        }
    } else {
        // ...
        sql.push_str(" WHERE s.deleted_at IS NULL AND se.academic_year_id = ?1");
        // ...
        param_values.push(Box::new(selected_year_id.unwrap_or(0)));
        if let Some(cid) = classroom_id {
            sql.push_str(" AND se.classroom_id = ?2");
            param_values.push(Box::new(cid));
        }
    }
```

## Commands you will need

| Purpose   | Command                     | Expected on success |
|-----------|-----------------------------|---------------------|
| Build Rust| `cargo check --manifest-path src-tauri/Cargo.toml` | exit 0              |
| Build App | `npm run build`             | exit 0              |

## Scope

**In scope**:
- `src-tauri/src/commands.rs`

**Out of scope**:
- Other Rust source files.

## Steps

### Step 1: Refactor cmd_get_students in commands.rs

Modify `cmd_get_students` to build parameters using an incrementing `param_idx` counter.

Change to:
```rust
    let mut param_values: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();
    let mut param_idx = 1;

    if let Some(ref q) = search {
        sql.push_str(&format!(" AND (s.full_name LIKE ?{} || '%' OR s.admission_number LIKE ?{} || '%')", param_idx, param_idx));
        param_values.push(Box::new(q.clone()));
        param_idx += 1;
    }
    if let Some(cid) = classroom_id {
        sql.push_str(&format!(" AND s.classroom_id = ?{}", param_idx));
        param_values.push(Box::new(cid));
        param_idx += 1;
    }
    if let Some(ref g) = gender {
        sql.push_str(&format!(" AND s.gender = ?{}", param_idx));
        param_values.push(Box::new(g.clone()));
        param_idx += 1;
    }
    if let Some(active) = is_active {
        sql.push_str(&format!(" AND s.is_active = ?{}", param_idx));
        param_values.push(Box::new(active as i64));
        param_idx += 1;
    }
```

**Verify**: `cargo check --manifest-path src-tauri/Cargo.toml` passes.

### Step 2: Refactor cmd_get_report_students in commands.rs

Modify `cmd_get_report_students` (around line 125-163) to use the same `param_idx` counter pattern inside both branches.

For the `active_year` branch:
```rust
        let mut param_idx = 1;
        if let Some(cid) = classroom_id {
            sql.push_str(&format!(" AND s.classroom_id = ?{}", param_idx));
            param_values.push(Box::new(cid));
            param_idx += 1;
        }
```

For the previous year branch:
```rust
        let mut param_idx = 1;
        sql = String::from("... AND se.academic_year_id = ?1"); // keep or use formatting
        // Standardize:
        sql.push_str(&format!(" AND se.academic_year_id = ?{}", param_idx));
        param_values.push(Box::new(selected_year_id.unwrap_or(0)));
        param_idx += 1;
        
        if let Some(cid) = classroom_id {
            sql.push_str(&format!(" AND se.classroom_id = ?{}", param_idx));
            param_values.push(Box::new(cid));
            param_idx += 1;
        }
```

**Verify**: `cargo check --manifest-path src-tauri/Cargo.toml` passes.

### Step 3: Refactor cmd_get_former_students in commands.rs

Find `cmd_get_former_students` (around line 2468) and apply the same `param_idx` incremental pattern to standardise it.

**Verify**: `cargo check --manifest-path src-tauri/Cargo.toml` passes.

### Step 4: Run full compile check

Build the application to ensure Rust code integrates perfectly with the rest of the application.

**Verify**: `npm run build` succeeds.

## Done criteria

- [ ] `cmd_get_students` compiles and uses the `param_idx` counter.
- [ ] `cmd_get_report_students` compiles and uses the `param_idx` counter.
- [ ] `cmd_get_former_students` compiles and uses the `param_idx` counter.
- [ ] Rust compiler throws zero warnings/errors.

## STOP conditions

- If any other dynamic SQL construction code uses standard queries and fails on index bindings, stop and report.
