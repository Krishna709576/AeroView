import React, { useState } from 'react';
import { useAppData } from '../../hooks/useAppData';
import { useLocalization } from '../../i18n/LanguageProvider';
import { Button } from '../../components/Button';
import { Card, CardContent } from '../../components/Card';
import { DroneIcon, GoogleIcon, EmailIcon, ClipboardIcon, CheckIcon } from '../../components/icons';
import { LanguageToggle } from '../../components/LanguageToggle';
import type { Role } from '../../types';

const AuthForm: React.FC<{ role: Role }> = ({ role }) => {
    const { login, loginWithGoogle, signup, sendMagicLink } = useAppData();
    const { t } = useLocalization();
    const [authMethod, setAuthMethod] = useState<'password' | 'magic_link'>('password');
    const [isSignup, setIsSignup] = useState(false);
    
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<React.ReactNode>('');
    const [message, setMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [domainCopied, setDomainCopied] = useState(false);
    
    const handleDomainError = (errorCode: string) => {
         const domain = window.location.hostname;
         const handleCopy = () => {
              navigator.clipboard.writeText(domain);
              setDomainCopied(true);
              setTimeout(() => setDomainCopied(false), 2000);
         }
         
         setError(
             <div className="text-left">
                 <p className="font-bold text-red-800 text-sm mb-1">Authorization Error ({errorCode})</p>
                 <p className="text-xs text-gray-700 mb-2">
                     This domain is not authorized for this operation in Firebase.
                 </p>
                 <div className="flex items-center space-x-2 bg-white p-2 rounded border border-red-200 mb-2">
                     <code className="text-xs text-gray-600 flex-1 overflow-hidden text-ellipsis whitespace-nowrap">{domain}</code>
                     <button onClick={handleCopy} className="p-1 text-gray-500 hover:text-primary" title="Copy Domain">
                         {domainCopied ? <CheckIcon className="w-4 h-4 text-green-600"/> : <ClipboardIcon className="w-4 h-4"/>}
                     </button>
                 </div>
                 <p className="text-xs text-gray-600">
                     <strong>Fix:</strong> Go to Firebase Console &rarr; Authentication &rarr; Settings &rarr; Authorized Domains &rarr; Add Domain.
                 </p>
             </div>
         );
    }

    const handleGoogleLogin = async () => {
        setIsLoading(true);
        setError('');
        try {
            await loginWithGoogle(role);
        } catch (error: any) {
            if (error.code === 'auth/unauthorized-domain') {
                handleDomainError('unauthorized-domain');
            } else if (error.code === 'auth/popup-closed-by-user') {
                setError('Sign-in cancelled.');
            } else {
                setError(error.message || 'Google Sign-in failed. Please try again.');
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleEmailSubmit = async () => {
        if (!email) {
            setError(t('invalidEmail'));
            return;
        }
        setError('');
        setMessage('');
        setIsLoading(true);

        try {
            if (isSignup) {
                if (!password) { setError("Password is required"); setIsLoading(false); return; }
                await signup(name, email, password);
            } else {
                if (authMethod === 'password') {
                    if (!password) { setError("Password is required"); setIsLoading(false); return; }
                    const success = await login(email, role, password);
                    if (!success) setError("Invalid email or password");
                } else {
                    await sendMagicLink(email);
                    setMessage(t('magicLinkSent'));
                }
            }
        } catch (e: any) {
            const errCode = e.code;
            if (errCode === 'auth/unauthorized-continue-uri' || errCode === 'auth/invalid-continue-uri') {
                handleDomainError(errCode);
            } else if (errCode === 'auth/unauthorized-domain') {
                 handleDomainError(errCode);
            } else {
                setError(e.message || "Authentication failed");
            }
        } finally {
            setIsLoading(false);
        }
    };
    
    return (
        <div className="space-y-4">
             <Button onClick={handleGoogleLogin} variant="neutral" className="w-full" disabled={isLoading}>
                <GoogleIcon className="w-5 h-5 mr-2" />
                {t('loginWithGoogle')}
            </Button>
            <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-gray-200"></div>
                <span className="flex-shrink mx-4 text-xs text-gray-400 uppercase">{t('orContinueWith')}</span>
                <div className="flex-grow border-t border-gray-200"></div>
            </div>

            {role === 'farmer' && (
                <div className="flex bg-gray-100 rounded-lg p-1">
                    <button onClick={() => setAuthMethod('password')} className={`w-1/2 py-1.5 text-sm font-semibold rounded-md transition-colors ${authMethod === 'password' ? 'bg-white shadow text-primary' : 'text-gray-600'}`}>
                        Password
                    </button>
                    <button onClick={() => setAuthMethod('magic_link')} className={`w-1/2 py-1.5 text-sm font-semibold rounded-md transition-colors ${authMethod === 'magic_link' ? 'bg-white shadow text-primary' : 'text-gray-600'}`}>
                        Magic Link
                    </button>
                </div>
            )}
            
            <div className="space-y-3">
                 {isSignup && (
                    <div>
                        <label htmlFor="name" className="block text-sm font-medium text-gray-700">{t('name')}</label>
                        <input type="text" id="name" value={name} onChange={e => setName(e.target.value)} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary" />
                    </div>
                )}
                <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700">{t('email')}</label>
                    <input type="email" id="email" value={email} onChange={e => setEmail(e.target.value)} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary" />
                </div>
                {authMethod === 'password' && (
                     <div>
                        <label htmlFor="password" className="block text-sm font-medium text-gray-700">{t('password')}</label>
                        <input type="password" id="password" value={password} onChange={e => setPassword(e.target.value)} required className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary" />
                    </div>
                )}
            </div>

            {error && (
                <div className="text-sm bg-red-50 border border-red-200 p-3 rounded-md">
                    {error}
                </div>
            )}
            {message && <p className="text-sm text-green-600 text-center">{message}</p>}

            <Button onClick={handleEmailSubmit} className="w-full" disabled={isLoading}>
                {isLoading ? <span className="animate-pulse">Loading...</span> : (isSignup ? t('signup') : (authMethod === 'magic_link' ? t('sendMagicLink') : t('login')))}
            </Button>
            
            {role === 'farmer' && (
                 <p className="text-center text-sm text-gray-500">
                    {isSignup ? "Already have an account?" : "Don't have an account?"}
                    <button onClick={() => setIsSignup(!isSignup)} className="font-semibold text-primary hover:underline ml-1">
                        {isSignup ? t('login') : t('signup')}
                    </button>
                </p>
            )}
        </div>
    );
};

export const AuthScreen: React.FC = () => {
    const { t } = useLocalization();
    const [activeRole, setActiveRole] = useState<Role>('farmer');

    return (
         <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
            <div className="absolute top-4 right-4">
                <LanguageToggle />
            </div>
            <div className="w-full max-w-md">
                <div className="text-center mb-8">
                    <DroneIcon className="w-12 h-12 text-primary mx-auto mb-2" />
                    <h1 className="text-2xl font-bold text-textPrimary">{t('welcomeTo')} {t('appName')}</h1>
                    <p className="text-textSecondary mt-1">{t('authSubtitle')}</p>
                </div>

                <Card>
                    <div className="flex border-b">
                        <button onClick={() => setActiveRole('farmer')} className={`flex-1 p-3 font-semibold text-center border-b-2 transition-colors ${activeRole === 'farmer' ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:bg-gray-50'}`}>
                           {t('farmerLogin')}
                        </button>
                         <button onClick={() => setActiveRole('provider')} className={`flex-1 p-3 font-semibold text-center border-b-2 transition-colors ${activeRole === 'provider' ? 'border-secondary text-secondary' : 'border-transparent text-gray-500 hover:bg-gray-50'}`}>
                           {t('providerLogin')}
                        </button>
                    </div>
                    <CardContent>
                        <AuthForm role={activeRole} />
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};
