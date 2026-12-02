import { View, Text, Pressable, StyleSheet, Linking } from 'react-native';
import { colors } from './theme';
import { useWiki, shortText } from './wiki';
import RemoteImage from './RemoteImage';

// Foto y descripción de Wikipedia para un lugar (si existe). No muestra nada si no hay información.
export default function WikiCard({ wikipedia, wikidata }: { wikipedia: string | null; wikidata: string | null }) {
  const info = useWiki(wikipedia, wikidata);
  if (!info) return null;
  return (
    <View style={s.box}>
      {info.thumbnail ? (
        <RemoteImage uri={info.thumbnail} style={s.img} fallback={<Text style={s.src}>No se ha podido cargar la foto.</Text>} />
      ) : null}
      <Text style={s.text}>{shortText(info.extract, 700)}</Text>
      {info.url ? (
        <Pressable onPress={() => Linking.openURL(info.url as string).catch(() => {})}>
          <Text style={s.link}>Fuente: Wikipedia (CC BY-SA) · Leer más</Text>
        </Pressable>
      ) : (
        <Text style={s.src}>Fuente: Wikipedia (CC BY-SA)</Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  box: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', marginBottom: 16 },
  img: { width: '100%', height: 190, backgroundColor: colors.border },
  text: { fontSize: 14, color: colors.text, lineHeight: 21, padding: 14, paddingBottom: 6 },
  link: { fontSize: 12, color: colors.primary, textDecorationLine: 'underline', paddingHorizontal: 14, paddingBottom: 12 },
  src: { fontSize: 12, color: colors.muted, paddingHorizontal: 14, paddingBottom: 12 },
});
