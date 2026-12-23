import { cloneHudLayout, DEFAULT_HUD_PRESETS, DEFAULT_SETTINGS } from '../data/catalog';
import type { GameSettings, HudControlConfig, HudControlId, HudLayoutConfig, HudPresetId } from '../types/game';

const SETTINGS_KEY = 'bf_settings_v1';

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function sanitizeControl(raw: unknown, fallback: HudControlConfig): HudControlConfig {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const c = raw as Partial<HudControlConfig>;
  return {
    x: typeof c.x === 'number' && Number.isFinite(c.x) ? clamp(c.x, 4, 96) : fallback.x,
    y: typeof c.y === 'number' && Number.isFinite(c.y) ? clamp(c.y, 6, 94) : fallback.y,
    size: typeof c.size === 'number' && Number.isFinite(c.size) ? clamp(c.size, 0.55, 1.65) : fallback.size,
    opacity: typeof c.opacity === 'number' && Number.isFinite(c.opacity) ? clamp(c.opacity, 0.15, 1) : fallback.opacity,
    hidden: typeof c.hidden === 'boolean' ? c.hidden : fallback.hidden,
  };
}

function sanitizeHudLayout(raw: unknown): HudLayoutConfig {
  const base = cloneHudLayout(DEFAULT_HUD_PRESETS.thumb);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<Record<HudControlId, unknown>>;
  (Object.keys(base) as HudControlId[]).forEach((id) => {
    base[id] = sanitizeControl(obj[id], base[id]);
  });
  return base;
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS, hudLayout: cloneHudLayout(DEFAULT_HUD_PRESETS.thumb) };
    }
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const preset: HudPresetId =
      parsed.hudPreset === 'thumb' || parsed.hudPreset === 'claw3' || parsed.hudPreset === 'claw4' || parsed.hudPreset === 'custom'
        ? parsed.hudPreset
        : DEFAULT_SETTINGS.hudPreset;
    return {
      language: parsed.language === 'id' || parsed.language === 'en' ? parsed.language : 'en',
      sensitivity: typeof parsed.sensitivity === 'number' ? clamp(parsed.sensitivity, 0.4, 2.4) : DEFAULT_SETTINGS.sensitivity,
      adsSensitivity: typeof parsed.adsSensitivity === 'number' ? clamp(parsed.adsSensitivity, 0.3, 2.0) : DEFAULT_SETTINGS.adsSensitivity,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? clamp(parsed.sfxVolume, 0, 1) : DEFAULT_SETTINGS.sfxVolume,
      graphics:
        parsed.graphics === 'low' ||
        parsed.graphics === 'medium' ||
        parsed.graphics === 'high' ||
        parsed.graphics === 'max'
          ? parsed.graphics
          : DEFAULT_SETTINGS.graphics,
      highFps: parsed.highFps === 'normal' || parsed.highFps === 'high' ? parsed.highFps : DEFAULT_SETTINGS.highFps,
      shadows: typeof parsed.shadows === 'boolean' ? parsed.shadows : DEFAULT_SETTINGS.shadows,
      autoResolution: typeof parsed.autoResolution === 'boolean' ? parsed.autoResolution : DEFAULT_SETTINGS.autoResolution,
      autoLoot: typeof parsed.autoLoot === 'boolean' ? parsed.autoLoot : DEFAULT_SETTINGS.autoLoot,
      aimAssist: typeof parsed.aimAssist === 'boolean' ? parsed.aimAssist : DEFAULT_SETTINGS.aimAssist,
      autoSprint: typeof parsed.autoSprint === 'boolean' ? parsed.autoSprint : DEFAULT_SETTINGS.autoSprint,
      leftFireButton: typeof parsed.leftFireButton === 'boolean' ? parsed.leftFireButton : DEFAULT_SETTINGS.leftFireButton,
      crosshairColor:
        parsed.crosshairColor === '#22c55e' ||
        parsed.crosshairColor === '#f5c400' ||
        parsed.crosshairColor === '#38bdf8' ||
        parsed.crosshairColor === '#ff3b3b' ||
        parsed.crosshairColor === '#ffffff'
          ? parsed.crosshairColor
          : DEFAULT_SETTINGS.crosshairColor,
      showFps: typeof parsed.showFps === 'boolean' ? parsed.showFps : DEFAULT_SETTINGS.showFps,
      hudPreset: preset,
      hudLayout: sanitizeHudLayout(parsed.hudLayout),
    };
  } catch {
    return { ...DEFAULT_SETTINGS, hudLayout: cloneHudLayout(DEFAULT_HUD_PRESETS.thumb) };
  }
}

export function saveSettings(settings: GameSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}
