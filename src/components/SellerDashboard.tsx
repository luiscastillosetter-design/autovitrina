'use client';

import React, { useState, useMemo } from 'react';
import { useAutoVitrina } from '@/lib/store';
import { Vehicle } from '@/types/autovitrina';
import {
  Sparkles,
  Link2,
  Copy,
  Check,
  BellRing,
  MessageCircle,
  PlusCircle,
  Bot,
  Send,
  CheckCircle2,
  Flame,
  Clock,
  UserCheck,
  Car,
  ShieldCheck,
  Share2,
} from 'lucide-react';

interface SellerDashboardProps {
  onOpenPublishModal: () => void;
}

export default function SellerDashboard({ onOpenPublishModal }: SellerDashboardProps) {
  const {
    vehicles,
    sellers,
    activeSeller,
    setActiveSellerById,
    leads,
    reminders,
    createAiReminderFromPrompt,
    toggleReminderCompleted,
    generateAiSalesPitch,
  } = useAutoVitrina();

  // Estados para enlaces de referido
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Estados para Copiloto de IA (Eficacia Verbal)
  const [selectedPitchVehicleId, setSelectedPitchVehicleId] = useState<string>(
    vehicles[0]?.id || ''
  );
  const [objectionType, setObjectionType] = useState<string>('precio_minimo');
  const [copiedPitch, setCopiedPitch] = useState(false);

  // Estado para Agenda IA por comando de voz/texto
  const [aiPromptText, setAiPromptText] = useState('');
  const [reminderLoading, setReminderLoading] = useState(false);

  // Respuesta libre generada por IA (/api/ai)
  const [customQuestion, setCustomQuestion] = useState('');
  const [aiPitch, setAiPitch] = useState<string | null>(null);
  const [pitchLoading, setPitchLoading] = useState(false);

  // Filtrar leads y recordatorios del vendedor activo (o mostrar todos si es Admin)
  const sellerLeads = useMemo(() => {
    return leads.filter((l) => l.assignedSellerId === activeSeller.id);
  }, [leads, activeSeller.id]);

  const sellerReminders = useMemo(() => {
    return reminders.filter((r) => r.sellerId === activeSeller.id);
  }, [reminders, activeSeller.id]);

  const selectedVehicleForPitch: Vehicle | undefined = useMemo(() => {
    return vehicles.find((v) => v.id === selectedPitchVehicleId) || vehicles[0];
  }, [vehicles, selectedPitchVehicleId]);

  const generatedPitch = useMemo(() => {
    if (!selectedVehicleForPitch) return '';
    return generateAiSalesPitch(selectedVehicleForPitch, objectionType);
  }, [selectedVehicleForPitch, objectionType, generateAiSalesPitch]);

  const handleCopySellerLink = (vehicleId?: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://vitrinacars.com';
    const url = vehicleId
      ? `${origin}/?v=${activeSeller.slug}&car=${vehicleId}`
      : `${origin}/?v=${activeSeller.slug}`;

    navigator.clipboard.writeText(url);
    const key = vehicleId || 'global-link';
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = aiPromptText.trim();
    if (!text || reminderLoading) return;
    setReminderLoading(true);
    try {
      const res = await fetch('/api/ai', {
        credentials: 'include',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'parse_reminder',
          text,
          vehicleTitles: vehicles.map((v) => v.title),
          nowIso: new Date().toISOString(),
        }),
      });
      const data = await res.json();
      createAiReminderFromPrompt(text, activeSeller.id, data?.ok ? data.reminder : undefined);
    } catch {
      createAiReminderFromPrompt(text, activeSeller.id);
    } finally {
      setReminderLoading(false);
      setAiPromptText('');
    }
  };

  const handleGenerateAiPitch = async () => {
    if (!selectedVehicleForPitch || pitchLoading) return;
    const v = selectedVehicleForPitch;
    const question =
      customQuestion.trim() ||
      ({
        precio_minimo: '¿Cuánto es lo mínimo? En la calle vi uno más barato',
        financiamiento: 'No tengo todo de contado, ¿cómo funciona Financiauto?',
        parte_de_pago: '¿Reciben mi vehículo de menor valor como parte de pago?',
      } as Record<string, string>)[objectionType] ||
      '';
    setPitchLoading(true);
    try {
      const res = await fetch('/api/ai', {
        credentials: 'include',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'sales_pitch',
          question,
          vehicle: {
            title: v.title,
            year: v.year,
            priceUsd: v.priceUsd,
            location: v.location,
            plateLast4: v.plateLast4,
            isVerified: v.isVerified,
            acceptsFinanciauto: v.acceptsFinanciauto,
            minDownPaymentUsd: v.minDownPaymentUsd,
            estimatedMonthlyUsd: v.estimatedMonthlyUsd,
          },
        }),
      });
      const data = await res.json();
      setAiPitch(data?.ok && data.pitch ? data.pitch : generatedPitch);
    } catch {
      setAiPitch(generatedPitch);
    } finally {
      setPitchLoading(false);
    }
  };

  const shownPitch = aiPitch ?? generatedPitch;

  const handleCopyPitch = () => {
    if (!shownPitch) return;
    navigator.clipboard.writeText(shownPitch);
    setCopiedPitch(true);
    setTimeout(() => setCopiedPitch(false), 2500);
  };

  const handleOpenBuyerWhatsApp = (buyerPhone: string, buyerName: string, vehicleTitle: string) => {
    const cleanPhone = buyerPhone.replace(/\D/g, '');
    const formattedPhone = cleanPhone.startsWith('0')
      ? `58${cleanPhone.substring(1)}`
      : cleanPhone.startsWith('58')
      ? cleanPhone
      : `58${cleanPhone}`;

    const text = `¡Hola ${buyerName}! Te escribe *${activeSeller.name}* de la agencia sobre tu consulta en *AutoVitrina* por el *${vehicleTitle}*. ¿A qué hora te queda cómodo pasar a verlo hoy?`;
    window.open(
      `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <div className="w-full min-h-screen bg-[#090d16] text-slate-100 pb-24 md:pb-16">
      {/* CABECERA SUPERIOR DEL PANEL DEL VENDEDOR (PANTALLA COMPLETA EN PC) */}
      <section className="w-full bg-gradient-to-b from-slate-900 via-[#0e1628] to-[#090d16] border-b border-slate-800/80 py-6 px-4 md:px-12 lg:px-16">
        <div className="w-full max-w-[1600px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
              <UserCheck className="w-4 h-4" />
              <span>PANEL OPERATIVO DEL VENDEDOR • COPILOTO IA EN LA NUBE</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Hola, <span className="text-amber-400">{activeSeller.name}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Comparte tus enlaces únicos, atiende tus prospectos en WhatsApp y apóyate en la IA para cerrar más ventas.
            </p>
          </div>

          {/* Selector de Vendedor Activo (Para pruebas multi-usuario) + Botón Publicar Carro */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex items-center gap-2">
              <span className="text-xs text-slate-400">Cambiar perfil:</span>
              <select
                value={activeSeller.id}
                onChange={(e) => setActiveSellerById(e.target.value)}
                className="bg-transparent text-xs sm:text-sm font-bold text-white outline-none cursor-pointer"
              >
                {sellers.map((s) => (
                  <option key={s.id} value={s.id} className="bg-slate-900 text-white">
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onOpenPublishModal}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm px-4 py-2.5 rounded-xl flex items-center gap-2 shadow-lg shadow-amber-500/20 transition cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Subir Vehículo a Vitrina</span>
            </button>
          </div>
        </div>
      </section>

      {/* CONTENIDO PRINCIPAL EN GRID DE PANTALLA COMPLETA (PC 12 COLUMNAS / MÓVIL APILADO) */}
      <main className="w-full max-w-[1600px] mx-auto px-4 md:px-12 lg:px-16 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* COLUMNA IZQUIERDA (7 COLUMNAS EN PC): SEMÁFORO DE LEADS + ENLACES ÚNICOS DE VEHÍCULOS */}
        <div className="lg:col-span-7 space-y-6">
          {/* TARJETA 1: ENLACE GENERAL DE VITRINA DEL VENDEDOR */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950/40 border border-emerald-500/30 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <Link2 className="w-4 h-4" /> Tu Link Personalizado de Vitrina Completa
              </span>
              <p className="text-xs text-slate-300">
                Todo cliente que entre con tu enlace verá todo el catálogo de la agencia, pero el botón de WhatsApp te enviará los clientes directo a ti.
              </p>
              <p className="text-xs font-mono text-amber-300 bg-slate-950/90 px-3 py-1.5 rounded-lg border border-slate-800 inline-block mt-1">
                ?v={activeSeller.slug}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleCopySellerLink()}
              className="shrink-0 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs px-4 py-3 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/15 transition cursor-pointer"
            >
              {copiedId === 'global-link' ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>¡Link Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar Mi Link General</span>
                </>
              )}
            </button>
          </div>

          {/* TARJETA 2: SEMÁFORO DE LEADS CAPTURADOS EN WHATSAPP */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-amber-400" />
                <h2 className="text-base sm:text-lg font-extrabold text-white">
                  Mis Prospectos en Seguimiento ({sellerLeads.length})
                </h2>
              </div>
              <span className="text-xs text-slate-400">Capturados sin API de Meta</span>
            </div>

            {sellerLeads.length === 0 ? (
              <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-6 text-center text-xs text-slate-400">
                Aún no tienes leads registrados bajo este perfil. Comparte tu link único en tus estados de WhatsApp para empezar a recibir clientes.
              </div>
            ) : (
              <div className="space-y-3">
                {sellerLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white">{lead.buyerName}</span>
                        <span className="text-xs font-mono text-slate-400">{lead.buyerPhone}</span>
                        {lead.aiTemperature === 'caliente' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                            🔥 CALIENTE (PIDE FINANCIAUTO)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            ⚡ INTERESADO CONTADO
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-300">
                        Consultó por: <strong className="text-amber-300">{lead.vehicleTitle}</strong> ($
                        {lead.vehiclePriceUsd.toLocaleString()})
                      </p>
                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {lead.createdAt}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handleOpenBuyerWhatsApp(lead.buyerPhone, lead.buyerName, lead.vehicleTitle)
                      }
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs px-3.5 py-2.5 rounded-xl flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition"
                    >
                      <MessageCircle className="w-4 h-4 fill-slate-950" />
                      <span>Atender en WhatsApp</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* TARJETA 3: CATÁLOGO DE LINKS INDIVIDUALES POR VEHÍCULO */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Car className="w-5 h-5 text-blue-400" />
                <h2 className="text-base sm:text-lg font-extrabold text-white">
                  Inventario Asignado y Enlaces por Vehículo
                </h2>
              </div>
              <span className="text-xs text-slate-400">{vehicles.length} autos activos</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {vehicles.map((veh) => (
                <div
                  key={veh.id}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center gap-3"
                >
                  <img
                    src={veh.media[0]?.url}
                    alt={veh.title}
                    className="w-16 h-16 rounded-lg object-cover shrink-0 bg-slate-900"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      {veh.isVerified && (
                        <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      )}
                      <h3 className="text-xs font-bold text-white truncate">{veh.title}</h3>
                    </div>
                    <p className="text-xs font-extrabold text-emerald-400 mt-0.5">
                      ${veh.priceUsd.toLocaleString()} • <span className="text-slate-400 font-normal">Placa *{veh.plateLast4}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopySellerLink(veh.id)}
                      className="mt-1.5 w-full bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-semibold py-1 px-2.5 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      {copiedId === veh.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Copiado con tu firma</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5 text-amber-400" />
                          <span>Copiar link (?v={activeSeller.slug})</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* COLUMNA DERECHA (5 COLUMNAS EN PC): AGENDA PUSH CON IA + COPILOTO DE EFICACIA VERBAL */}
        <div className="lg:col-span-5 space-y-6">
          {/* TARJETA 4: AGENDA DE RECORDATORIOS CON IA Y NOTIFICACIONES PUSH */}
          <div className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BellRing className="w-5 h-5 text-amber-400" />
                <h2 className="text-base font-extrabold text-white">
                  Agenda Push Inteligente (Anti-Olvidos)
                </h2>
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                Notificación en App
              </span>
            </div>

            <p className="text-xs text-slate-300">
              Escríbele o díctale con el micrófono de tu teclado a la IA qué seguimiento debes hacer y te enviará una alerta Push directo al celular:
            </p>

            <form onSubmit={handleCreateReminder} className="space-y-2.5">
              <textarea
                rows={2}
                value={aiPromptText}
                onChange={(e) => setAiPromptText(e.target.value)}
                placeholder='Ej: "Me contactó Pedro por el Corolla, recuérdame escribirle el martes a las 10 am para confirmar su inicial"'
                className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl p-3 text-xs sm:text-sm text-white placeholder-slate-500 outline-none resize-none"
              />
              <button
                type="submit"
                disabled={reminderLoading}
                className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-60 disabled:cursor-wait text-slate-950 font-extrabold text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-amber-500/15 transition cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{reminderLoading ? 'La IA está analizando...' : 'Programar Recordatorio Push con IA'}</span>
              </button>
            </form>

            {/* Lista de recordatorios activos */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              {sellerReminders.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-2">
                  No tienes recordatorios pendientes.
                </p>
              ) : (
                sellerReminders.map((rem) => (
                  <div
                    key={rem.id}
                    onClick={() => toggleReminderCompleted(rem.id)}
                    className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition ${
                      rem.completed
                        ? 'bg-slate-950/40 border-slate-800/50 opacity-50 line-through'
                        : 'bg-slate-950 border-slate-800 hover:border-amber-500/40'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        rem.completed ? 'text-emerald-400' : 'text-slate-600'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-amber-400">
                          ⏰ {rem.remindAt}
                        </span>
                        <span className="text-[10px] text-slate-400 truncate">
                          {rem.vehicleTitle}
                        </span>
                      </div>
                      <p className="text-xs text-slate-200 mt-0.5">{rem.note}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* TARJETA 5: COPILOTO DE IA PARA CIERRE DE VENTAS (EFICACIA VERBAL) */}
          <div className="bg-slate-900/90 border border-blue-500/30 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-blue-400" />
                <h2 className="text-base font-extrabold text-white">
                  Copiloto IA de Cierre Comercial
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] text-blue-300 font-semibold">
                <Sparkles className="w-3.5 h-3.5" /> 0 KB Consumo Local
              </span>
            </div>

            <p className="text-xs text-slate-300">
              ¿Un comprador te puso una objeción por WhatsApp? Selecciona el vehículo y el caso para obtener el argumento exacto de cierre:
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  1. Vehículo consultado:
                </label>
                <select
                  value={selectedPitchVehicleId}
                  onChange={(e) => {
                    setSelectedPitchVehicleId(e.target.value);
                    setAiPitch(null);
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs sm:text-sm text-white outline-none"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title} ({v.year}) - ${v.priceUsd.toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  2. ¿Qué te preguntó el cliente en WhatsApp?
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  {[
                    { id: 'precio_minimo', label: '💰 "¿Cuánto es lo mínimo? En la calle vi uno más barato"' },
                    { id: 'financiamiento', label: '💳 "No tengo todo de contado, ¿cómo funciona Financiauto?"' },
                    { id: 'parte_de_pago', label: '🔄 "¿Reciben mi vehículo de menor valor como parte de pago?"' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setObjectionType(opt.id);
                        setAiPitch(null);
                        setCustomQuestion('');
                      }}
                      className={`text-left px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                        objectionType === opt.id
                          ? 'bg-blue-600/20 border-blue-400 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Campo libre: pregunta real del comprador */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  3. O pega aquí la pregunta real del comprador:
                </label>
                <textarea
                  rows={2}
                  value={customQuestion}
                  onChange={(e) => setCustomQuestion(e.target.value)}
                  placeholder='Ej: "¿Tiene algún detalle de motor? ¿Aceptan transferencia en bolívares?"'
                  className="w-full bg-slate-950 border border-slate-800 focus:border-blue-400 rounded-xl p-3 text-xs sm:text-sm text-white placeholder-slate-500 outline-none resize-none"
                />
                <button
                  type="button"
                  onClick={handleGenerateAiPitch}
                  disabled={pitchLoading}
                  className="mt-2 w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-60 disabled:cursor-wait text-white font-extrabold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{pitchLoading ? 'Generando respuesta...' : 'Generar Respuesta con IA'}</span>
                </button>
              </div>

              {/* Respuesta generada por la IA */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                  {pitchLoading ? 'La IA está redactando tu respuesta...' : shownPitch}
                </p>
                <button
                  type="button"
                  onClick={handleCopyPitch}
                  className="w-full bg-blue-500 hover:bg-blue-400 text-slate-950 font-extrabold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  {copiedPitch ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>¡Respuesta copiada para pegar en WhatsApp!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copiar Respuesta Persuasiva</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
