export const SKIN_IDS = ['truck', 'plane'] as const;
export type SkinId = (typeof SKIN_IDS)[number];

/** The words of each game. Its 3D shapes are under the same id in models.ts. */
export const SKINS: Record<SkinId, { name: string; miss: string }> = {
  truck: { name: 'Fire Truck', miss: 'Miss the cones.' },
  plane: { name: 'Airplane', miss: 'Miss the balloons.' },
};

export const LEVELS = 10;
