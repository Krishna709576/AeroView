
export type Role = 'farmer' | 'provider';

export enum PaymentMode {
  Cash = 'Cash',
  UPI = 'UPI',
}

export enum BookingStatus {
  Pending = 'Pending',
  Accepted = 'Accepted',
  EnRoute = 'En-route',
  InProgress = 'In Progress',
  Completed = 'Completed',
  Cancelled = 'Cancelled',
}

export interface User {
  id: string;
  name: string;
  phone: string;
  email: string;
  profilePicture?: string | null;
  role: 'farmer';
}

export interface Provider {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: 'provider';
  isVerified: boolean;
  droneModel: string;
  droneSpecs: Record<string, string>;
  upiName: string;
  upiId: string;
  qrCodeImage?: string | null;
}

export interface Booking {
  id: string;
  farmerId: string;
  providerId: string;
  acres: number;
  cost: number;
  paymentMode: PaymentMode;
  status: BookingStatus;
  bookingDate: string; // ISO string
  preferredSprayDate: string;
  sprayDate: string | null;
  media: { url: string; type: 'image' | 'video' | 'audio' }[];
  rating?: number;
  review?: string;
  mapArea?: { lat: number; lng: number }[] | null;
}

export interface Notification {
  id: string;
  farmerId: string;
  bookingId: string;
  message: string;
  timestamp: string;
  read: boolean;
}

export interface AnimationState {
  progress: number;
  lastUpdated: number;
  status: BookingStatus;
}
