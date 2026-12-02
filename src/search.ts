// Búsqueda de lugares con servicios gratuitos de OpenStreetMap:
//  - Nominatim (buscar un lugar por nombre o una ciudad). Máx. 1 petición por segundo.
//  - Overpass API (lugares de interés alrededor de una ciudad).
// Datos © OpenStreetMap contributors.

export type FoundPlace = {
  key: string;
  name: string;
  category: string;
  address: string | null;
  latitude: number;
  longitude: number;
  website: string | null;
  openingHours: string | null;
  osmId: string;
  notable: boolean;
  distanceM?: number;
  wikipedia?: string | null;
  wikidata?: string | null;
};

export class SearchError extends Error {}

const UA = 'ViajaFacil/1.0 (app personal de viajes para Android)';

let lastCall = 0;
async function throttle() {
  const wait = lastCall + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
}

async function fetchJson(url: string, init: RequestInit = {}, timeoutMs = 30000): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) throw new SearchError(`El servicio de búsqueda no está disponible ahora mismo (error ${res.status}). Inténtalo más tarde.`);
    try {
      return await res.json();
    } catch {
      throw new SearchError('El servicio devolvió una respuesta no válida. Inténtalo de nuevo.');
    }
  } catch (e) {
    if (e instanceof SearchError) throw e;
    throw new SearchError('No se pudo conectar. Esta función necesita Internet: comprueba tu conexión e inténtalo de nuevo.');
  } finally {
    clearTimeout(timer);
  }
}

function categoryFromNominatim(cls: string, type: string): string {
  if (cls === 'tourism') {
    if (['museum', 'gallery'].includes(type)) return 'museo';
    if (['hotel', 'hostel', 'guest_house', 'motel', 'apartment'].includes(type)) return 'hotel';
    if (['zoo', 'theme_park', 'aquarium'].includes(type)) return 'ocio';
    if (type === 'viewpoint') return 'naturaleza';
    return 'monumento';
  }
  if (cls === 'historic') return 'monumento';
  if (cls === 'amenity') {
    if (type === 'restaurant') return 'restaurante';
    if (['cafe', 'bar', 'pub', 'fast_food', 'ice_cream'].includes(type)) return 'gastronomia';
    if (['theatre', 'cinema', 'nightclub'].includes(type)) return 'ocio';
    if (type === 'marketplace') return 'compras';
    return 'otro';
  }
  if (cls === 'leisure' || cls === 'natural') return 'naturaleza';
  if (cls === 'shop') return 'compras';
  return 'otro';
}

// Buscar un lugar por su nombre.
export async function searchByName(query: string): Promise<FoundPlace[]> {
  await throttle();
  const url =
    'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&extratags=1&limit=10&accept-language=es&q=' +
    encodeURIComponent(query);
  const data = await fetchJson(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es' } });
  if (!Array.isArray(data)) return [];
  return data
    .filter((d: any) => d.lat && d.lon)
    .map((d: any): FoundPlace => {
      const display: string = d.display_name ?? '';
      const name: string = (d.name && String(d.name).trim()) || display.split(',')[0] || 'Lugar sin nombre';
      const rest = display.startsWith(name + ', ') ? display.slice(name.length + 2) : display;
      const osmId = `${d.osm_type}/${d.osm_id}`;
      return {
        key: osmId,
        osmId,
        name,
        category: categoryFromNominatim(String(d.category ?? ''), String(d.type ?? '')),
        address: rest || null,
        latitude: parseFloat(d.lat),
        longitude: parseFloat(d.lon),
        website: d.extratags?.website ?? null,
        openingHours: d.extratags?.opening_hours ?? null,
        notable: !!(d.extratags?.wikidata || d.extratags?.wikipedia),
        wikipedia: d.extratags?.wikipedia ?? null,
        wikidata: d.extratags?.wikidata ?? null,
      };
    });
}

// Localizar una ciudad (centro).
export async function geocodeCity(city: string): Promise<{ lat: number; lon: number; label: string }> {
  await throttle();
  const url =
    'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=es&q=' + encodeURIComponent(city);
  const data = await fetchJson(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es' } });
  if (!Array.isArray(data) || data.length === 0) {
    throw new SearchError('No se ha encontrado esa ciudad. Revisa cómo está escrita e inténtalo de nuevo.');
  }
  return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon), label: String(data[0].display_name ?? city) };
}

// Filtros de OpenStreetMap por categoría: [clave, expresión regular de valores]
type F = [string, string];
export const OSM_FILTERS: Record<string, F[]> = {
  monumento: [
    ['tourism', '^(attraction)$'],
    ['historic', '^(monument|castle|memorial|ruins|archaeological_site|fort|palace|city_gate|manor)$'],
  ],
  museo: [['tourism', '^(museum|gallery)$']],
  naturaleza: [
    ['leisure', '^(park|nature_reserve|garden)$'],
    ['natural', '^(peak|beach|waterfall|cave_entrance|hot_spring)$'],
    ['tourism', '^(viewpoint)$'],
  ],
  ocio: [
    ['tourism', '^(zoo|theme_park|aquarium)$'],
    ['amenity', '^(theatre|cinema|nightclub)$'],
    ['leisure', '^(water_park|miniature_golf)$'],
  ],
  compras: [
    ['shop', '^(mall|department_store)$'],
    ['amenity', '^(marketplace)$'],
  ],
  gastronomia: [['amenity', '^(restaurant|cafe|bar|pub)$']],
  otro: [
    ['amenity', '^(place_of_worship)$'],
    ['man_made', '^(lighthouse|tower)$'],
    ['tourism', '^(artwork)$'],
  ],
};

function matches(tags: Record<string, string>, filters: F[]): boolean {
  return filters.some(([k, re]) => tags[k] !== undefined && new RegExp(re).test(tags[k]));
}

const OVERPASS_ENDPOINTS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

async function overpass(query: string): Promise<any> {
  let lastErr: SearchError = new SearchError('No se pudo conectar con el servicio de búsqueda.');
  for (const ep of OVERPASS_ENDPOINTS) {
    try {
      return await fetchJson(
        ep,
        {
          method: 'POST',
          headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(query),
        },
        45000
      );
    } catch (e) {
      lastErr = e as SearchError;
    }
  }
  throw lastErr;
}

type Classifier = (tags: Record<string, string>) => string | null;

function parseElements(elements: any[], classify: Classifier, center?: { lat: number; lon: number }): FoundPlace[] {
  const seen = new Set<string>();
  const out: FoundPlace[] = [];
  for (const el of elements) {
    const tags: Record<string, string> = el.tags ?? {};
    const elLat = el.lat ?? el.center?.lat;
    const elLon = el.lon ?? el.center?.lon;
    const name = tags['name:es'] || tags.name;
    if (!name || elLat === undefined || elLon === undefined) continue;
    const category = classify(tags);
    if (!category) continue;
    const dedupe = `${name.toLowerCase()}|${category}`;
    const osmId = `${el.type}/${el.id}`;
    const street = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ');
    const address = [street, tags['addr:city']].filter(Boolean).join(', ') || null;
    const found: FoundPlace = {
      key: osmId,
      osmId,
      name,
      category,
      address,
      latitude: elLat,
      longitude: elLon,
      website: tags.website || tags['contact:website'] || null,
      openingHours: tags.opening_hours || null,
      notable: !!(tags.wikidata || tags.wikipedia),
      wikipedia: tags.wikipedia || null,
      wikidata: tags.wikidata || null,
      distanceM: center ? distanceMeters(center.lat, center.lon, elLat, elLon) : undefined,
    };
    if (seen.has(dedupe)) {
      const idx = out.findIndex((o) => `${o.name.toLowerCase()}|${o.category}` === dedupe);
      if (idx >= 0 && !out[idx].notable && found.notable) out[idx] = found;
      continue;
    }
    seen.add(dedupe);
    out.push(found);
  }
  return out;
}

export function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

export function formatDistance(m: number): string {
  return m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

// Lugares de interés alrededor de unas coordenadas.
export async function searchAround(lat: number, lon: number, categories: string[], radius = 6000): Promise<FoundPlace[]> {
  const lines: string[] = [];
  categories.forEach((c) => {
    (OSM_FILTERS[c] ?? []).forEach(([k, re]) => {
      lines.push(`nwr["${k}"~"${re}"]["name"](around:${radius},${lat},${lon});`);
    });
  });
  if (lines.length === 0) return [];
  const data = await overpass(`[out:json][timeout:30];(${lines.join('')});out center 300;`);
  const elements: any[] = Array.isArray(data?.elements) ? data.elements : [];
  const out = parseElements(elements, (tags) => categories.find((c) => matches(tags, OSM_FILTERS[c] ?? [])) ?? null, { lat, lon });
  out.sort((a, b) => Number(b.notable) - Number(a.notable) || a.name.localeCompare(b.name, 'es'));
  return out.slice(0, 60);
}

const NEARBY_FILTERS: Record<string, F[]> = {
  hotel: [['tourism', '^(hotel|hostel|guest_house|motel|apartment)$']],
  restaurante: [['amenity', '^(restaurant)$']],
};

// Hoteles o restaurantes cerca de unas coordenadas, ordenados por distancia.
export async function searchNearby(lat: number, lon: number, kind: 'hotel' | 'restaurante', radius: number): Promise<FoundPlace[]> {
  const lines = NEARBY_FILTERS[kind].map(([k, re]) => `nwr["${k}"~"${re}"]["name"](around:${radius},${lat},${lon});`);
  const data = await overpass(`[out:json][timeout:30];(${lines.join('')});out center 300;`);
  const elements: any[] = Array.isArray(data?.elements) ? data.elements : [];
  const out = parseElements(elements, (tags) => (matches(tags, NEARBY_FILTERS[kind]) ? kind : null), { lat, lon });
  out.sort((a, b) => (a.distanceM ?? 0) - (b.distanceM ?? 0));
  return out.slice(0, 40);
}
