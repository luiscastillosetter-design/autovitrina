import type { Metadata } from 'next';
import './globals.css';
import { AutoVitrinaProvider } from '@/lib/store';

export const metadata: Metadata = {
  title: 'AutoVitrina (VitrinaCars) | Vehículos Verificados y Planes Financiauto',
  description:
    'Plataforma automotriz ultraliviana con Sello de Verificación Documental, control de inventario y financiamiento con Reserva de Dominio por GuiporDI Soluciones.',
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="antialiased bg-[#090d16] text-slate-100 selection:bg-amber-400 selection:text-slate-950">
        <AutoVitrinaProvider>{children}</AutoVitrinaProvider>
      </body>
    </html>
  );
}
