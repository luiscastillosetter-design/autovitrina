'use client';

import React, { useState, useMemo } from 'react';
import { useAutoVitrina } from '@/lib/store';
import { Vehicle, VehicleStatus } from '@/types/autovitrina';
import EditVehicleModal from '@/components/EditVehicleModal';
import {
  ShieldAlert,
  TrendingDown,
  BarChart3,
  KeyRound,
  CheckCircle2,
  PlusCircle,
  Eye,
  MessageCircle,
  Users,
  DollarSign,
  Clock,
  AlertTriangle,
  ShieldCheck,
  CarFront,
} from 'lucide-react';

interface OwnerDashboardProps {
  onOpenPublishModal: () => void;
}

export default function OwnerDashboard({ onOpenPublishModal }: OwnerDashboardProps) {
  const {
    vehicles,
    sellers,
    testDrives,
    leads,
    startTestDrive,
    finishTestDrive,
    updateVehicleStatus,
    deleteVehicle,
    addSeller,
    deleteSeller,
    updateSeller,
    financiautoEnabled,
    toggleFinanciautoAgency,
    setVehicleFinanciable,
  } = useAutoVitrina();

  // Alta de vendedores reales
  const [newSellerName, setNewSellerName] = useState('');
  const [newSellerPhone, setNewSellerPhone] = useState('');
  const [newSellerSlug, setNewSellerSlug] = useState('');
  const [newSellerPin, setNewSellerPin] = useState('');
  const [sellerError, setSellerError] = useState('');

  const handleAddSeller = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addSeller({
      name: newSellerName,
      whatsappPhone: newSellerPhone,
      slug: newSellerSlug,
      pin: newSellerPin,
    });
    if (!res.ok) {
      setSellerError(res.error || 'No se pudo crear el vendedor.');
      return;
    }
    setSellerError('');
    setNewSellerName('');
    setNewSellerPhone('');
    setNewSellerSlug('');
    setNewSellerPin('');
  };

  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);

  // Edición de vendedores
  const [editingSellerId, setEditingSellerId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editPin, setEditPin] = useState('');
  const [editError, setEditError] = useState('');

  const startEditSeller = (s: { id: string; name: string; whatsappPhone: string; slug: string }) => {
    setEditingSellerId(s.id);
    setEditName(s.name);
    setEditPhone(s.whatsappPhone);
    setEditSlug(s.slug);
    setEditPin('');
    setEditError('');
  };

  const saveEditSeller = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSellerId) return;
    const res = updateSeller(editingSellerId, {
      name: editName,
      whatsappPhone: editPhone,
      slug: editSlug,
      pin: editPin,
    });
    if (!res.ok) {
      setEditError(res.error || 'No se pudo actualizar el vendedor.');
      return;
    }
    setEditingSellerId(null);
  };

  const handleDeleteVehicle = (id: string, title: string) => {
    if (window.confirm(`¿Eliminar "${title}" del inventario? Esta acción no se puede deshacer.`)) {
      deleteVehicle(id);
    }
  };

  const handleDeleteSeller = (id: string, name: string) => {
    if (window.confirm(`¿Eliminar al vendedor "${name}"?`)) deleteSeller(id);
  };

  // Estados para registrar nueva salida en el Testigo de Inventario
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    vehicles.find((v) => v.status === 'disponible')?.id || vehicles[0]?.id || ''
  );
  const [selectedSellerId, setSelectedSellerId] = useState<string>(sellers[0]?.id || '');
  const [clientName, setClientName] = useState('');
  const [clientCedula, setClientCedula] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [notes, setNotes] = useState('');

  // Métricas Globales del Dueño
  const kpis = useMemo(() => {
    const activeVehicles = vehicles.filter((v) => v.status !== 'vendido');
    const totalInventoryUsd = activeVehicles.reduce((acc, v) => acc + v.priceUsd, 0);
    const totalViews = vehicles.reduce((acc, v) => acc + v.viewsCount, 0);
    const totalClicks = vehicles.reduce((acc, v) => acc + v.whatsappClicksCount, 0);
    const activeTests = testDrives.filter((t) => t.status === 'en_curso').length;
    return {
      activeCount: activeVehicles.length,
      totalInventoryUsd,
      totalViews,
      totalClicks,
      activeTests,
    };
  }, [vehicles, testDrives]);

  const handleRegisterTestDrive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicleId || !clientName.trim() || !clientCedula.trim()) return;

    startTestDrive({
      vehicleId: selectedVehicleId,
      sellerId: selectedSellerId,
      clientName: clientName.trim(),
      clientCedula: clientCedula.trim(),
      clientPhone: clientPhone.trim() || 'S/N',
      notes: notes.trim() || 'Salida autorizada para prueba de manejo.',
    });

    setClientName('');
    setClientCedula('');
    setClientPhone('');
    setNotes('');
  };

  return (
    <div className="w-full min-h-screen bg-[#090d16] text-slate-100 pb-24 md:pb-16">
      {/* INTERRUPTOR MAESTRO FINANCIAUTO */}
      <section className="w-full px-4 md:px-12 lg:px-16 pt-4">
        <div className="w-full max-w-[1600px] mx-auto flex items-center justify-between gap-3 p-4 rounded-2xl border border-violet-500/40 bg-violet-950/20">
          <div>
            <p className="text-sm sm:text-base font-extrabold text-white">
              Módulo Financiauto (Créditos / Inversores):{' '}
              <span className={financiautoEnabled ? 'text-emerald-400' : 'text-rose-400'}>
                {financiautoEnabled ? 'ACTIVADO' : 'DESACTIVADO'}
              </span>
            </p>
            <p className="text-xs text-slate-400">
              Al desactivarlo, la vitrina muestra solo precio de contado y se oculta la pestaña Financiauto.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={financiautoEnabled}
            aria-label="Activar o desactivar Financiauto"
            onClick={() => toggleFinanciautoAgency(!financiautoEnabled)}
            className={`relative shrink-0 w-14 h-8 rounded-full transition cursor-pointer ${
              financiautoEnabled ? 'bg-emerald-500' : 'bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-6 h-6 rounded-full bg-white transition-transform ${
                financiautoEnabled ? 'translate-x-6' : ''
              }`}
            />
          </button>
        </div>
      </section>

      {/* CABECERA GERENCIAL DEL DUEÑO (PANTALLA COMPLETA EN PC) */}
      <section className="w-full bg-gradient-to-b from-slate-900 via-[#10192d] to-[#090d16] border-b border-slate-800/80 py-6 px-4 md:px-12 lg:px-16">
        <div className="w-full max-w-[1600px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold">
              <KeyRound className="w-4 h-4" />
              <span>TORRE DE CONTROL DEL DUEÑO • AUDITORÍA INTERNA Y PRECIOS</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Gerencia General y Control de Activos
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Supervisa quién saca vehículos a prueba, audita el rendimiento de tus vendedores y detecta carros sobrevalorados con datos reales.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenPublishModal}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm px-5 py-3 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition cursor-pointer shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Ingresar Nuevo Vehículo al Stock</span>
          </button>
        </div>

        {/* TARJETAS DE KPIS GERENCIALES */}
        <div className="w-full max-w-[1600px] mx-auto grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Valor en Vitrina</span>
              <DollarSign className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-xl sm:text-2xl font-extrabold text-white mt-1">
              ${kpis.totalInventoryUsd.toLocaleString()}
            </p>
            <p className="text-[11px] text-emerald-400 mt-1">
              {kpis.activeCount} vehículos disponibles
            </p>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Vistas del Catálogo</span>
              <Eye className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-xl sm:text-2xl font-extrabold text-white mt-1">
              {kpis.totalViews.toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Tráfico orgánico + estados</p>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Leads en WhatsApp</span>
              <MessageCircle className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-xl sm:text-2xl font-extrabold text-emerald-400 mt-1">
              {kpis.totalClicks} Prospectos
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Registrados en CRM interno</p>
          </div>

          <div className="bg-slate-900/90 border border-rose-500/30 rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-rose-300">
              <span>En la Calle (Test Drive)</span>
              <ShieldAlert className="w-4 h-4 text-rose-400" />
            </div>
            <p className="text-xl sm:text-2xl font-extrabold text-rose-400 mt-1">
              {kpis.activeTests} {kpis.activeTests === 1 ? 'Vehículo' : 'Vehículos'}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Monitoreo anti-uso indebido</p>
          </div>
        </div>
      </section>

      {/* CUERPO GERENCIAL EN 12 COLUMNAS (PANTALLA COMPLETA PC + MÓVIL APILADO) */}
      <main className="w-full max-w-[1600px] mx-auto px-4 md:px-12 lg:px-16 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* COLUMNA IZQUIERDA (5 COLUMNAS EN PC): TESTIGO DE INVENTARIO (SALIDAS A PRUEBA) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-slate-900/90 border border-rose-500/30 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-400" />
                <h2 className="text-base sm:text-lg font-extrabold text-white">
                  Testigo de Inventario (Control de Llaves)
                </h2>
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                Anti-Fuga
              </span>
            </div>

            <p className="text-xs text-slate-300">
              Ningún vehículo sale del galpón sin registrar la cédula del cliente y el vendedor responsable:
            </p>

            <form onSubmit={handleRegisterTestDrive} className="space-y-3 bg-slate-950 p-3.5 rounded-xl border border-slate-800">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Vehículo que sale a prueba
                </label>
                <select
                  value={selectedVehicleId}
                  onChange={(e) => setSelectedVehicleId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title} (Placa *{v.plateLast4}) - [{v.status.toUpperCase()}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Vendedor Responsable
                  </label>
                  <select
                    value={selectedSellerId}
                    onChange={(e) => setSelectedSellerId(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-white outline-none"
                  >
                    {sellers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Cédula del Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientCedula}
                    onChange={(e) => setClientCedula(e.target.value)}
                    placeholder="Ej. V-15.222.333"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Nombre del Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Ej. Roberto Sánchez"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Teléfono del Cliente
                  </label>
                  <input
                    type="text"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="Ej. 0414-1234567"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
              </div>

              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ruta o detalle (ej. Revisión en taller mecánico a 3 cuadras)..."
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none"
              />

              <button
                type="submit"
                className="w-full bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-xs py-2.5 rounded-xl transition cursor-pointer"
              >
                Autorizar Salida de Vehículo (Test Drive)
              </button>
            </form>

            {/* Bitácora de Salidas */}
            <div className="space-y-2.5 pt-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Bitácora de Movimientos Recientes
              </h3>
              {testDrives.map((log) => (
                <div
                  key={log.id}
                  className={`p-3.5 rounded-xl border ${
                    log.status === 'en_curso'
                      ? 'bg-rose-950/30 border-rose-500/40'
                      : 'bg-slate-950 border-slate-800 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-extrabold mb-1 ${
                          log.status === 'en_curso'
                            ? 'bg-rose-500 text-white animate-pulse'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {log.status === 'en_curso' ? '🚨 EN LA CALLE AHORA' : '✅ REINTEGRADO EN AGENCIA'}
                      </span>
                      <h4 className="text-xs font-bold text-white">{log.vehicleTitle}</h4>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Cliente: <strong>{log.clientName}</strong> ({log.clientCedula})
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Vendedor: {log.sellerName} • Salida: {log.departureTime}
                        {log.returnTime ? ` • Retorno: ${log.returnTime}` : ''}
                      </p>
                    </div>

                    {log.status === 'en_curso' && (
                      <button
                        type="button"
                        onClick={() => finishTestDrive(log.id)}
                        className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px] px-3 py-2 rounded-lg shrink-0 cursor-pointer"
                      >
                        Marcar Retorno
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* RENDIMIENTO DEL EQUIPO DE VENDEDORES */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-400" />
              <h2 className="text-base font-extrabold text-white">
                Efectividad por Vendedor
              </h2>
            </div>

            <div className="space-y-2.5">
              {sellers.map((s) => {
                const count = leads.filter((l) => l.assignedSellerId === s.id).length;
                return (
                  <div
                    key={s.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between"
                  >
                    {editingSellerId === s.id ? (
                      <form onSubmit={saveEditSeller} className="w-full space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input required value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Nombre" className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none" />
                          <input required type="tel" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} placeholder="WhatsApp" className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none" />
                          <input required value={editSlug} onChange={(e) => setEditSlug(e.target.value)} placeholder="Slug (?v=slug)" className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none" />
                          <input type="password" value={editPin} onChange={(e) => setEditPin(e.target.value)} placeholder="Nuevo PIN (vacío = no cambiar)" className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none" />
                        </div>
                        {editError && <p className="text-[11px] text-rose-400">{editError}</p>}
                        <div className="flex gap-2">
                          <button type="submit" className="flex-1 bg-emerald-500 text-slate-950 font-extrabold text-xs py-2 rounded-lg cursor-pointer">Guardar</button>
                          <button type="button" onClick={() => setEditingSellerId(null)} className="flex-1 bg-slate-800 text-white font-bold text-xs py-2 rounded-lg cursor-pointer">Cancelar</button>
                        </div>
                      </form>
                    ) : (
                    <>
                    <div>
                      <p className="text-xs font-bold text-white">{s.name}</p>
                      <p className="text-[11px] text-slate-400">
                        WhatsApp: +{s.whatsappPhone} • Link: ?v={s.slug}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        {count} Leads activos
                      </span>
                      <button
                        type="button"
                        onClick={() => startEditSeller(s)}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 cursor-pointer"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSeller(s.id, s.name)}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 cursor-pointer"
                      >
                        Eliminar
                      </button>
                    </div>
                    </>
                    )}
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleAddSeller}
              className="space-y-2.5 bg-slate-950 p-3.5 rounded-xl border border-slate-800"
            >
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Nuevo Vendedor
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={newSellerName}
                  onChange={(e) => setNewSellerName(e.target.value)}
                  placeholder="Nombre"
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  type="tel"
                  required
                  value={newSellerPhone}
                  onChange={(e) => setNewSellerPhone(e.target.value)}
                  placeholder="WhatsApp (ej. 584121234567)"
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  type="text"
                  required
                  value={newSellerSlug}
                  onChange={(e) => setNewSellerSlug(e.target.value)}
                  placeholder="Slug del enlace (?v=slug)"
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  type="password"
                  required
                  value={newSellerPin}
                  onChange={(e) => setNewSellerPin(e.target.value)}
                  placeholder="PIN personal"
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white outline-none"
                />
              </div>
              {sellerError && <p className="text-[11px] text-rose-400">{sellerError}</p>}
              <button
                type="submit"
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs py-2.5 rounded-xl transition cursor-pointer"
              >
                Crear Vendedor
              </button>
            </form>
          </div>
        </div>

        {/* COLUMNA DERECHA (7 COLUMNAS EN PC): TERMÓMETRO DE PRECIOS PARA NEGOCIAR CON CONSIGNATARIOS */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-white">
                    Termómetro de Precios vs. Interés Real (Evidencia para Consignatarios)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Muestra esta tabla al dueño del carro cuando tenga cientos de vistas y cero mensajes por pedir un precio fuera de mercado.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {vehicles.map((veh) => {
                const conversionRate =
                  veh.viewsCount > 0
                    ? ((veh.whatsappClicksCount / veh.viewsCount) * 100).toFixed(1)
                    : '0.0';
                const isOverpriced = veh.viewsCount >= 300 && veh.whatsappClicksCount <= 5;
                const suggestedPrice = Math.round(veh.priceUsd * 0.9);

                return (
                  <div
                    key={veh.id}
                    className={`p-4 rounded-2xl border transition ${
                      isOverpriced
                        ? 'bg-amber-950/20 border-amber-500/40'
                        : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={veh.media[0]?.url}
                          alt={veh.title}
                          className="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-900"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {veh.isVerified && (
                              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                            )}
                            <h3 className="text-sm font-extrabold text-white">
                              {veh.title} ({veh.year})
                            </h3>
                            <span className="text-xs font-mono text-slate-400">
                              *{veh.plateLast4}
                            </span>
                          </div>

                          <p className="text-sm font-extrabold text-emerald-400 mt-0.5">
                            Precio Actual: ${veh.priceUsd.toLocaleString()}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 mt-1">
                            <span className="flex items-center gap-1">
                              <Eye className="w-3.5 h-3.5 text-amber-400" />{' '}
                              <strong>{veh.viewsCount}</strong> vistas
                            </span>
                            <span className="flex items-center gap-1">
                              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />{' '}
                              <strong>{veh.whatsappClicksCount}</strong> clics WhatsApp
                            </span>
                            <span className="text-slate-400">
                              Conversión: <strong>{conversionRate}%</strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Selector de Estatus en Vivo */}
                      <div className="flex flex-col sm:items-end gap-2 shrink-0">
                        <select
                          value={veh.status}
                          onChange={(e) =>
                            updateVehicleStatus(veh.id, e.target.value as VehicleStatus)
                          }
                          className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-white outline-none cursor-pointer"
                        >
                          <option value="disponible">🟢 Disponible en Vitrina</option>
                          <option value="en_prueba">🚨 En Prueba (Test Drive)</option>
                          <option value="reservado">🟡 Reservado con Inicial</option>
                          <option value="vendido">🏁 Vendido (Ocultar de Vitrina)</option>
                        </select>
                        <div className="flex flex-wrap gap-2">
                        {financiautoEnabled && (
                          <button
                            type="button"
                            onClick={() => setVehicleFinanciable(veh.id, !veh.acceptsFinanciauto)}
                            className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                              veh.acceptsFinanciauto
                                ? 'bg-violet-500/20 text-violet-300 border-violet-500/40'
                                : 'bg-slate-800 text-slate-300 border-slate-600'
                            }`}
                          >
                            {veh.acceptsFinanciauto ? 'Financiable' : 'Solo Contado'}
                          </button>
                        )}
                          <button
                            type="button"
                            onClick={() => setEditingVehicle(veh)}
                            className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 cursor-pointer"
                          >
                            Editar Vehículo
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVehicle(veh.id, veh.title)}
                            className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 cursor-pointer"
                          >
                            Eliminar
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Alerta Inteligente de Sobreprecio */}
                    {isOverpriced ? (
                      <div className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-amber-300">
                          <TrendingDown className="w-4 h-4 shrink-0 text-amber-400" />
                          <span>
                            <strong>Diagnóstico IA: Sobrevalorado.</strong> Tiene alto tráfico ({veh.viewsCount} vistas) pero casi nadie escribe ({veh.whatsappClicksCount} contactos).
                          </span>
                        </div>
                        <span className="font-extrabold text-white bg-slate-900 px-2.5 py-1 rounded-lg border border-amber-500/40 shrink-0">
                          Sugerir ajuste a: ${suggestedPrice.toLocaleString()}
                        </span>
                      </div>
                    ) : (
                      <div className="mt-3 flex items-center gap-1.5 text-[11px] text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Precio competitivo con buena rotación de consultas.</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>
      {editingVehicle && (
        <EditVehicleModal
          key={editingVehicle.id}
          vehicle={editingVehicle}
          onClose={() => setEditingVehicle(null)}
        />
      )}
    </div>
  );
}
