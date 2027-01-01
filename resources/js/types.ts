export enum Page {
  Login = 'login',
  Dashboard = 'dashboard',
  StudentsList = 'students-list',
  AddEditStudent = 'add-edit-student',
  StudentProfile = 'student-profile',
  StudentImport = 'student-import',
  GradesEntry = 'grades-entry',
  Reports = 'reports',
  GeneralReports = 'general-reports',
  Export = 'export',
  Backup = 'backup',
  Users = 'users',
  Promotion = 'promotion',
  FormerStudents = 'former-students',
  Classrooms = 'classrooms',
  Subjects = 'subjects',
  FinanceFees = 'finance-fees',
  FinancePayments = 'finance-payments',
  FinanceBalances = 'finance-balances',
  FinanceCashFlow = 'finance-cashflow',
  Terms = 'terms',
  Settings = 'settings',
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'teacher' | 'registrar' | 'auditor';
  must_change_password: boolean;
  email_verified_at?: string | null;
  permissions?: string[] | null;
}

export interface DiscountType {
  id: number;
  name: string;
  percentage: number;
  created_at?: string;
  updated_at?: string;
}

export interface StudentData {
  id: number;
  full_name: string;
  father_name: string;
  admission_number: string;
  classroom_id: number;
  classroom_name?: string;
  date_of_birth: string;
  gender: 'male' | 'female';
  address: string | null;
  phone_number: string;
  image: string | null;
  is_active: boolean;
  previous_debt: number | null;
  previous_study_year: string | null;
  total_fees?: number;
  total_expected?: number;
  total_paid?: number;
  balance?: number;
  payments?: PaymentData[];
  discount_type_id?: number | null;
  discount_name?: string | null;
  discount_percentage?: number | null;
}

export interface ClassroomData {
  id: number;
  name: string;
  level_order: number;
  students_count?: number;
  fees?: FeeData[];
  subjects?: SubjectData[];
}

export interface SubjectData {
  id: number;
  name: string;
  code: string;
  classroom_id: number;
  max_score: number;
  pass_score: number;
}

export interface FeeData {
  id: number;
  classroom_id: number;
  title: string;
  amount: number;
  academic_year: string | null;
}

export interface PaymentData {
  id: number;
  student_id: number;
  student_name?: string;
  amount: number;
  payment_date: string;
  payment_method: string;
  receipt_number: string;
  notes: string | null;
  created_by?: string;
  created_at?: string;
  split_payments?: string | null;
  bankak_transaction_number?: string | null;
  bankak_transfer_date?: string | null;
}

export interface GradeData {
  id: number;
  student_id: number;
  subject_id: number;
  term_id: number;
  score: number | null;
  max_score: number;
  remarks: string | null;
  subject?: SubjectData;
  term?: TermData;
}

export interface TermData {
  id: number;
  academic_year_id: number;
  academic_year_name?: string;
  name: string;
  is_active: boolean;
  term_type?: string;
  academicYear?: AcademicYearData;
}

export interface AcademicYearData {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export interface PaginatedData<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
  links: Array<{ url: string | null; label: string; active: boolean }>;
}
