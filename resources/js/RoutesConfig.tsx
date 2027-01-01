import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Login from './Pages/Auth/Login';
import Dashboard from './Pages/Dashboard';
import StudentsList from './Pages/StudentsList';
import StudentProfile from './Pages/StudentProfile';
import AddStudent from './Pages/AddStudent';
import StudentCertificate from './Pages/StudentCertificate';
import ClassroomCertificates from './Pages/ClassroomCertificates';
import Reports from './Pages/Reports';
import GeneralReports from './Pages/GeneralReports';
import Ranking from './Pages/Reports/Ranking';
import GradesEntry from './Pages/GradesEntry';
import MonthlyExams from './Pages/MonthlyExams';
import Promote from './Pages/Students/Promote';
import FormerStudents from './Pages/Students/FormerStudents';
import ImportStudents from './Pages/Students/Import';
import ClassroomsIndex from './Pages/Classrooms/Index';
import SubjectsIndex from './Pages/Subjects/Index';
import TermsIndex from './Pages/Terms/Index';
import Fees from './Pages/Finance/Fees';
import Payments from './Pages/Finance/Payments';
import Collect from './Pages/Finance/Collect';
import Balances from './Pages/Finance/Balances';
import CashFlow from './Pages/Finance/CashFlow';
import Users from './Pages/Users';
import Backup from './Pages/Backup';
import Settings from './Pages/Settings';
import ProfileEdit from './Pages/Profile/Edit';
import SchoolLayout from './Layouts/SchoolLayout';
import ErrorBoundary from './Components/ErrorBoundary';
import { pathToPage } from './Components/Sidebar';
import { Page } from './types';

const pageToPath: Record<string, string> = {
    'dashboard': '/dashboard',
    'students-list': '/students',
    'classrooms': '/classrooms',
    'subjects': '/subjects',
    'promotion': '/students/promote',
    'former-students': '/students/former',
    'finance-fees': '/finance/fees',
    'finance-payments': '/finance/payments',
    'finance-balances': '/finance/balances',
    'finance-cashflow': '/finance/cashflow',
    'terms': '/terms',
    'grades-entry': '/grades',
    'reports': '/reports',
    'general-reports': '/general-reports',
    'backup': '/backup',
    'settings': '/settings',
};

function ProtectedRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
    const { user, isLoading } = useAuth();
    const location = useLocation();
    
    if (isLoading) return <div className="flex items-center justify-center min-h-screen"><div className="loader-circle" /></div>;
    if (!user) return <Navigate to="/login" replace />;
    
    if (user.role !== 'admin') {
        if (user.permissions && Array.isArray(user.permissions) && user.permissions.length > 0) {
            const page = pathToPage(location.pathname);
            if (page !== Page.Login && page !== Page.Dashboard) {
                if (!user.permissions.includes(page)) {
                    const firstPermitted = user.permissions.find(p => pageToPath[p]);
                    if (firstPermitted) {
                        return <Navigate to={pageToPath[firstPermitted]} replace />;
                    }
                    return <Navigate to="/login" replace />;
                }
            }
        } else if (roles && !roles.includes(user.role)) {
            return <Navigate to="/dashboard" replace />;
        }
    }
    
    return <SchoolLayout>{children}</SchoolLayout>;
}

export default function RoutesConfig() {
    return (
        <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/students" element={<ProtectedRoute roles={['admin','registrar','teacher']}><StudentsList /></ProtectedRoute>} />
            <Route path="/students/create" element={<ProtectedRoute roles={['admin','registrar']}><AddStudent /></ProtectedRoute>} />
            <Route path="/students/:id" element={<ProtectedRoute roles={['admin','registrar','teacher']}><StudentProfile /></ProtectedRoute>} />
            <Route path="/students/:id/edit" element={<ProtectedRoute roles={['admin','registrar']}><AddStudent /></ProtectedRoute>} />
            <Route path="/students/:id/certificate/:termId" element={<ProtectedRoute roles={['admin','auditor']}><StudentCertificate /></ProtectedRoute>} />
            <Route path="/students/promote" element={<ProtectedRoute roles={['admin']}><Promote /></ProtectedRoute>} />
            <Route path="/students/former" element={<ProtectedRoute roles={['admin']}><FormerStudents /></ProtectedRoute>} />
            <Route path="/students/import" element={<ProtectedRoute roles={['admin','registrar']}><ImportStudents /></ProtectedRoute>} />
            <Route path="/classrooms" element={<ProtectedRoute roles={['admin','registrar']}><ClassroomsIndex /></ProtectedRoute>} />
            <Route path="/subjects" element={<ProtectedRoute roles={['admin','registrar']}><SubjectsIndex /></ProtectedRoute>} />
            <Route path="/terms" element={<ProtectedRoute roles={['admin']}><TermsIndex /></ProtectedRoute>} />
            <Route path="/grades" element={<ProtectedRoute roles={['admin','registrar','teacher']}><GradesEntry /></ProtectedRoute>} />
            <Route path="/monthly-exams" element={<ProtectedRoute roles={['admin','registrar','teacher']}><MonthlyExams /></ProtectedRoute>} />
            <Route path="/finance/fees" element={<ProtectedRoute roles={['admin','auditor']}><Fees /></ProtectedRoute>} />
            <Route path="/finance/payments" element={<ProtectedRoute roles={['admin','auditor']}><Payments /></ProtectedRoute>} />
            <Route path="/finance/payments/create" element={<ProtectedRoute roles={['admin','auditor']}><Collect /></ProtectedRoute>} />
            <Route path="/finance/balances" element={<ProtectedRoute roles={['admin','auditor']}><Balances /></ProtectedRoute>} />
            <Route path="/finance/cashflow" element={<ProtectedRoute roles={['admin','auditor']}><CashFlow /></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute roles={['admin','auditor']}><Reports /></ProtectedRoute>} />
            <Route path="/general-reports" element={<ProtectedRoute roles={['admin','auditor']}><GeneralReports /></ProtectedRoute>} />
            <Route path="/reports/ranking" element={<ProtectedRoute roles={['admin','auditor']}><Ranking /></ProtectedRoute>} />
            <Route path="/reports/classroom-certificates" element={<ProtectedRoute roles={['admin','auditor']}><ClassroomCertificates /></ProtectedRoute>} />
            <Route path="/users" element={<ProtectedRoute roles={['admin']}><Users /></ProtectedRoute>} />
            <Route path="/backup" element={<ProtectedRoute roles={['admin']}><Backup /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute roles={['admin']}><Settings /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><ProfileEdit /></ProtectedRoute>} />
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
    );
}
