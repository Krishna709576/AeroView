import React from 'react';
import { SunIcon, CloudIcon, WindIcon, FogIcon } from './icons';
import type { WeatherCondition } from '../hooks/useRealtimeWeather';

interface WeatherIconProps {
    condition: WeatherCondition;
}

const Raindrop: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
    <div className="absolute bg-blue-400 w-0.5 h-2 rounded-full" style={style}></div>
);

export const WeatherIcon: React.FC<WeatherIconProps> = ({ condition }) => {
    const iconContainerClasses = "w-12 h-12 relative flex items-center justify-center";
    switch (condition) {
        case 'Sunny':
            return (
                <div className={iconContainerClasses}>
                    <SunIcon className="w-10 h-10 text-yellow-500 animate-[spin_20s_linear_infinite]" />
                </div>
            );
        case 'Cloudy':
            return (
                <div className={iconContainerClasses}>
                    <CloudIcon className="w-10 h-10 text-gray-500 animate-float" />
                </div>
            );
        case 'Rainy':
            return (
                <div className={iconContainerClasses}>
                    <CloudIcon className="w-10 h-10 text-gray-600" />
                    <div className="absolute top-full left-1/2 -translate-x-1/2 w-full h-10 overflow-hidden">
                        <Raindrop style={{ left: '20%', animation: 'rain-fall 1s linear infinite' }} />
                        <Raindrop style={{ left: '40%', animation: 'rain-fall 1.2s linear infinite 0.5s' }} />
                        <Raindrop style={{ left: '60%', animation: 'rain-fall 0.9s linear infinite 0.2s' }} />
                        <Raindrop style={{ left: '80%', animation: 'rain-fall 1.1s linear infinite 0.7s' }} />
                    </div>
                </div>
            );
        case 'Windy':
            return (
                <div className={iconContainerClasses}>
                    <WindIcon className="w-10 h-10 text-gray-500 animate-pulse" />
                </div>
            );
        case 'Foggy':
            return (
                <div className={iconContainerClasses}>
                    <FogIcon className="w-10 h-10 text-gray-400 animate-fade-in" />
                </div>
            );
        default:
            return null;
    }
};