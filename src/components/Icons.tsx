import { Flame, Gem, Shield, Trophy, User, Disc } from 'lucide-react';
import { WEAPONS, WEAPON_SKINS } from '../data/catalog';
import type { AvatarId, CharacterLook, WeaponId, WeaponSkinId } from '../types/game';

export function AvatarGlyph({ avatar, look, className = 'w-full h-full' }: { avatar: AvatarId; look?: CharacterLook; className?: string }) {
  if (avatar === 'none') {
    return <div className={`${className} bg-[#0e1015] flex items-center justify-center text-white/30 text-xs font-bold`}>SP</div>;
  }
  if (avatar === 'face') {
    const hair = look?.hair || '#111218';
    const scarf = look?.scarf || '#c8192b';
    const jacket = look?.jacket || '#232832';
    const glasses = look?.glasses || 'none';
    return (
      <svg viewBox="0 0 64 64" className={className}>
        <rect width="64" height="64" fill="#131720" />
        <path d="M12 64c2-12 10-18 20-18s18 6 20 18z" fill={jacket} />
        <ellipse cx="32" cy="50" rx="14" ry="5" fill={scarf} />
        <rect x="20" y="16" width="24" height="28" rx="8" fill="#e2ae88" />
        <rect x="19" y="30" width="26" height="14" rx="4" fill="#1b1e25" />
        <path d="M17 26c0-14 30-14 30 0l-4-6-5 6-6-7-6 7-5-6z" fill={hair} />
        <rect x="23" y="25" width="6" height="3.2" rx="1" fill="#fff" />
        <rect x="35" y="25" width="6" height="3.2" rx="1" fill="#fff" />
        <rect x="25" y="25.2" width="2.6" height="2.8" fill="#2a1612" />
        <rect x="37" y="25.2" width="2.6" height="2.8" fill="#2a1612" />
        {glasses !== 'none' && (
          <>
            <rect x="21" y="23.5" width="10" height="6" rx="1.5" fill={glasses} fillOpacity="0.82" stroke="#000" strokeWidth="1" />
            <rect x="33" y="23.5" width="10" height="6" rx="1.5" fill={glasses} fillOpacity="0.82" stroke="#000" strokeWidth="1" />
            <line x1="31" y1="26" x2="33" y2="26" stroke="#000" strokeWidth="1.2" />
          </>
        )}
      </svg>
    );
  }
  if (avatar === 'flame') {
    return (
      <div className={`${className} bg-[#22160c] flex items-center justify-center text-[#f5c400]`}>
        <Flame className="w-[62%] h-[62%]" fill="currentColor" />
      </div>
    );
  }
  if (avatar === 'shield') {
    return (
      <div className={`${className} bg-[#0e1c2b] flex items-center justify-center text-[#38bdf8]`}>
        <Shield className="w-[62%] h-[62%]" fill="currentColor" />
      </div>
    );
  }
  if (avatar === 'gem') {
    return (
      <div className={`${className} bg-[#1e102e] flex items-center justify-center text-[#c084fc]`}>
        <Gem className="w-[60%] h-[60%]" />
      </div>
    );
  }
  if (avatar === 'trophy') {
    return (
      <div className={`${className} bg-[#241c0c] flex items-center justify-center text-[#f5c400]`}>
        <Trophy className="w-[58%] h-[58%]" />
      </div>
    );
  }
  if (avatar === 'person') {
    return (
      <div className={`${className} bg-[#10261b] flex items-center justify-center text-[#34d399]`}>
        <User className="w-[60%] h-[60%]" />
      </div>
    );
  }
  return (
    <div className={`${className} bg-[#29170d] flex items-center justify-center text-[#fb923c]`}>
      <Disc className="w-[60%] h-[60%]" />
    </div>
  );
}

export function WeaponSilhouette({
  weaponId,
  skinId = 0,
  className = 'w-full h-full',
}: {
  weaponId: WeaponId;
  skinId?: WeaponSkinId;
  className?: string;
}) {
  const def = WEAPONS[weaponId];
  const skin = WEAPON_SKINS[skinId] || WEAPON_SKINS[0];
  const metal = skinId === 0 ? def.defaultColors.metal : skin.metal;
  const body = skinId === 0 ? def.defaultColors.wood : skin.wood;
  const accent = skinId === 0 ? def.defaultColors.accent : skin.accent;

  return (
    <svg viewBox="0 0 240 80" className={className} aria-label={def.name}>
      {weaponId === 'm4a1' || weaponId === 'scar' ? (
        <g stroke="#08090c" strokeWidth="2.5" strokeLinejoin="round">
          <path d="M12 30l30-4 3 22-24 6q-9 0-9-9z" fill={body} />
          <rect x="42" y="26" width="66" height="16" fill={metal} />
          <rect x="52" y="18" width="44" height="8" rx="2" fill={accent} />
          <rect x="108" y="25" width="52" height="18" fill={body} />
          <rect x="160" y="30" width="48" height="7" fill="#181a1f" />
          <rect x="206" y="27" width="18" height="12" fill={accent} />
          <path d="M84 42h17l4 30q0 4-5 4h-12q-4 0-4-4z" fill={body} />
          <path d="M58 42h14l-5 24q-1 3-5 3h-5q-3 0-2-3z" fill={metal} />
          <rect x="128" y="43" width="10" height="16" fill="#181a1f" />
        </g>
      ) : weaponId === 'ak47' ? (
        <g stroke="#08090c" strokeWidth="2.5" strokeLinejoin="round">
          <path d="M10 32l34-6 4 22-26 7q-10 0-12-8z" fill={body} />
          <rect x="44" y="27" width="68" height="15" fill={metal} />
          <rect x="112" y="25" width="48" height="17" fill={body} />
          <rect x="160" y="29" width="54" height="7" fill="#181a1f" />
          <path d="M196 18l8 11h-10z" fill={accent} />
          <path d="M80 42h18q4 16 14 31l-12 4q-16-14-20-35z" fill={accent} />
          <path d="M54 42h14l-4 24q-1 3-5 3h-5q-3 0-2-3z" fill={body} />
        </g>
      ) : weaponId === 'mp40' ? (
        <g stroke="#08090c" strokeWidth="2.5" strokeLinejoin="round">
          <line x1="22" y1="34" x2="62" y2="34" stroke={accent} strokeWidth="5" />
          <rect x="16" y="25" width="8" height="22" fill={accent} />
          <rect x="60" y="26" width="86" height="16" rx="4" fill={metal} />
          <rect x="146" y="30" width="48" height="7" fill="#181a1f" />
          <rect x="188" y="27" width="14" height="12" fill={accent} />
          <rect x="114" y="42" width="14" height="32" fill={body} />
          <path d="M74 42h15l-4 22h-12z" fill={body} />
        </g>
      ) : weaponId === 'awm' ? (
        <g stroke="#08090c" strokeWidth="2.5" strokeLinejoin="round">
          <path d="M6 32l44-6 4 22-32 6q-14 0-16-8z" fill={body} />
          <rect x="52" y="27" width="70" height="16" fill={metal} />
          <rect x="62" y="13" width="54" height="11" rx="4" fill="#181a1f" />
          <rect x="114" y="11" width="12" height="15" rx="2" fill={accent} />
          <rect x="122" y="30" width="94" height="8" fill="#181a1f" />
          <rect x="214" y="26" width="18" height="15" fill={accent} />
          <rect x="90" y="43" width="22" height="14" fill={body} />
          <path d="M62 43h14l-4 23h-12z" fill={body} />
        </g>
      ) : weaponId === 'groza' ? (
        <g stroke="#08090c" strokeWidth="2.5" strokeLinejoin="round">
          <rect x="24" y="24" width="110" height="22" rx="3" fill={metal} />
          <rect x="50" y="14" width="58" height="10" rx="2" fill="#181a1f" />
          <rect x="134" y="27" width="38" height="12" fill={body} />
          <rect x="170" y="26" width="52" height="14" rx="2" fill={accent} />
          <path d="M40 46h22l-8 26h-14z" fill={accent} />
          <path d="M104 46h16l-4 22h-12z" fill={body} />
        </g>
      ) : weaponId === 'p90' ? (
        <g stroke="#08090c" strokeWidth="2.5" strokeLinejoin="round">
          <path d="M24 28h128l12 8v14H24z" fill={metal} />
          <rect x="44" y="20" width="90" height="8" rx="2" fill={accent} />
          <rect x="116" y="12" width="24" height="8" fill="#181a1f" />
          <rect x="164" y="34" width="28" height="9" fill={accent} />
          <path d="M84 50h18l-4 18H80z" fill={body} />
          <path d="M46 50h20l-4 14H42z" fill="#181a1f" />
        </g>
      ) : weaponId === 'kar98k' ? (
        <g stroke="#08090c" strokeWidth="2.5" strokeLinejoin="round">
          <path d="M8 34l44-7 4 21-30 8q-14 0-18-8z" fill={body} />
          <rect x="52" y="28" width="96" height="12" fill={body} />
          <rect x="64" y="14" width="52" height="10" rx="4" fill="#181a1f" />
          <rect x="148" y="29" width="76" height="7" fill={metal} />
          <rect x="218" y="24" width="10" height="12" fill={accent} />
          <rect x="68" y="23" width="44" height="7" fill={metal} />
        </g>
      ) : weaponId === 'deagle' ? (
        <g stroke="#08090c" strokeWidth="2.5" strokeLinejoin="round">
          <rect x="68" y="18" width="102" height="20" rx="2" fill={accent} />
          <rect x="74" y="38" width="84" height="8" fill={metal} />
          <path d="M72 46h28l-10 28H64z" fill={body} />
          <rect x="102" y="46" width="28" height="12" fill="none" stroke={metal} strokeWidth="4" />
        </g>
      ) : (
        <g stroke="#08090c" strokeWidth="2.5" strokeLinejoin="round">
          <path d="M12 34l44-7 4 22-30 8q-14 0-18-8z" fill={body} />
          <rect x="56" y="24" width="56" height="19" fill={accent} />
          <rect x="112" y="26" width="110" height="9" fill="#181a1f" />
          <rect x="112" y="36" width="92" height="7" fill={metal} />
          <rect x="132" y="35" width="44" height="11" fill={body} />
          <path d="M72 43v13q0 8 10 8h22v-21" fill="none" stroke={metal} strokeWidth="6" />
        </g>
      )}
    </svg>
  );
}

export function RankEmblem({ rank, className = 'w-14 h-16' }: { rank: string; className?: string }) {
  const upper = rank.toUpperCase();
  const palette = upper.includes('GRAND')
    ? ['#dc2626', '#fbbf24', '#7f1d1d']
    : upper.includes('HEROIC')
      ? ['#e0202a', '#f5c400', '#5e0b12']
      : upper.includes('DIAMOND')
        ? ['#a855f7', '#e9d5ff', '#3b0764']
        : upper.includes('PLATINUM')
          ? ['#06b6d4', '#cffafe', '#164e63']
          : upper.includes('GOLD')
            ? ['#eab308', '#fef08a', '#713f12']
            : upper.includes('SILVER')
              ? ['#94a3b8', '#f1f5f9', '#334155']
              : ['#b45309', '#fde68a', '#451a03'];

  return (
    <svg viewBox="0 0 64 76" className={className} aria-label={rank}>
      <path d="M32 3l26 11v24c0 17-12 28-26 35C18 66 6 55 6 38V14z" fill={palette[2]} stroke={palette[1]} strokeWidth="3" />
      <path d="M32 10l19 8v20c0 12-8.5 21-19 26-10.5-5-19-14-19-26V18z" fill={palette[0]} />
      <path d="M32 22l4.8 9.8 10.7 1.5-7.8 7.5 1.9 10.7L32 46.4l-9.6 5.1 1.9-10.7-7.8-7.5 10.7-1.5z" fill={palette[1]} />
    </svg>
  );
}
