import { Linking, Alert } from 'react-native';

// Abre la ubicación en la aplicación de mapas que tenga el usuario (desde ahí puede pedir indicaciones).
export async function openDirections(lat: number, lon: number, name: string) {
  const label = encodeURIComponent(name);
  try {
    await Linking.openURL(`geo:${lat},${lon}?q=${lat},${lon}(${label})`);
  } catch {
    try {
      await Linking.openURL(`https://www.openstreetmap.org/directions?to=${lat}%2C${lon}`);
    } catch {
      Alert.alert('No se pudo abrir', 'No se ha podido abrir ninguna aplicación de mapas.');
    }
  }
}
