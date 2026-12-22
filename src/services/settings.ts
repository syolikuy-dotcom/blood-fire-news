import { DEFAULT_SETTINGS } from '../data/catalog';
import type { GameSettings } from '../types/game';

const SETTINGS_KEY = 'bf_settings_v1';

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      sensitivity: typeof parsed.sensitivity === 'number' ? Math.max(0.4, Math.min(2.2, parsed.sensitivity)) : DEFAULT_SETTINGS.sensitivity,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : DEFAULT_SETTINGS.sfxVolume,
      graphics: parsed.graphics === 'low' || parsed.graphics === 'medium' || parsed.graphics === 'high' ? parsed.graphics : DEFAULT_SETTINGS.graphics,
      autoLoot: typeof parsed.autoLoot === 'boolean' ? parsed.autoLoot : DEFAULT_SETTINGS.autoLoot,
      crosshairColor:
        parsed.crosshairColor === '#22c55e' ||
        parsed.crosshairColor === '#f5c400' ||
        parsed.crosshairColor === '#38bdf8' ||
        parsed.crosshairColor === '#ff3b3b' ||
        parsed.crosshairColor === '#ffffff'
          ? parsed.crosshairColor
          : DEFAULT_SETTINGS.crosshairColor,
      showFps: typeof parsed.showFps === 'boolean' ? parsed.showFps : DEFAULT_SETTINGS.showFps,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}
