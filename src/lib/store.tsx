'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  Vehicle,
  SellerProfile,
  TestDriveLog,
  LeadRecord,
  AiReminder,
  VehicleStatus,
} from '@/types/autovitrina';
import { siteConfig } from '@/config/site';
import { calculateFinanciautoQuote } from '@/lib/mediaOptimizer';

const API_URL = '/api/autovitrina';
const OUTBOX_KEY = 'guipordi_autovitrina_outbox_v1';

interface OutboxItem {
  action: string;
  payload: Record<string, unknown>;
}

const readOutbox = (): OutboxItem[] => {
  try {
    return JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]');
  } catch {
    return [];
  }
};
const writeOutbox = (items: OutboxItem[]) => {
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(items));
  } catch {
    /* almacenamiento lleno: se ignora */
  }
};

const INITIAL_SELLERS: SellerProfile[] = [
  {
    id: 'seller-admin-01',
    agencyId: siteConfig.defaultAgency.id,
    name: 'Luis Castillo (Director / Admin)',
    slug: 'luis',
    whatsappPhone: '584120147392',
    role: 'agency_admin',
    active: true,
    leadsCount: 8,
  },
  {
    id: 'seller-02',
    agencyId: siteConfig.defaultAgency.id,
    name: 'Carlos Mendoza (Ejecutivo Senior)',
    slug: 'carlos',
    whatsappPhone: '584144826105',
    role: 'seller',
    active: true,
    leadsCount: 5,
  },
  {
    id: 'seller-03',
    agencyId: siteConfig.defaultAgency.id,
    name: 'Mariana Gómez (Asesora Comercial)',
    slug: 'mariana',
    whatsappPhone: '584243918274',
    role: 'seller',
    active: true,
    leadsCount: 4,
  },
];

const INITIAL_VEHICLES: Vehicle[] = [
  {
    id: 'veh-01',
    agencyId: siteConfig.defaultAgency.id,
    title: 'Toyota Corolla XEi 1.8 Automático',
    brand: 'Toyota',
    model: 'Corolla',
    year: 2014,
    priceUsd: 11800,
    mileageKm: 112000,
    transmission: 'Automatico',
    fuel: 'Gasolina',
    plateLast4: '482A',
    location: 'Guanare, Portuguesa',
    description:
      'Impecable estado general, aire acondicionado congelando, cauchos al 85%, mantenimiento al día con factura. Seriales e INTT 100% auditados por nuestra agencia.',
    status: 'disponible',
    isVerified: true,
    verificationChecklist: {
      serialMotorVerified: true,
      serialChasisVerified: true,
      tituloOriginalVerified: true,
      inttCleanVerified: true,
      inspectorNotes: 'Seriales intactos en pared de fuego y motor. Título 2-1 listo para firmar.',
      verifiedAt: '2026-11-05',
    },
    acceptsFinanciauto: true,
    minDownPaymentUsd: 5900,
    estimatedMonthlyUsd: 698,
    primaryOrientation: 'landscape',
    media: [
      {
        id: 'm-1',
        url: 'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&w=1000&q=80',
        type: 'image',
        orientation: 'landscape',
        sizeKb: 68,
      },
      {
        id: 'm-2',
        url: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1000&q=80',
        type: 'image',
        orientation: 'landscape',
        sizeKb: 64,
      },
    ],
    createdBySellerId: 'seller-02',
    createdBySellerName: 'Carlos Mendoza (Ejecutivo Senior)',
    viewsCount: 245,
    whatsappClicksCount: 19,
    createdAt: '2026-11-04T14:00:00Z',
  },
  {
    id: 'veh-02',
    agencyId: siteConfig.defaultAgency.id,
    title: 'Toyota Hilux Kavak 4x4 V6',
    brand: 'Toyota',
    model: 'Hilux Kavak',
    year: 2012,
    priceUsd: 18500,
    mileageKm: 148000,
    transmission: 'Automatico',
    fuel: 'Gasolina',
    plateLast4: '910B',
    location: 'Acarigua, Portuguesa',
    description:
      'Suspensión Old Man Emu, tapicería de cuero intacta, cero detalles de caja ni transfer. Disponible para entrega inmediata con Reserva de Dominio Financiauto.',
    status: 'disponible',
    isVerified: true,
    verificationChecklist: {
      serialMotorVerified: true,
      serialChasisVerified: true,
      tituloOriginalVerified: true,
      inttCleanVerified: true,
      inspectorNotes: 'Chasis verificado sin corrosión ni remarcado. Libre de multas.',
      verifiedAt: '2026-11-06',
    },
    acceptsFinanciauto: true,
    minDownPaymentUsd: 9250,
    estimatedMonthlyUsd: 1095,
    primaryOrientation: 'portrait',
    media: [
      {
        id: 'm-3',
        url: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=800&q=80',
        type: 'image',
        orientation: 'portrait',
        sizeKb: 72,
      },
    ],
    createdBySellerId: 'seller-admin-01',
    createdBySellerName: 'Luis Castillo (Director / Admin)',
    viewsCount: 390,
    whatsappClicksCount: 31,
    createdAt: '2026-11-05T10:30:00Z',
  },
  {
    id: 'veh-03',
    agencyId: siteConfig.defaultAgency.id,
    title: 'Chevrolet Aveo LT 1.6 4 Puertas',
    brand: 'Chevrolet',
    model: 'Aveo',
    year: 2011,
    priceUsd: 5800,
    mileageKm: 134000,
    transmission: 'Sincronico',
    fuel: 'Gasolina',
    plateLast4: '331C',
    location: 'Guanare, Portuguesa',
    description:
      'Ideal para uso diario o familiar. Motor recién empacado, batería nueva con garantía y excelente rendimiento de combustible.',
    status: 'en_prueba',
    isVerified: true,
    verificationChecklist: {
      serialMotorVerified: true,
      serialChasisVerified: true,
      tituloOriginalVerified: true,
      inttCleanVerified: true,
      inspectorNotes: 'Verificado en agencia. Único dueño.',
      verifiedAt: '2026-11-06',
    },
    acceptsFinanciauto: true,
    minDownPaymentUsd: 2900,
    estimatedMonthlyUsd: 343,
    primaryOrientation: 'landscape',
    media: [
      {
        id: 'm-4',
        url: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=1000&q=80',
        type: 'image',
        orientation: 'landscape',
        sizeKb: 59,
      },
    ],
    createdBySellerId: 'seller-03',
    createdBySellerName: 'Mariana Gómez (Asesora Comercial)',
    viewsCount: 420,
    whatsappClicksCount: 3,
    createdAt: '2026-11-02T09:15:00Z',
  },
  {
    id: 'veh-04',
    agencyId: siteConfig.defaultAgency.id,
    title: 'Ford Fiesta Power 1.6 Sincrónico',
    brand: 'Ford',
    model: 'Fiesta Power',
    year: 2009,
    priceUsd: 4600,
    mileageKm: 165000,
    transmission: 'Sincronico',
    fuel: 'Gasolina',
    plateLast4: '774D',
    location: 'Barinas / Guanare',
    description:
      'Vehículo en consignación recién ingresado. Aire funcionando, rines decorativos y papeles al día.',
    status: 'disponible',
    isVerified: false,
    verificationChecklist: {
      serialMotorVerified: true,
      serialChasisVerified: true,
      tituloOriginalVerified: false,
      inttCleanVerified: true,
      inspectorNotes: 'En espera de que el propietario consigne el título original en bóveda.',
    },
    acceptsFinanciauto: false,
    primaryOrientation: 'portrait',
    media: [
      {
        id: 'm-5',
        url: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
        type: 'image',
        orientation: 'portrait',
        sizeKb: 61,
      },
    ],
    createdBySellerId: 'seller-02',
    createdBySellerName: 'Carlos Mendoza (Ejecutivo Senior)',
    viewsCount: 510,
    whatsappClicksCount: 2,
    createdAt: '2026-11-01T16:40:00Z',
  },
];

const INITIAL_TEST_DRIVES: TestDriveLog[] = [
  {
    id: 'td-01',
    vehicleId: 'veh-03',
    vehicleTitle: 'Chevrolet Aveo LT 1.6 4 Puertas (Placa *331C)',
    sellerId: 'seller-03',
    sellerName: 'Mariana Gómez',
    clientName: 'José Gregorio Morales',
    clientCedula: 'V-16.482.910',
    clientPhone: '0414-3918264',
    departureTime: '2026-11-07 03:20 PM',
    status: 'en_curso',
    notes: 'Salió a vuelta de prueba por la Av. Los Pioneros con su mecánico de confianza.',
  },
];

const INITIAL_LEADS: LeadRecord[] = [
  {
    id: 'lead-01',
    vehicleId: 'veh-01',
    vehicleTitle: 'Toyota Corolla XEi 1.8 Automático (2014)',
    vehiclePriceUsd: 11800,
    buyerName: 'Juan Pérez',
    buyerPhone: '0412-8884422',
    wantsFinanciauto: true,
    assignedSellerId: 'seller-02',
    assignedSellerName: 'Carlos Mendoza',
    aiTemperature: 'caliente',
    status: 'en_seguimiento',
    createdAt: 'Hace 2 horas',
  },
  {
    id: 'lead-02',
    vehicleId: 'veh-02',
    vehicleTitle: 'Toyota Hilux Kavak 4x4 V6 (2012)',
    vehiclePriceUsd: 18500,
    buyerName: 'Agropecuaria Los Llanos (Sr. Ramón)',
    buyerPhone: '0414-3331100',
    wantsFinanciauto: false,
    assignedSellerId: 'seller-admin-01',
    assignedSellerName: 'Luis Castillo',
    aiTemperature: 'caliente',
    status: 'cita_agendada',
    createdAt: 'Hoy 10:15 AM',
  },
];

const INITIAL_REMINDERS: AiReminder[] = [
  {
    id: 'rem-01',
    sellerId: 'seller-02',
    leadName: 'Juan Pérez',
    vehicleTitle: 'Toyota Corolla 2014',
    note: 'Escribirle para confirmar si trae los $5.900 de inicial por Financiauto el martes a las 10:00 AM.',
    remindAt: 'Martes 10:00 AM',
    completed: false,
  },
];

interface AutoVitrinaContextType {
  vehicles: Vehicle[];
  sellers: SellerProfile[];
  activeSeller: SellerProfile;
  setActiveSellerById: (id: string) => void;
  testDrives: TestDriveLog[];
  leads: LeadRecord[];
  reminders: AiReminder[];
  pushNotifications: string[];
  financiautoEnabled: boolean;
  toggleFinanciautoAgency: (enabled: boolean) => void;
  setVehicleFinanciable: (vehicleId: string, financiable: boolean) => void;
  dismissPushNotification: (index: number) => void;
  addVehicle: (newVehicle: Omit<Vehicle, 'id' | 'viewsCount' | 'whatsappClicksCount' | 'createdAt' | 'minDownPaymentUsd' | 'estimatedMonthlyUsd'>) => { ok: boolean; error?: string };
  updateVehicleStatus: (vehicleId: string, status: VehicleStatus) => void;
  updateVehiclePrice: (vehicleId: string, priceUsd: number) => void;
  updateVehicleFull: (vehicleId: string, fields: Partial<Vehicle>) => void;
  deleteVehicle: (vehicleId: string) => void;
  addSeller: (data: { name: string; whatsappPhone: string; slug: string; pin: string }) => { ok: boolean; error?: string };
  updateSeller: (
    sellerId: string,
    data: { name: string; whatsappPhone: string; slug: string; pin?: string }
  ) => { ok: boolean; error?: string };
  deleteSeller: (sellerId: string) => void;
  incrementVehicleView: (vehicleId: string) => void;
  registerLeadAndBuildWhatsAppUrl: (params: {
    vehicle: Vehicle;
    buyerName: string;
    buyerPhone: string;
    wantsFinanciauto: boolean;
    referredSellerSlug?: string | null;
    financeDetail?: string;
  }) => string;
  startTestDrive: (data: {
    vehicleId: string;
    sellerId: string;
    clientName: string;
    clientCedula: string;
    clientPhone: string;
    notes: string;
  }) => void;
  finishTestDrive: (logId: string) => void;
  createAiReminderFromPrompt: (
    promptText: string,
    sellerId: string,
    parsed?: { leadName: string; vehicleTitle: string; remindAt: string; note: string }
  ) => AiReminder;
  toggleReminderCompleted: (reminderId: string) => void;
  generateAiSalesPitch: (vehicle: Vehicle, objectionType: string) => string;
}

const AutoVitrinaContext = createContext<AutoVitrinaContextType | undefined>(undefined);

const STORAGE_KEY = 'guipordi_autovitrina_state_v1';

export function AutoVitrinaProvider({ children }: { children: React.ReactNode }) {
  const [vehicles, setVehicles] = useState<Vehicle[]>(INITIAL_VEHICLES);
  const [sellers, setSellers] = useState<SellerProfile[]>(INITIAL_SELLERS);
  const [activeSeller, setActiveSeller] = useState<SellerProfile>(INITIAL_SELLERS[0]);
  const [testDrives, setTestDrives] = useState<TestDriveLog[]>(INITIAL_TEST_DRIVES);
  const [leads, setLeads] = useState<LeadRecord[]>(INITIAL_LEADS);
  const [reminders, setReminders] = useState<AiReminder[]>(INITIAL_REMINDERS);
  const [pushNotifications, setPushNotifications] = useState<string[]>([]);
  const [financiautoEnabled, setFinanciautoEnabled] = useState(true);
  const [hydrated, setHydrated] = useState(false);

  // 1. Hidratación Offline-First instantánea desde caché local
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.vehicles?.length) setVehicles(parsed.vehicles);
        if (parsed.sellers?.length) setSellers(parsed.sellers);
        if (parsed.testDrives) setTestDrives(parsed.testDrives);
        if (parsed.leads) setLeads(parsed.leads);
        if (parsed.reminders) setReminders(parsed.reminders);
        if (typeof parsed.financiautoEnabled === 'boolean') setFinanciautoEnabled(parsed.financiautoEnabled);
      }
    } catch (e) {
      console.error('Error leyendo caché Offline-First:', e);
    } finally {
      setHydrated(true);
    }
  }, []);

  // 1b. Sincronización híbrida: cola de escrituras pendientes (outbox) + lectura en vivo
  const flushing = useRef(false);

  const flushOutbox = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    try {
      let queue = readOutbox();
      while (queue.length > 0) {
        try {
          const res = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(queue[0]),
          });
          // 5xx / sin configurar: reintentar luego. 4xx: dato inválido, se descarta.
          if (res.status >= 500) break;
        } catch {
          break; // sin señal: se conserva la cola
        }
        queue = queue.slice(1);
        writeOutbox(queue);
      }
    } finally {
      flushing.current = false;
    }
  }, []);

  const syncRemote = useCallback(
    (action: string, payload: Record<string, unknown>) => {
      writeOutbox([...readOutbox(), { action, payload }]);
      void flushOutbox();
    },
    [flushOutbox]
  );

  const refreshFromServer = useCallback(async () => {
    await flushOutbox();
    if (readOutbox().length > 0) return; // no pisar cambios locales pendientes
    try {
      const res = await fetch(API_URL, { cache: 'no-store', credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.ok || !data.vehicles?.length) return; // BD vacía: se conservan datos semilla/caché
      setVehicles(data.vehicles);
      const ag = (data.agencies ?? []).find(
        (a: { id: string }) => a.id === siteConfig.defaultAgency.id
      ) ?? data.agencies?.[0];
      if (ag && typeof ag.financiautoEnabled === 'boolean') setFinanciautoEnabled(ag.financiautoEnabled);
      if (data.sellers?.length) setSellers(data.sellers);
      if (data.authenticated) {
        setTestDrives(data.testDrives ?? []);
        setLeads(data.leads ?? []);
        setReminders(data.reminders ?? []);
      }
    } catch {
      /* offline: la app sigue con la caché local */
    }
  }, [flushOutbox]);

  useEffect(() => {
    if (!hydrated) return;
    void refreshFromServer();
    const timer = setInterval(() => void refreshFromServer(), 20000);
    const onOnline = () => void refreshFromServer();
    window.addEventListener('online', onOnline);
    window.addEventListener('av-auth-changed', onOnline);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('av-auth-changed', onOnline);
    };
  }, [hydrated, refreshFromServer]);

  // 2. Guardado automático en caché local para resistencia ante cortes de Movilnet
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ vehicles, sellers, testDrives, leads, reminders, financiautoEnabled })
      );
    } catch (e) {
      console.error('Error guardando en caché local:', e);
    }
  }, [vehicles, sellers, testDrives, leads, reminders, financiautoEnabled, hydrated]);

  const triggerPushAlert = (message: string) => {
    setPushNotifications((prev) => [message, ...prev.slice(0, 3)]);
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification('AutoVitrina Push', { body: message });
      }
    }
  };

  const dismissPushNotification = (index: number) => {
    setPushNotifications((prev) => prev.filter((_, i) => i !== index));
  };

  const setActiveSellerById = (id: string) => {
    const found = sellers.find((s) => s.id === id);
    if (found) setActiveSeller(found);
  };

  const addVehicle = (
    newVehData: Omit<
      Vehicle,
      'id' | 'viewsCount' | 'whatsappClicksCount' | 'createdAt' | 'minDownPaymentUsd' | 'estimatedMonthlyUsd'
    >
  ): { ok: boolean; error?: string } => {
    const cleanPlate = newVehData.plateLast4.trim().toUpperCase();
    const duplicate = vehicles.find(
      (v) => v.plateLast4.toUpperCase() === cleanPlate && v.status !== 'vendido'
    );

    if (duplicate) {
      return {
        ok: false,
        error: `¡Alerta Anti-Duplicado! Ya existe en el inventario el vehículo "${duplicate.title}" con terminación de placa *${cleanPlate} subido por ${duplicate.createdBySellerName}.`,
      };
    }

    const quote = calculateFinanciautoQuote(
      newVehData.priceUsd,
      siteConfig.defaultAgency.defaultDownPaymentPct,
      siteConfig.defaultAgency.maxInstallmentsMonths,
      siteConfig.defaultAgency.monthlyInterestRatePct
    );

    const createdVehicle: Vehicle = {
      ...newVehData,
      id: `veh-${Date.now()}`,
      plateLast4: cleanPlate,
      minDownPaymentUsd: newVehData.acceptsFinanciauto ? quote.downPaymentUsd : undefined,
      estimatedMonthlyUsd: newVehData.acceptsFinanciauto ? quote.monthlyInstallmentUsd : undefined,
      viewsCount: 1,
      whatsappClicksCount: 0,
      createdAt: new Date().toISOString(),
    };

    setVehicles((prev) => [createdVehicle, ...prev]);
    triggerPushAlert(
      `🚗 Nuevo vehículo publicado: ${createdVehicle.title} ($${createdVehicle.priceUsd.toLocaleString()}) por ${createdVehicle.createdBySellerName}`
    );

    syncRemote('add_vehicle', { ...createdVehicle });

    return { ok: true };
  };

  const toggleFinanciautoAgency = (enabled: boolean) => {
    setFinanciautoEnabled(enabled);
    syncRemote('toggle_financiauto_agency', {
      agencyId: siteConfig.defaultAgency.id,
      enabled,
    });
  };

  const setVehicleFinanciable = (vehicleId: string, financiable: boolean) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        if (!financiable) {
          return { ...v, acceptsFinanciauto: false, minDownPaymentUsd: undefined, estimatedMonthlyUsd: undefined };
        }
        const q = calculateFinanciautoQuote(
          v.priceUsd,
          siteConfig.defaultAgency.defaultDownPaymentPct,
          siteConfig.defaultAgency.maxInstallmentsMonths,
          siteConfig.defaultAgency.monthlyInterestRatePct
        );
        return {
          ...v,
          acceptsFinanciauto: true,
          minDownPaymentUsd: q.downPaymentUsd,
          estimatedMonthlyUsd: q.monthlyInstallmentUsd,
        };
      })
    );
    const v = vehicles.find((x) => x.id === vehicleId);
    const q = v
      ? calculateFinanciautoQuote(
          v.priceUsd,
          siteConfig.defaultAgency.defaultDownPaymentPct,
          siteConfig.defaultAgency.maxInstallmentsMonths,
          siteConfig.defaultAgency.monthlyInterestRatePct
        )
      : null;
    syncRemote('update_vehicle', {
      id: vehicleId,
      fields: {
        acceptsFinanciauto: financiable,
        minDownPaymentUsd: financiable && q ? q.downPaymentUsd : null,
        estimatedMonthlyUsd: financiable && q ? q.monthlyInstallmentUsd : null,
      },
    });
  };

  const updateVehicleStatus = (vehicleId: string, status: VehicleStatus) => {
    setVehicles((prev) =>
      prev.map((v) => (v.id === vehicleId ? { ...v, status } : v))
    );
    syncRemote('update_vehicle', { id: vehicleId, fields: { status } });
  };

  const updateVehiclePrice = (vehicleId: string, priceUsd: number) => {
    if (!Number.isFinite(priceUsd) || priceUsd <= 0) return;
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        if (!v.acceptsFinanciauto) return { ...v, priceUsd };
        const q = calculateFinanciautoQuote(
          priceUsd,
          siteConfig.defaultAgency.defaultDownPaymentPct,
          siteConfig.defaultAgency.maxInstallmentsMonths,
          siteConfig.defaultAgency.monthlyInterestRatePct
        );
        return {
          ...v,
          priceUsd,
          minDownPaymentUsd: q.downPaymentUsd,
          estimatedMonthlyUsd: q.monthlyInstallmentUsd,
        };
      })
    );
    syncRemote('update_vehicle', { id: vehicleId, fields: { priceUsd } });
  };

  const updateVehicleFull = (vehicleId: string, fields: Partial<Vehicle>) => {
    const current = vehicles.find((v) => v.id === vehicleId);
    if (!current) return;
    const merged: Vehicle = { ...current, ...fields };
    if (merged.acceptsFinanciauto) {
      const q = calculateFinanciautoQuote(
        merged.priceUsd,
        siteConfig.defaultAgency.defaultDownPaymentPct,
        siteConfig.defaultAgency.maxInstallmentsMonths,
        siteConfig.defaultAgency.monthlyInterestRatePct
      );
      merged.minDownPaymentUsd = q.downPaymentUsd;
      merged.estimatedMonthlyUsd = q.monthlyInstallmentUsd;
    } else {
      merged.minDownPaymentUsd = undefined;
      merged.estimatedMonthlyUsd = undefined;
    }
    setVehicles((prev) => prev.map((v) => (v.id === vehicleId ? merged : v)));
    syncRemote('update_vehicle', {
      id: vehicleId,
      fields: {
        title: merged.title,
        brand: merged.brand,
        model: merged.model,
        year: merged.year,
        transmission: merged.transmission,
        fuel: merged.fuel,
        mileageKm: merged.mileageKm,
        plateLast4: merged.plateLast4,
        priceUsd: merged.priceUsd,
        status: merged.status,
        description: merged.description,
        isVerified: merged.isVerified,
        verificationChecklist: merged.verificationChecklist,
        documents: merged.documents ?? {},
        airConditioning: merged.airConditioning ?? null,
        acceptsFinanciauto: merged.acceptsFinanciauto,
        minDownPaymentUsd: merged.minDownPaymentUsd ?? null,
        estimatedMonthlyUsd: merged.estimatedMonthlyUsd ?? null,
        media: merged.media,
      },
    });
  };

  const deleteVehicle = (vehicleId: string) => {
    setVehicles((prev) => prev.filter((v) => v.id !== vehicleId));
    syncRemote('delete_vehicle', { id: vehicleId });
  };

  const addSeller = ({
    name,
    whatsappPhone,
    slug,
    pin,
  }: {
    name: string;
    whatsappPhone: string;
    slug: string;
    pin: string;
  }): { ok: boolean; error?: string } => {
    const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!name.trim() || !cleanSlug || !pin.trim()) {
      return { ok: false, error: 'Nombre, slug y PIN son obligatorios.' };
    }
    if (sellers.some((s) => s.slug.toLowerCase() === cleanSlug)) {
      return { ok: false, error: `El slug "${cleanSlug}" ya está en uso.` };
    }
    const seller: SellerProfile = {
      id: `seller-${Date.now()}`,
      agencyId: siteConfig.defaultAgency.id,
      name: name.trim(),
      slug: cleanSlug,
      whatsappPhone: whatsappPhone.replace(/\D/g, ''),
      role: 'seller',
      active: true,
      leadsCount: 0,
      pin: pin.trim(),
    };
    const { pin: _pin, ...publicSeller } = seller;
    void _pin;
    setSellers((prev) => [...prev, publicSeller]);
    syncRemote('add_seller', { ...seller });
    return { ok: true };
  };

  const updateSeller = (
    sellerId: string,
    data: { name: string; whatsappPhone: string; slug: string; pin?: string }
  ): { ok: boolean; error?: string } => {
    const cleanSlug = data.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!data.name.trim() || !cleanSlug) {
      return { ok: false, error: 'Nombre y slug son obligatorios.' };
    }
    if (sellers.some((s) => s.id !== sellerId && s.slug.toLowerCase() === cleanSlug)) {
      return { ok: false, error: `El slug "${cleanSlug}" ya está en uso.` };
    }
    const phone = data.whatsappPhone.replace(/\D/g, '');
    setSellers((prev) =>
      prev.map((s) =>
        s.id === sellerId
          ? { ...s, name: data.name.trim(), slug: cleanSlug, whatsappPhone: phone }
          : s
      )
    );
    syncRemote('update_seller', {
      id: sellerId,
      name: data.name.trim(),
      slug: cleanSlug,
      whatsappPhone: phone,
      ...(data.pin?.trim() ? { pin: data.pin.trim() } : {}),
    });
    return { ok: true };
  };

  const deleteSeller = (sellerId: string) => {
    setSellers((prev) => prev.filter((s) => s.id !== sellerId));
    setActiveSeller((cur) => (cur.id === sellerId ? INITIAL_SELLERS[0] : cur));
    syncRemote('delete_seller', { id: sellerId });
  };

  const incrementVehicleView = (vehicleId: string) => {
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === vehicleId ? { ...v, viewsCount: v.viewsCount + 1 } : v
      )
    );
    syncRemote('increment_view', { id: vehicleId });
  };

  const registerLeadAndBuildWhatsAppUrl = ({
    vehicle,
    buyerName,
    buyerPhone,
    wantsFinanciauto,
    referredSellerSlug,
    financeDetail,
  }: {
    vehicle: Vehicle;
    buyerName: string;
    buyerPhone: string;
    wantsFinanciauto: boolean;
    referredSellerSlug?: string | null;
    financeDetail?: string;
  }): string => {
    const targetSeller =
      (referredSellerSlug &&
        sellers.find((s) => s.slug.toLowerCase() === referredSellerSlug.toLowerCase())) ||
      sellers.find((s) => s.id === vehicle.createdBySellerId) ||
      sellers[0];

    const newLead: LeadRecord = {
      id: `lead-${Date.now()}`,
      vehicleId: vehicle.id,
      vehicleTitle: `${vehicle.title} (${vehicle.year})`,
      vehiclePriceUsd: vehicle.priceUsd,
      buyerName: buyerName.trim(),
      buyerPhone: buyerPhone.trim(),
      wantsFinanciauto,
      assignedSellerId: targetSeller.id,
      assignedSellerName: targetSeller.name,
      aiTemperature: wantsFinanciauto ? 'caliente' : 'tibio',
      status: 'nuevo',
      createdAt: 'Justo ahora',
    };

    setLeads((prev) => [newLead, ...prev]);
    syncRemote('add_lead', { ...newLead });
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === vehicle.id
          ? { ...v, whatsappClicksCount: v.whatsappClicksCount + 1 }
          : v
      )
    );

    triggerPushAlert(
      `🔔 ¡Nuevo Lead en vivo! ${buyerName} (${buyerPhone}) solicitó el ${vehicle.title}. Asignado a: ${targetSeller.name}`
    );

    const financeText =
      wantsFinanciauto && vehicle.acceptsFinanciauto
        ? financeDetail
          ? `\n💳 *Modalidad:* Me interesa financiarlo con *Financiauto*.\n📊 ${financeDetail}`
          : `\n💳 *Modalidad:* Me interesa financiarlo con *Financiauto* (Inicial aprox. $${(
              vehicle.minDownPaymentUsd || vehicle.priceUsd * 0.5
            ).toLocaleString()} y cuotas mensuales).`
        : `\n💵 *Modalidad:* Compra de contado / Negociación directa.`;

    const verifiedBadge = vehicle.isVerified
      ? '✅ (Certificado con Sello de Verificación)'
      : '';

    const message =
      `Hola *${targetSeller.name}*, vi este vehículo en *AutoVitrina* y me interesa agendar una visita segura:\n\n` +
      `🚗 *Vehículo:* ${vehicle.title} (${vehicle.year}) ${verifiedBadge}\n` +
      `🔢 *Ref. Placa:* *${vehicle.plateLast4}\n` +
      `💰 *Precio publicado:* $${vehicle.priceUsd.toLocaleString()}\n` +
      `👤 *Mi Nombre:* ${buyerName}\n` +
      `📱 *Mi Teléfono:* ${buyerPhone}` +
      financeText;

    const cleanSellerPhone = targetSeller.whatsappPhone.replace(/\D/g, '');
    return `https://wa.me/${cleanSellerPhone}?text=${encodeURIComponent(message)}`;
  };

  const startTestDrive = ({
    vehicleId,
    sellerId,
    clientName,
    clientCedula,
    clientPhone,
    notes,
  }: {
    vehicleId: string;
    sellerId: string;
    clientName: string;
    clientCedula: string;
    clientPhone: string;
    notes: string;
  }) => {
    const vehicle = vehicles.find((v) => v.id === vehicleId);
    const seller = sellers.find((s) => s.id === sellerId) || activeSeller;
    if (!vehicle) return;

    const newLog: TestDriveLog = {
      id: `td-${Date.now()}`,
      vehicleId: vehicle.id,
      vehicleTitle: `${vehicle.title} (Placa *${vehicle.plateLast4})`,
      sellerId: seller.id,
      sellerName: seller.name,
      clientName,
      clientCedula,
      clientPhone,
      departureTime: new Date().toLocaleTimeString('es-VE', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      status: 'en_curso',
      notes,
    };

    setTestDrives((prev) => [newLog, ...prev]);
    syncRemote('start_test_drive', { ...newLog });
    setVehicles((prev) =>
      prev.map((v) => (v.id === vehicle.id ? { ...v, status: 'en_prueba' } : v))
    );
    triggerPushAlert(
      `🚨 TESTIGO DE INVENTARIO: ${seller.name} sacó a prueba el ${vehicle.title} con el cliente ${clientName} (C.I. ${clientCedula}).`
    );
  };

  const finishTestDrive = (logId: string) => {
    const targetLog = testDrives.find((t) => t.id === logId);
    setTestDrives((prev) =>
      prev.map((t) =>
        t.id === logId
          ? {
              ...t,
              status: 'finalizado',
              returnTime: new Date().toLocaleTimeString('es-VE', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            }
          : t
      )
    );
    syncRemote('finish_test_drive', { id: logId });
    if (targetLog) {
      setVehicles((prev) =>
        prev.map((v) => (v.id === targetLog.vehicleId ? { ...v, status: 'disponible' } : v))
      );
      triggerPushAlert(`✅ Vehículo reintegrado a vitrina: ${targetLog.vehicleTitle}`);
    }
  };

  const createAiReminderFromPrompt = (
    promptText: string,
    sellerId: string,
    parsed?: { leadName: string; vehicleTitle: string; remindAt: string; note: string }
  ): AiReminder => {
    const lower = promptText.toLowerCase();
    let extractedTime = 'Mañana 10:00 AM';
    if (lower.includes('lunes')) extractedTime = 'Lunes 10:00 AM';
    else if (lower.includes('martes')) extractedTime = 'Martes 10:00 AM';
    else if (lower.includes('miercoles') || lower.includes('miércoles')) extractedTime = 'Miércoles 10:00 AM';
    else if (lower.includes('jueves')) extractedTime = 'Jueves 10:00 AM';
    else if (lower.includes('viernes')) extractedTime = 'Viernes 10:00 AM';
    else if (lower.includes('tarde') || lower.includes('3 pm')) extractedTime = 'Hoy 03:00 PM';

    const matchedVehicle =
      vehicles.find((v) => lower.includes(v.model.toLowerCase()) || lower.includes(v.brand.toLowerCase()))?.title ||
      'Seguimiento de Vehículo en Vitrina';

    const reminder: AiReminder = {
      id: `rem-${Date.now()}`,
      sellerId,
      leadName: parsed?.leadName || 'Recordatorio Inteligente IA',
      vehicleTitle: parsed?.vehicleTitle || matchedVehicle,
      note: parsed?.note || promptText.trim(),
      remindAt: parsed?.remindAt || extractedTime,
      completed: false,
    };

    setReminders((prev) => [reminder, ...prev]);
    syncRemote('add_reminder', { ...reminder });
    triggerPushAlert(
      `🤖 Copiloto IA agendó alerta Push para ${reminder.remindAt}: ${reminder.leadName} • ${reminder.vehicleTitle}`
    );
    return reminder;
  };

  const toggleReminderCompleted = (reminderId: string) => {
    const current = reminders.find((r) => r.id === reminderId);
    if (current) syncRemote('toggle_reminder', { id: reminderId, completed: !current.completed });
    setReminders((prev) =>
      prev.map((r) => (r.id === reminderId ? { ...r, completed: !r.completed } : r))
    );
  };

  const generateAiSalesPitch = (vehicle: Vehicle, objectionType: string): string => {
    const quote = calculateFinanciautoQuote(vehicle.priceUsd);
    if (objectionType === 'precio_minimo') {
      return `¡Hola! Entiendo que busques la mejor inversión. Este *${vehicle.title} (${vehicle.year})* no es un carro de calle sin historial: cuenta con nuestro *Sello de Verificación Documental* (seriales de chasis/motor e INTT auditados en agencia). Si vienes hoy mismo a verlo en físico a nuestra sede en ${vehicle.location}, podemos sentarnos con la gerencia a evaluar una atención especial sobre los $${vehicle.priceUsd.toLocaleString()}. ¿Te queda mejor pasar hoy a las 3:00 PM o mañana a las 10:00 AM?`;
    }
    if (objectionType === 'financiamiento') {
      return `¡Excelente noticia! Este *${vehicle.title} (${vehicle.year})* aplica para entrega inmediata a través de nuestra plataforma aliada *Financiauto* bajo Reserva de Dominio legal. Solo necesitas una inicial de *$${quote.downPaymentUsd.toLocaleString()}* y el resto lo pagas en cómodas cuotas mensuales de *$${quote.monthlyInstallmentUsd.toLocaleString()}* sin descapitalizarte. ¿Quieres que te pre-apruebe el expediente hoy mismo?`;
    }
    return `¡Hola! Sí, el *${vehicle.title} (${vehicle.year})* (Placa *${vehicle.plateLast4}) está 100% disponible en nuestra vitrina física. Podemos recibir tu vehículo menor como parte de pago previa revisión técnica en nuestro concesionario, o financiar la diferencia con *Financiauto*. ¿A qué hora puedes acercarte hoy para hacerle la prueba de manejo segura?`;
  };

  return (
    <AutoVitrinaContext.Provider
      value={{
        vehicles,
        sellers,
        activeSeller,
        setActiveSellerById,
        testDrives,
        leads,
        reminders,
        pushNotifications,
        financiautoEnabled,
        toggleFinanciautoAgency,
        setVehicleFinanciable,
        dismissPushNotification,
        addVehicle,
        updateVehicleStatus,
        updateVehiclePrice,
        deleteVehicle,
        addSeller,
        updateSeller,
        updateVehicleFull,
        deleteSeller,
        incrementVehicleView,
        registerLeadAndBuildWhatsAppUrl,
        startTestDrive,
        finishTestDrive,
        createAiReminderFromPrompt,
        toggleReminderCompleted,
        generateAiSalesPitch,
      }}
    >
      {children}
    </AutoVitrinaContext.Provider>
  );
}

export function useAutoVitrina() {
  const context = useContext(AutoVitrinaContext);
  if (!context) {
    throw new Error('useAutoVitrina debe usarse dentro de un AutoVitrinaProvider');
  }
  return context;
}
