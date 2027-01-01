mod auth;
mod commands;
mod db;
mod models;

use db::Database;
use commands::*;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            // Enable logging for both debug and release to collect background crashes/errors
            let log_level = if cfg!(debug_assertions) {
                log::LevelFilter::Debug
            } else {
                log::LevelFilter::Info
            };

            let _ = app.handle().plugin(
                tauri_plugin_log::Builder::default()
                    .level(log_level)
                    .build(),
            );

            // Resolve database path in app data directory
            let db_path = app.handle().path()
                .app_data_dir()
                .map(|p| p.join("database.sqlite"))
                .unwrap_or_else(|_| std::path::PathBuf::from("database.sqlite"));

            // Ensure app data directory exists
            if let Some(parent) = db_path.parent() {
                let _ = std::fs::create_dir_all(parent);
            }

            let database = Database::new(db_path.clone())
                .expect("Failed to initialize database");

            database.run_migrations()
                .expect("Failed to run database migrations");

            database.run_seeds()
                .expect("Failed to run database seeds");

            // Store paths for background thread
            let auto_backup_path = db_path.clone();
            let auto_backup_dir = db_path.parent().map(|p| p.to_path_buf()).unwrap_or_default();

            // Spawn auto-backup scheduler thread
            std::thread::spawn(move || {
                use std::time::Duration;
                loop {
                    std::thread::sleep(Duration::from_secs(300)); // Check every 5 minutes

                    // Open a separate connection for the background check
                    let conn = match rusqlite::Connection::open(&auto_backup_path) {
                        Ok(c) => c,
                        Err(_) => continue,
                    };

                    // Get auto_backup_frequency setting
                    let frequency: String = conn.query_row(
                        "SELECT value FROM settings WHERE key = 'auto_backup_frequency' LIMIT 1",
                        [],
                        |row| row.get(0),
                    ).unwrap_or_else(|_| "disabled".to_string());

                    if frequency == "disabled" {
                        continue;
                    }

                    // Get custom auto backup directory path
                    let backup_dir_str: Option<String> = conn.query_row(
                        "SELECT value FROM settings WHERE key = 'auto_backup_directory' LIMIT 1",
                        [],
                        |row| row.get(0),
                    ).ok();

                    // Calculate cutoff time
                    let now = chrono::Utc::now();
                    let cutoff = match frequency.as_str() {
                        "every_30min" => now - chrono::TimeDelta::try_minutes(30).unwrap_or_default(),
                        "hourly" => now - chrono::TimeDelta::try_hours(1).unwrap_or_default(),
                        "daily" => now - chrono::TimeDelta::try_days(1).unwrap_or_default(),
                        "weekly" => now - chrono::TimeDelta::try_days(7).unwrap_or_default(),
                        "monthly" => now - chrono::TimeDelta::try_days(30).unwrap_or_default(),
                        _ => continue,
                    };

                    // Check last backup time
                    let last_backup: Option<String> = conn.query_row(
                        "SELECT value FROM settings WHERE key = 'last_auto_backup_time' LIMIT 1",
                        [],
                        |row| row.get(0),
                    ).ok();

                    let should_backup = last_backup.as_ref().map_or(true, |t| {
                        chrono::DateTime::parse_from_rfc3339(t)
                            .map(|dt| {
                                let dt_utc = dt.with_timezone(&chrono::Utc);
                                dt_utc < cutoff
                            })
                            .unwrap_or(true)
                    });

                    if should_backup {
                        // Create backup
                        let backup_dir = if let Some(ref dir) = backup_dir_str {
                            if !dir.trim().is_empty() {
                                std::path::PathBuf::from(dir)
                            } else {
                                auto_backup_dir.join("backups")
                            }
                        } else {
                            auto_backup_dir.join("backups")
                        };
                        let _ = std::fs::create_dir_all(&backup_dir);
                        let timestamp = now.format("%Y%m%d_%H%M%S");
                        let backup_file = backup_dir.join(format!("auto_backup_{}.sqlite", timestamp));

                        // Safe backup using rusqlite API
                        if let Err(e) = db::Database::perform_backup(&conn, &backup_file) {
                            println!("[Auto-Backup] Error: {:?}", e);
                        }

                        // Update last backup time
                        let now_str = now.to_rfc3339();
                        let _ = conn.execute(
                            "INSERT OR REPLACE INTO settings (key, value) VALUES ('last_auto_backup_time', ?1)",
                            rusqlite::params![now_str],
                        );

                        println!("[Auto-Backup] Created in custom dir: {:?}", backup_file);
                    }
                }
            });

            app.manage(database);

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            cmd_login,
            cmd_check_session,
            cmd_logout,
            cmd_change_password,
            cmd_get_students,
            cmd_get_report_students,
            cmd_get_student,
            cmd_get_student_academic_history,
            cmd_get_student_enrollments,
            cmd_get_next_admission_number,
            cmd_import_students,
            cmd_create_student,
            cmd_update_student,
            cmd_delete_student,
            cmd_get_classrooms,
            cmd_create_classroom,
            cmd_update_classroom,
            cmd_delete_classroom,
            cmd_get_subjects,
            cmd_create_subject,
            cmd_update_subject,
            cmd_delete_subject,
            cmd_get_terms,
            cmd_create_term,
            cmd_activate_term,
            cmd_delete_term,
            cmd_get_academic_years,
            cmd_create_academic_year,
            cmd_get_grades,
            cmd_fetch_students_for_grades,
            cmd_save_grades,
            cmd_get_grade_stats,
            cmd_get_fees,
            cmd_create_fee,
            cmd_delete_fee,
            cmd_get_payments,
            cmd_create_payment,
            cmd_delete_payment,
            cmd_get_balances,
            cmd_get_dashboard_stats,
            cmd_get_student_balance,
            cmd_get_users,
            cmd_create_user,
            cmd_update_user,
            cmd_delete_user,
            cmd_get_settings,
            cmd_get_public_settings,
            cmd_save_setting,
            cmd_get_backups,
            cmd_create_backup,
            cmd_create_backup_custom,
            cmd_restore_backup,
            cmd_restore_backup_custom,
            cmd_select_directory,
            cmd_delete_backup,
            cmd_get_classroom_ranking,
            cmd_get_student_certificate,
            cmd_get_classroom_certificates,
            cmd_get_promotable_students,
            cmd_promote_students,
            cmd_get_former_students,
            cmd_open_logs_directory,
            cmd_save_file,
            cmd_get_discount_types,
            cmd_upsert_discount_type,
            cmd_delete_discount_type,
            cmd_get_withdrawals,
            cmd_create_withdrawal,
            cmd_update_withdrawal,
            cmd_delete_withdrawal,
            cmd_get_cashflow_stats,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
