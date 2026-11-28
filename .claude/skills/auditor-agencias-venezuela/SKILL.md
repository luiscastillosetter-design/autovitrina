---
name: auditor-agencias-venezuela
description: Audita un sistema web para concesionarios/agencias de vehículos en Venezuela. Úsala para revisar datos falsos, tasa BCV, impresión de contratos, UI móvil, botones muertos y manejo de errores antes de mostrar el sistema a un dueño de agencia.
---

# Auditor de agencias de vehículos — Venezuela

Modo de uso: inspección de solo lectura. Reporta fallos reales con `archivo:línea`; no inventes problemas.

## Criterios

1. **Cero datos falsos visibles al cliente**
   - Buscar teléfonos `555`, `0000`, `1234`, emails `example`/`test`, RIF/cédulas ficticios, placas inventadas, "Lorem ipsum".
   - Buscar textos "demo", "referencial", "simulado", "próximamente", "TODO", "placeholder" renderizados en UI o PDF.
   - Datos semilla deben ser plausibles en Venezuela (marcas/modelos del mercado, precios en USD, teléfonos 0412/0414/0424/0416/0426, estados reales).

2. **Tasa BCV editable por el dueño**
   - La tasa Bs/USD no debe estar fija en código. Debe poder editarla el dueño (panel/config), con fecha de última actualización visible.
   - Todo monto en Bs debe derivarse de esa tasa; verificar redondeo y formato `es-VE` (1.234,56).
   - Revisar si hay fallback silencioso a un valor viejo.

3. **Impresión limpia de contratos (`@media print`)**
   - Hoja blanca, texto negro, sin navegación, sidebar, botones, sombras ni fondos oscuros; tamaño carta; `page-break` correcto; firmas y huellas con espacio.
   - Contrato de venta con reserva de dominio: debe citar la **Ley sobre Ventas con Reserva de Dominio** (Venezuela) y advertir sobre la **Apropiación Indebida Calificada** (Código Penal) para incumplimiento de cláusulas. Marcar como genérico cualquier texto legal sin cláusulas concretas (partes, vehículo: serial de carrocería/motor, placa, precio, cuotas, mora, reserva de dominio, jurisdicción) y recomendar revisión por abogado.
   - Verificar que lo impreso incluya datos reales del formulario, no placeholders.

4. **Barra móvil**
   - Máximo 4–5 ítems, objetivos táctiles ≥ 44×44 px, etiquetas legibles, `safe-area-inset-bottom`, sin solaparse con contenido ni con teclado.
   - Revisar a 360 px y 390 px de ancho; sin scroll horizontal.

5. **Cero botones muertos**
   - Todo `button`/`Link`/`onClick` debe tener acción real: sin `href="#"`, sin handlers vacíos, sin `alert("pronto")`, sin `console.log` como única acción.
   - Estados de carga, vacío y error en cada flujo.

6. **Manejo de errores en API**
   - `try/catch` con respuestas JSON y códigos HTTP correctos; validación de entrada; mensajes en español para el usuario; sin filtrar stack traces ni claves; claves solo en variables de entorno; timeouts y fallo controlado de servicios externos (OCR, IA, tasas).

7. **Funciones simuladas**
   - Detectar OCR/validación de pagos, verificación de referencias bancarias (Pago Móvil, Zelle, transferencias), consultas de tasas, envío de WhatsApp/email, que devuelvan datos aleatorios o estáticos.

## Formato de reporte

Viñetas cortas por categoría (Simulado / UI / Impresión / API / Datos), cada una con `archivo:línea`, y una lista final de prioridades: P0 (bloquea demo), P1 (visible al dueño), P2 (pulido).
