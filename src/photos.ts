import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { addPhoto } from './db';

// Elige fotos de la galería, las copia al almacenamiento de la app (para que no se pierdan) y las guarda.
export async function pickAndStorePhotos(placeId: number): Promise<number> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: 10,
    quality: 0.8,
  });
  if (result.canceled) return 0;
  const dir = `${FileSystem.documentDirectory}photos/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  let n = 0;
  for (const asset of result.assets) {
    const ext = (asset.uri.split('.').pop() || 'jpg').split('?')[0].slice(0, 5);
    const dest = `${dir}${Date.now()}-${n}.${ext}`;
    await FileSystem.copyAsync({ from: asset.uri, to: dest });
    await addPhoto(placeId, dest);
    n++;
  }
  return n;
}

export async function removePhotoFile(uri: string) {
  await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
}
