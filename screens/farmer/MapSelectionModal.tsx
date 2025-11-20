import React, { useEffect, useRef, useState } from 'react';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/Button';
import { LeafIcon, TrashIcon, CrosshairIcon } from '../../components/icons';

interface MapSelectionModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (area: { lat: number; lng: number }[], acres: number) => void;
    initialArea?: { lat: number; lng: number }[] | null;
}

// Declare MapLibre
declare const maplibregl: any;

const LAKKAVARAM_COORDS: [number, number] = [81.53, 16.855]; // [Lng, Lat]

// Satellite Style (Esri World Imagery)
const SATELLITE_STYLE = {
    version: 8,
    sources: {
        'esri-satellite': {
            type: 'raster',
            tiles: [
                'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
            ],
            tileSize: 256,
            attribution: '&copy; Esri'
        }
    },
    layers: [
        {
            id: 'esri-satellite-layer',
            type: 'raster',
            source: 'esri-satellite',
            minzoom: 0,
            maxzoom: 20
        }
    ]
};

// Helper to calculate Polygon Area (Spherical)
const calculateAcres = (coords: { lat: number; lng: number }[]) => {
    if (coords.length < 3) return 0;
    const earthRadius = 6378137; // meters
    let area = 0;

    for (let i = 0; i < coords.length; i++) {
        const j = (i + 1) % coords.length;
        const p1 = coords[i];
        const p2 = coords[j];
        const lat1 = p1.lat * Math.PI / 180;
        const lat2 = p2.lat * Math.PI / 180;
        const lng1 = p1.lng * Math.PI / 180;
        const lng2 = p2.lng * Math.PI / 180;
        area += (lng2 - lng1) * (2 + Math.sin(lat1) + Math.sin(lat2));
    }
    area = Math.abs(area * earthRadius * earthRadius / 2);
    return area / 4046.86; // Convert sq meters to acres
};

export const MapSelectionModal: React.FC<MapSelectionModalProps> = ({ isOpen, onClose, onSave, initialArea }) => {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<any>(null);
    const [points, setPoints] = useState<{ lat: number; lng: number }[]>([]);
    const [calculatedAcres, setCalculatedAcres] = useState<number | null>(null);
    const [isMapLoaded, setIsMapLoaded] = useState(false);

    // Initialize Map
    useEffect(() => {
        if (!isOpen || map.current || !mapContainer.current) return;

        const initialCenter = initialArea && initialArea.length > 0 
            ? [initialArea[0].lng, initialArea[0].lat] 
            : LAKKAVARAM_COORDS;

        map.current = new maplibregl.Map({
            container: mapContainer.current,
            style: SATELLITE_STYLE,
            center: initialCenter,
            zoom: 16,
            attributionControl: false
        });

        map.current.addControl(new maplibregl.NavigationControl(), 'top-right');

        const geolocate = new maplibregl.GeolocateControl({
            positionOptions: { enableHighAccuracy: true },
            trackUserLocation: true,
            showUserLocation: true
        });
        map.current.addControl(geolocate, 'top-right');

        map.current.on('load', () => {
            setIsMapLoaded(true);
            
            map.current.addSource('draw-source', {
                type: 'geojson',
                data: {
                    type: 'FeatureCollection',
                    features: []
                }
            });

            // Polygon Fill (Yellow)
            map.current.addLayer({
                id: 'polygon-fill',
                type: 'fill',
                source: 'draw-source',
                filter: ['==', '$type', 'Polygon'],
                paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.3 }
            });

            // Polygon Outline (Yellow)
            map.current.addLayer({
                id: 'polygon-outline',
                type: 'line',
                source: 'draw-source',
                filter: ['==', '$type', 'Polygon'],
                paint: { 'line-color': '#fbbf24', 'line-width': 2, 'line-dasharray': [2, 1] }
            });

            // Points (Vertices)
            map.current.addLayer({
                id: 'points',
                type: 'circle',
                source: 'draw-source',
                filter: ['==', '$type', 'Point'],
                paint: {
                    'circle-radius': 6,
                    'circle-color': '#ffffff',
                    'circle-stroke-color': '#f59e0b',
                    'circle-stroke-width': 2
                }
            });

            // Load initial points if editing
            if (initialArea && initialArea.length > 0) {
                setPoints(initialArea);
                // Fit bounds
                const bounds = new maplibregl.LngLatBounds();
                initialArea.forEach(p => bounds.extend([p.lng, p.lat]));
                map.current.fitBounds(bounds, { padding: 50 });
            } else {
                // Auto-locate if new
                geolocate.trigger();
            }
        });

        // Click to add points
        map.current.on('click', (e: any) => {
            const { lng, lat } = e.lngLat;
            setPoints(prev => [...prev, { lat, lng }]);
        });

        // Resize map when modal opens
        setTimeout(() => {
            map.current.resize();
        }, 200);

        return () => {
            if (map.current) {
                map.current.remove();
                map.current = null;
            }
            setIsMapLoaded(false);
        };
    }, [isOpen]);

    // Update Map Source when Points Change
    useEffect(() => {
        if (!map.current || !isMapLoaded) return;

        const features: any[] = points.map(p => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [p.lng, p.lat] }
        }));

        if (points.length >= 3) {
            const coords = points.map(p => [p.lng, p.lat]);
            coords.push(coords[0]); // Close loop
            features.push({
                type: 'Feature',
                geometry: { type: 'Polygon', coordinates: [coords] }
            });
            setCalculatedAcres(calculateAcres(points));
        } else {
            setCalculatedAcres(null);
        }

        const source = map.current.getSource('draw-source');
        if (source) {
            source.setData({
                type: 'FeatureCollection',
                features: features
            });
        }
    }, [points, isMapLoaded]);

    const handleClear = () => {
        setPoints([]);
        setCalculatedAcres(null);
    };

    const handleConfirm = () => {
        if (points.length >= 3 && calculatedAcres) {
            onSave(points, calculatedAcres);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Draw Your Farm Area"
            wrapperClassName="z-[60]"
            footer={
                <div className="w-full flex justify-between items-center">
                     <div className="text-lg font-bold text-textPrimary">
                        {calculatedAcres !== null ? (
                            <div className="flex items-center space-x-2 animate-fade-in text-accent">
                                <LeafIcon className="w-6 h-6" />
                                <span>{calculatedAcres.toFixed(2)} Acres</span>
                            </div>
                        ) : (
                            <div className="text-sm text-gray-500">Click map to add points</div>
                        )}
                    </div>
                    <Button onClick={handleConfirm} disabled={points.length < 3} variant="primary" className="bg-accent hover:bg-amber-600 text-white border-none">
                        Confirm Area
                    </Button>
                </div>
            }
        >
             <div className="space-y-4">
                 <div className="p-3 bg-amber-50 border-l-4 border-amber-400 text-amber-800 text-sm flex justify-between items-center rounded-r">
                    <p>Tap boundaries. Need 3+ points.</p>
                     <Button variant="danger" size="sm" onClick={handleClear} leftIcon={<TrashIcon className="w-4 h-4"/>}>
                        Clear
                    </Button>
                </div>
                <div className="relative h-[400px] w-full rounded-xl overflow-hidden border border-slate-200 shadow-inner bg-slate-100">
                    <div ref={mapContainer} className="absolute inset-0" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-50">
                        <CrosshairIcon className="w-6 h-6 text-white drop-shadow-md"/>
                    </div>
                </div>
            </div>
        </Modal>
    );
};