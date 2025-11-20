import React, { useEffect, useRef } from 'react';
import { BookingStatus } from '../../types';

interface BookingMapDisplayProps {
    mapArea: { lat: number; lng: number }[];
    status: BookingStatus;
}

// Declare MapLibre
declare const maplibregl: any;

const SATELLITE_STYLE = {
    version: 8,
    sources: {
        'esri-satellite': {
            type: 'raster',
            tiles: [
                'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
            ],
            tileSize: 256,
            attribution: ''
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

export const BookingMapDisplay: React.FC<BookingMapDisplayProps> = ({ mapArea, status }) => {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<any>(null);

    useEffect(() => {
        if (map.current || !mapContainer.current || !mapArea || mapArea.length === 0) return;

        const centerLng = mapArea.reduce((sum, p) => sum + p.lng, 0) / mapArea.length;
        const centerLat = mapArea.reduce((sum, p) => sum + p.lat, 0) / mapArea.length;

        map.current = new maplibregl.Map({
            container: mapContainer.current,
            style: SATELLITE_STYLE,
            center: [centerLng, centerLat],
            zoom: 15,
            interactive: false, // Static display
            attributionControl: false
        });

        map.current.on('load', () => {
            const coords = mapArea.map(p => [p.lng, p.lat]);
            coords.push(coords[0]); // Close loop

            map.current.addSource('farm', {
                type: 'geojson',
                data: {
                    type: 'Feature',
                    geometry: { type: 'Polygon', coordinates: [coords] }
                }
            });

            // Yellow/Amber Fill
            map.current.addLayer({
                id: 'farm-fill',
                type: 'fill',
                source: 'farm',
                paint: {
                    'fill-color': '#f59e0b',
                    'fill-opacity': status === BookingStatus.Completed ? 0.5 : 0.3
                }
            });

            // Yellow Outline
            map.current.addLayer({
                id: 'farm-outline',
                type: 'line',
                source: 'farm',
                paint: {
                    'line-color': '#fbbf24',
                    'line-width': 3
                }
            });

            // Fit bounds
            const bounds = new maplibregl.LngLatBounds();
            coords.forEach((c: any) => bounds.extend(c));
            map.current.fitBounds(bounds, { padding: 40, animate: false });
        });

        // Resize triggers
        setTimeout(() => map.current?.resize(), 200);

        return () => {
             if(map.current) {
                 map.current.remove();
                 map.current = null;
             }
        };
    }, [mapArea, status]);

    return (
        <div>
            <h4 className="text-md font-semibold text-textPrimary mb-2">Selected Farm Area</h4>
            <div ref={mapContainer} className="h-48 w-full rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100 relative" />
        </div>
    );
};