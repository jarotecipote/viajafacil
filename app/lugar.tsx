import { useEffect, useState } from 'react';
import { ScrollView, View, Text, TextInput, Pressable, StyleSheet, Alert, KeyboardAvoidingView, Platform, Linking } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../src/theme';
import { CATEGORIES } from '../src/categories';
import { createPlace, getPlace, updatePlace, deletePlace, updatePlaceCoords, getTrip } from '../src/db';
import { searchByName, SearchError } from '../src/search';
import { openDirections } from '../src/maps';

export default function LugarForm() {
  const { tripId, placeId } = useLocalSearchParams<{ tripId: string; placeId?: string }>();
  const router = useRouter();
  const editing = !!placeId;
  const [name, setName] = useState('');
  const [category, setCategory] = useState('monumento');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [website, setWebsite] = useState<string | null>(null);
  const [hours, setHours] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!placeId) return;
    getPlace(Number(placeId))
      .then((p) => {
        if (!p) return;
        setName(p.name);
        setCategory(p.category);
        setAddress(p.address ?? '');
        setNotes(p.notes ?? '');
        setWebsite(p.website);
        setHours(p.openingHours);
        if (p.latitude !== null && p.longitude !== null) setCoords({ lat: p.latitude, lon: p.longitude });
      })
      .catch(() => Alert.alert('Error', 'No se pudo cargar el lugar.'));
  }, [placeId]);

  const save = async () => {
    if (!name.trim()) return Alert.alert('Falta el nombre', 'Escribe el nombre del lugar.');
    const data = { name: name.trim(), category, address: address.trim() || null, notes: notes.trim() || null };
    try {
      setSaving(true);
      if (editing) await updatePlace(Number(placeId), data);
      else await createPlace(Number(tripId), data);
      router.back();
    } catch {
      Alert.alert('Error', 'No se pudo guardar el lugar. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const locate = async () => {
    if (!name.trim()) return Alert.alert('Falta el nombre', 'Escribe el nombre del lugar para poder localizarlo.');
    try {
      setLocating(true);
      const trip = await getTrip(Number(tripId));
      const q = [name.trim(), address.trim(), trip?.destination].filter(Boolean).join(', ');
      const found = await searchByName(q);
      if (found.length === 0) {
        return Alert.alert('Sin resultados', 'No se ha encontrado ese lugar. Prueba a escribir una dirección más completa.');
      }
      const f = found[0];
      Alert.alert('¿Es este lugar?', `${f.name}\n${f.address ?? ''}`, [
        { text: 'No', style: 'cancel' },
        {
          text: 'Sí, es este',
          onPress: async () => {
            try {
              await updatePlaceCoords(Number(placeId), f.latitude, f.longitude);
              setCoords({ lat: f.latitude, lon: f.longitude });
            } catch {
              Alert.alert('Error', 'No se pudo guardar la ubicación.');
            }
          },
        },
      ]);
    } catch (e) {
      Alert.alert('No se pudo localizar', e instanceof SearchError ? e.message : 'Ha ocurrido un error inesperado.');
    } finally {
      setLocating(false);
    }
  };

  const remove = () =>
    Alert.alert('Eliminar lugar', `¿Seguro que quieres eliminar "${name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePlace(Number(placeId));
            router.back();
          } catch {
            Alert.alert('Error', 'No se pudo eliminar el lugar.');
          }
        },
      },
    ]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: editing ? 'Editar lugar' : 'Nuevo lugar' }} />
      <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>Nombre del lugar</Text>
        <TextInput style={s.input} value={name} onChangeText={setName} placeholder="Ej.: Museo del Prado" placeholderTextColor={colors.muted} />

        <Text style={[s.label, { marginTop: 14 }]}>Categoría</Text>
        <View style={s.chips}>
          {CATEGORIES.map((c) => {
            const active = c.id === category;
            return (
              <Pressable key={c.id} style={[s.chip, active && { backgroundColor: c.color, borderColor: c.color }]} onPress={() => setCategory(c.id)}>
                <Ionicons name={c.icon} size={16} color={active ? colors.white : c.color} />
                <Text style={[s.chipText, active && { color: colors.white }]}>{c.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[s.label, { marginTop: 14 }]}>Dirección (opcional)</Text>
        <TextInput style={s.input} value={address} onChangeText={setAddress} placeholder="Calle, número, ciudad" placeholderTextColor={colors.muted} />

        <Text style={[s.label, { marginTop: 14 }]}>Notas (opcional)</Text>
        <TextInput style={[s.input, { height: 100, textAlignVertical: 'top' }]} value={notes} onChangeText={setNotes} multiline placeholder="Horarios, ideas, qué quieres ver..." placeholderTextColor={colors.muted} />

        {editing && coords && (
          <Pressable style={s.mapBtn} onPress={() => openDirections(coords.lat, coords.lon, name)}>
            <Ionicons name="navigate" size={18} color={colors.primary} />
            <Text style={s.mapBtnText}>Cómo llegar</Text>
          </Pressable>
        )}
        {editing && !coords && (
          <Pressable style={[s.mapBtn, locating && { opacity: 0.6 }]} onPress={locate} disabled={locating}>
            <Ionicons name="location" size={18} color={colors.primary} />
            <Text style={s.mapBtnText}>{locating ? 'Buscando...' : 'Localizar en el mapa (necesita Internet)'}</Text>
          </Pressable>
        )}
        {hours ? <Text style={s.info}>Horario: {hours}</Text> : null}
        {website ? (
          <Pressable onPress={() => Linking.openURL(/^https?:\/\//i.test(website) ? website : `https://${website}`).catch(() => Alert.alert('No se pudo abrir el enlace'))}>
            <Text style={[s.info, { color: colors.primary, textDecorationLine: 'underline' }]}>Abrir página web</Text>
          </Pressable>
        ) : null}

        <Pressable style={[s.btn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
          <Text style={s.btnText}>{saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Añadir al viaje'}</Text>
        </Pressable>
        {editing && (
          <Pressable style={s.delBtn} onPress={remove}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
            <Text style={s.delText}>Eliminar lugar</Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 6 },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 9 },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  mapBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: colors.primary, borderRadius: 14, paddingVertical: 12, marginTop: 18 },
  mapBtnText: { color: colors.primary, fontSize: 15, fontWeight: '700' },
  info: { fontSize: 14, color: colors.text, marginTop: 14 },
  btn: { backgroundColor: colors.turquoise, borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 22 },
  btnText: { color: colors.white, fontSize: 17, fontWeight: '700' },
  delBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 16, paddingVertical: 14, marginTop: 12, borderWidth: 1, borderColor: colors.danger },
  delText: { color: colors.danger, fontSize: 16, fontWeight: '700' },
});
