import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from './theme';

type Props = { icon: keyof typeof Ionicons.glyphMap; title: string; phase: string; text: string };

export default function Placeholder({ icon, title, phase, text }: Props) {
  return (
    <View style={s.wrap}>
      <View style={s.circle}>
        <Ionicons name={icon} size={44} color={colors.turquoise} />
      </View>
      <Text style={s.title}>{title}</Text>
      <Text style={s.badge}>Pendiente de desarrollar: {phase}</Text>
      <Text style={s.text}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.background },
  circle: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.turquoiseLight, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { fontSize: 22, fontWeight: '700', color: colors.text, marginBottom: 8 },
  badge: { fontSize: 13, fontWeight: '600', color: colors.primary, marginBottom: 12 },
  text: { fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 22 },
});
