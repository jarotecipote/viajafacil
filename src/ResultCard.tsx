import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Linking, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from './theme';
import { getCategory } from './categories';
import { FoundPlace, formatDistance } from './search';
import { openDirections } from './maps';
import { useWiki, shortText } from './wiki';
import RemoteImage from './RemoteImage';

type Props = {
  place: FoundPlace;
  big?: boolean;
  added: boolean;
  selected: boolean;
  onToggleSelect: () => void;
  onAdd: () => void;
};

function openUrl(u: string) {
  const url = /^https?:\/\//i.test(u) ? u : `https://${u}`;
  Linking.openURL(url).catch(() => Alert.alert('No se pudo abrir el enlace'));
}

export default function ResultCard({ place: p, big, added, selected, onToggleSelect, onAdd }: Props) {
  const [open, setOpen] = useState(false);
  const wiki = useWiki(p.wikipedia, p.wikidata);
  const cat = getCategory(p.category);
  const photo = wiki?.thumbnail ?? null;
  const iconBadge = (
    <View style={[s.icon, { backgroundColor: cat.color }]}>
      <Ionicons name={cat.icon} size={20} color={colors.white} />
    </View>
  );

  return (
    <View style={[s.card, selected && s.cardSel]}>
      {big && photo ? <RemoteImage uri={photo} style={s.banner} /> : null}
      <Pressable style={s.top} onPress={() => setOpen(!open)}>
        {!big && photo ? (
          <RemoteImage uri={photo} style={s.thumb} fallback={iconBadge} />
        ) : (
          iconBadge
        )}
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{p.name}</Text>
          <Text style={s.sub} numberOfLines={open ? undefined : 1}>
            {p.distanceM !== undefined ? `${formatDistance(p.distanceM)} · ` : ''}
            {cat.label}{p.address ? ` · ${p.address}` : ''}
          </Text>
          {wiki && !open ? (
            <Text style={s.extract} numberOfLines={big ? 3 : 2}>{shortText(wiki.extract, 200)}</Text>
          ) : null}
        </View>
        {!added && (
          <Pressable hitSlop={10} onPress={onToggleSelect}>
            <Ionicons name={selected ? 'checkbox' : 'square-outline'} size={26} color={selected ? colors.turquoise : colors.muted} />
          </Pressable>
        )}
      </Pressable>

      {open && (
        <View style={s.details}>
          {wiki ? (
            <View>
              <Text style={s.detail}>{shortText(wiki.extract, 600)}</Text>
              {wiki.url ? (
                <Pressable onPress={() => openUrl(wiki.url as string)}>
                  <Text style={s.link}>Fuente: Wikipedia (CC BY-SA) · Leer más</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {p.openingHours ? <Text style={s.detail}>Horario: {p.openingHours}</Text> : null}
          {p.website ? (
            <Pressable onPress={() => openUrl(p.website as string)}>
              <Text style={s.link}>Abrir página web</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => openDirections(p.latitude, p.longitude, p.name)}>
            <Text style={s.link}>Cómo llegar</Text>
          </Pressable>
          {!wiki && !p.openingHours && !p.website ? (
            <Text style={s.detail}>No hay más información de este lugar en OpenStreetMap ni en Wikipedia.</Text>
          ) : null}
        </View>
      )}

      <Pressable style={[s.addBtn, added && s.addBtnDone]} onPress={() => !added && onAdd()} disabled={added}>
        <Ionicons name={added ? 'checkmark-circle' : 'add-circle'} size={20} color={added ? colors.turquoise : colors.white} />
        <Text style={[s.addText, added && { color: colors.turquoise }]}>{added ? 'Añadido al viaje' : 'Añadir al viaje'}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, marginTop: 12, overflow: 'hidden' },
  cardSel: { borderColor: colors.turquoise, borderWidth: 2 },
  banner: { width: '100%', height: 160, backgroundColor: colors.border },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 56, height: 56, borderRadius: 12, backgroundColor: colors.border },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  extract: { fontSize: 13, color: colors.text, marginTop: 4, lineHeight: 18 },
  details: { paddingHorizontal: 14, paddingBottom: 10, gap: 8 },
  detail: { fontSize: 14, color: colors.text, lineHeight: 20 },
  link: { fontSize: 14, color: colors.primary, textDecorationLine: 'underline' },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.primary, paddingVertical: 12 },
  addBtnDone: { backgroundColor: colors.turquoise + '22' },
  addText: { color: colors.white, fontSize: 15, fontWeight: '700' },
});
