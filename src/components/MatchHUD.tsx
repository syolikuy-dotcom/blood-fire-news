import { useRef } from 'react';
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
} from 'lucide-react';
import type { MatchHudState } from '../types/game';
import { WeaponSilhouette } from './Icons';

interface MatchHUDProps {
  hud: MatchHudState;
  soundOn: boolean;
  onToggleSound: () => void;
  onMoveInput: (x: number, y: number) => void;
  onAimDelta: (dx: number, dy: number) => void;
  onFire: (active: boolean) => void;
  onToggleAds: () => void;
  onToggleCrouch: () => void;
  onJump: () => void;
  onReload: () => void;
  onGlooWall: () => void;
  onMedkit: () => void;
  onSwitchWeapon: (slot: number) => void;
  onTogglePause: () => void;
  onReplay: () => void;
  onExit: () => void;
  onRequestLock: () => void;
}

export function MatchHUD({
  hud,
  soundOn,
  onToggleSound,
  onMoveInput,
  onAimDelta,
  onFire,
  onToggleAds,
  onToggleCrouch,
  onJump,
  onReload,
  onGlooWall,
  onMedkit,
  onSwitchWeapon,
  onTogglePause,
  onReplay,
  onExit,
  onRequestLock,
}: MatchHUDProps) {
  const joyRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const aimTouch = useRef<{ id: number; x: number; y: number } | null>(null);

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
    if (!o) return;
    const maxR = 42;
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

  const activeSlot = hud.slots[hud.activeSlot] || hud.slots[0];
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const epPct = Math.max(0, Math.min(100, (hud.ep / hud.maxEp) * 100));
  const armorPct = Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100));

  const formatTime = (s: number) => {
    if (hud.modeId === 'training') return 'BEBAS';
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  return (
    <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
      {/* Red damage vignette */}
      {hud.damageFlash > 0.02 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 120px rgba(224, 32, 42, ${hud.damageFlash * 0.72})`,
          }}
        />
      )}

      {/* Out of Zone warning banner */}
      {!hud.inZone && !hud.finished && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 px-4 py-1 bg-[#d6141f]/90 text-white text-xs font-black tracking-wider">
          DI LUAR ZONA AMAN — MASUK KE LINGKARAN BIRU!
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

      {/* Center Dynamic Crosshair & Hitmarker */}
      {!hud.paused && !hud.finished && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative w-10 h-10 flex items-center justify-center">
            <span className={`w-1 h-1 rounded-full ${hud.ads ? 'bg-[#ff3b3b]' : 'bg-white'}`} />
            <span className={`absolute top-1 w-0.5 h-2.5 bg-white/90 transition-transform ${hud.ads ? 'translate-y-1' : ''}`} />
            <span className={`absolute bottom-1 w-0.5 h-2.5 bg-white/90 transition-transform ${hud.ads ? '-translate-y-1' : ''}`} />
            <span className={`absolute left-1 h-0.5 w-2.5 bg-white/90 transition-transform ${hud.ads ? 'translate-x-1' : ''}`} />
            <span className={`absolute right-1 h-0.5 w-2.5 bg-white/90 transition-transform ${hud.ads ? '-translate-x-1' : ''}`} />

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

      {/* Reload / Heal circular progress bar */}
      {(hud.reloading || hud.healing) && (
        <div className="absolute top-[59%] left-1/2 -translate-x-1/2 w-40 bg-[#0d1016]/90 border border-white/20 p-1.5 text-center">
          <div className="text-[10px] font-black tracking-wider text-white mb-1">
            {hud.reloading ? 'RELOAD...' : 'MEMAKAI MEDKIT...'}
          </div>
          <div className="h-1.5 bg-white/15 overflow-hidden">
            <div
              className={`h-full ${hud.reloading ? 'bg-[#f5c400]' : 'bg-[#22c55e]'}`}
              style={{ width: `${Math.round((hud.reloading ? hud.reloadProgress : hud.healProgress) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Loot proximity badge */}
      {hud.lootPrompt && !hud.paused && !hud.finished && (
        <div className="absolute top-[66%] left-1/2 -translate-x-1/2 px-3 py-1 bg-[#14161c]/90 border border-[#f5c400]/60 text-[11px] font-black text-[#f5c400]">
          Dekat: {hud.lootPrompt}
        </div>
      )}

      {/* Top-Left Live Radar Minimap */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 w-28 h-28 sm:w-32 sm:h-32 bg-[#0c1118]/90 border border-white/25 overflow-hidden">
        <svg viewBox="-1 -1 2 2" className="w-full h-full">
          {/* Grid lines */}
          <line x1="-1" y1="0" x2="1" y2="0" stroke="rgba(255,255,255,0.08)" strokeWidth="0.02" />
          <line x1="0" y1="-1" x2="0" y2="1" stroke="rgba(255,255,255,0.08)" strokeWidth="0.02" />
          {/* Safe zone */}
          <circle
            cx={hud.zoneNormX}
            cy={hud.zoneNormZ}
            r={Math.max(0.05, hud.zoneNormR)}
            fill="rgba(25,216,255,0.08)"
            stroke="#19d8ff"
            strokeWidth="0.04"
          />
          {/* Target zone */}
          <circle
            cx={hud.targetZoneNormX}
            cy={hud.targetZoneNormZ}
            r={Math.max(0.04, hud.targetZoneNormR)}
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeDasharray="0.08 0.08"
            strokeWidth="0.025"
          />
          {/* Enemies & world entities */}
          {hud.minimapEntities.map((ent, idx) => (
            <circle
              key={idx}
              cx={ent.x}
              cy={ent.z}
              r={ent.type === 'airdrop' ? 0.085 : ent.type === 'firing' ? 0.07 : 0.045}
              fill={
                ent.type === 'airdrop'
                  ? '#f5c400'
                  : ent.type === 'gloo'
                    ? '#22d3ee'
                    : ent.type === 'firing'
                      ? '#ff2b2b'
                      : 'rgba(239,68,68,0.55)'
              }
            />
          ))}
          {/* Player directional marker */}
          <g transform={`translate(${hud.playerNormX}, ${hud.playerNormZ}) rotate(${(-hud.playerYaw * 180) / Math.PI})`}>
            <polygon points="0,-0.12 0.07,0.08 0,0.03 -0.07,0.08" fill="#f5c400" stroke="#000" strokeWidth="0.02" />
          </g>
        </svg>
        <div className="absolute bottom-0.5 inset-x-0 text-center text-[9px] font-mono tabular-nums text-white/75 bg-black/50">
          {hud.mapName} · {hud.zoneRadius}m
        </div>
      </div>

      {/* Top-Left Kill Feed (below minimap) */}
      <div className="absolute top-[132px] sm:top-[152px] left-3 sm:left-4 space-y-1 max-w-[230px]">
        {hud.killFeed.map((k) => (
          <div
            key={k.id}
            className={`px-2 py-0.5 text-[10px] font-bold flex items-center gap-1.5 ${
              k.isPlayer ? 'bg-[#1a1410]/92 border-l-2 border-[#f5c400]' : 'bg-black/75'
            }`}
          >
            <span className="text-[#f5c400] truncate">{k.killer}</span>
            <span className="text-white/50">[{k.weapon}{k.headshot ? ' HS' : ''}]</span>
            <span className="text-[#ff6a6a] truncate">{k.victim}</span>
          </div>
        ))}
      </div>

      {/* Top-Right Status Counters & Pause */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex items-center gap-1.5 pointer-events-auto">
        <div className="h-9 px-3 bg-[#0c1016]/90 border border-white/15 flex items-center gap-3 text-xs font-black tabular-nums">
          <span>ALIVE <span className="text-[#f5c400]">{hud.alive}</span></span>
          <span className="text-white/25">|</span>
          <span>KILL <span className="text-[#ef4444]">{hud.kills}</span></span>
          <span className="hidden sm:inline text-white/25">|</span>
          <span className="hidden sm:inline text-[#19d8ff]">{formatTime(hud.timeLeft)}</span>
        </div>
        <button
          onClick={onToggleSound}
          aria-label="Suara"
          className="w-9 h-9 bg-[#0c1016]/90 border border-white/15 hover:border-[#f5c400] flex items-center justify-center"
        >
          {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-white/50" />}
        </button>
        <button
          onClick={onTogglePause}
          aria-label="Jeda"
          className="w-9 h-9 bg-[#0c1016]/90 border border-white/15 hover:border-[#e0202a] flex items-center justify-center"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* Right-side invisible touch swipe-to-aim area (does not block buttons) */}
      <div
        className="absolute right-0 top-16 bottom-44 w-1/2 pointer-events-auto md:hidden"
        onPointerDown={handleAimStart}
        onPointerMove={handleAimMove}
        onPointerUp={handleAimEnd}
        onPointerCancel={handleAimEnd}
      />

      {/* Left Virtual Joystick (touch/mobile friendly) */}
      <div
        ref={joyRef}
        onPointerDown={handleJoyStart}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
        className="absolute left-5 bottom-24 w-28 h-28 rounded-full bg-white/10 border border-white/25 pointer-events-auto md:opacity-45 md:hover:opacity-95 transition-opacity touch-none"
      >
        <div
          ref={knobRef}
          className="w-12 h-12 rounded-full bg-[#f5c400]/80 border-2 border-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        />
      </div>

      {/* Right Ergonomic Combat Buttons */}
      <div className="absolute right-4 bottom-24 flex flex-col items-end gap-2.5 pointer-events-auto">
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleAds}
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center transition-colors ${
              hud.ads ? 'bg-[#f5c400] border-white text-[#111]' : 'bg-[#0e1118]/85 border-white/30 text-white'
            }`}
            title="Aim / Scope (Q / Klik Kanan)"
          >
            <Eye className="w-5 h-5" />
          </button>
          <button
            onClick={onJump}
            className="w-12 h-12 rounded-full bg-[#0e1118]/85 border-2 border-white/30 text-white flex items-center justify-center active:bg-white/20"
            title="Lompat (Space)"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={onReload}
            className="w-12 h-12 rounded-full bg-[#0e1118]/85 border-2 border-white/30 text-white flex items-center justify-center active:bg-white/20"
            title="Reload (R)"
          >
            <RotateCw className="w-5 h-5" />
          </button>
          <button
            onPointerDown={() => onFire(true)}
            onPointerUp={() => onFire(false)}
            onPointerLeave={() => onFire(false)}
            onPointerCancel={() => onFire(false)}
            className="w-20 h-20 rounded-full bg-[#e0202a]/90 active:bg-[#ff3b3b] border-3 border-[#f5c400] text-white flex flex-col items-center justify-center shadow-xl touch-none"
            title="Tembak (Klik Kiri / F)"
          >
            <Crosshair className="w-8 h-8" />
            <span className="text-[9px] font-black">TEMBAK</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onToggleCrouch}
            className={`h-9 px-3 text-[11px] font-black border ${
              hud.crouching ? 'bg-[#f5c400] text-[#111] border-white' : 'bg-[#0e1118]/85 text-white border-white/25'
            }`}
          >
            {hud.crouching ? 'BERDIRI' : 'JONGKOK'}
          </button>
          <button
            onClick={onGlooWall}
            className="h-9 px-3 bg-[#0e1118]/90 border border-[#22d3ee]/70 text-[#67e8f9] text-[11px] font-black flex items-center gap-1 tabular-nums"
            title="Pasang Gloo Wall (G)"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{hud.glooWalls}</span>
          </button>
          <button
            onClick={onMedkit}
            className="h-9 px-3 bg-[#0e1118]/90 border border-[#22c55e]/70 text-[#86efac] text-[11px] font-black flex items-center gap-1 tabular-nums"
            title="Medkit (M)"
          >
            <Heart className="w-3.5 h-3.5" />
            <span>{hud.medkits}</span>
          </button>
        </div>
      </div>

      {/* Bottom-Center Health, EP, Armor & Weapon Slots */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 w-[min(94vw,430px)] pointer-events-auto">
        <div className="flex items-center gap-1.5 w-full">
          {hud.slots.map((s, idx) => (
            <button
              key={s.weapon + idx}
              onClick={() => onSwitchWeapon(idx)}
              className={`flex-1 h-12 px-2 border flex items-center justify-between gap-1.5 transition-colors ${
                idx === hud.activeSlot
                  ? 'bg-[#1f1c14]/95 border-[#f5c400]'
                  : 'bg-[#0e1118]/85 border-white/15 opacity-75 hover:opacity-100'
              }`}
            >
              <div className="w-12 h-7 shrink-0">
                <WeaponSilhouette weaponId={s.weapon} skinId={s.skin} />
              </div>
              <div className="text-right leading-tight min-w-0">
                <div className="text-[10px] font-black truncate">{s.name}</div>
                <div className="text-[10px] font-mono tabular-nums text-[#f5c400]">
                  {s.ammo}/{s.reserve}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Armor + EP + HP Bars */}
        <div className="w-full bg-[#0c1016]/90 border border-white/15 p-1.5 space-y-1">
          <div className="flex gap-1.5">
            <div className="flex-1 h-1.5 bg-white/10 overflow-hidden">
              <div className="h-full bg-[#38bdf8] transition-all duration-100" style={{ width: `${armorPct}%` }} />
            </div>
            <div className="flex-1 h-1.5 bg-white/10 overflow-hidden">
              <div className="h-full bg-[#f5c400] transition-all duration-100" style={{ width: `${epPct}%` }} />
            </div>
          </div>
          <div className="relative h-3.5 bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ${hpPct < 30 ? 'bg-[#ef4444]' : 'bg-white'}`}
              style={{ width: `${hpPct}%` }}
            />
            <div className="absolute inset-0 px-2 flex items-center justify-between text-[10px] font-black tabular-nums mix-blend-difference text-white">
              <span>HP {hud.hp}/{hud.maxHp}</span>
              <span>{activeSlot?.name} · {activeSlot?.ammo}/{activeSlot?.reserve}</span>
            </div>
          </div>
        </div>

        {/* Subtle Desktop key hint */}
        <div className="hidden md:flex items-center gap-3 text-[10px] text-white/60">
          <span>WASD Gerak</span>
          <span>Shift Lari</span>
          <span>Space Lompat</span>
          <span>G Gloo</span>
          <span>M Medkit</span>
          <span>R Reload</span>
          <button onClick={onRequestLock} className="text-[#f5c400] hover:underline">
            {hud.pointerLocked ? 'Mouse Terkunci' : 'Kunci Mouse'}
          </button>
        </div>
      </div>

      {/* Pause Overlay */}
      {hud.paused && !hud.finished && (
        <div className="absolute inset-0 z-40 bg-black/75 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-xs bg-[#0f1219] border border-white/20 p-6 text-center shadow-2xl">
            <h3 className="text-2xl font-black italic text-[#f5c400] mb-4" style={{ fontFamily: 'var(--font-display)' }}>
              PERTANDINGAN DIJEDA
            </h3>
            <div className="space-y-2.5">
              <button
                onClick={onTogglePause}
                className="w-full h-11 bg-[#f5c400] hover:bg-[#ffd22b] text-[#111] font-black text-sm flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>LANJUTKAN</span>
              </button>
              <button
                onClick={onExit}
                className="w-full h-10 bg-[#e0202a] hover:bg-[#ff2c36] text-white font-black text-xs flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>KELUAR KE LOBI</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Result Summary (BOOYAH / ELIMINASI) */}
      {hud.finished && hud.result && (
        <div className="absolute inset-0 z-50 bg-black/82 flex items-center justify-center p-4 pointer-events-auto">
          <div
            className={`w-full max-w-md border-2 p-6 text-center shadow-2xl ${
              hud.result.booyah ? 'bg-[#1a160c] border-[#f5c400]' : 'bg-[#141013] border-[#e0202a]'
            }`}
          >
            <div className="mb-2 flex justify-center">
              {hud.result.booyah ? (
                <Trophy className="w-12 h-12 text-[#f5c400]" />
              ) : (
                <Skull className="w-12 h-12 text-[#e0202a]" />
              )}
            </div>
            <h2
              className={`text-4xl font-black italic tracking-wider ${
                hud.result.booyah ? 'text-[#f5c400]' : 'text-[#ef4444]'
              }`}
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {hud.result.booyah ? 'BOOYAH!' : 'TERELIMINASI'}
            </h2>
            <p className="text-xs text-white/70 mt-1 mb-5">
              Peringkat #{hud.result.placement} dari {hud.result.totalPlayers} · {hud.modeTitle} ({hud.mapName})
            </p>

            <div className="grid grid-cols-3 gap-2 mb-5">
              <div className="p-2.5 bg-white/5">
                <div className="text-lg font-black tabular-nums">{hud.result.kills}</div>
                <div className="text-[10px] text-white/55">KILL</div>
              </div>
              <div className="p-2.5 bg-white/5">
                <div className="text-lg font-black tabular-nums">{hud.result.damage}</div>
                <div className="text-[10px] text-white/55">DAMAGE</div>
              </div>
              <div className="p-2.5 bg-white/5">
                <div className="text-lg font-black tabular-nums">{hud.result.headshots}</div>
                <div className="text-[10px] text-white/55">HEADSHOT</div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 text-xs font-black tabular-nums mb-6">
              <span className="text-[#f5c400]">+{hud.result.goldEarned} GOLD</span>
              <span className="text-[#c084fc]">+{hud.result.rubyEarned} RUBY</span>
              <span className="text-[#34d399]">+{hud.result.expEarned} EXP</span>
              {hud.result.rankDelta !== 0 && (
                <span className={hud.result.rankDelta > 0 ? 'text-[#34d399]' : 'text-[#f87171]'}>
                  {hud.result.rankDelta > 0 ? `+${hud.result.rankDelta}` : hud.result.rankDelta} RP
                </span>
              )}
            </div>

            <div className="flex gap-2.5">
              <button
                onClick={onReplay}
                className="flex-1 h-11 bg-[#e0202a] hover:bg-[#ff2c36] text-white font-black italic text-sm"
              >
                MAIN LAGI
              </button>
              <button
                onClick={onExit}
                className="flex-1 h-11 bg-white/10 hover:bg-white/20 text-white font-black italic text-sm"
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
