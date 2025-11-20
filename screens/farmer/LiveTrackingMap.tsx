import React, { useEffect, useRef, useState } from 'react';
import { Booking, BookingStatus } from '../../types';
import { useAppData } from '../../hooks/useAppData';
import { BatteryIcon, ClockIcon, RouteIcon, CheckIcon } from '../../components/icons';
import { useLocalization } from '../../i18n/LanguageProvider';
import { EnrouteTimeline } from './EnrouteTimeline';

declare const maplibregl: any;

// --- Configuration ---
const WS_URL = 'ws://localhost:8080';
const AUTH_TOKEN = 'aerospray-demo-token';
const LAKKAVARAM_COORDS: [number, number] = [81.53, 16.855]; 
const PROVIDER_START: [number, number] = [81.58, 16.95]; 

// Free OSM Raster Style (for En-Route view)
const OSM_STYLE = {
    version: 8,
    sources: {
        osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '&copy; OpenStreetMap Contributors',
        },
    },
    layers: [
        { id: 'osm', type: 'raster', source: 'osm', minzoom: 0, maxzoom: 19 },
    ],
};

// Satellite Style (for In-Progress/Farm view)
const SATELLITE_STYLE = {
    version: 8,
    sources: {
        'esri-satellite': {
            type: 'raster',
            tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
            tileSize: 256,
            attribution: '&copy; Esri'
        }
    },
    layers: [
        { id: 'esri-satellite-layer', type: 'raster', source: 'esri-satellite', minzoom: 0, maxzoom: 20 }
    ]
};

interface LiveTrackingMapProps {
    booking: Booking;
}

const lerp = (start: number, end: number, t: number) => start + (end - start) * t;

export const LiveTrackingMap: React.FC<LiveTrackingMapProps> = ({ booking }) => {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<any>(null);
    const markerRef = useRef<any>(null);
    const ws = useRef<WebSocket | null>(null);
    const { t } = useLocalization();
    const { updateAnimationState } = useAppData();

    const markerState = useRef({
        last: { lat: 0, lng: 0, bearing: 0, ts: 0 },
        next: { lat: 0, lng: 0, bearing: 0, ts: 0 },
        animId: 0
    });

    const [eta, setEta] = useState(0);
    const [battery, setBattery] = useState(100);
    const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'simulation'>('connecting');
    const [enroutePhase, setEnroutePhase] = useState<'preparing' | 'traveling' | 'arrived'>('preparing');

    // 1. Initialize MapLibre
    useEffect(() => {
        if (map.current || !mapContainer.current) return;

        const farmCenter = booking.mapArea ? [booking.mapArea[0].lng, booking.mapArea[0].lat] : LAKKAVARAM_COORDS;
        // Use Satellite for Farm/In-Progress, OSM for Road/En-Route
        const initialStyle = booking.status === BookingStatus.InProgress ? SATELLITE_STYLE : OSM_STYLE;

        map.current = new maplibregl.Map({
            container: mapContainer.current,
            style: initialStyle,
            center: farmCenter,
            zoom: 13,
            attributionControl: false
        });

        map.current.addControl(new maplibregl.NavigationControl(), 'top-right');

        map.current.on('load', () => {
            // Add Farm Polygon
            if (booking.mapArea && booking.mapArea.length > 2) {
                const coordinates = [booking.mapArea.map(p => [p.lng, p.lat])];
                coordinates[0].push(coordinates[0][0]);

                map.current.addSource('farm-area', {
                    type: 'geojson',
                    data: { type: 'Feature', geometry: { type: 'Polygon', coordinates } },
                });

                // Yellow/Amber fill as requested
                map.current.addLayer({
                    id: 'farm-fill',
                    type: 'fill',
                    source: 'farm-area',
                    paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.3 },
                });
                map.current.addLayer({
                    id: 'farm-line',
                    type: 'line',
                    source: 'farm-area',
                    paint: { 'line-color': '#fbbf24', 'line-width': 2 },
                });
                
                const el = document.createElement('div');
                el.className = 'marker-pulse';
                new maplibregl.Marker({ element: el }).setLngLat(farmCenter).addTo(map.current);
            }

            // Route Line (Blue)
            map.current.addSource('route', {
                type: 'geojson',
                data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] } },
            });

            map.current.addLayer({
                id: 'route-line',
                type: 'line',
                source: 'route',
                layout: { 'line-join': 'round', 'line-cap': 'round' },
                paint: { 'line-color': '#3b82f6', 'line-width': 6, 'line-opacity': 0.8 },
            });

            // Drone Marker
            const droneEl = document.createElement('div');
            droneEl.className = 'marker-drone';
            droneEl.innerHTML = `
                <div class="relative p-2 bg-white rounded-full shadow-lg border-2 border-blue-600 z-50">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 18h.01"/><path d="M7 3h10v1.35c0 .99-.81 1.8-1.8 1.8H8.8c-.99 0-1.8-.81-1.8-1.8V3z"/><path d="M12 6V4"/><path d="m18.33 11.67-2.16-1.12"/><path d="M12 12v-2"/><path d="m5.67 11.67 2.16-1.12"/><path d="M12 12h.01"/><path d="M12 12v6"/><path d="M17 18h-1.8c-.99 0-1.8-.81-1.8-1.8V12"/><path d="M7 18h1.8c.99 0 1.8-.81 1.8-1.8V12"/></svg>
                </div>
            `;
            
            markerRef.current = new maplibregl.Marker({ element: droneEl })
                .setLngLat(PROVIDER_START)
                .addTo(map.current);
                
            markerState.current.last = { lat: PROVIDER_START[1], lng: PROVIDER_START[0], bearing: 0, ts: Date.now() };
            markerState.current.next = { lat: PROVIDER_START[1], lng: PROVIDER_START[0], bearing: 0, ts: Date.now() };
        });
        
        // Resize on mount to prevent gray screen
        setTimeout(() => map.current?.resize(), 100);
        
    }, []);

    // 2. WebSocket & Logic
    useEffect(() => {
        if (booking.status !== BookingStatus.EnRoute && booking.status !== BookingStatus.InProgress) return;

        let simulationInterval: number | null = null;
        const farmCenter = booking.mapArea ? [booking.mapArea[0].lng, booking.mapArea[0].lat] : LAKKAVARAM_COORDS;
        
        const fetchRoute = async () => {
             try {
                const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${PROVIDER_START[0]},${PROVIDER_START[1]};${farmCenter[0]},${farmCenter[1]}?overview=full&geometries=geojson`);
                const data = await response.json();
                if (data.routes && data.routes.length > 0) {
                    const routeCoords = data.routes[0].geometry.coordinates;
                    if (map.current && map.current.getSource('route')) {
                        map.current.getSource('route').setData({
                            type: 'Feature', geometry: { type: 'LineString', coordinates: routeCoords }
                        });
                        const bounds = new maplibregl.LngLatBounds();
                        routeCoords.forEach((c: any) => bounds.extend(c));
                        map.current.fitBounds(bounds, { padding: {top: 50, bottom: 200, left: 50, right: 50} });
                    }
                    return routeCoords;
                }
             } catch (e) { console.warn("Route fetch failed", e); }
             return null;
        };

        const startAnimationLoop = () => {
            const frame = () => {
                const now = Date.now();
                const st = markerState.current;
                const duration = Math.max(500, st.next.ts - st.last.ts); 
                const t = (now - st.last.ts) / duration;
                const clampedT = Math.min(1, Math.max(0, t));
                const lat = lerp(st.last.lat, st.next.lat, clampedT);
                const lng = lerp(st.last.lng, st.next.lng, clampedT);
                const bearing = lerp(st.last.bearing, st.next.bearing, clampedT);

                if (markerRef.current) {
                    markerRef.current.setLngLat([lng, lat]);
                    const el = markerRef.current.getElement();
                    const child = el.firstElementChild;
                    if(child) child.style.transform = `rotate(${bearing}deg)`;
                }

                if (map.current && clampedT < 1 && booking.status === BookingStatus.EnRoute) {
                     map.current.easeTo({ center: [lng, lat], duration: 0, zoom: 16, pitch: 45 }); 
                }

                if (clampedT < 1) {
                    st.animId = requestAnimationFrame(frame);
                } else {
                    st.animId = requestAnimationFrame(frame); 
                }
            };
            cancelAnimationFrame(markerState.current.animId);
            markerState.current.animId = requestAnimationFrame(frame);
        };

        const connectWebSocket = () => {
            ws.current = new WebSocket(WS_URL);
            ws.current.onopen = () => {
                setConnectionStatus('connected');
                ws.current?.send(JSON.stringify({ type: 'auth', token: AUTH_TOKEN }));
                fetchRoute();
            };
            ws.current.onmessage = (event) => {
                try {
                    const msg = JSON.parse(event.data);
                    if (msg.type === 'update') {
                         const { lat, lng, bearing } = msg.payload;
                         const st = markerState.current;
                         st.last = { ...st.next, ts: Date.now() }; 
                         st.next = { lat, lng, bearing, ts: Date.now() + 1000 }; 
                         startAnimationLoop();
                         setEnroutePhase('traveling');
                         setBattery(prev => Math.max(10, prev - 0.05));
                         const dist = Math.sqrt(Math.pow(lat - farmCenter[1], 2) + Math.pow(lng - farmCenter[0], 2)) * 111; 
                         setEta(Math.ceil(dist * 2)); 
                         if (dist < 0.1) setEnroutePhase('arrived');
                    }
                } catch (e) {}
            };
            ws.current.onerror = () => {
                setConnectionStatus('simulation');
                startSimulation(); 
            };
        };

        const startSimulation = async () => {
            const routeCoords = await fetchRoute();
            if (!routeCoords) return;
            setEnroutePhase('preparing');
            setTimeout(() => setEnroutePhase('traveling'), 2000);
            let i = 0;
            simulationInterval = window.setInterval(() => {
                if (i >= routeCoords.length - 1) {
                    setEnroutePhase('arrived');
                    if (simulationInterval) clearInterval(simulationInterval);
                    return;
                }
                const p1 = routeCoords[i];
                const p2 = routeCoords[i+1];
                
                // Calculate bearing between p1 and p2
                const startLat = p1[1], startLng = p1[0];
                const destLat = p2[1], destLng = p2[0];
                const y = Math.sin((destLng - startLng) * Math.PI / 180) * Math.cos(destLat * Math.PI / 180);
                const x = Math.cos(startLat * Math.PI / 180) * Math.sin(destLat * Math.PI / 180) - Math.sin(startLat * Math.PI / 180) * Math.cos(destLat * Math.PI / 180) * Math.cos((destLng - startLng) * Math.PI / 180);
                const bearing = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;

                const st = markerState.current;
                st.last = { ...st.next, ts: Date.now() };
                st.next = { lat: p2[1], lng: p2[0], bearing: bearing, ts: Date.now() + 1000 };
                startAnimationLoop();
                const progressPercent = (i / routeCoords.length) * 100;
                setBattery(100 - (progressPercent * 0.2));
                const dist = Math.sqrt(Math.pow(p2[1] - farmCenter[1], 2) + Math.pow(p2[0] - farmCenter[0], 2)) * 111; 
                setEta(Math.ceil(dist * 2));
                i++;
            }, 1000); 
        };

        connectWebSocket();
        return () => {
            if (ws.current) ws.current.close();
            if (simulationInterval) clearInterval(simulationInterval);
            cancelAnimationFrame(markerState.current.animId);
        };
    }, [booking.status]); 

    const renderInfoPanel = () => {
        if (booking.status === BookingStatus.Completed) {
            return (
                <div className="mt-4 p-4 bg-surface rounded-lg border text-center">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto"><CheckIcon className="w-10 h-10 text-green-600" /></div>
                    <p className="font-bold text-xl text-textPrimary mt-3">{t('sprayingComplete')}</p>
                </div>
            );
        }
        return (
             <div className="mt-4 p-2 sm:p-4 bg-surface rounded-lg border shadow-sm">
                 <div className="flex justify-between items-center mb-3">
                    <div>
                        <p className="font-bold text-lg text-textPrimary">{booking.status === BookingStatus.EnRoute ? "Drone En-Route" : "Spraying Job"}</p>
                        <div className="flex items-center mt-1">
                            {connectionStatus === 'connected' ? (
                                <span className="flex items-center text-xs text-green-600 font-medium bg-green-50 px-2 py-0.5 rounded-full"><span className="w-1.5 h-1.5 bg-green-500 rounded-full mr-1.5 animate-pulse"></span>Live GPS</span>
                            ) : (
                                <span className="flex items-center text-xs text-amber-600 font-medium bg-amber-50 px-2 py-0.5 rounded-full"><span className="w-1.5 h-1.5 bg-amber-500 rounded-full mr-1.5"></span>Simulation</span>
                            )}
                        </div>
                    </div>
                    <div className="text-right"><p className="font-mono font-bold text-primary text-xl">{eta} <span className="text-sm font-normal text-gray-500">min</span></p></div>
                 </div>
                 <div className="grid grid-cols-3 gap-2 border-t pt-3">
                     <div className="text-center p-2 bg-gray-50 rounded-lg border border-gray-100">
                         <BatteryIcon className={`w-6 h-6 mx-auto mb-1 ${battery < 20 ? 'text-red-500' : 'text-green-600'}`}/>
                         <p className="text-sm font-bold text-gray-800">{Math.round(battery)}%</p>
                     </div>
                     <div className="text-center p-2 bg-gray-50 rounded-lg border border-gray-100">
                         <RouteIcon className="w-6 h-6 mx-auto mb-1 text-blue-500"/>
                         <p className="text-sm font-bold text-gray-800">6.5 m/s</p>
                     </div>
                     <div className="text-center p-2 bg-gray-50 rounded-lg border border-gray-100">
                         <ClockIcon className="w-6 h-6 mx-auto mb-1 text-amber-500"/>
                         <p className="text-sm font-bold text-gray-800">{new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                     </div>
                 </div>
                 {booking.status === BookingStatus.EnRoute && <div className="mt-4 pt-2 border-t border-gray-100"><EnrouteTimeline phase={enroutePhase} eta={eta} /></div>}
            </div>
        );
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-2">
                 <h4 className="text-md font-semibold text-textPrimary flex items-center">
                    <span className="relative flex h-3 w-3 mr-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span><span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span></span>
                    {t('liveTracking')}
                </h4>
                <span className="text-[10px] text-gray-400 border px-1.5 py-0.5 rounded">MapLibre GL</span>
            </div>
            <div className="relative h-72 w-full rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100"><div ref={mapContainer} className="absolute inset-0" /></div>
            {renderInfoPanel()}
        </div>
    );
};