export type FieldId = 'street' | 'beach' | 'grass';

export interface PitchConfig {
  /** Pitch length along X in metres. */
  length: number;
  /** Pitch width along Y in metres. */
  width: number;
}

export const PITCH: PitchConfig = {
  length: 40,
  width: 25,
};

export interface FieldConfig {
  /** Higher value slows the ball faster. */
  friction: number;
  /** 0 = no bounce, 1 = full bounce. */
  bounce: number;
  hasWalls: boolean;
  /** Multiplier applied to player movement speed on this surface. */
  playerSpeedMultiplier: number;
  /** Multiplier applied to sprint stamina drain on this surface. */
  staminaDrainMultiplier: number;
}

// Starting values. Tune them while playing.
export const FIELDS: Record<FieldId, FieldConfig> = {
  street: {
    friction: 0.8,
    bounce: 0.7,
    hasWalls: true,
    playerSpeedMultiplier: 1.0,
    staminaDrainMultiplier: 1.0,
  },
  beach: {
    friction: 2.0,
    bounce: 0.3,
    hasWalls: false,
    playerSpeedMultiplier: 0.85,
    staminaDrainMultiplier: 1.45,
  },
  grass: {
    friction: 1.2,
    bounce: 0.55,
    hasWalls: false,
    playerSpeedMultiplier: 1.0,
    staminaDrainMultiplier: 1.0,
  },
};

let uiSelectedField: FieldId | null = null;

export function setSelectedField(field: FieldId): void {
  uiSelectedField = field;
}

export function getSelectedField(): FieldId | null {
  return uiSelectedField;
}
