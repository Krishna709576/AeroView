import { useState, useEffect } from 'react';

export type WeatherCondition = 'Sunny' | 'Cloudy' | 'Rainy' | 'Windy' | 'Foggy';

export interface WeatherData {
    condition: WeatherCondition;
    temp: string;
    wind: string;
    rain: string;
}

const weatherStates: WeatherData[] = [
    { condition: 'Sunny', temp: '28-35°C', wind: '8 km/h', rain: '5%' },
    { condition: 'Cloudy', temp: '26-32°C', wind: '12 km/h', rain: '20%' },
    { condition: 'Rainy', temp: '25-30°C', wind: '15 km/h', rain: '65%' },
    { condition: 'Windy', temp: '27-33°C', wind: '25 km/h', rain: '10%' },
    { condition: 'Foggy', temp: '22-28°C', wind: '5 km/h', rain: '30%' },
];

// Helper to add slight randomization to make it feel more "live"
const randomizeData = (baseWeather: WeatherData): WeatherData => {
    const tempRange = baseWeather.temp.match(/\d+/g)?.map(Number) || [25, 30];
    const windSpeed = parseInt(baseWeather.wind) || 10;
    
    const newTempLow = tempRange[0] + Math.floor(Math.random() * 3) - 1;
    const newTempHigh = tempRange[1] + Math.floor(Math.random() * 3) - 1;
    const newWind = windSpeed + Math.floor(Math.random() * 5) - 2;

    return {
        ...baseWeather,
        temp: `${newTempLow}-${newTempHigh}°C`,
        wind: `${Math.max(1, newWind)} km/h`,
    };
};

export const useRealtimeWeather = () => {
    const [weather, setWeather] = useState<WeatherData | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const setWeatherCycle = (startIndex: number) => {
            let currentIndex = startIndex;
            
            const updateWeather = () => {
                const newWeather = randomizeData(weatherStates[currentIndex]);
                setWeather(newWeather);
                currentIndex = (currentIndex + 1) % weatherStates.length;
            }

            // Initial load
            setIsLoading(true);
            setTimeout(() => {
                 updateWeather();
                 setIsLoading(false);
            }, 500); // Simulate network latency

            const interval = setInterval(updateWeather, 30000); // Update every 30 seconds for a dynamic demo

            return () => clearInterval(interval);
        };

        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude } = position.coords;
                    const seed = Math.floor(latitude + longitude);
                    const startIndex = seed % weatherStates.length;
                    setWeatherCycle(startIndex);
                },
                () => {
                    setWeatherCycle(0);
                }
            );
        } else {
            setWeatherCycle(0);
        }
    }, []);

    return { weather, isLoading };
};