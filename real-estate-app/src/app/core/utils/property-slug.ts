export function slugifyText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export function buildPropertySlug(property: {
  id: string;
  title?: string | null;
  location?: string | null;
}): string {
  const titlePart = property.title ? slugifyText(property.title) : '';
  const locPart = property.location ? slugifyText(property.location) : '';

  let base = titlePart;
  if (locPart && !titlePart.includes(locPart)) {
    base = base ? `${base}-${locPart}` : locPart;
  }

  const trimmedBase = base.slice(0, 64).replace(/-+$/g, '');
  return trimmedBase ? `${trimmedBase}--${property.id}` : property.id;
}

export function extractPropertyId(slugOrId: string): string {
  if (!slugOrId) return '';
  const separatorIndex = slugOrId.lastIndexOf('--');
  return separatorIndex !== -1 ? slugOrId.slice(separatorIndex + 2) : slugOrId;
}

export function inferColombiaRegion(location?: string | null): string {
  if (!location) return 'Risaralda';
  const normalized = location
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (normalized.includes('bogota') || normalized.includes('chapinero') || normalized.includes('usaquen') || normalized.includes('chia')) {
    return 'Bogotá D.C.';
  }
  if (normalized.includes('armenia') || normalized.includes('quindio') || normalized.includes('salento') || normalized.includes('circasia') || normalized.includes('montenegro')) {
    return 'Quindío';
  }
  if (normalized.includes('manizales') || normalized.includes('caldas') || normalized.includes('chinchina')) {
    return 'Caldas';
  }
  if (normalized.includes('medellin') || normalized.includes('envigado') || normalized.includes('poblado') || normalized.includes('rionegro') || normalized.includes('antioquia')) {
    return 'Antioquia';
  }
  if (normalized.includes('cali') || normalized.includes('cartago') || normalized.includes('valle')) {
    return 'Valle del Cauca';
  }
  return 'Risaralda';
}
