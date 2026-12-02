import { useEffect, useState } from 'react';

// Fotos y descripciones desde Wikipedia (gratis, sin clave). Solo existen para lugares que OpenStreetMap enlaza con Wikipedia.
// Texto de Wikipedia bajo licencia CC BY-SA.

export type WikiInfo = {
  title: string;
  extract: string;
  thumbnail: string | null;
  url: string | null;
  lang: string;
};

export const UA = 'ViajaFacil/1.0 (app personal de viajes para Android)';

let active = 0;
const queue: (() => void)[] = [];
async function limited<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= 4) await new Promise<void>((res) => queue.push(res));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    const next = queue.shift();
    if (next) next();
  }
}

async function getJson(url: string): Promise<any | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA }, signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function summary(lang: string, title: string): Promise<WikiInfo | null> {
  const d = await getJson(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`);
  if (!d || d.type === 'disambiguation' || !d.extract) return null;
  return {
    title: String(d.title ?? title),
    extract: String(d.extract),
    thumbnail: d.thumbnail?.source ?? null,
    url: d.content_urls?.mobile?.page ?? d.content_urls?.desktop?.page ?? null,
    lang,
  };
}

async function viaWikidata(qid: string): Promise<{ lang: string; title: string }[]> {
  const d = await getJson(
    `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(qid)}&props=sitelinks&sitefilter=eswiki%7Cenwiki&format=json&origin=*`
  );
  const sl = d?.entities?.[qid]?.sitelinks;
  const out: { lang: string; title: string }[] = [];
  if (sl?.eswiki?.title) out.push({ lang: 'es', title: sl.eswiki.title });
  if (sl?.enwiki?.title) out.push({ lang: 'en', title: sl.enwiki.title });
  return out;
}

async function resolve(wikipedia: string | null, wikidata: string | null): Promise<WikiInfo | null> {
  let tagLang: string | null = null;
  let tagTitle: string | null = null;
  if (wikipedia && wikipedia.includes(':')) {
    const i = wikipedia.indexOf(':');
    tagLang = wikipedia.slice(0, i);
    tagTitle = wikipedia.slice(i + 1);
  }
  if (tagLang === 'es' && tagTitle) {
    const r = await summary('es', tagTitle);
    if (r) return r;
  }
  if (wikidata) {
    for (const c of await viaWikidata(wikidata)) {
      if (c.lang === 'es' && tagLang === 'es' && c.title === tagTitle) continue;
      const r = await summary(c.lang, c.title);
      if (r) return r;
    }
  }
  if (tagLang && tagLang !== 'es' && tagTitle) {
    const r = await summary(tagLang, tagTitle);
    if (r) return r;
  }
  return null;
}

const cache = new Map<string, Promise<WikiInfo | null>>();

export function getWikiInfo(wikipedia: string | null, wikidata: string | null): Promise<WikiInfo | null> {
  if (!wikipedia && !wikidata) return Promise.resolve(null);
  const key = `${wikipedia ?? ''}|${wikidata ?? ''}`;
  let p = cache.get(key);
  if (!p) {
    p = limited(() => resolve(wikipedia, wikidata)).catch(() => null);
    cache.set(key, p);
  }
  return p;
}

// undefined = cargando, null = sin información
export function useWiki(wikipedia: string | null | undefined, wikidata: string | null | undefined): WikiInfo | null | undefined {
  const [info, setInfo] = useState<WikiInfo | null | undefined>(undefined);
  useEffect(() => {
    if (!wikipedia && !wikidata) {
      setInfo(null);
      return;
    }
    let alive = true;
    setInfo(undefined);
    getWikiInfo(wikipedia ?? null, wikidata ?? null).then((r) => {
      if (alive) setInfo(r);
    });
    return () => {
      alive = false;
    };
  }, [wikipedia, wikidata]);
  return info;
}

// Wikimedia solo sirve miniaturas en tamaños estándar; las del resto de tamaños pueden rechazarse.
export function standardThumb(url: string): string {
  return url.replace(/\/(\d+)px-([^\/]+)$/, '/500px-$2');
}

export function shortText(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const dot = cut.lastIndexOf('. ');
  return dot > max * 0.5 ? cut.slice(0, dot + 1) : cut.replace(/\s+\S*$/, '') + '…';
}
