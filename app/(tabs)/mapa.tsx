import { useCallback, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import * as Location from 'expo-location';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../src/theme';
import { getCategory } from '../../src/categories';
import { Trip, Place, listTrips, listPlaces } from '../../src/db';
import { todayISO } from '../../src/dates';
import { buildMapHtml, MapMarker } from '../../src/mapHtml';
import { openDirections } from '../../src/maps';

function glyphFor(category: string): string {
  if (category === 'hotel') return '🛏️';
  if (category === 'restaurante' || category === 'gastronomia') return '🍴';
  return '📍';
}

export default function Mapa() {
  const router = useRouter();
  const webRef = useRef<WebView>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripId, setTripId] = useState<number | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [selected, setSelected] = useState<Place | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (wanted: number | null) => {
    try {
      const all = await listTrips();
      setTrips(all);
      let id = wanted;
      if (id === null || !all.some((t) => t.id === id)) {
        const today = todayISO();
        const next = all.find((t) => t.endDate >= today) ?? all[0];
        id = next ? next.id : null;
      }
      setTripId(id);
      setPlaces(id !== null ? await listPlaces(id) : []);
      setSelected(null);
      setError(null);
    } catch {
      setError('No se pudieron cargar los lugares.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(tripId);
    }, [load, tripId])
  );

  const located = places.filter((p) => p.latitude !== null && p.longitude !== null);
  const missing = places.length - located.length;

  const markers: MapMarker[] = useMemo(
    () =>
      located.map((p) => ({
        id: p.id,
        lat: p.latitude as number,
        lon: p.longitude as number,
        name: p.name,
        color: getCategory(p.category).color,
        glyph: glyphFor(p.category),
      })),
    [places] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const html = useMemo(() => buildMapHtml(markers), [markers]);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type === 'select') setSelected(places.find((p) => p.id === msg.id) ?? null);
      if (msg.type === 'clear') setSelected(null);
    } catch {
      /* ignorar */
    }
  };

  const showMe = async () => {
    try {
      setLocating(true);
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        Alert.alert('Permiso necesario', 'Para mostrar tu ubicación hay que permitir el acceso a la ubicación en los ajustes del teléfono.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      webRef.current?.injectJavaScript(`window.setUser(${pos.coords.latitude}, ${pos.coords.longitude}); true;`);
    } catch {
      Alert.alert('No se pudo obtener la ubicación', 'Comprueba que el GPS está activado e inténtalo de nuevo.');
    } finally {
      setLocating(false);
    }
  };

  if (trips.length === 0) {
    return (
      <View style={s.empty}>
        <Ionicons name="map" size={52} color={colors.turquoise} />
        <Text style={s.emptyTitle}>Primero crea un viaje</Text>
        <Text style={s.emptyText}>En el mapa verás los lugares de tu viaje. Ve a Inicio y pulsa "Crear viaje nuevo".</Text>
      </View>
    );
  }

  const cat = selected ? getCategory(selected.category) : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: 10 }}>
          {trips.map((t) => (
            <Pressable key={t.id} style={[s.chip, t.id === tripId && s.chipOn]} onPress={() => load(t.id)}>
              <Text style={[s.chipText, t.id === tripId && { color: colors.white }]}>{t.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <Text style={s.note}>
          El mapa necesita Internet para cargarse.
          {missing > 0 ? ` ${missing === 1 ? '1 lugar no tiene' : `${missing} lugares no tienen`} ubicación y no aparece. Ábrelo y pulsa "Localizar en el mapa".` : ''}
        </Text>
        {error && <Text style={s.error}>{error}</Text>}
      </View>

      <View style={{ flex: 1 }}>
        <WebView
          key={`${tripId}-${markers.map((m) => m.id).join('-')}`}
          ref={webRef}
          originWhitelist={['*']}
          source={{ html, baseUrl: 'https://github.com/jarotecipote/viajafacil' }}
          javaScriptEnabled
          onMessage={onMessage}
          startInLoadingState
          renderLoading={() => <ActivityIndicator style={StyleSheet.absoluteFill} color={colors.turquoise} />}
        />
        <Pressable style={s.fab} onPress={showMe} disabled={locating}>
          {locating ? <ActivityIndicator color={colors.white} /> : <Ionicons name="locate" size={26} color={colors.white} />}
        </Pressable>
        {markers.length === 0 && (
          <View style={s.overlay} pointerEvents="none">
            <Text style={s.overlayText}>Este viaje aún no tiene lugares con ubicación. Añádelos desde la pestaña Descubrir.</Text>
          </View>
        )}
        {selected && cat && (
          <View style={s.card}>
            <View style={s.cardHead}>
              <View style={[s.icon, { backgroundColor: cat.color }]}>
                <Ionicons name={cat.icon} size={20} color={colors.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{selected.name}</Text>
                <Text style={s.sub}>{cat.label}{selected.address ? ` · ${selected.address}` : ''}</Text>
              </View>
            </View>
            {selected.openingHours ? <Text style={s.sub}>Horario: {selected.openingHours}</Text> : null}
            <View style={s.btns}>
              <Pressable style={s.btnMain} onPress={() => openDirections(selected.latitude as number, selected.longitude as number, selected.name)}>
                <Ionicons name="navigate" size={18} color={colors.white} />
                <Text style={s.btnMainText}>Cómo llegar</Text>
              </Pressable>
              <Pressable style={s.btnSec} onPress={() => router.push({ pathname: '/lugar', params: { tripId: String(selected.tripId), placeId: String(selected.id) } })}>
                <Text style={s.btnSecText}>Ver / editar</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.background },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: colors.text, marginTop: 12 },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 8, lineHeight: 22 },
  chip: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, marginRight: 8 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  note: { fontSize: 12, color: colors.muted, paddingHorizontal: 12, paddingBottom: 8 },
  error: { color: colors.danger, paddingHorizontal: 12, paddingBottom: 6 },
  fab: { position: 'absolute', right: 14, top: 14, width: 52, height: 52, borderRadius: 26, backgroundColor: colors.turquoise, alignItems: 'center', justifyContent: 'center', elevation: 4 },
  overlay: { position: 'absolute', left: 16, right: 16, top: 80, backgroundColor: 'rgba(16,37,63,0.85)', borderRadius: 14, padding: 14 },
  overlayText: { color: colors.white, fontSize: 14, textAlign: 'center' },
  card: { position: 'absolute', left: 12, right: 12, bottom: 12, backgroundColor: colors.white, borderRadius: 18, padding: 14, elevation: 6, gap: 8 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.muted },
  btns: { flexDirection: 'row', gap: 10, marginTop: 4 },
  btnMain: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.turquoise, borderRadius: 12, paddingVertical: 12 },
  btnMainText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  btnSec: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: colors.primary, paddingVertical: 12 },
  btnSecText: { color: colors.primary, fontSize: 15, fontWeight: '700' },
});
