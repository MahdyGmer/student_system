use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct User {
    pub id: i64,
    pub name: String,
    pub email: String,
    pub role: String,
    pub must_change_password: bool,
    pub permissions: Option<Vec<String>>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct DiscountType {
    pub id: i64,
    pub name: String,
    pub percentage: f64,
    pub created_at: Option<String>,
    pub updated_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Student {
    pub id: i64,
    pub full_name: String,
    pub father_name: String,
    pub classroom_id: i64,
    pub classroom_name: Option<String>,
    pub admission_number: String,
    pub date_of_birth: String,
    pub gender: String,
    pub is_active: bool,
    pub image: Option<String>,
    pub address: Option<String>,
    pub phone_number: Option<String>,
    pub previous_debt: f64,
    pub previous_study_year: Option<String>,
    pub balance: Option<f64>,
    pub discount_type_id: Option<i64>,
    pub discount_name: Option<String>,
    pub discount_percentage: Option<f64>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Classroom {
    pub id: i64,
    pub name: String,
    pub level_order: i64,
    pub students_count: Option<i64>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Subject {
    pub id: i64,
    pub name: String,
    pub code: String,
    pub classroom_id: i64,
    pub classroom_name: Option<String>,
    pub max_score: f64,
    pub pass_score: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Grade {
    pub id: i64,
    pub student_id: i64,
    pub student_name: Option<String>,
    pub subject_id: i64,
    pub subject_name: Option<String>,
    pub term_id: i64,
    pub term_name: Option<String>,
    pub score: f64,
    pub max_score: f64,
    pub remarks: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct GradeInput {
    pub student_id: i64,
    pub subject_id: i64,
    pub term_id: i64,
    pub score: f64,
    pub max_score: f64,
    pub remarks: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Term {
    pub id: i64,
    pub academic_year_id: i64,
    pub academic_year_name: Option<String>,
    pub name: String,
    pub is_active: bool,
    pub term_type: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct AcademicYear {
    pub id: i64,
    pub name: String,
    pub start_date: String,
    pub end_date: String,
    pub is_active: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Fee {
    pub id: i64,
    pub classroom_id: i64,
    pub classroom_name: Option<String>,
    pub title: String,
    pub amount: f64,
    pub academic_year: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Payment {
    pub id: i64,
    pub student_id: i64,
    pub student_name: Option<String>,
    pub amount: f64,
    pub payment_date: String,
    pub payment_method: String,
    pub receipt_number: String,
    pub notes: Option<String>,
    pub created_by: Option<String>,
    pub created_at: Option<String>,
    pub split_payments: Option<String>,
    pub bankak_transaction_number: Option<String>,
    pub bankak_transfer_date: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Setting {
    pub id: i64,
    pub key: String,
    pub value: String,
}

#[derive(Debug, Serialize, Clone)]
pub struct DashboardStats {
    pub total_students: i64,
    pub total_classrooms: i64,
    pub total_users: i64,
    pub total_fees_collected: f64,
    pub monthly_revenue: f64,
    pub active_students: i64,
    pub students_per_classroom: Vec<ClassroomCount>,
    pub recent_payments: Vec<Payment>,
}

#[derive(Debug, Serialize, Clone)]
pub struct ClassroomCount {
    pub classroom_name: String,
    pub count: i64,
}

#[derive(Debug, Serialize, Clone)]
pub struct BalanceInfo {
    pub student_id: i64,
    pub student_name: String,
    pub admission_number: String,
    pub classroom_name: String,
    pub total_fees: f64,
    pub total_paid: f64,
    pub balance: f64,
    pub image: Option<String>,
    pub next_receipt_number: String,
}

#[derive(Debug, Serialize, Clone)]
pub struct RankingEntry {
    pub student_id: i64,
    pub student_name: String,
    pub classroom_name: String,
    pub total_score: f64,
    pub max_total: f64,
    pub percentage: f64,
    pub rank: i64,
    pub admission_number: String,
}

#[derive(Debug, Serialize, Clone)]
pub struct PromotableStudent {
    pub id: i64,
    pub full_name: String,
    pub admission_number: String,
    pub classroom_id: i64,
    pub classroom_name: String,
    pub level_order: i64,
    pub gpa: Option<f64>,
    pub reject_reason: Option<String>,
}

#[derive(Debug, Serialize, Clone)]
pub struct FormerStudent {
    pub id: i64,
    pub full_name: String,
    pub admission_number: String,
    pub last_classroom: Option<String>,
    pub last_academic_year: Option<String>,
    pub is_active: bool,
    pub previous_study_year: Option<String>,
}

#[derive(Debug, Serialize, Clone)]
pub struct BackupInfo {
    pub filename: String,
    pub size: i64,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct GradeEntry {
    pub student_id: i64,
    pub student_name: String,
    pub subject_id: i64,
    pub subject_name: String,
    pub score: f64,
    pub max_score: f64,
    pub pass_score: f64,
    pub remarks: Option<String>,
}

#[derive(Debug, Serialize, Clone)]
pub struct GradeStats {
    pub subject_id: i64,
    pub subject_name: String,
    pub average: f64,
    pub highest: f64,
    pub lowest: f64,
    pub graded_count: i64,
    pub total_students: i64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Withdrawal {
    pub id: i64,
    pub title: String,
    pub amount: f64,
    pub withdrawal_date: String,
    pub category: Option<String>,
    pub notes: Option<String>,
    pub created_by: Option<String>,
    pub created_at: Option<String>,
}

#[derive(Debug, Serialize, Clone)]
pub struct CashFlowStats {
    pub total_cash_payments: f64,
    pub total_bankak_payments: f64,
    pub total_all_payments: f64,
    pub total_withdrawals: f64,
    pub net_balance: f64,
}
