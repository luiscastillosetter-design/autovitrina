'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useAutoVitrina } from '@/lib/store';
import { Vehicle, MediaOrientation } from '@/types/autovitrina';
import { calculateFinanciautoQuote } from '@/lib/mediaOptimizer';
import { siteConfig } from '@/config/site';
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  AlertTriangle,
  MessageCircle,
  Calculator,
  Eye,
  MapPin,
  Gauge,
  Fuel,
  Settings2,
  X,
  Smartphone,
  Monitor,
  Play,
  BadgeCheck,
  Share2,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';

interface CatalogViewProps {
  referredSellerSlug?: string | null;
}

export default function CatalogView({ referredSellerSlug }: CatalogViewProps) {
  const {
    vehicles,
    sellers,
    incrementVehicleView,
    registerLeadAndBuildWhatsAppUrl,
    financiautoEnabled,
  } = useAutoVitrina();

  const [searchQuery, setSearchQuery] = useState('');
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [onlyFinanciauto, setOnlyFinanciauto] = useState(false);
  const [orientationFilter, setOrientationFilter] = useState<'all' | MediaOrientation>('all');
  const [selectedBrand, setSelectedBrand] = useState<string>('Todas');

  // Vehículo seleccionado para Ficha Detallada Estilo MercadoLibre Pro
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);

  // Calculadora interactiva Financiauto dentro de la ficha
  const [customDownPct, setCustomDownPct] = useState<number>(50);
  const [customMonths, setCustomMonths] = useState<number>(12);

  // Modal Interceptor de 1 Segundo para WhatsApp
  const [leadModalVehicle, setLeadModalVehicle] = useState<Vehicle | null>(null);
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [wantsFinanciauto, setWantsFinanciauto] = useState(true);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  // Cargar datos recordados del comprador para experiencia de 1 clic
  useEffect(() => {
    try {
      const savedBuyer = localStorage.getItem('autovitrina_buyer_profile');
      if (savedBuyer) {
        const parsed = JSON.parse(savedBuyer);
        if (parsed.name) setBuyerName(parsed.name);
        if (parsed.phone) setBuyerPhone(parsed.phone);
      }
    } catch {}
  }, []);

  const brands = useMemo(() => {
    const set = new Set<string>(['Todas']);
    vehicles.forEach((v) => set.add(v.brand));
    return Array.from(set);
  }, [vehicles]);

  const referredSeller = useMemo(() => {
    if (!referredSellerSlug) return null;
    return sellers.find(
      (s) => s.slug.toLowerCase() === referredSellerSlug.toLowerCase()
    );
  }, [referredSellerSlug, sellers]);

  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      if (v.status === 'vendido') return false;
      if (onlyVerified && !v.isVerified) return false;
      if (financiautoEnabled && onlyFinanciauto && !v.acceptsFinanciauto) return false;
      if (orientationFilter !== 'all' && v.primaryOrientation !== orientationFilter) {
        return false;
      }
      if (selectedBrand !== 'Todas' && v.brand !== selectedBrand) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = v.title.toLowerCase().includes(q);
        const matchBrand = v.brand.toLowerCase().includes(q);
        const matchModel = v.model.toLowerCase().includes(q);
        const matchYear = v.year.toString().includes(q);
        const matchLocation = v.location.toLowerCase().includes(q);
        return matchTitle || matchBrand || matchModel || matchYear || matchLocation;
      }
      return true;
    });
  }, [vehicles, financiautoEnabled, onlyVerified, onlyFinanciauto, orientationFilter, selectedBrand, searchQuery]);

  const handleOpenVehicleDetail = (vehicle: Vehicle) => {
    incrementVehicleView(vehicle.id);
    setSelectedVehicle(vehicle);
    setActiveMediaIndex(0);
    setCustomDownPct(siteConfig.defaultAgency.defaultDownPaymentPct);
    setCustomMonths(siteConfig.defaultAgency.maxInstallmentsMonths);
  };

  const handleOpenLeadInterceptor = (vehicle: Vehicle, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setLeadModalVehicle(vehicle);
    setWantsFinanciauto(financiautoEnabled && vehicle.acceptsFinanciauto);
  };

  const handleConfirmWhatsAppRedirect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadModalVehicle || !buyerName.trim() || !buyerPhone.trim()) return;

    try {
      localStorage.setItem(
        'autovitrina_buyer_profile',
        JSON.stringify({ name: buyerName.trim(), phone: buyerPhone.trim() })
      );
    } catch {}

    const waUrl = registerLeadAndBuildWhatsAppUrl({
      vehicle: leadModalVehicle,
      buyerName,
      buyerPhone,
      wantsFinanciauto,
      referredSellerSlug,
    });

    setLeadModalVehicle(null);
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleShareVehicle = (vehicle: Vehicle, e: React.MouseEvent) => {
    e.stopPropagation();
    const url = `${window.location.origin}/?car=${vehicle.id}${
      referredSellerSlug ? `&v=${referredSellerSlug}` : ''
    }`;
    navigator.clipboard.writeText(url);
    setCopiedLinkId(vehicle.id);
    setTimeout(() => setCopiedLinkId(null), 2500);
  };

  return (
    <div className="w-full min-h-screen bg-[#090d16] text-slate-100 pb-24 md:pb-16">
      {/* BANNER SUPERIOR DE VENDEDOR REFERIDO (SI EL CLIENTE ENTRÓ POR UN LINK DE VENDEDOR) */}
      {referredSeller && (
        <div className="w-full bg-gradient-to-r from-emerald-900/90 via-emerald-800/90 to-teal-900/90 border-b border-emerald-500/30 px-4 md:px-12 lg:px-16 py-2.5">
          <div className="w-full max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs md:text-sm">
            <div className="flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Vitrina Oficial atendida por tu asesor verificado:{' '}
                <strong className="text-white">{referredSeller.name}</strong>
              </span>
            </div>
            <span className="text-emerald-300 font-medium">
              Atención directa en 1 clic por WhatsApp
            </span>
          </div>
        </div>
      )}

      {/* HERO PANORÁMICO (PC PANTALLA COMPLETA + MÓVIL COMPACTO) */}
      <section className="w-full bg-gradient-to-b from-slate-900 via-[#0d1424] to-[#090d16] border-b border-slate-800/80 pt-5 pb-6 md:py-10 px-4 md:px-12 lg:px-16">
        <div className="w-full max-w-[1600px] mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span>CERO ESTAFAS DE MARKETPLACE • SERIALES E INTT AUDITADOS</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
                Compra tu usado con{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400">
                  Sello Verificado
                </span>{' '}
                {financiautoEnabled ? 'o fináncialo por cuotas seguras.' : 'al mejor precio de contado.'}
              </h1>
              <p className="text-slate-400 text-xs sm:text-sm md:text-base leading-relaxed">
                Catálogo ultraliviano optimizado para cualquier conexión móvil en Venezuela.
                Fotos reales en formato horizontal (PC) y vertical (Móvil), auditoría física de
                agencia{financiautoEnabled && (<> y planes con Reserva de Dominio vía <strong className="text-emerald-400">Financiauto</strong></>)}.
              </p>
            </div>

            {/* TARJETA RESUMEN DE GARANTÍA */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 lg:w-[460px] shrink-0">
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">Inventario Activo</p>
                <p className="text-xl md:text-2xl font-bold text-white mt-0.5">
                  {filteredVehicles.length} Autos
                </p>
                <p className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Listos en agencia
                </p>
              </div>
              <div className="bg-slate-900/90 border border-amber-500/20 rounded-2xl p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-amber-300/80">Sello Dorado</p>
                <p className="text-xl md:text-2xl font-bold text-amber-400 mt-0.5">100% Legal</p>
                <p className="text-[11px] text-slate-400 mt-1">Chasis y motor revisados</p>
              </div>
              {financiautoEnabled && (
              <div className="col-span-2 sm:col-span-1 bg-slate-900/90 border border-emerald-500/20 rounded-2xl p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-emerald-300/80">Financiauto</p>
                <p className="text-xl md:text-2xl font-bold text-emerald-400 mt-0.5">50% Inicial</p>
                <p className="text-[11px] text-slate-400 mt-1">Hasta 12 cuotas fijas</p>
              </div>
              )}
            </div>
          </div>

          {/* BARRA DE BÚSQUEDA Y FILTROS INTELIGENTES DUALES */}
          <div className="mt-6 bg-slate-900/95 border border-slate-800 rounded-2xl p-3 md:p-4 shadow-2xl">
            <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
              {/* Buscador instantáneo */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por marca, modelo, año o ciudad (ej. Corolla, Kavak, 2014)..."
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition"
                />
              </div>

              {/* Botones rápidos de filtro (Scroll horizontal en celular) */}
              <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1 lg:pb-0">
                <button
                  type="button"
                  onClick={() => setOnlyVerified(!onlyVerified)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition cursor-pointer ${
                    onlyVerified
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/20'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-amber-500/50'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Solo Sello Verificado</span>
                </button>

                {financiautoEnabled && (
                <button
                  type="button"
                  onClick={() => setOnlyFinanciauto(!onlyFinanciauto)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition cursor-pointer ${
                    onlyFinanciauto
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-lg shadow-emerald-500/20'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-emerald-500/50'
                  }`}
                >
                  <Calculator className="w-4 h-4" />
                  <span>Acepta Financiauto (Cuotas)</span>
                </button>
                )}

                {/* Selector de formato visual: Todos, Apaisado (PC 16:9) o Vertical (Móvil 9:16) */}
                <div className="flex items-center bg-slate-950 border border-slate-800 rounded-xl p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setOrientationFilter('all')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                      orientationFilter === 'all'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientationFilter('landscape')}
                    title="Formato Apaisado / Horizontal (Ideal Ordenador)"
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                      orientationFilter === 'landscape'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Apaisado</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientationFilter('portrait')}
                    title="Formato Vertical (Ideal Celular)"
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                      orientationFilter === 'portrait'
                        ? 'bg-purple-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Vertical</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Píldoras de Marcas */}
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pt-3 mt-3 border-t border-slate-800/80">
              <span className="text-[11px] text-slate-400 flex items-center gap-1 shrink-0 mr-1">
                <SlidersHorizontal className="w-3 h-3" /> Marca:
              </span>
              {brands.map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => setSelectedBrand(brand)}
                  className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    selectedBrand === brand
                      ? 'bg-white text-slate-950 font-bold'
                      : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-white'
                  }`}
                >
                  {brand}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CATÁLOGO PRINCIPAL: PANTALLA COMPLETA EN PC (w-full max-w-[1600px]) + APP FEED EN CELULAR */}
      <main className="w-full max-w-[1600px] mx-auto px-4 md:px-12 lg:px-16 pt-6 md:pt-10">
        {filteredVehicles.length === 0 ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-12 text-center max-w-xl mx-auto my-8">
            <Search className="w-10 h-10 text-slate-500 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-white">
              No encontramos vehículos con esos filtros
            </h3>
            <p className="text-sm text-slate-400 mt-1">
              Prueba desactivando algún filtro o buscando otra marca disponible en vitrina.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setOnlyVerified(false);
                setOnlyFinanciauto(false);
                setOrientationFilter('all');
                setSelectedBrand('Todas');
              }}
              className="mt-4 px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400 transition cursor-pointer"
            >
              Mostrar todo el inventario
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 md:gap-6">
            {filteredVehicles.map((vehicle) => {
              const coverMedia = vehicle.media[0];
              const isPortrait = vehicle.primaryOrientation === 'portrait';

              return (
                <article
                  key={vehicle.id}
                  onClick={() => handleOpenVehicleDetail(vehicle)}
                  className="group bg-slate-900/90 border border-slate-800/90 hover:border-amber-500/50 rounded-2xl overflow-hidden flex flex-col justify-between hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-amber-500/10 transition-all duration-300 ease-out cursor-pointer"
                >
                  <div>
                    {/* VISOR DE PORTADA INTELIGENTE (SOPORTA APAISADO 16:9 Y VERTICAL 9:16 SIN RECORTAR EL CARRO) */}
                    <div className="relative w-full h-56 sm:h-52 bg-slate-950 overflow-hidden flex items-center justify-center">
                      {coverMedia ? (
                        <>
                          {/* Fondo desenfocado elegante cuando la foto es vertical para llenar la tarjeta en PC */}
                          {isPortrait && (
                            <img
                              src={coverMedia.url}
                              alt=""
                              aria-hidden="true"
                              className="absolute inset-0 w-full h-full object-cover blur-xl opacity-35 scale-110"
                            />
                          )}
                          <img
                            src={coverMedia.url}
                            alt={vehicle.title}
                            loading="lazy"
                            className={`relative z-10 transition-transform duration-500 group-hover:scale-105 ${
                              isPortrait
                                ? 'h-full w-auto object-contain rounded-lg shadow-lg'
                                : 'w-full h-full object-cover'
                            }`}
                          />
                        </>
                      ) : (
                        <div className="text-slate-600 text-xs">Sin imagen</div>
                      )}

                      {/* Insignia Superior Izquierda: Sello de Verificación */}
                      <div className="absolute top-3 left-3 z-20 flex flex-wrap gap-1.5">
                        {vehicle.isVerified ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950 shadow-md">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            VERIFICADO
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-900/90 text-slate-300 border border-slate-700 backdrop-blur-md">
                            Consignación
                          </span>
                        )}

                        {vehicle.status === 'en_prueba' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500 text-white shadow-md animate-pulse">
                            EN TEST DRIVE
                          </span>
                        )}
                      </div>

                      {/* Insignia Superior Derecha: Orientación y Peso Ultraliviano */}
                      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-950/80 text-slate-300 border border-slate-800 backdrop-blur-md">
                          {isPortrait ? '📱 Vertical 9:16' : '🖥️ Apaisado 16:9'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleShareVehicle(vehicle, e)}
                          title="Copiar enlace directo del vehículo"
                          className="p-1.5 rounded-full bg-slate-950/80 text-slate-200 hover:bg-amber-400 hover:text-slate-950 border border-slate-800 transition cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Etiqueta de enlace copiado */}
                      {copiedLinkId === vehicle.id && (
                        <div className="absolute bottom-3 right-3 z-30 bg-emerald-500 text-slate-950 text-[11px] font-bold px-2.5 py-1 rounded-lg shadow-lg">
                          ¡Enlace copiado!
                        </div>
                      )}

                      {/* Contador de vistas y año */}
                      <div className="absolute bottom-2.5 left-3 z-20 flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md text-xs font-extrabold bg-slate-950/90 text-white border border-slate-800">
                          {vehicle.year}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-slate-950/80 text-slate-300">
                          <Eye className="w-3 h-3 text-amber-400" /> {vehicle.viewsCount}
                        </span>
                      </div>
                    </div>

                    {/* CUERPO DE LA TARJETA */}
                    <div className="p-4 space-y-3">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-base font-bold text-white group-hover:text-amber-400 transition line-clamp-1">
                            {vehicle.title}
                          </h2>
                        </div>
                        <p className="text-xs text-slate-400 flex items-center gap-1 mt-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className="truncate">{vehicle.location}</span>
                          <span className="text-slate-600">•</span>
                          <span className="text-slate-400 font-mono">Placa *{vehicle.plateLast4}</span>
                        </p>
                      </div>

                      {/* Precio de Contado vs Plan Financiauto */}
                      <div className="bg-slate-950/90 border border-slate-800/80 rounded-xl p-3 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-400">
                            Precio Contado
                          </p>
                          <p className="text-xl font-extrabold text-white">
                            ${vehicle.priceUsd.toLocaleString()}
                          </p>
                        </div>

                        {!financiautoEnabled ? null : vehicle.acceptsFinanciauto ? (
                          <div className="text-right border-l border-slate-800 pl-3">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                              <Sparkles className="w-3 h-3" /> Financiauto
                            </span>
                            <p className="text-xs font-bold text-emerald-300 mt-0.5">
                              Inicial ${(vehicle.minDownPaymentUsd || vehicle.priceUsd * 0.5).toLocaleString()}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              + ${vehicle.estimatedMonthlyUsd || 450}/mes
                            </p>
                          </div>
                        ) : (
                          <div className="text-right border-l border-slate-800 pl-3">
                            <span className="text-[10px] uppercase tracking-wider text-slate-500">
                              Modalidad
                            </span>
                            <p className="text-xs font-semibold text-slate-300 mt-0.5">
                              Solo Contado
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Especificaciones rápidas */}
                      <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-300 pt-1">
                        <div className="bg-slate-950/60 border border-slate-800/60 rounded-lg px-2 py-1.5 flex items-center gap-1.5">
                          <Gauge className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span className="truncate">{(vehicle.mileageKm / 1000).toFixed(0)}k km</span>
                        </div>
                        <div className="bg-slate-950/60 border border-slate-800/60 rounded-lg px-2 py-1.5 flex items-center gap-1.5">
                          <Settings2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                          <span className="truncate">{vehicle.transmission}</span>
                        </div>
                        <div className="bg-slate-950/60 border border-slate-800/60 rounded-lg px-2 py-1.5 flex items-center gap-1.5">
                          <Fuel className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="truncate">{vehicle.fuel}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* BOTONES DE ACCIÓN INFERIORES */}
                  <div className="px-4 pb-4 pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => handleOpenLeadInterceptor(vehicle, e)}
                      className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/15 transition cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4 fill-slate-950" />
                      <span>Me interesa (WhatsApp)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenVehicleDetail(vehicle)}
                      className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
                    >
                      Ficha
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* =====================================================================
          MODAL 1: FICHA DE PRODUCTO ESTILO MERCADOLIBRE PRO (PC & MÓVIL)
         ===================================================================== */}
      {selectedVehicle && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-[1400px] overflow-hidden shadow-2xl my-auto max-h-[94vh] flex flex-col">
            {/* Barra superior de la ficha */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 bg-slate-950 border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                {selectedVehicle.isVerified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-400 text-slate-950 shrink-0">
                    <ShieldCheck className="w-4 h-4" /> Sello Verificado
                  </span>
                )}
                <h3 className="text-sm sm:text-lg font-extrabold text-white truncate">
                  {selectedVehicle.title} ({selectedVehicle.year})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVehicle(null)}
                className="p-2 rounded-full bg-slate-800 hover:bg-rose-500 text-slate-300 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Contenido en 2 columnas amplias al estilo MercadoLibre Pro */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-4 sm:p-6 overflow-y-auto">
              {/* COLUMNA IZQUIERDA (7 COLUMNAS EN PC): VISOR MULTIMEDIA APAISADO / VERTICAL + AUDITORÍA */}
              <div className="lg:col-span-7 space-y-4">
                <div className="relative w-full bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden flex items-center justify-center min-h-[280px] sm:min-h-[420px]">
                  {selectedVehicle.media[activeMediaIndex] ? (
                    selectedVehicle.media[activeMediaIndex].type === 'video' ? (
                      <video
                        src={selectedVehicle.media[activeMediaIndex].url}
                        controls
                        playsInline
                        className={`max-h-[460px] ${
                          selectedVehicle.media[activeMediaIndex].orientation === 'portrait'
                            ? 'w-auto h-[440px]'
                            : 'w-full h-auto'
                        }`}
                      />
                    ) : (
                      <img
                        src={selectedVehicle.media[activeMediaIndex].url}
                        alt={selectedVehicle.title}
                        className={`max-h-[460px] object-contain ${
                          selectedVehicle.media[activeMediaIndex].orientation === 'portrait'
                            ? 'h-[430px] w-auto rounded-xl shadow-2xl'
                            : 'w-full h-auto'
                        }`}
                      />
                    )
                  ) : null}

                  <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg text-[11px] bg-slate-900/90 text-slate-300 border border-slate-700">
                    Peso optimizado WebP: {selectedVehicle.media[activeMediaIndex]?.sizeKb || 65} KB
                  </span>
                </div>

                {/* Miniaturas de galería */}
                {selectedVehicle.media.length > 1 && (
                  <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                    {selectedVehicle.media.map((med, idx) => (
                      <button
                        key={med.id}
                        type="button"
                        onClick={() => setActiveMediaIndex(idx)}
                        className={`relative w-20 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition cursor-pointer ${
                          activeMediaIndex === idx
                            ? 'border-amber-400 scale-105'
                            : 'border-slate-800 opacity-60 hover:opacity-100'
                        }`}
                      >
                        {med.type === 'video' ? (
                          <div className="w-full h-full bg-slate-800 flex items-center justify-center">
                            <Play className="w-5 h-5 text-amber-400" />
                          </div>
                        ) : (
                          <img src={med.url} alt="" className="w-full h-full object-cover" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {/* Certificado de Auditoría Física (Sello de Verificación) */}
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-amber-400" />
                      <h4 className="text-sm sm:text-base font-bold text-white">
                        Certificado Digital de Compra Segura (Anti-Clonación)
                      </h4>
                    </div>
                    <span className="text-xs font-mono text-slate-400">
                      Placa *{selectedVehicle.plateLast4}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="flex items-center gap-2 bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
                      {selectedVehicle.verificationChecklist.serialMotorVerified ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      <span>Serial de Motor sin remarcado</span>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
                      {selectedVehicle.verificationChecklist.serialChasisVerified ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      <span>Serial de Carrocería / Chasis original</span>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
                      {selectedVehicle.verificationChecklist.tituloOriginalVerified ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      <span>Título y firmantes verificados en agencia</span>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
                      {selectedVehicle.verificationChecklist.inttCleanVerified ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      <span>Estatus legal y tránsito sin bloqueos</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 bg-slate-900/60 p-3 rounded-xl border border-slate-800/80">
                    <strong className="text-amber-300">Nota del Perito:</strong>{' '}
                    {selectedVehicle.verificationChecklist.inspectorNotes}
                  </p>
                </div>
              </div>

              {/* COLUMNA DERECHA (5 COLUMNAS EN PC): COMPRA, SIMULADOR FINANCIAUTO Y WHATSAPP */}
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-4">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-xs uppercase tracking-wider text-slate-400">
                        Precio de Contado
                      </span>
                      <p className="text-3xl font-extrabold text-white mt-0.5">
                        ${selectedVehicle.priceUsd.toLocaleString()}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">$ USD · Divisa / USDT</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-slate-400">Asesor asignado:</span>
                      <p className="text-xs font-bold text-emerald-400">
                        {selectedVehicle.createdBySellerName}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-slate-800 pt-3">
                    {selectedVehicle.description}
                  </p>

                  {(selectedVehicle.airConditioning ||
                    (selectedVehicle.documents?.features?.length ?? 0) > 0) && (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedVehicle.airConditioning && (
                        <span className="text-[11px] px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                          ❄️ {selectedVehicle.airConditioning}
                        </span>
                      )}
                      {selectedVehicle.documents?.features?.map((f) => (
                        <span key={f} className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          {f}
                        </span>
                      ))}
                    </div>
                  )}

                  {selectedVehicle.documents &&
                    [
                      ['titulo', 'Título de Propiedad Original'],
                      ['experticia', 'Experticia de Seriales INTT'],
                      ['trimestres', 'Trimestres / Impuestos al día'],
                      ['rcv', 'RCV Vigente'],
                      ['llave', 'Llave Duplicada'],
                      ['manuales', 'Manuales'],
                    ].some(([k]) => selectedVehicle.documents?.[k as 'titulo']) && (
                      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3 space-y-1.5">
                        <p className="text-xs font-bold text-amber-300">Documentación disponible</p>
                        {[
                          ['titulo', 'Título de Propiedad Original'],
                          ['experticia', 'Experticia de Seriales INTT'],
                          ['trimestres', 'Trimestres / Impuestos al día'],
                          ['rcv', 'RCV Vigente'],
                          ['llave', 'Llave Duplicada'],
                          ['manuales', 'Manuales'],
                        ]
                          .filter(([k]) => selectedVehicle.documents?.[k as 'titulo'])
                          .map(([k, label]) => (
                            <div key={k} className="flex items-center gap-2 text-xs text-slate-200">
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              <span>{label}</span>
                            </div>
                          ))}
                        {selectedVehicle.documents?.legalNotes && (
                          <p className="text-[11px] text-slate-400 pt-1">
                            {selectedVehicle.documents.legalNotes}
                          </p>
                        )}
                      </div>
                    )}

                  {/* SIMULADOR INTERACTIVO DE CUOTAS FINANCIAUTO */}
                  {financiautoEnabled && selectedVehicle.acceptsFinanciauto && (
                    <div className="bg-gradient-to-b from-emerald-950/50 to-slate-900 border border-emerald-500/30 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-400 uppercase">
                          <Calculator className="w-4 h-4" /> Simulador de Cuotas Financiauto
                        </span>
                        <span className="text-[11px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-md font-semibold">
                          Reserva de Dominio
                        </span>
                      </div>

                      {(() => {
                        const sim = calculateFinanciautoQuote(
                          selectedVehicle.priceUsd,
                          customDownPct,
                          customMonths,
                          siteConfig.defaultAgency.monthlyInterestRatePct
                        );
                        return (
                          <>
                            <div className="grid grid-cols-2 gap-2.5 bg-slate-950/90 p-3 rounded-xl border border-slate-800">
                              <div>
                                <p className="text-[11px] text-slate-400">Inicial ({customDownPct}%)</p>
                                <p className="text-lg font-extrabold text-white">
                                  ${sim.downPaymentUsd.toLocaleString()}
                                </p>
                              </div>
                              <div className="border-l border-slate-800 pl-3">
                                <p className="text-[11px] text-slate-400">
                                  {customMonths} Cuotas Mensuales
                                </p>
                                <p className="text-lg font-extrabold text-emerald-400">
                                  ${sim.monthlyInstallmentUsd.toLocaleString()}/mes
                                </p>
                              </div>
                            </div>

                            <div className="space-y-2 text-xs">
                              <div className="flex justify-between">
                                <span className="text-slate-400">Porcentaje de Inicial:</span>
                                <span className="font-bold text-white">{customDownPct}%</span>
                              </div>
                              <input
                                type="range"
                                min={40}
                                max={70}
                                step={5}
                                value={customDownPct}
                                onChange={(e) => setCustomDownPct(Number(e.target.value))}
                                className="w-full accent-emerald-400 cursor-pointer"
                              />

                              <div className="flex justify-between pt-1">
                                <span className="text-slate-400">Plazo de pago:</span>
                                <div className="flex gap-1.5">
                                  {[6, 9, 12, 18].map((m) => (
                                    <button
                                      key={m}
                                      type="button"
                                      onClick={() => setCustomMonths(m)}
                                      className={`px-2 py-0.5 rounded text-xs font-bold cursor-pointer ${
                                        customMonths === m
                                          ? 'bg-emerald-500 text-slate-950'
                                          : 'bg-slate-800 text-slate-300'
                                      }`}
                                    >
                                      {m}m
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}

                  {/* BOTÓN PRINCIPAL DE WHATSAPP NATIVO */}
                  <button
                    type="button"
                    onClick={() => {
                      const v = selectedVehicle;
                      setSelectedVehicle(null);
                      handleOpenLeadInterceptor(v);
                    }}
                    className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/20 transition cursor-pointer"
                  >
                    <MessageCircle className="w-5 h-5 fill-slate-950" />
                    <span>Contactar Vendedor por WhatsApp Ahora</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: INTERCEPTOR ULTRALIVIANO DE 1 SEGUNDO (CAPTURA EL LEAD Y ABRE WHATSAPP)
         ===================================================================== */}
      {leadModalVehicle && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  <BadgeCheck className="w-4 h-4" /> Atención Directa de Agencia
                </span>
                <h3 className="text-lg font-extrabold text-white mt-0.5">
                  Abrir WhatsApp del Vendedor
                </h3>
                <p className="text-xs text-slate-400">
                  {leadModalVehicle.title} (${leadModalVehicle.priceUsd.toLocaleString()})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLeadModalVehicle(null)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmWhatsAppRedirect} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Tu Nombre y Apellido
                </label>
                <input
                  type="text"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Ej. Juan Pérez"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Tu WhatsApp / Teléfono
                </label>
                <input
                  type="tel"
                  required
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="Ej. 0414-1234567"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                />
              </div>

              {financiautoEnabled && leadModalVehicle.acceptsFinanciauto && (
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-950 border border-emerald-500/30 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wantsFinanciauto}
                    onChange={(e) => setWantsFinanciauto(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500"
                  />
                  <span className="text-xs text-slate-200">
                    Deseo información para pagarlo con <strong className="text-emerald-400">Financiauto</strong> (Inicial + Cuotas)
                  </span>
                </label>
              )}

              <button
                type="submit"
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm py-3 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 fill-slate-950" />
                <span>Continuar a WhatsApp</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
