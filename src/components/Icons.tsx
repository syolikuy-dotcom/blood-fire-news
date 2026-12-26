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
      ) : weaponId === 'famas' ? (
        <g stroke="#08090c" strokeWidth="2.5" strokeLinejoin="round">
          <rect x="26" y="26" width="118" height="19" rx="3" fill={metal} />
          <path d="M52 26V14h82v12H52zm12-8h58v8H64v-8z" fill={accent} />
          <rect x="144" y="30" width="54" height="7" fill="#181a1f" />
          <rect x="196" y="27" width="14" height="13" fill={accent} />
          <path d="M46 45h18l-6 27h-14z" fill={body} />
          <path d="M108 45h16l-4 22h-12z" fill={body} />
        </g>
      ) : weaponId === 'm1014' ? (
        <g stroke="#08090c" strokeWidth="2.5" strokeLinejoin="round">
          <path d="M10 34l44-7 4 21-28 8q-14 0-20-8z" fill={body} />
          <rect x="54" y="25" width="70" height="16" fill={metal} />
          <rect x="124" y="26" width="96" height="8" fill="#181a1f" />
          <rect x="124" y="35" width="84" height="6" fill={accent} />
          <rect x="134" y="34" width="38" height="12" fill={body} />
          <path d="M68 41h16l-4 23h-12z" fill={body} />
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

export type TacticalIconId =
  | 'fire'
  | 'leftFire'
  | 'scope'
  | 'jump'
  | 'crouch'
  | 'prone'
  | 'reload'
  | 'gloo'
  | 'frag'
  | 'smoke'
  | 'medkit'
  | 'skill'
  | 'sprint'
  | 'bag';

export function TacticalIcon({ id, className = 'w-6 h-6' }: { id: TacticalIconId; className?: string }) {
  switch (id) {
    case 'fire':
      // Angled heavy rifle bullet + kinetic muzzle burst (Free Fire / PUBG iconic fire button)
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <path
            d="M8.5 23.5l5.2-5.2 2.6 2.6-5.2 5.2H8.5v-2.6z"
            fill="currentColor"
            opacity="0.92"
          />
          <path
            d="M14.2 17.8l7.2-7.2c2.2-2.2 4.8-3 5.8-2-.9 1.1-1.7 3.7-3.9 5.9l-7.2 7.2-1.9-3.9z"
            fill="currentColor"
          />
          <path d="M22.5 5.5l1.6 3.3M26.5 9.5l-3.3-1.6M11 7l1 3M7 11l3 1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
        </svg>
      );
    case 'leftFire':
      // Left-index dual-chevron bullet trigger icon
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <path
            d="M16 5c2.2 3 3.2 6.2 3.2 10.5V22h-6.4v-6.5C12.8 11.2 13.8 8 16 5z"
            fill="currentColor"
          />
          <rect x="12.2" y="23.5" width="7.6" height="3" rx="0.8" fill="currentColor" opacity="0.9" />
          <path d="M7 13l-2.5 3L7 19M25 13l2.5 3L25 19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" opacity="0.75" />
        </svg>
      );
    case 'scope':
      // Tactical optical sniper crosshair with corner ticks
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="9.5" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="16" cy="16" r="2" fill="currentColor" />
          <line x1="16" y1="3" x2="16" y2="9.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <line x1="16" y1="22.5" x2="16" y2="29" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <line x1="3" y1="16" x2="9.5" y2="16" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <line x1="22.5" y1="16" x2="29" y2="16" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'jump':
      // Dynamic leaping soldier silhouette (authentic Free Fire / PUBG Mobile jump glyph)
      return (
        <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden="true">
          <circle cx="18.2" cy="6.2" r="2.7" />
          <path d="M10.5 11.4l5.4-1.5c1.1-.3 2.3.1 3 1l4.8 4.4c.7.6.6 1.7-.1 2.2-.6.5-1.5.4-2.1-.1l-3.1-2.5-1.8 4.2 4.1 2.7c.7.5 1 1.4.6 2.2l-2.3 4.3c-.4.8-1.4 1.1-2.2.6-.7-.4-1-1.3-.6-2.1l1.5-2.9-4.7-2.8-2.9 4c-.5.7-1.5.9-2.2.4-.7-.5-.9-1.5-.4-2.2l3.4-4.9 1.6-4.1-3.1.9c-.8.2-1.7-.2-1.9-1.1-.2-.8.2-1.6 1-1.9z" />
          <path d="M6.5 27.5h18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.45" />
        </svg>
      );
    case 'crouch':
      // Low kneeling tactical operator silhouette (authentic Free Fire / PUBG Mobile crouch glyph)
      return (
        <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden="true">
          <circle cx="18.5" cy="9.2" r="2.8" />
          <path d="M14.2 12.8c1.6-.6 3.5.1 4.3 1.6l2 3.8 4.2.5c.8.1 1.4.8 1.3 1.7-.1.8-.8 1.4-1.6 1.3l-5.3-.5c-.6-.1-1.1-.4-1.4-1l-.9-1.7-3.4 2.8 4.4 2.1c.7.3 1.1 1.1.9 1.9l-.9 3.2c-.2.8-1.1 1.3-1.9 1-.8-.2-1.2-1.1-1-1.9l.5-1.6-5.2-2.2c-1-.4-1.4-1.6-.8-2.6l2.8-5.1-3.2 1.2c-.8.3-1.6-.1-1.9-.9-.3-.8.1-1.6.9-1.9l6.2-2.7z" />
          <path d="M7.5 26.8h4.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'prone':
      // Horizontal flat prone soldier silhouette (authentic PUBG / Free Fire prone glyph)
      return (
        <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden="true">
          <circle cx="24.2" cy="18.8" r="2.5" />
          <path d="M21 20.3l-7.2-1.2-7.8 2.8c-.9.3-1.4 1.3-1 2.2.3.8 1.2 1.2 2 .9l6.9-2.2 5.4.8 2.6 2.1c.6.5 1.5.4 2-.2.5-.6.4-1.5-.2-2l-2.7-3.2z" />
          <path d="M26 20.5h4.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M4.5 26.2h23" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
        </svg>
      );
    case 'reload':
      // Dual circular tactical reload arrows around magazine
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <path d="M23.5 13a8.2 8.2 0 0 0-14-3.2" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M8.5 19a8.2 8.2 0 0 0 14 3.2" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
          <polygon points="24.6,8 24.8,14.2 19,13.1" fill="currentColor" />
          <polygon points="7.4,24 7.2,17.8 13,18.9" fill="currentColor" />
          <path d="M14.2 12.2h3.8l-.6 7.8h-3.6l.4-7.8z" fill="currentColor" opacity="0.9" />
        </svg>
      );
    case 'gloo':
      // Curved crystalline Gloo Wall tactical barrier
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <path
            d="M4.5 22.5V13c0-3.2 5.2-6 11.5-6s11.5 2.8 11.5 6v9.5c-3.8-1.6-7.6-2.4-11.5-2.4s-7.7.8-11.5 2.4z"
            fill="currentColor"
            fillOpacity="0.32"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="16" y1="7" x2="16" y2="20.1" stroke="currentColor" strokeWidth="1.6" opacity="0.85" />
          <line x1="10" y1="8.6" x2="10" y2="20.7" stroke="currentColor" strokeWidth="1.3" opacity="0.6" />
          <line x1="22" y1="8.6" x2="22" y2="20.7" stroke="currentColor" strokeWidth="1.3" opacity="0.6" />
          <path d="M6.5 25.5h19" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
    case 'frag':
      // Pineapple fragmentation grenade with pin ring
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <rect x="13" y="6.5" width="6" height="4" rx="1" fill="currentColor" />
          <path d="M19 8.5c2.2 0 3.6 1.4 3.6 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="11.5" cy="8.2" r="2.1" stroke="currentColor" strokeWidth="1.6" />
          <ellipse cx="16" cy="18.6" rx="7" ry="8.4" fill="currentColor" fillOpacity="0.88" />
          <path d="M10.2 15.6h11.6M9.6 19.6h12.8M11.2 23.4h9.6M16 10.6v16" stroke="#0c1016" strokeWidth="1.3" opacity="0.65" />
        </svg>
      );
    case 'smoke':
      // Tactical smoke canister with rising cloud plumes
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <path
            d="M11 11.2c-2.2 0-3.8-1.4-3.8-3.2 0-1.5 1.1-2.8 2.6-3.1.8-1.4 2.4-2.2 4.1-1.9 1.6.2 2.9 1.2 3.5 2.6 1.7-.3 3.4.8 3.6 2.5.2 1.8-1.2 3.3-3.1 3.3"
            fill="currentColor"
            opacity="0.72"
          />
          <rect x="11" y="13.5" width="10" height="14" rx="2" fill="currentColor" />
          <rect x="12.5" y="11" width="7" height="2.6" rx="0.8" fill="currentColor" opacity="0.85" />
          <rect x="12.5" y="17.5" width="7" height="2.5" fill="#0c1016" opacity="0.45" />
        </svg>
      );
    case 'medkit':
      // Tactical first-aid kit case with bold cross
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <path d="M12 9.5V7.8c0-1 .8-1.8 1.8-1.8h4.4c1 0 1.8.8 1.8 1.8v1.7" stroke="currentColor" strokeWidth="2.1" />
          <rect x="5.5" y="9.5" width="21" height="16.5" rx="2.5" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2.1" />
          <path d="M16 13.2v9.2M11.4 17.8h9.2" stroke="currentColor" strokeWidth="3.1" strokeLinecap="round" />
        </svg>
      );
    case 'skill':
      // Kinetic operator lightning crest
      return (
        <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden="true">
          <polygon points="18.5,3 7.5,17.8 15.2,17.8 13.2,29 24.5,13.8 16.8,13.8" />
        </svg>
      );
    case 'sprint':
      // Forward sprint lock runner silhouette
      return (
        <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden="true">
          <circle cx="20.5" cy="6.8" r="2.6" />
          <path d="M12.5 11.8l5-1.6c1.2-.4 2.6.2 3.1 1.4l1.1 2.4 3.5.9c.7.2 1.2.9 1 1.7-.2.7-.9 1.1-1.6 1l-4.4-1.1-1.1-2-1.8 4.4 3.6 3.5c.4.4.5 1.1.3 1.7l-1.9 4.2c-.3.8-1.2 1.1-2 .7-.7-.3-1.1-1.2-.7-1.9l1.4-3-3.9-3.6-2.8 4.2c-.4.7-1.3.9-2 .5-.7-.4-.9-1.3-.5-2l3.4-5.4 1.6-4.1-2.5.8c-.7.2-1.5-.2-1.7-.9-.2-.7.1-1.5.9-1.8z" />
        </svg>
      );
    case 'bag':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
          <path d="M12.5 8V6.2c0-.9.8-1.7 1.8-1.7h3.4c1 0 1.8.8 1.8 1.7V8" stroke="currentColor" strokeWidth="2.1" />
          <rect x="7" y="8.5" width="18" height="18.5" rx="4" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2.1" />
          <rect x="10.5" y="16" width="11" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
  }
}
