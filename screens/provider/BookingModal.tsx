
import React, { useState, useEffect, useCallback } from 'react';
import { useAppData } from '../../hooks/useAppData';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/Button';
import type { PaymentMode } from '../../types';
import { PaymentMode as PaymentModeEnum } from '../../types';
import { PRICE_PER_ACRE } from '../../constants';
import { SunIcon, CloudIcon, RainIcon, WindIcon, MapIcon, CheckIcon, XIcon } from '../../components/icons';
import { ConfirmationModal } from '../../components/ConfirmationModal';
import { useLocalization } from '../../i18n/LanguageProvider';
import { UpiPaymentModal } from '../farmer/UpiPaymentModal';
import { MapSelectionModal } from '../farmer/MapSelectionModal';

type MapArea = { lat: number; lng: number }[] | null;
type MapSelectionState = 'pending' | 'skipped' | 'drawn';

const WeatherForecast: React.FC = () => {
    const { t } = useLocalization();
    const mockWeatherData = [
        { day: t('today'), temp: '28-35°C', wind: '8 km/h', rain: '5%', icon: <SunIcon className="w-8 h-8 text-yellow-500" /> },
        { day: t('tomorrow'), temp: '26-32°C', wind: '12 km/h', rain: '20%', icon: <CloudIcon className="w-8 h-8 text-gray-500" /> },
        { day: t('dayAfter'), temp: '25-30°C', wind: '15 km/h', rain: '65%', icon: <RainIcon className="w-8 h-8 text-blue-500" /> },
    ];
    return (
        <div>
            <h4 className="text-sm font-medium text-gray-700 mb-2">{t('weatherForecast')}</h4>
            <div className="grid grid-cols-3 gap-2 text-center">
                {mockWeatherData.map(weather => (
                    <div key={weather.day} className="p-3 rounded-lg border bg-gray-50/50">
                        <p className="font-semibold text-sm">{weather.day}</p>
                        <div className="my-2 flex justify-center">{weather.icon}</div>
                        <p className="text-xs text-gray-600">{weather.temp}</p>
                        <div className="flex items-center justify-center text-xs text-gray-600 mt-1">
                            <WindIcon className="w-3 h-3 mr-1" />
                            {weather.wind}
                        </div>
                    </div>
                ))}
            </div>
            <p className="text-xs text-gray-400 mt-2 text-center">
                {t('weatherDisclaimer')}
            </p>
        </div>
    );
};


export const BookingModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
    const { addBooking, bookingModalDefaults } = useAppData();
    const { t, language } = useLocalization();
    const today = new Date().toISOString().split('T')[0];
    const [acres, setAcres] = useState(10);
    const [paymentMode, setPaymentMode] = useState<PaymentMode>(PaymentModeEnum.Cash);
    const [preferredSprayDate, setPreferredSprayDate] = useState(today);
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
    const [isUpiModalOpen, setIsUpiModalOpen] = useState(false);
    const [isMapModalOpen, setIsMapModalOpen] = useState(false);
    const [mapArea, setMapArea] = useState<MapArea>(null);
    const [mapSelectionState, setMapSelectionState] = useState<MapSelectionState>('pending');
    
    useEffect(() => {
        if (isOpen) {
            // Reset to defaults when modal opens
            setAcres(bookingModalDefaults?.acres ?? 10);
            setPaymentMode(PaymentModeEnum.Cash);
            setPreferredSprayDate(today);
            setMapArea(null);
            setMapSelectionState('pending');
        }
    }, [isOpen, bookingModalDefaults]);

    const handleReviewBooking = useCallback(() => {
        if (paymentMode === PaymentModeEnum.UPI) {
            setIsUpiModalOpen(true);
        } else {
            setIsConfirmModalOpen(true);
        }
    }, [paymentMode]);
    
    const handleFinalConfirmation = useCallback(() => {
        if (!preferredSprayDate) return;
        addBooking(acres, paymentMode, preferredSprayDate, mapArea);
        setIsConfirmModalOpen(false);
        setIsUpiModalOpen(false);
        onClose();
    }, [addBooking, acres, paymentMode, preferredSprayDate, mapArea, onClose]);
    
    const handleMapSave = (area: { lat: number; lng: number }[], calculatedAcres: number) => {
        setMapArea(area);
        setAcres(Math.round(calculatedAcres));
        setMapSelectionState('drawn');
        setIsMapModalOpen(false);
    };

    const paymentOptions = Object.values(PaymentModeEnum);

    return (
        <>
            <Modal
                isOpen={isOpen}
                onClose={onClose}
                title={t('bookServiceTitle')}
                footer={
                    <Button onClick={handleReviewBooking} disabled={!preferredSprayDate}>
                        {t('reviewAndConfirm', {cost: (acres * PRICE_PER_ACRE).toLocaleString('en-IN')})}
                    </Button>
                }
            >
                <div className="space-y-6">
                    <WeatherForecast />
                    
                    <div>
                        <h4 className="text-sm font-medium text-gray-700 mb-2">{t('farmArea')}</h4>
                         {mapSelectionState === 'pending' && (
                            <div className="grid grid-cols-2 gap-2">
                                <Button variant="secondary" onClick={() => setIsMapModalOpen(true)} leftIcon={<MapIcon className="w-5 h-5"/>}>
                                    {t('openMap')}
                                </Button>
                                <Button variant="neutral" onClick={() => setMapSelectionState('skipped')}>
                                    {t('skipMap')}
                                </Button>
                            </div>
                        )}
                        {mapSelectionState === 'drawn' && (
                             <div className="flex items-center justify-between p-3 rounded-lg bg-green-50 text-green-800 border border-green-200">
                                <div className="flex items-center space-x-2 font-semibold">
                                   <CheckIcon className="w-5 h-5"/>
                                   <span>{t('areaSelected')}</span>
                                </div>
                                <button onClick={() => setIsMapModalOpen(true)} className="text-sm font-semibold hover:underline">{t('edit')}</button>
                            </div>
                        )}
                         {mapSelectionState === 'skipped' && (
                            <div className="flex items-center justify-between p-3 rounded-lg bg-yellow-50 text-yellow-800 border border-yellow-200">
                               <div className="flex items-center space-x-2">
                                   <XIcon className="w-5 h-5"/>
                                   <span className="text-sm">{t('mapSkipped')}</span>
                                </div>
                                <button onClick={() => setIsMapModalOpen(true)} className="text-sm font-semibold hover:underline">{t('openMap')}</button>
                            </div>
                        )}
                    </div>
                
                    <div>
                        <label htmlFor="acres" className="block text-sm font-medium text-gray-700">
                           {t('acresToSpray')} <span className="font-bold text-primary">{acres}</span>
                        </label>
                        <input
                            id="acres"
                            type="range"
                            min="1"
                            max="100"
                            value={acres}
                            onChange={(e) => setAcres(Number(e.target.value))}
                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-primary"
                        />
                    </div>
                    
                    <div>
                        <label htmlFor="spray-date" className="block text-sm font-medium text-gray-700 mb-2">
                            {t('preferredSprayDate')}
                        </label>
                        <input
                            id="spray-date"
                            type="date"
                            value={preferredSprayDate}
                            min={today}
                            onChange={(e) => setPreferredSprayDate(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                            required
                        />
                    </div>

                    <div>
                        <h4 className="text-sm font-medium text-gray-700 mb-2">{t('paymentMode')}</h4>
                        <div className="grid grid-cols-2 gap-2">
                            {paymentOptions.map(mode => (
                                <button
                                    key={mode}
                                    onClick={() => setPaymentMode(mode)}
                                    className={`p-3 text-center rounded-lg border-2 transition-colors ${
                                        paymentMode === mode
                                            ? 'border-primary bg-primary/10 text-primary font-semibold'
                                            : 'border-gray-300 hover:border-gray-400'
                                    }`}
                                >
                                    {mode}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </Modal>
            <ConfirmationModal
                isOpen={isConfirmModalOpen}
                onClose={() => setIsConfirmModalOpen(false)}
                onConfirm={handleFinalConfirmation}
                title={t('confirmBookingTitle')}
                message={
                    <div className="space-y-3 text-left">
                        <p className="font-medium text-textPrimary">{t('reviewBookingDetails')}</p>
                        <ul className="space-y-1 rounded-lg bg-gray-50 p-4 border text-textSecondary">
                            <li><strong>{t('acresToSpray')}</strong> <span className="font-semibold text-textPrimary">{acres}</span></li>
                            {mapSelectionState === 'drawn' && <li><strong>{t('farmArea')}</strong> <span className="font-semibold text-green-600">Mapped</span></li>}
                            <li><strong>{t('preferredSprayDate')}</strong> <span className="font-semibold text-textPrimary">{new Date(preferredSprayDate).toLocaleDateString(language === 'te' ? 'te-IN' : 'en-IN')}</span></li>
                            <li><strong>{t('estimatedCost')}</strong> <span className="font-semibold text-textPrimary">₹{(acres * PRICE_PER_ACRE).toLocaleString('en-IN')}</span></li>
                            <li><strong>{t('paymentMode')}</strong> <span className="font-semibold text-textPrimary">{paymentMode}</span></li>
                        </ul>
                        <p className="text-xs text-gray-500">{t('schedulingDisclaimer')}</p>
                    </div>
                }
                confirmText={t('placeBooking')}
            />
            <UpiPaymentModal
                isOpen={isUpiModalOpen}
                onClose={() => setIsUpiModalOpen(false)}
                onPaymentSuccess={handleFinalConfirmation}
                cost={acres * PRICE_PER_ACRE}
            />
            <MapSelectionModal
                isOpen={isMapModalOpen}
                onClose={() => setIsMapModalOpen(false)}
                onSave={handleMapSave}
                initialArea={mapArea}
            />
        </>
    );
};
