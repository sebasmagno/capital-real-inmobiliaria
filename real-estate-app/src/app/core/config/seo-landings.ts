export interface SeoLandingConfig {
  slug: string;
  title: string;
  h1: string;
  subtitle: string;
  description: string;
  keywords: string;
  badge: string;
  zoneLabel: string;
  filters: {
    type?: string;
    status?: string;
    location?: string;
  };
}

export const SEO_LANDINGS: SeoLandingConfig[] = [
  {
    slug: 'apartamentos-en-venta-en-pereira',
    title: 'Apartamentos en Venta en Pereira | Capital Real',
    h1: 'Apartamentos en venta en Pereira y Eje Cafetero',
    subtitle: 'Explora apartamentos nuevos y usados en sectores de alta valorización como Cerritos, Centro de Pereira, Pinares y el Eje Cafetero. Te acompañamos en todo el proceso de compra.',
    description: 'Apartamentos en venta en Pereira, Cerritos y el Eje Cafetero. Inmuebles verificados con fotos reales, ficha técnica y asesoría personalizada en Capital Real.',
    keywords: 'apartamentos en venta en pereira, comprar apartamento pereira, apartamentos cerritos pereira, inmobiliaria pereira',
    badge: 'Venta',
    zoneLabel: 'Pereira y Eje Cafetero',
    filters: { type: 'Apartamento', status: 'Venta' }
  },
  {
    slug: 'casas-en-venta-en-pereira',
    title: 'Casas en Venta en Pereira | Capital Real',
    h1: 'Casas en venta en Pereira y Risaralda',
    subtitle: 'Encuentra casas familiares y campestres en venta en Pereira, Cuba, Cerritos y sectores residenciales tranquilos con respaldo legal y comercial.',
    description: 'Casas en venta en Pereira y Risaralda. Descubre casas amplias, conjuntos cerrados y propiedades listas para habitar con Capital Real Inmobiliaria.',
    keywords: 'casas en venta en pereira, venta de casas pereira, casas en cuba pereira, inmobiliaria pereira',
    badge: 'Venta',
    zoneLabel: 'Pereira y Risaralda',
    filters: { type: 'Casa', status: 'Venta' }
  },
  {
    slug: 'inmuebles-en-arriendo-en-pereira',
    title: 'Inmuebles en Arriendo en Pereira y Eje Cafetero | Capital Real',
    h1: 'Apartamentos, fincas y locales en arriendo',
    subtitle: 'Consulta nuestra oferta actualizada de apartamentos, apartaestudios, consultorios, locales comerciales y fincas en arriendo en Pereira, Dosquebradas y el Eje Cafetero.',
    description: 'Inmuebles en arriendo en Pereira, Dosquebradas y Armenia: apartamentos, apartaestudios, locales y fincas disponibles hoy con Capital Real Inmobiliaria.',
    keywords: 'arriendos en pereira, apartamentos en arriendo pereira, apartaestudios en arriendo dosquebradas, alquiler inmuebles eje cafetero',
    badge: 'Alquiler',
    zoneLabel: 'Pereira y Eje Cafetero',
    filters: { status: 'Alquiler' }
  },
  {
    slug: 'fincas-en-pereira-y-eje-cafetero',
    title: 'Fincas en Pereira y Eje Cafetero | Capital Real',
    h1: 'Fincas y casas campestres en Pereira y Eje Cafetero',
    subtitle: 'Vive rodeado de naturaleza en Combia, Morelia, Santa Rosa de Cabal y las zonas campestres más exclusivas de Risaralda y el Eje Cafetero.',
    description: 'Fincas en venta y arriendo en Pereira, Combia, Morelia y el Eje Cafetero. Espacios amplios, zonas verdes y alta valorización con Capital Real.',
    keywords: 'fincas en pereira, fincas en combia pereira, fincas morelia pereira, fincas eje cafetero',
    badge: 'Campestre',
    zoneLabel: 'Combia, Morelia y Risaralda',
    filters: { type: 'Finca' }
  },
  {
    slug: 'inmuebles-en-dosquebradas',
    title: 'Inmuebles en Dosquebradas en Venta y Arriendo | Capital Real',
    h1: 'Apartamentos y apartaestudios en Dosquebradas',
    subtitle: 'Descubre oportunidades de vivienda en La Pradera y los sectores centrales de Dosquebradas, con excelente conectividad hacia Pereira.',
    description: 'Apartamentos y apartaestudios en arriendo y venta en Dosquebradas, sector La Pradera y zonas centrales. Agenda tu visita con Capital Real Inmobiliaria.',
    keywords: 'inmuebles en dosquebradas, apartamentos en arriendo dosquebradas, apartaestudio pradera dosquebradas, inmobiliaria dosquebradas',
    badge: 'Zona Local',
    zoneLabel: 'Dosquebradas, Risaralda',
    filters: { location: 'Dosquebradas' }
  },
  {
    slug: 'inmuebles-en-armenia-y-quindio',
    title: 'Inmuebles en Armenia y Quindío | Capital Real',
    h1: 'Propiedades en venta y arriendo en Armenia, Quindío',
    subtitle: 'Apartamentos en el norte de Armenia, locales comerciales en La Castellana y consultorios en Avenida Centenario seleccionados para vivienda o inversión.',
    description: 'Apartamentos, locales comerciales y consultorios en venta y arriendo en Armenia, Quindío. Asesoría profesional con Capital Real Inmobiliaria.',
    keywords: 'inmuebles en armenia quindio, locales en arriendo armenia, apartamentos en venta armenia, consultorios armenia',
    badge: 'Zona Local',
    zoneLabel: 'Armenia, Quindío',
    filters: { location: 'Armenia' }
  }
];

export function getSeoLandingBySlug(slug?: string | null): SeoLandingConfig | null {
  if (!slug) return null;
  return SEO_LANDINGS.find(l => l.slug === slug) ?? null;
}
