import React, { useState, useMemo } from 'react';
import { useAppData } from '../../hooks/useAppData';
import type { Booking } from '../../types';
import { BookingStatus } from '../../types';
import { Card, CardContent, CardHeader } from '../../components/Card';
import { Button } from '../../components/Button';
import { JobDetailsModal } from './JobDetailsModal';
import { ProviderSettingsModal } from './ProviderSettingsModal';
import { SettingsIcon, UsersIcon, LeafIcon, TrendingUpIcon, StarIcon, CheckIcon, CalendarIcon, ListIcon, CheckBadgeIcon, TrendingDownIcon, DroneIcon } from '../../components/icons';
import { EmptyState } from '../../components/EmptyState';
import { ProviderJobListItem } from './ProviderJobListItem';
import { JobCalendar } from './JobCalendar';
import { StatsDetailModal } from './StatsDetailModal';


interface StatCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  colorTheme: 'blue' | 'amber' | 'emerald' | 'indigo';
  change?: number;
  changePeriod?: string;
}

const StatCard: React.FC<StatCardProps> = ({ title, value, icon, colorTheme, change, changePeriod = "vs last month", ...props }) => {
    const hasChange = typeof change === 'number';
    const isIncrease = hasChange && change >= 0;
    const isDecrease = hasChange && change < 0;
    const changeColor = isIncrease ? 'text-emerald-600 bg-emerald-50' : 'text-red-600 bg-red-50';

    const themeClasses = {
        blue: 'bg-gradient-to-br from-blue-500 to-blue-600 shadow-blue-200',
        amber: 'bg-gradient-to-br from-amber-400 to-orange-500 shadow-orange-200',
        emerald: 'bg-gradient-to-br from-emerald-500 to-green-600 shadow-emerald-200',
        indigo: 'bg-gradient-to-br from-indigo-500 to-purple-600 shadow-indigo-200',
    };

    return (
        <div 
            {...props} 
            className="bg-white rounded-2xl p-5 border border-slate-100 shadow-soft hover:shadow-soft-lg transition-all duration-300 cursor-pointer group"
        >
            <div className="flex justify-between items-start">
                <div className={`p-3 rounded-xl text-white shadow-lg ${themeClasses[colorTheme]} group-hover:scale-110 transition-transform duration-300`}>
                    {icon}
                </div>
                {hasChange && (
                    <div className={`flex items-center px-2 py-1 rounded-lg text-xs font-bold ${changeColor}`}>
                        {isIncrease ? <TrendingUpIcon className="w-3 h-3 mr-1"/> : <TrendingDownIcon className="w-3 h-3 mr-1"/>}
                        <span>{Math.abs(change).toFixed(1)}%</span>
                    </div>
                )}
            </div>
            <div className="mt-4">
                <p className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{value}</p>
                <p className="text-sm font-medium text-slate-500">{title}</p>
            </div>
        </div>
    );
};


const filterBookingsByTime = (bookings: Booking[], filter: string): Booking[] => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const getStartDate = (f: string) => {
        const date = new Date(today);
        switch (f) {
            case 'today': return date;
            case '7days': date.setDate(date.getDate() - 6); return date;
            case '30days': date.setDate(date.getDate() - 29); return date;
            case '3months': date.setMonth(date.getMonth() - 3); return date;
            case '1year': date.setFullYear(date.getFullYear() - 1); return date;
            default: return null; // 'overall'
        }
    };

    const startDate = getStartDate(filter);
    if (!startDate) return bookings;

    return bookings.filter(booking => {
        const dateString = ([BookingStatus.Completed, BookingStatus.Cancelled].includes(booking.status))
            ? (booking.sprayDate || booking.bookingDate)
            : booking.bookingDate;
            
        const bookingDate = new Date(dateString);
        return bookingDate >= startDate && bookingDate <= now;
    });
};

export const ProviderDashboard: React.FC = () => {
    const { bookings, provider, providerAvailability, activeDetailBooking, setActiveDetailBooking, providerDashboardView, setProviderDashboardView } = useAppData();
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    
    const [statsModal, setStatsModal] = useState<{ isOpen: boolean; type: 'earnings' | 'rating' | 'acres' | 'farmers' | null }>({
        isOpen: false,
        type: null,
    });


    const [pendingFilter, setPendingFilter] = useState('today');
    const [activeFilter, setActiveFilter] = useState('today');
    const [completedFilter, setCompletedFilter] = useState('today');
    
    const openStatsModal = (type: 'earnings' | 'rating' | 'acres' | 'farmers') => {
        setStatsModal({ isOpen: true, type });
    };

    const closeStatsModal = () => {
        setStatsModal({ isOpen: false, type: null });
    };

    const { pending, active, completed, stats, upcomingJobs } = useMemo(() => {
        const allPending = bookings.filter(b => b.status === BookingStatus.Pending).sort((a, b) => new Date(b.bookingDate).getTime() - new Date(a.bookingDate).getTime());
        const allActive = bookings.filter(b => [BookingStatus.Accepted, BookingStatus.EnRoute, BookingStatus.InProgress].includes(b.status));
        const allCompleted = bookings.filter(b => [BookingStatus.Completed, BookingStatus.Cancelled].includes(b.status)).sort((a, b) => new Date(b.sprayDate || b.bookingDate).getTime() - new Date(a.sprayDate || a.bookingDate).getTime());

        const pending = filterBookingsByTime(allPending, pendingFilter);
        const active = filterBookingsByTime(allActive, activeFilter);
        const completed = filterBookingsByTime(allCompleted, completedFilter);

        const completedJobs = bookings.filter(b => b.status === BookingStatus.Completed);

        const completedAndRatedJobs = completedJobs.filter(b => b.rating);
        const totalRating = completedAndRatedJobs.reduce((sum, j) => sum + j.rating!, 0);
        const averageRating = completedAndRatedJobs.length > 0 ? (totalRating / completedAndRatedJobs.length).toFixed(1) : 'N/A';

        const now = new Date();
        const thirtyDaysAgo = new Date(new Date().setDate(now.getDate() - 30));
        const sixtyDaysAgo = new Date(new Date().setDate(now.getDate() - 60));

        const jobsLast30Days = completedJobs.filter(b => new Date(b.sprayDate || b.bookingDate) >= thirtyDaysAgo);
        const jobs30to60DaysAgo = completedJobs.filter(b => {
            const d = new Date(b.sprayDate || b.bookingDate);
            return d >= sixtyDaysAgo && d < thirtyDaysAgo;
        });

        const earningsLast30 = jobsLast30Days.reduce((sum, j) => sum + j.cost, 0);
        const acresLast30 = jobsLast30Days.reduce((sum, j) => sum + j.acres, 0);
        const earningsPrev30 = jobs30to60DaysAgo.reduce((sum, j) => sum + j.cost, 0);
        const acresPrev30 = jobs30to60DaysAgo.reduce((sum, j) => sum + j.acres, 0);
        
        const calculateChange = (current: number, previous: number) => {
            if (previous === 0) return current > 0 ? 100 : 0;
            return ((current - previous) / previous) * 100;
        };

        const stats = {
            farmersServed: new Set(completedJobs.map(j => j.farmerId)).size,
            acresSprayed: completedJobs.reduce((sum, j) => sum + j.acres, 0),
            earnings: `₹${completedJobs.reduce((sum, j) => sum + j.cost, 0).toLocaleString('en-IN')}`,
            avgRating: averageRating,
            earningsChange: calculateChange(earningsLast30, earningsPrev30),
            acresChange: calculateChange(acresLast30, acresPrev30),
        };
        
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowString = tomorrow.toISOString().split('T')[0];
        const upcomingJobs = bookings.filter(b => b.preferredSprayDate === tomorrowString && b.status === BookingStatus.Accepted);

        return { pending, active, completed, stats, upcomingJobs };
    }, [bookings, pendingFilter, activeFilter, completedFilter]);

    const renderJobList = (title: string, jobs: Booking[], emptyMessage: string, filter: string, setFilter: (f: string) => void, isHighlighted = false) => (
        <Card className={isHighlighted ? 'ring-2 ring-amber-400 border-transparent' : ''}>
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
                <div className="flex items-center space-x-2">
                    <h3 className="text-lg font-bold text-slate-800">{title}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${isHighlighted ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
                        {jobs.length}
                    </span>
                </div>
                <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    className="bg-slate-50 border-none text-slate-600 text-xs font-medium rounded-lg focus:ring-2 focus:ring-primary/20 py-1.5 pr-8 cursor-pointer hover:bg-slate-100 transition-colors"
                >
                    <option value="today">Today</option>
                    <option value="7days">7 Days</option>
                    <option value="30days">30 Days</option>
                    <option value="overall">All</option>
                </select>
            </div>
             <div className="divide-y divide-slate-50">
                {jobs.length === 0 ? (
                    <EmptyState 
                        icon={<CheckIcon className="w-6 h-6 text-emerald-500" />}
                        title="All Clear"
                        message={emptyMessage}
                    />
                ) : (
                    <div>
                        {jobs.map(job => (
                            <ProviderJobListItem key={job.id} booking={job} onClick={() => setActiveDetailBooking(job)} />
                        ))}
                    </div>
                )}
            </div>
        </Card>
    );

    return (
        <div className="max-w-7xl mx-auto pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Sidebar / Profile Section */}
                <aside className="lg:col-span-4 space-y-6">
                     <div className="bg-white rounded-3xl p-6 shadow-soft border border-slate-100 text-center relative overflow-hidden group">
                        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-br from-slate-800 to-slate-900"></div>
                        <div className="relative z-10 mt-12">
                             <div className="w-24 h-24 mx-auto bg-white rounded-full p-1 shadow-lg">
                                 <div className="w-full h-full bg-gradient-to-br from-blue-100 to-blue-50 rounded-full flex items-center justify-center">
                                     <DroneIcon className="w-12 h-12 text-blue-600"/>
                                 </div>
                             </div>
                             <div className="mt-4">
                                <h2 className="text-2xl font-bold text-slate-900 flex items-center justify-center">
                                    {provider.name}
                                    {provider.isVerified && <CheckBadgeIcon className="ml-2 w-5 h-5 text-blue-500" />}
                                </h2>
                                <p className="text-slate-500 font-medium">{provider.droneModel}</p>
                             </div>
                             
                             <div className={`mt-6 py-2 px-4 rounded-xl inline-flex items-center text-sm font-bold ${
                                 providerAvailability.available 
                                 ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                                 : 'bg-red-50 text-red-700 border border-red-100'
                             }`}>
                                <div className={`w-2 h-2 rounded-full mr-2 ${providerAvailability.available ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></div>
                                {providerAvailability.available ? 'Online & Accepting' : 'Currently Offline'}
                             </div>

                             <div className="mt-6 pt-6 border-t border-slate-100 flex justify-center">
                                 <Button variant="neutral" size="sm" onClick={() => setIsSettingsOpen(true)} leftIcon={<SettingsIcon className="w-4 h-4"/>}>
                                     Manage Settings
                                 </Button>
                             </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
                        <StatCard 
                            title="Total Earnings" 
                            value={stats.earnings} 
                            icon={<TrendingUpIcon className="w-6 h-6"/>} 
                            colorTheme="emerald"
                            onClick={() => openStatsModal('earnings')} 
                            change={stats.earningsChange}
                        />
                        <StatCard 
                            title="Avg. Rating" 
                            value={stats.avgRating} 
                            icon={<StarIcon className="w-6 h-6"/>} 
                            colorTheme="amber"
                            onClick={() => openStatsModal('rating')} 
                        />
                        <StatCard 
                            title="Acres Sprayed" 
                            value={stats.acresSprayed} 
                            icon={<LeafIcon className="w-6 h-6"/>} 
                            colorTheme="blue"
                            onClick={() => openStatsModal('acres')} 
                            change={stats.acresChange}
                        />
                        <StatCard 
                            title="Farmers Served" 
                            value={stats.farmersServed} 
                            icon={<UsersIcon className="w-6 h-6"/>} 
                            colorTheme="indigo" 
                            onClick={() => openStatsModal('farmers')} 
                        />
                    </div>
                </aside>

                {/* Main Feed */}
                <main className="lg:col-span-8 space-y-8">
                     <div className="flex items-center justify-between">
                         <h2 className="text-2xl font-bold text-slate-900">Job Board</h2>
                         <div className="bg-white p-1 rounded-xl shadow-sm border border-slate-200 flex space-x-1">
                            <button
                                onClick={() => setProviderDashboardView('list')}
                                className={`p-2 rounded-lg transition-all duration-200 ${
                                    providerDashboardView === 'list' ? 'bg-slate-100 text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                                }`}
                            >
                                <ListIcon className="w-5 h-5" />
                            </button>
                            <button
                                onClick={() => setProviderDashboardView('calendar')}
                                className={`p-2 rounded-lg transition-all duration-200 ${
                                    providerDashboardView === 'calendar' ? 'bg-slate-100 text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                                }`}
                            >
                                <CalendarIcon className="w-5 h-5" />
                            </button>
                        </div>
                     </div>

                    {upcomingJobs.length > 0 && (
                        <div className="bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl p-0.5 shadow-lg shadow-blue-200/50">
                             <div className="bg-white rounded-[14px] overflow-hidden">
                                 <div className="px-6 py-4 border-b border-slate-100 bg-blue-50/30 flex items-center space-x-2">
                                     <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                                     <h3 className="text-sm font-bold text-blue-700 uppercase tracking-wide">Upcoming Jobs (Tomorrow)</h3>
                                 </div>
                                <div className="divide-y divide-slate-100">
                                     {upcomingJobs.map(job => (
                                        <ProviderJobListItem key={job.id} booking={job} onClick={() => setActiveDetailBooking(job)} />
                                    ))}
                                </div>
                             </div>
                        </div>
                    )}
                    
                    {providerDashboardView === 'list' ? (
                        <div className="space-y-8 animate-fade-in-up">
                            {renderJobList('Pending Requests', pending, 'No new requests.', pendingFilter, setPendingFilter, true)}
                            {renderJobList('Active Jobs', active, 'No jobs currently in progress.', activeFilter, setActiveFilter)}
                            {renderJobList('Job History', completed, 'No completed jobs found.', completedFilter, setCompletedFilter)}
                        </div>
                    ) : (
                        <Card className="animate-fade-in-up">
                            <JobCalendar bookings={bookings} onJobSelect={setActiveDetailBooking} />
                        </Card>
                    )}
                </main>
            </div>
            
            <JobDetailsModal
                job={activeDetailBooking}
                isOpen={!!activeDetailBooking}
                onClose={() => setActiveDetailBooking(null)}
            />
            <ProviderSettingsModal
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
            />
            <StatsDetailModal
                isOpen={statsModal.isOpen}
                onClose={closeStatsModal}
                statType={statsModal.type}
                bookings={bookings}
            />
        </div>
    );
};