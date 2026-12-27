import { GRAPHICS_PRESETS, type GraphicsPreset } from './CinematicPostFX';

/** A single preset keeps terrain, vegetation, shadows and post-processing aligned. */
export const ACTIVE_GRAPHICS_PRESET: GraphicsPreset = 'high';
export const ACTIVE_GRAPHICS_CONFIG = GRAPHICS_PRESETS[ACTIVE_GRAPHICS_PRESET];
