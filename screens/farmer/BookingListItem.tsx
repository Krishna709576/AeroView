import React from 'react';
import type { Booking } from '../../types';
import { Card } from '../../components/Card';
import { STATUS_COLORS } from '../../constants';
import { RupeeIcon, LeafIcon, CheckIcon, LoaderIcon, XIcon, ClockIcon, StarIcon, MapPinIcon, ChevronRightIcon } from '../../components/icons';
import { useLocalization } from '../../i18n/LanguageProvider';
import { BookingStatus } from '../../types';
import { StatusTracker } from './StatusTracker';

interface BookingListItemProps {
    booking: Booking;
    onClick: () => void;
}

const getStatusIcon = (status: BookingStatus) => {
    switch (status) {
        case BookingStatus.Completed: return <CheckIcon className="h-3.5 w-3.5" />;
        case BookingStatus.Cancelled: return <XIcon className="h-3.5 w-3.5" />;
        case BookingStatus.Accepted:
        case BookingStatus.InProgress:
        case BookingStatus.EnRoute: return <LoaderIcon className="h-3.5 w-3.5 animate-spin" />;
        default: return <ClockIcon className="h-3.5 w-3.5" />;
    }
}

// Refined status colors mapping for modern palette
const MODERN_STATUS_STYLES: Record<BookingStatus, string> = {
  'Pending': 'bg-amber-100 text-amber-700 border-amber-200',
  'Accepted': 'bg-blue-100 text-blue-700 border-blue-200',
  'En-route': 'bg-indigo-100 text-indigo-700 border-indigo-200',
  'In Progress': 'bg-cyan-100 text-cyan-700 border-cyan-200',
  'Completed': 'bg-emerald-100 text-emerald-700 border-emerald-200',
  'Cancelled': 'bg-red-100 text-red-700 border-red-200',
};

export const BookingListItem: React.FC<BookingListItemProps> = ({ booking, onClick }) => {
    const { t, language } = useLocalization();
    const bookingDate = new Date(booking.bookingDate).toLocaleDateString(language === 'te' ? 'te-IN' : 'en-IN');
    const sprayDate = booking.sprayDate ? new Date(booking.sprayDate).toLocaleDateString(language === 'te' ? 'te-IN' : 'en-IN') : null;

    return (
        <div 
            onClick={onClick} 
            className="group relative bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer overflow-hidden"
        >
            {/* Hover accent line */}
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary scale-y-0 group-hover:scale-y-100 transition-transform duration-300 origin-center"></div>
            
            <div className="p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                    <div className="flex items-start gap-4">
                         <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${
                             booking.status === BookingStatus.Completed ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-400'
                         }`}>
                             <LeafIcon className="w-6 h-6"/>
                         </div>
                         <div>
                             <h4 className="text-lg font-bold text-slate-900">{t('acresSpraying', { acres: booking.acres })}</h4>
                             <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mt-1">
                                ID: #{booking.id.slice(-6)} • {sprayDate || bookingDate}
                             </p>
                         </div>
                    </div>

                    <div className={`self-start sm:self-center flex items-center px-3 py-1.5 rounded-full border text-xs font-bold uppercase tracking-wide ${MODERN_STATUS_STYLES[booking.status]}`}>
                        {getStatusIcon(booking.status)}
                        <span className="ml-2">{t(booking.status)}</span>
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-t border-slate-50">
                     <div className="flex flex-col">
                         <span className="text-[10px] uppercase text-slate-400 font-bold tracking-wider">Cost</span>
                         <span className="text-sm font-bold text-slate-900 flex items-center mt-0.5">
                             <RupeeIcon className="w-3.5 h-3.5 mr-1 text-slate-400" />
                             {booking.cost.toLocaleString('en-IN')}
                         </span>
                     </div>
                     <div className="flex flex-col">
                         <span className="text-[10px] uppercase text-slate-400 font-bold tracking-wider">Area</span>
                         <span className="text-sm font-bold text-slate-900 flex items-center mt-0.5">
                             {booking.mapArea ? (
                                <span className="text-emerald-600 flex items-center"><MapPinIcon className="w-3.5 h-3.5 mr-1"/> Mapped</span>
                             ) : (
                                <span className="text-slate-400">--</span>
                             )}
                         </span>
                     </div>
                     <div className="flex flex-col">
                         <span className="text-[10px] uppercase text-slate-400 font-bold tracking-wider">Payment</span>
                         <span className="text-sm font-bold text-slate-900 mt-0.5">{booking.paymentMode}</span>
                     </div>
                     {booking.rating && (
                         <div className="flex flex-col">
                             <span className="text-[10px] uppercase text-slate-400 font-bold tracking-wider">Rating</span>
                             <span className="text-sm font-bold text-amber-500 flex items-center mt-0.5">
                                 <StarIcon className="w-3.5 h-3.5 mr-1" fill="currentColor"/>
                                 {booking.rating}/5
                             </span>
                         </div>
                     )}
                </div>
                
                {booking.status !== BookingStatus.Cancelled && (
                    <div className="pt-2">
                         <StatusTracker status={booking.status} />
                    </div>
                )}
            </div>
            
            {/* Chevron Overlay */}
            <div className="absolute right-4 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity -translate-x-2 group-hover:translate-x-0 duration-300 hidden sm:block">
                 <ChevronRightIcon className="w-6 h-6 text-slate-300" />
            </div>
        </div>
    );
};