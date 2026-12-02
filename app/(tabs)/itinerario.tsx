import { useCallback, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Modal, Alert } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../src/theme';
import { getCategory } from '../../src/categories';
import { Trip, Place, listTrips, listPlaces, assignPlaceToDay, unassignPlace, saveDayOrder } from '../../src/db';
import { todayISO, daysBetween, addDaysISO, weekdayShort, formatDate } from '../../src/dates';

export default function Itinerario() {
  const router = useRouter();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripId, setTripId] = useState<number | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [modalDay, setModalDay] = useState<number | null>(null);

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
    } catch {
      Alert.alert('Error', 'No se pudo cargar el itinerario.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(tripId);
    }, [load, tripId])
  );

  const reload = () => load(tripId);
  const trip = trips.find((t) => t.id === tripId) ?? null;
  const nDays = trip ? Math.min(60, daysBetween(trip.startDate, trip.endDate) + 1) : 0;
  const byDay = (d: number) => places.filter((p) => p.dayNumber === d).sort((a, b) => (a.dayOrder ?? 0) - (b.dayOrder ?? 0));
  const unassigned = places.filter((p) => p.dayNumber === null);

  const move = async (day: number, idx: number, dir: -1 | 1) => {
    const ids = byDay(day).map((p) => p.id);
    const j = idx + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    try {
      await saveDayOrder(ids);
      await reload();
    } catch {
      Alert.alert('Error', 'No se pudo reordenar.');
    }
  };

  const remove = async (p: Place) => {
    try {
      await unassignPlace(p.id);
      await reload();
    } catch {
      Alert.alert('Error', 'No se pudo quitar el lugar del día.');
    }
  };

  const assign = async (p: Place, day: number) => {
    try {
      await assignPlaceToDay(p.id, day);
      setModalDay(null);
      await reload();
    } catch {
      Alert.alert('Error', 'No se pudo añadir el lugar al día.');
    }
  };

  if (trips.length === 0) {
    return (
      <View style={s.empty}>
        <Ionicons name="calendar" size={52} color={colors.turquoise} />
        <Text style={s.emptyTitle}>Primero crea un viaje</Text>
        <Text style={s.emptyText}>Aquí organizarás las visitas por días. Ve a Inicio y pulsa "Crear viaje nuevo".</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 10 }}>
        {trips.map((t) => (
          <Pressable key={t.id} style={[s.chip, t.id === tripId && s.chipOn]} onPress={() => load(t.id)}>
            <Text style={[s.chipText, t.id === tripId && { color: colors.white }]}>{t.name}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {places.length === 0 && (
          <Text style={s.note}>Este viaje aún no tiene lugares. Añádelos desde la pestaña Descubrir o desde la ficha del viaje.</Text>
        )}
        {unassigned.length > 0 && places.length > 0 && (
          <Text style={s.note}>
            {unassigned.length === 1 ? '1 lugar sin asignar a ningún día' : `${unassigned.length} lugares sin asignar a ningún día`}. Los cambios se guardan solos.
          </Text>
        )}

        {Array.from({ length: nDays }, (_, i) => i + 1).map((day) => {
          const list = byDay(day);
          const iso = trip ? addDaysISO(trip.startDate, day - 1) : '';
          return (
            <View key={day} style={s.day}>
              <Text style={s.dayTitle}>
                Día {day} · {weekdayShort(iso)} {formatDate(iso)}
              </Text>
              {list.length === 0 && <Text style={s.dayEmpty}>Sin visitas previstas</Text>}
              {list.map((p, idx) => {
                const cat = getCategory(p.category);
                return (
                  <View key={p.id} style={s.item}>
                    <Text style={s.order}>{idx + 1}</Text>
                    <Pressable
                      style={{ flex: 1 }}
                      onPress={() => router.push({ pathname: '/lugar', params: { tripId: String(p.tripId), placeId: String(p.id) } })}
                    >
                      <Text style={s.itemName}>{p.name}</Text>
                      <Text style={s.itemSub}>{cat.label}</Text>
                    </Pressable>
                    <Pressable hitSlop={8} style={s.iconBtn} onPress={() => move(day, idx, -1)} disabled={idx === 0}>
                      <Ionicons name="arrow-up" size={20} color={idx === 0 ? colors.border : colors.primary} />
                    </Pressable>
                    <Pressable hitSlop={8} style={s.iconBtn} onPress={() => move(day, idx, 1)} disabled={idx === list.length - 1}>
                      <Ionicons name="arrow-down" size={20} color={idx === list.length - 1 ? colors.border : colors.primary} />
                    </Pressable>
                    <Pressable hitSlop={8} style={s.iconBtn} onPress={() => remove(p)}>
                      <Ionicons name="close-circle" size={22} color={colors.danger} />
                    </Pressable>
                  </View>
                );
              })}
              <Pressable style={s.addBtn} onPress={() => setModalDay(day)}>
                <Ionicons name="add-circle" size={20} color={colors.turquoise} />
                <Text style={s.addText}>Añadir lugar a este día</Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={modalDay !== null} animationType="slide" transparent onRequestClose={() => setModalDay(null)}>
        <View style={s.modalBg}>
          <View style={s.modal}>
            <Text style={s.modalTitle}>Añadir al día {modalDay}</Text>
            <ScrollView style={{ maxHeight: 420 }}>
              {places.length === 0 && <Text style={s.note}>Este viaje no tiene lugares todavía.</Text>}
              {places.map((p) => {
                const cat = getCategory(p.category);
                const here = p.dayNumber === modalDay;
                return (
                  <Pressable key={p.id} style={[s.pick, here && { opacity: 0.5 }]} disabled={here} onPress={() => modalDay !== null && assign(p, modalDay)}>
                    <View style={[s.pickIcon, { backgroundColor: cat.color }]}>
                      <Ionicons name={cat.icon} size={18} color={colors.white} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.itemName}>{p.name}</Text>
                      <Text style={s.itemSub}>
                        {here ? 'Ya está en este día' : p.dayNumber !== null ? `Está en el día ${p.dayNumber} (se moverá aquí)` : 'Sin asignar'}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable style={s.closeBtn} onPress={() => setModalDay(null)}>
              <Text style={s.closeText}>Cerrar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
  note: { fontSize: 13, color: colors.muted, marginBottom: 10, lineHeight: 19 },
  day: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 12 },
  dayTitle: { fontSize: 16, fontWeight: '800', color: colors.primary, marginBottom: 8 },
  dayEmpty: { fontSize: 13, color: colors.muted, marginBottom: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
  order: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.turquoise, color: colors.white, textAlign: 'center', textAlignVertical: 'center', fontWeight: '700', overflow: 'hidden', lineHeight: 24 },
  itemName: { fontSize: 15, fontWeight: '700', color: colors.text },
  itemSub: { fontSize: 12, color: colors.muted },
  iconBtn: { padding: 4 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  addText: { color: colors.turquoise, fontWeight: '700', fontSize: 14 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modal: { backgroundColor: colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 10 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  pickIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  closeBtn: { marginTop: 12, alignItems: 'center', paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.primary },
  closeText: { color: colors.primary, fontWeight: '700', fontSize: 16 },
});
