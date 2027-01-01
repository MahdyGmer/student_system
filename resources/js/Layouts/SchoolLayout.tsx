import Header from '@/Components/Header';
import FlashMessage from '@/Components/FlashMessage';

interface Props {
    children: React.ReactNode;
    title?: string;
    breadcrumbs?: string[];
}

export default function SchoolLayout({ children, title, breadcrumbs = ['الرئيسية'] }: Props) {
    return (
        <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
            <Header 
                title={title} 
                breadcrumbs={breadcrumbs} 
            />
            <main className="p-6">
                <FlashMessage />
                {children}
            </main>
        </div>
    );
}

