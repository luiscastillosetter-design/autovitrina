export type MediaOrientation = 'landscape' | 'portrait';

export type VehicleStatus = 'disponible' | 'en_prueba' | 'reservado' | 'vendido';

export type UserRole = 'superadmin' | 'agency_admin' | 'seller';

export interface VehicleMedia {
  id: string;
  url: string;
  type: 'image' | 'video';
  orientation: MediaOrientation;
  sizeKb: number;
}

export interface VerificationChecklist {
  serialMotorVerified: boolean;
  serialChasisVerified: boolean;
  tituloOriginalVerified: boolean;
  inttCleanVerified: boolean;
  inspectorNotes: string;
  verifiedAt?: string;
}

export interface VehicleDocuments {
  titulo?: boolean;
  experticia?: boolean;
  trimestres?: boolean;
  rcv?: boolean;
  llave?: boolean;
  manuales?: boolean;
  legalNotes?: string;
  features?: string[];
  color?: string;
  plateFull?: string;
}

export interface Vehicle {
  id: string;
  agencyId: string;
  title: string;
  brand: string;
  model: string;
  year: number;
  priceUsd: number;
  mileageKm: number;
  transmission: 'Automatico' | 'Sincronico';
  fuel: 'Gasolina' | 'Diesel' | 'Hibrido' | 'Electrico';
  plateLast4: string;
  location: string;
  description: string;
  status: VehicleStatus;
  isVerified: boolean;
  verificationChecklist: VerificationChecklist;
  documents?: VehicleDocuments;
  airConditioning?: string;
  acceptsFinanciauto: boolean;
  minDownPaymentUsd?: number;
  estimatedMonthlyUsd?: number;
  primaryOrientation: MediaOrientation;
  media: VehicleMedia[];
  createdBySellerId: string;
  createdBySellerName: string;
  viewsCount: number;
  whatsappClicksCount: number;
  createdAt: string;
}

export interface SellerProfile {
  id: string;
  agencyId: string;
  name: string;
  slug: string;
  whatsappPhone: string;
  role: UserRole;
  active: boolean;
  leadsCount: number;
  pin?: string;
  pin_code?: string;
}

export interface TestDriveLog {
  id: string;
  vehicleId: string;
  vehicleTitle: string;
  sellerId: string;
  sellerName: string;
  clientName: string;
  clientCedula: string;
  clientPhone: string;
  departureTime: string;
  returnTime?: string;
  status: 'en_curso' | 'finalizado';
  notes?: string;
}

export interface LeadRecord {
  id: string;
  vehicleId: string;
  vehicleTitle: string;
  vehiclePriceUsd: number;
  buyerName: string;
  buyerPhone: string;
  wantsFinanciauto: boolean;
  assignedSellerId: string;
  assignedSellerName: string;
  aiTemperature: 'caliente' | 'tibio' | 'frio';
  status: 'nuevo' | 'en_seguimiento' | 'cita_agendada' | 'cerrado' | 'descartado';
  createdAt: string;
}

export interface AiReminder {
  id: string;
  sellerId: string;
  leadName: string;
  vehicleTitle: string;
  note: string;
  remindAt: string;
  completed: boolean;
}
