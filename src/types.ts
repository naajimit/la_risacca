export interface OpeningHours {
  monday: string;
  tuesday: string;
  wednesday: string;
  thursday: string;
  friday: string;
  saturday: string;
  sunday: string;
}

export interface SiteSettings {
  restaurantName: string;
  address: string;
  phone: string;
  email: string;
  instagramUrl: string;
  facebookUrl: string;
  googleMapsUrl: string;
  cuisines: string[];
  averagePrice: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  introTitle: string;
  introBody: string;
  aboutTitle: string;
  aboutBody: string;
  aboutImage: string;
  reservationBannerTitle: string;
  reservationBannerSubtitle: string;
  openingHours: OpeningHours;
  openingHoursNote: string;
  seoTitle: string;
  seoDescription: string;
}

export interface MenuCategory {
  id: number;
  name: string;
  description: string;
  sortOrder: number;
  itemCount?: number;
}

export interface MenuItem {
  id: number;
  categoryId: number;
  categoryName?: string;
  name: string;
  description: string;
  price: number | null;
  imageUrl: string;
  isAvailable: boolean;
  isFeatured: boolean;
  sortOrder: number;
}

export interface GalleryImage {
  id: number;
  title: string;
  caption: string;
  imageUrl: string;
  category: string;
  sortOrder: number;
}

export type ReservationStatus = 'pending' | 'confirmed' | 'rejected';

export interface Reservation {
  id: number;
  bookingRef: string;
  name: string;
  phone: string;
  email: string;
  date: string;
  time: string;
  guests: number;
  specialRequests: string;
  status: ReservationStatus;
  adminNotes: string;
  emailSent: boolean;
  emailError?: string;
  createdAt: string;
  updatedAt?: string;
  guestNotified?: boolean;
}

export interface AdminStats {
  totalReservations: number;
  pendingReservations: number;
  confirmedReservations: number;
  totalGuestsConfirmed: number;
  menuItemsCount: number;
  unavailableItemsCount: number;
  categoriesCount: number;
  galleryCount: number;
  recentReservations: Reservation[];
}

export interface SmtpConfig {
  enabled: boolean;
  senderEmail: string;
  hasAppPassword: boolean;
  appPasswordReadable?: boolean;
  smtpHost: string;
  smtpPort: number;
  receiverEmail: string;
  updatedAt?: string;
  lastTestAt?: string;
  lastTestOk?: boolean | null;
  lastTestMessage?: string;
}
