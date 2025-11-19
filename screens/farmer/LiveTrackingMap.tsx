
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { DroneIcon, TractorIcon, WarehouseIcon, ClockIcon, BatteryIcon, RouteIcon, CheckIcon } from '../../components/icons';
import type { Map, LatLngTuple, LatLng, Marker, FeatureGroup, TileLayer, Polyline } from 'leaflet';
import { useLocalization } from '../../i18n/LanguageProvider';
import { BookingStatus, Booking } from '../../types';
import { useAppData } from '../../hooks/useAppData';
import { EnrouteTimeline } from './EnrouteTimeline';

// Declare Leaflet to satisfy TypeScript
declare const L: any;

// Simulation constants
const PREPARATION_DURATION_MS = 4000; // 4 seconds
const SIMULATION_DURATION_MS = 45000; // 45 seconds for a detailed route simulation
const SPRAYING_SPEED_MS_PER_METER = 100; // Adjust for spray speed
const LAKKAVARAM_COORDS: LatLngTuple = [16.855, 81.53];
const PROVIDER_START_LATLNG: LatLngTuple = [16.95, 81.58]; // A bit north-east
const DEFAULT_FARM_LATLNG: LatLngTuple = LAKKAVARAM_COORDS;

interface LiveTrackingMapProps {
    booking: Booking;
}
type EnroutePhase = 'preparing' | 'traveling' | 'arrived';

const createIcon = (svg: string, size: [number, number], className: string = 'bg-white rounded-full shadow-lg p-1', children: string = '') => {
    return L.divIcon({
        html: `<div class="relative flex items-center justify-center w-full h-full">${svg}${children}</div>`,
        className: className,
        iconSize: size,
        iconAnchor: [size[0] / 2, size[1] / 2],
    });
};

const calculateBearing = (start: LatLng, end: LatLng): number => {
    if (start.equals(end)) return 0;
    const toRadians = (deg: number) => deg * Math.PI / 180;
    const toDegrees = (rad: number) => rad * 180 / Math.PI;

    const startLat = toRadians(start.lat);
    const startLng = toRadians(start.lng);
    const endLat = toRadians(end.lat);
    const endLng = toRadians(end.lng);

    const dLng = endLng - startLng;

    const y = Math.sin(dLng) * Math.cos(endLat);
    const x = Math.cos(startLat) * Math.sin(endLat) -
              Math.sin(startLat) * Math.cos(endLat) * Math.cos(dLng);
    
    const brng = toDegrees(Math.atan2(y, x));
    return (brng + 360) % 360;
};

// Generates a "Manhattan-like" path to simulate road networks instead of straight lines
const generateSimulatedRoute = (start: LatLng, end: LatLng): LatLng[] => {
    const points: LatLng[] = [start];
    const latDir = end.lat > start.lat ? 1 : -1;
    const lngDir = end.lng > start.lng ? 1 : -1;
    
    let curr = { lat: start.lat, lng: start.lng };
    const steps = 15; // Increased steps for more road segments
    const totalLatDiff = Math.abs(end.lat - start.lat);
    const totalLngDiff = Math.abs(end.lng - start.lng);

    // We want to zigzag a bit to mimic roads
    for(let i=0; i<steps; i++) {
         // Randomly choose to move along Lat or Lng to create "corners"
         // Bias towards the larger remaining distance to ensure we converge
         const latWeight = Math.abs(end.lat - curr.lat);
         const lngWeight = Math.abs(end.lng - curr.lng);
         const moveLat = Math.random() * (latWeight + lngWeight) < latWeight;

         const stepSizeVar = 0.7 + Math.random() * 0.6; // Randomize segment length slightly

         if (moveLat) {
             const step = (totalLatDiff / steps) * stepSizeVar;
             curr.lat += step * latDir;
         } else {
             const step = (totalLngDiff / steps) * stepSizeVar;
             curr.lng += step * lngDir;
         }
         
         // Clamp to prevent overshooting too much (though small overshoot is fine for roads)
         if (latDir > 0 && curr.lat > end.lat) curr.lat = end.lat;
         if (latDir < 0 && curr.lat < end.lat) curr.lat = end.lat;
         if (lngDir > 0 && curr.lng > end.lng) curr.lng = end.lng;
         if (lngDir < 0 && curr.lng < end.lng) curr.lng = end.lng;

         points.push(L.latLng(curr.lat, curr.lng));
    }
    points.push(end);
    return points;
};


const BatteryDisplay: React.FC<{ percentage: number }> = ({ percentage }) => {
    const clampedPercentage = Math.max(0, Math.min(100, percentage));
    const isLow = clampedPercentage <= 20;
    const barColor = isLow ? 'bg-red-500' : 'bg-green-500';

    return (
        <div className="flex items-center space-x-1 sm:space-x-2">
            <div className="relative">
                <BatteryIcon className={`w-7 h-7 ${isLow ? 'text-red-500' : 'text-primary'}`} />
                <div className="absolute top-[8px] left-[4px] w-[13px] h-[8px] bg-gray-200 rounded-sm overflow-hidden">
                    <div className={`${barColor} h-full`} style={{ width: `${clampedPercentage}%` }}></div>
                </div>
            </div>
            <div>
                <p className="text-xs text-gray-600 uppercase font-semibold">Battery</p>
                <p className="text-md font-bold text-textPrimary">{Math.round(clampedPercentage)}%</p>
            </div>
        </div>
    );
};


export const LiveTrackingMap: React.FC<LiveTrackingMapProps> = ({ booking }) => {
    const { t } = useLocalization();
    const { animationState, updateAnimationState, role, provider } = useAppData();
    const { mapArea, status } = booking;
    
    const mapRef = useRef<Map | null>(null);
    const droneMarkerRef = useRef<Marker | null>(null);
    const farmerMarkerRef = useRef<Marker | null>(null);
    const animationFrameId = useRef<number | null>(null);
    const featureGroupRef = useRef<FeatureGroup | null>(null);
    const animationStateRef = useRef({ lastUpdateTime: 0 });
    const farmerLocationWatchId = useRef<number | null>(null);
    const bearingRef = useRef<number>(0);
    const latestAnimationState = useRef(animationState);
    const userLocationRef = useRef<LatLng | null>(null);
    
    // Path Refs for dynamic updates
    const remainingPathRef = useRef<Polyline | null>(null);
    const traveledPathRef = useRef<Polyline | null>(null);
    
    // Tile Layer Refs
    const streetLayerRef = useRef<TileLayer | null>(null);
    const satelliteLayerRef = useRef<TileLayer | null>(null);
    const labelsLayerRef = useRef<TileLayer | null>(null);

    const [eta, setEta] = useState(0);
    const [distance, setDistance] = useState(0);
    const [progress, setProgress] = useState(0);
    const [battery, setBattery] = useState(100);
    const [isMapReady, setIsMapReady] = useState(false);
    const [isSpraying, setIsSpraying] = useState(false);
    const [userLocation, setUserLocation] = useState<LatLng | null>(null);
    const [enroutePhase, setEnroutePhase] = useState<EnroutePhase>('preparing');
    const [isSprayAnimationComplete, setIsSprayAnimationComplete] = useState(false);

    useEffect(() => {
        userLocationRef.current = userLocation;
    }, [userLocation]);

    const memoizedMapArea = useMemo(() => JSON.stringify(mapArea), [mapArea]);
    const memoizedDroneSpecs = useMemo(() => JSON.stringify(provider.droneSpecs), [provider.droneSpecs]);
    
    const isTrackingActive = [BookingStatus.EnRoute, BookingStatus.InProgress].includes(status);
    const isEnroute = status === BookingStatus.EnRoute;

    useEffect(() => {
        latestAnimationState.current = animationState;
    }, [animationState]);
    
    // Map Initialization
    const mapContainerRef = useCallback((node: HTMLDivElement | null) => {
        if (node === null) {
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
                featureGroupRef.current = null;
            }
            return;
        }

        if (node && mapRef.current === null) {
            // Initialize map
            const map = L.map(node, { 
                zoomControl: false,
                attributionControl: false 
            }).setView(DEFAULT_FARM_LATLNG, 13);
            mapRef.current = map;
            
            L.control.zoom({ position: 'bottomright' }).addTo(map);
            
            // 1. Street View Layer (CartoDB Voyager)
            streetLayerRef.current = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
                attribution: '&copy; OpenStreetMap &copy; CARTO',
                subdomains: 'abcd',
                maxZoom: 20
            });

            // 2. Satellite View Layer
            satelliteLayerRef.current = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
                attribution: 'Tiles &copy; Esri'
            });

            // 3. Labels Layer
            const labelsPane = map.createPane('labels');
            if (labelsPane) {
                labelsPane.style.zIndex = '650';
                labelsPane.style.pointerEvents = 'none';
            }
            labelsLayerRef.current = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}{r}.png', {
                attribution: '&copy; CARTO', pane: 'labels'
            });
    
            featureGroupRef.current = L.featureGroup().addTo(map);

            setTimeout(() => {
                if (node.clientWidth > 0 && node.clientHeight > 0) {
                    map.invalidateSize();
                    setIsMapReady(true);
                }
            }, 150);
        }
    }, []);

    // Handle Dynamic Map Layer Switching
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !streetLayerRef.current || !satelliteLayerRef.current || !labelsLayerRef.current) return;

        if (status === BookingStatus.EnRoute) {
            if (map.hasLayer(satelliteLayerRef.current)) map.removeLayer(satelliteLayerRef.current);
            if (map.hasLayer(labelsLayerRef.current)) map.removeLayer(labelsLayerRef.current);
            if (!map.hasLayer(streetLayerRef.current)) map.addLayer(streetLayerRef.current);
        } else {
            if (map.hasLayer(streetLayerRef.current)) map.removeLayer(streetLayerRef.current);
            if (!map.hasLayer(satelliteLayerRef.current)) map.addLayer(satelliteLayerRef.current);
            if (!map.hasLayer(labelsLayerRef.current)) map.addLayer(labelsLayerRef.current);
        }
    }, [status, isMapReady]);

    useEffect(() => {
        if (isTrackingActive && role === 'farmer') {
             farmerLocationWatchId.current = navigator.geolocation.watchPosition(
                (position) => setUserLocation(L.latLng(position.coords.latitude, position.coords.longitude)),
                () => {}, { enableHighAccuracy: true }
            );
        }
        return () => {
            if (farmerLocationWatchId.current) {
                navigator.geolocation.clearWatch(farmerLocationWatchId.current);
            }
        };
    }, [isTrackingActive, role]);

    // Effect to update map layers and animations when booking data changes.
    useEffect(() => {
        if (!isMapReady) return;

        const map = mapRef.current;
        const featureGroup = featureGroupRef.current;
        if (!map || !featureGroup) return;

        if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
        featureGroup.clearLayers();
        droneMarkerRef.current = null;
        remainingPathRef.current = null;
        traveledPathRef.current = null;
        bearingRef.current = 0;
        setIsSprayAnimationComplete(false);
        
        setIsSpraying(false);
        setProgress(0);
        setBattery(100);
        
        let farmCenter: LatLng;
        const isSprayingInProgress = status === BookingStatus.InProgress;

        if (mapArea && mapArea.length >= 3) {
            const farmLatLngs: LatLngTuple[] = mapArea.map(p => [p.lat, p.lng]);
            const polygonColor = isSprayingInProgress ? '#f59e0b' : '#10b981';
            const farmPolygon = L.polygon(farmLatLngs, { color: polygonColor, weight: 2, fillOpacity: 0.2, fillColor: polygonColor });
            featureGroup.addLayer(farmPolygon);
            farmCenter = farmPolygon.getBounds().getCenter();
        } else {
            farmCenter = L.latLng(DEFAULT_FARM_LATLNG);
        }
        
        const droneIconSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 18h.01"/><path d="M7 3h10v1.35c0 .99-.81 1.8-1.8 1.8H8.8c-.99 0-1.8-.81-1.8-1.8V3z"/><path d="M12 6V4"/><path d="m18.33 11.67-2.16-1.12"/><path d="M12 12v-2"/><path d="m5.67 11.67 2.16-1.12"/><path d="M12 12h.01"/><path d="M12 12v6"/><path d="M17 18h-1.8c-.99 0-1.8-.81-1.8-1.8V12"/><path d="M7 18h1.8c.99 0 1.8-.81 1.8-1.8V12"/></svg>';
        
        if (isTrackingActive) {
            if (status === BookingStatus.EnRoute) {
                const providerLatLng = L.latLng(PROVIDER_START_LATLNG);
                
                // Generate a realistic road path
                const routePoints = generateSimulatedRoute(providerLatLng, farmCenter);

                // Provider Base Marker
                const providerBaseIcon = createIcon('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#14532d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>', [32, 32], 'bg-white border border-gray-200 rounded-full shadow-md p-1.5 text-gray-700');
                featureGroup.addLayer(L.marker(providerLatLng, { icon: providerBaseIcon }).bindTooltip("Provider's Base", { permanent: true, direction: 'top', offset: [0, -15] }));
                
                // Destination Marker (Pulsing)
                const destinationIcon = L.divIcon({
                    html: `<div class="relative flex items-center justify-center"><div class="w-4 h-4 bg-green-500 rounded-full animate-ping absolute opacity-75"></div><div class="w-4 h-4 bg-green-600 rounded-full border-2 border-white shadow-sm relative"></div></div>`,
                    className: 'bg-transparent',
                    iconSize: [24, 24],
                    iconAnchor: [12, 12]
                });
                featureGroup.addLayer(L.marker(farmCenter, { icon: destinationIcon }));

                // Drone/Vehicle Icon
                const droneEnrouteIcon = L.divIcon({
                    html: `<div class="drone-wrapper-for-rotation transition-transform duration-100 ease-linear"><div class="relative p-1.5 bg-white rounded-full shadow-lg border-2 border-blue-600 z-50 shadow-blue-500/20">${droneIconSvg}</div></div>`,
                    className: 'bg-transparent',
                    iconSize: [44, 44], iconAnchor: [22, 22],
                });
                droneMarkerRef.current = L.marker(providerLatLng, { icon: droneEnrouteIcon, zIndexOffset: 1000 });
                featureGroup.addLayer(droneMarkerRef.current);
                
                // Swiggy-style Polylines:
                // 1. Traveled Path (Gray, thinner)
                traveledPathRef.current = L.polyline([], { color: '#94a3b8', weight: 4, opacity: 0.6, lineCap: 'round', lineJoin: 'round' }).addTo(featureGroup);
                // 2. Remaining Path (Blue, thicker, solid) - Main navigation line
                remainingPathRef.current = L.polyline(routePoints, { color: '#2563eb', weight: 6, opacity: 1, lineCap: 'round', lineJoin: 'round' }).addTo(featureGroup);
                
                const routeSegments = routePoints.map((p, i) => i > 0 ? { start: routePoints[i-1], end: p, distance: p.distanceTo(routePoints[i-1]) } : null).filter(Boolean) as {start: LatLng, end: LatLng, distance: number}[];
                const totalRouteDistance = routeSegments.reduce((sum, s) => sum + s.distance, 0);

                const initialState = latestAnimationState.current[booking.id];
                let initialElapsed = 0;
                if (initialState && initialState.status === status) {
                    const timeSinceLastUpdate = Date.now() - initialState.lastUpdated;
                    const totalSimTime = PREPARATION_DURATION_MS + SIMULATION_DURATION_MS;
                    const restoredProgressTime = (initialState.progress / 100) * totalSimTime;
                    initialElapsed = Math.min(restoredProgressTime + timeSinceLastUpdate, totalSimTime);
                }

                const startTime = performance.now() - initialElapsed;

                const animate = (currentTime: number) => {
                    const elapsedTime = currentTime - startTime;
                    
                    if (elapsedTime < PREPARATION_DURATION_MS) {
                        setEnroutePhase('preparing');
                        const prepProgress = (elapsedTime / PREPARATION_DURATION_MS) * 100;
                        setProgress(prepProgress / 2);
                        setEta(Math.ceil((SIMULATION_DURATION_MS) / 1000 / 60));
                        map.fitBounds(featureGroup.getBounds(), { padding: [50, 50]});
                        
                    } else if (elapsedTime < PREPARATION_DURATION_MS + SIMULATION_DURATION_MS) {
                        setEnroutePhase('traveling');
                        const travelElapsedTime = elapsedTime - PREPARATION_DURATION_MS;
                        const progressRatio = Math.min(travelElapsedTime / SIMULATION_DURATION_MS, 1);
                        setProgress(50 + (progressRatio * 50));

                        const distanceTravelled = totalRouteDistance * progressRatio;
                        let cumulativeDistance = 0, currentLatLng = providerLatLng;
                        let segmentIndex = 0;

                        for (let i = 0; i < routeSegments.length; i++) {
                            const segment = routeSegments[i];
                            if (cumulativeDistance + segment.distance >= distanceTravelled) {
                                const segmentProgress = (distanceTravelled - cumulativeDistance) / segment.distance;
                                currentLatLng = L.latLng(segment.start.lat + (segment.end.lat - segment.start.lat) * segmentProgress, segment.start.lng + (segment.end.lng - segment.start.lng) * segmentProgress);
                                segmentIndex = i;
                                
                                if (segment.distance > 0.1) {
                                    bearingRef.current = calculateBearing(segment.start, segment.end);
                                }
                                break;
                            }
                            cumulativeDistance += segment.distance;
                        }

                        droneMarkerRef.current?.setLatLng(currentLatLng);
                        
                        // Update Paths dynamically
                        if (remainingPathRef.current && traveledPathRef.current) {
                            const remainingPoints = [currentLatLng, ...routePoints.slice(segmentIndex + 1)];
                            remainingPathRef.current.setLatLngs(remainingPoints);
                            
                            const traveledPoints = [...routePoints.slice(0, segmentIndex + 1), currentLatLng];
                            traveledPathRef.current.setLatLngs(traveledPoints);
                        }

                        // Camera Logic: Zoom in and follow closer during travel
                        map.setView(currentLatLng, 16, { animate: true, duration: 0.5 });
                        
                        const iconEl = droneMarkerRef.current?.getElement();
                        if (iconEl) {
                            const rotationWrapper = iconEl.querySelector('.drone-wrapper-for-rotation') as HTMLElement;
                            if (rotationWrapper) {
                                rotationWrapper.style.transform = `rotate(${bearingRef.current}deg)`;
                            }
                        }

                        const targetLocation = userLocationRef.current || farmCenter;
                        const distanceToTarget = currentLatLng.distanceTo(targetLocation);
                        setDistance(distanceToTarget / 1000);
                        
                        const averageSpeedMetersPerMs = totalRouteDistance / SIMULATION_DURATION_MS;
                        const etaMs = averageSpeedMetersPerMs > 0 ? distanceToTarget / averageSpeedMetersPerMs : 0;
                        setEta(Math.ceil(etaMs / 1000 / 60));
                        setBattery(100 - (progressRatio * 10));

                    } else {
                        setEnroutePhase('arrived');
                        setProgress(100); setEta(0); setDistance(0);
                        droneMarkerRef.current?.setLatLng(farmCenter);
                        remainingPathRef.current?.setLatLngs([]);
                        traveledPathRef.current?.setLatLngs(routePoints);
                        map.setView(farmCenter, 17, { animate: true });
                    }

                    const totalProgress = (elapsedTime / (PREPARATION_DURATION_MS + SIMULATION_DURATION_MS)) * 100;
                    if (currentTime - animationStateRef.current.lastUpdateTime > 1000) {
                        updateAnimationState(booking.id, { progress: Math.min(totalProgress, 100), lastUpdated: Date.now(), status: booking.status });
                        animationStateRef.current.lastUpdateTime = currentTime;
                    }
                    if (totalProgress < 100) {
                        animationFrameId.current = requestAnimationFrame(animate);
                    } else {
                        setEnroutePhase('arrived');
                        updateAnimationState(booking.id, { progress: 100, lastUpdated: Date.now(), status: booking.status });
                    }
                };
                
                animationFrameId.current = requestAnimationFrame(animate);

            } else if (isSprayingInProgress && mapArea && mapArea.length >= 3) {
                setIsSpraying(true);
                
                const bounds = L.latLngBounds(mapArea.map(p => [p.lat, p.lng]));
                const ne = bounds.getNorthEast();
                const sw = bounds.getSouthWest();

                const boundaryPath = mapArea.map(p => L.latLng(p.lat, p.lng));
                boundaryPath.push(boundaryPath[0]);

                const serpentineGridPath: LatLng[] = [];

                const heightInMeters = bounds.getNorthWest().distanceTo(bounds.getSouthWest());
                const widthInMeters = bounds.getSouthWest().distanceTo(bounds.getSouthEast());

                const sprayWidthSpec = provider.droneSpecs['Spray Width'] || '7';
                let sprayWidthInMeters = parseFloat(sprayWidthSpec.split('-')[0]);
                if (isNaN(sprayWidthInMeters) || sprayWidthInMeters <= 0) sprayWidthInMeters = 7;
                
                if (widthInMeters > heightInMeters) { // Vertical scan lines
                    const numLines = Math.max(2, Math.ceil(widthInMeters / sprayWidthInMeters));
                    const lngStep = (ne.lng - sw.lng) / (numLines - 1);
                    for (let i = 0; i < numLines; i++) {
                        const currentLng = sw.lng + lngStep * i;
                        const intersections = [];
                        for (let j = 0; j < mapArea.length; j++) {
                            const p1 = mapArea[j]; const p2 = mapArea[(j + 1) % mapArea.length];
                            if ((p1.lng <= currentLng && p2.lng > currentLng) || (p2.lng <= currentLng && p1.lng > currentLng)) {
                                const lat = p1.lat + (currentLng - p1.lng) * (p2.lat - p1.lat) / (p2.lng - p1.lng);
                                intersections.push(lat);
                            }
                        }
                        if (intersections.length >= 2) {
                            intersections.sort((a, b) => a - b);
                            const minLat = intersections[0]; const maxLat = intersections[intersections.length - 1];
                            if (i % 2 === 0) { serpentineGridPath.push(L.latLng(minLat, currentLng), L.latLng(maxLat, currentLng)); } 
                            else { serpentineGridPath.push(L.latLng(maxLat, currentLng), L.latLng(minLat, currentLng)); }
                        }
                    }
                } else { // Horizontal scan lines
                    const numLines = Math.max(2, Math.ceil(heightInMeters / sprayWidthInMeters));
                    const latStep = (ne.lat - sw.lat) / (numLines - 1);
                    for (let i = 0; i < numLines; i++) {
                        const currentLat = sw.lat + latStep * i;
                        const intersections = [];
                        for (let j = 0; j < mapArea.length; j++) {
                            const p1 = mapArea[j]; const p2 = mapArea[(j + 1) % mapArea.length];
                            if ((p1.lat <= currentLat && p2.lat > currentLat) || (p2.lat <= currentLat && p1.lat > currentLat)) {
                                const lng = p1.lng + (currentLat - p1.lat) * (p2.lng - p1.lng) / (p2.lat - p1.lat);
                                intersections.push(lng);
                            }
                        }
                        if (intersections.length >= 2) {
                            intersections.sort((a, b) => a - b);
                            const minLng = intersections[0]; const maxLng = intersections[intersections.length - 1];
                            if (i % 2 === 0) { serpentineGridPath.push(L.latLng(currentLat, minLng), L.latLng(currentLat, maxLng)); } 
                            else { serpentineGridPath.push(L.latLng(currentLat, maxLng), L.latLng(currentLat, minLng)); }
                        }
                    }
                }
                
                const gridPath: LatLng[] = [...boundaryPath, ...serpentineGridPath];
                const pathSegments = gridPath.map((p, i) => i > 0 ? { start: gridPath[i - 1], end: p, length: p.distanceTo(gridPath[i - 1]) } : null).filter(Boolean) as { start: LatLng, end: LatLng, length: number }[];
                const totalDistance = pathSegments.reduce((sum, s) => sum + s.length, 0);
                if(totalDistance === 0) return;

                L.polyline(gridPath, { color: 'rgba(255, 255, 255, 0.4)', weight: 3, dashArray: '4, 8' }).addTo(featureGroup);
                
                const particles = [
                    { anim: 'animate-sprinkle-left', delay: '0s', left: '40%' },
                    { anim: 'animate-sprinkle-center', delay: '0.15s', left: '50%' },
                    { anim: 'animate-sprinkle-right', delay: '0.3s', left: '60%' },
                    { anim: 'animate-sprinkle-left', delay: '0.45s', left: '45%' },
                    { anim: 'animate-sprinkle-right', delay: '0.6s', left: '55%' },
                ];
                const sprinkleEffect = `<div class="absolute -bottom-4 inset-x-0 h-10 pointer-events-none">${
                    particles.map(p => 
                        `<div class="absolute w-1 h-1 bg-lime-200/80 rounded-full ${p.anim}" style="left: ${p.left}; top: 50%; transform: translateX(-50%); animation-delay: ${p.delay};"></div>`
                    ).join('')
                }</div>`;

                const droneSprayingIcon = L.divIcon({
                    html: `<div class="drone-wrapper-for-rotation"><div class="relative p-1 bg-white rounded-full shadow-md">${droneIconSvg}${sprinkleEffect}</div></div>`,
                    className: 'bg-transparent',
                    iconSize: [44, 44], iconAnchor: [22, 22],
                });

                const totalDuration = totalDistance * SPRAYING_SPEED_MS_PER_METER;
                droneMarkerRef.current = L.marker(gridPath[0], { icon: droneSprayingIcon, zIndexOffset: 1000 });
                featureGroup.addLayer(droneMarkerRef.current);
                const sprayPathRef = L.polyline([], { color: '#a3e635', weight: 6, opacity: 0.6 }).addTo(featureGroup);

                const initialState = latestAnimationState.current[booking.id];
                let initialElapsed = 0;
                if (initialState && initialState.status === status) {
                    const timeSinceLastUpdate = Date.now() - initialState.lastUpdated;
                     if (initialState.progress < 100) { initialElapsed = Math.min(((initialState.progress / 100) * totalDuration) + timeSinceLastUpdate, totalDuration); } 
                     else { initialElapsed = totalDuration; }
                }
                const startTime = performance.now() - initialElapsed;
                
                const animateSpray = (currentTime: number) => {
                    const elapsedTime = currentTime - startTime;
                    const progressRatio = Math.min(elapsedTime / totalDuration, 1);
                    
                    setProgress(progressRatio * 100);
                    setBattery(90 - (progressRatio * 50));
                    setEta(Math.ceil((totalDuration - elapsedTime) / 1000 / 60));

                    const distanceCovered = totalDistance * progressRatio;
                    let cumulativeDistance = 0, currentLatLng = gridPath[0], currentSegment: typeof pathSegments[0] | null = null;
                    const pathPoints: LatLng[] = [gridPath[0]];
                    for (const segment of pathSegments) {
                        if (cumulativeDistance + segment.length >= distanceCovered) {
                            const segmentProgress = (distanceCovered - cumulativeDistance) / segment.length;
                            currentLatLng = L.latLng(segment.start.lat + (segment.end.lat - segment.start.lat) * segmentProgress, segment.start.lng + (segment.end.lng - segment.start.lng) * segmentProgress);
                            pathPoints.push(currentLatLng);
                            currentSegment = segment;
                            break;
                        }
                        cumulativeDistance += segment.length;
                        pathPoints.push(segment.end);
                    }
                    droneMarkerRef.current?.setLatLng(currentLatLng);
                    map.panTo(currentLatLng, { animate: false }); 
                    
                    if (currentSegment && currentSegment.length > 0.1) {
                        bearingRef.current = calculateBearing(currentSegment.start, currentSegment.end);
                    }
                    const iconEl = droneMarkerRef.current?.getElement();
                    if (iconEl) {
                        const rotationWrapper = iconEl.querySelector('.drone-wrapper-for-rotation') as HTMLElement;
                        if (rotationWrapper) {
                            if (rotationWrapper.style.transition !== 'transform 0.3s ease-out') {
                                rotationWrapper.style.transition = 'transform 0.3s ease-out';
                            }
                            rotationWrapper.style.transform = `rotate(${bearingRef.current}deg)`;
                        }
                    }

                    sprayPathRef.setLatLngs(pathPoints);

                    if (currentTime - animationStateRef.current.lastUpdateTime > 1000) {
                        updateAnimationState(booking.id, { progress: progressRatio * 100, lastUpdated: Date.now(), status: booking.status });
                        animationStateRef.current.lastUpdateTime = currentTime;
                    }
                    if (progressRatio < 1) {
                        animationFrameId.current = requestAnimationFrame(animateSpray);
                    } else {
                        setIsSprayAnimationComplete(true);
                        updateAnimationState(booking.id, { progress: 100, lastUpdated: Date.now(), status: booking.status });
                    }
                };
                animationFrameId.current = requestAnimationFrame(animateSpray);
            }
        } else {
            const bounds = featureGroup.getBounds();
            if (bounds.isValid()) {
                map.fitBounds(bounds, { padding: [70, 70], maxZoom: 18 });
            }
        }
        
        return () => {
            if (animationFrameId.current) {
                cancelAnimationFrame(animationFrameId.current);
                animationFrameId.current = null;
            }
        };
    }, [isMapReady, booking.id, status, memoizedMapArea, role, t, updateAnimationState, memoizedDroneSpecs]);

    const renderInfoPanel = () => {
        if (isSpraying && isSprayAnimationComplete) {
            return (
                 <div className="mt-4 p-4 bg-surface rounded-lg border text-center">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                        <CheckIcon className="w-10 h-10 text-green-600" />
                    </div>
                    <p className="font-bold text-xl text-textPrimary mt-3">{t('sprayingComplete')}</p>
                    <div className="flex items-center justify-center space-x-2 mt-2 text-gray-500 animate-pulse">
                       <ClockIcon className="w-5 h-5"/>
                       <span>{t('waitingForConfirmation')}</span>
                    </div>
                </div>
            )
        }
        if (isSpraying) {
             return (
                 <div className="mt-4 p-2 sm:p-4 bg-surface rounded-lg border">
                    <div className="flex justify-between items-baseline mb-1">
                        <p className="font-bold text-lg text-textPrimary">{t('sprayingInProgress')}</p>
                        <p className="font-semibold text-primary tabular-nums">{Math.round(progress)}% {t('Completed')}</p>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-3 mb-4">
                        <div 
                            className="bg-primary h-3 rounded-full" 
                            style={{ width: `${progress}%`, transition: 'width 300ms linear' }}>
                        </div>
                    </div>
                     <div className="grid grid-cols-3 divide-x divide-gray-200 text-center border-t pt-2 sm:pt-4">
                        <div className="flex justify-center items-center px-1 sm:px-2">
                            <BatteryDisplay percentage={battery} />
                        </div>
                        <div className="flex justify-center items-center space-x-1 sm:space-x-2 px-1 sm:px-2">
                            <RouteIcon className="w-5 h-5 text-primary" />
                            <div>
                                <p className="text-xs text-gray-600 uppercase font-semibold">Speed</p>
                                <p className="text-md font-bold text-textPrimary">5.5 m/s</p>
                            </div>
                        </div>
                        <div className="flex justify-center items-center space-x-1 sm:space-x-2 px-1 sm:px-2">
                            <ClockIcon className="w-5 h-5 text-primary" />
                            <div>
                                <p className="text-xs text-gray-600 uppercase font-semibold">Time Left</p>
                                <p className="text-md font-bold text-textPrimary">{eta} {t('min')}</p>
                            </div>
                        </div>
                    </div>
                </div>
            )
        }
        if (isEnroute) {
            return (
                <div className="mt-4 p-4 bg-surface rounded-lg border">
                    <EnrouteTimeline phase={enroutePhase} eta={eta} />
                </div>
            )
        }
        return null;
    }

    return (
        <div>
            <h4 className="text-md font-semibold text-textPrimary mb-2">
                {isTrackingActive ? t('liveTracking') : t('selectedFarmArea')}
            </h4>
            <div className="h-64 sm:h-80 rounded-lg overflow-hidden relative z-0 border border-slate-200 shadow-inner" ref={mapContainerRef}></div>
            <div className="transition-all duration-500">
                {renderInfoPanel()}
            </div>
        </div>
    );
};
