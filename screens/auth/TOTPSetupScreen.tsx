
import React, { useState, useMemo } from 'react';
import { useAppData } from '../../hooks/useAppData';
import { useLocalization } from '../../i18n/LanguageProvider';
import { Button } from '../../components/Button';
import { Card, CardContent } from '../../components/Card';
import { ShieldCheckIcon, ClipboardIcon, CheckIcon } from '../../components/icons';

export const TOTPSetupScreen: React.FC = () => {
    const { provider, enrollTotp, logout } = useAppData();
    const { t } = useLocalization();
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);

    // In a real app, you would use a library like 'qrcode' to generate this data URL from the secret.
    // For this simulation, we use a public API for demonstration purposes.
    const qrCodeUrl = useMemo(() => {
        const issuer = encodeURIComponent("AeroSpray");
        const account = encodeURIComponent(provider.email);
        const secret = provider.totpSecret || '';
        return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=otpauth://totp/${issuer}:${account}?secret=${secret}&issuer=${issuer}`;
    }, [provider.email, provider.totpSecret]);
    
    const handleVerify = () => {
        if (code.length !== 6) {
            setError(t('invalidTotp'));
            return;
        }
        if (enrollTotp(code)) {
            // Success, app will automatically navigate to dashboard
        } else {
            setError(t('invalidTotp'));
        }
    };
    
    const handleCopyToClipboard = () => {
        if (navigator.clipboard && provider.totpSecret) {
            navigator.clipboard.writeText(provider.totpSecret).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            });
        }
    };

    return (
        <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
            <div className="w-full max-w-md">
                 <div className="text-center mb-6">
                    <ShieldCheckIcon className="w-12 h-12 text-secondary mx-auto mb-2" />
                    <h1 className="text-2xl font-bold text-textPrimary">{t('mfaSetupTitle')}</h1>
                    <p className="text-textSecondary mt-1">{t('mfaSetupSubtitle')}</p>
                </div>
                <Card>
                    <CardContent className="space-y-6">
                        <div className="text-center">
                            <h3 className="font-semibold">{t('mfaStep1')}</h3>
                            <div className="p-2 border-2 border-dashed rounded-lg bg-white w-48 h-48 flex items-center justify-center mx-auto my-2">
                                <img src={qrCodeUrl} alt="TOTP QR Code" />
                            </div>
                             <p className="text-xs text-gray-500">{t('mfaBackupCodeInfo')}</p>
                             <div className="mt-1 inline-flex items-center space-x-2 bg-gray-100 p-2 rounded-md font-mono text-sm">
                                <span>{provider.totpSecret}</span>
                                <button onClick={handleCopyToClipboard} className="text-secondary hover:text-secondary-light">
                                    {copied ? <CheckIcon className="w-4 h-4 text-green-600" /> : <ClipboardIcon className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>

                        <div>
                            <h3 className="font-semibold text-center">{t('mfaStep2')}</h3>
                            <input
                                type="text"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                maxLength={6}
                                placeholder="123456"
                                className="mt-2 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-secondary focus:border-secondary sm:text-sm text-center text-2xl tracking-widest"
                            />
                        </div>
                        {error && <p className="text-red-500 text-sm text-center">{error}</p>}
                        <Button onClick={handleVerify} variant="secondary" className="w-full">{t('verifyCode')}</Button>
                    </CardContent>
                </Card>
                <button onClick={logout} className="mt-6 text-sm text-gray-600 hover:text-gray-900 mx-auto block">
                    Logout
                </button>
            </div>
        </div>
    );
};
