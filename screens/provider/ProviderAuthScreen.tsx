
import React, { useState } from 'react';
import { useAppData } from '../../hooks/useAppData';
import { useLocalization } from '../../i18n/LanguageProvider';
import { Button } from '../../components/Button';
import { Card, CardContent } from '../../components/Card';
import { DroneIcon, ChevronLeftIcon, EyeIcon, EyeOffIcon } from '../../components/icons';
import { LanguageToggle } from '../../components/LanguageToggle';

interface ProviderAuthScreenProps {
  onSwitchToFarmer: () => void;
}

export const ProviderAuthScreen: React.FC<ProviderAuthScreenProps> = ({ onSwitchToFarmer }) => {
  const { loginProvider } = useAppData();
  const { t } = useLocalization();

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const handleLogin = () => {
    if (!loginProvider(phone, password)) {
      setError(t('invalidCredentials'));
    } else {
      setError('');
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="absolute top-4 right-4">
        <LanguageToggle />
      </div>
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <DroneIcon className="w-12 h-12 text-secondary mx-auto mb-2" />
          <h1 className="text-2xl font-bold text-textPrimary">{t('provider')} Portal</h1>
        </div>
        <Card>
          <CardContent className="space-y-4">
            <h2 className="text-xl font-semibold text-center">{t('login')}</h2>
            {error && <p className="text-red-500 text-sm text-center">{error}</p>}
            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-gray-700">{t('phone')}</label>
              <input
                type="tel"
                id="phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-secondary focus:border-secondary sm:text-sm"
                required
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">{t('password')}</label>
              <div className="relative mt-1">
                <input
                    type={isPasswordVisible ? 'text' : 'password'}
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-secondary focus:border-secondary sm:text-sm"
                    required
                />
                <button
                    type="button"
                    onClick={() => setIsPasswordVisible(!isPasswordVisible)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500"
                    aria-label={isPasswordVisible ? t('hide') : t('show')}
                >
                    {isPasswordVisible ? (
                        <EyeOffIcon className="h-5 w-5" />
                    ) : (
                        <EyeIcon className="h-5 w-5" />
                    )}
                </button>
              </div>
            </div>
            <Button onClick={handleLogin} variant="secondary" className="w-full">
              {t('login')}
            </Button>
          </CardContent>
        </Card>
        <button onClick={onSwitchToFarmer} className="mt-6 text-sm text-gray-600 hover:text-gray-900 flex items-center mx-auto">
            <ChevronLeftIcon className="w-4 h-4 mr-1" />
            {t('switchToFarmer')}
        </button>
      </div>
    </div>
  );
};