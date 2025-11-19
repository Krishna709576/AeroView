
import React, { createContext, useContext, useState, ReactNode, useMemo, useCallback } from 'react';
import type { Booking, User, Provider, Notification, Role, AnimationState } from '../types';
import { BookingStatus as BookingStatusEnum } from '../types';
import { PRICE_PER_ACRE } from '../constants';

// ------------------------------------------------------------------
// MOCK DATA
// ------------------------------------------------------------------
const MOCK_FARMER: User = {
    id: 'farmer_123',
    email: 'farmer@demo.com',
    name: 'Ramesh Kumar',
    phone: '9876543210',
    role: 'farmer',
    profilePicture: null
};

const MOCK_PROVIDER: Provider = {
    id: 'provider_456',
    email: 'provider@demo.com',
    name: 'AeroSpray Services',
    phone: '9988776655',
    role: 'provider',
    isVerified: true,
    droneModel: 'AG-250',
    droneSpecs: {
        'Tank Capacity': '25 Liters',
        'Flight Time': '20-25 mins',
        'Spray Width': '6-8 meters',
        'Camera': '4K FPV Camera'
    },
    upiId: 'provider@upi',
    upiName: 'AeroSpray'
};

type BookingDefaults = { acres?: number };

interface AppDataContextType {
  currentUser: User | Provider;
  role: Role;
  farmer: User | null;
  provider: Provider;
  bookings: Booking[];
  providerAvailability: { available: boolean; reason: string };
  notifications: Notification[];
  animationState: Record<string, AnimationState>;
  isBookingModalOpen: boolean;
  bookingModalDefaults: BookingDefaults | null;
  activeDetailBooking: Booking | null;
  providerDashboardView: 'list' | 'calendar';
  voiceState: any;

  switchRole: () => void;
  setVoiceState: (state: any) => void;
  
  getFarmerById: (farmerId: string) => User | undefined;
  addBooking: (acres: number, paymentMode: any, preferredSprayDate: string, mapArea: { lat: number, lng: number }[] | null) => void;
  updateBookingStatus: (bookingId: string, status: BookingStatusEnum) => void;
  cancelBooking: (bookingId: string) => void;
  uploadMedia: (bookingId: string, file: File) => void;
  setProviderAvailability: (available: boolean, reason: string) => void;
  markNotificationsAsRead: () => void;
  clearNotifications: () => void;
  updateFarmerProfilePicture: (picture: string | null) => void;
  updateAnimationState: (bookingId: string, state: AnimationState) => void;
  rateBooking: (bookingId: string, rating: number, review: string) => void;
  updateProviderUpiDetails: (name: string, id: string) => void;
  updateProviderQrCode: (qrCode: string | null) => void;
  openBookingModal: (defaults?: BookingDefaults) => void;
  closeBookingModal: () => void;
  setActiveDetailBooking: (booking: Booking | null) => void;
  setProviderDashboardView: (view: 'list' | 'calendar') => void;
}

const AppDataContext = createContext<AppDataContextType | undefined>(undefined);

export const AppDataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [role, setRole] = useState<Role>('farmer');
  
  // Mock Data States
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [farmersCache, setFarmersCache] = useState<Record<string, User>>({ [MOCK_FARMER.id]: MOCK_FARMER });
  const [farmerProfile, setFarmerProfile] = useState<User>(MOCK_FARMER);
  const [providerProfile, setProviderProfile] = useState<Provider>(MOCK_PROVIDER);

  // UI States
  const [providerAvailability, setProviderAvailability] = useState({ available: true, reason: '' });
  const [animationState, setAnimationState] = useState<Record<string, AnimationState>>({});
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingModalDefaults, setBookingModalDefaults] = useState<BookingDefaults | null>(null);
  const [activeDetailBooking, setActiveDetailBooking] = useState<Booking | null>(null);
  const [providerDashboardView, setProviderDashboardView] = useState<'list' | 'calendar'>('list');
  const [voiceState, setVoiceState] = useState({ isListening: false, isAwake: false, error: null });

  const switchRole = useCallback(() => {
    setRole(prev => prev === 'farmer' ? 'provider' : 'farmer');
    // Reset view specific states if needed
    setActiveDetailBooking(null);
  }, []);

  const getFarmerById = useCallback((farmerId: string) => {
      return farmersCache[farmerId] || { ...MOCK_FARMER, id: farmerId, name: 'Unknown Farmer' };
  }, [farmersCache]);

  const addBooking = useCallback((acres: number, paymentMode: any, preferredSprayDate: string, mapArea: { lat: number, lng: number }[] | null) => {
    const newBooking: Booking = {
            id: 'booking_' + Date.now(),
            farmerId: farmerProfile.id,
            providerId: providerProfile.id,
            acres,
            cost: acres * PRICE_PER_ACRE,
            paymentMode,
            status: BookingStatusEnum.Pending,
            bookingDate: new Date().toISOString(),
            preferredSprayDate,
            sprayDate: null,
            media: [],
            mapArea: mapArea || null
    };
    setBookings(prev => [newBooking, ...prev]);
  }, [farmerProfile.id, providerProfile.id]);

  const updateBookingStatus = useCallback((bookingId: string, status: BookingStatusEnum) => {
     setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status } : b));
     
     // Add mock notification
     if (status === BookingStatusEnum.Accepted) {
         const notif: Notification = {
             id: Date.now().toString(),
             farmerId: MOCK_FARMER.id,
             bookingId,
             message: `Your booking #${bookingId.slice(-4)} has been accepted!`,
             timestamp: new Date().toISOString(),
             read: false
         };
         setNotifications(prev => [notif, ...prev]);
     }
  }, []);
  
  const cancelBooking = useCallback((bookingId: string) => {
    updateBookingStatus(bookingId, BookingStatusEnum.Cancelled);
  }, [updateBookingStatus]);
  
  const uploadMedia = useCallback((bookingId: string, file: File) => {
     const reader = new FileReader();
        reader.onload = (e) => {
            const dataUrl = e.target?.result as string;
            if (dataUrl) {
                 const type = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'audio';
                 setBookings(prev => prev.map(b => {
                     if (b.id === bookingId) {
                         return { ...b, media: [...b.media, { url: dataUrl, type }]};
                     }
                     return b;
                 }));
            }
        };
        reader.readAsDataURL(file);
  }, []);
  
  const updateFarmerProfilePicture = useCallback((picture: string | null) => {
    setFarmerProfile(prev => ({ ...prev, profilePicture: picture }));
    // Update cache as well if it's the current farmer
    setFarmersCache(prev => ({ ...prev, [farmerProfile.id]: { ...farmerProfile, profilePicture: picture } }));
  }, [farmerProfile]);
  
  const updateProviderUpiDetails = useCallback((name: string, id: string) => {
      setProviderProfile(prev => ({ ...prev, upiName: name, upiId: id }));
  }, []);

  const updateProviderQrCode = useCallback((qrCode: string | null) => {
      setProviderProfile(prev => ({ ...prev, qrCodeImage: qrCode }));
  }, []);

  const updateAnimationState = useCallback((bookingId: string, state: AnimationState) => setAnimationState(prev => ({ ...prev, [bookingId]: state })), []);
  const handleSetProviderAvailability = useCallback((available: boolean, reason: string) => setProviderAvailability({ available, reason }), []);
  
  const openBookingModal = useCallback((defaults?: BookingDefaults) => { setBookingModalDefaults(defaults || null); setIsBookingModalOpen(true); }, []);
  const closeBookingModal = useCallback(() => setIsBookingModalOpen(false), []);

  const rateBooking = useCallback((bookingId: string, rating: number, review: string) => {
      setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, rating, review } : b));
  }, []);

  const markNotificationsAsRead = useCallback(() => {
      setNotifications(prev => prev.map(n => ({...n, read: true})));
  }, []);

  const clearNotifications = useCallback(() => {
      setNotifications([]); 
  }, []);
  
  const currentUser = role === 'farmer' ? farmerProfile : providerProfile;

  const value = useMemo(() => ({
    currentUser, role, farmer: farmerProfile, provider: providerProfile, bookings, providerAvailability, notifications, animationState,
    isBookingModalOpen, bookingModalDefaults, activeDetailBooking, providerDashboardView, voiceState,
    switchRole, setVoiceState,
    getFarmerById, addBooking, updateBookingStatus, cancelBooking, uploadMedia, rateBooking, updateProviderUpiDetails,
    updateProviderQrCode, setProviderAvailability: handleSetProviderAvailability, markNotificationsAsRead,
    clearNotifications, updateFarmerProfilePicture, updateAnimationState,
    openBookingModal, closeBookingModal, setActiveDetailBooking, setProviderDashboardView,
  }), [
      currentUser, role, farmerProfile, providerProfile, bookings, providerAvailability, notifications, animationState,
      isBookingModalOpen, bookingModalDefaults, activeDetailBooking, providerDashboardView, voiceState,
      switchRole,
      getFarmerById, addBooking, updateBookingStatus, cancelBooking, uploadMedia, rateBooking, updateProviderUpiDetails,
      updateProviderQrCode, handleSetProviderAvailability, markNotificationsAsRead, clearNotifications, updateFarmerProfilePicture, updateAnimationState,
      openBookingModal, closeBookingModal, setActiveDetailBooking, providerDashboardView
  ]);

  return React.createElement(AppDataContext.Provider, { value: value as AppDataContextType }, children);
};

export const useAppData = () => {
  const context = useContext(AppDataContext);
  if (context === undefined) {
    throw new Error('useAppData must be used within an AppDataProvider');
  }
  return context;
};
