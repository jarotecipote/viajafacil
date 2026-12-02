import { useState, ReactNode } from 'react';
import { Image, StyleProp, ImageStyle } from 'react-native';
import { UA, standardThumb } from './wiki';

// Imagen de Wikimedia: se identifica ante el servidor, prueba primero un tamaño estándar de miniatura,
// después la dirección original y, si ninguna carga, muestra la alternativa.
export default function RemoteImage({ uri, style, fallback = null }: { uri: string; style: StyleProp<ImageStyle>; fallback?: ReactNode }) {
  const candidates = Array.from(new Set([standardThumb(uri), uri]));
  const [idx, setIdx] = useState(0);
  if (idx >= candidates.length) return <>{fallback}</>;
  return (
    <Image
      key={candidates[idx]}
      source={{ uri: candidates[idx], headers: { 'User-Agent': UA, Accept: 'image/*' } }}
      style={style}
      resizeMode="cover"
      onError={() => setIdx(idx + 1)}
    />
  );
}
