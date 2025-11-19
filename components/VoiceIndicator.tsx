import React from 'react';
import { MicIcon } from './icons';
import { useAppData } from '../hooks/useAppData';
import { useLocalization } from '../i18n/LanguageProvider';

export const VoiceIndicator: React.FC = () => {
    const { voiceState } = useAppData();
    const { t } = useLocalization();

    const getStatus = () => {
        if (voiceState.error) {
            return {
                className: 'text-red-500',
                tooltip: t(voiceState.error),
                isPulsing: false,
            };
        }
        if (voiceState.isAwake) {
            return {
                className: 'text-secondary',
                tooltip: t('voiceIndicatorAwake'),
                isPulsing: true,
            };
        }
        if (voiceState.isListening) {
             return {
                className: 'text-primary',
                tooltip: t('voiceIndicatorListening'),
                isPulsing: false,
             };
        }
        return {
            className: 'text-gray-400',
            tooltip: 'Voice assistant is off',
            isPulsing: false,
        };
    };
    
    const { className, tooltip, isPulsing } = getStatus();

    return (
        <div className="relative group flex items-center">
            <div className="relative w-6 h-6 flex items-center justify-center">
                <MicIcon className={`w-6 h-6 transition-colors ${className}`} />
                {isPulsing && <span className="absolute h-6 w-6 rounded-full bg-secondary animate-ping opacity-75"></span>}
            </div>
            <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-max bg-gray-800 text-white text-xs rounded py-1 px-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                {tooltip}
                <div className="absolute left-1/2 -translate-x-1/2 top-full w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-gray-800"></div>
            </div>
        </div>
    );
};
