import Sidebar from './Sidebar';
import MainContent from './MainContent';
import { useAuth } from '@/utils/auth';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css'
import { ROUTES } from '@/constants/routes';

export type DashboardTab = 'product' | 'promotion' | 'order' | 'user';

const DASHBOARD_TABS: DashboardTab[] = ['product', 'promotion', 'order', 'user'];

export default function Dashboard() {
    const location = useLocation();
    const from = location.state?.from || ROUTES.HOME;

    const [searchParams, setSearchParams] = useSearchParams();
    const tabParam = searchParams.get('tab');
    const activeTab: DashboardTab = DASHBOARD_TABS.includes(tabParam as DashboardTab)
        ? (tabParam as DashboardTab)
        : 'product';

    const setActiveTab = (tab: DashboardTab) => {
        setSearchParams({tab});
    };

    const { loggedIn, user } = useAuth();

    if (!loggedIn) return <Navigate to={ROUTES.LOGIN} replace />;
    if (user.role === 'customer') return <Navigate to={from} replace />;

    return (
        <div>
            <div data-dashboard className="flex min-h-[70vh] w-full gap-6 rounded-xl bg-slate-50 p-6 text-slate-800">
                <Sidebar activeTab={activeTab} onSelectTab={setActiveTab} user={user}/>
                <MainContent activeTab={activeTab} />
            </div>
            <ToastContainer
                position='top-right'
                autoClose={1000}
                newestOnTop={true}
                limit={3}
                pauseOnHover={false}
            />
        </div>

    );
}
