import { Ionicons } from '@expo/vector-icons';

export type Category = { id: string; label: string; icon: keyof typeof Ionicons.glyphMap; color: string };

export const CATEGORIES: Category[] = [
  { id: 'monumento', label: 'Monumentos', icon: 'business', color: '#1565C0' },
  { id: 'museo', label: 'Museos', icon: 'color-palette', color: '#6A1B9A' },
  { id: 'naturaleza', label: 'Naturaleza', icon: 'leaf', color: '#2E7D32' },
  { id: 'ocio', label: 'Ocio', icon: 'ticket', color: '#EF6C00' },
  { id: 'compras', label: 'Compras', icon: 'bag', color: '#AD1457' },
  { id: 'gastronomia', label: 'Gastronomía', icon: 'fast-food', color: '#D84315' },
  { id: 'hotel', label: 'Hotel', icon: 'bed', color: '#00838F' },
  { id: 'restaurante', label: 'Restaurante', icon: 'restaurant', color: '#C62828' },
  { id: 'otro', label: 'Otros', icon: 'location', color: '#546E7A' },
];

export function getCategory(id: string): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}
