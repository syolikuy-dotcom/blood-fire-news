import { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  Crosshair,
  Shield,
  Heart,
  RotateCw,
  LogOut,
  Trophy,
  Skull,
  ArrowUp,
  Eye,
  Volume2,
  VolumeX,
  Backpack,
  Map as MapIcon,
  Bomb,
  Cloud,
  Zap,
  Car,
  X,
  Wind,
  Wrench,
} from 'lucide-react';
import { CS_BUY_ITEMS } from '../data/catalog';
import type { GameSettings, MatchHudState } from '../types/game';
import { WeaponSilhouette } from './Icons';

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
  onSwitchWeapon: (slot: number) => void;
  onSetWaypoint: (normX: number, normZ: number) => void;
  onClearWaypoint: () => void;
  onBuyCsItem: (id: string) => void;
  onSkipBuyPhase: () => void;
  onTogglePause: () => void;
  onReplay: () => void;
  onExit: () => void;
  onRequestLock: () => void;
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
  onSwitchWeapon,
  onSetWaypoint,
  onClearWaypoint,
  onBuyCsItem,
  onSkipBuyPhase,
  onTogglePause,
  onReplay,
  onExit,
  onRequestLock,
}: MatchHUDProps) {
  const joyRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const aimTouch = useRef<{ id: number; x: number; y: number } | null>(null);

  const [mapOpen, setMapOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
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
      } else if (e.code === 'KeyB') {
        setBagOpen((v) => !v);
        setMapOpen(false);
      } else if (e.code === 'KeyN') {
        setMapOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.finished]);

  const handleJoyStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    const el = joyRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    const rect = el.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };
  const handleJoyMove = (e: React.PointerEvent) => {
    if (!joyOrigin.current) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };
  const handleJoyEnd = (e: React.PointerEvent) => {
    e.stopPropagation();
    joyOrigin.current = null;
    if (knobRef.current) knobRef.current.style.transform = 'translate(-50%, -50%)';
    onMoveInput(0, 0);
  };
  const updateJoy = (cx: number, cy: number) => {
    const o = joyOrigin.current;
    const el = joyRef.current;
    if (!o || !el) return;
    const maxR = Math.max(28, el.clientWidth * 0.36);
    let dx = cx - o.x;
    let dy = cy - o.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    if (knobRef.current) {
      knobRef.current.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    }
    onMoveInput(dx / maxR, dy / maxR);
  };

  const handleAimStart = (e: React.PointerEvent) => {
    if (aimTouch.current !== null) return;
    aimTouch.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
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

  const formatTime = (s: number) => {
    if (hud.modeId === 'training') return 'BEBAS';
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  const skillReady = hud.operatorSkill.cooldownLeft <= 0;

  return (
    <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden select-none">
      {/* Smoke screen tint when standing inside smoke cloud */}
      {hud.inSmoke && !hud.finished && (
        <div className="absolute inset-0 bg-[#cbd5e1]/38 pointer-events-none" />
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
          className="absolute top-[20%] left-1/2 -translate-x-1/2 text-center pointer-events-none"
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

      {/* Top-Center Compass Bar */}
      {!hud.finished && (
        <div className="flex absolute top-2 sm:top-3 short:top-1.5 left-1/2 -translate-x-1/2 flex-col items-center gap-0.5 pointer-events-none">
          <div className="relative w-44 sm:w-72 short:w-44 h-5 sm:h-7 short:h-5 bg-[#0c1016]/85 border border-white/15 overflow-hidden">
            {COMPASS_LABELS.map((c) => {
              let diff = c.deg - headingDeg;
              if (diff > 180) diff -= 360;
              if (diff < -180) diff += 360;
              if (Math.abs(diff) > 75) return null;
              const pct = 50 + (diff / 75) * 50;
              return (
                <div
                  key={c.label}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 text-[9px] sm:text-[10px] short:text-[8px] font-mono font-bold text-white/85"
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
                  className="absolute bottom-0.5 -translate-x-1/2 w-1.5 h-1.5 sm:w-2 sm:h-2 rotate-45 bg-[#f5c400]"
                  style={{ left: `${pct}%` }}
                />
              );
            })()}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0.5 h-1.5 sm:h-2 bg-[#f5c400]" />
          </div>
          <div className="flex items-center gap-2 sm:gap-3 text-[9px] sm:text-[10px] short:text-[8.5px] font-mono tabular-nums text-white/85 bg-black/65 px-2 py-0.5 whitespace-nowrap">
            <span>{Math.round(headingDeg)}°</span>
            {hud.waypoint && (
              <span className="text-[#f5c400]">PIN {hud.waypoint.distanceM}m</span>
            )}
            {hud.modeId !== 'training' && (
              <span className={hud.zoneShrinking ? 'text-[#ff6a6a]' : 'text-[#19d8ff]'}>
                Z{hud.zonePhase} · {hud.zoneShrinking ? 'KECIL' : 'AMAN'} {formatTime(hud.zoneTimer)}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Out of Zone warning banner */}
      {!hud.inZone && hud.phase === 'combat' && !hud.finished && (
        <div className="absolute top-12 short:top-10 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-[#d6141f]/95 text-white text-[10px] short:text-[9px] font-black tracking-wider whitespace-nowrap">
          DI LUAR ZONA (-{hud.zoneDamageDps} HP/d)!
        </div>
      )}

      {/* CS / Lone Wolf Round Scoreboard */}
      {hud.csState && !hud.finished && (
        <div className="absolute top-14 short:top-10 left-1/2 -translate-x-1/2 bg-[#0c1016]/90 border border-white/20 px-3 py-0.5 flex items-center gap-3 text-[10px] sm:text-xs short:text-[9.5px] font-black tabular-nums whitespace-nowrap">
          <span className="text-[#38bdf8]">
            {hud.modeId === 'lone-wolf' ? 'KAMU' : 'TIM'} {hud.csState.playerWins}
          </span>
          <span className="text-[#f5c400]">
            {hud.modeId === 'lone-wolf' ? `LW R.${hud.csState.round}` : `R.${hud.csState.round}`}
          </span>
          <span className="text-[#ef4444]">
            {hud.csState.enemyWins} {hud.modeId === 'lone-wolf' ? 'LAWAN' : 'MUSUH'}
          </span>
        </div>
      )}

      {hud.csState?.roundResult && !hud.finished && (
        <div className="absolute top-[30%] left-1/2 -translate-x-1/2 px-6 py-2 bg-[#0c1016]/95 border-2 border-[#f5c400] text-2xl font-black italic text-[#f5c400]">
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
          <div className="relative w-10 h-10 flex items-center justify-center">
            <span
              className="w-1 h-1 rounded-full"
              style={{ backgroundColor: hud.ads ? '#ff3b3b' : settings.crosshairColor }}
            />
            <span
              className={`absolute top-1 w-0.5 h-2.5 transition-transform ${hud.ads ? 'translate-y-1' : ''}`}
              style={{ backgroundColor: settings.crosshairColor, opacity: 0.9 }}
            />
            <span
              className={`absolute bottom-1 w-0.5 h-2.5 transition-transform ${hud.ads ? '-translate-y-1' : ''}`}
              style={{ backgroundColor: settings.crosshairColor, opacity: 0.9 }}
            />
            <span
              className={`absolute left-1 h-0.5 w-2.5 transition-transform ${hud.ads ? 'translate-x-1' : ''}`}
              style={{ backgroundColor: settings.crosshairColor, opacity: 0.9 }}
            />
            <span
              className={`absolute right-1 h-0.5 w-2.5 transition-transform ${hud.ads ? '-translate-x-1' : ''}`}
              style={{ backgroundColor: settings.crosshairColor, opacity: 0.9 }}
            />

            {hud.hitmarker !== 'none' && (
              <svg viewBox="0 0 36 36" className="absolute inset-0 w-full h-full">
                <g
                  stroke={hud.hitmarker === 'head' || hud.hitmarker === 'kill' ? '#ff2b2b' : '#fff'}
                  strokeWidth={hud.hitmarker === 'kill' ? 3 : 2.2}
                  strokeLinecap="round"
                >
                  <line x1="7" y1="7" x2="13" y2="13" />
                  <line x1="29" y1="7" x2="23" y2="13" />
                  <line x1="7" y1="29" x2="13" y2="23" />
                  <line x1="29" y1="29" x2="23" y2="23" />
                </g>
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Plane / Skydive / Parachute Drop Prompt */}
      {(hud.phase === 'plane' || hud.phase === 'skydive' || hud.phase === 'parachute') && !hud.finished && (
        <div className="absolute bottom-28 short:bottom-[84px] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 short:gap-1 pointer-events-auto z-10">
          <div className="bg-[#0c1016]/90 border border-white/20 px-3 py-1 short:py-0.5 flex items-center gap-3 short:gap-2 text-[11px] short:text-[9.5px] font-mono tabular-nums whitespace-nowrap">
            <span>ALT <strong className="text-[#f5c400]">{hud.altitude}m</strong></span>
            <span>SPD <strong className="text-[#38bdf8]">{hud.dropSpeed}</strong></span>
            <span className="text-white/75">
              {hud.phase === 'plane' ? 'PILIH DROP' : hud.phase === 'skydive' ? 'TERJUN' : 'PARASUT'}
            </span>
          </div>
          {hud.phase !== 'parachute' && (
            <button
              onClick={onJump}
              className="h-10 short:h-8 px-6 short:px-4 bg-[#f5c400] hover:bg-[#ffd42e] text-[#111] font-black italic text-xs sm:text-sm short:text-[11px] tracking-wider shadow-xl whitespace-nowrap"
            >
              {hud.phase === 'plane'
                ? isTouch ? 'TERJUN SEKARANG' : 'TERJUN SEKARANG (SPACE)'
                : isTouch ? 'BUKA PARASUT' : 'BUKA PARASUT (SPACE)'}
            </button>
          )}
        </div>
      )}

      {/* Reload / Heal progress bar */}
      {(hud.reloading || hud.healing) && (
        <div className="absolute top-[56%] short:top-[52%] left-1/2 -translate-x-1/2 w-36 sm:w-44 bg-[#0d1016]/92 border border-white/20 p-1 text-center">
          <div className="text-[9px] sm:text-[10px] font-black tracking-wider text-white mb-0.5">
            {hud.reloading ? 'RELOAD...' : hud.healLabel}
          </div>
          <div className="h-1.5 bg-white/15 overflow-hidden">
            <div
              className={`h-full ${hud.reloading ? 'bg-[#f5c400]' : 'bg-[#22c55e]'}`}
              style={{ width: `${Math.round((hud.reloading ? hud.reloadProgress : hud.healProgress) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Interactive Loot / Vehicle Prompt */}
      {!hud.paused && !hud.finished && hud.phase === 'combat' && (hud.lootPrompt || hud.vehiclePrompt) && (
        <div className="absolute top-[63%] short:bottom-[86px] short:top-auto left-1/2 -translate-x-1/2 flex items-center gap-1.5 pointer-events-auto z-10">
          {hud.lootPrompt && (
            <button
              onClick={onPickupLoot}
              className="px-3 py-1 short:py-1 bg-[#14161c]/95 border border-[#f5c400] text-[11px] short:text-[10px] font-black text-[#f5c400] hover:bg-[#f5c400] hover:text-[#111] transition-colors whitespace-nowrap"
            >
              Ambil {hud.lootPrompt}
            </button>
          )}
          {hud.vehiclePrompt && (
            <button
              onClick={onToggleVehicle}
              className="px-3 py-1 short:py-1 bg-[#14161c]/95 border border-[#38bdf8] text-[11px] short:text-[10px] font-black text-[#38bdf8] hover:bg-[#38bdf8] hover:text-[#111] flex items-center gap-1 whitespace-nowrap"
            >
              <Car className="w-3.5 h-3.5" />
              <span>{hud.vehiclePrompt}</span>
            </button>
          )}
        </div>
      )}

      {/* Top-Left Clickable Live Radar Minimap */}
      <button
        onClick={() => setMapOpen(true)}
        className="absolute top-2 left-2 sm:top-4 sm:left-4 short:top-1.5 short:left-2 w-20 h-20 sm:w-32 sm:h-32 short:w-[74px] short:h-[74px] bg-[#0c1118]/92 border border-white/25 hover:border-[#f5c400] overflow-hidden pointer-events-auto"
        title="Buka Peta Taktis (Tab / N)"
      >
        <svg viewBox="-1 -1 2 2" className="w-full h-full">
          <line x1="-1" y1="0" x2="1" y2="0" stroke="rgba(255,255,255,0.08)" strokeWidth="0.02" />
          <line x1="0" y1="-1" x2="0" y2="1" stroke="rgba(255,255,255,0.08)" strokeWidth="0.02" />
          {hud.planeNormPath && hud.phase !== 'combat' && (
            <line
              x1={hud.planeNormPath.x1}
              y1={hud.planeNormPath.z1}
              x2={hud.planeNormPath.x2}
              y2={hud.planeNormPath.z2}
              stroke="#f5c400"
              strokeWidth="0.03"
              strokeDasharray="0.08 0.06"
            />
          )}
          <circle
            cx={hud.zoneNormX}
            cy={hud.zoneNormZ}
            r={Math.max(0.05, hud.zoneNormR)}
            fill="rgba(25,216,255,0.08)"
            stroke="#19d8ff"
            strokeWidth="0.04"
          />
          <circle
            cx={hud.targetZoneNormX}
            cy={hud.targetZoneNormZ}
            r={Math.max(0.04, hud.targetZoneNormR)}
            fill="none"
            stroke="rgba(255,255,255,0.55)"
            strokeDasharray="0.08 0.08"
            strokeWidth="0.025"
          />
          {hud.minimapEntities.map((ent, idx) => (
            <circle
              key={idx}
              cx={ent.x}
              cy={ent.z}
              r={ent.type === 'airdrop' ? 0.085 : ent.type === 'firing' || ent.type === 'scan' ? 0.075 : ent.type === 'vehicle' ? 0.06 : 0.045}
              fill={
                ent.type === 'airdrop'
                  ? '#f5c400'
                  : ent.type === 'gloo'
                    ? '#22d3ee'
                    : ent.type === 'vehicle'
                      ? '#a3e635'
                      : ent.type === 'deathbox'
                        ? '#fbbf24'
                        : ent.type === 'scan'
                          ? '#c084fc'
                          : ent.type === 'firing'
                            ? '#ff2b2b'
                            : 'rgba(239,68,68,0.65)'
              }
            />
          ))}
          {hud.waypoint && (
            <circle cx={hud.waypoint.normX} cy={hud.waypoint.normZ} r="0.07" fill="none" stroke="#f5c400" strokeWidth="0.035" />
          )}
          <g transform={`translate(${hud.playerNormX}, ${hud.playerNormZ}) rotate(${180 - (hud.playerYaw * 180) / Math.PI})`}>
            <polygon points="0,-0.12 0.07,0.08 0,0.03 -0.07,0.08" fill="#f5c400" stroke="#000" strokeWidth="0.02" />
          </g>
        </svg>
        <div className="absolute bottom-0.5 inset-x-0 text-center text-[9px] font-mono tabular-nums text-white/80 bg-black/60 flex items-center justify-center gap-1">
          <MapIcon className="w-2.5 h-2.5" />
          <span>{hud.mapName}</span>
        </div>
      </button>

      {/* Top-Left Kill Feed */}
      <div className="absolute top-[94px] sm:top-[152px] short:top-[82px] left-2 sm:left-4 short:left-2 space-y-0.5 max-w-[165px] sm:max-w-[235px] short:max-w-[160px] pointer-events-none">
        {hud.killFeed.slice(0, 3).map((k) => (
          <div
            key={k.id}
            className={`px-1.5 py-0.5 text-[9px] sm:text-[10px] short:text-[8.5px] font-bold flex items-center gap-1 ${
              k.isPlayer ? 'bg-[#1a1410]/92 border border-[#f5c400]/50' : 'bg-black/75'
            }`}
          >
            <span className="text-[#f5c400] truncate">{k.killer}</span>
            <span className="text-white/50 shrink-0">[{k.weapon}{k.headshot ? ' HS' : ''}]</span>
            <span className="text-[#ff6a6a] truncate">{k.victim}</span>
          </div>
        ))}
      </div>

      {/* Top-Right Counters & Tactical Buttons */}
      <div className="absolute top-2 right-2 sm:top-4 sm:right-4 short:top-1.5 short:right-2 flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
        <div className="h-8 sm:h-9 short:h-7 px-2 sm:px-3 short:px-2 bg-[#0c1016]/90 border border-white/15 flex items-center gap-1.5 sm:gap-3 short:gap-1.5 text-[10px] sm:text-xs short:text-[10px] font-black tabular-nums whitespace-nowrap">
          <span>A <span className="text-[#f5c400]">{hud.alive}</span></span>
          <span className="text-white/25">|</span>
          <span>K <span className="text-[#ef4444]">{hud.kills}</span></span>
          {settings.showFps && (
            <>
              <span className="text-white/25">|</span>
              <span className="text-[#34d399] font-mono">{hud.fps}</span>
            </>
          )}
        </div>
        <button
          onClick={() => { setBagOpen((v) => !v); setMapOpen(false); }}
          aria-label="Tas"
          className="w-8 h-8 sm:w-9 sm:h-9 short:w-7 short:h-7 bg-[#0c1016]/90 border border-white/15 hover:border-[#f5c400] flex items-center justify-center"
          title="Tas & Attachment (B)"
        >
          <Backpack className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>
        <button
          onClick={onToggleSound}
          aria-label="Suara"
          className="w-8 h-8 sm:w-9 sm:h-9 short:w-7 short:h-7 bg-[#0c1016]/90 border border-white/15 hover:border-[#f5c400] flex items-center justify-center"
        >
          {soundOn ? <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white/50" />}
        </button>
        <button
          onClick={onTogglePause}
          aria-label="Jeda"
          className="w-8 h-8 sm:w-9 sm:h-9 short:w-7 short:h-7 bg-[#0c1016]/90 border border-white/15 hover:border-[#e0202a] flex items-center justify-center"
        >
          <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>
      </div>

      {/* Right-side touch swipe-to-aim area (works on phones & tablets without blocking mouse pointer lock) */}
      <div
        className="absolute right-0 top-10 bottom-32 short:bottom-[138px] w-[55%] touch-none"
        style={{ pointerEvents: isTouch ? 'auto' : 'none' }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch') handleAimStart(e);
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'touch') handleAimMove(e);
        }}
        onPointerUp={handleAimEnd}
        onPointerCancel={handleAimEnd}
      />

      {/* Left Virtual Joystick */}
      <div
        ref={joyRef}
        onPointerDown={handleJoyStart}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
        className={`absolute left-3 bottom-24 short:left-3 short:bottom-2.5 w-24 h-24 sm:w-28 sm:h-28 short:w-[92px] short:h-[92px] rounded-full bg-white/12 border-2 border-white/30 pointer-events-auto transition-opacity touch-none ${
          isTouch ? 'opacity-85' : 'opacity-40 hover:opacity-95'
        }`}
      >
        <div
          ref={knobRef}
          className="w-10 h-10 sm:w-12 sm:h-12 short:w-9 short:h-9 rounded-full bg-[#f5c400]/85 border-2 border-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        />
      </div>

      {/* Vehicle HUD when driving */}
      {hud.vehicle && !hud.finished && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 bg-[#0c1016]/92 border border-[#38bdf8] px-5 py-2.5 flex items-center gap-5 pointer-events-auto">
          <div>
            <div className="text-[10px] font-bold text-[#38bdf8]">{hud.vehicle.name}</div>
            <div className="text-2xl font-black font-mono tabular-nums leading-none">
              {hud.vehicle.speedKmh} <span className="text-xs font-normal text-white/60">KM/H</span>
            </div>
          </div>
          <div className="w-28">
            <div className="flex justify-between text-[10px] font-mono tabular-nums text-white/70 mb-0.5">
              <span>HP</span>
              <span>{hud.vehicle.hp}/{hud.vehicle.maxHp}</span>
            </div>
            <div className="h-2 bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#22c55e]"
                style={{ width: `${Math.max(0, (hud.vehicle.hp / hud.vehicle.maxHp) * 100)}%` }}
              />
            </div>
          </div>
          <button
            onClick={onToggleVehicle}
            className="h-9 px-4 bg-[#e0202a] hover:bg-[#ff2c36] text-white text-xs font-black whitespace-nowrap"
          >
            KELUAR (E)
          </button>
        </div>
      )}

      {/* Right Ergonomic Combat Controls (Free Fire Mobile Arc) */}
      {!hud.vehicle && (
        <div className="absolute right-2.5 sm:right-4 bottom-24 short:right-2.5 short:bottom-2 flex flex-col items-end gap-1.5 short:gap-1 pointer-events-auto">
          <div className="flex items-center gap-1.5 short:gap-1">
            <button
              onClick={onActivateSkill}
              disabled={!skillReady}
              className="h-9 sm:h-10 short:h-7 px-2 short:px-1.5 border flex items-center gap-1 text-[9px] sm:text-[10px] font-black tabular-nums transition-colors whitespace-nowrap"
              style={{
                backgroundColor: skillReady ? 'rgba(14,17,24,0.92)' : 'rgba(14,17,24,0.65)',
                borderColor: skillReady ? hud.operatorSkill.color : 'rgba(255,255,255,0.2)',
                color: skillReady ? hud.operatorSkill.color : 'rgba(255,255,255,0.45)',
              }}
              title={`${hud.operatorSkill.skillName} (V)`}
            >
              <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>{skillReady ? (isTouch ? hud.operatorSkill.name.toUpperCase() : `${hud.operatorSkill.name.toUpperCase()} (V)`) : `${hud.operatorSkill.cooldownLeft}s`}</span>
            </button>
            <button
              onClick={onToggleAds}
              className={`w-10 h-10 sm:w-11 sm:h-11 short:w-8 short:h-8 rounded-full border-2 flex items-center justify-center transition-colors ${
                hud.ads ? 'bg-[#f5c400] border-white text-[#111]' : 'bg-[#0e1118]/85 border-white/30 text-white'
              }`}
              title="Scope (Q / Klik Kanan)"
            >
              <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              onClick={onJump}
              className="w-10 h-10 sm:w-11 sm:h-11 short:w-8 short:h-8 rounded-full bg-[#0e1118]/85 border-2 border-white/30 text-white flex items-center justify-center active:bg-white/20"
              title="Lompat / Terjun (Space)"
            >
              <ArrowUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 short:gap-1.5">
            <button
              onClick={onReload}
              className="w-10 h-10 sm:w-11 sm:h-11 short:w-9 short:h-9 rounded-full bg-[#0e1118]/85 border-2 border-white/30 text-white flex items-center justify-center active:bg-white/20"
              title="Reload (R)"
            >
              <RotateCw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                onFire(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onFire(false);
              }}
              onPointerLeave={() => onFire(false)}
              onPointerCancel={() => onFire(false)}
              className="w-16 h-16 sm:w-20 sm:h-20 short:w-14 short:h-14 rounded-full bg-[#e0202a]/92 active:bg-[#ff3b3b] border-[3px] border-[#f5c400] text-white flex flex-col items-center justify-center shadow-xl touch-none"
              title="Tembak (Klik Kiri / F)"
            >
              <Crosshair className="w-6 h-6 sm:w-8 sm:h-8 short:w-5 short:h-5" />
              <span className="text-[8px] sm:text-[9px] short:text-[7.5px] font-black leading-none mt-0.5">TEMBAK</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={onToggleCrouch}
              className={`h-7 sm:h-8 short:h-7 px-2 short:px-1.5 text-[9px] sm:text-[10px] font-black border whitespace-nowrap ${
                hud.crouching || hud.sliding ? 'bg-[#f5c400] text-[#111] border-white' : 'bg-[#0e1118]/85 text-white border-white/25'
              }`}
              title="Jongkok / Slide (C)"
            >
              {hud.sliding ? 'SLIDE' : hud.crouching ? 'DIRI' : 'JGK'}
            </button>
            <button
              onClick={onFrag}
              className="h-7 sm:h-8 short:h-7 px-1.5 bg-[#0e1118]/90 border border-[#f97316]/70 text-[#fdba74] text-[9px] sm:text-[10px] font-black flex items-center gap-0.5 tabular-nums"
              title="Frag Grenade (4)"
            >
              <Bomb className="w-3 h-3" />
              <span>{hud.frags}</span>
            </button>
            <button
              onClick={onSmoke}
              className="h-7 sm:h-8 short:h-7 px-1.5 bg-[#0e1118]/90 border border-white/45 text-white text-[9px] sm:text-[10px] font-black flex items-center gap-0.5 tabular-nums"
              title="Smoke Grenade (5)"
            >
              <Cloud className="w-3 h-3" />
              <span>{hud.smokes}</span>
            </button>
            <button
              onClick={onGlooWall}
              className="h-7 sm:h-8 short:h-7 px-1.5 bg-[#0e1118]/90 border border-[#22d3ee]/70 text-[#67e8f9] text-[9px] sm:text-[10px] font-black flex items-center gap-0.5 tabular-nums"
              title="Gloo Wall (G)"
            >
              <Shield className="w-3 h-3" />
              <span>{hud.glooWalls}</span>
            </button>
            <button
              onClick={onMedkit}
              className="h-7 sm:h-8 short:h-7 px-1.5 bg-[#0e1118]/90 border border-[#22c55e]/70 text-[#86efac] text-[9px] sm:text-[10px] font-black flex items-center gap-0.5 tabular-nums"
              title="Medkit (M)"
            >
              <Heart className="w-3 h-3" />
              <span>{hud.medkits}</span>
            </button>
          </div>
        </div>
      )}

      {/* Bottom-Center Health, EP, Armor & Weapon Slots (STRICTLY bounded center lane on Android landscape) */}
      {!hud.vehicle && (
        <div className="absolute bottom-2 sm:bottom-3 short:bottom-1.5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 sm:gap-1.5 short:gap-1 w-[min(94vw,470px)] short:w-[clamp(220px,42vw,330px)] pointer-events-auto">
          <div className="flex items-center gap-1 w-full">
            {hud.slots.map((s, idx) => (
              <button
                key={s.weapon + idx}
                onClick={() => onSwitchWeapon(idx)}
                className={`flex-1 h-10 sm:h-12 short:h-9 px-1.5 sm:px-2 short:px-1 border flex items-center justify-between gap-1 min-w-0 transition-colors ${
                  idx === hud.activeSlot
                    ? 'bg-[#1f1c14]/95 border-[#f5c400]'
                    : 'bg-[#0e1118]/85 border-white/15 opacity-75 hover:opacity-100'
                }`}
              >
                <div className="hidden sm:block short:hidden w-10 h-6 shrink-0">
                  <WeaponSilhouette weaponId={s.weapon} skinId={s.skin} />
                </div>
                <div className="text-left sm:text-right short:text-center leading-tight min-w-0 w-full">
                  <div className="text-[9px] sm:text-[10px] short:text-[8.5px] font-black truncate">{s.name}</div>
                  <div className="text-[9px] sm:text-[10px] short:text-[8.5px] font-mono tabular-nums text-[#f5c400]">
                    {s.ammo}/{s.reserve}
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="w-full bg-[#0c1016]/90 border border-white/15 p-1 sm:p-1.5 short:p-1 space-y-0.5 sm:space-y-1">
            <div className="flex items-center gap-1.5 text-[8px] sm:text-[9px] font-mono tabular-nums">
              <span className="text-[#38bdf8] shrink-0">V{hud.armorLv}</span>
              <div className="flex-1 h-1 sm:h-1.5 bg-white/10 overflow-hidden">
                <div className="h-full bg-[#38bdf8] transition-all duration-100" style={{ width: `${armorPct}%` }} />
              </div>
              <span className="text-[#f5c400] shrink-0">H{hud.helmetLv}</span>
              <div className="flex-1 h-1 sm:h-1.5 bg-white/10 overflow-hidden">
                <div className="h-full bg-[#f5c400] transition-all duration-100" style={{ width: `${epPct}%` }} />
              </div>
            </div>
            <div className="relative h-3 sm:h-3.5 short:h-2.5 bg-white/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${hpPct < 30 ? 'bg-[#ef4444]' : 'bg-white'}`}
                style={{ width: `${hpPct}%` }}
              />
              <div className="absolute inset-0 px-1.5 flex items-center justify-between text-[8.5px] sm:text-[10px] short:text-[8px] font-black tabular-nums mix-blend-difference text-white">
                <span>HP {hud.hp}/{hud.maxHp}</span>
                <span className="truncate ml-1">{activeSlot?.name} · {activeSlot?.ammo}/{activeSlot?.reserve}</span>
              </div>
            </div>
          </div>

          {!isTouch && (
            <div className="hidden md:flex short:hidden items-center gap-2.5 text-[10px] text-white/60 whitespace-nowrap">
              <span>WASD Gerak</span>
              <span>Shift Lari</span>
              <span>C Slide</span>
              <span>4 Frag</span>
              <span>5 Smoke</span>
              <span>G Gloo</span>
              <span>V Skill</span>
              <span>Tab Peta</span>
              <button onClick={onRequestLock} className="text-[#f5c400] hover:underline">
                {hud.pointerLocked ? 'Mouse Terkunci' : 'Kunci Mouse'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* CS Buy Phase Shop Overlay */}
      {hud.csState && hud.phase === 'buy' && !hud.finished && (
        <div className="absolute inset-0 z-30 bg-black/70 flex items-center justify-center p-2 sm:p-4 pointer-events-auto">
          <div className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto bg-[#0e1017] border border-[#f5c400]/60 p-3 sm:p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-2.5 gap-2">
              <div>
                <h3 className="text-lg sm:text-xl font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-display)' }}>
                  TOKO RONDE {hud.csState.round}
                </h3>
                <p className="text-[11px] text-white/65 tabular-nums">
                  Mulai {hud.csState.buyTimeLeft}s · Dana: <span className="text-[#22c55e] font-black">${hud.csState.cash}</span>
                </p>
              </div>
              <button
                onClick={onSkipBuyPhase}
                className="h-8 sm:h-9 px-4 sm:px-5 bg-[#f5c400] hover:bg-[#ffd42e] text-[#111] font-black text-xs whitespace-nowrap"
              >
                SIAP TEMPUR
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
              {CS_BUY_ITEMS.map((item) => {
                const canAfford = hud.csState!.cash >= item.cost;
                return (
                  <button
                    key={item.id}
                    disabled={!canAfford}
                    onClick={() => onBuyCsItem(item.id)}
                    className={`p-2 border text-left transition-colors ${
                      canAfford ? 'bg-[#161a24] border-white/15 hover:border-[#f5c400]' : 'bg-[#11131a] border-white/5 opacity-45 cursor-not-allowed'
                    }`}
                  >
                    <div className="text-[9px] text-white/50">{item.category}</div>
                    <div className="text-[11px] font-black truncate">{item.label}</div>
                    <div className="text-[11px] font-mono font-bold text-[#22c55e] mt-0.5 tabular-nums">${item.cost}</div>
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
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-[#0d1118] border border-white/25 p-3 sm:p-4 shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-sm sm:text-lg font-black italic text-[#f5c400]">PETA TAKTIS — {hud.mapName.toUpperCase()}</h3>
                <p className="text-[10px] text-white/60">Ketuk peta untuk memasang Waypoint</p>
              </div>
              <div className="flex items-center gap-2">
                {hud.waypoint && (
                  <button onClick={onClearWaypoint} className="h-7 px-2.5 bg-white/10 text-[10px] font-bold">
                    Hapus Pin
                  </button>
                )}
                <button onClick={() => setMapOpen(false)} className="text-white/70 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="relative aspect-square w-full max-w-[min(86vw,62dvh)] mx-auto bg-[#161d26] border border-white/15 overflow-hidden">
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
                  r={Math.max(0.04, hud.targetZoneNormR)}
                  fill="none"
                  stroke="#ffffff"
                  strokeDasharray="0.04 0.03"
                  strokeWidth="0.012"
                />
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
                    r={ent.type === 'airdrop' ? 0.035 : ent.type === 'vehicle' ? 0.025 : 0.022}
                    fill={
                      ent.type === 'airdrop'
                        ? '#f5c400'
                        : ent.type === 'vehicle'
                          ? '#a3e635'
                          : ent.type === 'deathbox'
                            ? '#fbbf24'
                            : ent.type === 'scan'
                              ? '#c084fc'
                              : '#ef4444'
                    }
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
            <div className="mt-2.5 flex items-center justify-between text-[10px] text-white/65">
              <span>Zona {hud.zonePhase} ({hud.zoneRadius}m) · Target {hud.zoneTargetRadius}m</span>
              <span>Hijau = Kendaraan · Kuning = Airdrop · Merah = Musuh</span>
            </div>
          </div>
        </div>
      )}

      {/* In-Match Backpack & Attachments Drawer */}
      {bagOpen && !hud.finished && (
        <div className="absolute right-2 top-11 short:top-10 z-40 w-64 sm:w-72 max-h-[calc(100dvh-56px)] overflow-y-auto bg-[#0e1118]/96 border border-white/20 p-2.5 sm:p-3.5 shadow-2xl pointer-events-auto">
          <div className="flex items-center justify-between mb-2.5">
            <h4 className="text-xs font-black italic text-[#f5c400] tracking-wider">TAS & ATTACHMENT</h4>
            <button onClick={() => setBagOpen(false)} className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-2 mb-3">
            {hud.slots.map((s, i) => (
              <div key={i} className={`p-2 border ${i === hud.activeSlot ? 'border-[#f5c400] bg-[#1a1812]' : 'border-white/10 bg-[#141720]'}`}>
                <div className="flex justify-between text-xs font-black">
                  <span>{s.name}</span>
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
              className="p-2 bg-[#16241b] border border-[#22c55e]/50 text-[10px] font-bold flex flex-col items-center gap-0.5 tabular-nums"
            >
              <Heart className="w-3.5 h-3.5 text-[#22c55e]" />
              <span>Med {hud.medkits}</span>
            </button>
            <button
              onClick={onInhaler}
              className="p-2 bg-[#252011] border border-[#f5c400]/50 text-[10px] font-bold flex flex-col items-center gap-0.5 tabular-nums"
            >
              <Wind className="w-3.5 h-3.5 text-[#f5c400]" />
              <span>Inh {hud.inhalers}</span>
            </button>
            <button
              onClick={onRepairKit}
              className="p-2 bg-[#12202d] border border-[#38bdf8]/50 text-[10px] font-bold flex flex-col items-center gap-0.5 tabular-nums"
            >
              <Wrench className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span>Rep {hud.repairKits}</span>
            </button>
          </div>
        </div>
      )}

      {/* Pause Overlay with Live Settings (2-column compact on Android landscape) */}
      {hud.paused && !hud.finished && (
        <div className="absolute inset-0 z-40 bg-black/80 flex items-center justify-center p-2 sm:p-4 pointer-events-auto">
          <div className="w-full max-w-sm short:max-w-lg max-h-[92dvh] overflow-y-auto bg-[#0f1219] border border-white/20 p-4 short:p-3 shadow-2xl">
            <h3 className="text-xl sm:text-2xl short:text-lg font-black italic text-[#f5c400] text-center mb-3 short:mb-2" style={{ fontFamily: 'var(--font-display)' }}>
              PERTANDINGAN DIJEDA
            </h3>

            <div className="grid grid-cols-1 short:grid-cols-2 gap-2.5 short:gap-x-4 short:gap-y-2 mb-4 short:mb-3 text-xs">
              <label className="block">
                <div className="flex justify-between mb-1">
                  <span className="text-white/70">Sensitivitas Bidik</span>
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
                <div className="flex justify-between mb-1">
                  <span className="text-white/70">Volume SFX</span>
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
                <div className="text-white/70 mb-1">Grafik</div>
                <div className="grid grid-cols-4 gap-1">
                  {([
                    { id: 'low', label: 'Smooth' },
                    { id: 'medium', label: 'Standar' },
                    { id: 'high', label: 'Ultra' },
                    { id: 'max', label: 'MAX' },
                  ] as const).map((g) => (
                    <button
                      key={g.id}
                      onClick={() => onUpdateSettings({ graphics: g.id, shadows: g.id !== 'low' })}
                      className={`h-7 text-[10px] font-black border ${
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
                <span className="text-white/70">High FPS</span>
                <button
                  onClick={() =>
                    onUpdateSettings({ highFps: settings.highFps === 'high' ? 'normal' : 'high' })
                  }
                  className={`px-2.5 py-1 text-[10px] font-black ${
                    settings.highFps === 'high' ? 'bg-[#f5c400] text-[#111]' : 'bg-white/10 text-white/60'
                  }`}
                >
                  {settings.highFps === 'high' ? 'HIGH' : '60 FPS'}
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-white/70">Auto-Loot</span>
                <button
                  onClick={() => onUpdateSettings({ autoLoot: !settings.autoLoot })}
                  className={`px-2.5 py-1 text-[10px] font-black ${settings.autoLoot ? 'bg-[#22c55e] text-[#111]' : 'bg-white/10 text-white/60'}`}
                >
                  {settings.autoLoot ? 'AKTIF' : 'MATI'}
                </button>
              </div>
              <div className="flex items-center justify-between short:col-span-2">
                <span className="text-white/70">Tampilkan FPS</span>
                <button
                  onClick={() => onUpdateSettings({ showFps: !settings.showFps })}
                  className={`px-2.5 py-1 text-[10px] font-black ${settings.showFps ? 'bg-[#38bdf8] text-[#111]' : 'bg-white/10 text-white/60'}`}
                >
                  {settings.showFps ? 'AKTIF' : 'MATI'}
                </button>
              </div>
            </div>

            <div className="flex flex-col short:flex-row gap-2">
              <button
                onClick={onTogglePause}
                className="flex-1 h-10 short:h-9 bg-[#f5c400] hover:bg-[#ffd22b] text-[#111] font-black text-xs sm:text-sm flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>LANJUTKAN</span>
              </button>
              <button
                onClick={onExit}
                className="flex-1 h-10 short:h-9 bg-[#e0202a] hover:bg-[#ff2c36] text-white font-black text-xs flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>KELUAR KE LOBI</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Result Summary */}
      {hud.finished && hud.result && (
        <div className="absolute inset-0 z-50 bg-black/84 flex items-center justify-center p-2 sm:p-4 pointer-events-auto">
          <div
            className={`w-full max-w-md max-h-[92dvh] overflow-y-auto border-2 p-4 sm:p-6 short:p-3 text-center shadow-2xl ${
              hud.result.booyah ? 'bg-[#1a160c] border-[#f5c400]' : 'bg-[#141013] border-[#e0202a]'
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
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {hud.result.booyah ? 'BOOYAH!' : 'TERELIMINASI'}
            </h2>
            <p className="text-[11px] text-white/70 mt-1 mb-3 short:mb-2">
              Peringkat #{hud.result.placement} dari {hud.result.totalPlayers} · {hud.modeTitle} ({hud.mapName})
            </p>

            <div className="grid grid-cols-3 gap-2 mb-3 short:mb-2">
              <div className="p-2 short:p-1.5 bg-white/5">
                <div className="text-base sm:text-lg font-black tabular-nums">{hud.result.kills}</div>
                <div className="text-[9px] text-white/55">KILL</div>
              </div>
              <div className="p-2 short:p-1.5 bg-white/5">
                <div className="text-base sm:text-lg font-black tabular-nums">{hud.result.damage}</div>
                <div className="text-[9px] text-white/55">DAMAGE</div>
              </div>
              <div className="p-2 short:p-1.5 bg-white/5">
                <div className="text-base sm:text-lg font-black tabular-nums">{hud.result.headshots}</div>
                <div className="text-[9px] text-white/55">HEADSHOT</div>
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
                className="flex-1 h-10 short:h-9 bg-[#e0202a] hover:bg-[#ff2c36] text-white font-black italic text-xs sm:text-sm"
              >
                MAIN LAGI
              </button>
              <button
                onClick={onExit}
                className="flex-1 h-10 short:h-9 bg-white/10 hover:bg-white/20 text-white font-black italic text-xs sm:text-sm"
              >
                KEMBALI LOBI
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
