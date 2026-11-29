'use client';

import React, { useState } from 'react';
import { useAutoVitrina } from '@/lib/store';
import { compressImageToWebP, processShortVideoFile, uploadMediaToStorage } from '@/lib/mediaOptimizer';
import {
  Vehicle,
  VehicleMedia,
  VehicleStatus,
  VehicleDocuments,
} from '@/types/autovitrina';
import { X, Upload, Video, Loader2, Trash2, Star, AlertCircle, Pencil } from 'lucide-react';

interface Props {
  vehicle: Vehicle;
  onClose: () => void;
}

const AC_OPTIONS = ['A/C Operativo / Congelando', 'A/C Recién Reparado', 'Sin A/C'];
const SUGGESTED_FEATURES = [
  'Aire Acondicionado',
  'Cauchos Nuevos',
  'Batería Nueva',
  'Tapicería Cuero',
  'Único Dueño',
];
const DOC_ITEMS: { key: keyof VehicleDocuments; label: string }[] = [
  { key: 'titulo', label: 'Título de Propiedad Original' },
  { key: 'experticia', label: 'Experticia de Seriales INTT' },
  { key: 'trimestres', label: 'Trimestres / Impuestos al día' },
  { key: 'rcv', label: 'RCV Vigente' },
  { key: 'llave', label: 'Llave Duplicada' },
  { key: 'manuales', label: 'Manuales' },
];

const inputCls =
  'w-full bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-3 py-2 text-sm text-white outline-none';
const labelCls = 'block text-xs font-semibold text-slate-300 mb-1';

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative shrink-0 w-12 h-7 rounded-full transition cursor-pointer ${
        on ? 'bg-emerald-500' : 'bg-slate-700'
      }`}
    >
      <span
        className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
          on ? 'translate-x-5' : ''
        }`}
      />
    </button>
  );
}

export default function EditVehicleModal({ vehicle, onClose }: Props) {
  const { updateVehicleFull, financiautoEnabled } = useAutoVitrina();
  const doc = vehicle.documents ?? {};

  const [brand, setBrand] = useState(vehicle.brand);
  const [model, setModel] = useState(vehicle.model);
  const [year, setYear] = useState(vehicle.year);
  const [transmission, setTransmission] = useState(vehicle.transmission);
  const [mileageKm, setMileageKm] = useState(vehicle.mileageKm);
  const [color, setColor] = useState(doc.color ?? '');
  const [plateFull, setPlateFull] = useState(doc.plateFull ?? vehicle.plateLast4);
  const [priceUsd, setPriceUsd] = useState(vehicle.priceUsd);
  const [status, setStatus] = useState<VehicleStatus>(vehicle.status);
  const [financiable, setFinanciable] = useState(vehicle.acceptsFinanciauto);

  const [airConditioning, setAirConditioning] = useState(vehicle.airConditioning ?? '');
  const [description, setDescription] = useState(vehicle.description);
  const [features, setFeatures] = useState<string[]>(doc.features ?? []);
  const [newFeature, setNewFeature] = useState('');

  const [media, setMedia] = useState<VehicleMedia[]>(vehicle.media);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isVerified, setIsVerified] = useState(vehicle.isVerified);
  const [docs, setDocs] = useState<Record<string, boolean>>(
    Object.fromEntries(DOC_ITEMS.map((d) => [d.key, Boolean(doc[d.key])]))
  );
  const [legalNotes, setLegalNotes] = useState(doc.legalNotes ?? '');

  const addFeature = (f: string) => {
    const clean = f.trim();
    if (!clean || features.some((x) => x.toLowerCase() === clean.toLowerCase())) return;
    setFeatures((prev) => [...prev, clean]);
    setNewFeature('');
  };

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>, type: 'image' | 'video') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setProcessing(true);
    setError(null);
    const orientation = vehicle.primaryOrientation ?? 'landscape';
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (type === 'image') {
          const optimized = await compressImageToWebP(file, orientation);
          const stored = await uploadMediaToStorage(optimized);
          setMedia((prev) => [...prev, stored]);
        } else {
          const v = await processShortVideoFile(file, orientation);
          const stored = await uploadMediaToStorage(v, file);
          setMedia((prev) => [...prev, stored]);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al procesar el archivo multimedia.');
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  };

  const makeCover = (id: string) =>
    setMedia((prev) => {
      const target = prev.find((m) => m.id === id);
      return target ? [target, ...prev.filter((m) => m.id !== id)] : prev;
    });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (media.length === 0) {
      setError('El vehículo debe tener al menos una foto.');
      return;
    }
    const plate = plateFull.trim().toUpperCase();
    const documents: VehicleDocuments = {
      ...docs,
      legalNotes: legalNotes.trim(),
      features,
      color: color.trim(),
      plateFull: plate,
    };
    updateVehicleFull(vehicle.id, {
      brand: brand.trim(),
      model: model.trim(),
      year: Number(year),
      transmission,
      mileageKm: Number(mileageKm),
      plateLast4: plate.slice(-4) || vehicle.plateLast4,
      priceUsd: Number(priceUsd),
      status,
      acceptsFinanciauto: financiautoEnabled ? financiable : vehicle.acceptsFinanciauto,
      airConditioning: airConditioning || undefined,
      description: description.trim(),
      documents,
      isVerified,
      verificationChecklist: {
        ...vehicle.verificationChecklist,
        tituloOriginalVerified: Boolean(docs.titulo),
        inttCleanVerified: Boolean(docs.experticia),
        verifiedAt: isVerified
          ? vehicle.verificationChecklist.verifiedAt ?? new Date().toISOString().split('T')[0]
          : undefined,
      },
      media,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-stretch md:items-center justify-center md:p-4">
      <div className="bg-slate-900 md:border border-slate-800 md:rounded-3xl w-full md:max-w-4xl h-full md:h-auto md:max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 bg-slate-950 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <Pencil className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-base font-extrabold text-white">Editar Vehículo</h3>
              <p className="text-xs text-slate-400">{vehicle.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-2 rounded-full bg-slate-800 hover:bg-rose-500 text-slate-300 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSave}
          className="flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] p-4 sm:p-6 space-y-6"
        >
          {error && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* a) Datos básicos */}
          <section className="space-y-3">
            <h4 className="text-sm font-extrabold text-amber-300">Datos Básicos y Precio</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className={labelCls}>Marca</label>
                <input className={inputCls} required value={brand} onChange={(e) => setBrand(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Modelo</label>
                <input className={inputCls} required value={model} onChange={(e) => setModel(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Año</label>
                <input type="number" className={inputCls} required value={year} onChange={(e) => setYear(Number(e.target.value))} />
              </div>
              <div>
                <label className={labelCls}>Versión / Transmisión</label>
                <select className={inputCls} value={transmission} onChange={(e) => setTransmission(e.target.value as Vehicle['transmission'])}>
                  <option value="Automatico">Automático</option>
                  <option value="Sincronico">Sincrónico</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Kilometraje</label>
                <input type="number" className={inputCls} value={mileageKm} onChange={(e) => setMileageKm(Number(e.target.value))} />
              </div>
              <div>
                <label className={labelCls}>Color</label>
                <input className={inputCls} value={color} onChange={(e) => setColor(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Placa completa (privada)</label>
                <input className={`${inputCls} uppercase font-mono`} value={plateFull} onChange={(e) => setPlateFull(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Precio USD</label>
                <input type="number" min={1} className={inputCls} required value={priceUsd} onChange={(e) => setPriceUsd(Number(e.target.value))} />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1">
                <label className={labelCls}>Estado</label>
                <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as VehicleStatus)}>
                  <option value="disponible">Disponible en Vitrina</option>
                  <option value="en_prueba">En Prueba (Test Drive)</option>
                  <option value="reservado">Reservado</option>
                  <option value="vendido">Vendido</option>
                </select>
              </div>
              {financiautoEnabled && (
                <div className="flex items-center gap-3 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
                  <Switch on={financiable} onChange={setFinanciable} label="Financiable" />
                  <span className="text-xs font-bold text-slate-200">
                    {financiable ? 'Financiable' : 'Solo Contado'}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* b) Características */}
          <section className="space-y-3">
            <h4 className="text-sm font-extrabold text-amber-300">Características y Equipamiento</h4>
            <div>
              <label className={labelCls}>Aire Acondicionado</label>
              <div className="flex flex-wrap gap-2">
                {AC_OPTIONS.map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setAirConditioning(airConditioning === o ? '' : o)}
                    className={`text-xs font-bold px-3 py-2 rounded-xl border cursor-pointer ${
                      airConditioning === o
                        ? 'bg-sky-500/20 text-sky-300 border-sky-500/50'
                        : 'bg-slate-950 text-slate-300 border-slate-700'
                    }`}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className={labelCls}>Descripción comercial</label>
              <textarea rows={4} className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Etiquetas / Características</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {features.map((f) => (
                  <span key={f} className="inline-flex items-center gap-1 text-xs bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 rounded-full pl-3 pr-1.5 py-1">
                    {f}
                    <button
                      type="button"
                      aria-label={`Quitar ${f}`}
                      onClick={() => setFeatures((prev) => prev.filter((x) => x !== f))}
                      className="p-0.5 rounded-full hover:bg-rose-500/40 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {SUGGESTED_FEATURES.filter((s) => !features.includes(s)).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => addFeature(s)}
                    className="text-[11px] px-2.5 py-1 rounded-full border border-slate-700 text-slate-300 hover:border-amber-400 cursor-pointer"
                  >
                    + {s}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  className={inputCls}
                  placeholder="Otra característica..."
                  value={newFeature}
                  onChange={(e) => setNewFeature(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addFeature(newFeature);
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => addFeature(newFeature)}
                  className="px-4 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  Agregar
                </button>
              </div>
            </div>
          </section>

          {/* c) Galería */}
          <section className="space-y-3">
            <h4 className="text-sm font-extrabold text-amber-300">Galería de Fotos y Videos</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {media.map((m, i) => (
                <div key={m.id} className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
                  {m.type === 'video' ? (
                    <video src={m.url} className="w-full h-28 object-cover" muted />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.url} alt="" className="w-full h-28 object-cover" />
                  )}
                  {i === 0 && (
                    <span className="absolute top-1.5 left-1.5 text-[10px] font-extrabold bg-amber-500 text-slate-950 px-2 py-0.5 rounded">
                      PORTADA
                    </span>
                  )}
                  <div className="flex items-center justify-between p-1.5 gap-1">
                    <button
                      type="button"
                      disabled={i === 0 || m.type === 'video'}
                      onClick={() => makeCover(m.id)}
                      className="flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-500/15 text-amber-300 disabled:opacity-30 cursor-pointer"
                    >
                      <Star className="w-3 h-3" /> Portada
                    </button>
                    <button
                      type="button"
                      aria-label="Eliminar"
                      onClick={() => setMedia((prev) => prev.filter((x) => x.id !== m.id))}
                      className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl bg-slate-800 text-white cursor-pointer">
                <Upload className="w-4 h-4" /> Subir fotos
                <input type="file" accept="image/*" multiple hidden onChange={(e) => handleFiles(e, 'image')} />
              </label>
              <label className="flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl bg-slate-800 text-white cursor-pointer">
                <Video className="w-4 h-4" /> Subir video
                <input type="file" accept="video/*" hidden onChange={(e) => handleFiles(e, 'video')} />
              </label>
              {processing && (
                <span className="flex items-center gap-2 text-xs text-amber-300">
                  <Loader2 className="w-4 h-4 animate-spin" /> Procesando...
                </span>
              )}
            </div>
          </section>

          {/* d) Documentos */}
          <section className="space-y-3">
            <h4 className="text-sm font-extrabold text-amber-300">Documentos Legales y Sello Verificado</h4>
            <div className="flex items-center gap-3 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5">
              <Switch on={isVerified} onChange={setIsVerified} label="Sello Verificado" />
              <span className="text-xs font-bold text-slate-200">Sello Verificado</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DOC_ITEMS.map((d) => (
                <label
                  key={d.key}
                  className="flex items-center gap-2.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    className="w-4 h-4 accent-emerald-500"
                    checked={docs[d.key]}
                    onChange={(e) => setDocs((prev) => ({ ...prev, [d.key]: e.target.checked }))}
                  />
                  {d.label}
                </label>
              ))}
            </div>
            <div>
              <label className={labelCls}>Observaciones legales</label>
              <textarea rows={3} className={inputCls} value={legalNotes} onChange={(e) => setLegalNotes(e.target.value)} />
            </div>
          </section>

          <div className="flex gap-3 pt-2 sticky bottom-0 bg-slate-900 py-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 md:flex-none md:px-8 py-3 rounded-xl bg-slate-800 text-white text-sm font-bold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={processing}
              className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-sm font-extrabold cursor-pointer"
            >
              Guardar Cambios
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
