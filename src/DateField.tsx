import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { colors } from './theme';
import { dateToISO, formatDate, isoToDate, todayISO } from './dates';

type Props = {
  label: string;
  value: string; // AAAA-MM-DD o ''
  onChange: (iso: string) => void;
  minimumISO?: string;
};

export default function DateField({ label, value, onChange, minimumISO }: Props) {
  const [open, setOpen] = useState(false);

  const handle = (event: DateTimePickerEvent, date?: Date) => {
    setOpen(false);
    if (event.type === 'set' && date) onChange(dateToISO(date));
  };

  const base = value || minimumISO || todayISO();

  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>{label}</Text>
      <Pressable style={s.field} onPress={() => setOpen(true)}>
        <Ionicons name="calendar" size={22} color={colors.turquoise} />
        <Text style={[s.text, !value && { color: colors.muted }]}>
          {value ? formatDate(value) : 'Elegir fecha'}
        </Text>
      </Pressable>
      {open && (
        <DateTimePicker
          value={isoToDate(base)}
          mode="date"
          display="calendar"
          minimumDate={minimumISO ? isoToDate(minimumISO) : undefined}
          onChange={handle}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 6 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14 },
  text: { fontSize: 16, color: colors.text },
});
