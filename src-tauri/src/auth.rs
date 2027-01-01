use argon2::{Argon2, PasswordHash, PasswordHasher, PasswordVerifier};
use argon2::password_hash::SaltString;
use rand::rngs::OsRng;
use serde::Serialize;
use uuid::Uuid;

use crate::db::Database;

#[derive(Serialize, Clone, Debug)]
pub struct SessionUser {
    pub id: i64,
    pub name: String,
    pub email: String,
    pub role: String,
    pub permissions: Option<Vec<String>>,
}

/// Hash a password with Argon2
pub fn hash_password(password: &str) -> Result<String, String> {
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|h| h.to_string())
        .map_err(|e| format!("Hash error: {}", e))
}

/// Verify a password against a hash, trying Argon2 first then bcrypt fallback
pub fn verify_password(password: &str, hash: &str) -> bool {
    // Try Argon2 first
    if let Ok(parsed) = PasswordHash::new(hash) {
        if Argon2::default().verify_password(password.as_bytes(), &parsed).is_ok() {
            return true;
        }
    }
    // Fallback: try bcrypt (for existing Laravel hashes)
    bcrypt_verify(password, hash)
}

/// Simple bcrypt verification for password migration
fn bcrypt_verify(password: &str, hash: &str) -> bool {
    // bcrypt hashes start with $2y$ or $2a$ or $2b$
    if !hash.starts_with("$2") {
        return false;
    }
    // Use bcrypt crate through a simple binding
    // We check using the bcrypt-compatible format
    match bcrypt::verify(password, hash) {
        Ok(valid) => valid,
        Err(_) => false,
    }
}

/// Login: verify credentials and create session token
pub fn login(db: &Database, email: &str, password: &str) -> Result<(SessionUser, String), String> {
    let conn = db.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let result = conn.query_row(
        "SELECT id, name, email, password, role, permissions FROM users WHERE email = ?1 AND deleted_at IS NULL",
        [email],
        |row| {
            let permissions_str: Option<String> = row.get(5)?;
            let permissions: Option<Vec<String>> = permissions_str.and_then(|s| serde_json::from_str(&s).ok());
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, String>(4)?,
                permissions,
            ))
        }
    );

    let (user_id, name, user_email, password_hash, role, permissions) = match result {
        Ok(r) => r,
        Err(_) => return Err("البريد الإلكتروني أو كلمة المرور غير صحيحة".to_string()),
    };

    if !verify_password(password, &password_hash) {
        return Err("البريد الإلكتروني أو كلمة المرور غير صحيحة".to_string());
    }

    // If password was verified with bcrypt fallback, re-hash with Argon2
    if password_hash.starts_with("$2") {
        if let Ok(new_hash) = hash_password(password) {
            conn.execute(
                "UPDATE users SET password = ?1 WHERE id = ?2",
                [&new_hash, &user_id.to_string()],
            ).map_err(|e| format!("فشل تحديث كلمة المرور: {}", e))?;
        }
    }

    let token = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().timestamp();

    conn.execute(
        "INSERT INTO sessions (id, user_id, ip_address, user_agent, payload, last_activity)
         VALUES (?1, ?2, 'tauri', 'tauri-desktop', ?3, ?4)",
        rusqlite::params![token, user_id, token, now],
    ).map_err(|e| format!("Session error: {}", e))?;

    Ok((
        SessionUser {
            id: user_id,
            name,
            email: user_email,
            role,
            permissions,
        },
        token,
    ))
}

/// Check if a session token is valid and return the user
pub fn check_session(db: &Database, token: &str) -> Result<SessionUser, String> {
    let conn = db.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    let now = chrono::Utc::now().timestamp();
    // Session expires after 24 hours of inactivity
    let expiry = now - 86400;

    let user = conn.query_row(
        "SELECT u.id, u.name, u.email, u.role, u.permissions
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.id = ?1 AND s.last_activity > ?2 AND u.deleted_at IS NULL",
        rusqlite::params![token, expiry],
        |row| {
            let permissions_str: Option<String> = row.get(4)?;
            let permissions: Option<Vec<String>> = permissions_str.and_then(|s| serde_json::from_str(&s).ok());
            Ok(SessionUser {
                id: row.get(0)?,
                name: row.get(1)?,
                email: row.get(2)?,
                role: row.get(3)?,
                permissions,
            })
        }
    ).map_err(|_| "جلسة العمل منتهية. يرجى تسجيل الدخول مرة أخرى.".to_string())?;

    // Update last_activity
    let _ = conn.execute(
        "UPDATE sessions SET last_activity = ?1 WHERE id = ?2",
        rusqlite::params![now, token],
    );

    Ok(user)
}

/// Logout: delete session
pub fn logout(db: &Database, token: &str) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
    conn.execute("DELETE FROM sessions WHERE id = ?1", [token])
        .map_err(|e| format!("Logout error: {}", e))?;
    Ok(())
}

/// Change password for a user
pub fn change_password(db: &Database, user_id: i64, old_password: &str, new_password: &str) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| format!("Lock error: {}", e))?;

    let current_hash: String = conn.query_row(
        "SELECT password FROM users WHERE id = ?1 AND deleted_at IS NULL",
        [user_id],
        |row| row.get(0),
    ).map_err(|_| "المستخدم غير موجود".to_string())?;

    if !verify_password(old_password, &current_hash) {
        return Err("كلمة المرور الحالية غير صحيحة".to_string());
    }

    if new_password.len() < 8 {
        return Err("كلمة المرور يجب أن تكون 8 أحرف على الأقل".to_string());
    }

    let new_hash = hash_password(new_password)?;
    conn.execute(
        "UPDATE users SET password = ?1, must_change_password = 0 WHERE id = ?2",
        rusqlite::params![new_hash, user_id],
    ).map_err(|e| format!("Update error: {}", e))?;

    Ok(())
}

/// Check if user has one of the allowed roles
pub fn check_role(user: &SessionUser, allowed_roles: &[&str]) -> Result<(), String> {
    if allowed_roles.contains(&user.role.as_str()) {
        Ok(())
    } else {
        Err("ليس لديك صلاحية للوصول إلى هذا القسم".to_string())
    }
}
