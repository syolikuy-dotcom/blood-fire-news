import { useRef, useState } from 'react';
import { Check, Eye, EyeOff, RotateCcw, X, SlidersHorizontal } from 'lucide-react';
import { cloneHudLayout, DEFAULT_HUD_PRESETS, HUD_CONTROL_META } from '../data/catalog';
import { getT } from '../services/i18n';
import type { GameSettings, HudControlConfig, HudControlId, HudLayoutConfig, HudPresetId } from '../types/game';
import { TacticalIcon, type TacticalIconId } from './Icons';

interface CustomHudEditorProps {
  settings: GameSettings;
  onSave: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

const CONTROL_IDS: HudControlId[] = [
  'joystick',
  'fire',
  'leftFire',
  'ads',
  'jump',
  'crouch',
  'prone',
  'reload',
  'gloo',
  'frag',
  'smoke',
  'medkit',
  'skill',
];

const CONTROL_ICON: Record<Exclude<HudControlId, 'joystick'>, TacticalIconId> = {
  fire: 'fire',
  leftFire: 'leftFire',
  ads: 'scope',
  jump: 'jump',
  crouch: 'crouch',
  prone: 'prone',
  reload: 'reload',
  gloo: 'gloo',
  frag: 'frag',
  smoke: 'smoke',
  medkit: 'medkit',
  skill: 'skill',
};

const CONTROL_EN_LABELS: Record<HudControlId, { label: string; shortLabel: string }> = {
  joystick: { label: 'Move Joystick', shortLabel: 'MOVE' },
  fire: { label: 'Primary Fire', shortLabel: 'FIRE' },
  leftFire: { label: 'Left Fire', shortLabel: 'FIRE L' },
  ads: { label: 'Scope / ADS', shortLabel: 'SCOPE' },
  jump: { label: 'Jump / Vault', shortLabel: 'JUMP' },
  crouch: { label: 'Crouch / Slide', shortLabel: 'CROUCH' },
  prone: { label: 'Prone', shortLabel: 'PRONE' },
  reload: { label: 'Reload', shortLabel: 'RELOAD' },
  gloo: { label: 'Gloo Wall', shortLabel: 'GLOO' },
  frag: { label: 'Frag Grenade', shortLabel: 'FRAG' },
  smoke: { label: 'Smoke Grenade', shortLabel: 'SMOKE' },
  medkit: { label: 'Medkit', shortLabel: 'MEDKIT' },
  skill: { label: 'Operator Skill', shortLabel: 'SKILL' },
};

const CONTROL_ACCENT: Record<HudControlId, string> = {
  joystick: 'border-white/55 bg-white/12',
  fire: 'border-[#f5c400] bg-[#e0202a]/85 text-white',
  leftFire: 'border-[#f5c400]/80 bg-[#e0202a]/70 text-white',
  ads: 'border-white/50 bg-[#0d1118]/80 text-white',
  jump: 'border-white/50 bg-[#0d1118]/80 text-white',
  crouch: 'border-white/50 bg-[#0d1118]/80 text-white',
  prone: 'border-white/50 bg-[#0d1118]/80 text-white',
  reload: 'border-white/50 bg-[#0d1118]/80 text-white',
  gloo: 'border-[#22d3ee]/80 bg-[#0d1118]/82 text-[#67e8f9]',
  frag: 'border-[#f97316]/80 bg-[#0d1118]/82 text-[#fdba74]',
  smoke: 'border-white/60 bg-[#0d1118]/82 text-white',
  medkit: 'border-[#22c55e]/80 bg-[#0d1118]/82 text-[#86efac]',
  skill: 'border-[#38bdf8]/85 bg-[#0d1118]/85 text-[#38bdf8]',
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function CustomHudEditor({ settings, onSave, onClose }: CustomHudEditorProps) {
  const lang = settings.language || 'en';
  const t = getT(lang);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    id: HudControlId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const [preset, setPreset] = useState<HudPresetId>(settings.hudPreset || 'thumb');
  const [layout, setLayout] = useState<HudLayoutConfig>(() => cloneHudLayout(settings.hudLayout || DEFAULT_HUD_PRESETS.thumb));
  const [selected, setSelected] = useState<HudControlId>('fire');
  const [collapsed, setCollapsed] = useState(false);

  const selectedCfg = layout[selected];
  const selectedMeta = HUD_CONTROL_META[selected];
  const selectedLabel = lang === 'id' ? selectedMeta.label : CONTROL_EN_LABELS[selected].label;
  const panelAtBottom = selectedCfg.y < 36;

  const updateControl = (id: HudControlId, patch: Partial<HudControlConfig>) => {
    setLayout((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
    setPreset('custom');
  };

  const applyPreset = (id: 'thumb' | 'claw3' | 'claw4') => {
    setLayout(cloneHudLayout(DEFAULT_HUD_PRESETS[id]));
    setPreset(id);
  };

  const handleReset = () => {
    const base = preset === 'claw3' || preset === 'claw4' ? preset : 'thumb';
    setLayout(cloneHudLayout(DEFAULT_HUD_PRESETS[base]));
    setPreset(base);
  };

  const handleSave = () => {
    onSave({
      hudPreset: preset,
      hudLayout: cloneHudLayout(layout),
      leftFireButton: !layout.leftFire.hidden,
    });
    onClose();
  };

  const handlePointerDown = (e: React.PointerEvent, id: HudControlId) => {
    e.stopPropagation();
    const stage = stageRef.current;
    if (!stage) return;
    setSelected(id);
    const rect = stage.getBoundingClientRect();
    const curX = (layout[id].x / 100) * rect.width;
    const curY = (layout[id].y / 100) * rect.height;
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      offsetX: e.clientX - (rect.left + curX),
      offsetY: e.clientY - (rect.top + curY),
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    const stage = stageRef.current;
    if (!drag || !stage || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const rect = stage.getBoundingClientRect();
    const px = e.clientX - rect.left - drag.offsetX;
    const py = e.clientY - rect.top - drag.offsetY;
    const nx = clamp(Math.round((px / rect.width) * 1000) / 10, 4, 96);
    const ny = clamp(Math.round((py / rect.height) * 1000) / 10, 6, 94);
    updateControl(drag.id, { x: nx, y: ny });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="fixed inset-0 z-[90] overflow-hidden select-none touch-none bg-[#090d15]/95"
    >
      {/* Tactical Alignment Grid */}
      <div
        className="absolute inset-0 pointer-events-none opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.16) 1px, transparent 1px)',
          backgroundSize: '10% 10%',
        }}
      />
      <div className="absolute inset-x-0 top-1/2 h-px bg-[#f5c400]/25 pointer-events-none" />
      <div className="absolute inset-y-0 left-1/2 w-px bg-[#f5c400]/25 pointer-events-none" />

      {/* Ghost Safe-Zone Guides */}
      <div className="absolute top-2 left-2 short:top-1.5 short:left-2 w-20 h-20 sm:w-28 sm:h-28 short:w-[74px] short:h-[74px] border border-dashed border-white/30 bg-white/5 flex items-center justify-center text-[9px] font-mono text-white/40 pointer-events-none">
        MINIMAP
      </div>
      <div className="absolute top-2 short:top-1.5 left-1/2 -translate-x-1/2 w-44 sm:w-64 short:w-44 h-7 short:h-5 border border-dashed border-white/30 bg-white/5 flex items-center justify-center text-[9px] font-mono text-white/40 pointer-events-none">
        {lang === 'id' ? 'KOMPAS' : 'COMPASS'}
      </div>
      <div className="absolute top-2 right-2 short:top-1.5 short:right-2 w-44 short:w-36 h-8 short:h-7 border border-dashed border-white/30 bg-white/5 flex items-center justify-center text-[9px] font-mono text-white/40 pointer-events-none">
        {t.alive} · MENU
      </div>
      <div className="absolute bottom-2 short:bottom-1.5 left-1/2 -translate-x-1/2 w-[min(90vw,440px)] short:w-[clamp(220px,42vw,330px)] h-16 short:h-[58px] border border-dashed border-[#f5c400]/40 bg-[#f5c400]/5 flex items-center justify-center text-[9px] font-mono text-[#f5c400]/65 pointer-events-none">
        {lang === 'id' ? 'AREA SENJATA & HP' : 'WEAPONS & HP BAR'}
      </div>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 border border-white/30 rounded-full flex items-center justify-center pointer-events-none">
        <span className="w-1 h-1 rounded-full bg-[#f5c400]" />
      </div>

      {/* Draggable Live HUD Controls */}
      {CONTROL_IDS.map((id) => {
        const cfg = layout[id];
        const isSel = selected === id;
        const isHidden = Boolean(cfg.hidden);
        const basePx = id === 'joystick' ? 92 : id === 'fire' ? 66 : id === 'leftFire' ? 50 : 40;
        const shortLbl = lang === 'id' ? HUD_CONTROL_META[id].shortLabel : CONTROL_EN_LABELS[id].shortLabel;

        return (
          <button
            key={id}
            type="button"
            onPointerDown={(e) => handlePointerDown(e, id)}
            className={`absolute rounded-full border-2 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none ${CONTROL_ACCENT[id]} ${
              isSel ? 'ring-2 ring-[#f5c400] ring-offset-2 ring-offset-[#090d15] z-20' : 'z-10'
            } ${isHidden ? 'border-dashed grayscale' : ''}`}
            style={{
              left: `${cfg.x}%`,
              top: `${cfg.y}%`,
              width: `${basePx}px`,
              height: `${basePx}px`,
              opacity: isHidden ? Math.min(0.28, cfg.opacity) : cfg.opacity,
              transform: `translate(-50%, -50%) scale(${cfg.size})`,
            }}
          >
            {id === 'joystick' ? (
              <>
                <div className="w-9 h-9 rounded-full bg-[#f5c400]/80 border-2 border-white pointer-events-none" />
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#0d1118]/90 border border-[#f5c400] flex items-center justify-center text-[#f5c400] pointer-events-none">
                  <TacticalIcon id="sprint" className="w-2.5 h-2.5" />
                </div>
              </>
            ) : (
              <TacticalIcon
                id={CONTROL_ICON[id]}
                className={id === 'fire' ? 'w-8 h-8' : id === 'leftFire' ? 'w-6 h-6' : 'w-5 h-5'}
              />
            )}
            <span
              className={`absolute -bottom-4 left-1/2 -translate-x-1/2 px-1 py-0 text-[8px] font-black tracking-wide whitespace-nowrap pointer-events-none ${
                isSel ? 'bg-[#f5c400] text-[#111]' : 'bg-black/75 text-white/80'
              }`}
            >
              {shortLbl}
              {isHidden ? ' (OFF)' : ''}
            </span>
          </button>
        );
      })}

      {/* Floating Inspector Toolbar */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 z-40 w-[min(96vw,540px)] short:w-[min(90vw,490px)] tac-panel-accent shadow-2xl transition-all ${
          panelAtBottom ? 'bottom-16 short:bottom-2' : 'top-10 short:top-2'
        }`}
      >
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-white/12">
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#f5c400] shrink-0" />
            <span className="text-[11px] font-bold italic text-[#f5c400] truncate" style={{ fontFamily: 'var(--font-tech)' }}>
              {t.hudEditorTitle} · {selectedLabel}
            </span>
            <span className="hidden sm:inline text-[9px] font-mono text-white/50 tabular-nums shrink-0">
              {selectedCfg.x.toFixed(0)}%, {selectedCfg.y.toFixed(0)}%
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button type="button" onClick={() => setCollapsed((v) => !v)} className="h-6 px-2 bg-white/10 hover:bg-white/20 text-[9px] font-bold chamfer-sm">
              {collapsed ? t.expand : t.collapse}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="h-6 px-2 bg-white/10 hover:bg-white/20 text-[9px] font-bold flex items-center gap-1 chamfer-sm"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">{t.reset.toUpperCase()}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-6 px-2 bg-[#2a1619] border border-[#e0202a]/70 text-[#fca5a5] text-[9px] font-black flex items-center gap-1 chamfer-sm"
            >
              <X className="w-3 h-3" />
              <span>{t.cancel.toUpperCase()}</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="h-6 px-2.5 tac-btn-primary text-[9px] flex items-center gap-1"
            >
              <Check className="w-3 h-3" />
              <span>{t.save.toUpperCase()}</span>
            </button>
          </div>
        </div>

        {!collapsed && (
          <div className="p-2.5 short:p-2 space-y-2 text-[10px]">
            <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-center">
              <label className="sm:col-span-5 block">
                <div className="flex justify-between mb-0.5">
                  <span className="text-white/70 font-bold">{t.hudSize}</span>
                  <span className="font-mono text-[#f5c400] tabular-nums">{Math.round(selectedCfg.size * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.55}
                  max={1.65}
                  step={0.05}
                  value={selectedCfg.size}
                  onChange={(e) => updateControl(selected, { size: Number(e.target.value) })}
                  className="w-full accent-[#f5c400]"
                />
              </label>

              <label className="sm:col-span-5 block">
                <div className="flex justify-between mb-0.5">
                  <span className="text-white/70 font-bold">{t.hudOpacity}</span>
                  <span className="font-mono text-[#f5c400] tabular-nums">{Math.round(selectedCfg.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={selectedCfg.opacity}
                  onChange={(e) => updateControl(selected, { opacity: Number(e.target.value) })}
                  className="w-full accent-[#f5c400]"
                />
              </label>

              <div className="col-span-2 sm:col-span-2 flex justify-end">
                {selectedMeta.toggleable ? (
                  <button
                    type="button"
                    onClick={() => updateControl(selected, { hidden: !selectedCfg.hidden })}
                    className={`h-7 w-full px-2 border text-[9px] font-black flex items-center justify-center gap-1 chamfer-sm ${
                      selectedCfg.hidden
                        ? 'bg-[#2a1619] border-[#e0202a]/70 text-[#fca5a5]'
                        : 'bg-[#10261b] border-[#22c55e]/70 text-[#86efac]'
                    }`}
                  >
                    {selectedCfg.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    <span>{selectedCfg.hidden ? t.off : t.on}</span>
                  </button>
                ) : (
                  <div className="text-[9px] font-mono text-white/40 text-center w-full">{t.hudRequired}</div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
              <div className="flex items-center gap-1">
                <span className="text-[9px] text-white/55 mr-1">{t.hudPreset}</span>
                {([
                  { id: 'thumb', label: t.hudPreset2 },
                  { id: 'claw3', label: t.hudPreset3 },
                  { id: 'claw4', label: t.hudPreset4 },
                ] as const).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className={`h-6 px-2.5 text-[9px] font-black border chamfer-sm ${
                      preset === p.id
                        ? 'bg-[#f5c400] border-[#f5c400] text-[#111]'
                        : 'bg-white/5 border-white/15 text-white/75 hover:border-white/40'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <span className="hidden sm:inline text-[9px] text-white/45">{t.hudDragHint}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
