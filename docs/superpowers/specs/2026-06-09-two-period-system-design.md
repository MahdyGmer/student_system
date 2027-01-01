# Two-Period Academic System Design

## Overview
Replace the free-form terms system with a fixed two-period structure ("الفترة الأولى" / "الفترة الثانية") per academic year. Periods are toggled by admin activation. Student promotion requires grades for **both** periods in **every** subject.

## Changes

### 1. Seed / Migration — Auto-create periods

- `run_seeds()`: After seeding classrooms/subjects, for every `academic_year` that has **zero** terms, insert:
  - `{ name: "الفترة الأولى", is_active: 0 }`
  - `{ name: "الفترة الثانية", is_active: 0 }`
  - Mark the **first** period of the **most recent** academic year as `is_active: 1`
- `cmd_create_academic_year`: After inserting the year, immediately create both period terms.

### 2. Terms UI (Terms/Index.tsx)

- Show only the **active** academic year (where `is_active = 1`), or if none active, the most recent by name
- Display exactly two cards: "الفترة الأولى" and "الفترة الثانية"
- Clicking an **inactive** period activates it (deactivates the other)
- Active period shows as non-clickable (already active)
- Remove ability to add, edit, or delete terms

### 3. Promotion Gate (`cmd_promote_students`)

Before updating students, validate for each selected student:

```sql
SELECT sub.id
FROM subjects sub
WHERE sub.classroom_id = ?1   -- from_classroom_id
```

For each subject, check if the student has a grade record:

```sql
SELECT COUNT(*) FROM grades
WHERE student_id = ?1 AND subject_id = ?2 AND term_id = ?3
```

where `?3` is the term_id for "الفترة الأولى" and then for "الفترة الثانية".

If **any** student lacks a grade for **any** subject in **either** period, return an error listing the students/subjects missing.

### 4. No DB schema changes

The existing `terms` and `grades` tables already support this model. Only business logic changes.

### 5. Files to modify

| File | Change |
|------|--------|
| `src-tauri/src/db.rs` | Add period seeding in `run_seeds` |
| `src-tauri/src/commands.rs` | `cmd_create_academic_year` — create both periods after insert; `cmd_promote_students` — add grade validation |
| `resources/js/Pages/Terms/Index.tsx` | Simplify to show fixed two-period UI |
