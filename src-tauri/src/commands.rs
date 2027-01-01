use tauri::State;
use crate::auth::{self, SessionUser};
use crate::db::Database;
use crate::models::*;

#[tauri::command]
pub fn cmd_login(state: State<Database>, email: String, password: String) -> Result<(SessionUser, String), String> {
    auth::login(&state, &email, &password)
}

#[tauri::command]
pub fn cmd_check_session(state: State<Database>, token: String) -> Result<SessionUser, String> {
    auth::check_session(&state, &token)
}

#[tauri::command]
pub fn cmd_logout(state: State<Database>, token: String) -> Result<(), String> {
    auth::logout(&state, &token)
}

#[tauri::command]
pub fn cmd_change_password(state: State<Database>, user_id: i64, token: String, old_password: String, new_password: String) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    auth::change_password(&state, user_id, &old_password, &new_password)
}

#[tauri::command]
pub fn cmd_get_students(state: State<Database>, token: String, search: Option<String>, classroom_id: Option<i64>, gender: Option<String>, is_active: Option<bool>) -> Result<Vec<Student>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut sql = String::from(
        "SELECT s.id, s.full_name, s.father_name, s.classroom_id, c.name as classroom_name,
                s.admission_number, s.date_of_birth, s.gender, s.is_active,
                s.image, s.address, s.phone_number, s.previous_debt, s.previous_study_year,
                s.discount_type_id, dt.name as discount_name, dt.percentage as discount_percentage
         FROM students s
         JOIN classrooms c ON c.id = s.classroom_id
         LEFT JOIN discount_types dt ON dt.id = s.discount_type_id
         WHERE s.deleted_at IS NULL"
    );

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
    }

    sql.push_str(" ORDER BY s.full_name ASC");

    let params_ref: Vec<&dyn rusqlite::types::ToSql> = param_values.iter().map(|p| p.as_ref()).collect();
    let mut stmt = conn.prepare(&sql).map_err(|e| format!("SQL error: {}", e))?;

    let students = stmt.query_map(params_ref.as_slice(), |row| {
        Ok(Student {
            id: row.get(0)?,
            full_name: row.get(1)?,
            father_name: row.get(2)?,
            classroom_id: row.get(3)?,
            classroom_name: row.get(4)?,
            admission_number: row.get(5)?,
            date_of_birth: row.get(6)?,
            gender: row.get(7)?,
            is_active: row.get(8)?,
            image: row.get(9)?,
            address: row.get(10)?,
            phone_number: row.get(11)?,
            previous_debt: row.get(12)?,
            previous_study_year: row.get(13)?,
            balance: None,
            discount_type_id: row.get(14)?,
            discount_name: row.get(15)?,
            discount_percentage: row.get(16)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(students)
}

#[tauri::command]
pub fn cmd_get_report_students(
    state: State<Database>,
    token: String,
    academic_year_id: Option<i64>,
    classroom_id: Option<i64>,
) -> Result<Vec<Student>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    // Find active academic year id
    let active_year_id: Option<i64> = conn.query_row::<i64, _, _>(
        "SELECT id FROM academic_years WHERE is_active = 1 LIMIT 1", [], |r| r.get(0)
    ).ok().or_else(|| {
        conn.query_row::<i64, _, _>(
            "SELECT academic_year_id FROM terms WHERE is_active = 1 LIMIT 1", [], |r| r.get(0)
        ).ok().or_else(|| {
            conn.query_row::<i64, _, _>(
                "SELECT id FROM academic_years ORDER BY id DESC LIMIT 1", [], |r| r.get(0)
            ).ok()
        })
    });

    let selected_year_id = academic_year_id.or(active_year_id);

    let mut sql;
    let mut param_values: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();
    let mut param_idx = 1;

    if selected_year_id == active_year_id {
        // Query active students from students table
        sql = String::from(
            "SELECT s.id, s.full_name, s.father_name, s.classroom_id, c.name as classroom_name,
                    s.admission_number, s.date_of_birth, s.gender, s.is_active,
                    s.image, s.address, s.phone_number, s.previous_debt, s.previous_study_year,
                    s.discount_type_id, dt.name as discount_name, dt.percentage as discount_percentage
             FROM students s
             JOIN classrooms c ON c.id = s.classroom_id
             LEFT JOIN discount_types dt ON dt.id = s.discount_type_id
             WHERE s.deleted_at IS NULL AND s.is_active = 1"
        );
        if let Some(cid) = classroom_id {
            sql.push_str(&format!(" AND s.classroom_id = ?{}", param_idx));
            param_values.push(Box::new(cid));
        }
    } else {
        // Query enrolled students from student_enrollments table for the previous year
        sql = format!(
            "SELECT s.id, s.full_name, s.father_name, se.classroom_id, c.name as classroom_name,
                    s.admission_number, s.date_of_birth, s.gender, s.is_active,
                    s.image, s.address, s.phone_number, s.previous_debt, s.previous_study_year,
                    s.discount_type_id, dt.name as discount_name, dt.percentage as discount_percentage
             FROM student_enrollments se
             JOIN students s ON s.id = se.student_id
             JOIN classrooms c ON c.id = se.classroom_id
             LEFT JOIN discount_types dt ON dt.id = s.discount_type_id
             WHERE s.deleted_at IS NULL AND se.academic_year_id = ?{}", param_idx
        );
        param_values.push(Box::new(selected_year_id.unwrap_or(0)));
        param_idx += 1;
        if let Some(cid) = classroom_id {
            sql.push_str(&format!(" AND se.classroom_id = ?{}", param_idx));
            param_values.push(Box::new(cid));
        }
    }

    sql.push_str(" ORDER BY s.full_name ASC");

    let params_ref: Vec<&dyn rusqlite::types::ToSql> = param_values.iter().map(|p| p.as_ref()).collect();
    let mut stmt = conn.prepare(&sql).map_err(|e| format!("SQL error: {}", e))?;

    let students = stmt.query_map(params_ref.as_slice(), |row| {
        Ok(Student {
            id: row.get(0)?,
            full_name: row.get(1)?,
            father_name: row.get(2)?,
            classroom_id: row.get(3)?,
            classroom_name: row.get(4)?,
            admission_number: row.get(5)?,
            date_of_birth: row.get(6)?,
            gender: row.get(7)?,
            is_active: row.get(8)?,
            image: row.get(9)?,
            address: row.get(10)?,
            phone_number: row.get(11)?,
            previous_debt: row.get(12)?,
            previous_study_year: row.get(13)?,
            balance: None,
            discount_type_id: row.get(14)?,
            discount_name: row.get(15)?,
            discount_percentage: row.get(16)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(students)
}

#[tauri::command]
pub fn cmd_get_student(state: State<Database>, token: String, student_id: i64) -> Result<serde_json::Value, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    // 1. Fetch basic student details
    let (id, full_name, father_name, classroom_id, classroom_name, admission_number,
         date_of_birth, gender, is_active, image, address, phone_number,
         previous_debt, previous_study_year, discount_type_id, discount_name, discount_percentage) = conn.query_row(
        "SELECT s.id, s.full_name, s.father_name, s.classroom_id, c.name, s.admission_number,
                s.date_of_birth, s.gender, s.is_active, s.image, s.address, s.phone_number,
                s.previous_debt, s.previous_study_year, s.discount_type_id,
                dt.name as discount_name, dt.percentage as discount_percentage
         FROM students s JOIN classrooms c ON c.id = s.classroom_id
         LEFT JOIN discount_types dt ON dt.id = s.discount_type_id
         WHERE s.id = ?1 AND s.deleted_at IS NULL",
        [student_id],
        |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, i64>(3)?,
                row.get::<_, String>(4)?,
                row.get::<_, String>(5)?,
                row.get::<_, String>(6)?,
                row.get::<_, String>(7)?,
                row.get::<_, bool>(8)?,
                row.get::<_, Option<String>>(9)?,
                row.get::<_, Option<String>>(10)?,
                row.get::<_, Option<String>>(11)?,
                row.get::<_, f64>(12)?,
                row.get::<_, Option<String>>(13)?,
                row.get::<_, Option<i64>>(14)?,
                row.get::<_, Option<String>>(15)?,
                row.get::<_, Option<f64>>(16)?,
            ))
        }
    ).map_err(|_| "الطالب غير موجود".to_string())?;

    // 2. Fetch student's classroom fees
    let classroom_fees: f64 = conn.query_row(
        "SELECT COALESCE(SUM(amount), 0.0) FROM fees WHERE classroom_id = ?1",
        [classroom_id],
        |row| row.get(0),
    ).unwrap_or(0.0);

    let discount_pct = discount_percentage.unwrap_or(0.0);
    let discounted_classroom_fees = classroom_fees * (1.0 - discount_pct / 100.0);
    let total_expected = discounted_classroom_fees + previous_debt;

    // 3. Fetch student's total paid amount
    let total_paid: f64 = conn.query_row(
        "SELECT COALESCE(SUM(amount), 0.0) FROM payments WHERE student_id = ?1 AND deleted_at IS NULL",
        [student_id],
        |row| row.get(0),
    ).unwrap_or(0.0);

    let balance = total_expected - total_paid;

    // 4. Fetch list of payments
    let mut stmt_payments = conn.prepare(
        "SELECT id, amount, payment_date, payment_method, receipt_number, notes
         FROM payments
         WHERE student_id = ?1 AND deleted_at IS NULL
         ORDER BY payment_date DESC, id DESC"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let payments: Vec<serde_json::Value> = stmt_payments.query_map([student_id], |row| {
        Ok(serde_json::json!({
            "id": row.get::<_, i64>(0)?,
            "amount": row.get::<_, f64>(1)?,
            "payment_date": row.get::<_, String>(2)?,
            "payment_method": row.get::<_, String>(3)?,
            "receipt_number": row.get::<_, String>(4)?,
            "notes": row.get::<_, Option<String>>(5)?,
        }))
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(serde_json::json!({
        "id": id,
        "full_name": full_name,
        "father_name": father_name,
        "classroom_id": classroom_id,
        "classroom_name": classroom_name,
        "admission_number": admission_number,
        "date_of_birth": date_of_birth,
        "gender": gender,
        "is_active": is_active,
        "image": image,
        "address": address,
        "phone_number": phone_number,
        "previous_debt": previous_debt,
        "previous_study_year": previous_study_year,
        "discount_type_id": discount_type_id,
        "discount_name": discount_name,
        "discount_percentage": discount_percentage,
        "total_expected": total_expected,
        "total_paid": total_paid,
        "balance": balance,
        "payments": payments,
    }))
}

#[tauri::command]
pub fn cmd_get_student_academic_history(state: State<Database>, token: String, student_id: i64) -> Result<serde_json::Value, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut stmt = conn.prepare(
        "SELECT g.id, g.term_id, t.name AS term_name, a.name AS year_name, sub.name AS subject_name, g.score, g.max_score
         FROM grades g
         JOIN terms t ON t.id = g.term_id
         JOIN academic_years a ON a.id = t.academic_year_id
         JOIN subjects sub ON sub.id = g.subject_id
         WHERE g.student_id = ?1
         ORDER BY a.name DESC, t.name, sub.name"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let rows = stmt.query_map([student_id], |row| {
        Ok((
            row.get::<_, i64>(0)?,
            row.get::<_, i64>(1)?,
            row.get::<_, String>(2)?,
            row.get::<_, String>(3)?,
            row.get::<_, String>(4)?,
            row.get::<_, f64>(5)?,
            row.get::<_, f64>(6)?,
        ))
    }).map_err(|e| format!("Query error: {}", e))?;

    let mut history: std::collections::BTreeMap<String, std::collections::BTreeMap<String, Vec<serde_json::Value>>> = std::collections::BTreeMap::new();

    for r in rows {
        if let Ok((id, term_id, term_name, year_name, subject_name, score, max_score)) = r {
            let year_entry = history.entry(year_name).or_insert_with(std::collections::BTreeMap::new);
            let term_entry = year_entry.entry(term_name).or_insert_with(Vec::new);
            term_entry.push(serde_json::json!({
                "id": id,
                "term_id": term_id,
                "subject": { "name": subject_name },
                "score": score,
                "max_score": max_score,
            }));
        }
    }

    Ok(serde_json::json!(history))
}

#[tauri::command]
pub fn cmd_get_student_enrollments(state: State<Database>, token: String, student_id: i64) -> Result<serde_json::Value, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut enrollments: std::collections::BTreeMap<String, String> = std::collections::BTreeMap::new();

    // 1. Get historical enrollments
    let mut stmt = conn.prepare(
        "SELECT a.name, c.name
         FROM student_enrollments se
         JOIN academic_years a ON a.id = se.academic_year_id
         JOIN classrooms c ON c.id = se.classroom_id
         WHERE se.student_id = ?1"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let rows = stmt.query_map([student_id], |row| {
        Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
    }).map_err(|e| format!("Query error: {}", e))?;

    for r in rows {
        if let Ok((year_name, classroom_name)) = r {
            enrollments.insert(year_name, classroom_name);
        }
    }

    // 2. Get current active enrollment (from active academic year and student's current classroom)
    if let Ok((active_year_name, current_classroom_name)) = conn.query_row(
        "SELECT a.name, c.name
         FROM students s
         JOIN classrooms c ON c.id = s.classroom_id
         CROSS JOIN academic_years a
         WHERE s.id = ?1 AND a.is_active = 1 AND s.deleted_at IS NULL",
        [student_id],
        |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
    ) {
        enrollments.insert(active_year_name, current_classroom_name);
    }

    Ok(serde_json::json!(enrollments))
}

#[tauri::command]
pub fn cmd_import_students(state: State<Database>, token: String, classroom_id: i64, csv_content: String) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut count = 0;
    let csv_content = csv_content.strip_prefix("\u{FEFF}").unwrap_or(&csv_content);
    for (line_idx, line) in csv_content.lines().enumerate() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }

        let parts: Vec<String> = line.split(',')
            .map(|s| s.trim().trim_matches('"').trim().to_string())
            .collect();

        if parts.is_empty() {
            continue;
        }

        let full_name = &parts[0];
        if full_name.is_empty() || full_name == "الاسم الكامل" || full_name == "الاسم" || full_name == "full_name" || full_name == "Name" {
            continue;
        }

        let uuid_str = uuid::Uuid::new_v4().to_string();
        let admission_number = if parts.len() > 1 && !parts[1].is_empty() {
            parts[1].clone()
        } else {
            format!("IMP-{}", &uuid_str[0..8])
        };

        let gender = if parts.len() > 2 && !parts[2].is_empty() {
            if parts[2].eq_ignore_ascii_case("female") || parts[2] == "أنثى" {
                "female".to_string()
            } else {
                "male".to_string()
            }
        } else {
            "male".to_string()
        };

        let date_of_birth = if parts.len() > 3 && !parts[3].is_empty() {
            parts[3].clone()
        } else {
            "2015-01-01".to_string()
        };

        let previous_debt: f64 = if parts.len() > 4 && !parts[4].is_empty() {
            parts[4].parse::<f64>().unwrap_or(0.0)
        } else {
            0.0
        };

        conn.execute(
            "INSERT INTO students (full_name, father_name, classroom_id, admission_number, date_of_birth, gender, is_active, previous_debt, previous_study_year)
             VALUES (?1, '', ?2, ?3, ?4, ?5, 1, ?6, '')",
            rusqlite::params![full_name, classroom_id, admission_number, date_of_birth, gender, previous_debt],
        ).map_err(|e| format!("خطأ في السطر {}: {}", line_idx + 1, e))?;

        count += 1;
    }

    log::info!("Imported {} students successfully", count);
    Ok(())
}

fn get_next_admission_number(conn: &rusqlite::Connection) -> Result<String, String> {
    // 1. Get active academic year name
    let active_year_name: String = match conn.query_row::<String, _, _>(
        "SELECT name FROM academic_years WHERE is_active = 1 LIMIT 1", [], |r| r.get(0)
    ) {
        Ok(name) => name,
        Err(_) => {
            // Fallback 1: try active term
            match conn.query_row::<String, _, _>(
                "SELECT a.name FROM academic_years a JOIN terms t ON a.id = t.academic_year_id WHERE t.is_active = 1 LIMIT 1", [], |r| r.get(0)
            ) {
                Ok(name) => name,
                Err(_) => {
                    // Fallback 2: try latest year
                    match conn.query_row::<String, _, _>(
                        "SELECT name FROM academic_years ORDER BY id DESC LIMIT 1", [], |r| r.get(0)
                    ) {
                        Ok(name) => name,
                        Err(_) => {
                            // If no year exists, default to current year
                            chrono::Utc::now().format("%Y").to_string()
                        }
                    }
                }
            }
        }
    };

    // 2. Extract first 4 digits from the year name (or fallback to current year)
    let year_prefix: String = active_year_name.chars()
        .filter_map(|c| {
            if c.is_ascii_digit() {
                Some(c)
            } else if ('٠'..='٩').contains(&c) {
                // Convert Indic-Arabic digit to ASCII digit
                Some(char::from_u32('0' as u32 + (c as u32 - '٠' as u32)).unwrap())
            } else {
                None
            }
        })
        .take(4)
        .collect();
    
    let year_prefix = if year_prefix.len() == 4 {
        year_prefix
    } else {
        chrono::Utc::now().format("%Y").to_string()
    };

    // 3. Find the maximum sequential number for this prefix
    let pattern = format!("{}%", year_prefix);
    let max_seq: i64 = match conn.query_row::<i64, _, _>(
        "SELECT MAX(CAST(SUBSTR(admission_number, 5) AS INTEGER)) 
         FROM students 
         WHERE admission_number LIKE ?1 AND length(admission_number) = 8",
        [&pattern],
        |r| r.get(0)
    ) {
        Ok(seq) => seq,
        Err(_) => 0,
    };

    let next_seq = max_seq + 1;
    let next_admission_number = format!("{}{:04}", year_prefix, next_seq);
    Ok(next_admission_number)
}

#[tauri::command]
pub fn cmd_get_next_admission_number(state: State<Database>, token: String) -> Result<String, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    get_next_admission_number(&conn)
}

#[tauri::command]
pub fn cmd_create_student(state: State<Database>, token: String, full_name: String, father_name: String, classroom_id: i64, admission_number: String, date_of_birth: String, gender: String, image: Option<String>, address: Option<String>, phone_number: Option<String>, previous_debt: f64, previous_study_year: Option<String>, is_active: Option<bool>, discount_type_id: Option<i64>) -> Result<serde_json::Value, String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let active_status = is_active.unwrap_or(true);

    let mut final_admission_number = admission_number.trim().to_string();
    if final_admission_number.is_empty() {
        final_admission_number = get_next_admission_number(&conn)?;
    }

    conn.execute(
        "INSERT INTO students (full_name, father_name, classroom_id, admission_number, date_of_birth, gender, image, address, phone_number, is_active, previous_debt, previous_study_year, discount_type_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
        rusqlite::params![full_name, father_name, classroom_id, final_admission_number, date_of_birth, gender, image, address, phone_number, active_status, previous_debt, previous_study_year, discount_type_id],
    ).map_err(|e| format!("فشل إضافة الطالب: {}", e))?;

    let new_id = conn.last_insert_rowid();
    drop(conn);
    cmd_get_student(state, token, new_id)
}

#[tauri::command]
pub fn cmd_update_student(state: State<Database>, token: String, student_id: i64, full_name: String, father_name: String, classroom_id: i64, admission_number: String, date_of_birth: String, gender: String, is_active: bool, image: Option<String>, address: Option<String>, phone_number: Option<String>, previous_debt: f64, previous_study_year: Option<String>, discount_type_id: Option<i64>) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    conn.execute(
        "UPDATE students SET full_name=?1, father_name=?2, classroom_id=?3, admission_number=?4,
         date_of_birth=?5, gender=?6, is_active=?7, image=?8, address=?9, phone_number=?10,
         previous_debt=?11, previous_study_year=?12, discount_type_id=?13 WHERE id=?14 AND deleted_at IS NULL",
        rusqlite::params![full_name, father_name, classroom_id, admission_number, date_of_birth, gender, is_active, image, address, phone_number, previous_debt, previous_study_year, discount_type_id, student_id],
    ).map_err(|e| format!("فشل تحديث الطالب: {}", e))?;

    Ok(())
}

#[tauri::command]
pub fn cmd_delete_student(state: State<Database>, token: String, student_id: i64) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    conn.execute(
        "UPDATE students SET deleted_at = datetime('now') WHERE id = ?1",
        [student_id],
    ).map_err(|e| format!("فشل حذف الطالب: {}", e))?;

    Ok(())
}

// === CLASSROOMS ===

#[tauri::command]
pub fn cmd_get_classrooms(state: State<Database>, token: String) -> Result<Vec<Classroom>, String> {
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
pub fn cmd_create_classroom(state: State<Database>, token: String, name: String, level_order: i64) -> Result<Classroom, String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("INSERT INTO classrooms (name, level_order) VALUES (?1, ?2)", rusqlite::params![name, level_order])
        .map_err(|e| format!("فشل إضافة الصف: {}", e))?;
    let id = conn.last_insert_rowid();
    Ok(Classroom { id, name, level_order, students_count: Some(0) })
}

#[tauri::command]
pub fn cmd_update_classroom(state: State<Database>, token: String, id: i64, name: String, level_order: i64) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("UPDATE classrooms SET name=?1, level_order=?2 WHERE id=?3", rusqlite::params![name, level_order, id])
        .map_err(|e| format!("فشل تحديث الصف: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn cmd_delete_classroom(state: State<Database>, token: String, id: i64) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("DELETE FROM classrooms WHERE id=?1", [id])
        .map_err(|e| format!("فشل حذف الصف: {}", e))?;
    Ok(())
}

// === SUBJECTS ===

#[tauri::command]
pub fn cmd_get_subjects(state: State<Database>, token: String, classroom_id: Option<i64>) -> Result<Vec<Subject>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut sql = String::from(
        "SELECT sub.id, sub.name, sub.code, sub.classroom_id, c.name, sub.max_score, sub.pass_score
         FROM subjects sub LEFT JOIN classrooms c ON c.id = sub.classroom_id"
    );
    if let Some(_cid) = classroom_id {
        sql.push_str(" WHERE sub.classroom_id = ?1");
    }
    sql.push_str(" ORDER BY sub.name");

    let mut stmt = conn.prepare(&sql).map_err(|e| format!("SQL error: {}", e))?;

    let subjects: Vec<Subject> = if let Some(cid) = classroom_id {
        stmt.query_map([cid], |row| {
            Ok(Subject {
                id: row.get(0)?,
                name: row.get(1)?,
                code: row.get(2)?,
                classroom_id: row.get(3)?,
                classroom_name: row.get(4)?,
                max_score: row.get(5)?,
                pass_score: row.get(6)?,
            })
        }).map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect()
    } else {
        stmt.query_map([], |row| {
            Ok(Subject {
                id: row.get(0)?,
                name: row.get(1)?,
                code: row.get(2)?,
                classroom_id: row.get(3)?,
                classroom_name: row.get(4)?,
                max_score: row.get(5)?,
                pass_score: row.get(6)?,
            })
        }).map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect()
    };

    Ok(subjects)
}

#[tauri::command]
pub fn cmd_create_subject(state: State<Database>, token: String, name: String, code: String, classroom_id: i64, max_score: f64, pass_score: f64) -> Result<Subject, String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute(
        "INSERT INTO subjects (name, code, classroom_id, max_score, pass_score) VALUES (?1, ?2, ?3, ?4, ?5)",
        rusqlite::params![name, code, classroom_id, max_score, pass_score],
    ).map_err(|e| format!("فشل إضافة المادة: {}", e))?;
    let id = conn.last_insert_rowid();
    Ok(Subject { id, name, code, classroom_id, classroom_name: None, max_score, pass_score })
}

#[tauri::command]
pub fn cmd_update_subject(state: State<Database>, token: String, id: i64, name: String, code: String, classroom_id: i64, max_score: f64, pass_score: f64) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute(
        "UPDATE subjects SET name=?1, code=?2, classroom_id=?3, max_score=?4, pass_score=?5 WHERE id=?6",
        rusqlite::params![name, code, classroom_id, max_score, pass_score, id],
    ).map_err(|e| format!("فشل تحديث المادة: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn cmd_delete_subject(state: State<Database>, token: String, id: i64) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("DELETE FROM subjects WHERE id=?1", [id])
        .map_err(|e| format!("فشل حذف المادة: {}", e))?;
    Ok(())
}

// === TERMS & ACADEMIC YEARS ===

#[tauri::command]
pub fn cmd_get_terms(state: State<Database>, token: String, academic_year_id: Option<i64>) -> Result<Vec<Term>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let target_year_id = if let Some(year_id) = academic_year_id {
        Some(year_id)
    } else {
        conn.query_row::<i64, _, _>(
            "SELECT id FROM academic_years WHERE is_active = 1 LIMIT 1",
            [],
            |row| row.get(0)
        ).ok()
    };

    let terms = if let Some(year_id) = target_year_id {
        let mut stmt = conn.prepare(
            "SELECT t.id, t.academic_year_id, a.name, t.name, t.is_active, COALESCE(t.term_type, 'main')
             FROM terms t JOIN academic_years a ON a.id = t.academic_year_id
             WHERE t.academic_year_id = ?1
             ORDER BY a.name, t.name"
        ).map_err(|e| format!("SQL error: {}", e))?;
        let rows = stmt.query_map([year_id], |row| {
            let name: String = row.get(3)?;
            let raw_type: String = row.get(5)?;
            let ttype = if name == "الفترة الأولى" || name == "الفترة الثانية" {
                "main".to_string()
            } else {
                raw_type
            };
            Ok(Term {
                id: row.get(0)?,
                academic_year_id: row.get(1)?,
                academic_year_name: row.get(2)?,
                name,
                is_active: row.get(4)?,
                term_type: Some(ttype),
            })
        }).map_err(|e| format!("Query error: {}", e))?;
        let result: Vec<Term> = rows.filter_map(|r| r.ok()).collect();
        result
    } else {
        let mut stmt = conn.prepare(
            "SELECT t.id, t.academic_year_id, a.name, t.name, t.is_active, COALESCE(t.term_type, 'main')
             FROM terms t JOIN academic_years a ON a.id = t.academic_year_id
             ORDER BY a.name DESC, t.name"
        ).map_err(|e| format!("SQL error: {}", e))?;
        let rows = stmt.query_map([], |row| {
            let name: String = row.get(3)?;
            let raw_type: String = row.get(5)?;
            let ttype = if name == "الفترة الأولى" || name == "الفترة الثانية" {
                "main".to_string()
            } else {
                raw_type
            };
            Ok(Term {
                id: row.get(0)?,
                academic_year_id: row.get(1)?,
                academic_year_name: row.get(2)?,
                name,
                is_active: row.get(4)?,
                term_type: Some(ttype),
            })
        }).map_err(|e| format!("Query error: {}", e))?;
        let result: Vec<Term> = rows.filter_map(|r| r.ok()).collect();
        result
    };

    Ok(terms)
}

#[tauri::command]
pub fn cmd_create_term(
    state: State<Database>, 
    token: String, 
    academic_year_id: i64, 
    name: String,
    term_type: Option<String>
) -> Result<Term, String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar", "teacher"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    
    let actual_type = term_type.unwrap_or_else(|| {
        if name == "الفترة الأولى" || name == "الفترة الثانية" {
            "main".to_string()
        } else {
            "monthly".to_string()
        }
    });

    conn.execute(
        "INSERT INTO terms (academic_year_id, name, is_active, term_type) VALUES (?1, ?2, 0, ?3)",
        rusqlite::params![academic_year_id, name, actual_type],
    ).map_err(|e| format!("فشل إضافة الامتحان: {}", e))?;
    let id = conn.last_insert_rowid();
    Ok(Term { id, academic_year_id, academic_year_name: None, name, is_active: false, term_type: Some(actual_type) })
}

#[tauri::command]
pub fn cmd_activate_term(state: State<Database>, token: String, id: i64) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    // Find academic_year_id of this term
    let academic_year_id: i64 = conn.query_row(
        "SELECT academic_year_id FROM terms WHERE id = ?1",
        [id],
        |row| row.get(0)
    ).map_err(|e| format!("فشل العثور على السنة الدراسية للفصل: {}", e))?;

    // Deactivate all terms and activate the target one
    conn.execute("UPDATE terms SET is_active = 0 WHERE is_active = 1", [])
        .map_err(|e| format!("فشل إلغاء تنشيط الفصول السابقة: {}", e))?;
    conn.execute("UPDATE terms SET is_active = 1 WHERE id = ?1", [id])
        .map_err(|e| format!("فشل تنشيط الفصل: {}", e))?;

    // Deactivate all academic years and activate the corresponding one
    conn.execute("UPDATE academic_years SET is_active = 0 WHERE is_active = 1", [])
        .map_err(|e| format!("فشل إلغاء تنشيط السنوات الدراسية السابقة: {}", e))?;
    conn.execute("UPDATE academic_years SET is_active = 1 WHERE id = ?1", [academic_year_id])
        .map_err(|e| format!("فشل تنشيط السنة الدراسية: {}", e))?;

    Ok(())
}

#[tauri::command]
pub fn cmd_delete_term(state: State<Database>, token: String, id: i64) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("DELETE FROM terms WHERE id=?1", [id])
        .map_err(|e| format!("فشل حذف الفصل: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn cmd_get_academic_years(state: State<Database>, token: String) -> Result<Vec<AcademicYear>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut stmt = conn.prepare(
        "SELECT id, name, start_date, end_date, is_active FROM academic_years ORDER BY name DESC"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let years = stmt.query_map([], |row| {
        Ok(AcademicYear {
            id: row.get(0)?,
            name: row.get(1)?,
            start_date: row.get(2)?,
            end_date: row.get(3)?,
            is_active: row.get(4)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(years)
}

#[tauri::command]
pub fn cmd_create_academic_year(state: State<Database>, token: String, name: String, start_date: String, end_date: String) -> Result<AcademicYear, String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute(
        "INSERT INTO academic_years (name, start_date, end_date, is_active) VALUES (?1, ?2, ?3, 0)",
        rusqlite::params![name, start_date, end_date],
    ).map_err(|e| format!("فشل إضافة السنة الدراسية: {}", e))?;
    let id = conn.last_insert_rowid();
    conn.execute(
        "INSERT INTO terms (academic_year_id, name, is_active) VALUES (?1, 'الفترة الأولى', 0)",
        rusqlite::params![id],
    ).map_err(|e| format!("فشل إضافة الفترة الأولى: {}", e))?;
    conn.execute(
        "INSERT INTO terms (academic_year_id, name, is_active) VALUES (?1, 'الفترة الثانية', 0)",
        rusqlite::params![id],
    ).map_err(|e| format!("فشل إضافة الفترة الثانية: {}", e))?;
    Ok(AcademicYear { id, name, start_date, end_date, is_active: false })
}

// === GRADES ===

#[tauri::command]
pub fn cmd_get_grades(state: State<Database>, token: String, term_id: i64, classroom_id: Option<i64>, subject_id: Option<i64>) -> Result<Vec<Grade>, String> {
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

    let mut param_idx = 2;
    let mut param_values: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();
    param_values.push(Box::new(term_id));

    if let Some(cid) = classroom_id {
        sql.push_str(&format!(" AND s.classroom_id = ?{}", param_idx));
        param_values.push(Box::new(cid));
        param_idx += 1;
    }
    if let Some(sid) = subject_id {
        sql.push_str(&format!(" AND g.subject_id = ?{}", param_idx));
        param_values.push(Box::new(sid));
    }
    sql.push_str(" ORDER BY s.full_name");

    let params_ref: Vec<&dyn rusqlite::types::ToSql> = param_values.iter().map(|p| p.as_ref()).collect();
    let mut stmt = conn.prepare(&sql).map_err(|e| format!("SQL error: {}", e))?;

    let grades = stmt.query_map(params_ref.as_slice(), |row| {
        Ok(Grade {
            id: row.get(0)?,
            student_id: row.get(1)?,
            student_name: row.get(2)?,
            subject_id: row.get(3)?,
            subject_name: row.get(4)?,
            term_id: row.get(5)?,
            term_name: row.get(6)?,
            score: row.get(7)?,
            max_score: row.get(8)?,
            remarks: row.get(9)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(grades)
}

#[tauri::command]
pub fn cmd_fetch_students_for_grades(state: State<Database>, token: String, term_id: i64, classroom_id: i64) -> Result<Vec<GradeEntry>, String> {
    let _user = auth::check_session(&state, &token)?;
    log::info!("cmd_fetch_students_for_grades: term_id={}, classroom_id={}", term_id, classroom_id);
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut stmt = conn.prepare(
        "SELECT s.id, s.full_name
         FROM students s
         WHERE s.deleted_at IS NULL
           AND COALESCE(
               (SELECT DISTINCT sub.classroom_id FROM grades g2 JOIN subjects sub ON sub.id = g2.subject_id WHERE g2.student_id = s.id AND g2.term_id = ?1 LIMIT 1),
               s.classroom_id
           ) = ?2
         ORDER BY s.full_name"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let students: Vec<(i64, String)> = stmt.query_map(rusqlite::params![term_id, classroom_id], |row| {
        Ok((row.get(0)?, row.get(1)?))
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    // Get all subjects for this classroom with term's grades data
    let subjects = conn.prepare(
        "SELECT id, name, max_score, pass_score FROM subjects WHERE classroom_id = ?1 ORDER BY name"
    ).map_err(|e| format!("SQL error: {}", e))?
    .query_map([classroom_id], |row| {
        Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?, row.get::<_, f64>(2)?, row.get::<_, f64>(3)?))
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect::<Vec<_>>();

    let mut entries = Vec::new();
    for (student_id, student_name) in &students {
        for (subject_id, subject_name, max_score, pass_score) in &subjects {
            // Check if grade already exists
            let existing: Option<(f64, Option<String>)> = conn.query_row(
                "SELECT score, remarks FROM grades WHERE student_id = ?1 AND subject_id = ?2 AND term_id = ?3",
                rusqlite::params![student_id, subject_id, term_id],
                |row| Ok((row.get(0)?, row.get(1)?)),
            ).ok();

            entries.push(GradeEntry {
                student_id: *student_id,
                student_name: student_name.clone(),
                subject_id: *subject_id,
                subject_name: subject_name.clone(),
                score: existing.as_ref().map(|(s, _)| *s).unwrap_or(0.0),
                max_score: *max_score,
                pass_score: *pass_score,
                remarks: existing.as_ref().and_then(|(_, r)| r.clone()),
            });
        }
    }

    Ok(entries)
}

#[tauri::command]
pub fn cmd_save_grades(state: State<Database>, token: String, term_id: i64, grades: Vec<GradeInput>) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    for g in &grades {
        conn.execute(
            "INSERT INTO grades (student_id, subject_id, term_id, score, max_score, remarks)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(student_id, subject_id, term_id) DO UPDATE SET
             score = excluded.score, max_score = excluded.max_score, remarks = excluded.remarks",
            rusqlite::params![g.student_id, g.subject_id, term_id, g.score, g.max_score, g.remarks],
        ).map_err(|e| format!("فشل حفظ الدرجات: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
pub fn cmd_get_grade_stats(state: State<Database>, token: String, term_id: i64, classroom_id: i64) -> Result<Vec<GradeStats>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    let mut stmt = conn.prepare(
        "SELECT sub.id, sub.name,
                ROUND(AVG(g.score), 2), MAX(g.score), MIN(g.score),
                COUNT(g.id),
                (SELECT COUNT(*) FROM students s2 
                 WHERE s2.deleted_at IS NULL 
                   AND COALESCE(
                       (SELECT DISTINCT sub3.classroom_id FROM grades g3 JOIN subjects sub3 ON sub3.id = g3.subject_id WHERE g3.student_id = s2.id AND g3.term_id = ?1 LIMIT 1),
                       s2.classroom_id
                   ) = ?2)
         FROM subjects sub
         LEFT JOIN grades g ON g.subject_id = sub.id AND g.term_id = ?1
         WHERE sub.classroom_id = ?2
         GROUP BY sub.id
         ORDER BY sub.name"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let stats = stmt.query_map(rusqlite::params![term_id, classroom_id], |row| {
        Ok(GradeStats {
            subject_id: row.get(0)?,
            subject_name: row.get(1)?,
            average: row.get(2)?,
            highest: row.get(3)?,
            lowest: row.get(4)?,
            graded_count: row.get(5)?,
            total_students: row.get(6)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(stats)
}

// === FEES ===

#[tauri::command]
pub fn cmd_get_fees(state: State<Database>, token: String, classroom_id: Option<i64>) -> Result<Vec<Fee>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut sql = String::from(
        "SELECT f.id, f.classroom_id, c.name, f.title, f.amount, f.academic_year
         FROM fees f JOIN classrooms c ON c.id = f.classroom_id"
    );
    if let Some(_cid) = classroom_id {
        sql.push_str(" WHERE f.classroom_id = ?1");
    }
    sql.push_str(" ORDER BY c.name, f.title");

    let mut stmt = conn.prepare(&sql).map_err(|e| format!("SQL error: {}", e))?;

    let fees: Vec<Fee> = if let Some(cid) = classroom_id {
        stmt.query_map([cid], |row| {
            Ok(Fee {
                id: row.get(0)?,
                classroom_id: row.get(1)?,
                classroom_name: row.get(2)?,
                title: row.get(3)?,
                amount: row.get(4)?,
                academic_year: row.get(5)?,
            })
        }).map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect()
    } else {
        stmt.query_map([], |row| {
            Ok(Fee {
                id: row.get(0)?,
                classroom_id: row.get(1)?,
                classroom_name: row.get(2)?,
                title: row.get(3)?,
                amount: row.get(4)?,
                academic_year: row.get(5)?,
            })
        }).map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect()
    };

    Ok(fees)
}

#[tauri::command]
pub fn cmd_create_fee(state: State<Database>, token: String, classroom_id: i64, title: String, amount: f64, academic_year: Option<String>) -> Result<Fee, String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute(
        "INSERT INTO fees (classroom_id, title, amount, academic_year) VALUES (?1, ?2, ?3, ?4)",
        rusqlite::params![classroom_id, title, amount, academic_year],
    ).map_err(|e| format!("فشل إضافة الرسوم: {}", e))?;
    let id = conn.last_insert_rowid();
    Ok(Fee { id, classroom_id, classroom_name: None, title, amount, academic_year })
}

#[tauri::command]
pub fn cmd_delete_fee(state: State<Database>, token: String, id: i64) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("DELETE FROM fees WHERE id=?1", [id])
        .map_err(|e| format!("فشل حذف الرسوم: {}", e))?;
    Ok(())
}

// === PAYMENTS ===

#[tauri::command]
pub fn cmd_get_payments(state: State<Database>, token: String, student_id: Option<i64>, classroom_id: Option<i64>, date_from: Option<String>, date_to: Option<String>) -> Result<Vec<Payment>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut sql = String::from(
        "SELECT p.id, p.student_id, s.full_name, p.amount, p.payment_date,
                p.payment_method, p.receipt_number, p.notes, u.name, p.created_at,
                p.split_payments, p.bankak_transaction_number, p.bankak_transfer_date
         FROM payments p
         JOIN students s ON s.id = p.student_id
         LEFT JOIN users u ON u.id = p.created_by
         WHERE p.deleted_at IS NULL"
    );

    let mut param_values: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();
    let mut idx = 1;

    if let Some(sid) = student_id {
        sql.push_str(&format!(" AND p.student_id = ?{}", idx));
        param_values.push(Box::new(sid));
        idx += 1;
    }
    if let Some(cid) = classroom_id {
        sql.push_str(&format!(" AND s.classroom_id = ?{}", idx));
        param_values.push(Box::new(cid));
        idx += 1;
    }
    if let Some(ref df) = date_from {
        sql.push_str(&format!(" AND p.payment_date >= ?{}", idx));
        param_values.push(Box::new(df.clone()));
        idx += 1;
    }
    if let Some(ref dt) = date_to {
        sql.push_str(&format!(" AND p.payment_date <= ?{}", idx));
        param_values.push(Box::new(dt.clone()));
    }

    sql.push_str(" ORDER BY p.payment_date DESC, p.created_at DESC");

    let params_ref: Vec<&dyn rusqlite::types::ToSql> = param_values.iter().map(|p| p.as_ref()).collect();
    let mut stmt = conn.prepare(&sql).map_err(|e| format!("SQL error: {}", e))?;

    let payments = stmt.query_map(params_ref.as_slice(), |row| {
        Ok(Payment {
            id: row.get(0)?,
            student_id: row.get(1)?,
            student_name: row.get(2)?,
            amount: row.get(3)?,
            payment_date: row.get(4)?,
            payment_method: row.get(5)?,
            receipt_number: row.get(6)?,
            notes: row.get(7)?,
            created_by: row.get(8)?,
            created_at: row.get(9)?,
            split_payments: row.get(10)?,
            bankak_transaction_number: row.get(11)?,
            bankak_transfer_date: row.get(12)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(payments)
}

#[tauri::command]
pub fn cmd_create_payment(
    state: State<Database>,
    token: String,
    student_id: i64,
    amount: f64,
    payment_date: String,
    payment_method: String,
    receipt_number: String,
    notes: Option<String>,
    created_by: i64,
    split_payments: Option<String>,
    bankak_transaction_number: Option<String>,
    bankak_transfer_date: Option<String>,
) -> Result<Payment, String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    // Validate Bankak transaction number uniqueness
    if let Some(ref ref_num) = bankak_transaction_number {
        if !ref_num.trim().is_empty() {
            let exists: bool = conn.query_row(
                "SELECT EXISTS(SELECT 1 FROM payments WHERE bankak_transaction_number = ?1 AND deleted_at IS NULL)",
                [ref_num],
                |row| row.get(0),
            ).unwrap_or(false);
            if exists {
                return Err("رقم العملية المدخل مكرر وموجود مسبقاً في النظام!".to_string());
            }
        }
    }

    conn.execute(
        "INSERT INTO payments (student_id, amount, payment_date, payment_method, receipt_number, notes, created_by, split_payments, bankak_transaction_number, bankak_transfer_date)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        rusqlite::params![
            student_id,
            amount,
            payment_date,
            payment_method,
            receipt_number,
            notes,
            created_by,
            split_payments,
            bankak_transaction_number,
            bankak_transfer_date
        ],
    ).map_err(|e| format!("فشل إضافة الدفعة: {}", e))?;

    let id = conn.last_insert_rowid();
    Ok(Payment {
        id, student_id, student_name: None, amount, payment_date,
        payment_method, receipt_number, notes, created_by: None, created_at: None,
        split_payments, bankak_transaction_number, bankak_transfer_date,
    })
}

#[tauri::command]
pub fn cmd_delete_payment(state: State<Database>, token: String, id: i64) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin", "registrar"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("UPDATE payments SET deleted_at = datetime('now') WHERE id=?1", [id])
        .map_err(|e| format!("فشل حذف الدفعة: {}", e))?;
    Ok(())
}

// === BALANCES & DASHBOARD ===

#[tauri::command]
pub fn cmd_get_balances(state: State<Database>, token: String, classroom_id: Option<i64>) -> Result<Vec<BalanceInfo>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut sql = String::from(
        "SELECT s.id, s.full_name, s.admission_number, c.name,
                COALESCE((SELECT SUM(f.amount) FROM fees f WHERE f.classroom_id = s.classroom_id), 0) as class_fees,
                COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.student_id = s.id AND p.deleted_at IS NULL), 0) as total_paid,
                s.image,
                s.previous_debt,
                dt.percentage as discount_percentage
         FROM students s
         JOIN classrooms c ON c.id = s.classroom_id
         LEFT JOIN discount_types dt ON dt.id = s.discount_type_id
         WHERE s.deleted_at IS NULL"
    );
    if let Some(_cid) = classroom_id {
        sql.push_str(" AND s.classroom_id = ?1");
    }
    sql.push_str(" ORDER BY s.full_name");

    // Get next receipt number
    let next_rn: String = conn.query_row(
        "SELECT COALESCE('RCP-' || (CAST(SUBSTR(MAX(receipt_number), 5) AS INTEGER) + 1), 'RCP-1001') FROM payments",
        [], |r| r.get(0)
    ).unwrap_or_else(|_| "RCP-1001".to_string());

    let mut stmt = conn.prepare(&sql).map_err(|e| format!("SQL error: {}", e))?;

    let balances: Vec<BalanceInfo> = if let Some(cid) = classroom_id {
        stmt.query_map([cid], |row| {
            let class_fees: f64 = row.get(4)?;
            let total_paid: f64 = row.get(5)?;
            let image: Option<String> = row.get(6)?;
            let previous_debt: f64 = row.get(7)?;
            let discount_percentage: Option<f64> = row.get(8)?;
            let discount_pct = discount_percentage.unwrap_or(0.0);
            let total_fees = class_fees * (1.0 - discount_pct / 100.0) + previous_debt;
            Ok(BalanceInfo {
                student_id: row.get(0)?,
                student_name: row.get(1)?,
                admission_number: row.get(2)?,
                classroom_name: row.get(3)?,
                total_fees,
                total_paid,
                balance: total_fees - total_paid,
                image,
                next_receipt_number: next_rn.clone(),
            })
        }).map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect()
    } else {
        stmt.query_map([], |row| {
            let class_fees: f64 = row.get(4)?;
            let total_paid: f64 = row.get(5)?;
            let image: Option<String> = row.get(6)?;
            let previous_debt: f64 = row.get(7)?;
            let discount_percentage: Option<f64> = row.get(8)?;
            let discount_pct = discount_percentage.unwrap_or(0.0);
            let total_fees = class_fees * (1.0 - discount_pct / 100.0) + previous_debt;
            Ok(BalanceInfo {
                student_id: row.get(0)?,
                student_name: row.get(1)?,
                admission_number: row.get(2)?,
                classroom_name: row.get(3)?,
                total_fees,
                total_paid,
                balance: total_fees - total_paid,
                image,
                next_receipt_number: next_rn.clone(),
            })
        }).map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect()
    };

    Ok(balances)
}

#[tauri::command]
pub fn cmd_get_dashboard_stats(state: State<Database>, token: String) -> Result<DashboardStats, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let total_students: i64 = conn.query_row(
        "SELECT COUNT(*) FROM students WHERE deleted_at IS NULL", [], |r| r.get(0)
    ).unwrap_or(0);

    let active_students: i64 = conn.query_row(
        "SELECT COUNT(*) FROM students WHERE deleted_at IS NULL AND is_active = 1", [], |r| r.get(0)
    ).unwrap_or(0);

    let total_classrooms: i64 = conn.query_row(
        "SELECT COUNT(*) FROM classrooms", [], |r| r.get(0)
    ).unwrap_or(0);

    let total_users: i64 = conn.query_row(
        "SELECT COUNT(*) FROM users WHERE deleted_at IS NULL", [], |r| r.get(0)
    ).unwrap_or(0);

    let total_fees_collected: f64 = conn.query_row(
        "SELECT COALESCE(SUM(amount), 0) FROM payments WHERE deleted_at IS NULL", [], |r| r.get(0)
    ).unwrap_or(0.0);

    // Monthly revenue (current month)
    let monthly_revenue: f64 = conn.query_row(
        "SELECT COALESCE(SUM(amount), 0) FROM payments
         WHERE deleted_at IS NULL
         AND strftime('%Y-%m', payment_date) = strftime('%Y-%m', 'now')", [], |r| r.get(0)
    ).unwrap_or(0.0);

    // Students per classroom
    let mut stmt = conn.prepare(
        "SELECT c.name, COUNT(s.id)
         FROM classrooms c
         LEFT JOIN students s ON s.classroom_id = c.id AND s.deleted_at IS NULL
         GROUP BY c.id ORDER BY c.level_order"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let students_per_classroom: Vec<ClassroomCount> = stmt.query_map([], |row| {
        Ok(ClassroomCount {
            classroom_name: row.get(0)?,
            count: row.get(1)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    // Recent payments
    let mut stmt = conn.prepare(
        "SELECT p.id, p.student_id, s.full_name, p.amount, p.payment_date,
                p.payment_method, p.receipt_number, p.notes, u.name, p.created_at,
                p.split_payments, p.bankak_transaction_number, p.bankak_transfer_date
         FROM payments p
         JOIN students s ON s.id = p.student_id
         LEFT JOIN users u ON u.id = p.created_by
         WHERE p.deleted_at IS NULL
         ORDER BY p.created_at DESC LIMIT 10"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let recent_payments: Vec<Payment> = stmt.query_map([], |row| {
        Ok(Payment {
            id: row.get(0)?,
            student_id: row.get(1)?,
            student_name: row.get(2)?,
            amount: row.get(3)?,
            payment_date: row.get(4)?,
            payment_method: row.get(5)?,
            receipt_number: row.get(6)?,
            notes: row.get(7)?,
            created_by: row.get(8)?,
            created_at: row.get(9)?,
            split_payments: row.get(10)?,
            bankak_transaction_number: row.get(11)?,
            bankak_transfer_date: row.get(12)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(DashboardStats {
        total_students,
        total_classrooms,
        total_users,
        total_fees_collected,
        monthly_revenue,
        active_students,
        students_per_classroom,
        recent_payments,
    })
}

#[tauri::command]
pub fn cmd_get_student_balance(state: State<Database>, token: String, student_id: i64) -> Result<BalanceInfo, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let next_rn: String = conn.query_row(
        "SELECT COALESCE('RCP-' || (CAST(SUBSTR(MAX(receipt_number), 5) AS INTEGER) + 1), 'RCP-1001') FROM payments",
        [], |r| r.get(0)
    ).unwrap_or_else(|_| "RCP-1001".to_string());

    conn.query_row(
        "SELECT s.id, s.full_name, s.admission_number, c.name,
                COALESCE((SELECT SUM(f.amount) FROM fees f WHERE f.classroom_id = s.classroom_id), 0) as class_fees,
                COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.student_id = s.id AND p.deleted_at IS NULL), 0) as total_paid,
                s.image,
                s.previous_debt,
                dt.percentage as discount_percentage
         FROM students s
         JOIN classrooms c ON c.id = s.classroom_id
         LEFT JOIN discount_types dt ON dt.id = s.discount_type_id
         WHERE s.id = ?1 AND s.deleted_at IS NULL",
        [student_id],
        |row| {
            let class_fees: f64 = row.get(4)?;
            let total_paid: f64 = row.get(5)?;
            let image: Option<String> = row.get(6)?;
            let previous_debt: f64 = row.get(7)?;
            let discount_percentage: Option<f64> = row.get(8)?;
            let discount_pct = discount_percentage.unwrap_or(0.0);
            let total_fees = class_fees * (1.0 - discount_pct / 100.0) + previous_debt;
            Ok(BalanceInfo {
                student_id: row.get(0)?,
                student_name: row.get(1)?,
                admission_number: row.get(2)?,
                classroom_name: row.get(3)?,
                total_fees,
                total_paid,
                balance: total_fees - total_paid,
                image,
                next_receipt_number: next_rn,
            })
        }
    ).map_err(|_| "الطالب غير موجود".to_string())
}

// === USERS ===

#[tauri::command]
pub fn cmd_get_users(state: State<Database>, token: String) -> Result<Vec<User>, String> {
    let user = auth::check_session(&state, &token)?;
    auth::check_role(&user, &["admin"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut stmt = conn.prepare(
        "SELECT id, name, email, role, must_change_password, permissions FROM users WHERE deleted_at IS NULL ORDER BY name"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let users = stmt.query_map([], |row| {
        let permissions_str: Option<String> = row.get(5)?;
        let permissions: Option<Vec<String>> = permissions_str.and_then(|s| serde_json::from_str(&s).ok());
        Ok(User {
            id: row.get(0)?,
            name: row.get(1)?,
            email: row.get(2)?,
            role: row.get(3)?,
            must_change_password: row.get(4)?,
            permissions,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(users)
}

#[tauri::command]
pub fn cmd_create_user(state: State<Database>, token: String, name: String, email: String, password: String, role: String, permissions: Vec<String>) -> Result<(), String> {
    let user = auth::check_session(&state, &token)?;
    auth::check_role(&user, &["admin"])?;
    let hash = auth::hash_password(&password)?;
    let permissions_str = serde_json::to_string(&permissions).unwrap_or_else(|_| "[]".to_string());
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute(
        "INSERT INTO users (name, email, password, role, permissions) VALUES (?1, ?2, ?3, ?4, ?5)",
        rusqlite::params![name, email, hash, role, permissions_str],
    ).map_err(|e| {
        let err_str = e.to_string();
        if err_str.contains("UNIQUE constraint failed") && err_str.contains("users.email") {
            "البريد الإلكتروني المدخل مستخدم بالفعل من قبل حساب آخر. يرجى استخدام بريد إلكتروني آخر.".to_string()
        } else {
            format!("فشل إضافة المستخدم: {}", e)
        }
    })?;
    Ok(())
}

#[tauri::command]
pub fn cmd_update_user(state: State<Database>, token: String, id: i64, name: String, email: String, role: String, password: Option<String>, permissions: Vec<String>) -> Result<(), String> {
    let user = auth::check_session(&state, &token)?;
    auth::check_role(&user, &["admin"])?;
    let permissions_str = serde_json::to_string(&permissions).unwrap_or_else(|_| "[]".to_string());
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    if let Some(pwd) = password {
        if !pwd.is_empty() {
            let hash = auth::hash_password(&pwd)?;
            conn.execute(
                "UPDATE users SET name=?1, email=?2, role=?3, password=?4, permissions=?5 WHERE id=?6 AND deleted_at IS NULL",
                rusqlite::params![name, email, role, hash, permissions_str, id],
            ).map_err(|e| {
                let err_str = e.to_string();
                if err_str.contains("UNIQUE constraint failed") && err_str.contains("users.email") {
                    "البريد الإلكتروني المدخل مستخدم بالفعل من قبل حساب آخر. يرجى استخدام بريد إلكتروني آخر.".to_string()
                } else {
                    format!("فشل تحديث المستخدم: {}", e)
                }
            })?;
            return Ok(());
        }
    }
    conn.execute(
        "UPDATE users SET name=?1, email=?2, role=?3, permissions=?4 WHERE id=?5 AND deleted_at IS NULL",
        rusqlite::params![name, email, role, permissions_str, id],
    ).map_err(|e| {
        let err_str = e.to_string();
        if err_str.contains("UNIQUE constraint failed") && err_str.contains("users.email") {
            "البريد الإلكتروني المدخل مستخدم بالفعل من قبل حساب آخر. يرجى استخدام بريد إلكتروني آخر.".to_string()
        } else {
            format!("فشل تحديث المستخدم: {}", e)
        }
    })?;
    Ok(())
}

#[tauri::command]
pub fn cmd_delete_user(state: State<Database>, token: String, id: i64) -> Result<(), String> {
    let user = auth::check_session(&state, &token)?;
    auth::check_role(&user, &["admin"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("UPDATE users SET deleted_at = datetime('now') WHERE id=?1", [id])
        .map_err(|e| format!("فشل حذف المستخدم: {}", e))?;
    Ok(())
}

// === SETTINGS ===

#[tauri::command]
pub fn cmd_get_settings(state: State<Database>, token: String) -> Result<Vec<Setting>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut stmt = conn.prepare("SELECT id, key, value FROM settings ORDER BY key")
        .map_err(|e| format!("SQL error: {}", e))?;

    let settings = stmt.query_map([], |row| {
        Ok(Setting {
            id: row.get(0)?,
            key: row.get(1)?,
            value: row.get(2)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(settings)
}

#[tauri::command]
pub fn cmd_get_public_settings(state: State<Database>) -> Result<Vec<Setting>, String> {
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut stmt = conn.prepare("SELECT id, key, value FROM settings WHERE key IN ('school_name', 'school_logo') ORDER BY key")
        .map_err(|e| format!("SQL error: {}", e))?;

    let settings = stmt.query_map([], |row| {
        Ok(Setting {
            id: row.get(0)?,
            key: row.get(1)?,
            value: row.get(2)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(settings)
}

#[tauri::command]
pub fn cmd_save_setting(state: State<Database>, token: String, key: String, value: String) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    auth::check_role(&_user, &["admin"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        rusqlite::params![key, value],
    ).map_err(|e| format!("فشل حفظ الإعدادات: {}", e))?;
    Ok(())
}

// === FORMER STUDENTS ===

#[tauri::command]
pub fn cmd_get_former_students(state: State<Database>, token: String) -> Result<Vec<FormerStudent>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    // Get active academic year with fallback
    let active_year_id: Option<i64> = conn.query_row::<i64, _, _>(
        "SELECT id FROM academic_years WHERE is_active = 1 LIMIT 1", [], |r| r.get(0)
    ).ok().or_else(|| {
        conn.query_row::<i64, _, _>(
            "SELECT academic_year_id FROM terms WHERE is_active = 1 LIMIT 1", [], |r| r.get(0)
        ).ok().or_else(|| {
            conn.query_row::<i64, _, _>(
                "SELECT id FROM academic_years ORDER BY id DESC LIMIT 1", [], |r| r.get(0)
            ).ok()
        })
    });

    let mut stmt = conn.prepare(
        "SELECT s.id, s.full_name, s.admission_number, s.is_active, s.previous_study_year,
                c.name AS last_classroom,
                (SELECT a.name FROM student_enrollments se
                 JOIN academic_years a ON a.id = se.academic_year_id
                 WHERE se.student_id = s.id ORDER BY se.academic_year_id DESC LIMIT 1) AS last_year
         FROM students s
         LEFT JOIN classrooms c ON c.id = s.classroom_id
         WHERE s.deleted_at IS NULL AND s.is_active = 0
         ORDER BY s.full_name"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let rows = stmt.query_map([], |row| {
        Ok(FormerStudent {
            id: row.get(0)?,
            full_name: row.get(1)?,
            admission_number: row.get(2)?,
            is_active: row.get(3)?,
            previous_study_year: row.get(4)?,
            last_classroom: row.get(5)?,
            last_academic_year: row.get(6)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?;

    let students: Vec<FormerStudent> = rows.filter_map(|r| r.ok()).collect();
    Ok(students)
}

// === BACKUP ===

#[tauri::command]
pub fn cmd_get_backups(state: State<Database>, token: String) -> Result<Vec<BackupInfo>, String> {
    let _user = auth::check_session(&state, &token)?;
    auth::check_role(&_user, &["admin"])?;

    let backup_dir = state.data_dir.join("backups");
    if !backup_dir.exists() {
        return Ok(Vec::new());
    }

    let mut backups = Vec::new();
    let mut entries: Vec<_> = std::fs::read_dir(&backup_dir).map_err(|e| format!("خطأ في القراءة: {}", e))?
        .filter_map(|e| e.ok())
        .filter(|e| e.file_name().to_string_lossy().ends_with(".sqlite"))
        .collect();

    entries.sort_by_key(|e| e.metadata().and_then(|m| m.modified()).ok());

    for entry in entries.iter().rev() {
        let meta = entry.metadata().map_err(|e| format!("خطأ: {}", e))?;
        let filename = entry.file_name().to_string_lossy().to_string();
        backups.push(BackupInfo {
            filename,
            size: meta.len() as i64,
            created_at: chrono::DateTime::<chrono::Utc>::from(meta.modified().unwrap_or(std::time::SystemTime::UNIX_EPOCH))
                .format("%Y-%m-%d %H:%M:%S").to_string(),
        });
    }

    Ok(backups)
}

#[tauri::command]
pub fn cmd_create_backup(state: State<Database>, token: String) -> Result<String, String> {
    let _user = auth::check_session(&state, &token)?;
    auth::check_role(&_user, &["admin"])?;

    let backup_dir = state.data_dir.join("backups");
    std::fs::create_dir_all(&backup_dir).map_err(|e| format!("خطأ في إنشاء المجلد: {}", e))?;

    let timestamp = chrono::Utc::now().format("%Y%m%d_%H%M%S");
    let backup_file = backup_dir.join(format!("backup_{}.sqlite", timestamp));

    // IMPORTANT: Lock DB before copying
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    // Safe backup using rusqlite Backup API
    Database::perform_backup(&conn, &backup_file).map_err(|e| format!("فشل النسخ الاحتياطي: {}", e))?;

    // Release lock implicitly on drop

    Ok(format!("backup_{}.sqlite", timestamp))
}

#[tauri::command]
pub fn cmd_create_backup_custom(state: State<Database>, token: String) -> Result<Option<String>, String> {
    let _user = auth::check_session(&state, &token)?;
    auth::check_role(&_user, &["admin"])?;

    let timestamp = chrono::Utc::now().format("%Y%m%d_%H%M%S");
    let default_name = format!("backup_{}.sqlite", timestamp);

    // Open Save File dialog
    let file_path = rfd::FileDialog::new()
        .set_file_name(&default_name)
        .add_filter("SQLite Database", &["sqlite", "db"])
        .save_file();

    let path = match file_path {
        Some(p) => p,
        None => return Ok(None), // User cancelled
    };

    // Lock DB
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    // Safe backup to custom path using rusqlite Backup API
    Database::perform_backup(&conn, &path).map_err(|e| format!("فشل النسخ الاحتياطي: {}", e))?;

    // Also copy to the internal backups directory so it shows up in history!
    let backup_dir = state.data_dir.join("backups");
    let _ = std::fs::create_dir_all(&backup_dir);
    let internal_backup_file = backup_dir.join(&default_name);
    let _ = Database::perform_backup(&conn, &internal_backup_file);

    Ok(Some(path.to_string_lossy().to_string()))
}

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

    if !backup_file.exists() {
        return Err("ملف النسخة الاحتياطية غير موجود".to_string());
    }

    let mut conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    
    // Restore using SQLite Backup API into the active open connection
    Database::perform_restore(&backup_file, &mut conn)
        .map_err(|e| format!("فشل استعادة النسخة الاحتياطية: {}", e))?;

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

    let mut conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    
    // Restore using SQLite Backup API into the active open connection
    Database::perform_restore(&path, &mut conn)
        .map_err(|e| format!("فشل استعادة النسخة الاحتياطية: {}", e))?;

    Ok(Some(path.to_string_lossy().to_string()))
}

#[tauri::command]
pub fn cmd_select_directory(state: State<Database>, token: String) -> Result<Option<String>, String> {
    let _user = auth::check_session(&state, &token)?;
    auth::check_role(&_user, &["admin"])?;

    let folder = rfd::FileDialog::new().pick_folder();
    Ok(folder.map(|p| p.to_string_lossy().to_string()))
}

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

    if backup_file.exists() {
        std::fs::remove_file(&backup_file).map_err(|e| format!("فشل حذف الملف: {}", e))?;
    }
    Ok(())
}

// === REPORTS ===

#[tauri::command]
pub fn cmd_get_classroom_ranking(state: State<Database>, token: String, term_id: i64, classroom_id: i64) -> Result<Vec<RankingEntry>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut stmt = conn.prepare(
        "SELECT s.id, s.full_name, c.name,
                COALESCE(SUM(g.score), 0),
                COALESCE(SUM(g.max_score), 0),
                s.admission_number
         FROM students s
         JOIN classrooms c ON c.id = ?2
         LEFT JOIN grades g ON g.student_id = s.id AND g.term_id = ?1 AND g.subject_id IN (SELECT id FROM subjects WHERE classroom_id = ?2)
         WHERE s.deleted_at IS NULL
           AND COALESCE(
               (SELECT DISTINCT sub2.classroom_id FROM grades g2 JOIN subjects sub2 ON sub2.id = g2.subject_id WHERE g2.student_id = s.id AND g2.term_id = ?1 LIMIT 1),
               s.classroom_id
           ) = ?2
         GROUP BY s.id
         ORDER BY SUM(g.score) DESC"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let mut entries: Vec<RankingEntry> = stmt.query_map(rusqlite::params![term_id, classroom_id], |row| {
        let total_score: f64 = row.get(3)?;
        let max_total: f64 = row.get(4)?;
        let percentage = if max_total > 0.0 { (total_score / max_total) * 100.0 } else { 0.0 };
        Ok(RankingEntry {
            student_id: row.get(0)?,
            student_name: row.get(1)?,
            classroom_name: row.get(2)?,
            total_score,
            max_total,
            percentage: (percentage * 100.0).round() / 100.0,
            rank: 0,
            admission_number: row.get(5)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    // Assign ranks
    for (i, entry) in entries.iter_mut().enumerate() {
        entry.rank = (i + 1) as i64;
    }

    Ok(entries)
}

#[tauri::command]
pub fn cmd_get_student_certificate(state: State<Database>, token: String, student_id: i64, term_id: i64) -> Result<serde_json::Value, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let student = conn.query_row(
        "SELECT s.id, s.full_name, s.father_name, c.name, s.admission_number, s.is_active
         FROM students s
         JOIN classrooms c ON c.id = COALESCE(
             (SELECT DISTINCT sub.classroom_id FROM grades g JOIN subjects sub ON sub.id = g.subject_id WHERE g.student_id = s.id AND g.term_id = ?2 LIMIT 1),
             s.classroom_id
         )
         WHERE s.id = ?1 AND s.deleted_at IS NULL",
        rusqlite::params![student_id, term_id],
        |row| {
            Ok(serde_json::json!({
                "id": row.get::<_, i64>(0)?,
                "full_name": row.get::<_, String>(1)?,
                "father_name": row.get::<_, String>(2)?,
                "classroom": row.get::<_, String>(3)?,
                "admission_number": row.get::<_, String>(4)?,
                "is_active": row.get::<_, i64>(5)? == 1,
            }))
        }
    ).map_err(|_| "الطالب غير موجود".to_string())?;

    let term = conn.query_row(
        "SELECT t.name, a.name FROM terms t JOIN academic_years a ON a.id = t.academic_year_id WHERE t.id = ?1",
        [term_id],
        |row| {
            Ok(serde_json::json!({
                "name": row.get::<_, String>(0)?,
                "year": row.get::<_, String>(1)?,
            }))
        }
    ).map_err(|_| "الفصل غير موجود".to_string())?;

    let mut stmt = conn.prepare(
        "SELECT sub.name, g.score, g.max_score, sub.pass_score
         FROM grades g JOIN subjects sub ON sub.id = g.subject_id
         WHERE g.student_id = ?1 AND g.term_id = ?2
           AND sub.classroom_id = COALESCE(
               (SELECT DISTINCT sub2.classroom_id FROM grades g2 JOIN subjects sub2 ON sub2.id = g2.subject_id WHERE g2.student_id = ?1 AND g2.term_id = ?2 LIMIT 1),
               (SELECT classroom_id FROM students WHERE id = ?1)
           )
         ORDER BY sub.name"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let subjects: Vec<serde_json::Value> = stmt.query_map(rusqlite::params![student_id, term_id], |row| {
        let name: String = row.get(0)?;
        let score: f64 = row.get(1)?;
        let max_score: f64 = row.get(2)?;
        let pass_score: f64 = row.get(3)?;
        
        let pct = if max_score > 0.0 { (score / max_score) * 100.0 } else { 0.0 };
        let appreciation = if pct >= 90.0 {
            "ممتاز"
        } else if pct >= 80.0 {
            "جيد جداً"
        } else if pct >= 70.0 {
            "جيد"
        } else if pct >= 50.0 {
            "مقبول"
        } else {
            "راسب"
        }.to_string();

        Ok(serde_json::json!({
            "subject_name": name,
            "passing_grade": pass_score,
            "max_grade": max_score,
            "score": score,
            "appreciation": appreciation,
            "is_pass": score >= pass_score,
        }))
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    if subjects.is_empty() {
        return Err("لا يمكن استخراج الشهادة لعدم وجود درجات مرصودة للطالب في هذا الفصل".to_string());
    }

    let total_score: f64 = subjects.iter().map(|s| s["score"].as_f64().unwrap_or(0.0)).sum();
    let total_max: f64 = subjects.iter().map(|s| s["max_grade"].as_f64().unwrap_or(0.0)).sum();
    let average = if total_max > 0.0 { (total_score / total_max) * 100.0 } else { 0.0 };

    let class_id: i64 = conn.query_row(
        "SELECT classroom_id FROM students WHERE id = ?1",
        [student_id],
        |r| r.get(0)
    ).unwrap_or(0);

    let rank_num: i64 = conn.query_row(
        "SELECT rank FROM (
            SELECT student_id, RANK() OVER (ORDER BY SUM(score) DESC) as rank
            FROM grades
            WHERE term_id = ?1 AND student_id IN (SELECT id FROM students WHERE classroom_id = ?2 AND deleted_at IS NULL)
            GROUP BY student_id
        ) WHERE student_id = ?3",
        rusqlite::params![term_id, class_id, student_id],
        |r| r.get(0)
    ).unwrap_or(1);

    let rank_str = match rank_num {
        1 => "الأول".to_string(),
        2 => "الثاني".to_string(),
        3 => "الثالث".to_string(),
        4 => "الرابع".to_string(),
        5 => "الخامس".to_string(),
        6 => "السادس".to_string(),
        7 => "السابع".to_string(),
        8 => "الثامن".to_string(),
        9 => "التاسع".to_string(),
        10 => "العاشر".to_string(),
        n => format!("{}", n),
    };

    Ok(serde_json::json!({
        "student": student,
        "term": term,
        "reportData": subjects,
        "totalScore": total_score,
        "average": average,
        "rank": rank_str,
    }))
}

#[tauri::command]
pub fn cmd_get_classroom_certificates(state: State<Database>, token: String, classroom_id: i64, term_id: i64) -> Result<serde_json::Value, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut stmt = conn.prepare(
        "SELECT id FROM students WHERE classroom_id = ?1 AND deleted_at IS NULL ORDER BY full_name"
    ).map_err(|e| format!("SQL error: {}", e))?;

    let student_ids: Vec<i64> = stmt.query_map([classroom_id], |row| row.get(0))
        .map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    if student_ids.is_empty() {
        return Err("لا يوجد طلاب مسجلون في هذا المستوى الدراسي حالياً".to_string());
    }

    let mut certificates = Vec::new();

    for st_id in student_ids {
        let student = conn.query_row(
            "SELECT s.id, s.full_name, s.father_name, c.name, s.admission_number, s.is_active
             FROM students s
             JOIN classrooms c ON c.id = s.classroom_id
             WHERE s.id = ?1 AND s.deleted_at IS NULL",
            [st_id],
            |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, i64>(0)?,
                    "full_name": row.get::<_, String>(1)?,
                    "father_name": row.get::<_, String>(2)?,
                    "classroom": row.get::<_, String>(3)?,
                    "admission_number": row.get::<_, String>(4)?,
                    "is_active": row.get::<_, i64>(5)? == 1,
                }))
            }
        ).ok();

        if let Some(student_val) = student {
            let term = conn.query_row(
                "SELECT t.name, a.name FROM terms t JOIN academic_years a ON a.id = t.academic_year_id WHERE t.id = ?1",
                [term_id],
                |row| {
                    Ok(serde_json::json!({
                        "name": row.get::<_, String>(0)?,
                        "year": row.get::<_, String>(1)?,
                    }))
                }
            ).unwrap_or(serde_json::json!({"name": "", "year": ""}));

            let mut subj_stmt = conn.prepare(
                "SELECT sub.name, g.score, g.max_score, sub.pass_score
                 FROM grades g JOIN subjects sub ON sub.id = g.subject_id
                 WHERE g.student_id = ?1 AND g.term_id = ?2
                 ORDER BY sub.name"
            ).ok();

            let subjects: Vec<serde_json::Value> = if let Some(ref mut sstmt) = subj_stmt {
                sstmt.query_map(rusqlite::params![st_id, term_id], |row| {
                    let name: String = row.get(0)?;
                    let score: f64 = row.get(1)?;
                    let max_score: f64 = row.get(2)?;
                    let pass_score: f64 = row.get(3)?;
                    let pct = if max_score > 0.0 { (score / max_score) * 100.0 } else { 0.0 };
                    let appreciation = if pct >= 90.0 { "ممتاز" } else if pct >= 80.0 { "جيد جداً" } else if pct >= 70.0 { "جيد" } else if pct >= 50.0 { "مقبول" } else { "راسب" }.to_string();
                    Ok(serde_json::json!({
                        "subject_name": name,
                        "passing_grade": pass_score,
                        "max_grade": max_score,
                        "score": score,
                        "appreciation": appreciation,
                        "is_pass": score >= pass_score,
                    }))
                }).ok().map(|iter| iter.filter_map(|r| r.ok()).collect()).unwrap_or_default()
            } else {
                Vec::new()
            };

            let total_score: f64 = subjects.iter().map(|s| s["score"].as_f64().unwrap_or(0.0)).sum();
            let total_max: f64 = subjects.iter().map(|s| s["max_grade"].as_f64().unwrap_or(0.0)).sum();
            let average = if total_max > 0.0 { (total_score / total_max) * 100.0 } else { 0.0 };

            let rank_num: i64 = conn.query_row(
                "SELECT rank FROM (
                    SELECT student_id, RANK() OVER (ORDER BY SUM(score) DESC) as rank
                    FROM grades
                    WHERE term_id = ?1 AND student_id IN (SELECT id FROM students WHERE classroom_id = ?2 AND deleted_at IS NULL)
                    GROUP BY student_id
                ) WHERE student_id = ?3",
                rusqlite::params![term_id, classroom_id, st_id],
                |r| r.get(0)
            ).unwrap_or(1);

            let rank_str = match rank_num {
                1 => "الأول".to_string(),
                2 => "الثاني".to_string(),
                3 => "الثالث".to_string(),
                4 => "الرابع".to_string(),
                5 => "الخامس".to_string(),
                6 => "السادس".to_string(),
                7 => "السابع".to_string(),
                8 => "الثامن".to_string(),
                9 => "التاسع".to_string(),
                10 => "العاشر".to_string(),
                n => format!("{}", n),
            };

            certificates.push(serde_json::json!({
                "student": student_val,
                "term": term,
                "reportData": subjects,
                "totalScore": total_score,
                "average": average,
                "rank": rank_str,
            }));
        }
    }

    Ok(serde_json::json!(certificates))
}

// === PROMOTION ===

#[tauri::command]
pub fn cmd_get_promotable_students(state: State<Database>, token: String, classroom_id: i64) -> Result<Vec<PromotableStudent>, String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    log::info!("cmd_get_promotable_students: classroom_id={}", classroom_id);

    // Get the current classroom's level_order
    let current_level = conn.query_row::<i64, _, _>(
        "SELECT level_order FROM classrooms WHERE id = ?1", [classroom_id], |r| r.get(0)
    );
    match current_level {
        Ok(lvl) => log::info!("  classroom exists, level_order={}", lvl),
        Err(ref e) => {
            log::error!("  classroom not found: {}", e);
            return Err("الصف غير موجود".to_string());
        }
    }

    // Get active academic year with fallback
    let academic_year_id = match conn.query_row::<i64, _, _>(
        "SELECT id FROM academic_years WHERE is_active = 1 LIMIT 1", [], |r| r.get(0)
    ) {
        Ok(id) => {
            log::info!("  active academic_year_id={}", id);
            id
        },
        Err(_) => {
            // Fallback 1: try to find academic year of the active term
            match conn.query_row::<i64, _, _>(
                "SELECT academic_year_id FROM terms WHERE is_active = 1 LIMIT 1", [], |r| r.get(0)
            ) {
                Ok(id) => {
                    log::info!("  found active term, using its academic_year_id={}", id);
                    let _ = conn.execute("UPDATE academic_years SET is_active = 1 WHERE id = ?1", [id]);
                    id
                },
                Err(_) => {
                    // Fallback 2: try the latest academic year
                    match conn.query_row::<i64, _, _>(
                        "SELECT id FROM academic_years ORDER BY id DESC LIMIT 1", [], |r| r.get(0)
                    ) {
                        Ok(id) => {
                            log::info!("  no active term, using latest academic_year_id={}", id);
                            let _ = conn.execute("UPDATE academic_years SET is_active = 1 WHERE id = ?1", [id]);
                            id
                        },
                        Err(ref e) => {
                            log::error!("  no academic year exists: {}", e);
                            return Err("لا توجد سنة دراسية مسجلة في النظام".to_string());
                        }
                    }
                }
            }
        }
    };

    // Count students in this classroom
    let student_count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM students WHERE classroom_id = ?1 AND deleted_at IS NULL",
        [classroom_id], |r| r.get(0)
    ).unwrap_or(0);
    log::info!("  students in classroom: {}", student_count);

    // Get period IDs
    let term_ids: Vec<(i64, String)> = {
        let mut stmt = conn.prepare(
            "SELECT id, name FROM terms WHERE academic_year_id = ?1 AND name IN ('الفترة الأولى', 'الفترة الثانية')"
        ).map_err(|e| {
            log::error!("  SQL error fetching terms: {}", e);
            format!("خطأ في جلب الفترات: {}", e)
        })?;
        let rows = stmt.query_map([academic_year_id], |row| {
            Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
        }).map_err(|e| format!("Query error: {}", e))?;
        let mut result = Vec::new();
        for r in rows {
            match r {
                Ok(val) => result.push(val),
                Err(e) => log::error!("  row error: {}", e),
            }
        }
        result
    };
    log::info!("  found {} terms for this academic year", term_ids.len());
    for (tid, tname) in &term_ids {
        log::info!("    term id={} name={}", tid, tname);
    }

    let period1_id = term_ids.iter().find(|(_, name)| name == "الفترة الأولى").map(|(id, _)| *id);
    let period2_id = term_ids.iter().find(|(_, name)| name == "الفترة الثانية").map(|(id, _)| *id);
    log::info!("  period1_id={:?} period2_id={:?}", period1_id, period2_id);

    // Subject count for this classroom
    let subject_count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM subjects WHERE classroom_id = ?1", [classroom_id], |r| r.get(0)
    ).unwrap_or(0);
    log::info!("  subject_count={}", subject_count);

    // Get ALL students in this classroom (not just those with GPA >= 50)
    let all_students: Vec<PromotableStudent> = {
        let sql = "SELECT s.id, s.full_name, s.admission_number, s.classroom_id, c.name, c.level_order,
                    (SELECT ROUND(AVG(g.score), 2) FROM grades g WHERE g.student_id = s.id AND g.subject_id IN (SELECT id FROM subjects WHERE classroom_id = ?1))
             FROM students s
             JOIN classrooms c ON c.id = s.classroom_id
             WHERE s.classroom_id = ?1 AND s.deleted_at IS NULL
             ORDER BY s.full_name";
        log::info!("  SQL: {}", sql);

        let mut stmt = conn.prepare(sql).map_err(|e| {
            log::error!("  SQL prepare error: {}", e);
            format!("SQL error: {}", e)
        })?;

        let rows = stmt.query_map([classroom_id], |row| {
            Ok(PromotableStudent {
                id: row.get(0)?,
                full_name: row.get(1)?,
                admission_number: row.get(2)?,
                classroom_id: row.get(3)?,
                classroom_name: row.get(4)?,
                level_order: row.get(5)?,
                gpa: row.get(6)?,
                reject_reason: None,
            })
        }).map_err(|e| format!("Query error: {}", e))?;
        let result: Vec<PromotableStudent> = rows.filter_map(|r| r.ok()).collect();
        log::info!("  raw SQL returned {} students", result.len());
        result
    };

    // Check each student and set reject_reason if not qualified
    let students: Vec<PromotableStudent> = all_students.into_iter().map(|mut s| {
        if subject_count > 0 && period1_id.is_some() && period2_id.is_some() {
            let tid1 = period1_id.unwrap();
            let tid2 = period2_id.unwrap();

            let count1: i64 = conn.query_row(
                "SELECT COUNT(*) FROM grades WHERE student_id = ?1 AND term_id = ?2 AND subject_id IN (SELECT id FROM subjects WHERE classroom_id = ?3)",
                rusqlite::params![s.id, tid1, classroom_id],
                |row| row.get(0),
            ).unwrap_or(0);

            let count2: i64 = conn.query_row(
                "SELECT COUNT(*) FROM grades WHERE student_id = ?1 AND term_id = ?2 AND subject_id IN (SELECT id FROM subjects WHERE classroom_id = ?3)",
                rusqlite::params![s.id, tid2, classroom_id],
                |row| row.get(0),
            ).unwrap_or(0);

            log::info!("  student {} ({}): gpa={:?} count1={} count2={}", s.id, s.full_name, s.gpa, count1, count2);

            if s.gpa.is_none() || s.gpa.unwrap_or(0.0) < 50.0 {
                let avg = s.gpa.unwrap_or(0.0);
                s.reject_reason = Some(format!("المعدل ({:.1}%) أقل من 50%", avg));
            } else if count1 < subject_count && count2 < subject_count {
                s.reject_reason = Some(format!("لا توجد درجات كافية في الفترة الأولى ولا الثانية (المطلوب: {} مادة)", subject_count));
            } else if count1 < subject_count {
                s.reject_reason = Some(format!("درجات ناقصة في الفترة الأولى ({}/{})", count1, subject_count));
            } else if count2 < subject_count {
                s.reject_reason = Some(format!("درجات ناقصة في الفترة الثانية ({}/{})", count2, subject_count));
            }
        } else if period1_id.is_none() || period2_id.is_none() {
            s.reject_reason = Some("لم يتم إنشاء الفترات الدراسية".to_string());
        } else {
            s.reject_reason = Some("لا توجد مواد مسجلة لهذا المستوى".to_string());
        }
        s
    }).collect();

    log::info!("  returning {} students to frontend", students.len());
    for s in &students {
        log::info!("    student {}: eligible={}", s.full_name, s.reject_reason.is_none());
    }

    Ok(students)
}

#[tauri::command]
pub fn cmd_promote_students(state: State<Database>, token: String, student_ids: Vec<i64>, from_classroom_id: i64, to_classroom_id: i64) -> Result<i64, String> {
    let _user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&_user, &["admin"])?;
    let mut conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    // Get active academic year with fallback
    let academic_year_id = match conn.query_row::<i64, _, _>(
        "SELECT id FROM academic_years WHERE is_active = 1 LIMIT 1", [], |r| r.get(0)
    ) {
        Ok(id) => id,
        Err(_) => {
            // Fallback 1: try to find academic year of the active term
            match conn.query_row::<i64, _, _>(
                "SELECT academic_year_id FROM terms WHERE is_active = 1 LIMIT 1", [], |r| r.get(0)
            ) {
                Ok(id) => {
                    let _ = conn.execute("UPDATE academic_years SET is_active = 1 WHERE id = ?1", [id]);
                    id
                },
                Err(_) => {
                    // Fallback 2: try the latest academic year
                    match conn.query_row::<i64, _, _>(
                        "SELECT id FROM academic_years ORDER BY id DESC LIMIT 1", [], |r| r.get(0)
                    ) {
                        Ok(id) => {
                            let _ = conn.execute("UPDATE academic_years SET is_active = 1 WHERE id = ?1", [id]);
                            id
                        },
                        Err(_) => {
                            return Err("لا توجد سنة دراسية مسجلة في النظام".to_string());
                        }
                    }
                }
            }
        }
    };

    // Validate that all promoted students have grades for both periods in all subjects
    let term_ids: Vec<(i64, String)> = {
        let mut stmt = conn.prepare(
            "SELECT id, name FROM terms WHERE academic_year_id = ?1 AND name IN ('الفترة الأولى', 'الفترة الثانية')"
        ).map_err(|e| format!("خطأ في جلب الفترات: {}", e))?;
        let rows = stmt.query_map([academic_year_id], |row| {
            Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
        }).map_err(|e| format!("Query error: {}", e))?;
        let mut result = Vec::new();
        for r in rows {
            result.push(r.map_err(|e| format!("Row error: {}", e))?);
        }
        result
    };

    let period1_id = term_ids.iter().find(|(_, name)| name == "الفترة الأولى").map(|(id, _)| *id);
    let period2_id = term_ids.iter().find(|(_, name)| name == "الفترة الثانية").map(|(id, _)| *id);

    let subject_ids: Vec<i64> = {
        let mut stmt = conn.prepare(
            "SELECT id FROM subjects WHERE classroom_id = ?1"
        ).map_err(|e| format!("خطأ في جلب المواد: {}", e))?;
        let rows = stmt.query_map([from_classroom_id], |row| row.get(0))
            .map_err(|e| format!("Query error: {}", e))?;
        let mut result = Vec::new();
        for r in rows {
            result.push(r.map_err(|e| format!("Row error: {}", e))?);
        }
        result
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

    // Get sum of fees for the classroom being left
    let from_classroom_fees: f64 = conn.query_row(
        "SELECT COALESCE(SUM(amount), 0.0) FROM fees WHERE classroom_id = ?1",
        [from_classroom_id],
        |row| row.get(0),
    ).unwrap_or(0.0);

    // Start a transaction for safe, fast batch updates
    let tx = conn.transaction().map_err(|e| format!("فشل بدء عملية الترقية: {}", e))?;

    let mut count = 0i64;
    for sid in &student_ids {
        // Update student's classroom, add previous classroom's fees to previous_debt, and activate student
        let updated = tx.execute(
            "UPDATE students 
             SET previous_debt = previous_debt + ?1,
                 classroom_id = ?2,
                 is_active = 1 
             WHERE id = ?3 AND deleted_at IS NULL",
            rusqlite::params![from_classroom_fees, to_classroom_id, sid],
        ).map_err(|e| format!("خطأ في الترقية: {}", e))?;

        if updated > 0 {
            // Create enrollment record
            let _ = tx.execute(
                "INSERT OR IGNORE INTO student_enrollments (student_id, classroom_id, academic_year_id, status)
                 VALUES (?1, ?2, ?3, 'promoted')",
                rusqlite::params![sid, from_classroom_id, academic_year_id],
            );
            count += 1;
        }
    }

    tx.commit().map_err(|e| format!("فشل حفظ عملية الترقية: {}", e))?;

    Ok(count)
}

#[tauri::command]
pub fn cmd_open_logs_directory(state: State<Database>, app_handle: tauri::AppHandle, token: String) -> Result<(), String> {
    use tauri::Manager;
    let _user = auth::check_session(&state, &token)?;
    let log_dir = app_handle.path().app_log_dir().map_err(|e| format!("Failed to get logs directory: {}", e))?;
    
    // Create directory if it doesn't exist
    if !log_dir.exists() {
        std::fs::create_dir_all(&log_dir).map_err(|e| format!("Failed to create logs directory: {}", e))?;
    }

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(&log_dir)
            .spawn()
            .map_err(|e| format!("Failed to open folder: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&log_dir)
            .spawn()
            .map_err(|e| format!("Failed to open folder: {}", e))?;
    }

    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(&log_dir)
            .spawn()
            .map_err(|e| format!("Failed to open folder: {}", e))?;
    }

    Ok(())
}

#[tauri::command]
pub fn cmd_save_file(
    state: State<Database>,
    token: String,
    default_name: String,
    extension: String,
    filter_name: String,
    contents: Vec<u8>,
) -> Result<Option<String>, String> {
    let _user = auth::check_session(&state, &token)?;

    let file_path = rfd::FileDialog::new()
        .set_file_name(&default_name)
        .add_filter(&filter_name, &[&extension])
        .save_file();

    let path = match file_path {
        Some(p) => p,
        None => return Ok(None), // User cancelled
    };

    std::fs::write(&path, contents)
        .map_err(|e| format!("فشل حفظ الملف: {}", e))?;

    Ok(Some(path.to_string_lossy().to_string()))
}

#[tauri::command]
pub fn cmd_get_discount_types(state: State<Database>, token: String) -> Result<Vec<DiscountType>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut stmt = conn.prepare("SELECT id, name, percentage, created_at, updated_at FROM discount_types ORDER BY name ASC")
        .map_err(|e| format!("SQL error: {}", e))?;

    let discount_types = stmt.query_map([], |row| {
        Ok(DiscountType {
            id: row.get(0)?,
            name: row.get(1)?,
            percentage: row.get(2)?,
            created_at: row.get(3)?,
            updated_at: row.get(4)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(discount_types)
}

#[tauri::command]
pub fn cmd_upsert_discount_type(
    state: State<Database>,
    token: String,
    id: Option<i64>,
    name: String,
    percentage: f64,
) -> Result<DiscountType, String> {
    let user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&user, &["admin"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let now = chrono::Local::now().to_rfc3339();

    let final_id = match id {
        Some(existing_id) => {
            conn.execute(
                "UPDATE discount_types SET name=?1, percentage=?2, updated_at=?3 WHERE id=?4",
                rusqlite::params![name, percentage, now, existing_id],
            ).map_err(|e| format!("Failed to update discount type: {}", e))?;
            existing_id
        }
        None => {
            conn.execute(
                "INSERT INTO discount_types (name, percentage, created_at, updated_at) VALUES (?1, ?2, ?3, ?3)",
                rusqlite::params![name, percentage, now],
            ).map_err(|e| format!("Failed to insert discount type: {}", e))?;
            conn.last_insert_rowid()
        }
    };

    Ok(DiscountType {
        id: final_id,
        name,
        percentage,
        created_at: Some(now.clone()),
        updated_at: Some(now),
    })
}

#[tauri::command]
pub fn cmd_delete_discount_type(state: State<Database>, token: String, id: i64) -> Result<(), String> {
    let user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&user, &["admin"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    conn.execute("DELETE FROM discount_types WHERE id=?1", [id])
        .map_err(|e| format!("Failed to delete discount type: {}", e))?;

    Ok(())
}

// === CASHFLOW & WITHDRAWALS ===

#[tauri::command]
pub fn cmd_get_withdrawals(state: State<Database>, token: String, search: Option<String>) -> Result<Vec<Withdrawal>, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut sql = String::from(
        "SELECT w.id, w.title, w.amount, w.withdrawal_date, w.category, w.notes, u.name, w.created_at
         FROM withdrawals w
         LEFT JOIN users u ON u.id = w.created_by
         WHERE w.deleted_at IS NULL"
    );

    let mut param_values: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();
    if let Some(ref q) = search {
        if !q.trim().is_empty() {
            sql.push_str(" AND (w.title LIKE ?1 || '%' OR w.category LIKE ?1 || '%')");
            param_values.push(Box::new(q.clone()));
        }
    }

    sql.push_str(" ORDER BY w.withdrawal_date DESC, w.created_at DESC");

    let params_ref: Vec<&dyn rusqlite::types::ToSql> = param_values.iter().map(|p| p.as_ref()).collect();
    let mut stmt = conn.prepare(&sql).map_err(|e| format!("SQL error: {}", e))?;

    let withdrawals = stmt.query_map(params_ref.as_slice(), |row| {
        Ok(Withdrawal {
            id: row.get(0)?,
            title: row.get(1)?,
            amount: row.get(2)?,
            withdrawal_date: row.get(3)?,
            category: row.get(4)?,
            notes: row.get(5)?,
            created_by: row.get(6)?,
            created_at: row.get(7)?,
        })
    }).map_err(|e| format!("Query error: {}", e))?
    .filter_map(|r| r.ok())
    .collect();

    Ok(withdrawals)
}

#[tauri::command]
pub fn cmd_create_withdrawal(
    state: State<Database>,
    token: String,
    title: String,
    amount: f64,
    withdrawal_date: String,
    category: Option<String>,
    notes: Option<String>,
    created_by: Option<serde_json::Value>,
) -> Result<Withdrawal, String> {
    let user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    let now = chrono::Utc::now().to_rfc3339();

    let creator_id = match created_by {
        Some(serde_json::Value::Number(n)) => n.as_i64().unwrap_or(user.id),
        Some(serde_json::Value::String(s)) => s.parse::<i64>().unwrap_or(user.id),
        _ => user.id,
    };

    conn.execute(
        "INSERT INTO withdrawals (title, amount, withdrawal_date, category, notes, created_by, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)",
        rusqlite::params![
            title,
            amount,
            withdrawal_date,
            category,
            notes,
            creator_id,
            now
        ],
    ).map_err(|e| format!("فشل إضافة عملية السحب: {}", e))?;

    let id = conn.last_insert_rowid();
    Ok(Withdrawal {
        id,
        title,
        amount,
        withdrawal_date,
        category,
        notes,
        created_by: Some(user.name),
        created_at: Some(now),
    })
}

#[tauri::command]
pub fn cmd_delete_withdrawal(state: State<Database>, token: String, id: i64) -> Result<(), String> {
    let user = auth::check_session(&state, &token)?;
    let _user = auth::check_role(&user, &["admin", "auditor"])?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    let now = chrono::Utc::now().to_rfc3339();

    conn.execute(
        "UPDATE withdrawals SET deleted_at = ?1 WHERE id = ?2",
        rusqlite::params![now, id],
    ).map_err(|e| format!("فشل حذف عملية السحب: {}", e))?;

    Ok(())
}

#[tauri::command]
pub fn cmd_update_withdrawal(
    state: State<Database>,
    token: String,
    id: i64,
    title: Option<String>,
    amount: Option<f64>,
    withdrawal_date: Option<String>,
    category: Option<String>,
    notes: Option<String>,
) -> Result<(), String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut set_clauses = Vec::new();
    let mut params: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();
    let mut idx = 1;

    if let Some(t) = title {
        set_clauses.push(format!("title = ?{}", idx));
        params.push(Box::new(t));
        idx += 1;
    }
    if let Some(a) = amount {
        set_clauses.push(format!("amount = ?{}", idx));
        params.push(Box::new(a));
        idx += 1;
    }
    if let Some(d) = withdrawal_date {
        set_clauses.push(format!("withdrawal_date = ?{}", idx));
        params.push(Box::new(d));
        idx += 1;
    }
    if let Some(c) = category {
        set_clauses.push(format!("category = ?{}", idx));
        params.push(Box::new(c));
        idx += 1;
    }
    if let Some(n) = notes {
        set_clauses.push(format!("notes = ?{}", idx));
        params.push(Box::new(n));
        idx += 1;
    }

    if set_clauses.is_empty() {
        return Ok(());
    }

    let sql = format!("UPDATE withdrawals SET {} WHERE id = ?{} AND deleted_at IS NULL", set_clauses.join(", "), idx);
    params.push(Box::new(id));

    let params_ref: Vec<&dyn rusqlite::types::ToSql> = params.iter().map(|p| p.as_ref()).collect();
    conn.execute(&sql, params_ref.as_slice()).map_err(|e| format!("فشل تحديث السحب: {}", e))?;

    Ok(())
}

#[tauri::command]
pub fn cmd_get_cashflow_stats(state: State<Database>, token: String) -> Result<CashFlowStats, String> {
    let _user = auth::check_session(&state, &token)?;
    let conn = state.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let mut total_cash_payments = 0.0;
    let mut total_bankak_payments = 0.0;

    // 1. Total All Payments
    let total_all_payments: f64 = conn.query_row(
        "SELECT COALESCE(SUM(amount), 0.0) FROM payments WHERE deleted_at IS NULL",
        [],
        |row| row.get(0),
    ).unwrap_or(0.0);

    // 2. Sum up direct cash payments
    let single_cash: f64 = conn.query_row(
        "SELECT COALESCE(SUM(amount), 0.0) FROM payments WHERE deleted_at IS NULL AND payment_method = 'cash'",
        [],
        |row| row.get(0),
    ).unwrap_or(0.0);
    total_cash_payments += single_cash;

    // 3. Sum up direct bankak payments
    let single_bankak: f64 = conn.query_row(
        "SELECT COALESCE(SUM(amount), 0.0) FROM payments WHERE deleted_at IS NULL AND payment_method IN ('bankak', 'bank_transfer', 'bank')",
        [],
        |row| row.get(0),
    ).unwrap_or(0.0);
    total_bankak_payments += single_bankak;

    // 4. Sum up cash & bankak portions in multiple payments
    let mut stmt = conn.prepare(
        "SELECT split_payments FROM payments WHERE deleted_at IS NULL AND payment_method = 'multiple' AND split_payments IS NOT NULL"
    ).map_err(|e| e.to_string())?;

    let split_rows = stmt.query_map([], |row| {
        let val: String = row.get(0)?;
        Ok(val)
    }).map_err(|e| e.to_string())?;

    for split_str_opt in split_rows {
        if let Ok(split_str) = split_str_opt {
            if let Ok(parsed) = serde_json::from_str::<serde_json::Value>(&split_str) {
                // Cash portion
                if let Some(cash_val) = parsed.get("cash") {
                    if let Some(cash_num) = cash_val.as_f64() {
                        total_cash_payments += cash_num;
                    } else if let Some(cash_str) = cash_val.as_str() {
                        if let Ok(cash_num) = cash_str.parse::<f64>() {
                            total_cash_payments += cash_num;
                        }
                    }
                }
                // Bankak portion
                for bank_key in &["bankak", "bank_transfer", "bank"] {
                    if let Some(b_val) = parsed.get(*bank_key) {
                        if let Some(b_num) = b_val.as_f64() {
                            total_bankak_payments += b_num;
                        } else if let Some(b_str) = b_val.as_str() {
                            if let Ok(b_num) = b_str.parse::<f64>() {
                                total_bankak_payments += b_num;
                            }
                        }
                    }
                }
            }
        }
    }

    // 5. Sum up withdrawals
    let total_withdrawals: f64 = conn.query_row(
        "SELECT COALESCE(SUM(amount), 0.0) FROM withdrawals WHERE deleted_at IS NULL",
        [],
        |row| row.get(0),
    ).unwrap_or(0.0);

    let net_balance = total_cash_payments - total_withdrawals;

    Ok(CashFlowStats {
        total_cash_payments,
        total_bankak_payments,
        total_all_payments,
        total_withdrawals,
        net_balance,
    })
}
