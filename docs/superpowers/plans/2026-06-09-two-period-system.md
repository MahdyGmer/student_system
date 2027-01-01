# Two-Period Academic System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the free-form terms system with a fixed two-period structure and add period-based grade validation to student promotion.

**Architecture:** Seed data auto-creates "الفترة الأولى" / "الفترة الثانية" for every academic year; `cmd_create_academic_year` does the same for new years. The Terms UI shows only these two periods. `cmd_promote_students` validates that every promoted student has grades for both periods in all subjects.

**Tech Stack:** Rust/Tauri (sqlite), React/TypeScript

---

### Task 1: Seed periods for existing academic years

**Files:**
- Modify: `src-tauri/src/db.rs` (after subject seeding block)

- [ ] **Step 1: Add period creation in `run_seeds()`**

After the subject seeding block (after the `println!` line at the end of the classrooms check), add:

```rust
// Seed default periods for academic years that have no terms
let year_count: i64 = conn.query_row(
    "SELECT COUNT(*) FROM academic_years WHERE id NOT IN (SELECT DISTINCT academic_year_id FROM terms)",
    [], |row| row.get(0)
).unwrap_or(0);

if year_count > 0 {
    let mut stmt = conn.prepare(
        "SELECT id FROM academic_years WHERE id NOT IN (SELECT DISTINCT academic_year_id FROM terms) ORDER BY name DESC"
    ).map_err(|e| format!("Query error: {}", e))?;

    let year_ids: Vec<i64> = stmt.query_map([], |row| row.get(0))
        .map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    for &year_id in &year_ids {
        conn.execute(
            "INSERT INTO terms (academic_year_id, name, is_active) VALUES (?1, 'الفترة الأولى', 0)",
            rusqlite::params![year_id],
        ).map_err(|e| format!("Seed period failed: {}", e))?;
        conn.execute(
            "INSERT INTO terms (academic_year_id, name, is_active) VALUES (?1, 'الفترة الثانية', 0)",
            rusqlite::params![year_id],
        ).map_err(|e| format!("Seed period failed: {}", e))?;
    }
    println!("[Seed] Created default periods for {} academic years", year_ids.len());
}
```

- [ ] **Step 2: Build and verify**

```bash
cd src-tauri && cargo check
```
Expected: no errors or warnings.

---

### Task 2: Create periods when creating a new academic year

**Files:**
- Modify: `src-tauri/src/commands.rs` (`cmd_create_academic_year`)

- [ ] **Step 1: Insert both periods after creating academic year**

In `cmd_create_academic_year`, after `let id = conn.last_insert_rowid();` and before the `Ok(...)` return, add:

```rust
conn.execute(
    "INSERT INTO terms (academic_year_id, name, is_active) VALUES (?1, 'الفترة الأولى', 0)",
    rusqlite::params![id],
).map_err(|e| format!("فشل إضافة الفترة الأولى: {}", e))?;
conn.execute(
    "INSERT INTO terms (academic_year_id, name, is_active) VALUES (?1, 'الفترة الثانية', 0)",
    rusqlite::params![id],
).map_err(|e| format!("فشل إضافة الفترة الثانية: {}", e))?;
```

- [ ] **Step 2: Build and verify**

```bash
cd src-tauri && cargo check
```
Expected: no errors or warnings.

---

### Task 3: Simplify Terms UI to show only the two periods

**Files:**
- Modify: `resources/js/Pages/Terms/Index.tsx` (rewrite)

- [ ] **Step 1: Replace the entire file content**

```tsx
import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiCall, getToken } from '@/services/api';
import { 
  CheckCircle2, 
  AlertCircle,
  Flag,
  Layers,
  Clock
} from 'lucide-react';

interface Term {
    id: number;
    name: string;
    is_active: boolean;
}

interface AcademicYear {
    id: number;
    name: string;
    is_active: boolean;
}

const TermsIndex = () => {
    const token = getToken();
    const queryClient = useQueryClient();
    const [activating, setActivating] = useState<number | null>(null);

    const { data: years = [] } = useQuery<AcademicYear[]>({
        queryKey: ['academic_years'],
        queryFn: () => apiCall<AcademicYear[]>('cmd_get_academic_years', { token }),
    });

    const activeYear = years.find(y => y.is_active) || years[0];
    const yearId = activeYear?.id ?? 0;

    const { data: terms = [], refetch: refetchTerms } = useQuery<Term[]>({
        queryKey: ['terms', yearId],
        queryFn: () => apiCall<Term[]>('cmd_get_terms', { token, academic_year_id: yearId }),
        enabled: yearId > 0,
    });

    const handleActivate = async (id: number) => {
        setActivating(id);
        try {
            await apiCall('cmd_activate_term', { token, id });
            await refetchTerms();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setActivating(null);
        }
    };

    const period1 = terms.find(t => t.name === 'الفترة الأولى');
    const period2 = terms.find(t => t.name === 'الفترة الثانية');

    return (
        <div className="max-w-4xl mx-auto space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="text-center space-y-4">
                <h2 className="text-4xl font-display font-black text-primary-navy">الفترات الدراسية</h2>
                <p className="text-slate-500 font-medium max-w-2xl mx-auto">
                    {activeYear ? `العام الدراسي: ${activeYear.name}` : 'لا يوجد عام دراسي بعد'}
                </p>
            </div>

            {!activeYear ? (
                <div className="bg-white h-[300px] rounded-[40px] border border-slate-100 flex flex-col items-center justify-center text-center p-10">
                    <Calendar size={40} className="text-slate-200 mb-4" />
                    <p className="text-slate-400 font-bold text-lg">يرجى إضافة عام دراسي أولاً</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                    {[period1, period2].filter(Boolean).map((term) => (
                        <div 
                            key={term!.id} 
                            className={`bg-white p-12 rounded-[56px] shadow-sm border-4 transition-all relative overflow-hidden group ${term!.is_active ? 'border-success-emerald bg-success-emerald/[0.02]' : 'border-slate-100 hover:border-accent-blue/30'}`}
                        >
                            {term!.is_active && (
                                <div className="absolute top-0 start-0 bg-success-emerald text-white px-8 py-3 rounded-be-[32px] font-black text-xs uppercase tracking-widest flex items-center gap-2">
                                    <CheckCircle2 size={16} />
                                    <span>النشطة الآن</span>
                                </div>
                            )}

                            <div className="space-y-8">
                                <div className="flex flex-col items-center text-center gap-6">
                                    <div className={`w-24 h-24 rounded-[32px] flex items-center justify-center transition-all ${term!.is_active ? 'bg-success-emerald text-white shadow-2xl shadow-success-emerald/30' : 'bg-slate-50 text-slate-300 group-hover:bg-accent-blue/10 group-hover:text-accent-blue'}`}>
                                        <Layers size={32} />
                                    </div>
                                    <div>
                                        <h3 className="text-3xl font-black text-primary-navy">{term!.name}</h3>
                                        <p className="text-slate-400 font-bold mt-2">
                                            {term!.name === 'الفترة الأولى' ? 'رصد درجات الفترة الأولى' : 'رصد درجات الفترة الثانية'}
                                        </p>
                                    </div>
                                </div>

                                <div className="pt-6">
                                    {!term!.is_active ? (
                                        <button 
                                            onClick={() => handleActivate(term!.id)}
                                            disabled={activating === term!.id}
                                            className="w-full bg-primary-navy text-white font-black py-5 rounded-3xl hover:bg-slate-800 transition-all shadow-xl shadow-primary-navy/20 flex items-center justify-center gap-3 text-lg disabled:opacity-50"
                                        >
                                            <Flag size={18} />
                                            <span>تفعيل {term!.name}</span>
                                        </button>
                                    ) : (
                                        <div className="w-full bg-success-emerald text-white font-black py-5 rounded-3xl text-center shadow-xl shadow-success-emerald/20 flex items-center justify-center gap-3 text-lg">
                                            <Clock size={18} />
                                            <span>قيد العمل حالياً</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <div className="bg-primary-navy p-10 rounded-[48px] text-white relative overflow-hidden">
                <div className="absolute top-0 start-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
                <div className="relative z-10 flex gap-8 items-start">
                    <div className="w-16 h-16 bg-white/10 rounded-3xl flex items-center justify-center flex-shrink-0">
                        <AlertCircle size={24} className="text-accent-blue" />
                    </div>
                    <div className="space-y-2">
                        <h4 className="text-xl font-black">ملاحظة للمدير العام</h4>
                        <p className="text-white/60 font-medium leading-relaxed">
                            تفعيل الفترة الثانية يعني أن درجات الفترة الأولى قد اكتملت. 
                            يمكنك التبديل بين الفترتين في أي وقت لمراجعة الدرجات أو تعديلها.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TermsIndex;
```

Note: If `Calendar` is not imported (it may not be imported originally), add it to the import line: add `Calendar` to the lucide-react import.

- [ ] **Step 2: Frontend build check**

```bash
npx vite build
```
Expected: build succeeds, no errors.

---

### Task 4: Add promotion grade validation

**Files:**
- Modify: `src-tauri/src/commands.rs` (`cmd_promote_students`)

- [ ] **Step 1: Add grade validation before the promotion loop**

In `cmd_promote_students`, after `let academic_year_id = ...` line and before the `let mut count = 0i64;` line, add:

```rust
// Validate that all promoted students have grades for both periods in all subjects
let term_ids: Vec<(i64, String)> = {
    let mut stmt = conn.prepare(
        "SELECT id, name FROM terms WHERE academic_year_id = ?1 AND name IN ('الفترة الأولى', 'الفترة الثانية')"
    ).map_err(|e| format!("خطأ في جلب الفترات: {}", e))?;
    stmt.query_map([academic_year_id], |row| {
        Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect()
};

let period1_id = term_ids.iter().find(|(_, name)| name == "الفترة الأولى").map(|(id, _)| *id);
let period2_id = term_ids.iter().find(|(_, name)| name == "الفترة الثانية").map(|(id, _)| *id);

// Get subjects for the source classroom
let subject_ids: Vec<i64> = {
    let mut stmt = conn.prepare(
        "SELECT id FROM subjects WHERE classroom_id = ?1"
    ).map_err(|e| format!("خطأ في جلب المواد: {}", e))?;
    stmt.query_map([from_classroom_id], |row| row.get(0))
        .map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect()
};

let mut missing: Vec<String> = Vec::new();

for &sid in &student_ids {
    for &sub_id in &subject_ids {
        if let Some(tid) = period1_id {
            let has: i64 = conn.query_row(
                "SELECT COUNT(*) FROM grades WHERE student_id = ?1 AND subject_id = ?2 AND term_id = ?3",
                rusqlite::params![sid, sub_id, tid],
                |row| row.get(0),
            ).unwrap_or(0);
            if has == 0 {
                let student_name: String = conn.query_row(
                    "SELECT full_name FROM students WHERE id = ?1", [sid], |row| row.get(0)
                ).unwrap_or_default();
                let sub_name: String = conn.query_row(
                    "SELECT name FROM subjects WHERE id = ?1", [sub_id], |row| row.get(0)
                ).unwrap_or_default();
                missing.push(format!("{}: {} - الفترة الأولى", student_name, sub_name));
            }
        }
        if let Some(tid) = period2_id {
            let has: i64 = conn.query_row(
                "SELECT COUNT(*) FROM grades WHERE student_id = ?1 AND subject_id = ?2 AND term_id = ?3",
                rusqlite::params![sid, sub_id, tid],
                |row| row.get(0),
            ).unwrap_or(0);
            if has == 0 {
                let student_name: String = conn.query_row(
                    "SELECT full_name FROM students WHERE id = ?1", [sid], |row| row.get(0)
                ).unwrap_or_default();
                let sub_name: String = conn.query_row(
                    "SELECT name FROM subjects WHERE id = ?1", [sub_id], |row| row.get(0)
                ).unwrap_or_default();
                missing.push(format!("{}: {} - الفترة الثانية", student_name, sub_name));
            }
        }
    }
}

if !missing.is_empty() {
    let details = missing.join("\n");
    return Err(format!("لا يمكن الترفيع حتى تكتمل درجات جميع المواد في الفترتين:\n{}", details));
}
```

- [ ] **Step 2: Build and verify**

```bash
cd src-tauri && cargo check
```
Expected: no errors or warnings.

---

### Task 5: Full build and verify

**Files:**
- All modified files

- [ ] **Step 1: Build Tauri app**

```bash
npx tauri build --bundles nsis
```

Expected: build succeeds, `schoolsystem_0.1.0_x64-setup.exe` is produced.
