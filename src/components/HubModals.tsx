import { useMemo, useState } from 'react';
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

const RARITY_LABEL: Record<'common' | 'rare' | 'epic' | 'legendary', string> = {
  common: 'Umum',
  rare: 'Langka',
  epic: 'Epik',
  legendary: 'Legendaris',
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
  // Modes & Rank state
  const [modesTab, setModesTab] = useState<'modes' | 'ranks'>('modes');

  // Shop state
  const [shopCat, setShopCat] = useState<'Semua' | 'Senjata' | 'Bundle' | 'Supply'>('Semua');
  const [shopSearch, setShopSearch] = useState('');

  // Luck Royale state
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

  // Missions state
  const [misiTab, setMisiTab] = useState<'daily' | 'career' | 'pass'>('daily');

  // Event state
  const [eventTab, setEventTab] = useState<'launch' | 'login' | 'ranked'>('login');

  const rankInfo = useMemo(() => getRankInfo(profile.rankPoints), [profile.rankPoints]);

  if (!activeModal) return null;

  const activeBannerDef = ROYALE_BANNERS[royaleBanner];
  const currentPity = pityMap[royaleBanner];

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
      <div className="absolute right-3 sm:right-5 top-16 bottom-20 w-64 bg-[#0d1118]/96 border border-white/15 p-4 z-40 pointer-events-auto flex flex-col overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-black italic tracking-wider text-[#f5c400]">WARNA CEPAT</h3>
          <button onClick={onClose} aria-label="Tutup" className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
        {(['hair', 'jacket', 'scarf'] as const).map((k) => (
          <div key={k} className="mb-4">
            <div className="text-[11px] font-bold text-white/60 mb-2">
              {k === 'hair' ? 'Rambut' : k === 'jacket' ? 'Jaket' : 'Syal'}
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
        <button onClick={onClose} className="mt-auto h-9 bg-[#f5c400] hover:bg-[#ffd426] text-[#111] font-black text-xs">
          SELESAI
        </button>
      </div>
    );
  }

  // Daily claimables for "Klaim Semua"
  const dailyClaimable = DAILY_MISSIONS.filter((m) => {
    const val = m.progressKey === 'loginDone' ? (profile.missionProgress.loginDone ? 1 : 0) : profile.missionProgress[m.progressKey];
    return val >= m.goal && !profile.claimedMissions.includes(m.id);
  });

  // Filtered shop items
  const featuredItem = SHOP_ITEMS.find((i) => i.featured) || SHOP_ITEMS[0];
  const filteredShop = SHOP_ITEMS.filter((item) => {
    if (shopCat !== 'Semua' && item.category !== shopCat) return false;
    if (shopSearch.trim() && !item.name.toLowerCase().includes(shopSearch.trim().toLowerCase())) return false;
    return true;
  });

  const totalBannerWeight = activeBannerDef.prizes.reduce((acc, p) => acc + p.weight, 0);

  return (
    <div
      className="absolute inset-0 z-40 bg-black/78 flex items-center justify-center p-2 sm:p-4 short:p-1.5 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !spinning) onClose();
      }}
    >
      {/* ==================== MODES & RANKED LADDER ==================== */}
      {activeModal === 'modes' && (
        <div className="w-full max-w-4xl max-h-[92dvh] bg-[#0e121a] border border-white/15 flex flex-col shadow-2xl overflow-hidden">
          <div className="px-5 py-4 bg-[#0a0d13] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <RankEmblem rank={profile.rank} className="w-10 h-11 shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-lg font-black italic tracking-wide leading-none" style={{ color: rankInfo.tier.color }}>
                    {rankInfo.label}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-white/65">{profile.rankPoints} RP</span>
                </div>
                <div className="flex items-center gap-2 mt-1.5 w-44 sm:w-56">
                  <div className="flex-1 h-1.5 bg-white/12 overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{ width: `${rankInfo.progressPct}%`, backgroundColor: rankInfo.tier.color }}
                    />
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-white/55 whitespace-nowrap">
                    {rankInfo.nextTier ? `-${rankInfo.pointsNeeded} RP` : 'MAX'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex bg-white/6 p-0.5 border border-white/10">
                <button
                  onClick={() => setModesTab('modes')}
                  className={`px-3.5 h-8 text-xs font-black whitespace-nowrap transition-colors ${
                    modesTab === 'modes' ? 'bg-[#f5c400] text-[#111]' : 'text-white/70 hover:text-white'
                  }`}
                >
                  Mode Main
                </button>
                <button
                  onClick={() => setModesTab('ranks')}
                  className={`px-3.5 h-8 text-xs font-black whitespace-nowrap transition-colors ${
                    modesTab === 'ranks' ? 'bg-[#f5c400] text-[#111]' : 'text-white/70 hover:text-white'
                  }`}
                >
                  Tangga Rank
                </button>
              </div>
              <button onClick={onClose} aria-label="Tutup" className="w-8 h-8 flex items-center justify-center text-white/60 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {modesTab === 'modes' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {GAME_MODES.map((m) => {
                  const sel = selectedModeId === m.id;
                  const accent =
                    m.id === 'lone-wolf'
                      ? '#f97316'
                      : m.id === 'training'
                        ? '#38bdf8'
                        : m.ranked
                          ? '#f5c400'
                          : '#e0202a';
                  return (
                    <button
                      key={m.id}
                      onClick={() => {
                        audio.click();
                        onSelectMode(m.id);
                        onClose();
                      }}
                      className={`p-4 border text-left transition-colors flex flex-col justify-between min-h-[146px] ${
                        sel
                          ? 'border-[#f5c400] bg-[#1e1a10]'
                          : 'border-white/12 bg-[#141924] hover:border-white/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold tracking-wide text-white/60">
                          {m.ranked ? 'Musim 1 Ranked' : m.id === 'lone-wolf' ? 'Duel 1v1' : m.id === 'training' ? 'Latihan' : 'Mode Kasual'}
                        </span>
                        {m.id === 'lone-wolf' ? (
                          <Swords className="w-4 h-4 shrink-0" style={{ color: accent }} />
                        ) : m.id === 'training' ? (
                          <Target className="w-4 h-4 shrink-0" style={{ color: accent }} />
                        ) : m.ranked ? (
                          <Trophy className="w-4 h-4 shrink-0" style={{ color: accent }} />
                        ) : (
                          <Crosshair className="w-4 h-4 shrink-0" style={{ color: accent }} />
                        )}
                      </div>

                      <div className="mt-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xl font-black italic leading-none" style={{ fontFamily: 'var(--font-display)' }}>
                            {m.title}
                          </span>
                          {m.badge && (
                            <span className="text-[10px] font-bold" style={{ color: accent }}>
                              {m.badge}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-white/85 mt-1.5">{m.subtitle}</div>
                        <div className="text-[11px] text-white/50 mt-0.5 tabular-nums">
                          {m.teamLabel || `${m.botCount + 1} Pemain`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-white/60 mb-3">
                  Selesaikan pertandingan BR-Ranked & CS-Ranked untuk menaikkan divisi dan membuka hadiah akhir musim.
                </p>
                {RANK_TIERS.map((tier) => {
                  const isCurrent = rankInfo.tier.id === tier.id;
                  const unlocked = profile.rankPoints >= tier.minPoints;
                  return (
                    <div
                      key={tier.id}
                      className={`p-3.5 border flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-[#1a1812] border-[#f5c400]'
                          : unlocked
                            ? 'bg-[#141924] border-white/15'
                            : 'bg-[#10141c] border-white/8 opacity-75'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-3 h-10 shrink-0"
                          style={{ backgroundColor: tier.color }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black italic tracking-wide" style={{ color: tier.color }}>
                              {tier.name}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-white/55">
                              {tier.maxPoints !== null ? `${tier.minPoints}–${tier.maxPoints} RP` : `${tier.minPoints}+ RP`}
                            </span>
                            {isCurrent && (
                              <span className="text-[10px] font-black text-[#f5c400]">· Saat ini</span>
                            )}
                          </div>
                          <div className="text-[11px] text-white/60 mt-0.5 truncate">{tier.perk}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 text-xs font-bold tabular-nums shrink-0">
                        <span className="flex items-center gap-1 text-[#f5c400]">
                          <Coins className="w-3.5 h-3.5" />
                          {tier.rewardGold.toLocaleString('id-ID')}
                        </span>
                        <span className="flex items-center gap-1 text-[#c084fc]">
                          <Gem className="w-3.5 h-3.5" />
                          {tier.rewardRuby}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="px-5 py-3 bg-[#0a0d13] border-t border-white/10 flex items-center justify-between gap-3">
            <span className="text-[11px] text-white/50 truncate">
              Setiap mode memiliki peta dan aturan tempur tersendiri
            </span>
            <button
              onClick={() => {
                onClose();
                onStartMode('training');
              }}
              className="h-9 px-4 bg-white/10 hover:bg-white/20 text-xs font-bold whitespace-nowrap"
            >
              Masuk Training
            </button>
          </div>
        </div>
      )}

      {/* ==================== SHOP HUB ==================== */}
      {activeModal === 'shop' && (
        <div className="w-full max-w-4xl max-h-[92dvh] bg-[#0e121a] border border-white/15 flex flex-col shadow-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#0a0d13] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 min-w-0">
              <h3 className="text-xl font-black italic text-[#f5c400] whitespace-nowrap" style={{ fontFamily: 'var(--font-display)' }}>
                TOKO ARMORY
              </h3>
              <div className="hidden sm:flex items-center gap-3 text-xs font-bold tabular-nums">
                <span className="flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5 text-[#f5c400]" />
                  {profile.gold.toLocaleString('id-ID')}
                </span>
                <span className="flex items-center gap-1">
                  <Gem className="w-3.5 h-3.5 text-[#c084fc]" />
                  {profile.ruby.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center bg-[#141924] border border-white/15 px-2.5 h-8 w-40 sm:w-48">
                <Search className="w-3.5 h-3.5 text-white/45 mr-2 shrink-0" />
                <input
                  value={shopSearch}
                  onChange={(e) => setShopSearch(e.target.value)}
                  placeholder="Cari skin..."
                  className="bg-transparent outline-none text-xs text-white w-full placeholder:text-white/40"
                />
              </div>
              <button onClick={onClose} aria-label="Tutup" className="w-8 h-8 flex items-center justify-center text-white/60 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="px-5 py-2.5 bg-[#0c1017] border-b border-white/10 flex items-center gap-1.5 overflow-x-auto">
            {(['Semua', 'Senjata', 'Bundle', 'Supply'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  audio.click();
                  setShopCat(cat);
                }}
                className={`px-3.5 h-8 text-xs font-bold whitespace-nowrap transition-colors ${
                  shopCat === cat ? 'bg-[#f5c400] text-[#111]' : 'bg-white/6 text-white/70 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* Featured Spotlight Banner */}
            {shopCat === 'Semua' && !shopSearch.trim() && featuredItem && (() => {
              const featOwned = profile.ownedItems.includes(featuredItem.id);
              return (
                <div className="p-4 sm:p-5 bg-gradient-to-r from-[#2c1518] via-[#1c1622] to-[#131822] border border-[#f5c400]/45 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#f5c400]">Unggulan Musim Ini · {RARITY_LABEL[featuredItem.rarity]}</div>
                    <h4 className="text-2xl font-black italic text-white mt-0.5 leading-tight" style={{ fontFamily: 'var(--font-display)' }}>
                      {featuredItem.name}
                    </h4>
                    <p className="text-xs text-white/70 mt-1 max-w-md">{featuredItem.description}</p>
                    {featuredItem.outfitUnlock && (
                      <div className="flex gap-1.5 mt-3">
                        {[featuredItem.outfitUnlock.jacket, featuredItem.outfitUnlock.scarf, featuredItem.outfitUnlock.pants, featuredItem.outfitUnlock.boots].map((col, idx) => (
                          <span key={idx} className="w-6 h-6 border border-white/25" style={{ backgroundColor: col }} />
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 w-full sm:w-auto flex flex-col items-stretch sm:items-end gap-1.5">
                    {featuredItem.originalPriceRuby && !featOwned && (
                      <span className="text-xs text-white/45 line-through tabular-nums text-right">
                        {featuredItem.originalPriceRuby} Ruby
                      </span>
                    )}
                    <button
                      disabled={featOwned}
                      onClick={() => onBuyShopItem(featuredItem)}
                      className={`h-10 px-6 font-black text-xs flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        featOwned ? 'bg-white/10 text-white/45 cursor-not-allowed' : 'bg-[#f5c400] hover:bg-[#ffd426] text-[#111]'
                      }`}
                    >
                      {featOwned ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>DIMILIKI</span>
                        </>
                      ) : (
                        <>
                          <Gem className="w-4 h-4" />
                          <span>BELI {featuredItem.priceRuby} RUBY</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Item Grid */}
            {filteredShop.length === 0 ? (
              <div className="py-12 text-center text-sm text-white/50">
                Item yang kamu cari tidak ditemukan.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredShop.map((item) => {
                  const owned = item.weaponUnlock
                    ? profile.unlockedSkins.includes(`${item.weaponUnlock.weapon}:${item.weaponUnlock.skin}`)
                    : item.category === 'Supply'
                      ? false
                      : profile.ownedItems.includes(item.id);
                  const rColor = RARITY_COLOR[item.rarity];
                  return (
                    <div key={item.id} className="bg-[#141924] border border-white/12 flex flex-col justify-between overflow-hidden">
                      <div>
                        <div className="h-1 w-full" style={{ backgroundColor: rColor }} />
                        <div className="h-20 bg-[#0d1118] flex items-center justify-center p-3">
                          {item.weaponUnlock ? (
                            <WeaponSilhouette weaponId={item.weaponUnlock.weapon} skinId={item.weaponUnlock.skin} className="w-full h-full" />
                          ) : item.outfitUnlock ? (
                            <div className="flex gap-1.5">
                              {[item.outfitUnlock.jacket, item.outfitUnlock.scarf, item.outfitUnlock.pants, item.outfitUnlock.boots].map((c, i) => (
                                <span key={i} className="w-8 h-8 border border-white/25" style={{ backgroundColor: c }} />
                              ))}
                            </div>
                          ) : item.bonusGold ? (
                            <div className="flex items-center gap-2 text-[#f5c400] font-black text-lg tabular-nums">
                              <Coins className="w-7 h-7" />
                              <span>+{item.bonusGold.toLocaleString('id-ID')}</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-[#c084fc] font-black text-lg tabular-nums">
                              <Gem className="w-7 h-7" />
                              <span>+{item.bonusRuby}</span>
                            </div>
                          )}
                        </div>
                        <div className="p-3">
                          <div className="text-[10px] font-bold" style={{ color: rColor }}>
                            {item.category} · {RARITY_LABEL[item.rarity]}
                          </div>
                          <div className="text-sm font-black text-white mt-0.5 truncate">{item.name}</div>
                          <div className="text-[11px] text-white/60 mt-1 line-clamp-2 min-h-[30px]">{item.description}</div>
                        </div>
                      </div>
                      <div className="p-3 pt-0">
                        <button
                          disabled={owned}
                          onClick={() => onBuyShopItem(item)}
                          className={`h-9 w-full font-black text-xs flex items-center justify-center gap-1.5 transition-colors ${
                            owned
                              ? 'bg-white/10 text-white/45 cursor-not-allowed'
                              : item.priceGold
                                ? 'bg-[#f5c400] hover:bg-[#ffd426] text-[#111]'
                                : 'bg-[#7c3aed] hover:bg-[#8b5cf6] text-white'
                          }`}
                        >
                          {owned ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>DIMILIKI</span>
                            </>
                          ) : item.priceGold ? (
                            <>
                              <Coins className="w-3.5 h-3.5" />
                              <span>{item.priceGold.toLocaleString('id-ID')} GOLD</span>
                              {item.originalPriceGold && (
                                <span className="line-through opacity-55 text-[10px] ml-1 tabular-nums">
                                  {item.originalPriceGold.toLocaleString('id-ID')}
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              <Gem className="w-3.5 h-3.5" />
                              <span>{item.priceRuby} RUBY</span>
                              {item.originalPriceRuby && (
                                <span className="line-through opacity-55 text-[10px] ml-1 tabular-nums">
                                  {item.originalPriceRuby}
                                </span>
                              )}
                            </>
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
        <div className="w-full max-w-4xl max-h-[92dvh] bg-[#0e121a] border border-white/15 flex flex-col shadow-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#0a0d13] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-[#f5c400]" />
              <h3 className="text-xl font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-display)' }}>
                LUCK ROYALE
              </h3>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-3 text-xs font-bold tabular-nums">
                <span className="flex items-center gap-1"><Coins className="w-3.5 h-3.5 text-[#f5c400]" />{profile.gold.toLocaleString('id-ID')}</span>
                <span className="flex items-center gap-1"><Gem className="w-3.5 h-3.5 text-[#c084fc]" />{profile.ruby.toLocaleString('id-ID')}</span>
              </div>
              <button
                onClick={() => setShowOdds((v) => !v)}
                className="h-8 px-2.5 bg-white/8 hover:bg-white/16 border border-white/15 text-[11px] font-bold flex items-center gap-1 whitespace-nowrap"
              >
                <Percent className="w-3.5 h-3.5" />
                <span>Peluang</span>
              </button>
              <button disabled={spinning} onClick={onClose} aria-label="Tutup" className="w-8 h-8 flex items-center justify-center text-white/60 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-[200px_1fr]">
            {/* Left Banner Selector Rail */}
            <div className="flex md:flex-col gap-1.5 p-3 bg-[#0a0d13] border-b md:border-b-0 md:border-r border-white/10 overflow-x-auto">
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
                    className={`shrink-0 md:w-full p-3 text-left border transition-colors ${
                      active ? 'bg-[#181e2c] border-white/40' : 'bg-[#10141e] border-white/8 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-black italic whitespace-nowrap" style={{ color: b.accent }}>
                      {b.title}
                    </div>
                    <div className="text-[10px] text-white/55 tabular-nums mt-0.5 whitespace-nowrap">
                      {b.costSingle} {b.currency === 'gold' ? 'Gold' : 'Ruby'} / spin
                    </div>
                  </button>
                );
              })}

              {/* Pity Counter Card */}
              <div className="hidden md:block mt-auto p-3 bg-[#111620] border border-white/10">
                <div className="flex justify-between text-[10px] font-bold mb-1 tabular-nums">
                  <span className="text-white/65">Pity Epik+</span>
                  <span style={{ color: activeBannerDef.accent }}>{currentPity}/20</span>
                </div>
                <div className="h-1.5 bg-white/12 overflow-hidden">
                  <div
                    className="h-full transition-all duration-300"
                    style={{ width: `${(currentPity / 20) * 100}%`, backgroundColor: activeBannerDef.accent }}
                  />
                </div>
                <p className="text-[10px] text-white/45 mt-1.5 leading-snug">
                  Dijamin hadiah Epik atau Legendaris saat mencapai 20 putaran.
                </p>
              </div>
            </div>

            {/* Right Main Wheel & Prize Pool */}
            <div className="p-4 sm:p-5 flex flex-col items-center justify-between gap-4">
              <div className="w-full text-center">
                <h4 className="text-2xl font-black italic tracking-wide" style={{ color: activeBannerDef.accent, fontFamily: 'var(--font-display)' }}>
                  {activeBannerDef.title}
                </h4>
                <p className="text-xs text-white/60">{activeBannerDef.subtitle}</p>
              </div>

              {showOdds ? (
                <div className="w-full max-w-lg bg-[#0a0d13] border border-white/12 p-4 space-y-2">
                  <div className="text-xs font-black text-white mb-2">Transparansi Peluang Hadiah</div>
                  {activeBannerDef.prizes.map((p) => {
                    const pct = ((p.weight / totalBannerWeight) * 100).toFixed(1);
                    return (
                      <div key={p.id} className="flex items-center justify-between text-xs py-1 border-b border-white/8 last:border-b-0">
                        <span className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 shrink-0" style={{ backgroundColor: RARITY_COLOR[p.rarity] }} />
                          <span className="text-white/90 font-semibold">{p.label}</span>
                        </span>
                        <span className="font-mono tabular-nums text-white/65">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="relative w-56 h-56 sm:w-64 sm:h-64 shrink-0">
                  <div
                    className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[11px] border-r-[11px] border-t-[18px] border-l-transparent border-r-transparent"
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

              {/* Results preview or featured pool strip */}
              {spinResults ? (
                <div className="w-full max-w-xl bg-[#0a0d13] border border-[#f5c400]/50 p-3">
                  <div className="text-[11px] font-black text-[#f5c400] mb-2 text-center">
                    {spinResults.length > 1 ? 'HASIL 10x PUTARAN' : 'HADIAH DIDAPAT'}
                  </div>
                  <div className={`grid gap-1.5 ${spinResults.length > 1 ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-1 max-w-xs mx-auto'}`}>
                    {spinResults.map((pr, idx) => (
                      <div
                        key={idx}
                        className="p-2 bg-[#141924] border text-center"
                        style={{ borderColor: RARITY_COLOR[pr.rarity] }}
                      >
                        <div className="text-[10px] font-black truncate" style={{ color: RARITY_COLOR[pr.rarity] }}>
                          {pr.shortLabel}
                        </div>
                        <div className="text-[9px] text-white/65 truncate">{pr.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="w-full flex gap-1.5 overflow-x-auto pb-1">
                  {activeBannerDef.prizes.slice(0, 4).map((p) => (
                    <div key={p.id} className="shrink-0 flex-1 min-w-[96px] p-2 bg-[#141924] border border-white/10 text-center">
                      <div className="text-[10px] font-bold truncate" style={{ color: RARITY_COLOR[p.rarity] }}>
                        {RARITY_LABEL[p.rarity]}
                      </div>
                      <div className="text-[11px] font-black text-white truncate">{p.label}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Spin CTAs */}
              <div className="w-full max-w-md grid grid-cols-2 gap-2.5">
                <button
                  disabled={spinning}
                  onClick={() => triggerRoyaleSpin(1)}
                  className="h-11 font-black text-xs flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                  style={{
                    backgroundColor: activeBannerDef.currency === 'gold' ? '#f5c400' : '#7c3aed',
                    color: activeBannerDef.currency === 'gold' ? '#111' : '#fff',
                  }}
                >
                  {activeBannerDef.currency === 'gold' ? <Coins className="w-4 h-4" /> : <Gem className="w-4 h-4" />}
                  <span>1x · {activeBannerDef.costSingle}</span>
                </button>
                <button
                  disabled={spinning}
                  onClick={() => triggerRoyaleSpin(10)}
                  className="h-11 bg-[#e0202a] hover:bg-[#ff2c36] text-white font-black text-xs flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[#f5c400]" />
                  <span>10x · {activeBannerDef.costTen} (-10%)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MISSIONS & STRIKE PASS ==================== */}
      {activeModal === 'misi' && (
        <div className="w-full max-w-3xl max-h-[92dvh] bg-[#0e121a] border border-white/15 flex flex-col shadow-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#0a0d13] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ListChecks className="w-5 h-5 text-[#f5c400]" />
              <h3 className="text-xl font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-display)' }}>
                MISI & STRIKE PASS
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {misiTab === 'daily' && dailyClaimable.length > 0 && (
                <button
                  onClick={() =>
                    onClaimAllMissions(
                      dailyClaimable.map((m) => ({
                        id: m.id,
                        gold: m.rewardGold,
                        ruby: m.rewardRuby,
                        exp: m.rewardExp,
                      })),
                    )
                  }
                  className="h-8 px-3 bg-[#f5c400] hover:bg-[#ffd426] text-[#111] text-[11px] font-black whitespace-nowrap"
                >
                  Klaim Semua ({dailyClaimable.length})
                </button>
              )}
              <button onClick={onClose} aria-label="Tutup" className="w-8 h-8 flex items-center justify-center text-white/60 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="px-5 py-2.5 bg-[#0c1017] border-b border-white/10 flex gap-1.5">
            {[
              { id: 'daily' as const, label: 'Harian' },
              { id: 'career' as const, label: 'Karier' },
              { id: 'pass' as const, label: 'Strike Pass' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  audio.click();
                  setMisiTab(t.id);
                }}
                className={`px-4 h-8 text-xs font-bold whitespace-nowrap transition-colors ${
                  misiTab === t.id ? 'bg-[#f5c400] text-[#111]' : 'bg-white/6 text-white/70 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
            {misiTab === 'daily' &&
              DAILY_MISSIONS.map((m) => {
                const rawVal = m.progressKey === 'loginDone' ? (profile.missionProgress.loginDone ? 1 : 0) : profile.missionProgress[m.progressKey];
                const pct = Math.min(100, Math.round((rawVal / m.goal) * 100));
                const done = rawVal >= m.goal;
                const claimed = profile.claimedMissions.includes(m.id);
                return (
                  <div key={m.id} className="p-3.5 bg-[#141924] border border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-black text-white">{m.title}</span>
                        <span className="text-[11px] font-mono tabular-nums text-white/55">
                          {Math.min(rawVal, m.goal)}/{m.goal}
                        </span>
                      </div>
                      <div className="text-[11px] text-white/60 mt-0.5">{m.description}</div>
                      <div className="h-1.5 bg-white/10 mt-2 overflow-hidden">
                        <div className="h-full bg-[#f5c400] transition-all duration-300" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="text-[11px] font-bold text-[#f5c400] tabular-nums mt-1.5">
                        +{m.rewardGold} Gold · +{m.rewardRuby} Ruby · +{m.rewardExp} EXP
                      </div>
                    </div>
                    <button
                      disabled={!done || claimed}
                      onClick={() => onClaimMission(m.id, m.rewardGold, m.rewardRuby, m.rewardExp)}
                      className={`h-9 px-4 text-xs font-black shrink-0 ${
                        claimed
                          ? 'bg-white/8 text-white/40 cursor-not-allowed'
                          : done
                            ? 'bg-[#f5c400] hover:bg-[#ffd426] text-[#111]'
                            : 'bg-white/10 text-white/45 cursor-not-allowed'
                      }`}
                    >
                      {claimed ? 'DIKLAIM' : 'KLAIM'}
                    </button>
                  </div>
                );
              })}

            {misiTab === 'career' &&
              CAREER_MISSIONS.map((m) => {
                const rawVal = m.statKey === 'unlockedSkins' ? profile.unlockedSkins.length : profile[m.statKey];
                const pct = Math.min(100, Math.round((rawVal / m.goal) * 100));
                const done = rawVal >= m.goal;
                const claimed = profile.claimedMissions.includes(m.id);
                return (
                  <div key={m.id} className="p-3.5 bg-[#141924] border border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-black text-white">{m.title}</span>
                        <span className="text-[11px] font-mono tabular-nums text-white/55">
                          {Math.min(rawVal, m.goal)}/{m.goal}
                        </span>
                      </div>
                      <div className="text-[11px] text-white/60 mt-0.5">{m.description}</div>
                      <div className="h-1.5 bg-white/10 mt-2 overflow-hidden">
                        <div className="h-full bg-[#38bdf8] transition-all duration-300" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="text-[11px] font-bold text-[#38bdf8] tabular-nums mt-1.5">
                        +{m.rewardGold} Gold · +{m.rewardRuby} Ruby · +{m.rewardExp} EXP
                      </div>
                    </div>
                    <button
                      disabled={!done || claimed}
                      onClick={() => onClaimMission(m.id, m.rewardGold, m.rewardRuby, m.rewardExp)}
                      className={`h-9 px-4 text-xs font-black shrink-0 ${
                        claimed
                          ? 'bg-white/8 text-white/40 cursor-not-allowed'
                          : done
                            ? 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#111]'
                            : 'bg-white/10 text-white/45 cursor-not-allowed'
                      }`}
                    >
                      {claimed ? 'DIKLAIM' : 'KLAIM'}
                    </button>
                  </div>
                );
              })}

            {misiTab === 'pass' && (
              <div className="space-y-2.5">
                <div className="p-4 bg-gradient-to-r from-[#2c210e] to-[#141924] border border-[#f5c400]/45 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#f5c400]">Musim 1 · Strike Pass</div>
                    <div className="text-lg font-black italic text-white">Level Akun Saat Ini: Lv.{profile.level}</div>
                  </div>
                  <Star className="w-8 h-8 text-[#f5c400] shrink-0" fill="#f5c400" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {STRIKE_PASS_TIERS.map((tier) => {
                    const unlocked = profile.level >= tier.level;
                    const claimed = profile.claimedMissions.includes(tier.id);
                    return (
                      <div
                        key={tier.id}
                        className={`p-3.5 border flex items-center justify-between gap-3 ${
                          claimed
                            ? 'bg-[#10141c] border-white/8 opacity-65'
                            : unlocked
                              ? 'bg-[#1c1a12] border-[#f5c400]/60'
                              : 'bg-[#141924] border-white/12'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold text-[#f5c400]">Lv.{tier.level}</span>
                            <span className="text-xs font-black text-white truncate">{tier.label}</span>
                          </div>
                          <div className="text-[11px] text-white/65 tabular-nums mt-1">
                            +{tier.rewardGold}G · +{tier.rewardRuby}R
                          </div>
                        </div>
                        <button
                          disabled={!unlocked || claimed}
                          onClick={() => onClaimMission(tier.id, tier.rewardGold, tier.rewardRuby, 0)}
                          className={`h-8 px-3 text-[11px] font-black shrink-0 ${
                            claimed
                              ? 'bg-white/10 text-white/40'
                              : unlocked
                                ? 'bg-[#f5c400] text-[#111]'
                                : 'bg-white/10 text-white/40'
                          }`}
                        >
                          {claimed ? 'OK' : unlocked ? 'KLAIM' : 'KUNCI'}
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
        <div className="w-full max-w-3xl max-h-[92dvh] bg-[#0e121a] border border-white/15 flex flex-col shadow-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#0a0d13] border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Calendar className="w-5 h-5 text-[#e0202a]" />
              <h3 className="text-xl font-black italic text-white" style={{ fontFamily: 'var(--font-display)' }}>
                PUSAT EVENT
              </h3>
            </div>
            <button onClick={onClose} aria-label="Tutup" className="w-8 h-8 flex items-center justify-center text-white/60 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-5 py-2.5 bg-[#0c1017] border-b border-white/10 flex gap-1.5 overflow-x-auto">
            {[
              { id: 'login' as const, label: 'Login 7 Hari' },
              { id: 'launch' as const, label: 'Bonus Peluncuran' },
              { id: 'ranked' as const, label: 'Push Ranked' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  audio.click();
                  setEventTab(t.id);
                }}
                className={`px-4 h-8 text-xs font-bold whitespace-nowrap transition-colors ${
                  eventTab === t.id ? 'bg-[#e0202a] text-white' : 'bg-white/6 text-white/70 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {eventTab === 'login' && (
              <div>
                <p className="text-xs text-white/65 mb-4">
                  Klaim hadiah login harian berturut-turut untuk memperkuat modal awalmu di STRIKEPOINT.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {LOGIN_STREAK_REWARDS.map((d) => {
                    const claimed = profile.claimedMissions.includes(d.id);
                    const prevClaimed = d.day === 1 || profile.claimedMissions.includes(`login-d${d.day - 1}`);
                    const unlocked = d.day === 1 || (prevClaimed && profile.matches >= d.day - 1);
                    return (
                      <div
                        key={d.id}
                        className={`p-3 border flex flex-col justify-between gap-2 ${
                          d.day === 7 ? 'col-span-2 sm:col-span-2' : ''
                        } ${
                          claimed
                            ? 'bg-[#10141c] border-white/8 opacity-65'
                            : unlocked
                              ? 'bg-[#1a1812] border-[#f5c400]'
                              : 'bg-[#141924] border-white/12'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-[#f5c400]">{d.label}</span>
                          <Gift className="w-4 h-4 text-white/60" />
                        </div>
                        <div className="text-xs font-bold tabular-nums text-white space-y-0.5">
                          <div>+{d.gold.toLocaleString('id-ID')} Gold</div>
                          <div className="text-[#c084fc]">+{d.ruby} Ruby</div>
                        </div>
                        <button
                          disabled={claimed || !unlocked}
                          onClick={() => onClaimMission(d.id, d.gold, d.ruby, d.exp)}
                          className={`h-8 w-full text-[11px] font-black ${
                            claimed
                              ? 'bg-white/10 text-white/40'
                              : unlocked
                                ? 'bg-[#f5c400] hover:bg-[#ffd426] text-[#111]'
                                : 'bg-white/10 text-white/45'
                          }`}
                        >
                          {claimed ? 'DIKLAIM' : unlocked ? 'KLAIM' : `MAIN ${d.day - 1} LAGA`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {eventTab === 'launch' && (
              <div className="p-6 bg-gradient-to-br from-[#291115] to-[#111620] border border-[#e0202a]/50 text-center">
                <Flame className="w-12 h-12 text-[#f5c400] mx-auto mb-2" fill="#e0202a" />
                <h4 className="text-2xl font-black italic text-white mb-2" style={{ fontFamily: 'var(--font-display)' }}>
                  WELCOME TO STRIKEPOINT
                </h4>
                <p className="text-sm text-white/70 max-w-md mx-auto mb-5">
                  Rayakan peluncuran peta Solara Island, Red Canyon, dan arena duel Iron Cage! Klaim bonus selamat datang satu kali.
                </p>
                <div className="flex justify-center gap-6 mb-5 text-base font-black tabular-nums">
                  <span className="flex items-center gap-1.5 text-[#f5c400]"><Coins className="w-5 h-5" /> +1.000 Gold</span>
                  <span className="flex items-center gap-1.5 text-[#c084fc]"><Gem className="w-5 h-5" /> +50 Ruby</span>
                </div>
                <button
                  disabled={profile.claimedMissions.includes('event-launch-3d')}
                  onClick={() => {
                    onClaimEvent();
                  }}
                  className="h-11 px-10 bg-[#e0202a] hover:bg-[#ff2c36] disabled:bg-white/12 disabled:text-white/40 text-white font-black text-sm"
                >
                  {profile.claimedMissions.includes('event-launch-3d') ? 'SUDAH DIKLAIM' : 'KLAIM HADIAH'}
                </button>
              </div>
            )}

            {eventTab === 'ranked' && (
              <div className="space-y-2.5">
                {[
                  { id: 'ev-rk-silver', title: 'Capai Silver (400 RP)', goal: 400, gold: 800, ruby: 20 },
                  { id: 'ev-rk-gold', title: 'Capai Gold (900 RP)', goal: 900, gold: 1500, ruby: 40 },
                  { id: 'ev-rk-plat', title: 'Capai Platinum (1.400 RP)', goal: 1400, gold: 2500, ruby: 75 },
                ].map((ev) => {
                  const ok = profile.rankPoints >= ev.goal;
                  const claimed = profile.claimedMissions.includes(ev.id);
                  return (
                    <div key={ev.id} className="p-3.5 bg-[#141924] border border-white/12 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-black text-white">{ev.title}</div>
                        <div className="text-xs text-[#f5c400] tabular-nums mt-0.5">
                          +{ev.gold.toLocaleString('id-ID')} Gold · +{ev.ruby} Ruby ({Math.min(profile.rankPoints, ev.goal)}/{ev.goal} RP)
                        </div>
                      </div>
                      <button
                        disabled={!ok || claimed}
                        onClick={() => onClaimMission(ev.id, ev.gold, ev.ruby, 120)}
                        className={`h-9 px-4 text-xs font-black shrink-0 ${
                          claimed ? 'bg-white/10 text-white/40' : ok ? 'bg-[#f5c400] text-[#111]' : 'bg-white/10 text-white/45'
                        }`}
                      >
                        {claimed ? 'DIKLAIM' : ok ? 'KLAIM' : 'BELUM'}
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
        <div className="w-full max-w-sm bg-[#0e121a] border border-white/15 p-5 text-center shadow-2xl">
          <h3 className="text-xl font-black italic text-[#f5c400] mb-1" style={{ fontFamily: 'var(--font-display)' }}>
            SUPLAI SALDO
          </h3>
          <p className="text-xs text-white/60 mb-4">Paket suplai gratis untuk uji coba arena & Luck Royale</p>
          <div className="space-y-2.5 mb-4">
            <button
              onClick={() => {
                onAddCurrency(5000, 0);
                onClose();
              }}
              className="w-full h-11 bg-[#f5c400] hover:bg-[#ffd426] text-[#111] font-black text-sm flex items-center justify-center gap-2"
            >
              <Coins className="w-4 h-4" />
              <span>+5.000 GOLD</span>
            </button>
            <button
              onClick={() => {
                onAddCurrency(0, 200);
                onClose();
              }}
              className="w-full h-11 bg-[#7c3aed] hover:bg-[#8b5cf6] text-white font-black text-sm flex items-center justify-center gap-2"
            >
              <Gem className="w-4 h-4" />
              <span>+200 RUBY</span>
            </button>
          </div>
          <button onClick={onClose} className="text-xs text-white/65 hover:text-white py-1">Batal</button>
        </div>
      )}

      {/* ==================== AVATAR ==================== */}
      {activeModal === 'avatar' && (
        <div className="w-full max-w-sm bg-[#0e121a] border border-white/15 p-5 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-black italic text-[#f5c400]">FOTO PROFIL</h3>
            <button onClick={onClose} aria-label="Tutup" className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-4 gap-2.5 mb-4">
            {AVATARS.map((a) => (
              <button
                key={a.id}
                onClick={() => {
                  audio.click();
                  onSetAvatar(a.id);
                }}
                className={`aspect-square border-2 overflow-hidden ${
                  profile.avatar === a.id ? 'border-[#f5c400]' : 'border-white/15 hover:border-white/40'
                }`}
              >
                <AvatarGlyph avatar={a.id} look={profile.look} />
              </button>
            ))}
          </div>
          <button onClick={onClose} className="w-full h-9 bg-[#f5c400] text-[#111] font-black text-xs">
            SELESAI
          </button>
        </div>
      )}

      {/* ==================== OPERATORS ==================== */}
      {activeModal === 'operators' && (
        <div className="w-full max-w-2xl bg-[#0e121a] border border-white/15 p-5 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-xl font-black italic text-[#f5c400] flex items-center gap-2" style={{ fontFamily: 'var(--font-display)' }}>
                <Zap className="w-5 h-5" />
                <span>OPERATOR & SKILL AKTIF</span>
              </h3>
              <p className="text-xs text-white/60">Tekan tombol V di arena tempur untuk mengaktifkan skill</p>
            </div>
            <button onClick={onClose} aria-label="Tutup" className="text-white/60 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {OPERATORS.map((op) => {
              const active = (profile.operatorSkill || 'kira') === op.id;
              return (
                <div
                  key={op.id}
                  className={`p-4 border flex flex-col justify-between gap-3 ${
                    active ? 'bg-[#1a1812] border-[#f5c400]' : 'bg-[#141924] border-white/12'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-base font-black italic" style={{ color: op.color }}>{op.name}</span>
                      <span className="text-[10px] font-mono text-white/55">{op.role} · CD {op.cooldownSec}s</span>
                    </div>
                    <div className="text-xs font-bold text-white mt-1">{op.skillName}</div>
                    <p className="text-[11px] text-white/65 mt-1">{op.description}</p>
                    <p className="text-[10px] text-[#f5c400]/90 mt-1.5">Pasif: {op.passive}</p>
                  </div>
                  <button
                    onClick={() => {
                      audio.click(820);
                      onSelectOperator(op.id);
                    }}
                    className={`h-9 w-full font-black text-xs ${
                      active ? 'bg-[#f5c400] text-[#111]' : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    {active ? 'DIPAKAI' : `PILIH ${op.name.toUpperCase()}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== SETTINGS (FREE FIRE STYLE) ==================== */}
      {activeModal === 'settings' && (
        <div className="w-full max-w-md bg-[#0e121a] border border-white/15 p-5 shadow-2xl max-h-[92dvh] overflow-y-auto">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-black italic tracking-wider text-[#f5c400]">PENGATURAN</h3>
            <button onClick={onClose} aria-label="Tutup" className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-3 text-xs mb-4">
            <button
              onClick={onToggleSound}
              className="w-full h-10 bg-[#141924] border border-white/15 hover:border-[#f5c400] font-bold flex items-center justify-center gap-2"
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-[#f5c400]" /> : <VolumeX className="w-4 h-4 text-white/50" />}
              <span>SUARA: {soundOn ? 'ON' : 'OFF'}</span>
            </button>

            <div>
              <div className="text-white/70 mb-1.5">Grafis 3D (Preset Performa)</div>
              <div className="grid grid-cols-4 gap-1.5">
                {([
                  ['low', 'SMOOTH'],
                  ['medium', 'STANDAR'],
                  ['high', 'ULTRA'],
                  ['max', 'MAX'],
                ] as const).map(([g, label]) => (
                  <button
                    key={g}
                    onClick={() => onUpdateSettings({ graphics: g })}
                    className={`h-8 text-[10px] font-black border ${
                      settings.graphics === g ? 'bg-[#f5c400] text-[#111] border-[#f5c400]' : 'bg-[#141924] text-white/70 border-white/15'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-white/70 mb-1.5">High FPS (Refresh Rate)</div>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  ['normal', 'NORMAL (60 FPS)'],
                  ['high', 'HIGH (120 HZ / MAX)'],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    onClick={() => onUpdateSettings({ highFps: mode })}
                    className={`h-8 text-[10px] font-black border ${
                      settings.highFps === mode ? 'bg-[#22c55e] text-[#0b0e14] border-[#22c55e]' : 'bg-[#141924] text-white/70 border-white/15'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center justify-between px-3 py-2 bg-[#141924] border border-white/10">
                <span className="text-white/75 text-[11px]">Bayangan</span>
                <button
                  onClick={() => onUpdateSettings({ shadows: !settings.shadows })}
                  className={`px-2 py-0.5 text-[10px] font-black ${settings.shadows ? 'bg-[#f5c400] text-[#111]' : 'bg-white/10 text-white/55'}`}
                >
                  {settings.shadows ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="flex items-center justify-between px-3 py-2 bg-[#141924] border border-white/10">
                <span className="text-white/75 text-[11px]">Auto-Boost</span>
                <button
                  onClick={() => onUpdateSettings({ autoResolution: !settings.autoResolution })}
                  className={`px-2 py-0.5 text-[10px] font-black ${settings.autoResolution ? 'bg-[#22c55e] text-[#111]' : 'bg-white/10 text-white/55'}`}
                >
                  {settings.autoResolution ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            <label className="block">
              <div className="flex justify-between mb-1">
                <span className="text-white/70">Sensitivitas Lihat Sekeliling</span>
                <span className="font-mono tabular-nums text-[#f5c400]">{settings.sensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.4}
                step={0.1}
                value={settings.sensitivity}
                onChange={(e) => onUpdateSettings({ sensitivity: Number(e.target.value) })}
                className="w-full accent-[#f5c400]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between mb-1">
                <span className="text-white/70">Sensitivitas Scope (ADS)</span>
                <span className="font-mono tabular-nums text-[#f5c400]">{settings.adsSensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.0}
                step={0.1}
                value={settings.adsSensitivity}
                onChange={(e) => onUpdateSettings({ adsSensitivity: Number(e.target.value) })}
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

            <div>
              <div className="text-white/70 mb-1.5">Warna Crosshair</div>
              <div className="flex gap-2">
                {(['#ffffff', '#22c55e', '#f5c400', '#38bdf8', '#ff3b3b'] as const).map((c) => (
                  <button
                    key={c}
                    onClick={() => onUpdateSettings({ crosshairColor: c })}
                    className={`w-7 h-7 rounded-full border-2 ${settings.crosshairColor === c ? 'border-[#f5c400] scale-110' : 'border-white/25'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                onClick={() => onUpdateSettings({ autoSprint: !settings.autoSprint })}
                className={`h-8 text-[10px] font-black border ${settings.autoSprint ? 'bg-[#f5c400]/20 border-[#f5c400] text-[#fde68a]' : 'bg-[#141924] border-white/15 text-white/55'}`}
              >
                AUTO-SPRINT: {settings.autoSprint ? 'ON' : 'OFF'}
              </button>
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
                className={`h-8 text-[10px] font-black border ${settings.leftFireButton ? 'bg-[#e0202a]/25 border-[#e0202a] text-[#fca5a5]' : 'bg-[#141924] border-white/15 text-white/55'}`}
              >
                TEMBAK KIRI: {settings.leftFireButton ? 'ON' : 'OFF'}
              </button>
            </div>

            <button
              onClick={onOpenHudEditor}
              className="w-full h-10 bg-[#182030] border border-[#f5c400]/80 hover:bg-[#f5c400] hover:text-[#111] text-[#f5c400] font-black flex items-center justify-center gap-2 transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>CUSTOM HUD (ATUR POSISI & UKURAN)</span>
            </button>

            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <button
                onClick={() => onUpdateSettings({ autoLoot: !settings.autoLoot })}
                className={`h-8 text-[10px] font-black border ${settings.autoLoot ? 'bg-[#22c55e]/20 border-[#22c55e] text-[#86efac]' : 'bg-[#141924] border-white/15 text-white/55'}`}
              >
                AUTO LOOT: {settings.autoLoot ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() => onUpdateSettings({ aimAssist: !settings.aimAssist })}
                className={`h-8 text-[10px] font-black border ${settings.aimAssist ? 'bg-[#f5c400]/20 border-[#f5c400] text-[#fde68a]' : 'bg-[#141924] border-white/15 text-white/55'}`}
              >
                AIM ASSIST: {settings.aimAssist ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() => onUpdateSettings({ showFps: !settings.showFps })}
                className={`h-8 text-[10px] font-black border ${settings.showFps ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#bae6fd]' : 'bg-[#141924] border-white/15 text-white/55'}`}
              >
                FPS: {settings.showFps ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {profile.role === 'admin' && (
              <button
                onClick={onOpenAdmin}
                className="w-full h-9 bg-[#141924] border border-[#f5c400]/50 text-xs font-bold flex items-center justify-center gap-2 text-[#f5c400]"
              >
                <Shield className="w-4 h-4" />
                <span>PANEL ADMIN</span>
              </button>
            )}
            <button
              onClick={onLogout}
              className="w-full h-10 bg-[#e0202a] hover:bg-[#ff2c36] text-white text-xs font-black flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>KELUAR AKUN</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== ADMIN ==================== */}
      {activeModal === 'admin' && (
        <div className="w-full max-w-xs bg-[#0e121a] border border-[#f5c400]/60 p-5 text-center shadow-2xl">
          <h3 className="text-lg font-black italic text-[#f5c400] mb-4">PANEL ADMIN</h3>
          <div className="space-y-2.5">
            <button onClick={onAdminBoost} className="w-full h-10 bg-[#e0202a] text-white text-xs font-black">
              MAX SALDO & LEVEL 99
            </button>
            <button onClick={onAdminReset} className="w-full h-10 bg-white/10 text-white text-xs font-bold">
              RESET SALDO
            </button>
            <button onClick={onClose} className="w-full h-9 text-xs text-white/65">
              TUTUP
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
