import { useState } from 'react';
import { ScrollView, View, Text, TextInput, Pressable, StyleSheet, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '../src/theme';
import { createTrip } from '../src/db';
import DateField from '../src/DateField';

function Field(props: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; keyboard?: 'default' | 'numeric'; multiline?: boolean }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>{props.label}</Text>
      <TextInput
        style={[s.input, props.multiline && { height: 90, textAlignVertical: 'top' }]}
        value={props.value}
        onChangeText={props.onChange}
        placeholder={props.placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={props.keyboard ?? 'default'}
        multiline={props.multiline}
      />
    </View>
  );
}

export default function NuevoViaje() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [destination, setDestination] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [travelers, setTravelers] = useState('1');
  const [budget, setBudget] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim()) return Alert.alert('Falta el nombre', 'Escribe un nombre para el viaje.');
    if (!destination.trim()) return Alert.alert('Falta el destino', 'Escribe la ciudad o destino.');
    const startISO = start;
    const endISO = end;
    if (!startISO) return Alert.alert('Falta la fecha de inicio', 'Pulsa en la fecha de inicio y elígela en el calendario.');
    if (!endISO) return Alert.alert('Falta la fecha de fin', 'Pulsa en la fecha de fin y elígela en el calendario.');
    if (endISO < startISO) return Alert.alert('Fechas incorrectas', 'La fecha de fin no puede ser anterior a la de inicio.');
    const n = parseInt(travelers, 10);
    if (!n || n < 1) return Alert.alert('Viajeros', 'Indica al menos 1 viajero.');
    let budgetNum: number | null = null;
    if (budget.trim()) {
      budgetNum = parseFloat(budget.replace(',', '.'));
      if (isNaN(budgetNum) || budgetNum < 0) return Alert.alert('Presupuesto no válido', 'Escribe solo un número, por ejemplo 800.');
    }
    try {
      setSaving(true);
      await createTrip({
        name: name.trim(),
        destination: destination.trim(),
        startDate: startISO,
        endDate: endISO,
        travelers: n,
        budget: budgetNum,
        description: description.trim() || null,
      });
      router.back();
    } catch {
      Alert.alert('Error', 'No se pudo guardar el viaje. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Field label="Nombre del viaje" value={name} onChange={setName} placeholder="Ej.: Escapada a Roma" />
        <Field label="Ciudad o destino" value={destination} onChange={setDestination} placeholder="Ej.: Roma" />
        <DateField
          label="Fecha de inicio"
          value={start}
          onChange={(iso) => {
            setStart(iso);
            if (!end || end < iso) setEnd(iso);
          }}
        />
        <DateField label="Fecha de fin" value={end} onChange={setEnd} minimumISO={start || undefined} />
        <Field label="Número de viajeros" value={travelers} onChange={setTravelers} keyboard="numeric" />
        <Field label="Presupuesto aproximado en € (opcional)" value={budget} onChange={setBudget} placeholder="800" keyboard="numeric" />
        <Field label="Descripción (opcional)" value={description} onChange={setDescription} multiline />
        <Pressable style={[s.btn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
          <Text style={s.btnText}>{saving ? 'Guardando...' : 'Guardar viaje'}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 6 },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.text },
  btn: { backgroundColor: colors.turquoise, borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  btnText: { color: colors.white, fontSize: 17, fontWeight: '700' },
});
