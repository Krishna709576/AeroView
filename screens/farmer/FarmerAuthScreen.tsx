
import React, { useState } from 'react';
import { useAppData } from '../../hooks/useAppData';
import { useLocalization } from '../../i18n/LanguageProvider';
import { Button } from '../../components/Button';
import { Card, CardContent } from '../../components/Card';
import { DroneIcon, ChevronRightIcon } from '../../components/icons';
import { LanguageToggle } from '../../components/LanguageToggle';

interface FarmerAuthScreenProps {
  onSwitchToProvider: () => void;
}

export const FarmerAuthScreen: React.FC<FarmerAuthScreenProps> = ({ onSwitchToProvider }) => {
  const { loginFarmer, signupFarmer } = useAppData();
  const { t } = useLocalization();
  
  const [view, setView] = useState<'login' | 'signup'>('login');
  const [step, setStep] = useState<'details' | 'otp'>('details');
  
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleSendOtp = () => {
    if (phone.length < 10) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }
    setError('');
    const newOtp = Math.floor(1000 + Math.random() * 9000).toString();
    setGeneratedOtp(newOtp);
    setStep('otp');
  };

  const handleVerifyOtp = () => {
    if (otp !== generatedOtp) {
      setError(t('invalidOtp'));
      return;
    }
    setError('');

    if (view === 'signup') {
      signupFarmer(name, phone);
    } else {
      if (!loginFarmer(phone)) {
          // If login fails, user doesn't exist. Offer to sign up.
          setError('No account found with this number.');
          setView('signup');
          setStep('details');
      }
    }
  };
  
  const renderDetailsStep = () => (
    <>
      {view === 'signup' && (
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700">{t('fullName')}</label>
          <input
            type="text"
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
            required
          />
        </div>
      )}
      <div>
        <label htmlFor="phone" className="block text-sm font-medium text-gray-700">{t('phone')}</label>
        <input
          type="tel"
          id="phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
          required
        />
      </div>
      <Button onClick={handleSendOtp} className="w-full">
        {t('sendOtp')}
      </Button>
      <p className="text-center text-sm">
        {view === 'login' ? "Don't have an account?" : "Already have an account?"}
        <button onClick={() => setView(view === 'login' ? 'signup' : 'login')} className="font-medium text-primary hover:underline ml-1">
          {view === 'login' ? t('signup') : t('login')}
        </button>
      </p>
    </>
  );

  const renderOtpStep = () => (
    <>
      <p className="text-center text-sm text-gray-600">{t('enterOtp')}</p>
      {generatedOtp && <p className="text-center text-sm text-green-600 font-semibold my-2">{t('otpSentNotice', { otp: generatedOtp })}</p>}
      <div>
        <label htmlFor="otp" className="sr-only">{t('verifyOtp')}</label>
        <input
          type="text"
          id="otp"
          value={otp}
          onChange={(e) => setOtp(e.target.value)}
          maxLength={4}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm text-center text-2xl tracking-widest"
          required
        />
      </div>
      <Button onClick={handleVerifyOtp} className="w-full">
        {t('verifyOtp')}
      </Button>
      <button onClick={() => setStep('details')} className="text-sm text-gray-500 hover:underline">
          Entered the wrong number?
      </button>
    </>
  );

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
       <div className="absolute top-4 right-4">
        <LanguageToggle />
      </div>
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
            <DroneIcon className="w-12 h-12 text-primary mx-auto mb-2" />
            <h1 className="text-2xl font-bold text-textPrimary">{t('farmer')} Portal</h1>
        </div>
        <Card>
          <CardContent className="space-y-4">
            <h2 className="text-xl font-semibold text-center">{view === 'login' ? t('login') : t('signup')}</h2>
            {error && <p className="text-red-500 text-sm text-center">{error}</p>}
            {step === 'details' ? renderDetailsStep() : renderOtpStep()}
          </CardContent>
        </Card>
         <button onClick={onSwitchToProvider} className="mt-6 text-sm text-gray-600 hover:text-gray-900 flex items-center mx-auto">
            {t('switchToProvider')}
            <ChevronRightIcon className="w-4 h-4 ml-1" />
        </button>
      </div>
    </div>
  );
};
