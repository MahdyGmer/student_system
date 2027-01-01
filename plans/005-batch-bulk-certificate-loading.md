# Plan 005: Batch Bulk Certificate Loading to Prevent DB Contention and IPC Overhead

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 750cf8f..HEAD -- resources/js/Pages/Reports/BulkCertificates.tsx`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `750cf8f`, 2026-07-08

## Why this matters

When users select multiple students to print bulk certificates, the frontend fetches certificate details by firing parallel async API requests to the Tauri backend using `Promise.all`. For large classroom cohorts (e.g. 50+ students), this generates a sudden spike of 50+ concurrent SQLite connections/queries, causing IPC overhead and SQLite lock wait timeouts.
Batching the loading process sequentially in chunks of 5 students at a time keeps database reads fast and smooth, prevents IPC lockups, and guarantees that bulk certificate retrieval finishes reliably without SQLite locking errors.

## Current state

- **In-scope files**:
  - `resources/js/Pages/Reports/BulkCertificates.tsx` — Handles bulk certificate generation.

Excerpts from [BulkCertificates.tsx](file:///d:/SCHOO_BSHIAR_KHIER/resources/js/Pages/Reports/BulkCertificates.tsx#L377-L387):
```typescript
      // Fetch details in parallel
      await Promise.all(
        selectedStudentIds.map(async (sid) => {
          const res = await apiCall<CertResponse>('cmd_get_student_certificate', { 
            token, 
            student_id: sid, 
            term_id: Number(selectedTerm) 
          });
          results[sid] = res;
        })
      );
```

## Commands you will need

| Purpose   | Command            | Expected on success |
|-----------|--------------------|---------------------|
| Build     | `npm run build`    | exit 0              |
| Typecheck | `npx tsc --noEmit` | exit 0              |

## Scope

**In scope**:
- `resources/js/Pages/Reports/BulkCertificates.tsx`

**Out of scope**:
- Rust Tauri backend command handlers.

## Steps

### Step 1: Implement Batching in handleStartBulkPrint

Modify `handleStartBulkPrint` in `resources/js/Pages/Reports/BulkCertificates.tsx` to slice the `selectedStudentIds` array and fetch them in chunks of 5 using a `for` loop with `Promise.all` inside.

Change:
```typescript
    try {
      // Fetch details in parallel
      await Promise.all(
        selectedStudentIds.map(async (sid) => {
          const res = await apiCall<CertResponse>('cmd_get_student_certificate', { 
            token, 
            student_id: sid, 
            term_id: Number(selectedTerm) 
          });
          results[sid] = res;
        })
      );
      setBulkCertificates(results);
      
      // Delay briefly to allow rendering to complete, then print
      setTimeout(() => {
        window.print();
        setLoadingBulk(false);
      }, 500);
```
To:
```typescript
    try {
      const batchSize = 5;
      for (let i = 0; i < selectedStudentIds.length; i += batchSize) {
        const batch = selectedStudentIds.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (sid) => {
            const res = await apiCall<CertResponse>('cmd_get_student_certificate', { 
              token, 
              student_id: sid, 
              term_id: Number(selectedTerm) 
            });
            results[sid] = res;
          })
        );
      }
      setBulkCertificates(results);
      
      // Delay briefly to allow rendering to complete, then print
      setTimeout(() => {
        window.print();
        setLoadingBulk(false);
      }, 500);
```

**Verify**: `npx tsc --noEmit` exits with 0.

### Step 2: Build Verification

Build the application bundle to verify there are no compilation or syntax errors.

**Verify**: `npm run build` succeeds without issues.

## Done criteria

- [ ] Bulk certificate queries are executed in batches of 5 students at a time.
- [ ] No unlimited `Promise.all` fetches are triggered on `selectedStudentIds` directly.
- [ ] Front-end code type-checks and builds successfully.

## STOP conditions

- If any batching loop causes page loading indicators to hang indefinitely, stop and report.
