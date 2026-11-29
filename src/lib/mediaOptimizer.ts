import { MediaOrientation, VehicleMedia } from '@/types/autovitrina';

/**
 * Comprime cualquier imagen en el cliente a formato WebP ultraliviano (<100 KB)
 * y detecta automáticamente si es Apaisada (PC 16:9) o Vertical (Móvil 9:16).
 */
export async function compressImageToWebP(
  file: File,
  forcedOrientation?: MediaOrientation
): Promise<VehicleMedia> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const detectedOrientation: MediaOrientation =
          forcedOrientation || (img.width >= img.height ? 'landscape' : 'portrait');

        const maxDimension = 1200;
        let targetWidth = img.width;
        let targetHeight = img.height;

        if (targetWidth > maxDimension || targetHeight > maxDimension) {
          if (targetWidth > targetHeight) {
            targetHeight = Math.round((targetHeight * maxDimension) / targetWidth);
            targetWidth = maxDimension;
          } else {
            targetWidth = Math.round((targetWidth * maxDimension) / targetHeight);
            targetHeight = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          reject(new Error('No se pudo inicializar el motor gráfico de compresión.'));
          return;
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const compressedDataUrl = canvas.toDataURL('image/webp', 0.76);
        const approximateSizeKb = Math.max(
          18,
          Math.round((compressedDataUrl.length * 3) / 4 / 1024)
        );

        resolve({
          id: `media-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          url: compressedDataUrl,
          type: 'image',
          orientation: detectedOrientation,
          sizeKb: approximateSizeKb,
        });
      };
      img.onerror = () => reject(new Error('Error leyendo la imagen seleccionada.'));
    };
    reader.onerror = () => reject(new Error('Error al procesar el archivo.'));
  });
}

/**
 * Procesa un archivo de video corto o URL optimizada conservando la orientación.
 */
export async function processShortVideoFile(
  file: File,
  orientation: MediaOrientation
): Promise<VehicleMedia> {
  return new Promise((resolve, reject) => {
    const sizeKb = Math.round(file.size / 1024);
    if (sizeKb > 15360) {
      reject(new Error('El video supera los 15 MB. Usa un clip corto de 15 a 20 segundos para no congelar teléfonos gama baja.'));
      return;
    }
    const videoUrl = URL.createObjectURL(file);
    resolve({
      id: `vid-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      url: videoUrl,
      type: 'video',
      orientation,
      sizeKb,
    });
  });
}

/**
 * Sube el medio a Supabase Storage vía /api/upload y reemplaza la URL por la pública permanente.
 * Si no hay conexión o falla, conserva la URL local (DataURL en imágenes) como respaldo.
 */
export async function uploadMediaToStorage(media: VehicleMedia, source?: File): Promise<VehicleMedia> {
  try {
    const blob = source ?? (await (await fetch(media.url)).blob());
    const ext = media.type === 'image' ? 'webp' : (blob.type.split('/')[1] || 'mp4');
    const body = new FormData();
    body.append('file', new File([blob], `${media.id}.${ext}`, { type: blob.type }));
    const res = await fetch('/api/upload', { method: 'POST', credentials: 'include', body });
    if (!res.ok) return media;
    const { url } = await res.json();
    if (typeof url !== 'string' || !url) return media;
    if (media.url.startsWith('blob:')) URL.revokeObjectURL(media.url);
    return { ...media, url };
  } catch {
    return media;
  }
}

/**
 * Calcula la inicial y la cuota mensual estimada con Financiauto.
 */
export function calculateFinanciautoQuote(
  priceUsd: number,
  downPaymentPct: number = 50,
  months: number = 12,
  monthlyInterestPct: number = 3.5
) {
  const downPaymentUsd = Math.round((priceUsd * downPaymentPct) / 100);
  const financedBalance = Math.max(0, priceUsd - downPaymentUsd);
  const totalInterest = financedBalance * (monthlyInterestPct / 100) * months;
  const monthlyInstallmentUsd =
    months > 0 ? Math.round((financedBalance + totalInterest) / months) : 0;

  return {
    downPaymentUsd,
    financedBalance,
    monthlyInstallmentUsd,
    months,
  };
}
