import { IngredientType } from './types';

const iconMap = new Map<IngredientType, string>();

export function setIngredientIcon(type: IngredientType, dataUrl: string): void {
  iconMap.set(type, dataUrl);
}

export function getIngredientIcon(type: IngredientType): string | null {
  return iconMap.get(type) ?? null;
}
