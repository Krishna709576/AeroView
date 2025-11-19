import React, { useState, useMemo } from 'react';
import { useAppData } from '../../hooks/useAppData';
import { Card, CardContent, CardHeader } from '../../components/Card';
import { Button } from '../../components/Button';
import { BookingModal } from '../provider/BookingModal';
import type { Booking } from '../../types';
import { BookingStatus } from '../../types';
import { PlusIcon, TractorIcon, CheckIcon, XIcon, CameraIcon, LoaderIcon, DroneIcon, CheckBadgeIcon, CalendarIcon } from '../../components/icons';
import { BookingDetailsModal } from './BookingDetailsModal';
import { BookingListItem } from './BookingListItem';
import { useLocalization } from '../../i18n/LanguageProvider';
import { ProfilePictureModal } from './ProfilePictureModal';
import { useRealtimeWeather } from '../../hooks/useRealtimeWeather';
import { WeatherIcon } from '../../components/WeatherIcon';

const QuickInfoPanel: React.FC = () => {
    const { providerAvailability, provider } = useAppData();
    const { t } = useLocalization();
    const { weather, isLoading } = useRealtimeWeather();

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
             {/* Weather Card */}
            <Card className="h-full group hover:-translate-y-1">
                <CardContent className="h-full flex flex-col justify-between">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <p className="text-sm font-medium text-slate-500 uppercase tracking-wider">{t('weatherForecast')}</p>
                            <h3 className="text-2xl font-bold text-slate-900 mt-1">
                                {isLoading ? '...' : t(weather?.condition || 'Sunny')}
                            </h3>
                        </div>
                        <div className="p-3 bg-blue-50 rounded-2xl group-hover:scale-110 transition-transform duration-300">
                           {isLoading ? <LoaderIcon className="w-8 h-8 animate-spin text-blue-500"/> : weather && <WeatherIcon condition={weather.condition} />}
                        </div>
                    </div>
                    {weather && (
                        <div className="flex items-center space-x-4 text-sm text-slate-600 bg-slate-50 p-3 rounded-xl">
                            <span className="font-semibold">{weather.temp}</span>
                            <div className="w-1 h-1 bg-slate-300 rounded-full"></div>
                            <span>{weather.wind} Wind</span>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Provider Info Card */}
            <Card className="h-full group hover:-translate-y-1">
                <CardContent className="h-full flex flex-col justify-between">
                     <div className="flex justify-between items-start">
                         <div>
                             <p className="text-sm font-medium text-slate-500 uppercase tracking-wider">Service Partner</p>
                             <div className="flex items-center mt-1">
                                 <h3 className="text-xl font-bold text-slate-900 mr-2">{provider.name}</h3>
                                 {provider.isVerified && <CheckBadgeIcon className="w-5 h-5 text-blue-500" />}
                             </div>
                         </div>
                         <div className="p-3 bg-emerald-50 rounded-2xl">
                             <DroneIcon className="w-8 h-8 text-emerald-600" />
                         </div>
                     </div>
                     <div className="mt-4 pt-4 border-t border-slate-100">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-slate-500">Equipment</span>
                            <span className="font-medium text-slate-700">{provider.droneModel}</span>
                        </div>
                     </div>
                </CardContent>
            </Card>

            {/* Status Card */}
            <Card className="h-full group hover:-translate-y-1">
                 <CardContent className="h-full flex flex-col justify-between">
                    <div>
                        <p className="text-sm font-medium text-slate-500 uppercase tracking-wider">Availability Status</p>
                        <div className={`mt-2 inline-flex items-center px-3 py-1 rounded-full text-sm font-bold ${
                            providerAvailability.available ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                        }`}>
                            {providerAvailability.available ? (
                                <>
                                    <div className="w-2 h-2 bg-emerald-500 rounded-full mr-2 animate-pulse"></div>
                                    Accepting Bookings
                                </>
                            ) : (
                                <>
                                    <div className="w-2 h-2 bg-red-500 rounded-full mr-2"></div>
                                    Unavailable
                                </>
                            )}
                        </div>
                    </div>
                    {!providerAvailability.available && (
                         <div className="mt-4 p-3 bg-red-50 rounded-xl border border-red-100">
                             <p className="text-xs text-red-800 font-medium">{providerAvailability.reason}</p>
                         </div>
                    )}
                 </CardContent>
            </Card>
        </div>
    );
};


export const FarmerDashboard: React.FC = () => {
    const { farmer, bookings, providerAvailability, isBookingModalOpen, openBookingModal, closeBookingModal, activeDetailBooking, setActiveDetailBooking } = useAppData();
    const { t } = useLocalization();
    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
    const [timeFilter, setTimeFilter] = useState('today');

    const farmerBookings = useMemo(() => {
        if (!farmer) return [];
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        const getStartDate = (filter: string) => {
            const date = new Date(today);
            switch (filter) {
                case 'today': return date;
                case '7days': date.setDate(date.getDate() - 6); return date;
                case '30days': date.setDate(date.getDate() - 29); return date;
                case '3months': date.setMonth(date.getMonth() - 3); return date;
                case '1year': date.setFullYear(date.getFullYear() - 1); return date;
                default: return null;
            }
        };

        const startDate = getStartDate(timeFilter);
        const allFarmerBookings = bookings.filter(b => b.farmerId === farmer.id);

        if (!startDate) return allFarmerBookings;

        return allFarmerBookings.filter(booking => {
            const bookingDate = new Date(booking.bookingDate);
            if (timeFilter === 'today') return bookingDate.toDateString() === today.toDateString();
            return bookingDate >= startDate && bookingDate <= now;
        });

    }, [bookings, farmer, timeFilter]);

    const sortedBookings = useMemo(() => {
        return [...farmerBookings].sort((a, b) => {
            const activeStatuses = [BookingStatus.InProgress, BookingStatus.EnRoute, BookingStatus.Accepted];
            const aIsActive = activeStatuses.includes(a.status);
            const bIsActive = activeStatuses.includes(b.status);
            
            if (aIsActive && !bIsActive) return -1;
            if (!aIsActive && bIsActive) return 1;

            const aIsPending = a.status === BookingStatus.Pending;
            const bIsPending = b.status === BookingStatus.Pending;

            if(aIsPending && !bIsPending) return -1;
            if(!aIsPending && bIsPending) return 1;

            return new Date(b.bookingDate).getTime() - new Date(a.bookingDate).getTime();
        });
    }, [farmerBookings]);

    if (!farmer) return <div className="flex items-center justify-center h-screen"><LoaderIcon className="w-10 h-10 text-primary animate-spin"/></div>;
    
    return (
        <div className="max-w-7xl mx-auto space-y-8 pb-20">
            {/* Welcome Banner */}
            <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 shadow-2xl text-white">
                <div className="absolute top-0 right-0 w-96 h-96 bg-primary/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4"></div>
                <div className="relative z-10 p-8 md:p-12 flex flex-col md:flex-row items-center md:justify-between gap-6">
                    <div className="flex items-center gap-6">
                         <div className="relative group cursor-pointer" onClick={() => setIsProfileModalOpen(true)}>
                             <div className="absolute -inset-1 bg-gradient-to-r from-primary to-emerald-400 rounded-full blur opacity-50 group-hover:opacity-100 transition duration-500"></div>
                            <div className="relative w-20 h-20 md:w-24 md:h-24 rounded-full overflow-hidden border-2 border-white/50">
                                {farmer.profilePicture ? (
                                    <img src={farmer.profilePicture} alt={farmer.name} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full bg-slate-700 flex items-center justify-center">
                                        <TractorIcon className="w-10 h-10 text-slate-400"/>
                                    </div>
                                )}
                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm">
                                    <CameraIcon className="w-6 h-6 text-white"/>
                                </div>
                            </div>
                        </div>
                        <div className="text-center md:text-left">
                            <h2 className="text-3xl md:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-300">
                                {t('welcome', { name: farmer.name.split(' ')[0] })}
                            </h2>
                            <p className="text-slate-400 mt-2 text-lg font-light">{t('welcomeSubtitle')}</p>
                        </div>
                    </div>
                    <Button
                        variant="primary"
                        size="lg"
                        className="shadow-glow hover:scale-105 transition-transform w-full md:w-auto"
                        leftIcon={<PlusIcon className="h-5 w-5" />}
                        onClick={() => openBookingModal()}
                        disabled={!providerAvailability.available}
                    >
                        {t('newBooking')}
                    </Button>
                </div>
            </div>

            <QuickInfoPanel />

            {/* Bookings Section */}
            <div className="animate-fade-in-up">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-white rounded-lg shadow-sm border border-slate-100">
                            <CalendarIcon className="w-5 h-5 text-primary"/>
                        </div>
                        <h3 className="text-2xl font-bold text-slate-900">{t('myBookings')}</h3>
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-sm font-bold">
                            {sortedBookings.length}
                        </span>
                    </div>
                    
                    <div className="relative">
                        <select
                            value={timeFilter}
                            onChange={(e) => setTimeFilter(e.target.value)}
                            className="appearance-none bg-white pl-4 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-primary/50 focus:border-primary transition-shadow shadow-sm cursor-pointer"
                        >
                            <option value="today">Today</option>
                            <option value="7days">Last 7 days</option>
                            <option value="30days">Last 30 days</option>
                            <option value="3months">Last 3 months</option>
                            <option value="1year">Last 1 year</option>
                            <option value="overall">All Time</option>
                        </select>
                        <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                            <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4">
                    {sortedBookings.length > 0 ? (
                        sortedBookings.map(booking => (
                            <BookingListItem key={booking.id} booking={booking} onClick={() => setActiveDetailBooking(booking)} />
                        ))
                    ) : (
                        <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
                            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                <TractorIcon className="w-8 h-8 text-slate-300"/>
                            </div>
                            <p className="text-slate-500 font-medium">No bookings found for this period.</p>
                            <Button variant="ghost" size="sm" className="mt-2 text-primary" onClick={() => openBookingModal()}>
                                Make your first booking
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            <BookingModal isOpen={isBookingModalOpen} onClose={closeBookingModal} />
            <ProfilePictureModal isOpen={isProfileModalOpen} onClose={() => setIsProfileModalOpen(false)} />
            <BookingDetailsModal
                booking={activeDetailBooking}
                isOpen={!!activeDetailBooking}
                onClose={() => setActiveDetailBooking(null)}
                role="farmer"
            />
        </div>
    );
};