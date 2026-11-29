'use client';

import React, { useState } from 'react';
import { useAutoVitrina } from '@/lib/store';
import { compressImageToWebP, processShortVideoFile, uploadMediaToStorage } from '@/lib/mediaOptimizer';
import { siteConfig } from '@/config/site';
import { VehicleMedia, MediaOrientation } from '@/types/autovitrina';
import {
  PlusCircle,
  Upload,
  ShieldCheck,
  X,
  CheckCircle2,
  AlertCircle,
  Video,
  Image as ImageIcon,
  Loader2,
  Trash2,
} from 'lucide-react';

interface PublishVehicleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function PublishVehicleModal({ isOpen, onClose }: PublishVehicleModalProps) {
  const { addVehicle, activeSeller, sellers, financiautoEnabled } = useAutoVitrina();

  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState('Toyota');
  const [model, setModel] = useState('');
  const [year, setYear] = useState(2014);
  const [priceUsd, setPriceUsd] = useState(10500);
  const [mileageKm, setMileageKm] = useState(95000);
  const [transmission, setTransmission] = useState<'Automatico' | 'Sincronico'>('Automatico');
  const [fuel, setFuel] = useState<'Gasolina' | 'Diesel' | 'Hibrido' | 'Electrico'>('Gasolina');
  const [plateLast4, setPlateLast4] = useState('');
  const [location, setLocation] = useState(siteConfig.defaultAgency.city);
  const [description, setDescription] = useState('');
  const [acceptsFinanciauto, setAcceptsFinanciauto] = useState(true);

  // Sello de Verificación
  const [isVerified, setIsVerified] = useState(false);
  const [serialMotor, setSerialMotor] = useState(true);
  const [serialChasis, setSerialChasis] = useState(true);
  const [tituloOriginal, setTituloOriginal] = useState(true);
  const [inttClean, setInttClean] = useState(true);
  const [inspectorNotes, setInspectorNotes] = useState('Inspeccionado en sede física por perito autorizado.');

  // Galería Multimedia (Fotos WebP comprimidas y Videos)
  const [mediaItems, setMediaItems] = useState<VehicleMedia[]>([]);
  const [primaryOrientation, setPrimaryOrientation] = useState<MediaOrientation>('landscape');
  const [selectedSellerId, setSelectedSellerId] = useState(activeSeller.id);

  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, type: 'image' | 'video') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsProcessing(true);
    setErrorMessage(null);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (type === 'image') {
          const optimizedMedia = await compressImageToWebP(file, primaryOrientation);
          const stored = await uploadMediaToStorage(optimizedMedia);
          setMediaItems((prev) => [...prev, stored]);
        } else {
          const videoMedia = await processShortVideoFile(file, primaryOrientation);
          const stored = await uploadMediaToStorage(videoMedia, file);
          setMediaItems((prev) => [...prev, stored]);
        }
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al procesar el archivo multimedia.');
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  const handleRemoveMedia = (id: string) => {
    setMediaItems((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (mediaItems.length === 0) {
      setErrorMessage('Debes subir al menos una foto del vehículo para publicarlo en la vitrina.');
      return;
    }

    const sellerObj = sellers.find((s) => s.id === selectedSellerId) || activeSeller;

    const result = addVehicle({
      agencyId: siteConfig.defaultAgency.id,
      title: title.trim(),
      brand: brand.trim(),
      model: model.trim(),
      year: Number(year),
      priceUsd: Number(priceUsd),
      mileageKm: Number(mileageKm),
      transmission,
      fuel,
      plateLast4: plateLast4.trim().toUpperCase(),
      location: location.trim(),
      description: description.trim(),
      status: 'disponible',
      isVerified,
      verificationChecklist: {
        serialMotorVerified: serialMotor,
        serialChasisVerified: serialChasis,
        tituloOriginalVerified: tituloOriginal,
        inttCleanVerified: inttClean,
        inspectorNotes: inspectorNotes.trim(),
        verifiedAt: isVerified ? new Date().toISOString().split('T')[0] : undefined,
      },
      acceptsFinanciauto: financiautoEnabled && acceptsFinanciauto,
      primaryOrientation,
      media: mediaItems,
      createdBySellerId: sellerObj.id,
      createdBySellerName: sellerObj.name,
    });

    if (!result.ok) {
      setErrorMessage(result.error || 'Error al guardar el vehículo.');
      return;
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl my-auto max-h-[92vh] flex flex-col">
        {/* Encabezado */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-950 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <PlusCircle className="w-6 h-6 text-amber-400" />
            <div>
              <h3 className="text-base font-extrabold text-white">Publicar Nuevo Vehículo</h3>
              <p className="text-xs text-slate-400">
                Sistema Anti-Duplicados por Placa • Compresor WebP Integrado
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-800 hover:bg-rose-500 text-slate-300 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-300 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Título Comercial del Vehículo *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Toyota Corolla XEi 1.8 Automático"
                className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-3.5 py-2 text-sm text-white outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Marca *</label>
                <select
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-3 py-2 text-sm text-white outline-none"
                >
                  {['Toyota', 'Chevrolet', 'Ford', 'Hyundai', 'Kia', 'Fiat', 'Jeep', 'Chery', 'Mitsubishi', 'Renault', 'Otro'].map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Modelo *</label>
                <input
                  type="text"
                  required
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="Ej. Corolla"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-3 py-2 text-sm text-white outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Año *</label>
                <input
                  type="number"
                  required
                  min={1980}
                  max={2026}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-3 py-2 text-sm text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Precio ($) *</label>
                <input
                  type="number"
                  required
                  min={500}
                  step={100}
                  value={priceUsd}
                  onChange={(e) => setPriceUsd(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-3 py-2 text-sm text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Kilometraje *</label>
                <input
                  type="number"
                  required
                  step={1000}
                  value={mileageKm}
                  onChange={(e) => setMileageKm(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-3 py-2 text-sm text-white outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Transmisión</label>
                <select
                  value={transmission}
                  onChange={(e) => setTransmission(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-2 py-2 text-sm text-white outline-none"
                >
                  <option value="Automatico">Automático</option>
                  <option value="Sincronico">Sincrónico</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Combustible</label>
                <select
                  value={fuel}
                  onChange={(e) => setFuel(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-2 py-2 text-sm text-white outline-none"
                >
                  <option value="Gasolina">Gasolina</option>
                  <option value="Diesel">Diésel</option>
                  <option value="Hibrido">Híbrido</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Terminación Placa *</label>
                <input
                  type="text"
                  required
                  maxLength={5}
                  value={plateLast4}
                  onChange={(e) => setPlateLast4(e.target.value)}
                  placeholder="Ej. 482A"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-3 py-2 text-sm text-white uppercase font-mono outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Ciudad / Ubicación *</label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ej. Guanare, Portuguesa"
                className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-3.5 py-2 text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Vendedor Responsable</label>
              <select
                value={selectedSellerId}
                onChange={(e) => setSelectedSellerId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-3 py-2 text-sm text-white outline-none"
              >
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.role === 'agency_admin' ? 'Admin' : 'Vendedor'})</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Descripción y Detalles</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Estado general, cauchos, aire acondicionado, mantenimiento..."
              className="w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-3.5 py-2 text-sm text-white outline-none resize-none"
            />
          </div>

          {/* CONFIGURACIÓN DE FORMATO VISUAL (Apaisado vs Vertical) Y CARGA MULTIMEDIA */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-white">Galería Multimedia (Compresión Automática WebP)</h4>
                <p className="text-xs text-slate-400">Soporta fotos horizontales (PC) y verticales (Móvil)</p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Orientación Principal:</span>
                <select
                  value={primaryOrientation}
                  onChange={(e) => setPrimaryOrientation(e.target.value as MediaOrientation)}
                  className="bg-slate-900 border border-slate-700 text-xs text-white rounded-lg px-2.5 py-1.5 outline-none"
                >
                  <option value="landscape">Apaisado 16:9 (PC)</option>
                  <option value="portrait">Vertical 9:16 (Móvil)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <label className="flex-1 min-w-[140px] bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-400 text-slate-200 text-xs font-semibold py-2.5 px-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition">
                {isProcessing ? <Loader2 className="w-4 h-4 animate-spin text-amber-400" /> : <ImageIcon className="w-4 h-4 text-amber-400" />}
                <span>Subir Fotos</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => handleFileChange(e, 'image')}
                  disabled={isProcessing}
                  className="hidden"
                />
              </label>

              <label className="flex-1 min-w-[140px] bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-400 text-slate-200 text-xs font-semibold py-2.5 px-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition">
                <Video className="w-4 h-4 text-blue-400" />
                <span>Subir Video Corto</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => handleFileChange(e, 'video')}
                  disabled={isProcessing}
                  className="hidden"
                />
              </label>
            </div>

            {/* Previsualización de archivos subidos */}
            {mediaItems.length > 0 && (
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 pt-2">
                {mediaItems.map((med) => (
                  <div key={med.id} className="relative group bg-slate-900 rounded-xl overflow-hidden border border-slate-800 h-20">
                    {med.type === 'video' ? (
                      <div className="w-full h-full bg-slate-950 flex items-center justify-center text-[10px] text-blue-400">Video</div>
                    ) : (
                      <img src={med.url} alt="" className="w-full h-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveMedia(med.id)}
                      className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] text-center text-slate-300 py-0.5">
                      {med.sizeKb} KB
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* CHECKLIST SELLO DE VERIFICACIÓN */}
          <div className="bg-slate-950 border border-amber-500/30 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isVerified}
                  onChange={(e) => setIsVerified(e.target.checked)}
                  className="w-4 h-4 accent-amber-400"
                />
                <span className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> Otorgar Sello de Verificación Documental (Agencia)
                </span>
              </label>
            </div>

            {isVerified && (
              <div className="space-y-2.5 pt-2 border-t border-slate-800 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={serialMotor} onChange={(e) => setSerialMotor(e.target.checked)} className="accent-amber-400" />
                    <span>Serial Motor Verificado</span>
                  </label>
                  <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={serialChasis} onChange={(e) => setSerialChasis(e.target.checked)} className="accent-amber-400" />
                    <span>Serial Chasis Verificado</span>
                  </label>
                  <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={tituloOriginal} onChange={(e) => setTituloOriginal(e.target.checked)} className="accent-amber-400" />
                    <span>Título Original en Bóveda</span>
                  </label>
                  <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={inttClean} onChange={(e) => setInttClean(e.target.checked)} className="accent-amber-400" />
                    <span>Tránsito / INTT Sin Bloqueos</span>
                  </label>
                </div>

                <input
                  type="text"
                  value={inspectorNotes}
                  onChange={(e) => setInspectorNotes(e.target.value)}
                  placeholder="Notas de auditoría del perito..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white outline-none"
                />
              </div>
            )}
          </div>

          {/* Opciones de Financiamiento */}
          {financiautoEnabled && (
          <div className="flex items-center justify-between p-3.5 bg-slate-950 rounded-2xl border border-slate-800">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptsFinanciauto}
                onChange={(e) => setAcceptsFinanciauto(e.target.checked)}
                className="w-4 h-4 accent-emerald-500"
              />
              <span className="text-xs font-semibold text-slate-200">
                Acepta planes de financiamiento con <strong className="text-emerald-400">Financiauto</strong> (Reserva de Dominio)
              </span>
            </label>
          </div>
          )}

          <button
            type="submit"
            disabled={isProcessing}
            className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm py-3.5 rounded-xl shadow-lg shadow-amber-500/20 transition cursor-pointer flex items-center justify-center gap-2"
          >
            <span>Publicar Vehículo en Vitrina</span>
          </button>
        </form>
      </div>
    </div>
  );
}
