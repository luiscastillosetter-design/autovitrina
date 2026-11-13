export const siteConfig = {
  name: "AutoVitrina",
  alias: "VitrinaCars",
  developer: "GuiporDI Soluciones",
  tagline: "Vitrina Automotriz Verificada, Control de Agencias e Inteligencia Comercial",
  defaultAgency: {
    id: "agencia-principal-01",
    name: "AutoVitrina Motors Venezuela",
    slug: "autovitrina-motors",
    city: "Guanare / Nivel Nacional",
    phone: "584120000000",
    verified: true,
    logoUrl: "",
    bcvRate: 65.50,
    financiautoEnabled: true,
    defaultDownPaymentPct: 50,
    maxInstallmentsMonths: 12,
    monthlyInterestRatePct: 3.5,
  },
  aspectRatios: {
    landscape: { label: "Apaisado / Horizontal (PC y Panorámica 16:9)", class: "aspect-video" },
    portrait: { label: "Vertical / Formato Móvil (Reels 9:16)", class: "aspect-[9/16]" },
  }
};

export type SiteConfig = typeof siteConfig;
