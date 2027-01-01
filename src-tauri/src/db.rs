use rusqlite::Connection;
use std::path::PathBuf;
use std::sync::Mutex;

pub struct Database {
    pub conn: Mutex<Connection>,
    pub data_dir: PathBuf,
    pub db_dir: PathBuf,
}

impl Database {
    pub fn new(db_path: PathBuf) -> Result<Self, String> {
        let data_dir = db_path.parent().map(|p| p.to_path_buf()).unwrap_or_default();
        let conn = Connection::open(&db_path).map_err(|e| format!("Failed to open DB: {}", e))?;
        conn.execute_batch("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;")
            .map_err(|e| format!("Failed to set pragmas: {}", e))?;
        Ok(Database { conn: Mutex::new(conn), data_dir: data_dir.clone(), db_dir: data_dir })
    }

    pub fn run_migrations(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
        conn.execute_batch(include_str!("../migrations/001_initial.sql"))
            .map_err(|e| format!("Migration failed: {}", e))?;

        // Add new columns to payments table dynamically if they don't exist
        let _ = conn.execute("ALTER TABLE payments ADD COLUMN split_payments TEXT", []);
        let _ = conn.execute("ALTER TABLE payments ADD COLUMN bankak_transaction_number TEXT", []);
        let _ = conn.execute("ALTER TABLE payments ADD COLUMN bankak_transfer_date TEXT", []);
        let _ = conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_bankak_transaction_number ON payments(bankak_transaction_number) WHERE bankak_transaction_number IS NOT NULL", []);

        // Dynamic schema updates for discount feature
        let _ = conn.execute(
            "CREATE TABLE IF NOT EXISTS discount_types (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                percentage REAL NOT NULL,
                created_at TEXT,
                updated_at TEXT
            )",
            [],
        );
        let _ = conn.execute("ALTER TABLE students ADD COLUMN discount_type_id INTEGER", []);

        let _ = conn.execute(
            "CREATE TABLE IF NOT EXISTS withdrawals (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                amount REAL NOT NULL,
                withdrawal_date TEXT NOT NULL,
                category TEXT,
                notes TEXT,
                created_by INTEGER,
                created_at TEXT,
                updated_at TEXT,
                deleted_at TEXT,
                FOREIGN KEY (created_by) REFERENCES users(id)
            )",
            [],
        );

        let _ = conn.execute(
            "ALTER TABLE terms ADD COLUMN term_type TEXT NOT NULL DEFAULT 'main'",
            [],
        );

        Ok(())
    }

    pub fn run_seeds(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

        let user_count: i64 = conn.query_row(
            "SELECT COUNT(*) FROM users WHERE deleted_at IS NULL",
            [],
            |row| row.get(0),
        ).unwrap_or(0);

        if user_count == 0 {
            let hash = crate::auth::hash_password("admin123")?;
            conn.execute(
                "INSERT INTO users (name, email, password, role) VALUES (?1, ?2, ?3, ?4)",
                rusqlite::params!["مدير النظام", "admin@school.com", hash, "admin"],
            ).map_err(|e| format!("Seed user failed: {}", e))?;
        }

        // Seed classrooms if none exist
        let class_count: i64 = conn.query_row(
            "SELECT COUNT(*) FROM classrooms", [], |row| row.get(0)
        ).unwrap_or(0);

        if class_count == 0 {
            let classrooms = vec![
                ("روضة أولى", 1i64),
                ("روضة ثانية", 2),
                ("أول", 3),
                ("ثاني", 4),
                ("ثالث", 5),
            ];
            for (name, order) in &classrooms {
                conn.execute(
                    "INSERT INTO classrooms (name, level_order) VALUES (?1, ?2)",
                    rusqlite::params![name, order],
                ).map_err(|e| format!("Seed classroom failed: {}", e))?;
            }

            // Seed subjects for each classroom
            let kg_subjects = vec!["قرآن كريم", "تربية إسلامية", "لغة عربية", "لغة إنجليزية", "رياضيات"];
            let grade_subjects = vec!["قرآن كريم", "تربية إسلامية", "لغة عربية", "لغة إنجليزية", "رياضيات", "علوم"];

            let max_score = 100.0;
            let pass_score = 50.0;

            // روضة أولى and روضة ثانية are ids 1,2
            for classroom_id in 1..=2 {
                for subj in &kg_subjects {
                    conn.execute(
                        "INSERT INTO subjects (name, code, classroom_id, max_score, pass_score) VALUES (?1, ?2, ?3, ?4, ?5)",
                        rusqlite::params![subj, *subj, classroom_id, max_score, pass_score],
                    ).map_err(|e| format!("Seed subject failed: {}", e))?;
                }
            }
            // أول, ثاني, ثالث are ids 3,4,5
            for classroom_id in 3..=5 {
                for subj in &grade_subjects {
                    conn.execute(
                        "INSERT INTO subjects (name, code, classroom_id, max_score, pass_score) VALUES (?1, ?2, ?3, ?4, ?5)",
                        rusqlite::params![subj, *subj, classroom_id, max_score, pass_score],
                    ).map_err(|e| format!("Seed subject failed: {}", e))?;
                }
            }

            println!("[Seed] Created {} classrooms and subjects", classrooms.len());
        }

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

        // Seed default discount types
        let discount_count: i64 = conn.query_row(
            "SELECT COUNT(*) FROM discount_types",
            [],
            |row| row.get(0),
        ).unwrap_or(0);

        if discount_count == 0 {
            let discounts = vec![
                ("أخوة أشقاء", 30.0),
                ("أيتام", 50.0),
                ("أبناء شهداء", 50.0),
                ("أبناء منسوبي المؤسسة", 50.0),
            ];
            for (name, percentage) in &discounts {
                conn.execute(
                    "INSERT INTO discount_types (name, percentage, created_at, updated_at) VALUES (?1, ?2, datetime('now'), datetime('now'))",
                    rusqlite::params![name, percentage],
                ).map_err(|e| format!("Seed discount type failed: {}", e))?;
            }
            println!("[Seed] Created default discount types");
        }

        Ok(())
    }

    pub fn perform_backup(src_conn: &rusqlite::Connection, dest_path: &std::path::Path) -> Result<(), rusqlite::Error> {
        let mut dest_conn = rusqlite::Connection::open(dest_path)?;
        let backup = rusqlite::backup::Backup::new(src_conn, &mut dest_conn)?;
        backup.run_to_completion(100, std::time::Duration::from_millis(10), None)?;
        Ok(())
    }

    pub fn perform_restore(src_path: &std::path::Path, dest_conn: &mut rusqlite::Connection) -> Result<(), rusqlite::Error> {
        let src_conn = rusqlite::Connection::open(src_path)?;
        let backup = rusqlite::backup::Backup::new(&src_conn, dest_conn)?;
        backup.run_to_completion(100, std::time::Duration::from_millis(10), None)?;
        Ok(())
    }
}
