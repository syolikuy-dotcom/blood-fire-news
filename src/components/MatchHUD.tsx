import { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  Heart,
  LogOut,
  Trophy,
  Skull,
  Volume2,
  VolumeX,
  Map as MapIcon,
  Car,
  X,
  Wind,
  Wrench,
  SlidersHorizontal,
  Globe,
  Store,
  Smile,
  Radar,
  Radio,
  Coins,
  Users,
  Shield,
  Zap,
  Flame,
  Bomb,
  Crosshair,
} from 'lucide-react';
import { CS_BUY_ITEMS, DEFAULT_HUD_PRESETS, FF_VENDING_ITEMS } from '../data/catalog';
import { getT } from '../services/i18n';
import type { GameSettings, MatchHudState } from '../types/game';
import { TacticalIcon, WeaponSilhouette } from './Icons';

interface MatchHUDProps {
  hud: MatchHudState;
  soundOn: boolean;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onToggleSound: () => void;
  onMoveInput: (x: number, y: number) => void;
  onAimDelta: (dx: number, dy: number) => void;
  onFire: (active: boolean) => void;
  onToggleAds: () => void;
  onToggleCrouch: () => void;
  onToggleProne: () => void;
  onJump: () => void;
  onReload: () => void;
  onGlooWall: () => void;
  onFrag: () => void;
  onSmoke: () => void;
  onMedkit: () => void;
  onInhaler: () => void;
  onRepairKit: () => void;
  onActivateSkill: () => void;
  onPickupLoot: () => void;
  onToggleVehicle: () => void;
  onToggleZipline?: () => void;
  onInteractSpecial?: () => void;
  onPlantMine?: () => void;
  onDeployBonfire?: () => void;
  onQuickCallout?: (text: string) => void;
  onSwitchWeapon: (slot: number) => void;
  onSetWaypoint: (normX: number, normZ: number) => void;
  onClearWaypoint: () => void;
  onBuyCsItem: (id: string) => void;
  onBuyVendingItem: (id: string) => void;
  onTriggerEmote: (emoteId?: number) => void;
  onSkipBuyPhase: () => void;
  onTogglePause: () => void;
  onReplay: () => void;
  onExit: () => void;
  onRequestLock: () => void;
  onOpenHudEditor: () => void;
}

const COMPASS_LABELS: Array<{ deg: number; label: string }> = [
  { deg: 0, label: 'N' },
  { deg: 45, label: 'NE' },
  { deg: 90, label: 'E' },
  { deg: 135, label: 'SE' },
  { deg: 180, label: 'S' },
  { deg: 225, label: 'SW' },
  { deg: 270, label: 'W' },
  { deg: 315, label: 'NW' },
];

export function MatchHUD({
  hud,
  soundOn,
  settings,
  onUpdateSettings,
  onToggleSound,
  onMoveInput,
  onAimDelta,
  onFire,
  onToggleAds,
  onToggleCrouch,
  onToggleProne,
  onJump,
  onReload,
  onGlooWall,
  onFrag,
  onSmoke,
  onMedkit,
  onInhaler,
  onRepairKit,
  onActivateSkill,
  onPickupLoot,
  onToggleVehicle,
  onToggleZipline,
  onInteractSpecial,
  onPlantMine,
  onDeployBonfire,
  onQuickCallout,
  onSwitchWeapon,
  onSetWaypoint,
  onClearWaypoint,
  onBuyCsItem,
  onBuyVendingItem,
  onTriggerEmote,
  onSkipBuyPhase,
  onTogglePause,
  onReplay,
  onExit,
  onRequestLock,
  onOpenHudEditor,
}: MatchHUDProps) {
  const lang = settings.language || 'en';
  const t = getT(lang);
  const isId = lang === 'id';

  const joyRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const aimTouch = useRef<{ id: number; x: number; y: number } | null>(null);
  const fireDrag = useRef<{ id: number; x: number; y: number } | null>(null);

  const [sprintLocked, setSprintLocked] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [vendingOpen, setVendingOpen] = useState(false);
  const [emoteIdx, setEmoteIdx] = useState(0);
  const [radioOpen, setRadioOpen] = useState(false);
  const [isTouch, setIsTouch] = useState<boolean>(() =>
    typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0),
  );

  useEffect(() => {
    const mq = window.matchMedia?.('(pointer: coarse)');
    const sync = () => setIsTouch(Boolean(mq?.matches || navigator.maxTouchPoints > 0));
    sync();
    window.addEventListener('resize', sync);
    mq?.addEventListener?.('change', sync);
    return () => {
      window.removeEventListener('resize', sync);
      mq?.removeEventListener?.('change', sync);
    };
  }, []);

  // Hotkeys for tactical map (N / Tab) and backpack (B)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (hud.finished) return;
      if (e.code === 'Tab') {
        e.preventDefault();
        setMapOpen((v) => !v);
        setBagOpen(false);
        setVendingOpen(false);
      } else if (e.code === 'KeyB') {
        setBagOpen((v) => !v);
        setMapOpen(false);
        setVendingOpen(false);
      } else if (e.code === 'KeyN') {
        setMapOpen((v) => !v);
        setVendingOpen(false);
      } else if (e.code === 'Escape') {
        setMapOpen(false);
        setBagOpen(false);
        setVendingOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.finished]);

  const hudLayout = settings.hudLayout || DEFAULT_HUD_PRESETS.thumb;
  const joyScale = hudLayout.joystick.size || 1;

  const handleJoyStart = (e: React.PointerEvent) => {
    if (joyPointerId.current !== null && joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    const el = joyRef.current;
    if (!el) return;
    joyPointerId.current = e.pointerId;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
    const rect = el.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };
  const handleJoyMove = (e: React.PointerEvent) => {
    if (!joyOrigin.current || joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };
  const handleJoyEnd = (e: React.PointerEvent) => {
    if (joyPointerId.current !== null && joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    joyOrigin.current = null;
    setSprintLocked(false);
    if (knobRef.current) knobRef.current.style.transform = 'translate(-50%, -50%)';
    onMoveInput(0, 0);
  };
  const updateJoy = (cx: number, cy: number) => {
    const o = joyOrigin.current;
    const el = joyRef.current;
    if (!o || !el) return;
    const rect = el.getBoundingClientRect();
    const maxR = Math.max(28, rect.width * 0.36);
    let dx = cx - o.x;
    let dy = cy - o.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const nx = dx / maxR;
    const ny = dy / maxR;
    if (knobRef.current) {
      // Compensate for CSS transform: scale(joyScale) on parent container
      knobRef.current.style.transform = `translate(calc(-50% + ${dx / joyScale}px), calc(-50% + ${dy / joyScale}px))`;
    }
    setSprintLocked(settings.autoSprint && ny < -0.82 && Math.abs(nx) < 0.65);
    onMoveInput(nx, ny);
  };

  const handleMainFireDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    fireDrag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
    onFire(true);
  };
  const handleMainFireMove = (e: React.PointerEvent) => {
    if (!fireDrag.current || fireDrag.current.id !== e.pointerId) return;
    e.stopPropagation();
    onAimDelta(e.clientX - fireDrag.current.x, e.clientY - fireDrag.current.y);
    fireDrag.current.x = e.clientX;
    fireDrag.current.y = e.clientY;
  };
  const handleMainFireUp = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (fireDrag.current?.id === e.pointerId) fireDrag.current = null;
    onFire(false);
  };

  const handleAimStart = (e: React.PointerEvent) => {
    if (aimTouch.current !== null) return;
    aimTouch.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
  };
  const handleAimMove = (e: React.PointerEvent) => {
    if (!aimTouch.current || aimTouch.current.id !== e.pointerId) return;
    onAimDelta(e.clientX - aimTouch.current.x, e.clientY - aimTouch.current.y);
    aimTouch.current.x = e.clientX;
    aimTouch.current.y = e.clientY;
  };
  const handleAimEnd = (e: React.PointerEvent) => {
    if (aimTouch.current?.id === e.pointerId) aimTouch.current = null;
  };

  const handleFullMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const nz = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    onSetWaypoint(Math.max(-0.98, Math.min(0.98, nx)), Math.max(-0.98, Math.min(0.98, nz)));
  };

  const activeSlot = hud.slots[hud.activeSlot] || hud.slots[0];
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const epPct = Math.max(0, Math.min(100, (hud.ep / hud.maxEp) * 100));
  const armorPct = Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100));
  // -Z is North (0°), +X is East (90°), +Z is South (180°), -X is West (270°)
  const headingDeg = (((180 - (hud.playerYaw * 180) / Math.PI) % 360) + 360) % 360;
  const zdx = hud.targetZoneNormX - hud.playerNormX;
  const zdz = hud.targetZoneNormZ - hud.playerNormZ;
  const zDist = Math.hypot(zdx, zdz);
  const targetZoneR = Math.max(0.04, hud.targetZoneNormR);
  const safeZoneGuide =
    hud.modeId !== 'training' && !hud.csState && zDist > targetZoneR + 0.015
      ? {
          x1: hud.playerNormX,
          y1: hud.playerNormZ,
          x2: hud.targetZoneNormX - (zdx / zDist) * targetZoneR,
          y2: hud.targetZoneNormZ - (zdz / zDist) * targetZoneR,
        }
      : null;

  const formatTime = (s: number) => {
    if (hud.modeId === 'training') return isId ? 'BEBAS' : 'FREE';
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  const skillReady = hud.operatorSkill.cooldownLeft <= 0;

  return (
    <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden select-none safe-pad">
      {/* Right-side touch swipe-to-aim area kept strictly at z-0 beneath all buttons & menus */}
      <div
        className="absolute right-0 top-[76px] sm:top-[90px] bottom-28 short:bottom-[120px] w-[52%] z-0 touch-none"
        style={{ pointerEvents: isTouch && !hud.paused && !hud.finished && !mapOpen && !bagOpen && !vendingOpen ? 'auto' : 'none' }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch') {
            setRadioOpen(false);
            handleAimStart(e);
          }
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'touch') handleAimMove(e);
        }}
        onPointerUp={handleAimEnd}
        onPointerCancel={handleAimEnd}
      />
      {/* Smoke screen tint when standing inside smoke cloud */}
      {hud.inSmoke && !hud.finished && (
        <div className="absolute inset-0 bg-[#cbd5e1]/38 pointer-events-none" />
      )}

      {/* Persistent subtle low-HP danger pulse (<30% HP) */}
      {hpPct > 0 && hpPct < 30 && !hud.finished && (
        <div
          className="absolute inset-0 pointer-events-none animate-low-hp"
          style={{
            boxShadow: 'inset 0 0 95px rgba(224, 32, 42, 0.72)',
          }}
        />
      )}

      {/* Red damage vignette */}
      {hud.damageFlash > 0.02 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 130px rgba(224, 32, 42, ${hud.damageFlash * 0.72})`,
          }}
        />
      )}

      {/* Sniper / 4x / 8x Scope Vignette Overlay */}
      {hud.ads && hud.activeScope >= 4 && !hud.paused && !hud.finished && !hud.vehicle && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, transparent 28%, rgba(5,7,10,0.94) 44%, #05070a 100%)',
            }}
          />
          <svg viewBox="0 0 400 400" className="relative w-[min(78vw,78vh)] h-[min(78vw,78vh)]">
            <circle cx="200" cy="200" r="185" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
            <line x1="15" y1="200" x2="385" y2="200" stroke="rgba(255,255,255,0.8)" strokeWidth="1" />
            <line x1="200" y1="15" x2="200" y2="385" stroke="rgba(255,255,255,0.8)" strokeWidth="1" />
            {/* Mil-dots */}
            {[120, 145, 170, 230, 255, 280].map((v) => (
              <g key={v}>
                <line x1={v} y1="194" x2={v} y2="206" stroke="#fff" strokeWidth="1.5" />
                <line x1="194" y1={v} x2="206" y2={v} stroke="#fff" strokeWidth="1.5" />
              </g>
            ))}
            <circle cx="200" cy="200" r="3" fill="#ff2b2b" />
          </svg>
          <div className="absolute bottom-[18%] text-[11px] font-mono font-bold text-[#f5c400] tracking-widest">
            {hud.activeScope}X SCOPE
          </div>
        </div>
      )}

      {/* Directional Damage Arc Indicators */}
      {hud.damageIndicators.map((ind) => {
        const deg = (ind.angleRad * 180) / Math.PI;
        return (
          <div
            key={ind.id}
            className="absolute top-1/2 left-1/2 w-52 h-52 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            style={{
              transform: `translate(-50%, -50%) rotate(${deg}deg)`,
              opacity: Math.min(1, ind.life * 1.4),
            }}
          >
            <div className="w-16 h-2.5 mx-auto rounded-full bg-[#ff2b2b]/90 shadow-lg" />
          </div>
        );
      })}

      {/* Kill-Streak / Multi-Kill Banner */}
      {hud.streakBanner && !hud.finished && (
        <div
          key={hud.streakBanner.text + hud.streakBanner.sub}
          className="absolute top-[20%] left-1/2 -translate-x-1/2 text-center pointer-events-none animate-banner-pop"
          style={{ opacity: Math.min(1, hud.streakBanner.life * 1.5) }}
        >
          <div
            className="text-3xl sm:text-4xl font-black italic tracking-wider"
            style={{
              fontFamily: 'var(--font-display)',
              color: hud.streakBanner.color,
              textShadow: '0 3px 10px rgba(0,0,0,0.9)',
            }}
          >
            {hud.streakBanner.text}
          </div>
          <div className="text-[11px] font-bold tracking-widest text-white/90" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.9)' }}>
            {hud.streakBanner.sub}
          </div>
        </div>
      )}

      {/* Top-Center Compass Bar (compact, icon-only status, zero overlap with top-right) */}
      {!hud.finished && (
        <div className="flex absolute top-1.5 sm:top-2.5 left-1/2 -translate-x-1/2 flex-col items-center gap-0.5 pointer-events-none">
          <div className="relative w-32 sm:w-64 short:w-32 h-4 sm:h-6 bg-black/48 rounded-lg border-b border-white/15 overflow-hidden">
            {COMPASS_LABELS.map((c) => {
              let diff = c.deg - headingDeg;
              if (diff > 180) diff -= 360;
              if (diff < -180) diff += 360;
              if (Math.abs(diff) > 75) return null;
              const pct = 50 + (diff / 75) * 50;
              return (
                <div
                  key={c.label}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 text-[8.5px] sm:text-[10px] font-mono font-bold text-white/90"
                  style={{ left: `${pct}%` }}
                >
                  {c.label}
                </div>
              );
            })}
            {hud.waypoint && (() => {
              let diff = (hud.waypoint.angleRel * 180) / Math.PI;
              while (diff > 180) diff -= 360;
              while (diff < -180) diff += 360;
              const pct = Math.max(4, Math.min(96, 50 + (diff / 75) * 50));
              return (
                <div
                  className="absolute bottom-0.5 -translate-x-1/2 w-1.5 h-1.5 rotate-45 bg-[#f5c400]"
                  style={{ left: `${pct}%` }}
                />
              );
            })()}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0.5 h-1.5 bg-[#f5c400]" />
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 text-[8.5px] sm:text-[9.5px] font-mono tabular-nums text-white/90 bg-black/48 px-2 py-0.5 rounded-full whitespace-nowrap border border-white/10">
            <span>{Math.round(headingDeg)}°</span>
            {hud.modeId !== 'training' && (
              <span className={`flex items-center gap-0.5 font-bold ${hud.zoneShrinking ? 'text-[#ff6a6a]' : 'text-[#38bdf8]'}`}>
                <span>Z{hud.zonePhase}</span>
                <span>{formatTime(hud.zoneTimer)}</span>
              </span>
            )}
            {hud.waypoint && <span className="text-[#f5c400]">{hud.waypoint.distanceM}m</span>}
            {hud.bountyTarget && (
              <span className="flex items-center gap-0.5 text-[#ff5252] font-black animate-pulse">
                <Crosshair className="w-2.5 h-2.5" />
                {hud.bountyTarget.distanceM}m
              </span>
            )}
            {(hud.uavTimeLeft || 0) > 0 && (
              <span className="flex items-center gap-0.5 text-[#c084fc] font-black">
                <Radar className="w-2.5 h-2.5 animate-pulse" />
                {Math.ceil(hud.uavTimeLeft || 0)}
              </span>
            )}
            {(hud.jumpShoesLeft || 0) > 0 && (
              <span className="text-[#38bdf8] font-black">↑{hud.jumpShoesLeft}</span>
            )}
            {(hud.speedSurgeLeft || 0) > 0 && (
              <span className="text-[#22d3ee] font-black">⚡{hud.speedSurgeLeft}</span>
            )}
            {hud.bonfireActive && (
              <Flame className="w-2.5 h-2.5 text-[#fb923c] animate-pulse" />
            )}
          </div>
        </div>
      )}

      {/* Out of Zone warning banner (offset cleanly below CS scoreboard & weapon pair badge) */}
      {!hud.inZone && hud.phase === 'combat' && !hud.finished && (
        <div
          className={`absolute ${
            hud.csState
              ? hud.csState.weaponPairLabel
                ? 'top-[106px] sm:top-[126px] short:top-[88px]'
                : 'top-[88px] sm:top-[106px] short:top-[73px]'
              : 'top-12 sm:top-[60px] short:top-[46px]'
          } left-1/2 -translate-x-1/2 px-3 py-0.5 bg-[#d6141f]/95 chamfer-sm text-white text-[10px] short:text-[8.5px] font-black tracking-wider whitespace-nowrap z-10 shadow-lg`}
        >
          {t.outOfZone} (-{hud.zoneDamageDps} HP/s)!
        </div>
      )}

      {/* CS 4v4 / Lone Wolf 1v1 Tactical Round Scoreboard */}
      {hud.csState && !hud.finished && (
        <div className="absolute top-[48px] sm:top-[64px] short:top-[45px] left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 pointer-events-none z-10">
          <div className="tac-panel px-2.5 sm:px-3.5 py-0.5 sm:py-1 flex items-center gap-2 sm:gap-3 text-[10px] sm:text-xs short:text-[9px] font-black tabular-nums whitespace-nowrap">
            {/* Ally / Player side */}
            <div className="flex items-center gap-1.5">
              {hud.modeId !== 'lone-wolf' && (
                <div className="hidden sm:flex short:hidden items-center gap-0.5">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-1.5 h-3 skew-x-[-14deg] ${idx < hud.csState!.aliveAllies ? 'bg-[#38bdf8]' : 'bg-white/15'}`}
                    />
                  ))}
                </div>
              )}
              <span className="text-[#38bdf8]">{hud.csState.playerWins}</span>
            </div>

            <div className="px-1.5 border-x border-white/15 flex items-center gap-1.5 text-[#f5c400]">
              <span>R{hud.csState.round}</span>
              <span className={`font-mono ${hud.csState.roundTimer <= 15 && hud.phase === 'combat' ? 'text-[#ff5252]' : 'text-white/85'}`}>
                {hud.phase === 'buy' ? `BUY ${hud.csState.buyTimeLeft}s` : formatTime(hud.csState.roundTimer)}
              </span>
            </div>

            {/* Enemy side */}
            <div className="flex items-center gap-1.5">
              <span className="text-[#ef4444]">{hud.csState.enemyWins}</span>
              {hud.modeId !== 'lone-wolf' && (
                <div className="hidden sm:flex short:hidden items-center gap-0.5">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-1.5 h-3 skew-x-[-14deg] ${idx < hud.csState!.aliveEnemies ? 'bg-[#ef4444]' : 'bg-white/15'}`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
          {hud.csState.weaponPairLabel && (
            <div className="text-[8.5px] sm:text-[9.5px] font-mono font-bold text-[#f5c400]/90 bg-black/68 px-2.5 py-0.5 rounded-full border border-[#f5c400]/25 whitespace-nowrap">
              {hud.csState.weaponPairLabel}
            </div>
          )}
        </div>
      )}

      {hud.csState?.roundResult && !hud.finished && (
        <div className="absolute top-[30%] left-1/2 -translate-x-1/2 px-6 py-2 tac-panel-accent border-2 border-[#f5c400] text-xl sm:text-2xl font-black italic text-[#f5c400] z-20 animate-banner-pop" style={{ fontFamily: 'var(--font-tech)' }}>
          {hud.csState.roundResult}
        </div>
      )}

      {/* Floating 3D-projected damage numbers */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {hud.floatingDamages.map((fd) => (
          <div
            key={fd.id}
            className={`absolute -translate-x-1/2 -translate-y-1/2 font-black italic tabular-nums ${
              fd.headshot ? 'text-[#ff3b3b] text-lg' : 'text-[#ffe047] text-sm'
            }`}
            style={{
              left: `${fd.x}%`,
              top: `${fd.y}%`,
              opacity: Math.min(1, fd.life * 2),
              textShadow: '0 2px 4px rgba(0,0,0,0.9)',
            }}
          >
            {fd.value}
          </div>
        ))}
      </div>

      {/* Center Dynamic Crosshair & Hitmarker (when not using 4x/8x scope) */}
      {!hud.paused && !hud.finished && hud.phase === 'combat' && !hud.vehicle && !(hud.ads && hud.activeScope >= 4) && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative w-6 h-6 flex items-center justify-center">
            {(() => {
              const lockColor = hud.aimLockHead
                ? '#facc15'
                : hud.aimLocked
                  ? '#ff2b2b'
                  : settings.crosshairColor;
              const tighten = hud.ads || hud.aimLocked;
              const tickShadow = '0 0 2px rgba(0,0,0,0.9)';
              return (
                <>
                  <span
                    className={`rounded-full transition-all ${hud.aimLocked ? 'w-1 h-1' : 'w-[3px] h-[3px]'}`}
                    style={{
                      backgroundColor: hud.ads || hud.aimLocked ? lockColor : settings.crosshairColor,
                      boxShadow: tickShadow,
                    }}
                  />
                  <span
                    className={`absolute top-0.5 w-[1.5px] h-1.5 transition-transform ${tighten ? 'translate-y-[2px]' : ''}`}
                    style={{ backgroundColor: lockColor, opacity: 0.95, boxShadow: tickShadow }}
                  />
                  <span
                    className={`absolute bottom-0.5 w-[1.5px] h-1.5 transition-transform ${tighten ? '-translate-y-[2px]' : ''}`}
                    style={{ backgroundColor: lockColor, opacity: 0.95, boxShadow: tickShadow }}
                  />
                  <span
                    className={`absolute left-0.5 h-[1.5px] w-1.5 transition-transform ${tighten ? 'translate-x-[2px]' : ''}`}
                    style={{ backgroundColor: lockColor, opacity: 0.95, boxShadow: tickShadow }}
                  />
                  <span
                    className={`absolute right-0.5 h-[1.5px] w-1.5 transition-transform ${tighten ? '-translate-x-[2px]' : ''}`}
                    style={{ backgroundColor: lockColor, opacity: 0.95, boxShadow: tickShadow }}
                  />
                </>
              );
            })()}

            {hud.hitmarker !== 'none' && (
              <svg viewBox="0 0 24 24" className="absolute inset-0 w-full h-full animate-hit-burst">
                <g
                  stroke={hud.hitmarker === 'head' || hud.hitmarker === 'kill' ? '#ff2b2b' : '#fff'}
                  strokeWidth={hud.hitmarker === 'kill' ? 2.4 : 1.8}
                  strokeLinecap="round"
                >
                  <line x1="4" y1="4" x2="8.5" y2="8.5" />
                  <line x1="20" y1="4" x2="15.5" y2="8.5" />
                  <line x1="4" y1="20" x2="8.5" y2="15.5" />
                  <line x1="20" y1="20" x2="15.5" y2="15.5" />
                </g>
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Plane / Skydive / Parachute Drop Prompt */}
      {(hud.phase === 'plane' || hud.phase === 'skydive' || hud.phase === 'parachute') && !hud.finished && (
        <div className="absolute bottom-28 short:bottom-[86px] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 short:gap-1 pointer-events-auto z-20">
          <div className="tac-panel px-3 py-1 short:py-0.5 flex items-center gap-3 short:gap-2 text-[11px] short:text-[9.5px] font-mono tabular-nums whitespace-nowrap">
            <span>ALT <strong className="text-[#f5c400]">{hud.altitude}m</strong></span>
            <span>SPD <strong className="text-[#38bdf8]">{hud.dropSpeed}</strong></span>
            <span className="text-white/75">
              {hud.phase === 'plane' ? t.pickDrop : hud.phase === 'skydive' ? t.freefall : t.parachute}
            </span>
          </div>
          {hud.phase !== 'parachute' && (
            <button
              onClick={onJump}
              className="h-9 short:h-7 px-5 short:px-4 tac-btn-primary text-xs sm:text-sm short:text-[10.5px] tracking-wider shadow-xl whitespace-nowrap"
            >
              {hud.phase === 'plane'
                ? isTouch ? t.dropNow : `${t.dropNow} (SPACE)`
                : isTouch ? t.openParachute : `${t.openParachute} (SPACE)`}
            </button>
          )}
        </div>
      )}

      {/* Compact unobstructed animated Bullet Reload / Heal circular indicator */}
      {(hud.reloading || hud.healing) && (() => {
        const isReload = hud.reloading;
        const pct = Math.max(0, Math.min(1, isReload ? hud.reloadProgress : hud.healProgress));
        const r = 17;
        const circ = 2 * Math.PI * r;
        const offset = circ * (1 - pct);
        return (
          <div className="absolute top-[55.5%] short:top-[53%] left-1/2 -translate-x-1/2 pointer-events-none select-none z-10">
            <div className="relative w-11 h-11 flex items-center justify-center">
              <svg viewBox="0 0 44 44" className="w-full h-full -rotate-90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
                <circle cx="22" cy="22" r={r} fill="rgba(8,12,18,0.42)" stroke="rgba(255,255,255,0.18)" strokeWidth="2.6" />
                <circle
                  cx="22"
                  cy="22"
                  r={r}
                  fill="none"
                  stroke={isReload ? '#f5c400' : '#22c55e'}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={offset}
                />
              </svg>
              {isReload ? (
                <div className="absolute inset-0 flex items-center justify-center gap-[2.5px]">
                  <svg viewBox="0 0 8 18" className="w-[5.5px] h-3.5 animate-bullet-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    <path d="M4 0C5.7 0 7 2.8 7 5.5V15H1V5.5C1 2.8 2.3 0 4 0Z" fill="#ffd84d" />
                    <rect x="0.6" y="15.2" width="6.8" height="2.2" rx="0.5" fill="#d97706" />
                  </svg>
                  <svg viewBox="0 0 8 18" className="w-[5.5px] h-3.5 animate-bullet-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    <path d="M4 0C5.7 0 7 2.8 7 5.5V15H1V5.5C1 2.8 2.3 0 4 0Z" fill="#ffe066" />
                    <rect x="0.6" y="15.2" width="6.8" height="2.2" rx="0.5" fill="#d97706" />
                  </svg>
                  <svg viewBox="0 0 8 18" className="w-[5.5px] h-3.5 animate-bullet-3 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    <path d="M4 0C5.7 0 7 2.8 7 5.5V15H1V5.5C1 2.8 2.3 0 4 0Z" fill="#ffd84d" />
                    <rect x="0.6" y="15.2" width="6.8" height="2.2" rx="0.5" fill="#d97706" />
                  </svg>
                </div>
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <svg viewBox="0 0 24 24" className="w-5 h-5 animate-pulse drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                    <rect x="9.5" y="4" width="5" height="16" rx="1.4" fill="#4ade80" />
                    <rect x="4" y="9.5" width="16" height="5" rx="1.4" fill="#4ade80" />
                  </svg>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Interactive Loot / Vehicle / Zipline / Chest / Arsenal / Vending Prompt */}
      {!hud.paused && !hud.finished && hud.phase === 'combat' && (hud.lootPrompt || hud.vehiclePrompt || hud.ziplinePrompt || hud.interactPrompt || (hud.vendingNearby && !hud.csState)) && (
        <div className="absolute top-[63%] short:bottom-[86px] short:top-auto left-1/2 -translate-x-1/2 flex items-center gap-1.5 pointer-events-auto z-20 flex-wrap justify-center">
          {hud.interactPrompt && onInteractSpecial && (
            <button
              onClick={onInteractSpecial}
              className="px-3 py-1 tac-card border-[#c084fc] bg-[#211033]/92 text-[11px] short:text-[10px] font-black text-[#e9d5ff] hover:bg-[#c084fc] hover:text-[#111] transition-colors whitespace-nowrap"
            >
              {hud.interactPrompt}
            </button>
          )}
          {hud.ziplinePrompt && onToggleZipline && (
            <button
              onClick={onToggleZipline}
              className="px-3 py-1 tac-card border-[#facc15] bg-[#2a2208]/90 text-[11px] short:text-[10px] font-black text-[#facc15] hover:bg-[#facc15] hover:text-[#111] transition-colors whitespace-nowrap"
            >
              {hud.ziplinePrompt}
            </button>
          )}
          {hud.lootPrompt && (
            <button
              onClick={onPickupLoot}
              className="px-3 py-1 tac-card border-[#f5c400] text-[11px] short:text-[10px] font-black text-[#f5c400] hover:bg-[#f5c400] hover:text-[#111] transition-colors whitespace-nowrap"
            >
              {isId ? 'Ambil' : 'Loot'} {hud.lootPrompt}
            </button>
          )}
          {hud.vehiclePrompt && (
            <button
              onClick={onToggleVehicle}
              className="px-3 py-1 tac-card border-[#38bdf8] text-[11px] short:text-[10px] font-black text-[#38bdf8] hover:bg-[#38bdf8] hover:text-[#111] flex items-center gap-1 whitespace-nowrap"
            >
              <Car className="w-3.5 h-3.5" />
              <span>{hud.vehiclePrompt}</span>
            </button>
          )}
          {hud.vendingNearby && !hud.csState && (
            <button
              onClick={() => { setVendingOpen(true); setBagOpen(false); setMapOpen(false); }}
              className="px-3 py-1 tac-card border-[#22d3ee] text-[11px] short:text-[10px] font-black text-[#22d3ee] hover:bg-[#22d3ee] hover:text-[#111] flex items-center gap-1 whitespace-nowrap"
            >
              <Store className="w-3.5 h-3.5" />
              <span>{isId ? 'VENDING SHOP' : 'VENDING'}</span>
            </button>
          )}
        </div>
      )}

      {/* Top-Left Clean Radar Minimap (no giant loot blob clutter, no overlapping map name text!) */}
      <button
        type="button"
        onClick={() => { setMapOpen(true); setBagOpen(false); setVendingOpen(false); setRadioOpen(false); }}
        className="absolute top-1.5 left-1.5 sm:top-3 sm:left-3 z-20 w-[68px] h-[68px] sm:w-28 sm:h-28 rounded-xl bg-[#0b131d]/78 border border-white/25 hover:border-[#f5c400] overflow-hidden pointer-events-auto shadow-lg"
        title={`${t.tacticalMap} (Tab / N)`}
        aria-label={t.tacticalMap}
      >
        <svg viewBox="-1 -1 2 2" className="relative w-full h-full">
          <rect x="-1" y="-1" width="2" height="2" fill="rgba(22,36,30,0.65)" />
          <line x1="-1" y1="0" x2="1" y2="0" stroke="rgba(255,255,255,0.12)" strokeWidth="0.015" />
          <line x1="0" y1="-1" x2="0" y2="1" stroke="rgba(255,255,255,0.12)" strokeWidth="0.015" />
          {hud.pois.map((poi) => (
            <rect
              key={poi.name}
              x={poi.normX - 0.04}
              y={poi.normZ - 0.03}
              width="0.08"
              height="0.06"
              rx="0.01"
              fill="rgba(203,213,225,0.22)"
            />
          ))}
          {hud.planeNormPath && hud.phase !== 'combat' && (
            <line
              x1={hud.planeNormPath.x1}
              y1={hud.planeNormPath.z1}
              x2={hud.planeNormPath.x2}
              y2={hud.planeNormPath.z2}
              stroke="#f5c400"
              strokeWidth="0.025"
              strokeDasharray="0.07 0.05"
            />
          )}
          <circle
            cx={hud.zoneNormX}
            cy={hud.zoneNormZ}
            r={Math.max(0.05, hud.zoneNormR)}
            fill="rgba(25,216,255,0.06)"
            stroke="#19d8ff"
            strokeWidth="0.03"
          />
          <circle
            cx={hud.targetZoneNormX}
            cy={hud.targetZoneNormZ}
            r={targetZoneR}
            fill="none"
            stroke="rgba(255,255,255,0.8)"
            strokeDasharray="0.06 0.05"
            strokeWidth="0.02"
          />
          {hud.forecastZone && (
            <circle
              cx={hud.forecastZone.x}
              cy={hud.forecastZone.z}
              r={Math.max(0.04, hud.forecastZone.r)}
              fill="none"
              stroke="#fbbf24"
              strokeDasharray="0.04 0.04"
              strokeWidth="0.02"
            />
          )}
          {hud.redZone && (
            <circle
              cx={hud.redZone.x}
              cy={hud.redZone.z}
              r={Math.max(0.08, hud.redZone.r)}
              fill="rgba(239,68,68,0.22)"
              stroke="#ff3b3b"
              strokeWidth="0.025"
            />
          )}
          {safeZoneGuide && (
            <line
              x1={safeZoneGuide.x1}
              y1={safeZoneGuide.y1}
              x2={safeZoneGuide.x2}
              y2={safeZoneGuide.y2}
              stroke="rgba(255,255,255,0.85)"
              strokeWidth="0.022"
              strokeDasharray="0.05 0.04"
            />
          )}
          {/* Show ONLY critical tactical signals on corner radar (keeps map spotless!) */}
          {hud.minimapEntities
            .filter((e) =>
              e.type === 'bounty' ||
              e.type === 'ally' ||
              e.type === 'firing' ||
              e.type === 'scan' ||
              e.type === 'airdrop' ||
              e.type === 'drone' ||
              e.type === 'arsenal',
            )
            .slice(0, 14)
            .map((ent, idx) => (
              <circle
                key={idx}
                cx={ent.x}
                cy={ent.z}
                r={ent.type === 'bounty' || ent.type === 'airdrop' || ent.type === 'drone' ? 0.052 : 0.04}
                fill={
                  ent.type === 'bounty' || ent.type === 'firing'
                    ? '#ff3b3b'
                    : ent.type === 'ally'
                      ? '#38bdf8'
                      : ent.type === 'scan'
                        ? '#c084fc'
                        : '#facc15'
                }
                stroke={ent.type === 'bounty' ? '#fff' : undefined}
                strokeWidth={ent.type === 'bounty' ? 0.015 : undefined}
              />
            ))}
          {hud.waypoint && (
            <circle cx={hud.waypoint.normX} cy={hud.waypoint.normZ} r="0.055" fill="none" stroke="#f5c400" strokeWidth="0.025" />
          )}
          <g transform={`translate(${hud.playerNormX}, ${hud.playerNormZ}) rotate(${180 - (hud.playerYaw * 180) / Math.PI})`}>
            <polygon points="0,-0.11 0.065,0.075 0,0.025 -0.065,0.075" fill="#facc15" stroke="#000" strokeWidth="0.018" />
          </g>
        </svg>
        <MapIcon className="absolute bottom-1 right-1 w-2.5 h-2.5 text-white/75 pointer-events-none" />
      </button>

      {/* Ultra-compact Kill Feed (combat eliminations only, zero spam!) */}
      <div className="absolute top-[74px] sm:top-[128px] left-1.5 sm:left-3 space-y-0.5 max-w-[140px] sm:max-w-[195px] pointer-events-none">
        {hud.killFeed.slice(0, 2).map((k) => (
          <div
            key={k.id}
            className={`px-2 py-0.5 text-[8.5px] sm:text-[9.5px] font-bold flex items-center gap-1 rounded-md ${
              k.isPlayer ? 'bg-[#1a1410]/85 border-l-2 border-[#f5c400]' : 'bg-black/52'
            }`}
          >
            <span className="text-[#f5c400] truncate">{k.killer}</span>
            <Skull className={`w-2.5 h-2.5 shrink-0 ${k.headshot ? 'text-[#ff3b3b]' : 'text-white/60'}`} />
            <span className="text-[#ff7878] truncate">{k.victim}</span>
          </div>
        ))}
      </div>

      {/* Top-Right Compact Icon+Number Stats & Icon-Only Actions (always z-30 above swipe-to-aim!) */}
      <div className="absolute top-1.5 right-1.5 sm:top-3 sm:right-3 z-30 flex flex-col items-end gap-1 pointer-events-auto">
        <div className="h-6 sm:h-8 px-2.5 bg-black/58 border border-white/15 flex items-center gap-2 text-[10px] sm:text-xs font-black tabular-nums whitespace-nowrap rounded-xl shadow-md">
          <span className="flex items-center gap-0.5 text-[#f5c400]" title={isId ? 'Sisa Pemain' : 'Alive'}>
            <Users className="w-3 h-3" />
            {hud.alive}
          </span>
          <span className="flex items-center gap-0.5 text-[#ff5252]" title="Kills">
            <Skull className="w-3 h-3" />
            {hud.kills}
          </span>
          {!hud.csState && (
            <span className="flex items-center gap-0.5 text-[#facc15]" title="Coins">
              <Coins className="w-3 h-3" />
              {hud.coins}
            </span>
          )}
          {settings.showFps && (
            <span className="text-[#34d399] font-mono text-[9px]">{hud.fps}</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {!hud.csState && hud.phase === 'combat' && !hud.finished && (
            <button
              type="button"
              onClick={() => { setVendingOpen((v) => !v); setBagOpen(false); setMapOpen(false); setRadioOpen(false); }}
              aria-label={isId ? 'Toko Vending' : 'Vending Shop'}
              className={`w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-black/58 border flex items-center justify-center transition-colors shadow-sm ${
                vendingOpen || hud.vendingNearby
                  ? 'border-[#22d3ee] text-[#22d3ee]'
                  : 'border-white/20 text-white/90 hover:border-[#22d3ee]'
              }`}
              title={isId ? 'Toko Koin FF' : 'FF Coin Shop'}
            >
              <Store className="w-3.5 h-3.5 pointer-events-none" />
            </button>
          )}
          {hud.phase === 'combat' && !hud.finished && onQuickCallout && (
            <div className="relative">
              <button
                type="button"
                onClick={() => { setRadioOpen((v) => !v); setVendingOpen(false); setBagOpen(false); setMapOpen(false); }}
                aria-label={isId ? 'Pesan Radio Cepat' : 'Quick Radio'}
                className={`w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-black/58 border flex items-center justify-center transition-colors shadow-sm ${
                  radioOpen ? 'border-[#38bdf8] text-[#38bdf8]' : 'border-white/20 text-white/90 hover:border-[#38bdf8]'
                }`}
                title={isId ? 'Radio Cepat' : 'Quick Callouts'}
              >
                <Radio className="w-3.5 h-3.5 pointer-events-none" />
              </button>
              {radioOpen && (
                <div className="absolute right-0 top-9 w-36 tac-panel-accent p-1.5 flex flex-col gap-1 z-50 shadow-2xl">
                  {(isId
                    ? ['Musuh di depan!', 'Ayo ke Zona!', 'Loot bagus!', 'Gloo Wall!', 'Ayo Serang!', 'Gas Booyah!']
                    : ['Enemy Ahead!', 'Move to Zone!', 'Good Loot!', 'Gloo Wall!', 'Push Now!', 'Booyah!']
                  ).map((msg) => (
                    <button
                      type="button"
                      key={msg}
                      onClick={() => {
                        onQuickCallout(msg);
                        setRadioOpen(false);
                      }}
                      className="px-2 py-1 rounded-lg text-left text-[10px] font-bold bg-white/5 hover:bg-[#38bdf8] hover:text-[#111] transition-colors whitespace-nowrap"
                    >
                      {msg}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {hud.phase === 'combat' && !hud.finished && !hud.vehicle && (
            <button
              type="button"
              onClick={() => {
                const next = (emoteIdx + 1) % 4;
                setEmoteIdx(next);
                onTriggerEmote(next);
              }}
              aria-label="Emote"
              className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-black/58 border border-white/20 hover:border-[#f5c400] flex items-center justify-center text-white/90 shadow-sm"
              title="Emote"
            >
              <Smile className="w-3.5 h-3.5 pointer-events-none" />
            </button>
          )}
          <button
            type="button"
            onClick={() => { setBagOpen((v) => !v); setMapOpen(false); setVendingOpen(false); setRadioOpen(false); }}
            aria-label={t.backpack}
            className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-black/58 border border-white/20 hover:border-[#f5c400] flex items-center justify-center text-white/90 shadow-sm"
            title={`${t.backpack} (B)`}
          >
            <TacticalIcon id="bag" className="w-3.5 h-3.5 pointer-events-none" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={t.audio}
            className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-black/58 border border-white/20 hover:border-[#f5c400] flex items-center justify-center text-white/90 shadow-sm"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5 pointer-events-none" /> : <VolumeX className="w-3.5 h-3.5 text-white/45 pointer-events-none" />}
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            aria-label={t.matchPaused}
            className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-black/58 border border-white/20 hover:border-[#e0202a] flex items-center justify-center text-white/90 shadow-sm"
          >
            <Pause className="w-3.5 h-3.5 pointer-events-none" />
          </button>
        </div>
      </div>

      {/* Compact icon-only Mine & Bonfire buttons tucked neatly near left utility stack */}
      {!hud.vehicle && hud.phase === 'combat' && !hud.finished && ((hud.mines || 0) > 0 || (hud.bonfires || 0) > 0) && (
        <div className="absolute left-2 sm:left-3 bottom-[36%] z-20 flex items-center gap-1.5 pointer-events-auto">
          {(hud.mines || 0) > 0 && onPlantMine && (
            <button
              type="button"
              onClick={onPlantMine}
              className="relative w-8 h-8 rounded-full bg-black/68 border border-[#f43f5e]/80 text-[#fda4af] flex items-center justify-center active:scale-95"
              title="Mine (6)"
              aria-label="Landmine"
            >
              <Bomb className="w-4 h-4 pointer-events-none" />
              <span className="absolute -bottom-1 -right-1 min-w-[14px] h-3.5 px-0.5 rounded-full bg-[#0c1016] border border-[#f43f5e]/80 text-[8px] font-mono font-black text-white flex items-center justify-center pointer-events-none">
                {hud.mines}
              </span>
            </button>
          )}
          {(hud.bonfires || 0) > 0 && onDeployBonfire && (
            <button
              type="button"
              onClick={onDeployBonfire}
              className="relative w-8 h-8 rounded-full bg-black/68 border border-[#fb923c]/80 text-[#fdba74] flex items-center justify-center active:scale-95"
              title="Bonfire (7)"
              aria-label="Bonfire"
            >
              <Flame className="w-4 h-4 pointer-events-none" />
              <span className="absolute -bottom-1 -right-1 min-w-[14px] h-3.5 px-0.5 rounded-full bg-[#0c1016] border border-[#fb923c]/80 text-[8px] font-mono font-black text-white flex items-center justify-center pointer-events-none">
                {hud.bonfires}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Virtual Analog Joystick (Custom HUD Positioned + Sprint Lock) */}
      <div
        ref={joyRef}
        onPointerDown={handleJoyStart}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
        className={`absolute z-20 rounded-full bg-white/10 border-2 pointer-events-auto touch-none transition-colors ${
          sprintLocked ? 'border-[#f5c400]' : 'border-white/35'
        }`}
        style={{
          left: `${hudLayout.joystick.x}%`,
          top: `${hudLayout.joystick.y}%`,
          width: '92px',
          height: '92px',
          opacity: hudLayout.joystick.opacity,
          transform: `translate(-50%, -50%) scale(${hudLayout.joystick.size})`,
        }}
      >
        <div
          ref={knobRef}
          className={`w-9 h-9 rounded-full border-2 border-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none ${
            sprintLocked ? 'bg-[#f5c400]' : 'bg-white/65'
          }`}
        />
        {settings.autoSprint && (
          <div
            className={`absolute -top-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full border flex items-center justify-center pointer-events-none ${
              sprintLocked ? 'bg-[#f5c400] border-white text-[#111]' : 'bg-[#0d1118]/85 border-white/35 text-white/75'
            }`}
          >
            <TacticalIcon id="sprint" className="w-3 h-3" />
          </div>
        )}
      </div>

      {/* Vehicle HUD when driving */}
      {hud.vehicle && !hud.finished && (
        <div className="absolute bottom-24 short:bottom-12 left-1/2 -translate-x-1/2 z-20 tac-panel-accent px-5 short:px-3 py-2.5 short:py-1.5 flex items-center gap-5 short:gap-3 pointer-events-auto">
          <div>
            <div className="text-[10px] font-bold text-[#38bdf8]">{hud.vehicle.name}</div>
            <div className="text-2xl short:text-lg font-black font-mono tabular-nums leading-none">
              {hud.vehicle.speedKmh} <span className="text-xs font-normal text-white/60">KM/H</span>
            </div>
          </div>
          <div className="w-28 short:w-20">
            <div className="flex justify-between text-[10px] font-mono tabular-nums text-white/70 mb-0.5">
              <span>HP</span>
              <span>{hud.vehicle.hp}/{hud.vehicle.maxHp}</span>
            </div>
            <div className="h-2 bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#22c55e] rounded-full"
                style={{ width: `${Math.max(0, (hud.vehicle.hp / hud.vehicle.maxHp) * 100)}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleVehicle}
            className="h-9 short:h-7 px-4 short:px-3 tac-btn-danger text-xs whitespace-nowrap"
          >
            {isId ? 'KELUAR (E)' : 'EXIT (E)'}
          </button>
        </div>
      )}

      {/* Custom HUD Positioned Combat Controls (Authentic Free Fire / PUBG Mobile Silhouettes) */}
      {!hud.vehicle && (
        <div className="absolute inset-0 z-20 pointer-events-none">
          {/* Main Right Fire Button (drag up to headshot while firing!) */}
          <button
            type="button"
            onPointerDown={handleMainFireDown}
            onPointerMove={handleMainFireMove}
            onPointerUp={handleMainFireUp}
            onPointerCancel={handleMainFireUp}
            className="absolute rounded-full bg-[#e0202a]/90 active:bg-[#ff3b3b] active:scale-95 border-[3px] border-[#f5c400] text-white flex items-center justify-center shadow-xl pointer-events-auto touch-none"
            style={{
              left: `${hudLayout.fire.x}%`,
              top: `${hudLayout.fire.y}%`,
              width: '66px',
              height: '66px',
              opacity: hudLayout.fire.opacity,
              transform: `translate(-50%, -50%) scale(${hudLayout.fire.size})`,
            }}
            title={isId ? 'Tembak (Geser ke atas saat menembak untuk headshot)' : 'Fire (Drag upward while firing for headshots)'}
            aria-label={isId ? 'Tembak' : 'Fire'}
          >
            <TacticalIcon id="fire" className="w-8 h-8 pointer-events-none" />
          </button>

          {/* Optional Left Fire Button (3/4-Finger Claw) */}
          {(settings.leftFireButton || !hudLayout.leftFire.hidden) && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                try {
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                } catch {
                  // ignore unsupported capture
                }
                onFire(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onFire(false);
              }}
              onPointerCancel={() => onFire(false)}
              className="absolute rounded-full bg-[#e0202a]/78 active:bg-[#ff3b3b] border-2 border-[#f5c400] text-white flex items-center justify-center shadow-lg pointer-events-auto touch-none"
              style={{
                left: `${hudLayout.leftFire.x}%`,
                top: `${hudLayout.leftFire.y}%`,
                width: '50px',
                height: '50px',
                opacity: hudLayout.leftFire.opacity,
                transform: `translate(-50%, -50%) scale(${hudLayout.leftFire.size})`,
              }}
              title={isId ? 'Tembak Kiri' : 'Left Fire'}
              aria-label={isId ? 'Tembak Kiri' : 'Left Fire'}
            >
              <TacticalIcon id="leftFire" className="w-6 h-6" />
            </button>
          )}

          {/* ADS / Scope */}
          <button
            type="button"
            onClick={onToggleAds}
            className={`absolute rounded-full border-2 flex items-center justify-center pointer-events-auto active:scale-95 transition-colors ${
              hud.ads ? 'bg-[#f5c400] border-white text-[#111]' : 'bg-[#0d1118]/82 border-white/40 text-white'
            }`}
            style={{
              left: `${hudLayout.ads.x}%`,
              top: `${hudLayout.ads.y}%`,
              width: '40px',
              height: '40px',
              opacity: hudLayout.ads.opacity,
              transform: `translate(-50%, -50%) scale(${hudLayout.ads.size})`,
            }}
            title={isId ? 'Scope (Q / Klik Kanan)' : 'Scope / ADS (Q / Right Click)'}
            aria-label="Scope"
          >
            <TacticalIcon id="scope" className="w-5 h-5" />
          </button>

          {/* Jump / Parachute */}
          <button
            type="button"
            onClick={onJump}
            className="absolute rounded-full bg-[#0d1118]/82 active:bg-white/25 border-2 border-white/40 text-white flex items-center justify-center pointer-events-auto"
            style={{
              left: `${hudLayout.jump.x}%`,
              top: `${hudLayout.jump.y}%`,
              width: '40px',
              height: '40px',
              opacity: hudLayout.jump.opacity,
              transform: `translate(-50%, -50%) scale(${hudLayout.jump.size})`,
            }}
            title={isId ? 'Lompat / Terjun (Space)' : 'Jump / Deploy (Space)'}
            aria-label={isId ? 'Lompat' : 'Jump'}
          >
            <TacticalIcon id="jump" className="w-5 h-5" />
          </button>

          {/* Crouch / Slide */}
          <button
            type="button"
            onClick={onToggleCrouch}
            className={`absolute rounded-full border-2 flex items-center justify-center pointer-events-auto transition-colors ${
              hud.crouching || hud.sliding ? 'bg-[#f5c400] border-white text-[#111]' : 'bg-[#0d1118]/82 border-white/40 text-white'
            }`}
            style={{
              left: `${hudLayout.crouch.x}%`,
              top: `${hudLayout.crouch.y}%`,
              width: '40px',
              height: '40px',
              opacity: hudLayout.crouch.opacity,
              transform: `translate(-50%, -50%) scale(${hudLayout.crouch.size})`,
            }}
            title={isId ? 'Jongkok / Slide (C)' : 'Crouch / Slide (C)'}
            aria-label={isId ? 'Jongkok' : 'Crouch'}
          >
            <TacticalIcon id="crouch" className="w-5 h-5" />
          </button>

          {/* Prone / Tiarap */}
          {!hudLayout.prone.hidden && (
            <button
              type="button"
              onClick={onToggleProne}
              className={`absolute rounded-full border-2 flex items-center justify-center pointer-events-auto transition-colors ${
                hud.prone ? 'bg-[#f5c400] border-white text-[#111]' : 'bg-[#0d1118]/82 border-white/40 text-white'
              }`}
              style={{
                left: `${hudLayout.prone.x}%`,
                top: `${hudLayout.prone.y}%`,
                width: '40px',
                height: '40px',
                opacity: hudLayout.prone.opacity,
                transform: `translate(-50%, -50%) scale(${hudLayout.prone.size})`,
              }}
              title={isId ? 'Tiarap / Prone (Z)' : 'Prone (Z)'}
              aria-label={isId ? 'Tiarap' : 'Prone'}
            >
              <TacticalIcon id="prone" className="w-5 h-5" />
            </button>
          )}

          {/* Reload (shows live progress arc while reloading) */}
          <button
            type="button"
            onClick={onReload}
            className={`absolute rounded-full bg-[#0d1118]/82 active:bg-white/25 border-2 flex items-center justify-center pointer-events-auto transition-colors ${
              hud.reloading ? 'border-[#f5c400]/45 text-[#f5c400]' : 'border-white/40 text-white'
            }`}
            style={{
              left: `${hudLayout.reload.x}%`,
              top: `${hudLayout.reload.y}%`,
              width: '40px',
              height: '40px',
              opacity: hudLayout.reload.opacity,
              transform: `translate(-50%, -50%) scale(${hudLayout.reload.size})`,
            }}
            title="Reload (R)"
            aria-label="Reload"
          >
            {hud.reloading && (
              <svg viewBox="0 0 40 40" className="absolute -inset-[2px] w-[40px] h-[40px] -rotate-90 pointer-events-none">
                <circle
                  cx="20"
                  cy="20"
                  r="18"
                  fill="none"
                  stroke="#f5c400"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 18}
                  strokeDashoffset={2 * Math.PI * 18 * (1 - Math.max(0, Math.min(1, hud.reloadProgress)))}
                />
              </svg>
            )}
            <TacticalIcon id="reload" className={`w-5 h-5 ${hud.reloading ? 'animate-spin' : ''}`} />
          </button>

          {/* Operator Active Skill */}
          <button
            type="button"
            onClick={onActivateSkill}
            disabled={!skillReady}
            className="absolute rounded-full border-2 flex items-center justify-center pointer-events-auto transition-colors"
            style={{
              left: `${hudLayout.skill.x}%`,
              top: `${hudLayout.skill.y}%`,
              width: '40px',
              height: '40px',
              opacity: skillReady ? hudLayout.skill.opacity : hudLayout.skill.opacity * 0.6,
              transform: `translate(-50%, -50%) scale(${hudLayout.skill.size})`,
              backgroundColor: skillReady ? 'rgba(13,17,24,0.9)' : 'rgba(13,17,24,0.65)',
              borderColor: skillReady ? hud.operatorSkill.color : 'rgba(255,255,255,0.22)',
              color: skillReady ? hud.operatorSkill.color : 'rgba(255,255,255,0.5)',
            }}
            title={`${hud.operatorSkill.skillName} (V)`}
            aria-label={isId ? 'Skill Operator' : 'Operator Skill'}
          >
            {skillReady ? (
              <TacticalIcon id="skill" className="w-5 h-5" />
            ) : (
              <span className="text-[10px] font-mono font-black tabular-nums">{hud.operatorSkill.cooldownLeft}</span>
            )}
          </button>

          {/* Gloo Wall */}
          <button
            type="button"
            onClick={onGlooWall}
            className="absolute rounded-full bg-[#0d1118]/85 active:bg-[#22d3ee]/30 border-2 border-[#22d3ee]/80 text-[#67e8f9] flex items-center justify-center pointer-events-auto"
            style={{
              left: `${hudLayout.gloo.x}%`,
              top: `${hudLayout.gloo.y}%`,
              width: '40px',
              height: '40px',
              opacity: hudLayout.gloo.opacity,
              transform: `translate(-50%, -50%) scale(${hudLayout.gloo.size})`,
            }}
            title="Gloo Wall (G)"
            aria-label="Gloo Wall"
          >
            <TacticalIcon id="gloo" className="w-5 h-5" />
            <span className="absolute -bottom-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#0c1016] border border-[#22d3ee]/80 text-[8.5px] font-mono font-black text-white flex items-center justify-center tabular-nums">
              {hud.glooWalls}
            </span>
          </button>

          {/* Frag Grenade */}
          <button
            type="button"
            onClick={onFrag}
            className="absolute rounded-full bg-[#0d1118]/85 active:bg-[#f97316]/30 border-2 border-[#f97316]/80 text-[#fdba74] flex items-center justify-center pointer-events-auto"
            style={{
              left: `${hudLayout.frag.x}%`,
              top: `${hudLayout.frag.y}%`,
              width: '40px',
              height: '40px',
              opacity: hudLayout.frag.opacity,
              transform: `translate(-50%, -50%) scale(${hudLayout.frag.size})`,
            }}
            title="Frag Grenade (4)"
            aria-label="Frag Grenade"
          >
            <TacticalIcon id="frag" className="w-5 h-5" />
            <span className="absolute -bottom-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#0c1016] border border-[#f97316]/80 text-[8.5px] font-mono font-black text-white flex items-center justify-center tabular-nums">
              {hud.frags}
            </span>
          </button>

          {/* Smoke Grenade */}
          <button
            type="button"
            onClick={onSmoke}
            className="absolute rounded-full bg-[#0d1118]/85 active:bg-white/25 border-2 border-white/55 text-white flex items-center justify-center pointer-events-auto"
            style={{
              left: `${hudLayout.smoke.x}%`,
              top: `${hudLayout.smoke.y}%`,
              width: '40px',
              height: '40px',
              opacity: hudLayout.smoke.opacity,
              transform: `translate(-50%, -50%) scale(${hudLayout.smoke.size})`,
            }}
            title="Smoke Grenade (5)"
            aria-label="Smoke Grenade"
          >
            <TacticalIcon id="smoke" className="w-5 h-5" />
            <span className="absolute -bottom-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#0c1016] border border-white/55 text-[8.5px] font-mono font-black text-white flex items-center justify-center tabular-nums">
              {hud.smokes}
            </span>
          </button>

          {/* Medkit */}
          <button
            type="button"
            onClick={onMedkit}
            className="absolute rounded-full bg-[#0d1118]/85 active:bg-[#22c55e]/30 border-2 border-[#22c55e]/80 text-[#86efac] flex items-center justify-center pointer-events-auto"
            style={{
              left: `${hudLayout.medkit.x}%`,
              top: `${hudLayout.medkit.y}%`,
              width: '40px',
              height: '40px',
              opacity: hudLayout.medkit.opacity,
              transform: `translate(-50%, -50%) scale(${hudLayout.medkit.size})`,
            }}
            title="Medkit (M)"
            aria-label="Medkit"
          >
            <TacticalIcon id="medkit" className="w-5 h-5" />
            <span className="absolute -bottom-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#0c1016] border border-[#22c55e]/80 text-[8.5px] font-mono font-black text-white flex items-center justify-center tabular-nums pointer-events-none">
              {hud.medkits}
            </span>
          </button>
        </div>
      )}

      {/* Slim, Clean Bottom-Center Weapon Silhouettes + Icon Armor/EP/HP Bar */}
      {!hud.vehicle && (
        <div className="absolute bottom-1.5 sm:bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 w-[min(90vw,410px)] short:w-[clamp(210px,38vw,300px)] pointer-events-auto">
          <div className="flex items-center gap-1 w-full">
            {hud.slots.map((s, idx) => (
              <button
                key={s.weapon + idx}
                onClick={() => onSwitchWeapon(idx)}
                className={`flex-1 h-8 sm:h-10 px-2 border flex items-center justify-between gap-1 min-w-0 transition-colors rounded-xl shadow-sm ${
                  idx === hud.activeSlot
                    ? 'bg-black/74 border-[#f5c400]'
                    : 'bg-black/48 border-white/15 opacity-75 hover:opacity-100'
                }`}
              >
                <div className="w-9 h-4 sm:w-11 sm:h-5 shrink-0">
                  <WeaponSilhouette weaponId={s.weapon} skinId={s.skin} />
                </div>
                <span className="text-[8.5px] sm:text-[10px] font-mono font-bold tabular-nums text-[#f5c400] truncate">
                  {s.ammo}/{s.reserve}
                </span>
              </button>
            ))}
          </div>

          <div className="w-full bg-black/58 border border-white/15 px-2 py-1 space-y-0.5 rounded-xl shadow-md">
            <div className="flex items-center gap-1.5 text-[8px] font-mono tabular-nums">
              <Shield className="w-2.5 h-2.5 text-[#38bdf8] shrink-0" />
              <span className="text-[#38bdf8] font-bold">{hud.armorLv}</span>
              <div className="flex-1 h-1 bg-white/15 overflow-hidden rounded-full">
                <div className="h-full bg-[#38bdf8]" style={{ width: `${armorPct}%` }} />
              </div>
              <Zap className="w-2.5 h-2.5 text-[#f5c400] shrink-0 ml-1" />
              <div className="flex-1 h-1 bg-white/15 overflow-hidden rounded-full">
                <div className="h-full bg-[#f5c400]" style={{ width: `${epPct}%` }} />
              </div>
            </div>
            <div className="relative h-2.5 sm:h-3 bg-white/15 overflow-hidden rounded-full">
              <div
                className={`h-full ${hpPct < 30 ? 'bg-[#ef4444]' : 'bg-white'}`}
                style={{ width: `${hpPct}%` }}
              />
              <div className="absolute inset-0 px-1.5 flex items-center justify-between text-[8px] sm:text-[9px] font-black tabular-nums mix-blend-difference text-white">
                <span>{hud.hp}/{hud.maxHp}</span>
                <span>{activeSlot?.name}</span>
              </div>
            </div>
          </div>

          {!isTouch && (
            <div className="hidden md:flex short:hidden items-center gap-2.5 text-[10px] text-white/60 whitespace-nowrap">
              {isId ? (
                <>
                  <span>WASD Gerak</span>
                  <span>Shift Lari</span>
                  <span>C Slide</span>
                  <span>Z Prone</span>
                  <span>4 Frag</span>
                  <span>5 Smoke</span>
                  <span>G Gloo</span>
                  <span>V Skill</span>
                  <span>Tab Peta</span>
                </>
              ) : (
                <>
                  <span>WASD Move</span>
                  <span>Shift Sprint</span>
                  <span>C Slide</span>
                  <span>Z Prone</span>
                  <span>4 Frag</span>
                  <span>5 Smoke</span>
                  <span>G Gloo</span>
                  <span>V Skill</span>
                  <span>Tab Map</span>
                </>
              )}
              <button onClick={onRequestLock} className="text-[#f5c400] hover:underline">
                {hud.pointerLocked
                  ? (isId ? 'Mouse Terkunci' : 'Mouse Locked')
                  : (isId ? 'Kunci Mouse' : 'Lock Mouse')}
              </button>
            </div>
          )}
        </div>
      )}

      {/* CS Buy Phase Shop Overlay */}
      {hud.csState && hud.phase === 'buy' && !hud.finished && (
        <div className="absolute inset-0 z-30 bg-black/72 flex items-center justify-center p-2 sm:p-4 pointer-events-auto">
          <div className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto tac-panel-accent p-3 sm:p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-2.5 gap-2">
              <div>
                <h3 className="text-lg sm:text-xl font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
                  {t.buyShopTitle} {hud.csState.round}
                </h3>
                <p className="text-[11px] text-white/65 tabular-nums">
                  {isId ? 'Mulai' : 'Starts'} {hud.csState.buyTimeLeft}s · {isId ? 'Dana' : 'Funds'}:{' '}
                  <span className="text-[#22c55e] font-black">${hud.csState.cash}</span>
                  {hud.csState.lossStreak > 0 && (
                    <span className="ml-2 text-[#f5c400]">
                      +{300 * hud.csState.lossStreak}$ {isId ? 'Streak Kalah' : 'Loss Bonus'}
                    </span>
                  )}
                </p>
              </div>
              <button
                onClick={onSkipBuyPhase}
                className="h-8 sm:h-9 px-4 sm:px-5 tac-btn-primary text-xs whitespace-nowrap"
              >
                {t.readyFight}
              </button>
            </div>
            <div className="text-[10px] text-white/50 mb-2 font-mono">
              {isId
                ? `First to ${hud.csState.roundsToWin} · Kill +$350 · Menang +$1600 · Kalah +$1100+`
                : `First to ${hud.csState.roundsToWin} · Kill +$350 · Win +$1600 · Loss +$1100+`}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 short:grid-cols-4 gap-1.5 sm:gap-2">
              {CS_BUY_ITEMS.map((item) => {
                const canAfford = hud.csState!.cash >= item.cost;
                return (
                  <button
                    key={item.id}
                    disabled={!canAfford}
                    onClick={() => onBuyCsItem(item.id)}
                    className={`p-2 short:p-1.5 tac-card text-left transition-colors ${
                      canAfford ? 'hover:border-[#f5c400]' : 'opacity-45 cursor-not-allowed'
                    }`}
                  >
                    <div className="text-[9px] text-white/50 truncate">{item.category}</div>
                    <div className="text-[11px] short:text-[10px] font-black truncate">{item.label}</div>
                    <div className="text-[11px] short:text-[10px] font-mono font-bold text-[#22c55e] mt-0.5 tabular-nums">${item.cost}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Interactive Tactical Map */}
      {mapOpen && !hud.finished && (
        <div className="absolute inset-0 z-40 bg-black/82 flex items-center justify-center p-2 sm:p-4 pointer-events-auto">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto tac-panel-accent p-3 sm:p-4 shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-sm sm:text-lg font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
                  {t.tacticalMap} — {hud.mapName.toUpperCase()}
                </h3>
                <p className="text-[10px] text-white/60">{t.tapWaypoint}</p>
              </div>
              <div className="flex items-center gap-2">
                {hud.waypoint && (
                  <button onClick={onClearWaypoint} className="h-7 px-2.5 tac-card text-[10px] font-bold hover:border-[#f5c400]">
                    {t.clearPin}
                  </button>
                )}
                <button onClick={() => setMapOpen(false)} aria-label={t.close} className="text-white/70 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="relative aspect-square w-full max-w-[min(86vw,62dvh)] mx-auto bg-[#161d26] border border-white/15 rounded-xl overflow-hidden">
              <svg viewBox="-1 -1 2 2" className="w-full h-full cursor-crosshair" onClick={handleFullMapClick}>
                <line x1="-1" y1="0" x2="1" y2="0" stroke="rgba(255,255,255,0.08)" strokeWidth="0.008" />
                <line x1="0" y1="-1" x2="0" y2="1" stroke="rgba(255,255,255,0.08)" strokeWidth="0.008" />
                {hud.planeNormPath && (
                  <line
                    x1={hud.planeNormPath.x1}
                    y1={hud.planeNormPath.z1}
                    x2={hud.planeNormPath.x2}
                    y2={hud.planeNormPath.z2}
                    stroke="#f5c400"
                    strokeWidth="0.015"
                    strokeDasharray="0.04 0.03"
                  />
                )}
                <circle
                  cx={hud.zoneNormX}
                  cy={hud.zoneNormZ}
                  r={Math.max(0.05, hud.zoneNormR)}
                  fill="rgba(25,216,255,0.1)"
                  stroke="#19d8ff"
                  strokeWidth="0.018"
                />
                <circle
                  cx={hud.targetZoneNormX}
                  cy={hud.targetZoneNormZ}
                  r={targetZoneR}
                  fill="none"
                  stroke="#ffffff"
                  strokeDasharray="0.04 0.03"
                  strokeWidth="0.012"
                />
                {hud.forecastZone && (
                  <circle
                    cx={hud.forecastZone.x}
                    cy={hud.forecastZone.z}
                    r={Math.max(0.04, hud.forecastZone.r)}
                    fill="none"
                    stroke="#fbbf24"
                    strokeDasharray="0.03 0.03"
                    strokeWidth="0.014"
                  />
                )}
                {hud.blueZone && (
                  <circle
                    cx={hud.blueZone.x}
                    cy={hud.blueZone.z}
                    r={Math.max(0.08, hud.blueZone.r)}
                    fill="rgba(56,189,248,0.22)"
                    stroke="#38bdf8"
                    strokeWidth="0.016"
                  />
                )}
                {hud.redZone && (
                  <circle
                    cx={hud.redZone.x}
                    cy={hud.redZone.z}
                    r={Math.max(0.08, hud.redZone.r)}
                    fill="rgba(239,68,68,0.28)"
                    stroke="#ff3b3b"
                    strokeWidth="0.018"
                  />
                )}
                {safeZoneGuide && (
                  <line
                    x1={safeZoneGuide.x1}
                    y1={safeZoneGuide.y1}
                    x2={safeZoneGuide.x2}
                    y2={safeZoneGuide.y2}
                    stroke="#ffffff"
                    strokeWidth="0.014"
                    strokeDasharray="0.035 0.025"
                    opacity="0.92"
                  />
                )}
                {hud.pois.map((poi) => (
                  <g key={poi.name}>
                    <circle
                      cx={poi.normX}
                      cy={poi.normZ}
                      r="0.02"
                      fill={poi.tier === 'high' ? '#f5c400' : poi.tier === 'mid' ? '#38bdf8' : '#cbd5e1'}
                    />
                    <text
                      x={poi.normX}
                      y={poi.normZ - 0.04}
                      textAnchor="middle"
                      fontSize="0.068"
                      fill="#ffffff"
                      fontWeight="700"
                    >
                      {poi.name}
                    </text>
                  </g>
                ))}
                {hud.minimapEntities.map((ent, idx) => (
                  <circle
                    key={idx}
                    cx={ent.x}
                    cy={ent.z}
                    r={
                      ent.type === 'bounty'
                        ? 0.042
                        : ent.type === 'airdrop' || ent.type === 'arsenal' || ent.type === 'drone'
                          ? 0.036
                          : ent.type === 'chest' || ent.type === 'infobox' || ent.type === 'cyber'
                            ? 0.03
                            : ent.type === 'vending' || ent.type === 'vehicle' || ent.type === 'bonfire'
                              ? 0.025
                              : ent.type === 'footstep'
                                ? 0.026
                                : ent.type === 'launchpad' || ent.type === 'mine'
                                  ? 0.022
                                  : ent.type === 'mushroom'
                                    ? 0.018
                                    : 0.022
                    }
                    fill={
                      ent.type === 'bounty'
                        ? '#ff2b2b'
                        : ent.type === 'ally'
                          ? '#38bdf8'
                          : ent.type === 'airdrop' || ent.type === 'drone'
                            ? '#f5c400'
                            : ent.type === 'arsenal'
                              ? '#fde047'
                              : ent.type === 'infobox'
                                ? '#fbbf24'
                                : ent.type === 'cyber'
                                  ? '#06b6d4'
                                  : ent.type === 'bonfire'
                                    ? '#fb923c'
                                    : ent.type === 'mine'
                                      ? '#f43f5e'
                                      : ent.type === 'chest'
                                        ? '#a855f7'
                                        : ent.type === 'vending' || ent.type === 'gloo'
                                          ? '#22d3ee'
                                          : ent.type === 'launchpad'
                                            ? '#facc15'
                                            : ent.type === 'mushroom'
                                              ? '#4ade80'
                                              : ent.type === 'vehicle'
                                                ? '#a3e635'
                                                : ent.type === 'deathbox'
                                                  ? '#fbbf24'
                                                  : ent.type === 'scan'
                                                    ? '#c084fc'
                                                    : ent.type === 'footstep'
                                                      ? '#fb923c'
                                                      : '#ef4444'
                    }
                    stroke={ent.type === 'bounty' || ent.type === 'drone' ? '#fff' : undefined}
                    strokeWidth={ent.type === 'bounty' ? 0.012 : ent.type === 'drone' ? 0.008 : undefined}
                    className={ent.type === 'bounty' || ent.type === 'drone' ? 'animate-pulse' : undefined}
                    opacity={ent.type === 'footstep' ? 0.85 : 1}
                  />
                ))}
                {hud.waypoint && (
                  <circle cx={hud.waypoint.normX} cy={hud.waypoint.normZ} r="0.045" fill="none" stroke="#f5c400" strokeWidth="0.02" />
                )}
                <g transform={`translate(${hud.playerNormX}, ${hud.playerNormZ}) rotate(${180 - (hud.playerYaw * 180) / Math.PI})`}>
                  <polygon points="0,-0.07 0.045,0.05 0,0.02 -0.045,0.05" fill="#f5c400" stroke="#000" strokeWidth="0.012" />
                </g>
              </svg>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[9.5px] sm:text-[10px] text-white/75 gap-2 flex-wrap">
              <span className="font-mono">{isId ? 'Zona' : 'Zone'} {hud.zonePhase} ({hud.zoneRadius}m) → {hud.zoneTargetRadius}m</span>
              <span className="flex items-center gap-x-2 gap-y-0.5 flex-wrap">
                <span className="text-[#38bdf8]">● {isId ? 'Zona Biru' : 'Blue'}</span>
                <span className="text-[#ff5252]">● {isId ? 'Bahaya/Bounty' : 'Red/Bounty'}</span>
                <span className="text-[#fbbf24]">● {isId ? 'Info/Z+1' : 'Info/Z+1'}</span>
                <span className="text-[#facc15]">● {isId ? 'Drone/Arsenal' : 'Drone/Vault'}</span>
                <span className="text-[#c084fc]">● Chest</span>
                <span className="text-[#22d3ee]">● Cyber/Shop</span>
                <span className="text-[#fb923c]">● Fire/Step</span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* In-Match Backpack & Attachments Drawer */}
      {bagOpen && !hud.finished && (
        <div className="absolute right-2 top-11 short:top-10 z-40 w-64 sm:w-72 max-h-[calc(100dvh-56px)] overflow-y-auto tac-panel-accent p-2.5 sm:p-3.5 shadow-2xl pointer-events-auto">
          <div className="flex items-center justify-between mb-2.5">
            <h4 className="text-xs font-black italic text-[#f5c400] tracking-wider" style={{ fontFamily: 'var(--font-tech)' }}>{t.backpack}</h4>
            <button onClick={() => setBagOpen(false)} aria-label={t.close} className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-2 mb-3">
            {hud.slots.map((s, i) => (
              <div key={i} className={`p-2 rounded-lg border ${i === hud.activeSlot ? 'border-[#f5c400] bg-[#1a1812]' : 'border-white/10 bg-[#141720]'}`}>
                <div className="flex justify-between text-xs font-black">
                  <span className="flex items-center gap-1.5">
                    <span>{s.name}</span>
                    {(s.chipLv || 0) > 0 && (
                      <span className="text-[9px] px-1.5 rounded-md bg-[#facc15] text-[#111] font-black">
                        CHIP LV.{s.chipLv}
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-[#f5c400] tabular-nums">{s.ammo}/{s.reserve}</span>
                </div>
                <div className="mt-1 text-[10px] text-white/60 font-mono">
                  Scope {s.attachments.scope}x · Mag Lv.{s.attachments.mag} · {s.attachments.muzzle !== 'none' ? s.attachments.muzzle : 'No Muzzle'}
                </div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              onClick={onMedkit}
              className="p-2 rounded-lg bg-[#16241b] border border-[#22c55e]/50 text-[10px] font-bold flex flex-col items-center gap-0.5 tabular-nums"
            >
              <Heart className="w-3.5 h-3.5 text-[#22c55e]" />
              <span>Med {hud.medkits}</span>
            </button>
            <button
              onClick={onInhaler}
              className="p-2 rounded-lg bg-[#252011] border border-[#f5c400]/50 text-[10px] font-bold flex flex-col items-center gap-0.5 tabular-nums"
            >
              <Wind className="w-3.5 h-3.5 text-[#f5c400]" />
              <span>Inh {hud.inhalers}</span>
            </button>
            <button
              onClick={onRepairKit}
              className="p-2 rounded-lg bg-[#12202d] border border-[#38bdf8]/50 text-[10px] font-bold flex flex-col items-center gap-0.5 tabular-nums"
            >
              <Wrench className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span>Rep {hud.repairKits}</span>
            </button>
          </div>
        </div>
      )}

      {/* In-Match Free Fire Vending Machine Shop Drawer */}
      {vendingOpen && !hud.csState && !hud.finished && (
        <div className="absolute right-2 top-11 short:top-10 z-40 w-68 sm:w-80 max-h-[calc(100dvh-56px)] overflow-y-auto tac-panel-accent p-2.5 sm:p-3 shadow-2xl pointer-events-auto">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <Store className="w-4 h-4 text-[#22d3ee]" />
              <h4 className="text-xs font-black italic text-[#22d3ee] tracking-wider" style={{ fontFamily: 'var(--font-tech)' }}>
                {isId ? 'VENDING SHOP' : 'VENDING SHOP'}
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-0.5 text-[11px] font-mono font-black text-[#facc15] tabular-nums">
                <Coins className="w-3 h-3" />
                {hud.coins}
              </span>
              <button onClick={() => setVendingOpen(false)} aria-label={t.close} className="text-white/60 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {FF_VENDING_ITEMS.map((item) => {
              const canAfford = hud.coins >= item.cost;
              return (
                <button
                  key={item.id}
                  disabled={!canAfford}
                  onClick={() => onBuyVendingItem(item.id)}
                  className={`p-2 short:p-1.5 tac-card text-left transition-colors ${
                    canAfford ? 'hover:border-[#22d3ee]' : 'opacity-45 cursor-not-allowed'
                  }`}
                >
                  <div className="text-[8.5px] font-black tracking-wider" style={{ color: item.color }}>
                    {item.tag}
                  </div>
                  <div className="text-[10.5px] short:text-[9.5px] font-black text-white truncate">
                    {item.label}
                  </div>
                  <div className="mt-0.5 flex items-center gap-0.5 text-[10px] font-mono font-bold text-[#facc15] tabular-nums">
                    <Coins className="w-2.5 h-2.5" />
                    {item.cost}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Pause Overlay with Live Settings (ultra-compact 2-column on Android landscape) */}
      {hud.paused && !hud.finished && (
        <div className="absolute inset-0 z-40 bg-black/82 flex items-center justify-center p-2 sm:p-4 pointer-events-auto">
          <div className="w-full max-w-sm short:max-w-xl max-h-[94dvh] overflow-y-auto tac-panel-accent p-4 short:p-2.5 shadow-2xl">
            <div className="flex items-center justify-between gap-2 mb-3 short:mb-2 pb-1.5 border-b border-white/10">
              <h3 className="text-lg sm:text-xl short:text-base font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
                {t.matchPaused}
              </h3>
              {/* Live EN | ID Language Switcher */}
              <div className="flex items-center gap-1 shrink-0">
                <Globe className="w-3.5 h-3.5 text-white/60" />
                {(['en', 'id'] as const).map((code) => (
                  <button
                    key={code}
                    onClick={() => onUpdateSettings({ language: code })}
                    className={`h-6 px-2 text-[10px] font-black tracking-wider border chamfer-sm transition-colors ${
                      lang === code
                        ? 'bg-[#f5c400] border-[#f5c400] text-[#0c0e13]'
                        : 'bg-white/5 border-white/20 text-white/70 hover:text-white'
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 short:grid-cols-2 gap-2.5 short:gap-x-4 short:gap-y-1.5 mb-3 short:mb-2 text-xs short:text-[11px]">
              <label className="block">
                <div className="flex justify-between mb-0.5">
                  <span className="text-white/70">{t.lookSensitivity}</span>
                  <span className="font-mono tabular-nums text-[#f5c400]">{settings.sensitivity.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.1}
                  value={settings.sensitivity}
                  onChange={(e) => onUpdateSettings({ sensitivity: Number(e.target.value) })}
                  className="w-full accent-[#f5c400]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between mb-0.5">
                  <span className="text-white/70">{t.sfxVolume}</span>
                  <span className="font-mono tabular-nums text-[#f5c400]">{Math.round(settings.sfxVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
                  className="w-full accent-[#f5c400]"
                />
              </label>

              <div className="short:col-span-2">
                <div className="text-white/70 mb-0.5">{t.graphics}</div>
                <div className="grid grid-cols-4 gap-1">
                  {([
                    { id: 'low', label: t.smooth },
                    { id: 'medium', label: t.standard },
                    { id: 'high', label: t.ultra },
                    { id: 'max', label: t.max },
                  ] as const).map((g) => (
                    <button
                      key={g.id}
                      onClick={() => onUpdateSettings({ graphics: g.id, shadows: g.id !== 'low' })}
                      className={`h-7 short:h-6 text-[10px] font-black border chamfer-sm ${
                        settings.graphics === g.id
                          ? 'bg-[#f5c400] border-[#f5c400] text-[#111]'
                          : 'bg-white/5 border-white/15 text-white/70'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-white/70">{t.refreshRate}</span>
                <button
                  onClick={() =>
                    onUpdateSettings({ highFps: settings.highFps === 'high' ? 'normal' : 'high' })
                  }
                  className={`px-2 py-0.5 text-[10px] font-black chamfer-sm ${
                    settings.highFps === 'high' ? 'bg-[#f5c400] text-[#111]' : 'bg-white/10 text-white/60'
                  }`}
                >
                  {settings.highFps === 'high' ? '120 HZ' : '60 FPS'}
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-white/70">{t.autoLoot}</span>
                <button
                  onClick={() => onUpdateSettings({ autoLoot: !settings.autoLoot })}
                  className={`px-2 py-0.5 text-[10px] font-black chamfer-sm ${settings.autoLoot ? 'bg-[#22c55e] text-[#111]' : 'bg-white/10 text-white/60'}`}
                >
                  {settings.autoLoot ? t.active : t.off}
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-white/70">{t.autoSprint}</span>
                <button
                  onClick={() => onUpdateSettings({ autoSprint: !settings.autoSprint })}
                  className={`px-2 py-0.5 text-[10px] font-black chamfer-sm ${settings.autoSprint ? 'bg-[#f5c400] text-[#111]' : 'bg-white/10 text-white/60'}`}
                >
                  {settings.autoSprint ? t.active : t.off}
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-white/70">{t.leftFire}</span>
                <button
                  onClick={() => {
                    const nextShow = !settings.leftFireButton;
                    onUpdateSettings({
                      leftFireButton: nextShow,
                      hudLayout: {
                        ...settings.hudLayout,
                        leftFire: { ...settings.hudLayout.leftFire, hidden: !nextShow },
                      },
                    });
                  }}
                  className={`px-2 py-0.5 text-[10px] font-black chamfer-sm ${settings.leftFireButton ? 'bg-[#e0202a] text-white' : 'bg-white/10 text-white/60'}`}
                >
                  {settings.leftFireButton ? t.active : t.off}
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-white/70">{t.showFps}</span>
                <button
                  onClick={() => onUpdateSettings({ showFps: !settings.showFps })}
                  className={`px-2 py-0.5 text-[10px] font-black chamfer-sm ${settings.showFps ? 'bg-[#38bdf8] text-[#111]' : 'bg-white/10 text-white/60'}`}
                >
                  {settings.showFps ? t.active : t.off}
                </button>
              </div>
              <button
                onClick={onOpenHudEditor}
                className="short:h-7 h-8 tac-card border-[#f5c400]/75 hover:bg-[#f5c400] hover:text-[#111] text-[#f5c400] text-[10px] font-black flex items-center justify-center gap-1.5 transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{t.customHud}</span>
              </button>
            </div>

            <div className="flex flex-col short:flex-row gap-2">
              <button
                onClick={onTogglePause}
                className="flex-1 h-10 short:h-8 tac-btn-primary text-xs sm:text-sm flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>{t.resume}</span>
              </button>
              <button
                onClick={onExit}
                className="flex-1 h-10 short:h-8 tac-btn-danger text-xs flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.exitLobby}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Result Summary */}
      {hud.finished && hud.result && (
        <div className="absolute inset-0 z-50 bg-black/84 flex items-center justify-center p-2 sm:p-4 pointer-events-auto">
          <div
            className={`w-full max-w-md max-h-[92dvh] overflow-y-auto tac-panel-accent p-4 sm:p-6 short:p-3 text-center shadow-2xl ${
              hud.result.booyah ? 'border-t-4 border-t-[#f5c400]' : 'border-t-4 border-t-[#e0202a]'
            }`}
          >
            <div className="mb-1.5 flex justify-center">
              {hud.result.booyah ? (
                <Trophy className="w-10 h-10 short:w-8 short:h-8 text-[#f5c400]" />
              ) : (
                <Skull className="w-10 h-10 short:w-8 short:h-8 text-[#e0202a]" />
              )}
            </div>
            <h2
              className={`text-3xl sm:text-4xl short:text-2xl font-black italic tracking-wider ${
                hud.result.booyah ? 'text-[#f5c400]' : 'text-[#ef4444]'
              }`}
              style={{ fontFamily: 'var(--font-tech)' }}
            >
              {hud.result.booyah ? t.victory : t.eliminated}
            </h2>
            <p className="text-[11px] text-white/70 mt-1 mb-3 short:mb-2">
              #{hud.result.placement} / {hud.result.totalPlayers} · {hud.modeTitle} ({hud.mapName})
            </p>

            <div className="grid grid-cols-3 gap-2 mb-3 short:mb-2">
              <div className="p-2 short:p-1.5 tac-card">
                <div className="text-base sm:text-lg font-black tabular-nums">{hud.result.kills}</div>
                <div className="text-[9px] text-white/55">{t.kills}</div>
              </div>
              <div className="p-2 short:p-1.5 tac-card">
                <div className="text-base sm:text-lg font-black tabular-nums">{hud.result.damage}</div>
                <div className="text-[9px] text-white/55">DAMAGE</div>
              </div>
              <div className="p-2 short:p-1.5 tac-card">
                <div className="text-base sm:text-lg font-black tabular-nums">{hud.result.headshots}</div>
                <div className="text-[9px] text-white/55">{t.headshot}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-black tabular-nums mb-4 short:mb-2.5">
              <span className="text-[#f5c400]">+{hud.result.goldEarned} GOLD</span>
              <span className="text-[#c084fc]">+{hud.result.rubyEarned} RUBY</span>
              <span className="text-[#34d399]">+{hud.result.expEarned} EXP</span>
              {hud.result.rankDelta !== 0 && (
                <span className={hud.result.rankDelta > 0 ? 'text-[#34d399]' : 'text-[#f87171]'}>
                  {hud.result.rankDelta > 0 ? `+${hud.result.rankDelta}` : hud.result.rankDelta} RP
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <button
                onClick={onReplay}
                className="flex-1 h-10 short:h-9 tac-btn-primary text-xs sm:text-sm"
              >
                {t.playAgain}
              </button>
              <button
                onClick={onExit}
                className="flex-1 h-10 short:h-9 tac-card hover:border-white/50 text-white font-black italic text-xs sm:text-sm"
              >
                {t.returnLobby}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
