'use client';

import React, { useState, useEffect } from 'react';
import { useAutoVitrina } from '@/lib/store';
import CatalogView from '@/components/CatalogView';
import SellerDashboard from '@/components/SellerDashboard';
import OwnerDashboard from '@/components/OwnerDashboard';
import PublishVehicleModal from '@/components/PublishVehicleModal';
import FinanciautoSuite from '@/components/FinanciautoSuite';
import { siteConfig } from '@/config/site';
import {
  CarFront,
  UserCheck,
  KeyRound,
  PlusCircle,
  Bell,
  X,
  ShieldCheck,
  Lock,
  LogOut,
  Wallet,
  Eye,
  EyeOff,
} from 'lucide-react';

type ActiveTab = 'vitrina' | 'vendedor' | 'dueno' | 'financiauto';


export default function HomePage() {
  const { pushNotifications, dismissPushNotification, leads, testDrives, financiautoEnabled } =
    useAutoVitrina();

  const [activeTab, setActiveTab] = useState<ActiveTab>('vitrina');
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [referredSellerSlug, setReferredSellerSlug] = useState<string | null>(null);
  const [isAuth, setIsAuth] = useState(false);
  const [isPinOpen, setIsPinOpen] = useState(false);
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinLoading, setPinLoading] = useState(false);
  const [showPin, setShowPin] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const sellerParam = params.get('v');
      if (sellerParam) setReferredSellerSlug(sellerParam);
      fetch('/api/autovitrina?action=session', { cache: 'no-store', credentials: 'include' })
        .then((r) => r.json())
        .then((d) => setIsAuth(!!d?.authenticated))
        .catch(() => setIsAuth(false));
    }
  }, []);

  const grantAccess = () => {
    setIsAuth(true);
    setIsPinOpen(false);
    setPinValue('');
    setPinError('');
    window.dispatchEvent(new Event('av-auth-changed'));
  };

  const logout = () => {
    setIsAuth(false);
    setActiveTab('vitrina');
    setIsPublishOpen(false);
    void fetch('/api/autovitrina', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    }).catch(() => undefined);
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const pin = pinValue.trim();
    if (!pin) return;
    setPinLoading(true);
    setPinError('');
    try {
      const res = await fetch('/api/autovitrina', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_pin', payload: { pin } }),
      });
      if (res.ok) {
        grantAccess();
        return;
      }
      setPinError(res.status === 401 ? 'PIN incorrecto. Intenta de nuevo.' : 'No se pudo verificar el PIN.');
    } catch {
      setPinError('Sin conexión. Intenta de nuevo.');
    } finally {
      setPinLoading(false);
    }
  };

  const activeTestDrivesCount = testDrives.filter((t) => t.status === 'en_curso').length;

  return (
    <div className="w-full min-h-screen flex flex-col bg-[#090d16]">
      {/* =====================================================================
          NOTIFICACIONES PUSH NATIVAS FLOTANTES (EN VIVO PARA VENDEDOR Y DUEÑO)
         ===================================================================== */}
      {pushNotifications.length > 0 && (
        <div className="fixed top-16 right-4 z-50 max-w-sm w-full space-y-2 pointer-events-none">
          {pushNotifications.map((msg, idx) => (
            <div
              key={idx}
              className="pointer-events-auto bg-slate-900/95 border-2 border-amber-400 text-white rounded-2xl p-3.5 shadow-2xl flex items-start justify-between gap-3 backdrop-blur-md animate-bounce"
            >
              <div className="flex items-start gap-2.5">
                <Bell className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 block">
                    Notificación Push AutoVitrina
                  </span>
                  <p className="text-xs text-slate-100 mt-0.5">{msg}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismissPushNotification(idx)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* =====================================================================
          HEADER SUPERIOR PANORÁMICO (PC PANTALLA COMPLETA + MÓVIL COMPACTO)
         ===================================================================== */}
      <header className="sticky top-0 z-40 w-full bg-slate-950/90 backdrop-blur-md border-b border-slate-800/90 px-4 md:px-12 lg:px-16 h-16 flex items-center">
        <div className="w-full max-w-[1600px] mx-auto flex items-center justify-between gap-4">
          {/* Identidad de Marca */}
          <div
            onClick={() => setActiveTab('vitrina')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-amber-500/20">
              <CarFront className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-black tracking-tight text-white">
                  Auto<span className="text-amber-400">Vitrina</span>
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-emerald-400 border border-emerald-500/30">
                  <ShieldCheck className="w-3 h-3" /> {siteConfig.alias}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 hidden sm:block">
                {siteConfig.defaultAgency.name} • {siteConfig.developer}
              </p>
            </div>
          </div>

          {/* Pestañas de Navegación en Ordenador (PC) */}
          <nav className="hidden md:flex items-center gap-2 bg-slate-900 p-1.5 rounded-2xl border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('vitrina')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
                activeTab === 'vitrina'
                  ? 'bg-amber-400 text-slate-950 shadow-md'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <CarFront className="w-4 h-4" />
              <span>Vitrina Pública (Comprador)</span>
            </button>

            {isAuth && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('vendedor')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
                    activeTab === 'vendedor'
                      ? 'bg-emerald-500 text-slate-950 shadow-md'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Panel Vendedor + IA</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-950 text-emerald-400">
                    {leads.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('dueno')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
                    activeTab === 'dueno'
                      ? 'bg-blue-500 text-slate-950 shadow-md'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <KeyRound className="w-4 h-4" />
                  <span>Torre del Dueño</span>
                  {activeTestDrivesCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-500 text-white">
                      {activeTestDrivesCount}
                    </span>
                  )}
                </button>

                {financiautoEnabled && (
                <button
                  type="button"
                  onClick={() => setActiveTab('financiauto')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
                    activeTab === 'financiauto'
                      ? 'bg-violet-500 text-slate-950 shadow-md'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                  <span>Financiauto</span>
                </button>
                )}
              </>
            )}
          </nav>

          {/* Acciones derecha: Acceso Agencia / Publicar / Cerrar Sesión */}
          <div className="flex items-center gap-2">
            {isAuth ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsPublishOpen(true)}
                  className="hidden md:flex bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs px-3.5 py-2.5 rounded-xl items-center gap-1.5 shadow-lg shadow-amber-500/15 transition cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Publicar Auto</span>
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="text-slate-300 hover:text-white border border-slate-700 text-xs font-bold px-3 py-2.5 rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Cerrar Sesión</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setIsPinOpen(true)}
                className="text-slate-400 hover:text-amber-300 border border-slate-800 text-xs font-bold px-3 py-2.5 rounded-xl flex items-center gap-1.5 transition cursor-pointer"
              >
                <span>Acceso 🔒</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* =====================================================================
          VISTA ACTIVA (VITRINA / VENDEDOR / DUEÑO)
         ===================================================================== */}
      <div className="flex-1">
        {activeTab === 'vitrina' && (
          <CatalogView referredSellerSlug={referredSellerSlug} />
        )}
        {isAuth && activeTab === 'vendedor' && (
          <SellerDashboard onOpenPublishModal={() => setIsPublishOpen(true)} />
        )}
        {isAuth && activeTab === 'dueno' && (
          <OwnerDashboard onOpenPublishModal={() => setIsPublishOpen(true)} />
        )}
        {isAuth && financiautoEnabled && activeTab === 'financiauto' && <FinanciautoSuite />}
      </div>

      {/* =====================================================================
          BARRA INFERIOR NATIVA TIPO APP PARA CELULARES (md:hidden)
         ===================================================================== */}
      <nav
        className={`md:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-950/95 backdrop-blur-lg border-t border-slate-800 px-2 pt-1.5 pb-[env(safe-area-inset-bottom)] grid gap-1 ${
          isAuth ? (financiautoEnabled ? 'grid-cols-5' : 'grid-cols-4') : 'grid-cols-2'
        }`}
      >
        <button
          type="button"
          onClick={() => setActiveTab('vitrina')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
            activeTab === 'vitrina' ? 'text-amber-400 bg-slate-900' : 'text-slate-400'
          }`}
        >
          <CarFront className="w-5 h-5 mb-0.5" />
          <span>Vitrina</span>
        </button>

        {!isAuth && (
          <button
            type="button"
            onClick={() => setIsPinOpen(true)}
            className="flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold text-slate-400 cursor-pointer"
          >
            <Lock className="w-5 h-5 mb-0.5" />
            <span>Acceso 🔒</span>
          </button>
        )}

        {isAuth && (
        <>
        <button
          type="button"
          onClick={() => setActiveTab('vendedor')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
            activeTab === 'vendedor' ? 'text-emerald-400 bg-slate-900' : 'text-slate-400'
          }`}
        >
          <UserCheck className="w-5 h-5 mb-0.5" />
          <span>Vendedor</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('dueno')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
            activeTab === 'dueno' ? 'text-blue-400 bg-slate-900' : 'text-slate-400'
          }`}
        >
          <KeyRound className="w-5 h-5 mb-0.5" />
          <span>Dueño</span>
        </button>

        {financiautoEnabled && (
        <button
          type="button"
          onClick={() => setActiveTab('financiauto')}
          className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
            activeTab === 'financiauto' ? 'text-violet-400 bg-slate-900' : 'text-slate-400'
          }`}
        >
          <Wallet className="w-5 h-5 mb-0.5" />
          <span>Financiauto</span>
        </button>
        )}

        <button
          type="button"
          onClick={() => setIsPublishOpen(true)}
          className="flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-extrabold text-slate-950 bg-amber-400 cursor-pointer"
        >
          <PlusCircle className="w-5 h-5 mb-0.5" />
          <span>+ Auto</span>
        </button>

        </>
        )}
      </nav>

      {/* MODAL DE PIN: ACCESO AGENCIA */}
      {isPinOpen && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            autoComplete="off"
            onSubmit={handleVerifyPin}
            className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-400" /> Acceso Agencia
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsPinOpen(false);
                  setPinError('');
                  setPinValue('');
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative">
              <input
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                value={pinValue}
                onChange={(e) => setPinValue(e.target.value)}
                placeholder="Ingresa tu PIN"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white text-center tracking-widest outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {pinError && <p className="text-xs text-rose-400 text-center">{pinError}</p>}
            <button
              type="submit"
              disabled={pinLoading}
              className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm py-2.5 rounded-xl cursor-pointer"
            >
              {pinLoading ? 'Verificando...' : 'Entrar'}
            </button>
          </form>
        </div>
      )}

      {/* MODAL DE PUBLICACIÓN DE VEHÍCULOS CON COMPRESOR WEBP */}
      <PublishVehicleModal
        isOpen={isPublishOpen}
        onClose={() => setIsPublishOpen(false)}
      />
    </div>
  );
}
