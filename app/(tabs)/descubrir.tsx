import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, ActivityIndicator, Switch, Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../src/theme';
import { CATEGORIES, getCategory } from '../../src/categories';
import { Trip, Place, listTrips, listPlaces, createPlace, listOsmIds } from '../../src/db';
import { todayISO } from '../../src/dates';
import { FoundPlace, SearchError, searchByName, geocodeCity, searchAround, searchNearby } from '../../src/search';
import ResultCard from '../../src/ResultCard';

const AUTO_CATEGORIES = CATEGORIES.filter((c) => c.id !== 'hotel' && c.id !== 'restaurante');
type Mode = 'top' | 'nombre' | 'ciudad' | 'cerca';
type Sort = 'recomendado' | 'cercania' | 'nombre';
const RADII = [1000, 2000, 5000];

// Los "imprescindibles" se guardan por viaje para no repetir la búsqueda al cambiar de pestaña.
const topCache = new Map<number, FoundPlace[]>();

export default function Descubrir() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripId, setTripId] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>('top');
  const [query, setQuery] = useState('');
  const [nearDest, setNearDest] = useState(true);
  const [city, setCity] = useState('');
  const [cats, setCats] = useState<string[]>(['monumento', 'museo']);
  const [kind, setKind] = useState<'hotel' | 'restaurante'>('hotel');
  const [radius, setRadius] = useState(2000);
  const [centerId, setCenterId] = useState<number | null>(null);
  const [tripPlaces, setTripPlaces] = useState<Place[]>([]);
  const [results, setResults] = useState<FoundPlace[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [added, setAdded] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [sort, setSort] = useState<Sort>('recomendado');
  const [fWeb, setFWeb] = useState(false);
  const [fHours, setFHours] = useState(false);
  const [fWiki, setFWiki] = useState(false);

  const trip = trips.find((t) => t.id === tripId) ?? null;

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const all = await listTrips();
          setTrips(all);
          setTripId((cur) => {
            if (cur !== null && all.some((t) => t.id === cur)) return cur;
            const today = todayISO();
            const next = all.find((t) => t.endDate >= today) ?? all[0];
            return next ? next.id : null;
          });
        } catch {
          setError('No se pudieron cargar tus viajes.');
        }
      })();
    }, [])
  );

  const refreshTripData = useCallback((id: number) => {
    listOsmIds(id).then(setAdded).catch(() => setAdded([]));
    listPlaces(id)
      .then((ps) => setTripPlaces(ps.filter((p) => p.latitude !== null && p.longitude !== null)))
      .catch(() => setTripPlaces([]));
  }, []);

  const resetView = () => {
    setResults([]);
    setSearched(false);
    setError(null);
    setSelected([]);
    setSort('recomendado');
    setFWeb(false);
    setFHours(false);
    setFWiki(false);
  };

  useEffect(() => {
    if (tripId === null) return;
    refreshTripData(tripId);
    const t = trips.find((x) => x.id === tripId);
    if (t) setCity(t.destination);
    setCenterId(null);
    resetView();
  }, [tripId]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (force = false) => {
    if (!trip) return;
    setError(null);
    setSelected([]);
    try {
      setLoading(true);
      let found: FoundPlace[];
      if (mode === 'top') {
        const cached = topCache.get(trip.id);
        if (cached && !force) {
          setResults(cached);
          setSearched(true);
          return;
        }
        const pos = await geocodeCity(trip.destination);
        const all = await searchAround(pos.lat, pos.lon, ['monumento', 'museo', 'naturaleza'], 8000);
        found = all.filter((p) => p.notable).slice(0, 15);
        topCache.set(trip.id, found);
      } else if (mode === 'nombre') {
        const q = query.trim();
        if (!q) return Alert.alert('Falta el nombre', 'Escribe el nombre del lugar que buscas.');
        found = await searchByName(nearDest ? `${q}, ${trip.destination}` : q);
      } else if (mode === 'ciudad') {
        const c = city.trim();
        if (!c) return Alert.alert('Falta la ciudad', 'Escribe la ciudad que quieres explorar.');
        if (cats.length === 0) return Alert.alert('Elige categorías', 'Marca al menos una categoría.');
        const pos = await geocodeCity(c);
        found = await searchAround(pos.lat, pos.lon, cats);
      } else {
        let lat: number;
        let lon: number;
        const center = tripPlaces.find((p) => p.id === centerId);
        if (center) {
          lat = center.latitude as number;
          lon = center.longitude as number;
        } else {
          const pos = await geocodeCity(trip.destination);
          lat = pos.lat;
          lon = pos.lon;
        }
        found = await searchNearby(lat, lon, kind, radius);
      }
      setResults(found);
      setSearched(true);
    } catch (e) {
      setResults([]);
      setSearched(false);
      setError(e instanceof SearchError ? e.message : 'Ha ocurrido un error inesperado en la búsqueda.');
    } finally {
      setLoading(false);
    }
  };

  // "Imprescindibles" se lanza solos al abrir la pestaña o cambiar de viaje.
  useEffect(() => {
    if (mode === 'top' && trip) run(false);
  }, [mode, tripId, trips.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const view = useMemo(() => {
    let v = results.filter((p) => (!fWeb || !!p.website) && (!fHours || !!p.openingHours) && (!fWiki || p.notable));
    if (sort === 'cercania') v = [...v].sort((a, b) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity));
    if (sort === 'nombre') v = [...v].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    return v;
  }, [results, sort, fWeb, fHours, fWiki]);

  const hasDistance = results.some((p) => p.distanceM !== undefined);

  const toInput = (p: FoundPlace) => ({
    name: p.name,
    category: p.category,
    address: p.address,
    notes: null,
    latitude: p.latitude,
    longitude: p.longitude,
    source: 'osm',
    website: p.website,
    openingHours: p.openingHours,
    osmId: p.osmId,
    wikipedia: p.wikipedia ?? null,
    wikidata: p.wikidata ?? null,
  });

  const addOne = async (p: FoundPlace) => {
    if (!trip) return;
    try {
      await createPlace(trip.id, toInput(p));
      refreshTripData(trip.id);
    } catch {
      Alert.alert('Error', 'No se pudo añadir el lugar al viaje.');
    }
  };

  const addSelected = async () => {
    if (!trip) return;
    const list = view.filter((p) => selected.includes(p.osmId) && !added.includes(p.osmId));
    let ok = 0;
    for (const p of list) {
      try {
        await createPlace(trip.id, toInput(p));
        ok++;
      } catch {
        /* se sigue con el resto */
      }
    }
    setSelected([]);
    refreshTripData(trip.id);
    if (ok === list.length) Alert.alert('Listo', ok === 1 ? '1 lugar añadido al viaje.' : `${ok} lugares añadidos al viaje.`);
    else Alert.alert('Atención', `Se han añadido ${ok} de ${list.length} lugares. Inténtalo de nuevo con los que faltan.`);
  };

  const toggleSel = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const selectable = view.filter((p) => !added.includes(p.osmId));
  const allSelected = selectable.length > 0 && selectable.every((p) => selected.includes(p.osmId));
  const toggleCat = (id: string) => setCats((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  if (trips.length === 0) {
    return (
      <View style={s.empty}>
        <Ionicons name="compass" size={52} color={colors.turquoise} />
        <Text style={s.emptyTitle}>Primero crea un viaje</Text>
        <Text style={s.emptyText}>Los lugares que encuentres se añaden a un viaje. Ve a Inicio y pulsa "Crear viaje nuevo".</Text>
      </View>
    );
  }

  const modeBtn = (m: Mode, label: string) => (
    <Pressable key={m} style={[s.mode, mode === m && s.modeOn]} onPress={() => { setMode(m); resetView(); }}>
      <Text style={[s.modeText, mode === m && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );

  const pill = (label: string, on: boolean, onPress: () => void) => (
    <Pressable key={label} style={[s.pill, on && s.pillOn]} onPress={onPress}>
      <Text style={[s.pillText, on && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: selected.length > 0 ? 110 : 40 }} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>Añadir lugares a este viaje</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
          {trips.map((t) => (
            <Pressable key={t.id} style={[s.tripChip, t.id === tripId && s.tripChipOn]} onPress={() => setTripId(t.id)}>
              <Text style={[s.tripChipText, t.id === tripId && { color: colors.white }]}>{t.name}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
          <View style={s.modes}>
            {modeBtn('top', 'Imprescindibles')}
            {modeBtn('nombre', 'Por nombre')}
            {modeBtn('ciudad', 'Explorar')}
            {modeBtn('cerca', 'Hoteles y comer')}
          </View>
        </ScrollView>

        {mode === 'top' && (
          <Text style={s.help}>Lo más conocido de {trip?.destination}: lugares con página en Wikipedia, con foto y descripción cuando existen.</Text>
        )}

        {mode === 'nombre' && (
          <View>
            <TextInput style={s.input} value={query} onChangeText={setQuery} placeholder="Ej.: Museo del Prado" placeholderTextColor={colors.muted} returnKeyType="search" onSubmitEditing={() => run(true)} />
            <View style={s.switchRow}>
              <Text style={s.switchText}>Buscar cerca de {trip?.destination}</Text>
              <Switch value={nearDest} onValueChange={setNearDest} trackColor={{ true: colors.turquoise }} />
            </View>
          </View>
        )}

        {mode === 'ciudad' && (
          <View>
            <TextInput style={s.input} value={city} onChangeText={setCity} placeholder="Ciudad" placeholderTextColor={colors.muted} />
            <Text style={[s.label, { marginTop: 12 }]}>Categorías</Text>
            <View style={s.chips}>
              {AUTO_CATEGORIES.map((c) => {
                const on = cats.includes(c.id);
                return (
                  <Pressable key={c.id} style={[s.chip, on && { backgroundColor: c.color, borderColor: c.color }]} onPress={() => toggleCat(c.id)}>
                    <Ionicons name={c.icon} size={16} color={on ? colors.white : c.color} />
                    <Text style={[s.chipText, on && { color: colors.white }]}>{c.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {mode === 'cerca' && (
          <View>
            <Text style={s.label}>¿Qué buscas?</Text>
            <View style={s.chips}>
              {(['hotel', 'restaurante'] as const).map((k) => {
                const c = getCategory(k);
                const on = kind === k;
                return (
                  <Pressable key={k} style={[s.chip, on && { backgroundColor: c.color, borderColor: c.color }]} onPress={() => setKind(k)}>
                    <Ionicons name={c.icon} size={16} color={on ? colors.white : c.color} />
                    <Text style={[s.chipText, on && { color: colors.white }]}>{k === 'hotel' ? 'Hoteles' : 'Restaurantes'}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[s.label, { marginTop: 12 }]}>Cerca de</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Pressable style={[s.tripChip, centerId === null && s.tripChipOn]} onPress={() => setCenterId(null)}>
                <Text style={[s.tripChipText, centerId === null && { color: colors.white }]}>Destino: {trip?.destination}</Text>
              </Pressable>
              {tripPlaces.map((p) => (
                <Pressable key={p.id} style={[s.tripChip, centerId === p.id && s.tripChipOn]} onPress={() => setCenterId(p.id)}>
                  <Text style={[s.tripChipText, centerId === p.id && { color: colors.white }]}>{p.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Text style={[s.label, { marginTop: 12 }]}>Distancia máxima</Text>
            <View style={s.chips}>
              {RADII.map((r) => (
                <Pressable key={r} style={[s.chip, radius === r && { backgroundColor: colors.primary, borderColor: colors.primary }]} onPress={() => setRadius(r)}>
                  <Text style={[s.chipText, radius === r && { color: colors.white }]}>{r / 1000} km</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        <Pressable style={[s.searchBtn, loading && { opacity: 0.6 }]} onPress={() => run(true)} disabled={loading}>
          <Ionicons name={mode === 'top' ? 'refresh' : 'search'} size={22} color={colors.white} />
          <Text style={s.searchText}>{loading ? 'Buscando...' : mode === 'top' ? 'Actualizar' : 'Buscar'}</Text>
        </Pressable>
        <Text style={s.hint}>Esta función necesita Internet.</Text>

        {loading && <ActivityIndicator style={{ marginTop: 16 }} color={colors.turquoise} />}
        {error && <Text style={s.error}>{error}</Text>}
        {searched && !loading && results.length === 0 && (
          <Text style={s.noRes}>
            {mode === 'top'
              ? 'No hay lugares destacados con página en Wikipedia en este destino. Prueba "Explorar" o "Por nombre".'
              : 'No se han encontrado resultados. Prueba con otro nombre, otras categorías o más distancia.'}
          </Text>
        )}
        {mode === 'cerca' && searched && results.length > 0 && (
          <Text style={s.noRes}>OpenStreetMap no ofrece fotos, precios ni valoraciones. Para reservar, usa la web del establecimiento si la tiene.</Text>
        )}

        {results.length > 0 && (
          <View style={{ marginTop: 16 }}>
            <Text style={s.label}>Ordenar</Text>
            <View style={s.pills}>
              {pill('Recomendado', sort === 'recomendado', () => setSort('recomendado'))}
              {hasDistance && pill('Cercanía', sort === 'cercania', () => setSort('cercania'))}
              {pill('Nombre', sort === 'nombre', () => setSort('nombre'))}
            </View>
            <Text style={[s.label, { marginTop: 10 }]}>Mostrar solo</Text>
            <View style={s.pills}>
              {pill('Con web', fWeb, () => setFWeb(!fWeb))}
              {pill('Con horario', fHours, () => setFHours(!fHours))}
              {pill('Con Wikipedia', fWiki, () => setFWiki(!fWiki))}
            </View>
            <View style={s.countRow}>
              <Text style={s.count}>{view.length === 1 ? '1 resultado' : `${view.length} resultados`}</Text>
              {selectable.length > 0 && (
                <Pressable onPress={() => setSelected(allSelected ? [] : selectable.map((p) => p.osmId))}>
                  <Text style={s.selAll}>{allSelected ? 'Quitar selección' : 'Seleccionar todos'}</Text>
                </Pressable>
              )}
            </View>
            {view.length === 0 && <Text style={s.noRes}>Ningún resultado cumple los filtros elegidos.</Text>}
          </View>
        )}

        {view.map((p) => (
          <ResultCard
            key={p.key}
            place={p}
            big={mode === 'top'}
            added={added.includes(p.osmId)}
            selected={selected.includes(p.osmId)}
            onToggleSelect={() => toggleSel(p.osmId)}
            onAdd={() => addOne(p)}
          />
        ))}

        <Text style={s.attr}>Datos © OpenStreetMap contributors · Textos de Wikipedia (CC BY-SA)</Text>
      </ScrollView>

      {selected.length > 0 && (
        <View style={s.bar}>
          <Pressable style={s.barBtn} onPress={addSelected}>
            <Ionicons name="add-circle" size={22} color={colors.white} />
            <Text style={s.barText}>{selected.length === 1 ? 'Añadir 1 lugar al viaje' : `Añadir ${selected.length} lugares al viaje`}</Text>
          </Pressable>
          <Pressable style={s.barClear} onPress={() => setSelected([])}>
            <Text style={s.barClearText}>Cancelar</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.background },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: colors.text, marginTop: 12 },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 8, lineHeight: 22 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 8 },
  help: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  tripChip: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, marginRight: 8 },
  tripChipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tripChipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  modes: { flexDirection: 'row', backgroundColor: colors.turquoiseLight, borderRadius: 14, padding: 4, gap: 4 },
  mode: { paddingVertical: 11, paddingHorizontal: 14, borderRadius: 11, alignItems: 'center' },
  modeOn: { backgroundColor: colors.primary },
  modeText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.text },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  switchText: { flex: 1, fontSize: 14, color: colors.text, marginRight: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 9 },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  searchBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.turquoise, borderRadius: 16, paddingVertical: 15, marginTop: 16 },
  searchText: { color: colors.white, fontSize: 17, fontWeight: '700' },
  hint: { textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: 6 },
  error: { color: colors.danger, marginTop: 14, fontSize: 14, lineHeight: 20 },
  noRes: { color: colors.muted, marginTop: 14, fontSize: 14, lineHeight: 20 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
  pillOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { fontSize: 13, fontWeight: '600', color: colors.text },
  countRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  count: { fontSize: 13, color: colors.muted },
  selAll: { fontSize: 14, fontWeight: '700', color: colors.primary },
  attr: { textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: 22 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border, padding: 12, flexDirection: 'row', gap: 10, elevation: 10 },
  barBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.turquoise, borderRadius: 14, paddingVertical: 14 },
  barText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  barClear: { justifyContent: 'center', paddingHorizontal: 14 },
  barClearText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
});
