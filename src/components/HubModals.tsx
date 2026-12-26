import { useEffect, useMemo, useState } from 'react';
import {
  X,
  Coins,
  Gem,
  Check,
  Trophy,
  Sparkles,
  Flame,
  Volume2,
  VolumeX,
  LogOut,
  Shield,
  Target,
  Crosshair,
  Zap,
  Search,
  Percent,
  Calendar,
  Gift,
  Star,
  ListChecks,
  Swords,
  SlidersHorizontal,
  Globe,
  BookOpen,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  AVATARS,
  CAREER_MISSIONS,
  DAILY_MISSIONS,
  GAME_MODES,
  LOGIN_STREAK_REWARDS,
  OPERATORS,
  RANK_TIERS,
  ROYALE_BANNERS,
  SHOP_ITEMS,
  STRIKE_PASS_TIERS,
  VAULT_COLORS,
  getRankInfo,
} from '../data/catalog';
import { audio } from '../services/audio';
import { getT } from '../services/i18n';
import {
  createAdminRedeemCode,
  deleteAdminRedeemCode,
  isVerifiedAdminSession,
  listAdminRedeemCodes,
  toggleAdminRedeemCode,
  type RedeemCodeDoc,
} from '../services/storage';
import type {
  AvatarId,
  CharacterLook,
  GameModeId,
  GameSettings,
  ModalId,
  OperatorSkillId,
  PlayerProfile,
  RoyaleBannerId,
  RoyalePrize,
  ShopItem,
} from '../types/game';
import { AvatarGlyph, RankEmblem, WeaponSilhouette } from './Icons';

const RARITY_COLOR: Record<'common' | 'rare' | 'epic' | 'legendary', string> = {
  common: '#94a3b8',
  rare: '#38bdf8',
  epic: '#c084fc',
  legendary: '#f5c400',
};

const RARITY_LABEL_EN: Record<'common' | 'rare' | 'epic' | 'legendary', string> = {
  common: 'Common',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};

const RARITY_LABEL_ID: Record<'common' | 'rare' | 'epic' | 'legendary', string> = {
  common: 'Umum',
  rare: 'Langka',
  epic: 'Epik',
  legendary: 'Legendaris',
};

const MODE_RULES_EN: Record<GameModeId, string[]> = {
  'br-ranked': [
    '20 combatants drop via C-130 transport plane across Solara Island.',
    '5 shrinking storm phases with escalating DPS; airdrops carry Groza & AWM.',
    'Ranked RP scales with placement, eliminations, and victory (+48 RP for #1).',
  ],
  'br-classic': [
    '16-player fast drop across Red Canyon with vehicles, crates & explosive barrels.',
    'No RP loss — ideal for mastering weapons, Gloo timing, and rotations.',
    'Last survivor standing claims victory and bonus Gold/EXP.',
  ],
  'cs-ranked': [
    'True 4v4 Clash Squad with 3 AI teammates, friendly-fire disabled, First to 4.',
    'Round 1 starts with Deagle + $1,000. Win +$1,600, Loss +$1,100 (+streak bonus), Kill +$350.',
    'Safe zone resets every round; 90s round timer (larger surviving team wins).',
  ],
  cs: [
    'Unranked 4v4 Squad Fight on Red Canyon Outpost — First to 3 rounds.',
    'Full round-buy economy, armor scaling (Lv.1–3), and team combat.',
    'Zero RP penalty for practicing aggressive pushes and Gloo cover.',
  ],
  'lone-wolf': [
    'Pure 1v1 duel inside Iron Cage — First to 5 rounds, 60s timer per round.',
    'Mirrored weapon rotation changes every 2 rounds for BOTH duelists.',
    'Level 2 armor, 3 Gloo Walls & 2 Medkits auto-restocked each round.',
  ],
  training: [
    'No storm damage, infinite reserve ammo, and instant 4s target respawn.',
    'Test recoil, ADS scope sensitivity, slide timing, prone & Gloo placement.',
    'Open sandbox yard — exit to lobby anytime via Pause menu.',
  ],
};

const MODE_RULES_ID: Record<GameModeId, string[]> = {
  'br-ranked': [
    '20 petarung terjun dari pesawat C-130 di Solara Island.',
    '5 fase zona badai dengan DPS meningkat; airdrop berisi Groza & AWM.',
    'Poin Ranked (RP) dihitung dari peringkat, eliminasi, dan juara (+48 RP).',
  ],
  'br-classic': [
    '16 pemain tempo cepat di Red Canyon lengkap dengan kendaraan & barel meledak.',
    'Tanpa pengurangan RP — cocok untuk melatih rotasi, senjata, dan Gloo.',
    'Penyintas terakhir menang dan mendapat bonus Gold/EXP.',
  ],
  'cs-ranked': [
    'Clash Squad 4v4 dengan 3 rekan AI, bebas friendly-fire, First to 4 ronde.',
    'Ronde 1 dimulai dengan Deagle + $1.000. Menang +$1.600, Kalah +$1.100 (+streak), Kill +$350.',
    'Zona aman direset tiap ronde; timer 90 detik (tim tersisa terbanyak menang).',
  ],
  cs: [
    'Squad Fight 4v4 santai di Red Canyon Outpost — First to 3 ronde.',
    'Ekonomi toko ronde lengkap, skala armor Lv.1–3, dan pertarungan tim.',
    'Tanpa risiko RP untuk melatih push agresif dan perlindungan Gloo.',
  ],
  'lone-wolf': [
    'Duel murni 1v1 di Iron Cage — First to 5 ronde, timer 60 detik per ronde.',
    'Rotasi senjata kembar berganti tiap 2 ronde untuk KEDUA pemain.',
    'Armor Lv.2, 3 Gloo Wall & 2 Medkit diisi ulang otomatis setiap ronde.',
  ],
  training: [
    'Tanpa damage zona, amunisi cadangan tak terbatas, target respawn otomatis.',
    'Uji recoil, sensitivitas ADS, slide, tiarap, dan penempatan Gloo.',
    'Area latihan bebas — keluar ke lobi kapan saja dari menu Jeda.',
  ],
};

function readPity(banner: RoyaleBannerId): number {
  try {
    return Math.max(0, Math.min(19, Number(localStorage.getItem(`sp_pity_${banner}`)) || 0));
  } catch {
    return 0;
  }
}

function writePity(banner: RoyaleBannerId, val: number) {
  try {
    localStorage.setItem(`sp_pity_${banner}`, String(Math.max(0, val)));
  } catch {
    // ignore storage quota errors
  }
}

export interface HubModalsProps {
  activeModal: ModalId;
  profile: PlayerProfile;
  selectedModeId: GameModeId;
  soundOn: boolean;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onSelectOperator: (id: OperatorSkillId) => void;
  onClose: () => void;
  onSelectMode: (m: GameModeId) => void;
  onStartMode: (m: GameModeId) => void;
  onBuyShopItem: (item: ShopItem) => void;
  onSpinBanner: (banner: RoyaleBannerId, count: 1 | 10, forceEpic: boolean) => RoyalePrize[] | null;
  onClaimMission: (id: string, gold: number, ruby: number, exp: number) => void;
  onClaimAllMissions: (items: Array<{ id: string; gold: number; ruby: number; exp: number }>) => void;
  onClaimEvent: () => void;
  onAddCurrency: (gold: number, ruby: number) => void;
  onAdminBoost: () => void;
  onAdminReset: () => void;
  onSetAvatar: (id: AvatarId) => void;
  onToggleSound: () => void;
  onUpdateLook: (patch: Partial<CharacterLook>) => void;
  onLogout: () => void;
  onOpenAdmin: () => void;
  onOpenHudEditor: () => void;
}

export function HubModals({
  activeModal,
  profile,
  selectedModeId,
  soundOn,
  settings,
  onUpdateSettings,
  onSelectOperator,
  onClose,
  onSelectMode,
  onStartMode,
  onBuyShopItem,
  onSpinBanner,
  onClaimMission,
  onClaimAllMissions,
  onClaimEvent,
  onAddCurrency,
  onAdminBoost,
  onAdminReset,
  onSetAvatar,
  onToggleSound,
  onUpdateLook,
  onLogout,
  onOpenAdmin,
  onOpenHudEditor,
}: HubModalsProps) {
  const lang = settings.language || 'en';
  const t = getT(lang);
  const isId = lang === 'id';
  const rarityLabel = isId ? RARITY_LABEL_ID : RARITY_LABEL_EN;

  const [modesTab, setModesTab] = useState<'modes' | 'ranks' | 'rules'>('modes');
  const [shopCat, setShopCat] = useState<'Semua' | 'Senjata' | 'Bundle' | 'Supply'>('Semua');
  const [shopSearch, setShopSearch] = useState('');

  const [royaleBanner, setRoyaleBanner] = useState<RoyaleBannerId>('gold');
  const [wheelRot, setWheelRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [spinResults, setSpinResults] = useState<RoyalePrize[] | null>(null);
  const [showOdds, setShowOdds] = useState(false);
  const [pityMap, setPityMap] = useState<Record<RoyaleBannerId, number>>(() => ({
    gold: readPity('gold'),
    diamond: readPity('diamond'),
    weapon: readPity('weapon'),
  }));

  const [misiTab, setMisiTab] = useState<'daily' | 'career' | 'pass'>('daily');
  const [eventTab, setEventTab] = useState<'launch' | 'login' | 'ranked'>('login');

  const rankInfo = useMemo(() => getRankInfo(profile.rankPoints), [profile.rankPoints]);

  if (!activeModal) return null;

  const activeBannerDef = ROYALE_BANNERS[royaleBanner];
  const currentPity = pityMap[royaleBanner];
  const selectedModeDef = GAME_MODES.find((m) => m.id === selectedModeId) || GAME_MODES[0];

  const triggerRoyaleSpin = (count: 1 | 10) => {
    if (spinning) return;
    const willGuarantee = currentPity + count >= 20;
    const prizes = onSpinBanner(royaleBanner, count, willGuarantee);
    if (!prizes || prizes.length === 0) return;

    const gotHigh = prizes.some((p) => p.rarity === 'epic' || p.rarity === 'legendary');
    const nextPity = gotHigh ? 0 : Math.min(19, currentPity + count);
    writePity(royaleBanner, nextPity);
    setPityMap((prev) => ({ ...prev, [royaleBanner]: nextPity }));

    const focalPrize = prizes[prizes.length - 1];
    const idx = activeBannerDef.prizes.findIndex((p) => p.id === focalPrize.id);
    const segAngle = 360 / activeBannerDef.prizes.length;
    const targetOffset = 360 - (Math.max(0, idx) * segAngle + segAngle / 2);

    setSpinning(true);
    setSpinResults(null);
    setWheelRot((prev) => prev + 360 * 5 + (targetOffset - (prev % 360)));
    setTimeout(() => {
      setSpinning(false);
      setSpinResults(prizes);
      audio.victory();
    }, count === 1 ? 2150 : 1400);
  };

  if (activeModal === 'charQuick') {
    return (
      <div className="absolute right-2 sm:right-5 top-12 sm:top-16 bottom-16 sm:bottom-20 short:top-10 short:bottom-12 w-56 sm:w-64 tac-panel-accent p-3 sm:p-4 z-40 pointer-events-auto flex flex-col overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs sm:text-sm font-black italic tracking-wider text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
            {isId ? 'WARNA CEPAT' : 'QUICK COLORS'}
          </h3>
          <button onClick={onClose} aria-label={t.close} className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
        {(['hair', 'jacket', 'scarf'] as const).map((k) => (
          <div key={k} className="mb-3.5">
            <div className="text-[11px] font-bold text-white/65 mb-1.5">
              {k === 'hair' ? (isId ? 'Rambut' : 'Hair') : k === 'jacket' ? (isId ? 'Jaket' : 'Jacket') : (isId ? 'Syal / Jubah' : 'Scarf / Cape')}
            </div>
            <div className="flex flex-wrap gap-2">
              {VAULT_COLORS[k].slice(0, 6).map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    audio.click(900);
                    onUpdateLook({ [k]: c });
                  }}
                  className={`w-7 h-7 rounded-full border-2 transition-transform ${profile.look[k] === c ? 'border-[#f5c400] scale-110' : 'border-white/20'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        ))}
        <button onClick={onClose} className="mt-auto h-9 tac-btn-primary text-xs">
          {t.done}
        </button>
      </div>
    );
  }

  const dailyClaimable = DAILY_MISSIONS.filter((m) => {
    const val = m.progressKey === 'loginDone' ? (profile.missionProgress.loginDone ? 1 : 0) : profile.missionProgress[m.progressKey];
    return val >= m.goal && !profile.claimedMissions.includes(m.id);
  });

  const featuredItem = SHOP_ITEMS.find((i) => i.featured) || SHOP_ITEMS[0];
  const filteredShop = SHOP_ITEMS.filter((item) => {
    if (shopCat !== 'Semua' && item.category !== shopCat) return false;
    if (shopSearch.trim() && !item.name.toLowerCase().includes(shopSearch.trim().toLowerCase())) return false;
    return true;
  });

  const totalBannerWeight = activeBannerDef.prizes.reduce((acc, p) => acc + p.weight, 0);

  return (
    <div
      className="absolute inset-0 z-40 bg-black/80 flex items-center justify-center p-2 sm:p-4 short:p-1.5 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !spinning) onClose();
      }}
    >
      {/* ==================== MODES, RULES & RANKED LADDER ==================== */}
      {activeModal === 'modes' && (
        <div className="w-full max-w-4xl short:max-w-[92vw] max-h-[94dvh] tac-panel-accent flex flex-col shadow-2xl overflow-hidden">
          <div className="px-3 sm:px-5 py-2.5 sm:py-3.5 short:py-1.5 short:px-3 bg-[#0a0d13] border-b border-white/12 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <RankEmblem rank={profile.rank} className="w-8 h-9 sm:w-10 sm:h-11 short:w-6 short:h-7 shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm sm:text-lg short:text-xs font-black italic tracking-wide leading-none" style={{ color: rankInfo.tier.color, fontFamily: 'var(--font-tech)' }}>
                    {rankInfo.label}
                  </span>
                  <span className="text-[11px] short:text-[9.5px] font-mono tabular-nums text-white/65">{profile.rankPoints} RP</span>
                </div>
                <div className="flex items-center gap-2 mt-1 short:mt-0.5 w-32 sm:w-52 short:w-28">
                  <div className="flex-1 h-1.5 short:h-1 bg-white/12 overflow-hidden">
                    <div className="h-full transition-all duration-300" style={{ width: `${rankInfo.progressPct}%`, backgroundColor: rankInfo.tier.color }} />
                  </div>
                  <span className="text-[9.5px] short:text-[8.5px] font-mono tabular-nums text-white/55 whitespace-nowrap">
                    {rankInfo.nextTier ? `-${rankInfo.pointsNeeded} RP` : 'MAX'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex bg-white/6 p-0.5 border border-white/12 chamfer-sm overflow-x-auto">
                {([
                  ['modes', isId ? 'MODE' : 'MODES'],
                  ['rules', isId ? 'ATURAN' : 'RULES'],
                  ['ranks', isId ? 'RANK' : 'TIERS'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setModesTab(id)}
                    className={`px-2.5 sm:px-3.5 h-7 short:h-6 short:px-2.5 text-[10px] sm:text-xs short:text-[9.5px] font-black whitespace-nowrap chamfer-sm transition-colors ${
                      modesTab === id ? 'bg-[#f5c400] text-[#0c0e13]' : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button onClick={onClose} aria-label={t.close} className="w-7 h-7 short:w-6 short:h-6 flex items-center justify-center text-white/65 hover:text-white">
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 sm:p-4 short:p-2">
            {modesTab === 'modes' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 short:grid-cols-3 gap-2.5 short:gap-1.5">
                {GAME_MODES.map((m) => {
                  const sel = selectedModeId === m.id;
                  const accent = m.id === 'lone-wolf' ? '#f97316' : m.id === 'training' ? '#38bdf8' : m.ranked ? '#f5c400' : '#e0202a';
                  return (
                    <button
                      key={m.id}
                      onClick={() => {
                        audio.click();
                        onSelectMode(m.id);
                        onClose();
                      }}
                      className={`p-3 sm:p-3.5 short:p-2 tac-card text-left flex flex-col justify-between min-h-[118px] short:min-h-[68px] ${
                        sel ? 'border-[#f5c400] bg-[#1e1a10]' : 'hover:border-white/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] short:text-[8.5px] font-bold tracking-wide text-white/60">
                          {m.ranked
                            ? (isId ? 'Musim 1 Ranked' : 'Season 1 Ranked')
                            : m.id === 'lone-wolf'
                              ? (isId ? 'Duel 1v1' : '1v1 Duel')
                              : m.id === 'training'
                                ? (isId ? 'Latihan' : 'Sandbox')
                                : (isId ? 'Mode Kasual' : 'Casual')}
                        </span>
                        {m.id === 'lone-wolf' ? (
                          <Swords className="w-4 h-4 short:w-3.5 short:h-3.5 shrink-0" style={{ color: accent }} />
                        ) : m.id === 'training' ? (
                          <Target className="w-4 h-4 short:w-3.5 short:h-3.5 shrink-0" style={{ color: accent }} />
                        ) : m.ranked ? (
                          <Trophy className="w-4 h-4 short:w-3.5 short:h-3.5 shrink-0" style={{ color: accent }} />
                        ) : (
                          <Crosshair className="w-4 h-4 short:w-3.5 short:h-3.5 shrink-0" style={{ color: accent }} />
                        )}
                      </div>
                      <div className="mt-2.5 short:mt-1">
                        <div className="flex items-baseline justify-between gap-1.5">
                          <span className="text-lg sm:text-xl short:text-sm font-black italic leading-none" style={{ fontFamily: 'var(--font-tech)' }}>
                            {m.title}
                          </span>
                          {sel && (
                            <span className="text-[9.5px] short:text-[8px] font-black text-[#f5c400]">{t.active}</span>
                          )}
                        </div>
                        <div className="text-[11px] short:text-[9.5px] font-semibold text-white/85 mt-1 short:mt-0.5 truncate">{m.subtitle}</div>
                        <div className="text-[10px] short:text-[8.5px] text-white/55 mt-0.5 tabular-nums truncate">
                          {m.id === 'cs-ranked'
                            ? (isId ? '4v4 · Tim AI · First to 4' : '4v4 · AI Squad · First to 4')
                            : m.id === 'cs'
                              ? (isId ? '4v4 · Tim AI · First to 3' : '4v4 · AI Squad · First to 3')
                              : m.id === 'lone-wolf'
                                ? (isId ? '1v1 · Rotasi Senjata Kembar' : '1v1 · Mirrored Rotation')
                                : m.id === 'training'
                                  ? (isId ? 'Bebas · Ammo Tanpa Batas' : 'Free · Infinite Reserve')
                                  : `${m.botCount + 1} ${isId ? 'Pemain · Drop C-130' : 'Players · C-130 Drop'}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {modesTab === 'rules' && (
              <div className="space-y-3">
                <div className="p-3 tac-card tac-rail-gold">
                  <div className="flex items-center gap-2 text-xs font-black text-[#f5c400] mb-1.5">
                    <BookOpen className="w-4 h-4" />
                    <span>{isId ? `ATURAN MODE AKTIF: ${selectedModeDef.title}` : `ACTIVE MODE RULES: ${selectedModeDef.title}`}</span>
                  </div>
                  <ul className="space-y-1 text-[11px] text-white/80">
                    {(isId ? MODE_RULES_ID : MODE_RULES_EN)[selectedModeDef.id].map((line, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="text-[#f5c400] font-mono font-bold">{i + 1}.</span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {GAME_MODES.filter((m) => m.id !== selectedModeDef.id).map((m) => (
                    <div key={m.id} className="p-3 tac-card">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-black italic text-white" style={{ fontFamily: 'var(--font-tech)' }}>{m.title}</span>
                        <span className="text-[10px] text-white/50">{m.subtitle}</span>
                      </div>
                      <ul className="space-y-0.5 text-[10.5px] text-white/70">
                        {(isId ? MODE_RULES_ID : MODE_RULES_EN)[m.id].map((line, i) => (
                          <li key={i}>• {line}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {modesTab === 'ranks' && (
              <div className="space-y-2">
                <p className="text-[11px] text-white/60 mb-2">
                  {isId
                    ? 'Selesaikan laga BR-Ranked & CS-Ranked untuk menaikkan divisi dan membuka hadiah musim.'
                    : 'Play BR-Ranked & CS-Ranked to climb divisions and unlock seasonal rewards.'}
                </p>
                {RANK_TIERS.map((tier) => {
                  const isCurrent = rankInfo.tier.id === tier.id;
                  const unlocked = profile.rankPoints >= tier.minPoints;
                  return (
                    <div
                      key={tier.id}
                      className={`p-3 short:p-2 tac-card flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 ${
                        isCurrent ? 'border-[#f5c400] bg-[#1a1812]' : unlocked ? 'border-white/15' : 'opacity-70'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-2.5 h-8 shrink-0" style={{ backgroundColor: tier.color }} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs sm:text-sm font-black italic tracking-wide" style={{ color: tier.color, fontFamily: 'var(--font-tech)' }}>
                              {tier.name}
                            </span>
                            <span className="text-[10px] font-mono tabular-nums text-white/55">
                              {tier.maxPoints !== null ? `${tier.minPoints}–${tier.maxPoints} RP` : `${tier.minPoints}+ RP`}
                            </span>
                            {isCurrent && <span className="text-[9.5px] font-black text-[#f5c400]">· {isId ? 'Saat ini' : 'Current'}</span>}
                          </div>
                          <div className="text-[10px] text-white/60 truncate">{tier.perk}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] font-bold tabular-nums shrink-0 font-mono">
                        <span className="flex items-center gap-1 text-[#f5c400]"><Coins className="w-3 h-3" />{tier.rewardGold.toLocaleString('en-US')}</span>
                        <span className="flex items-center gap-1 text-[#c084fc]"><Gem className="w-3 h-3" />{tier.rewardRuby}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="px-3 sm:px-5 py-2.5 short:py-1.5 bg-[#0a0d13] border-t border-white/10 flex items-center justify-between gap-2">
            <span className="text-[10px] text-white/50 truncate">
              {isId ? 'Setiap mode memiliki peta, aturan zona, dan ekonomi tersendiri' : 'Every mode enforces dedicated maps, zone rules & economy'}
            </span>
            <button
              onClick={() => {
                onClose();
                onStartMode('training');
              }}
              className="h-8 short:h-7 px-3.5 tac-card hover:border-[#38bdf8] text-[10.5px] font-black whitespace-nowrap"
            >
              {isId ? 'TRAINING' : 'TRAINING'}
            </button>
          </div>
        </div>
      )}

      {/* ==================== SHOP HUB ==================== */}
      {activeModal === 'shop' && (
        <div className="w-full max-w-4xl short:max-w-[92vw] max-h-[94dvh] tac-panel-accent flex flex-col shadow-2xl overflow-hidden">
          <div className="px-3 sm:px-5 py-2.5 sm:py-3 short:py-1.5 short:px-3 bg-[#0a0d13] border-b border-white/12 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <h3 className="text-lg sm:text-xl short:text-sm font-black italic text-[#f5c400] whitespace-nowrap" style={{ fontFamily: 'var(--font-tech)' }}>
                {isId ? 'TOKO ARMORY' : 'ARMORY SHOP'}
              </h3>
              <div className="hidden sm:flex items-center gap-3 text-xs short:text-[10px] font-bold tabular-nums font-mono">
                <span className="flex items-center gap-1"><Coins className="w-3.5 h-3.5 short:w-3 short:h-3 text-[#f5c400]" />{profile.gold.toLocaleString('en-US')}</span>
                <span className="flex items-center gap-1"><Gem className="w-3.5 h-3.5 short:w-3 short:h-3 text-[#c084fc]" />{profile.ruby.toLocaleString('en-US')}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center tac-card px-2 h-7 sm:h-8 short:h-6 w-36 sm:w-48 short:w-36">
                <Search className="w-3.5 h-3.5 short:w-3 short:h-3 text-white/45 mr-1.5 shrink-0" />
                <input
                  value={shopSearch}
                  onChange={(e) => setShopSearch(e.target.value)}
                  placeholder={isId ? 'Cari skin...' : 'Search items...'}
                  className="bg-transparent outline-none text-[11px] short:text-[10px] text-white w-full placeholder:text-white/40"
                />
              </div>
              <button onClick={onClose} aria-label={t.close} className="w-7 h-7 short:w-6 short:h-6 flex items-center justify-center text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
          </div>

          <div className="px-3 sm:px-5 py-2 short:py-1 short:px-3 bg-[#0c1017] border-b border-white/10 flex items-center gap-1.5 overflow-x-auto">
            {([
              ['Semua', isId ? 'SEMUA' : 'ALL'],
              ['Senjata', isId ? 'SENJATA' : 'WEAPONS'],
              ['Bundle', isId ? 'BUNDLE' : 'BUNDLES'],
              ['Supply', isId ? 'SUPLAI' : 'SUPPLY'],
            ] as const).map(([cat, label]) => (
              <button
                key={cat}
                onClick={() => {
                  audio.click();
                  setShopCat(cat);
                }}
                className={`px-3 h-7 short:h-6 short:px-2.5 text-[10.5px] short:text-[9.5px] font-black whitespace-nowrap chamfer-sm transition-colors ${
                  shopCat === cat ? 'bg-[#f5c400] text-[#0c0e13]' : 'bg-white/6 text-white/70 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 sm:p-4 short:p-2 space-y-2.5 short:space-y-1.5">
            {shopCat === 'Semua' && !shopSearch.trim() && featuredItem && (() => {
              const featOwned = profile.ownedItems.includes(featuredItem.id);
              return (
                <div className="p-3.5 sm:p-4 short:px-3 short:py-1.5 tac-card border-[#f5c400]/55 bg-gradient-to-r from-[#2c1518] via-[#1b1624] to-[#111722] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] short:text-[8.5px] font-black text-[#f5c400] tracking-wider">
                      {isId ? 'UNGGULAN MUSIM INI' : 'SEASON SPOTLIGHT'} · {rarityLabel[featuredItem.rarity]}
                    </div>
                    <h4 className="text-lg sm:text-2xl short:text-sm font-black italic text-white mt-0.5 leading-tight" style={{ fontFamily: 'var(--font-tech)' }}>
                      {featuredItem.name}
                    </h4>
                    <p className="text-[11px] text-white/70 mt-0.5 max-w-md short:hidden">{featuredItem.description}</p>
                  </div>
                  <button
                    disabled={featOwned}
                    onClick={() => onBuyShopItem(featuredItem)}
                    className={`h-9 short:h-7 px-5 short:px-3.5 text-xs short:text-[10px] font-black flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                      featOwned ? 'bg-white/10 text-white/45 cursor-not-allowed chamfer-sm' : 'tac-btn-primary'
                    }`}
                  >
                    {featOwned ? (
                      <><Check className="w-3.5 h-3.5" /><span>{isId ? 'DIMILIKI' : 'OWNED'}</span></>
                    ) : (
                      <><Gem className="w-3 h-3" /><span>{t.buy} {featuredItem.priceRuby} R</span></>
                    )}
                  </button>
                </div>
              );
            })()}

            {filteredShop.length === 0 ? (
              <div className="py-10 text-center text-xs text-white/50">
                {isId ? 'Item yang kamu cari tidak ditemukan.' : 'No matching items found.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 short:grid-cols-4 gap-2.5 short:gap-1.5">
                {filteredShop.map((item) => {
                  const owned = item.weaponUnlock
                    ? profile.unlockedSkins.includes(`${item.weaponUnlock.weapon}:${item.weaponUnlock.skin}`)
                    : item.category === 'Supply'
                      ? false
                      : profile.ownedItems.includes(item.id);
                  const rColor = RARITY_COLOR[item.rarity];
                  return (
                    <div key={item.id} className="tac-card flex flex-col justify-between overflow-hidden">
                      <div>
                        <div className="h-1 w-full" style={{ backgroundColor: rColor }} />
                        <div className="h-16 short:h-10 bg-[#0b0f17] flex items-center justify-center p-2 short:p-1">
                          {item.weaponUnlock ? (
                            <WeaponSilhouette weaponId={item.weaponUnlock.weapon} skinId={item.weaponUnlock.skin} className="w-full h-full" />
                          ) : item.outfitUnlock ? (
                            <div className="flex gap-1">
                              {[item.outfitUnlock.jacket, item.outfitUnlock.scarf, item.outfitUnlock.pants, item.outfitUnlock.boots].map((c, i) => (
                                <span key={i} className="w-6 h-6 short:w-4 short:h-4 border border-white/25 chamfer-sm" style={{ backgroundColor: c }} />
                              ))}
                            </div>
                          ) : item.bonusGold ? (
                            <div className="flex items-center gap-1 text-[#f5c400] font-black text-sm short:text-xs tabular-nums font-mono">
                              <Coins className="w-4 h-4 short:w-3.5 short:h-3.5" /><span>+{item.bonusGold.toLocaleString('en-US')}</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 text-[#c084fc] font-black text-sm short:text-xs tabular-nums font-mono">
                              <Gem className="w-4 h-4 short:w-3.5 short:h-3.5" /><span>+{item.bonusRuby}</span>
                            </div>
                          )}
                        </div>
                        <div className="p-2 short:px-2 short:py-1">
                          <div className="text-[9px] short:text-[8px] font-black tracking-wide leading-none" style={{ color: rColor }}>
                            {rarityLabel[item.rarity]}
                          </div>
                          <div className="text-[11px] short:text-[10px] font-black text-white truncate mt-0.5">{item.name}</div>
                          <div className="text-[10px] text-white/60 mt-0.5 line-clamp-1 short:hidden">{item.description}</div>
                        </div>
                      </div>
                      <div className="p-2 pt-0 short:px-1.5 short:pb-1.5">
                        <button
                          disabled={owned}
                          onClick={() => onBuyShopItem(item)}
                          className={`h-7 short:h-6 w-full font-black text-[10.5px] short:text-[9.5px] flex items-center justify-center gap-1 chamfer-sm transition-colors ${
                            owned
                              ? 'bg-white/10 text-white/45 cursor-not-allowed'
                              : item.priceGold
                                ? 'bg-[#f5c400] hover:bg-[#ffd426] text-[#0c0e13]'
                                : 'bg-[#7c3aed] hover:bg-[#8b5cf6] text-white'
                          }`}
                        >
                          {owned ? (
                            <><Check className="w-3 h-3" /><span>{isId ? 'DIMILIKI' : 'OWNED'}</span></>
                          ) : item.priceGold ? (
                            <><Coins className="w-3 h-3" /><span>{item.priceGold.toLocaleString('en-US')} G</span></>
                          ) : (
                            <><Gem className="w-3 h-3" /><span>{item.priceRuby} R</span></>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== LUCK ROYALE HUB ==================== */}
      {activeModal === 'luckRoyale' && (
        <div className="w-full max-w-4xl short:max-w-[90vw] max-h-[94dvh] tac-panel-accent flex flex-col shadow-2xl overflow-hidden">
          <div className="px-3 sm:px-5 py-2.5 short:py-1.5 short:px-3 bg-[#0a0d13] border-b border-white/12 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 short:w-3.5 short:h-3.5 text-[#f5c400]" />
              <h3 className="text-lg sm:text-xl short:text-sm font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
                {t.luckRoyale}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-3 text-xs short:text-[10px] font-bold tabular-nums font-mono">
                <span className="flex items-center gap-1"><Coins className="w-3.5 h-3.5 short:w-3 short:h-3 text-[#f5c400]" />{profile.gold.toLocaleString('en-US')}</span>
                <span className="flex items-center gap-1"><Gem className="w-3.5 h-3.5 short:w-3 short:h-3 text-[#c084fc]" />{profile.ruby.toLocaleString('en-US')}</span>
              </div>
              <button
                onClick={() => setShowOdds((v) => !v)}
                className="h-7 short:h-6 px-2.5 tac-card text-[10px] short:text-[9px] font-black flex items-center gap-1 whitespace-nowrap"
              >
                <Percent className="w-3 h-3" />
                <span>{isId ? 'PELUANG' : 'ODDS'}</span>
              </button>
              <button disabled={spinning} onClick={onClose} aria-label={t.close} className="w-7 h-7 short:w-6 short:h-6 flex items-center justify-center text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-[190px_1fr] short:grid-cols-[142px_1fr]">
            <div className="flex md:flex-col short:flex-col gap-1.5 short:gap-1 p-2.5 short:p-1.5 bg-[#0a0d13] border-b md:border-b-0 md:border-r short:border-b-0 short:border-r border-white/10 overflow-x-auto">
              {(['gold', 'diamond', 'weapon'] as RoyaleBannerId[]).map((bId) => {
                const b = ROYALE_BANNERS[bId];
                const active = royaleBanner === bId;
                return (
                  <button
                    key={bId}
                    disabled={spinning}
                    onClick={() => {
                      audio.click();
                      setRoyaleBanner(bId);
                      setSpinResults(null);
                    }}
                    className={`shrink-0 md:w-full short:w-full p-2.5 short:p-1.5 text-left tac-card ${
                      active ? 'border-white/50 bg-[#181e2c]' : ''
                    }`}
                  >
                    <div className="text-[11px] short:text-[9.5px] font-black italic whitespace-nowrap" style={{ color: b.accent, fontFamily: 'var(--font-tech)' }}>
                      {b.title}
                    </div>
                    <div className="text-[9.5px] short:text-[8.5px] text-white/55 tabular-nums font-mono mt-0.5 whitespace-nowrap">
                      {b.costSingle} {b.currency === 'gold' ? 'G' : 'R'} / spin
                    </div>
                  </button>
                );
              })}

              <div className="hidden md:block short:block mt-auto p-2.5 short:p-1.5 tac-card">
                <div className="flex justify-between text-[9.5px] short:text-[8.5px] font-bold mb-1 tabular-nums">
                  <span className="text-white/65">{isId ? 'Pity Epik+' : 'Epic+ Pity'}</span>
                  <span style={{ color: activeBannerDef.accent }}>{currentPity}/20</span>
                </div>
                <div className="h-1.5 short:h-1 bg-white/12 overflow-hidden">
                  <div className="h-full transition-all duration-300" style={{ width: `${(currentPity / 20) * 100}%`, backgroundColor: activeBannerDef.accent }} />
                </div>
                <p className="text-[9px] text-white/45 mt-1 leading-snug short:hidden">
                  {isId ? 'Dijamin Epik/Legendaris di putaran ke-20.' : 'Guaranteed Epic+ reward at 20 spins.'}
                </p>
              </div>
            </div>

            <div className="p-3 sm:p-4 short:p-2 flex flex-col items-center justify-between gap-2.5 short:gap-1.5">
              <div className="w-full text-center">
                <h4 className="text-lg sm:text-xl short:text-xs font-black italic tracking-wide" style={{ color: activeBannerDef.accent, fontFamily: 'var(--font-tech)' }}>
                  {activeBannerDef.title}
                </h4>
                <p className="text-[10.5px] text-white/60 short:hidden">{activeBannerDef.subtitle}</p>
              </div>

              <div className="w-full flex flex-col short:flex-row items-center justify-center gap-2.5 short:gap-3">
                {showOdds ? (
                  <div className="w-full max-w-md tac-card p-3 short:p-2 space-y-1.5 max-h-[210px] short:max-h-[145px] overflow-y-auto">
                    <div className="text-[11px] short:text-[10px] font-black text-white mb-1">{isId ? 'Transparansi Peluang' : 'Drop Rate Transparency'}</div>
                    {activeBannerDef.prizes.map((p) => (
                      <div key={p.id} className="flex items-center justify-between text-[11px] short:text-[9.5px] py-0.5 border-b border-white/8 last:border-b-0">
                        <span className="flex items-center gap-2">
                          <span className="w-2 h-2 shrink-0" style={{ backgroundColor: RARITY_COLOR[p.rarity] }} />
                          <span className="text-white/90 font-semibold">{p.label}</span>
                        </span>
                        <span className="font-mono tabular-nums text-white/65">{((p.weight / totalBannerWeight) * 100).toFixed(1)}%</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="relative w-44 h-44 sm:w-56 sm:h-56 short:w-32 short:h-32 shrink-0">
                    <div
                      className="absolute -top-2 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[9px] border-r-[9px] border-t-[15px] border-l-transparent border-r-transparent"
                      style={{ borderTopColor: activeBannerDef.accent }}
                    />
                    <div
                      className="w-full h-full rounded-full border-4 overflow-hidden shadow-2xl"
                      style={{
                        borderColor: activeBannerDef.accent,
                        transform: `rotate(${wheelRot}deg)`,
                        transition: spinning ? 'transform 2.1s cubic-bezier(0.14, 0.85, 0.2, 1)' : 'none',
                      }}
                    >
                      <svg viewBox="-100 -100 200 200" className="w-full h-full">
                        {activeBannerDef.prizes.map((p, i) => {
                          const seg = 360 / activeBannerDef.prizes.length;
                          const a1 = ((i * seg - 90) * Math.PI) / 180;
                          const a2 = (((i + 1) * seg - 90) * Math.PI) / 180;
                          const am = (((i + 0.5) * seg - 90) * Math.PI) / 180;
                          const x1 = 100 * Math.cos(a1);
                          const y1 = 100 * Math.sin(a1);
                          const x2 = 100 * Math.cos(a2);
                          const y2 = 100 * Math.sin(a2);
                          return (
                            <g key={p.id}>
                              <path
                                d={`M0,0 L${x1.toFixed(1)},${y1.toFixed(1)} A100,100 0 0,1 ${x2.toFixed(1)},${y2.toFixed(1)} Z`}
                                fill={p.color}
                                stroke="#090c12"
                                strokeWidth="1.5"
                              />
                              <text
                                x={(64 * Math.cos(am)).toFixed(1)}
                                y={(64 * Math.sin(am)).toFixed(1)}
                                textAnchor="middle"
                                dominantBaseline="middle"
                                transform={`rotate(${(i + 0.5) * seg} ${(64 * Math.cos(am)).toFixed(1)} ${(64 * Math.sin(am)).toFixed(1)})`}
                                className="fill-white text-[9.5px] font-black"
                              >
                                {p.shortLabel}
                              </text>
                            </g>
                          );
                        })}
                        <circle r="14" fill={activeBannerDef.accent} stroke="#090c12" strokeWidth="2.5" />
                      </svg>
                    </div>
                  </div>
                )}

                {spinResults && (
                  <div className="w-full max-w-lg short:max-w-[260px] tac-card border-[#f5c400]/55 p-2">
                    <div className="text-[10px] font-black text-[#f5c400] mb-1 text-center">
                      {spinResults.length > 1 ? (isId ? 'HASIL 10x PUTARAN' : '10x SPIN RESULTS') : (isId ? 'HADIAH DIDAPAT' : 'REWARD OBTAINED')}
                    </div>
                    <div className={`grid gap-1 ${spinResults.length > 1 ? 'grid-cols-5' : 'grid-cols-1 max-w-[160px] mx-auto'}`}>
                      {spinResults.map((pr, idx) => (
                        <div key={idx} className="p-1.5 bg-[#111520] border text-center chamfer-sm" style={{ borderColor: RARITY_COLOR[pr.rarity] }}>
                          <div className="text-[9.5px] font-black truncate" style={{ color: RARITY_COLOR[pr.rarity] }}>{pr.shortLabel}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="w-full max-w-md grid grid-cols-2 gap-2">
                <button
                  disabled={spinning}
                  onClick={() => triggerRoyaleSpin(1)}
                  className="h-9 short:h-8 font-black text-xs chamfer-sm flex items-center justify-center gap-1.5 disabled:opacity-50"
                  style={{
                    backgroundColor: activeBannerDef.currency === 'gold' ? '#f5c400' : '#7c3aed',
                    color: activeBannerDef.currency === 'gold' ? '#0c0e13' : '#fff',
                  }}
                >
                  {activeBannerDef.currency === 'gold' ? <Coins className="w-3.5 h-3.5" /> : <Gem className="w-3.5 h-3.5" />}
                  <span>1x · {activeBannerDef.costSingle}</span>
                </button>
                <button
                  disabled={spinning}
                  onClick={() => triggerRoyaleSpin(10)}
                  className="h-9 short:h-8 tac-btn-danger text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#f5c400]" />
                  <span>10x · {activeBannerDef.costTen}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MISSIONS & STRIKE PASS ==================== */}
      {activeModal === 'misi' && (
        <div className="w-full max-w-3xl short:max-w-[90vw] max-h-[94dvh] tac-panel-accent flex flex-col shadow-2xl overflow-hidden">
          <div className="px-3 sm:px-5 py-2.5 short:py-1.5 short:px-3 bg-[#0a0d13] border-b border-white/12 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ListChecks className="w-4 h-4 sm:w-5 sm:h-5 short:w-3.5 short:h-3.5 text-[#f5c400]" />
              <h3 className="text-lg sm:text-xl short:text-sm font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
                {isId ? 'MISI & STRIKE PASS' : 'MISSIONS & STRIKE PASS'}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {misiTab === 'daily' && dailyClaimable.length > 0 && (
                <button
                  onClick={() =>
                    onClaimAllMissions(
                      dailyClaimable.map((m) => ({ id: m.id, gold: m.rewardGold, ruby: m.rewardRuby, exp: m.rewardExp })),
                    )
                  }
                  className="h-7 short:h-6 px-3 short:px-2.5 tac-btn-primary text-[10px] short:text-[9px]"
                >
                  {t.claimAll} ({dailyClaimable.length})
                </button>
              )}
              <button onClick={onClose} aria-label={t.close} className="w-7 h-7 short:w-6 short:h-6 flex items-center justify-center text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
          </div>

          <div className="px-3 sm:px-5 py-2 short:py-1 short:px-3 bg-[#0c1017] border-b border-white/10 flex gap-1.5 overflow-x-auto">
            {([
              ['daily', isId ? 'HARIAN' : 'DAILY'],
              ['career', isId ? 'KARIER' : 'CAREER'],
              ['pass', 'STRIKE PASS'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  audio.click();
                  setMisiTab(id);
                }}
                className={`px-3.5 h-7 short:h-6 short:px-2.5 text-[10.5px] short:text-[9.5px] font-black whitespace-nowrap chamfer-sm ${
                  misiTab === id ? 'bg-[#f5c400] text-[#0c0e13]' : 'bg-white/6 text-white/70 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 sm:p-4 short:p-2 space-y-2 short:space-y-1.5">
            {misiTab === 'daily' && (
              <div className="grid grid-cols-1 short:grid-cols-2 gap-2 short:gap-1.5">
                {DAILY_MISSIONS.map((m) => {
                  const rawVal = m.progressKey === 'loginDone' ? (profile.missionProgress.loginDone ? 1 : 0) : profile.missionProgress[m.progressKey];
                  const pct = Math.min(100, Math.round((rawVal / m.goal) * 100));
                  const done = rawVal >= m.goal;
                  const claimed = profile.claimedMissions.includes(m.id);
                  return (
                    <div key={m.id} className="p-3 short:p-2 tac-card flex items-center justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm short:text-[11px] font-black text-white truncate">{m.title}</span>
                          <span className="text-[10.5px] short:text-[9px] font-mono tabular-nums text-white/55">{Math.min(rawVal, m.goal)}/{m.goal}</span>
                        </div>
                        <div className="text-[10.5px] text-white/60 short:hidden">{m.description}</div>
                        <div className="h-1.5 short:h-1 bg-white/10 mt-1.5 short:mt-1 overflow-hidden">
                          <div className="h-full bg-[#f5c400]" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="text-[10px] short:text-[8.5px] font-bold text-[#f5c400] font-mono tabular-nums mt-1 short:mt-0.5">
                          +{m.rewardGold}G · +{m.rewardRuby}R · +{m.rewardExp} XP
                        </div>
                      </div>
                      <button
                        disabled={!done || claimed}
                        onClick={() => onClaimMission(m.id, m.rewardGold, m.rewardRuby, m.rewardExp)}
                        className={`h-8 short:h-6 px-3.5 short:px-2.5 text-[10.5px] short:text-[9px] font-black shrink-0 chamfer-sm ${
                          claimed ? 'bg-white/8 text-white/40' : done ? 'bg-[#f5c400] text-[#0c0e13]' : 'bg-white/10 text-white/45'
                        }`}
                      >
                        {claimed ? t.claimed : t.claim}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {misiTab === 'career' && (
              <div className="grid grid-cols-1 short:grid-cols-2 gap-2 short:gap-1.5">
                {CAREER_MISSIONS.map((m) => {
                  const rawVal = m.statKey === 'unlockedSkins' ? profile.unlockedSkins.length : profile[m.statKey];
                  const pct = Math.min(100, Math.round((rawVal / m.goal) * 100));
                  const done = rawVal >= m.goal;
                  const claimed = profile.claimedMissions.includes(m.id);
                  return (
                    <div key={m.id} className="p-3 short:p-2 tac-card flex items-center justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm short:text-[11px] font-black text-white truncate">{m.title}</span>
                          <span className="text-[10.5px] short:text-[9px] font-mono tabular-nums text-white/55">{Math.min(rawVal, m.goal)}/{m.goal}</span>
                        </div>
                        <div className="h-1.5 short:h-1 bg-white/10 mt-1.5 short:mt-1 overflow-hidden">
                          <div className="h-full bg-[#38bdf8]" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="text-[10px] short:text-[8.5px] font-bold text-[#38bdf8] font-mono tabular-nums mt-1 short:mt-0.5">
                          +{m.rewardGold}G · +{m.rewardRuby}R · +{m.rewardExp} XP
                        </div>
                      </div>
                      <button
                        disabled={!done || claimed}
                        onClick={() => onClaimMission(m.id, m.rewardGold, m.rewardRuby, m.rewardExp)}
                        className={`h-8 short:h-6 px-3.5 short:px-2.5 text-[10.5px] short:text-[9px] font-black shrink-0 chamfer-sm ${
                          claimed ? 'bg-white/8 text-white/40' : done ? 'bg-[#38bdf8] text-[#0c0e13]' : 'bg-white/10 text-white/45'
                        }`}
                      >
                        {claimed ? t.claimed : t.claim}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {misiTab === 'pass' && (
              <div className="space-y-2 short:space-y-1.5">
                <div className="p-3 short:px-3 short:py-1.5 tac-card tac-rail-gold flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] short:text-[8.5px] font-black text-[#f5c400]">{isId ? 'MUSIM 1 · STRIKE PASS' : 'SEASON 1 · STRIKE PASS'}</div>
                    <div className="text-base short:text-xs font-black italic text-white" style={{ fontFamily: 'var(--font-tech)' }}>
                      {isId ? `Level Akun: Lv.${profile.level}` : `Account Level: Lv.${profile.level}`}
                    </div>
                  </div>
                  <Star className="w-7 h-7 short:w-5 short:h-5 text-[#f5c400] shrink-0" fill="#f5c400" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 short:grid-cols-3 gap-2 short:gap-1.5">
                  {STRIKE_PASS_TIERS.map((tier) => {
                    const unlocked = profile.level >= tier.level;
                    const claimed = profile.claimedMissions.includes(tier.id);
                    return (
                      <div key={tier.id} className={`p-3 short:p-2 tac-card flex items-center justify-between gap-2 ${unlocked && !claimed ? 'border-[#f5c400]/65' : ''}`}>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs short:text-[10px] font-mono font-bold text-[#f5c400]">Lv.{tier.level}</span>
                            <span className="text-xs short:text-[10px] font-black text-white truncate">{tier.label}</span>
                          </div>
                          <div className="text-[10px] short:text-[8.5px] text-white/65 font-mono mt-0.5">+{tier.rewardGold}G · +{tier.rewardRuby}R</div>
                        </div>
                        <button
                          disabled={!unlocked || claimed}
                          onClick={() => onClaimMission(tier.id, tier.rewardGold, tier.rewardRuby, 0)}
                          className={`h-7 short:h-6 px-3 short:px-2 text-[10px] short:text-[8.5px] font-black chamfer-sm shrink-0 ${
                            claimed ? 'bg-white/10 text-white/40' : unlocked ? 'bg-[#f5c400] text-[#0c0e13]' : 'bg-white/10 text-white/40'
                          }`}
                        >
                          {claimed ? 'OK' : unlocked ? t.claim : (isId ? 'KUNCI' : 'LOCK')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== EVENT CENTER ==================== */}
      {activeModal === 'event' && (
        <div className="w-full max-w-3xl short:max-w-[90vw] max-h-[94dvh] tac-panel-accent flex flex-col shadow-2xl overflow-hidden">
          <div className="px-3 sm:px-5 py-2.5 short:py-1.5 short:px-3 bg-[#0a0d13] border-b border-white/12 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 sm:w-5 sm:h-5 short:w-3.5 short:h-3.5 text-[#e0202a]" />
              <h3 className="text-lg sm:text-xl short:text-sm font-black italic text-white" style={{ fontFamily: 'var(--font-tech)' }}>
                {isId ? 'PUSAT EVENT' : 'EVENT CENTER'}
              </h3>
            </div>
            <button onClick={onClose} aria-label={t.close} className="w-7 h-7 short:w-6 short:h-6 flex items-center justify-center text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
          </div>

          <div className="px-3 sm:px-5 py-2 short:py-1 short:px-3 bg-[#0c1017] border-b border-white/10 flex gap-1.5 overflow-x-auto">
            {([
              ['login', isId ? 'LOGIN 7 HARI' : '7-DAY LOGIN'],
              ['launch', isId ? 'PELUNCURAN' : 'LAUNCH BONUS'],
              ['ranked', isId ? 'PUSH RANKED' : 'RANKED CLIMB'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  audio.click();
                  setEventTab(id);
                }}
                className={`px-3.5 h-7 short:h-6 short:px-2.5 text-[10.5px] short:text-[9.5px] font-black whitespace-nowrap chamfer-sm ${
                  eventTab === id ? 'bg-[#e0202a] text-white' : 'bg-white/6 text-white/70 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 sm:p-4 short:p-2">
            {eventTab === 'login' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 short:grid-cols-4 gap-2 short:gap-1.5">
                {LOGIN_STREAK_REWARDS.map((d) => {
                  const claimed = profile.claimedMissions.includes(d.id);
                  const prevClaimed = d.day === 1 || profile.claimedMissions.includes(`login-d${d.day - 1}`);
                  const unlocked = d.day === 1 || (prevClaimed && profile.matches >= d.day - 1);
                  return (
                    <div key={d.id} className={`p-2.5 short:p-1.5 tac-card flex flex-col justify-between gap-2 short:gap-1 ${d.day === 7 ? 'col-span-2' : ''} ${unlocked && !claimed ? 'border-[#f5c400]' : ''}`}>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] short:text-[9.5px] font-black text-[#f5c400]">{d.label}</span>
                        <Gift className="w-3.5 h-3.5 short:w-3 short:h-3 text-white/60" />
                      </div>
                      <div className="text-[11px] short:text-[9.5px] font-mono font-bold tabular-nums text-white leading-tight">
                        <span>+{d.gold.toLocaleString('en-US')} G</span>
                        <span className="text-[#c084fc] ml-1.5 short:ml-1">+{d.ruby} R</span>
                      </div>
                      <button
                        disabled={claimed || !unlocked}
                        onClick={() => onClaimMission(d.id, d.gold, d.ruby, d.exp)}
                        className={`h-7 short:h-6 w-full text-[10px] short:text-[9px] font-black chamfer-sm ${
                          claimed ? 'bg-white/10 text-white/40' : unlocked ? 'bg-[#f5c400] text-[#0c0e13]' : 'bg-white/10 text-white/45'
                        }`}
                      >
                        {claimed ? t.claimed : unlocked ? t.claim : `${d.day - 1} ${isId ? 'LAGA' : 'MATCH'}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {eventTab === 'launch' && (
              <div className="p-5 short:p-3 tac-card border-[#e0202a]/55 bg-gradient-to-br from-[#291115] to-[#111620] text-center">
                <Flame className="w-10 h-10 short:w-7 short:h-7 text-[#f5c400] mx-auto mb-1.5" fill="#e0202a" />
                <h4 className="text-xl sm:text-2xl short:text-base font-black italic text-white mb-1" style={{ fontFamily: 'var(--font-tech)' }}>
                  STRIKEPOINT LAUNCH
                </h4>
                <p className="text-xs text-white/70 max-w-md mx-auto mb-3 short:hidden">
                  {isId
                    ? 'Rayakan peluncuran Solara Island, Red Canyon, 4v4 Clash Squad, dan duel Iron Cage!'
                    : 'Celebrate the launch of Solara Island, Red Canyon, 4v4 Clash Squad, and Iron Cage 1v1!'}
                </p>
                <div className="flex justify-center gap-5 mb-4 short:mb-2.5 text-sm short:text-xs font-black font-mono tabular-nums">
                  <span className="flex items-center gap-1.5 text-[#f5c400]"><Coins className="w-4 h-4 short:w-3.5 short:h-3.5" />+1,000 G</span>
                  <span className="flex items-center gap-1.5 text-[#c084fc]"><Gem className="w-4 h-4 short:w-3.5 short:h-3.5" />+50 R</span>
                </div>
                <button
                  disabled={profile.claimedMissions.includes('event-launch-3d')}
                  onClick={onClaimEvent}
                  className="h-10 short:h-8 px-8 tac-btn-danger disabled:opacity-45 text-xs short:text-[10.5px]"
                >
                  {profile.claimedMissions.includes('event-launch-3d') ? t.claimed : t.claim}
                </button>
              </div>
            )}

            {eventTab === 'ranked' && (
              <div className="grid grid-cols-1 short:grid-cols-3 gap-2 short:gap-1.5">
                {[
                  { id: 'ev-rk-silver', title: isId ? 'Capai Silver (400 RP)' : 'Reach Silver (400 RP)', goal: 400, gold: 800, ruby: 20 },
                  { id: 'ev-rk-gold', title: isId ? 'Capai Gold (900 RP)' : 'Reach Gold (900 RP)', goal: 900, gold: 1500, ruby: 40 },
                  { id: 'ev-rk-plat', title: isId ? 'Capai Platinum (1,400 RP)' : 'Reach Platinum (1,400 RP)', goal: 1400, gold: 2500, ruby: 75 },
                ].map((ev) => {
                  const ok = profile.rankPoints >= ev.goal;
                  const claimed = profile.claimedMissions.includes(ev.id);
                  return (
                    <div key={ev.id} className="p-3 short:p-2 tac-card flex short:flex-col items-center short:items-stretch justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm short:text-[10.5px] font-black text-white truncate">{ev.title}</div>
                        <div className="text-[11px] short:text-[9px] text-[#f5c400] font-mono tabular-nums mt-0.5">
                          +{ev.gold.toLocaleString('en-US')} G · +{ev.ruby} R
                        </div>
                        <div className="text-[9.5px] short:text-[8.5px] text-white/50 font-mono">
                          {Math.min(profile.rankPoints, ev.goal)}/{ev.goal} RP
                        </div>
                      </div>
                      <button
                        disabled={!ok || claimed}
                        onClick={() => onClaimMission(ev.id, ev.gold, ev.ruby, 120)}
                        className={`h-8 short:h-6 px-3.5 short:px-2 text-[10.5px] short:text-[9px] font-black chamfer-sm shrink-0 ${
                          claimed ? 'bg-white/10 text-white/40' : ok ? 'bg-[#f5c400] text-[#0c0e13]' : 'bg-white/10 text-white/45'
                        }`}
                      >
                        {claimed ? t.claimed : ok ? t.claim : (isId ? 'BELUM' : 'LOCK')}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TOP-UP ==================== */}
      {activeModal === 'topup' && (
        <div className="w-full max-w-sm tac-panel-accent p-4 sm:p-5 text-center shadow-2xl">
          <h3 className="text-lg font-black italic text-[#f5c400] mb-1" style={{ fontFamily: 'var(--font-tech)' }}>
            {isId ? 'SUPLAI SALDO' : 'SUPPLY DROP'}
          </h3>
          <p className="text-[11px] text-white/60 mb-3.5">
            {isId ? 'Paket suplai gratis untuk uji coba Armory & Luck Royale' : 'Free supply grant for testing Armory & Luck Royale'}
          </p>
          <div className="space-y-2 mb-3">
            <button
              onClick={() => {
                onAddCurrency(5000, 0);
                onClose();
              }}
              className="w-full h-10 tac-btn-primary text-xs flex items-center justify-center gap-2"
            >
              <Coins className="w-4 h-4" /><span>+5,000 GOLD</span>
            </button>
            <button
              onClick={() => {
                onAddCurrency(0, 200);
                onClose();
              }}
              className="w-full h-10 bg-[#7c3aed] hover:bg-[#8b5cf6] chamfer-sm text-white font-black text-xs flex items-center justify-center gap-2"
            >
              <Gem className="w-4 h-4" /><span>+200 RUBY</span>
            </button>
          </div>
          <button onClick={onClose} className="text-xs text-white/65 hover:text-white py-1">{t.cancel}</button>
        </div>
      )}

      {/* ==================== AVATAR ==================== */}
      {activeModal === 'avatar' && (
        <div className="w-full max-w-sm tac-panel-accent p-4 sm:p-5 shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
              {isId ? 'FOTO PROFIL' : 'SELECT AVATAR'}
            </h3>
            <button onClick={onClose} aria-label={t.close} className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-4 gap-2 mb-3.5">
            {AVATARS.map((a) => (
              <button
                key={a.id}
                onClick={() => {
                  audio.click();
                  onSetAvatar(a.id);
                }}
                className={`aspect-square border-2 chamfer-sm overflow-hidden ${
                  profile.avatar === a.id ? 'border-[#f5c400]' : 'border-white/15 hover:border-white/40'
                }`}
              >
                <AvatarGlyph avatar={a.id} look={profile.look} />
              </button>
            ))}
          </div>
          <button onClick={onClose} className="w-full h-9 tac-btn-primary text-xs">{t.done}</button>
        </div>
      )}

      {/* ==================== OPERATORS ==================== */}
      {activeModal === 'operators' && (
        <div className="w-full max-w-2xl short:max-w-[90vw] max-h-[94dvh] tac-panel-accent flex flex-col shadow-2xl overflow-hidden">
          <div className="px-4 py-3 short:py-1.5 short:px-3 bg-[#0a0d13] border-b border-white/12 flex items-center justify-between">
            <div>
              <h3 className="text-lg short:text-sm font-black italic text-[#f5c400] flex items-center gap-2" style={{ fontFamily: 'var(--font-tech)' }}>
                <Zap className="w-4 h-4 short:w-3.5 short:h-3.5" />
                <span>{isId ? 'OPERATOR & SKILL AKTIF' : 'OPERATORS & SKILLS'}</span>
              </h3>
              <p className="text-[10.5px] text-white/60 short:hidden">
                {isId ? 'Tekan V atau tombol Skill di arena untuk mengaktifkan' : 'Press V or tap the Skill button in match to activate'}
              </p>
            </div>
            <button onClick={onClose} aria-label={t.close} className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 short:p-2 grid grid-cols-1 sm:grid-cols-2 short:grid-cols-4 gap-2.5 short:gap-1.5">
            {OPERATORS.map((op) => {
              const active = (profile.operatorSkill || 'kira') === op.id;
              return (
                <div key={op.id} className={`p-3 short:p-2 tac-card flex flex-col justify-between gap-2 short:gap-1.5 ${active ? 'border-[#f5c400] bg-[#1a1812]' : ''}`}>
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm sm:text-base short:text-xs font-black italic" style={{ color: op.color, fontFamily: 'var(--font-tech)' }}>{op.name}</span>
                      <span className="text-[9.5px] short:text-[8px] font-mono text-white/55">{op.cooldownSec}s</span>
                    </div>
                    <div className="text-xs short:text-[10px] font-bold text-white mt-0.5 truncate">{op.skillName}</div>
                    <p className="text-[10.5px] short:text-[9px] text-white/65 mt-0.5 line-clamp-2">{op.description}</p>
                    <p className="text-[10px] short:text-[8.5px] text-[#f5c400]/90 mt-1 line-clamp-1">{op.passive}</p>
                  </div>
                  <button
                    onClick={() => {
                      audio.click(820);
                      onSelectOperator(op.id);
                    }}
                    className={`h-8 short:h-6 w-full font-black text-[11px] short:text-[9px] chamfer-sm ${
                      active ? 'bg-[#f5c400] text-[#0c0e13]' : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    {active ? t.equipped : `${t.select} ${op.name.toUpperCase()}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== SETTINGS ==================== */}
      {activeModal === 'settings' && (
        <div className="w-full max-w-md short:max-w-xl tac-panel-accent p-4 sm:p-5 short:p-3 shadow-2xl max-h-[94dvh] overflow-y-auto">
          <div className="flex items-center justify-between mb-3 short:mb-2">
            <h3 className="text-lg short:text-base font-black italic tracking-widest text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
              {t.settings}
            </h3>
            <button onClick={onClose} aria-label={t.close} className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-2.5 text-xs mb-3.5">
            <div className="flex items-center justify-between gap-2 px-3 py-2 tac-card">
              <div className="flex items-center gap-2 text-white/80 font-bold">
                <Globe className="w-4 h-4 text-[#f5c400]" />
                <span>{t.language}</span>
              </div>
              <div className="flex gap-1">
                {([['en', 'ENGLISH'], ['id', 'INDONESIA']] as const).map(([code, label]) => (
                  <button
                    key={code}
                    onClick={() => {
                      audio.click();
                      onUpdateSettings({ language: code });
                    }}
                    className={`px-2.5 py-1 text-[10px] font-black tracking-wider chamfer-sm ${
                      lang === code ? 'bg-[#f5c400] text-[#0c0e13]' : 'bg-white/10 text-white/65 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <button onClick={onToggleSound} className="w-full h-9 tac-card hover:border-[#f5c400] font-bold flex items-center justify-center gap-2">
              {soundOn ? <Volume2 className="w-4 h-4 text-[#f5c400]" /> : <VolumeX className="w-4 h-4 text-white/50" />}
              <span>{t.audio}: {soundOn ? t.on : t.off}</span>
            </button>

            <div>
              <div className="text-white/70 mb-1">{t.graphics}</div>
              <div className="grid grid-cols-4 gap-1.5">
                {([
                  ['low', t.smooth],
                  ['medium', t.standard],
                  ['high', t.ultra],
                  ['max', t.max],
                ] as const).map(([g, label]) => (
                  <button
                    key={g}
                    onClick={() => onUpdateSettings({ graphics: g })}
                    className={`h-8 text-[10px] font-black border chamfer-sm ${
                      settings.graphics === g ? 'bg-[#f5c400] text-[#0c0e13] border-[#f5c400]' : 'bg-[#121620] text-white/70 border-white/15'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-white/70 mb-1">{t.refreshRate}</div>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  ['normal', t.normal60],
                  ['high', t.high120],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    onClick={() => onUpdateSettings({ highFps: mode })}
                    className={`h-8 text-[10px] font-black border chamfer-sm ${
                      settings.highFps === mode ? 'bg-[#22c55e] text-[#0b0e14] border-[#22c55e]' : 'bg-[#121620] text-white/70 border-white/15'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center justify-between px-3 py-1.5 tac-card">
                <span className="text-white/75 text-[11px]">{t.shadows}</span>
                <button
                  onClick={() => onUpdateSettings({ shadows: !settings.shadows })}
                  className={`px-2 py-0.5 text-[10px] font-black chamfer-sm ${settings.shadows ? 'bg-[#f5c400] text-[#111]' : 'bg-white/10 text-white/55'}`}
                >
                  {settings.shadows ? t.on : t.off}
                </button>
              </div>
              <div className="flex items-center justify-between px-3 py-1.5 tac-card">
                <span className="text-white/75 text-[11px]">{t.autoBoost}</span>
                <button
                  onClick={() => onUpdateSettings({ autoResolution: !settings.autoResolution })}
                  className={`px-2 py-0.5 text-[10px] font-black chamfer-sm ${settings.autoResolution ? 'bg-[#22c55e] text-[#111]' : 'bg-white/10 text-white/55'}`}
                >
                  {settings.autoResolution ? t.on : t.off}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 short:grid-cols-3 gap-2">
              <label className="block">
                <div className="flex justify-between mb-0.5">
                  <span className="text-white/70">{t.lookSensitivity}</span>
                  <span className="font-mono tabular-nums text-[#f5c400]">{settings.sensitivity.toFixed(1)}x</span>
                </div>
                <input type="range" min={0.4} max={2.4} step={0.1} value={settings.sensitivity} onChange={(e) => onUpdateSettings({ sensitivity: Number(e.target.value) })} className="w-full accent-[#f5c400]" />
              </label>
              <label className="block">
                <div className="flex justify-between mb-0.5">
                  <span className="text-white/70">{t.adsSensitivity}</span>
                  <span className="font-mono tabular-nums text-[#f5c400]">{settings.adsSensitivity.toFixed(1)}x</span>
                </div>
                <input type="range" min={0.3} max={2.0} step={0.1} value={settings.adsSensitivity} onChange={(e) => onUpdateSettings({ adsSensitivity: Number(e.target.value) })} className="w-full accent-[#f5c400]" />
              </label>
              <label className="block">
                <div className="flex justify-between mb-0.5">
                  <span className="text-white/70">{t.sfxVolume}</span>
                  <span className="font-mono tabular-nums text-[#f5c400]">{Math.round(settings.sfxVolume * 100)}%</span>
                </div>
                <input type="range" min={0} max={1} step={0.05} value={settings.sfxVolume} onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })} className="w-full accent-[#f5c400]" />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-white/70">{t.crosshairColor}</span>
              <div className="flex gap-2">
                {(['#ffffff', '#22c55e', '#f5c400', '#38bdf8', '#ff3b3b'] as const).map((c) => (
                  <button
                    key={c}
                    onClick={() => onUpdateSettings({ crosshairColor: c })}
                    className={`w-6 h-6 rounded-full border-2 ${settings.crosshairColor === c ? 'border-[#f5c400] scale-110' : 'border-white/25'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            {/* Free Fire Aim Precision Mode */}
            <div className="p-2 bg-[#0e131d] border border-white/10 chamfer-sm space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold">
                <span className="text-[#fde68a] tracking-wider uppercase">
                  {lang === 'id' ? 'PRESISI BIDIK (AUTO-AIM FF)' : 'AIM PRECISION (AUTO-AIM)'}
                </span>
                <span className="text-white/45 text-[9px]">
                  {(settings.aimPrecision ?? (settings.aimAssist ? 'default' : 'full')) === 'default'
                    ? (lang === 'id' ? 'Auto-Lock + Drag Headshot' : 'Auto-Lock + Drag Headshot')
                    : (settings.aimPrecision ?? (settings.aimAssist ? 'default' : 'full')) === 'scope'
                      ? (lang === 'id' ? 'Lock saat Scope (ADS)' : 'Lock on Scope Only')
                      : (lang === 'id' ? 'Kontrol Manual Penuh' : 'Pure Manual Aim')}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'default', label: lang === 'id' ? 'DEFAULT' : 'DEFAULT' },
                    { id: 'scope', label: lang === 'id' ? 'SCOPE' : 'ON SCOPE' },
                    { id: 'full', label: lang === 'id' ? 'FULL CTRL' : 'FULL CTRL' },
                  ] as const
                ).map((m) => {
                  const cur = settings.aimPrecision ?? (settings.aimAssist ? 'default' : 'full');
                  const active = cur === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => {
                        audio.click(860);
                        onUpdateSettings({ aimPrecision: m.id, aimAssist: m.id !== 'full' });
                      }}
                      className={`h-7 text-[9.5px] font-black border chamfer-sm transition-colors ${
                        active
                          ? 'bg-[#f5c400] border-[#fde047] text-[#0c0e13]'
                          : 'bg-[#141926] border-white/15 text-white/60 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              <button onClick={() => onUpdateSettings({ autoSprint: !settings.autoSprint })} className={`h-8 text-[9.5px] font-black border chamfer-sm ${settings.autoSprint ? 'bg-[#f5c400]/20 border-[#f5c400] text-[#fde68a]' : 'bg-[#121620] border-white/15 text-white/55'}`}>
                {t.autoSprint}: {settings.autoSprint ? t.on : t.off}
              </button>
              <button
                onClick={() => {
                  const nextShow = !settings.leftFireButton;
                  onUpdateSettings({
                    leftFireButton: nextShow,
                    hudLayout: { ...settings.hudLayout, leftFire: { ...settings.hudLayout.leftFire, hidden: !nextShow } },
                  });
                }}
                className={`h-8 text-[9.5px] font-black border chamfer-sm ${settings.leftFireButton ? 'bg-[#e0202a]/25 border-[#e0202a] text-[#fca5a5]' : 'bg-[#121620] border-white/15 text-white/55'}`}
              >
                {t.leftFire}: {settings.leftFireButton ? t.on : t.off}
              </button>
              <button onClick={() => onUpdateSettings({ autoLoot: !settings.autoLoot })} className={`h-8 text-[9.5px] font-black border chamfer-sm ${settings.autoLoot ? 'bg-[#22c55e]/20 border-[#22c55e] text-[#86efac]' : 'bg-[#121620] border-white/15 text-white/55'}`}>
                {t.autoLoot}: {settings.autoLoot ? t.on : t.off}
              </button>
              <button onClick={() => onUpdateSettings({ showFps: !settings.showFps })} className={`h-8 text-[9.5px] font-black border chamfer-sm ${settings.showFps ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#bae6fd]' : 'bg-[#121620] border-white/15 text-white/55'}`}>
                {t.showFps}: {settings.showFps ? t.on : t.off}
              </button>
            </div>

            <button
              onClick={onOpenHudEditor}
              className="w-full h-9 bg-[#141d2e] border border-[#f5c400]/80 hover:bg-[#f5c400] hover:text-[#0c0e13] text-[#f5c400] font-black flex items-center justify-center gap-2 chamfer-sm transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{t.customHud} ({t.customHudSub})</span>
            </button>
          </div>

          <div className="flex gap-2">
            {(profile.role === 'admin' || isVerifiedAdminSession() || profile.email?.toLowerCase() === 'saominaja@gmail.com') && (
              <button onClick={onOpenAdmin} className="flex-1 h-9 tac-card border-[#f5c400]/60 bg-[#f5c400]/12 hover:bg-[#f5c400]/22 text-xs font-black flex items-center justify-center gap-1.5 text-[#f5c400] transition-colors">
                <Shield className="w-3.5 h-3.5" /><span>{t.adminPanel}</span>
              </button>
            )}
            <button onClick={onLogout} className="flex-1 h-9 tac-btn-danger text-xs flex items-center justify-center gap-1.5">
              <LogOut className="w-3.5 h-3.5" /><span>{t.signOut}</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== ADMIN ==================== */}
      {activeModal === 'admin' && (
        <AdminPanelModal
          lang={lang}
          onAdminBoost={onAdminBoost}
          onAdminReset={onAdminReset}
          onClose={onClose}
        />
      )}
    </div>
  );
}

function AdminPanelModal({
  lang,
  onAdminBoost,
  onAdminReset,
  onClose,
}: {
  lang: 'en' | 'id';
  onAdminBoost: () => void;
  onAdminReset: () => void;
  onClose: () => void;
}) {
  const t = getT(lang);
  const [codeInput, setCodeInput] = useState('SP2026BONUS');
  const [goldInput, setGoldInput] = useState(1000);
  const [rubyInput, setRubyInput] = useState(50);
  const [maxUsesInput, setMaxUsesInput] = useState(100);
  const [daysInput, setDaysInput] = useState(7);
  const [codes, setCodes] = useState<RedeemCodeDoc[]>([]);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  const loadCodes = async () => {
    setRefreshing(true);
    const rows = await listAdminRedeemCodes();
    setCodes(rows);
    setRefreshing(false);
  };

  useEffect(() => {
    let active = true;
    listAdminRedeemCodes().then((rows) => {
      if (active) setCodes(rows);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      const created = await createAdminRedeemCode({
        code: codeInput,
        gold: Number(goldInput) || 0,
        ruby: Number(rubyInput) || 0,
        maxUses: Number(maxUsesInput) || 1,
        expiresInDays: Number(daysInput) || 7,
      });
      setCodes((prev) => [created, ...prev.filter((c) => c.code !== created.code)]);
      setStatus({
        text: lang === 'id' ? `Kode ${created.code} berhasil dibuat!` : `Code ${created.code} created!`,
        tone: 'ok',
      });
      audio.victory();
    } catch (err) {
      setStatus({
        text: (err as Error).message || (lang === 'id' ? 'Gagal membuat kode.' : 'Failed to create code.'),
        tone: 'err',
      });
    }
    setBusy(false);
  };

  const handleToggle = async (c: RedeemCodeDoc) => {
    setStatus(null);
    try {
      await toggleAdminRedeemCode(c.code, !c.active);
      setCodes((prev) => prev.map((x) => (x.code === c.code ? { ...x, active: !x.active } : x)));
    } catch {
      setStatus({
        text: lang === 'id' ? 'Gagal mengubah status kode.' : 'Failed to toggle code.',
        tone: 'err',
      });
    }
  };

  const handleDelete = async (c: RedeemCodeDoc) => {
    setStatus(null);
    try {
      await deleteAdminRedeemCode(c.code);
      setCodes((prev) => prev.filter((x) => x.code !== c.code));
      setStatus({
        text: lang === 'id' ? `Kode ${c.code} dihapus.` : `Code ${c.code} deleted.`,
        tone: 'ok',
      });
    } catch {
      setStatus({
        text: lang === 'id' ? 'Gagal menghapus kode.' : 'Failed to delete code.',
        tone: 'err',
      });
    }
  };

  return (
    <div className="w-full max-w-2xl short:max-w-[92vw] max-h-[88vh] tac-panel-accent p-4 short:p-2.5 flex flex-col gap-3 short:gap-2 overflow-hidden shadow-2xl">
      <div className="flex items-center justify-between border-b border-white/15 pb-2 short:pb-1">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#f5c400]" />
          <h3 className="text-lg short:text-sm font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
            {t.adminPanel}
          </h3>
        </div>
        <button onClick={onClose} aria-label={t.close} className="w-7 h-7 bg-white/10 hover:bg-white/20 flex items-center justify-center chamfer-sm">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 short:grid-cols-2 gap-3 short:gap-2 pr-1">
        <form onSubmit={handleCreate} className="tac-card p-3 short:p-2 space-y-2 short:space-y-1.5">
          <div className="text-xs short:text-[10px] font-black text-white tracking-wider">
            {lang === 'id' ? 'BUAT KODE REDEEM BARU' : 'CREATE REDEEM CODE'}
          </div>
          <input
            type="text"
            value={codeInput}
            maxLength={32}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
            placeholder="KODE_REWARD"
            className="w-full h-8 short:h-7 px-2.5 bg-[#090c12] border border-white/20 text-xs font-mono font-bold text-white chamfer-sm outline-none focus:border-[#f5c400]"
          />
          <div className="grid grid-cols-2 gap-2 short:gap-1.5">
            <label className="text-[10px] text-white/65">
              Gold
              <input
                type="number"
                min={0}
                max={50000}
                value={goldInput}
                onChange={(e) => setGoldInput(Number(e.target.value))}
                className="mt-0.5 w-full h-8 short:h-7 px-2 bg-[#090c12] border border-white/20 text-xs font-mono text-[#f5c400] chamfer-sm outline-none"
              />
            </label>
            <label className="text-[10px] text-white/65">
              Ruby
              <input
                type="number"
                min={0}
                max={5000}
                value={rubyInput}
                onChange={(e) => setRubyInput(Number(e.target.value))}
                className="mt-0.5 w-full h-8 short:h-7 px-2 bg-[#090c12] border border-white/20 text-xs font-mono text-[#c084fc] chamfer-sm outline-none"
              />
            </label>
            <label className="text-[10px] text-white/65">
              {lang === 'id' ? 'Kuota Klaim' : 'Max Uses'}
              <input
                type="number"
                min={1}
                max={100000}
                value={maxUsesInput}
                onChange={(e) => setMaxUsesInput(Number(e.target.value))}
                className="mt-0.5 w-full h-8 short:h-7 px-2 bg-[#090c12] border border-white/20 text-xs font-mono text-white chamfer-sm outline-none"
              />
            </label>
            <label className="text-[10px] text-white/65">
              {lang === 'id' ? 'Berlaku (hari)' : 'Valid (days)'}
              <input
                type="number"
                min={1}
                max={365}
                value={daysInput}
                onChange={(e) => setDaysInput(Number(e.target.value))}
                className="mt-0.5 w-full h-8 short:h-7 px-2 bg-[#090c12] border border-white/20 text-xs font-mono text-white chamfer-sm outline-none"
              />
            </label>
          </div>
          <button type="submit" disabled={busy} className="w-full h-8 short:h-7 tac-btn-primary text-xs short:text-[10.5px]">
            {busy ? (lang === 'id' ? 'MENYIMPAN...' : 'SAVING...') : (lang === 'id' ? 'TERBITKAN KODE' : 'PUBLISH CODE')}
          </button>
          {status && (
            <p className={`text-[10px] font-semibold ${status.tone === 'err' ? 'text-[#fca5a5]' : 'text-[#86efac]'}`}>
              {status.text}
            </p>
          )}

          <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-1.5">
            <button type="button" onClick={onAdminBoost} className="h-7 tac-btn-danger text-[9.5px]">MAX LV.99</button>
            <button type="button" onClick={onAdminReset} className="h-7 bg-white/10 text-white text-[9.5px] font-bold chamfer-sm">RESET BAL</button>
          </div>
        </form>

        <div className="tac-card p-3 short:p-2 flex flex-col gap-1.5 max-h-[260px] short:max-h-[210px] overflow-y-auto">
          <div className="flex items-center justify-between">
            <div className="text-xs short:text-[10px] font-black text-white tracking-wider">
              {lang === 'id' ? `KODE AKTIF (${codes.length})` : `CODES (${codes.length})`}
            </div>
            <button
              type="button"
              onClick={loadCodes}
              disabled={refreshing}
              aria-label={lang === 'id' ? 'Muat ulang kode' : 'Refresh codes'}
              className="w-6 h-6 bg-white/10 hover:bg-white/20 flex items-center justify-center chamfer-sm disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 text-white/80 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
          {codes.length === 0 ? (
            <p className="text-[10px] text-white/45 py-4 text-center">
              {lang === 'id' ? 'Belum ada kode dinamis.' : 'No dynamic codes yet.'}
            </p>
          ) : (
            codes.map((c) => {
              const expDate = c.expiresAtMs ? new Date(c.expiresAtMs) : null;
              const expLabel = expDate
                ? `${String(expDate.getDate()).padStart(2, '0')}/${String(expDate.getMonth() + 1).padStart(2, '0')}`
                : '--/--';
              const isExpired = c.expiresAtMs > 0 && c.expiresAtMs < Date.now();
              return (
                <div key={c.code} className="flex items-center justify-between gap-2 bg-[#090c12] border border-white/10 px-2 py-1.5 chamfer-sm text-[10px]">
                  <div className="min-w-0">
                    <div className={`font-mono font-bold truncate ${isExpired ? 'text-white/45 line-through' : 'text-white'}`}>
                      {c.code}
                    </div>
                    <div className="text-white/55 font-mono text-[9px] tabular-nums">
                      +{c.gold}G · +{c.ruby}R · {c.usedCount}/{c.maxUses} · {expLabel}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggle(c)}
                      className={`px-2 py-0.5 font-bold text-[9px] chamfer-sm ${
                        c.active ? 'bg-[#166534] text-[#bbf7d0]' : 'bg-[#7f1d1d] text-[#fecaca]'
                      }`}
                    >
                      {c.active ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c)}
                      aria-label={lang === 'id' ? `Hapus ${c.code}` : `Delete ${c.code}`}
                      className="w-5 h-5 bg-[#7f1d1d]/70 hover:bg-[#dc2626] text-white flex items-center justify-center chamfer-sm"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
