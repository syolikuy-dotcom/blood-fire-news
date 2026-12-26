import { useEffect, useState } from 'react';
import {
  X,
  Coins,
  Gem,
  Check,
  Lock,
  Copy,
  RotateCcw,
  Flame,
  Shield,
  Palette,
  Layers,
  Sparkles,
  User,
  HardHat,
  Package,
} from 'lucide-react';
import {
  BACKPACK_STYLES,
  HAIR_STYLES,
  HEADGEAR_STYLES,
  MASK_STYLES,
  OUTFIT_STYLES,
  PRESET_OUTFITS,
  SCARF_STYLES,
  VAULT_COLORS,
  WEAPON_CATEGORIES,
  WEAPON_LIST,
  WEAPON_SKINS,
  WEAPONS,
  getRankInfo,
} from '../data/catalog';
import { audio } from '../services/audio';
import { getT } from '../services/i18n';
import type {
  CharacterLook,
  GripType,
  LanguageId,
  MagLevel,
  MuzzleType,
  PlayerProfile,
  ScopeLevel,
  WeaponAttachments,
  WeaponCategory,
  WeaponId,
  WeaponSkinId,
} from '../types/game';
import { AvatarGlyph, RankEmblem, WeaponSilhouette } from './Icons';

export function PageHeader({
  profile,
  title,
  onClose,
}: {
  profile: PlayerProfile;
  title: string;
  onClose: () => void;
}) {
  return (
    <div className="h-12 short:h-10 px-3 sm:px-5 short:px-2.5 bg-[#090c12]/96 border-b border-white/12 flex items-center justify-between gap-2 sm:gap-3 pointer-events-auto relative safe-pad">
      <div className="bottom-0 left-0 w-44 h-[2px] bg-gradient-to-r from-[#e0202a] via-[#f5c400] to-transparent pointer-events-none absolute" />
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <div className="w-8 h-8 short:w-7 short:h-7 border border-[#f5c400] overflow-hidden shrink-0 chamfer-sm bg-[#10141c]">
          <AvatarGlyph avatar={profile.avatar} look={profile.look} />
        </div>
        <div className="min-w-0 hidden sm:block short:hidden">
          <div className="text-xs font-extrabold italic truncate leading-tight tracking-wide">{profile.nickname}</div>
          <div className="text-[10px] text-white/55 tabular-nums font-mono">Lv.{profile.level}</div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold tabular-nums whitespace-nowrap">
          <span className="flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 bg-[#121620] border border-white/12 chamfer-sm">
            <Coins className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#f5c400] shrink-0" />
            {profile.gold.toLocaleString('en-US')}
          </span>
          <span className="flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 bg-[#121620] border border-white/12 chamfer-sm">
            <Gem className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#c084fc] shrink-0" />
            {profile.ruby.toLocaleString('en-US')}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <span
          className="text-sm sm:text-base font-black italic tracking-[0.14em] text-[#f5c400]"
          style={{ fontFamily: 'var(--font-tech)' }}
        >
          {title}
        </span>
        <button
          onClick={() => {
            audio.click();
            onClose();
          }}
          aria-label="Close"
          className="w-8 h-8 short:w-7 short:h-7 flex items-center justify-center bg-[#181c26] border border-white/15 hover:border-[#e0202a] text-[#ff5a36] hover:bg-[#e0202a] hover:text-white chamfer-sm transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/* ==================== PROFILE PAGE ==================== */
export function ProfileOverlay({
  profile,
  lang = 'en',
  onClose,
  onOpenAvatar,
  onToast,
}: {
  profile: PlayerProfile;
  lang?: LanguageId;
  onClose: () => void;
  onOpenAvatar: () => void;
  onToast: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}) {
  const t = getT(lang);
  const [tab, setTab] = useState<0 | 1 | 2>(0);
  const kda = profile.matches > 0 ? (profile.totalKills / Math.max(1, profile.matches - profile.wins)).toFixed(2) : '0.00';
  const winRate = profile.matches > 0 ? Math.round((profile.wins / profile.matches) * 100) : 0;
  const rankInfo = getRankInfo(profile.rankPoints);

  const copyId = () => {
    try {
      void navigator.clipboard.writeText(profile.playerId).catch(() => {});
    } catch {
      // ignore
    }
    onToast(lang === 'id' ? `ID ${profile.playerId} disalin` : `Copied ID ${profile.playerId}`, 'success');
  };

  const share = () => {
    const text = `STRIKEPOINT | ${profile.nickname} | ID: ${profile.playerId} | Rank: ${rankInfo.label} | Kills: ${profile.totalKills}`;
    try {
      void navigator.clipboard.writeText(text).catch(() => {});
    } catch {
      // ignore
    }
    onToast(lang === 'id' ? 'Profil disalin ke clipboard' : 'Profile copied to clipboard', 'success');
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col pointer-events-none">
      <PageHeader profile={profile} title={t.profile} onClose={onClose} />
      <div className="flex-1 flex flex-col md:flex-row justify-end items-stretch p-3 sm:p-5 short:p-2 gap-4 overflow-hidden">
        <div className="w-full md:w-[58%] lg:w-[56%] max-w-2xl tac-panel-accent flex flex-col pointer-events-auto overflow-hidden">
          <div className="flex bg-[#080a0f] border-b border-white/12">
            {[t.overview, t.statistics, t.matchHistory].map((lb, idx) => (
              <button
                key={lb}
                onClick={() => {
                  audio.click();
                  setTab(idx as 0 | 1 | 2);
                }}
                className={`flex-1 h-10 short:h-8 text-[11px] font-bold tracking-[0.12em] border-b-2 transition-colors ${
                  tab === idx
                    ? 'bg-[#171c28] text-[#f5c400] border-[#f5c400]'
                    : 'text-white/55 hover:text-white border-transparent'
                }`}
                style={{ fontFamily: 'var(--font-tech)' }}
              >
                {lb}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 short:p-3">
            {tab === 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 short:gap-3">
                <div className="space-y-3">
                  <div className="p-3 tac-card tac-rail-gold flex items-center gap-3">
                    <button
                      onClick={onOpenAvatar}
                      className="w-14 h-14 border-2 border-[#f5c400] overflow-hidden shrink-0 hover:opacity-90 chamfer-sm bg-black"
                    >
                      <AvatarGlyph avatar={profile.avatar} look={profile.look} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="text-base font-black italic truncate tracking-wide">{profile.nickname}</div>
                      <div className="text-[11px] text-white/60 tabular-nums font-mono">
                        Lv.{profile.level} · EXP {profile.exp}/{profile.level * 100}
                      </div>
                      <button
                        onClick={copyId}
                        className="mt-1 flex items-center gap-1 text-[11px] text-[#f5c400] font-mono tabular-nums hover:underline"
                      >
                        <span>ID: {profile.playerId}</span>
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="p-4 tac-card text-center tac-stripe">
                    <div className="flex items-center justify-center gap-2 text-lg font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
                      <span>STRIKE</span>
                      <Flame className="w-5 h-5" fill="#e0202a" />
                      <span>PASS</span>
                    </div>
                    <div className="text-[11px] text-white/60 mt-1 tracking-wide">
                      {lang === 'id' ? `Musim 1 Aktif · ${profile.wins} Menang` : `Season 1 Active · ${profile.wins} Wins`}
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="p-3 tac-card space-y-2.5">
                    <div className="flex items-center gap-3.5">
                      <RankEmblem rank={rankInfo.label} className="w-12 h-14 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] text-white/50 font-bold tracking-[0.14em]">
                          {lang === 'id' ? 'RANK MUSIM 1' : 'SEASON 1 RANK'}
                        </div>
                        <div className="text-lg font-black italic truncate" style={{ color: rankInfo.tier.color }}>
                          {rankInfo.label}
                        </div>
                        <div className="text-[11px] text-white/75 tabular-nums font-mono">
                          {profile.rankPoints.toLocaleString('en-US')} RP
                          {rankInfo.nextTier && (
                            <span className="text-white/45"> · {rankInfo.nextTier.name} ({rankInfo.nextTier.minPoints})</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="h-1.5 bg-white/10 overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{ width: `${rankInfo.progressPct}%`, backgroundColor: rankInfo.tier.color }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="p-2.5 tac-card">
                      <div className="text-xl font-black tabular-nums font-mono">{profile.totalKills}</div>
                      <div className="text-[9.5px] text-white/55 tracking-widest font-bold">{t.totalKills}</div>
                    </div>
                    <div className="p-2.5 tac-card">
                      <div className="text-xl font-black tabular-nums font-mono text-[#f5c400]">{winRate}%</div>
                      <div className="text-[9.5px] text-white/55 tracking-widest font-bold">{t.winRate}</div>
                    </div>
                    <div className="p-2.5 tac-card">
                      <div className="text-xl font-black tabular-nums font-mono">{kda}</div>
                      <div className="text-[9.5px] text-white/55 tracking-widest font-bold">{t.kdRatio}</div>
                    </div>
                    <div className="p-2.5 tac-card">
                      <div className="text-xl font-black tabular-nums font-mono">{profile.matches}</div>
                      <div className="text-[9.5px] text-white/55 tracking-widest font-bold">{t.totalMatches}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 1 && (
              <div className="space-y-1 max-w-md">
                {(lang === 'id'
                  ? [
                      ['Nickname', profile.nickname],
                      ['ID Pemain', profile.playerId],
                      ['Level', `Lv.${profile.level}`],
                      ['EXP', `${profile.exp} / ${profile.level * 100}`],
                      ['Rank', `${profile.rank} (${profile.rankPoints} RP)`],
                      ['Gold', profile.gold.toLocaleString('en-US')],
                      ['Ruby', profile.ruby.toLocaleString('en-US')],
                      ['Total Match', String(profile.matches)],
                      ['Kemenangan', String(profile.wins)],
                      ['Total Eliminasi', String(profile.totalKills)],
                      ['Total Damage', profile.totalDamage.toLocaleString('en-US')],
                      ['Skin Terbuka', String(profile.unlockedSkins.length)],
                      ['Tipe Akun', profile.accountType === 'email' ? 'Akun SP' : profile.accountType === 'guest' ? 'Tamu' : 'Lokal'],
                    ]
                  : [
                      ['Callsign', profile.nickname],
                      ['Player ID', profile.playerId],
                      ['Level', `Lv.${profile.level}`],
                      ['EXP', `${profile.exp} / ${profile.level * 100}`],
                      ['Rank', `${profile.rank} (${profile.rankPoints} RP)`],
                      ['Gold', profile.gold.toLocaleString('en-US')],
                      ['Ruby', profile.ruby.toLocaleString('en-US')],
                      ['Matches Played', String(profile.matches)],
                      ['Victories', String(profile.wins)],
                      ['Total Eliminations', String(profile.totalKills)],
                      ['Total Damage', profile.totalDamage.toLocaleString('en-US')],
                      ['Unlocked Skins', String(profile.unlockedSkins.length)],
                      ['Account Type', profile.accountType === 'email' ? 'SP Account' : profile.accountType === 'guest' ? 'Guest' : 'Local'],
                    ]
                ).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between py-2 px-3 border-b border-white/10 text-xs sm:text-sm">
                    <span className="text-white/60">{k}</span>
                    <span className="font-bold tabular-nums font-mono">{v}</span>
                  </div>
                ))}
              </div>
            )}

            {tab === 2 && (
              <div className="space-y-2">
                {profile.matchHistory.length === 0 ? (
                  <div className="py-12 text-center text-sm text-white/50">{t.noMatches}</div>
                ) : (
                  profile.matchHistory.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 tac-card flex items-center justify-between gap-3 ${
                        m.booyah ? 'tac-rail-gold' : 'border-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-black italic ${m.booyah ? 'text-[#f5c400]' : 'text-white'}`}>
                            {m.booyah ? 'VICTORY #1' : `#${m.placement}/${m.totalPlayers}`}
                          </span>
                          <span className="text-xs text-white/70 truncate">{m.mode} · {m.mapName}</span>
                        </div>
                        <div className="text-[11px] text-white/55 tabular-nums font-mono mt-0.5">
                          {m.kills} KILLS · {m.damage} DMG · +{m.goldEarned}G · +{m.expEarned} EXP
                        </div>
                      </div>
                      {m.rankDelta !== 0 && (
                        <div className={`text-xs font-black tabular-nums font-mono ${m.rankDelta > 0 ? 'text-[#34d399]' : 'text-[#f87171]'}`}>
                          {m.rankDelta > 0 ? `+${m.rankDelta}` : m.rankDelta} RP
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="p-3 bg-[#080a0f] border-t border-white/12 flex justify-between items-center">
            <button onClick={onOpenAvatar} className="text-xs font-bold text-white/75 hover:text-[#f5c400] px-3 py-1.5 tracking-wide">
              {t.changeAvatar}
            </button>
            <button onClick={share} className="h-9 px-6 tac-btn-primary text-xs tracking-wider">
              {t.shareProfile}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== VAULT PAGE (3D GEAR & APPEARANCE) ==================== */
type VaultTabId = 'outfit' | 'headgear' | 'mask' | 'backpack' | 'neck' | 'colors' | 'bundles';
type ColorKey = 'hair' | 'glasses' | 'scarf' | 'jacket' | 'pants' | 'boots';

export function VaultOverlay({
  profile,
  lang = 'en',
  onUpdateLook,
  onResetLook,
  onClose,
}: {
  profile: PlayerProfile;
  lang?: LanguageId;
  onUpdateLook: (patch: Partial<CharacterLook>) => void;
  onResetLook: () => void;
  onClose: () => void;
}) {
  const t = getT(lang);
  const [tab, setTab] = useState<VaultTabId>('outfit');
  const [colorKey, setColorKey] = useState<ColorKey>('jacket');

  const tabs: Array<{ id: VaultTabId; label: string; icon: typeof Shield }> = [
    { id: 'outfit', label: t.tabOutfit, icon: Shield },
    { id: 'headgear', label: t.tabHeadgear, icon: HardHat },
    { id: 'mask', label: t.tabMask, icon: User },
    { id: 'backpack', label: t.tabBackpack, icon: Package },
    { id: 'neck', label: t.tabNeck, icon: Layers },
    { id: 'colors', label: t.tabColors, icon: Palette },
    { id: 'bundles', label: t.tabBundles, icon: Sparkles },
  ];

  const colorCats: Array<{ key: ColorKey; label: string }> =
    lang === 'id'
      ? [
          { key: 'jacket', label: 'Jaket' },
          { key: 'pants', label: 'Celana' },
          { key: 'scarf', label: 'Aksen/Syal' },
          { key: 'hair', label: 'Rambut' },
          { key: 'boots', label: 'Sepatu' },
          { key: 'glasses', label: 'Kacamata' },
        ]
      : [
          { key: 'jacket', label: 'Armor' },
          { key: 'pants', label: 'Pants' },
          { key: 'scarf', label: 'Accent' },
          { key: 'hair', label: 'Hair' },
          { key: 'boots', label: 'Boots' },
          { key: 'glasses', label: 'Optics' },
        ];

  const curOutfit = profile.look.outfitStyle || 'tactical';
  const curHead = profile.look.headgear || 'hair';
  const curMask = profile.look.mask || 'half';
  const curPack = profile.look.backpack || 'pack';
  const curNeck = profile.look.scarfStyle || 'scarf';

  return (
    <div className="absolute inset-0 z-20 flex flex-col pointer-events-none">
      <PageHeader profile={profile} title={t.vaultTitle} onClose={onClose} />
      <div className="flex-1 flex flex-col md:flex-row justify-between items-stretch p-3 sm:p-5 short:p-2 overflow-hidden gap-3">
        {/* Bottom-left reset button */}
        <div className="hidden md:flex flex-col justify-end pointer-events-auto">
          <p className="text-[11px] text-white/60 mb-2 tracking-wide">{t.vaultRotateHint}</p>
          <button
            onClick={() => {
              audio.click();
              onResetLook();
            }}
            className="h-9 px-4 tac-card hover:border-[#f5c400] flex items-center gap-2 text-xs font-bold tracking-wider w-fit"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#f5c400]" />
            <span>{t.resetOutfit}</span>
          </button>
        </div>

        {/* Right Gear Drawer (properly docked right on Android landscape) */}
        <div className="mt-auto md:mt-0 short:mt-0 short:ml-auto w-full md:w-[376px] short:w-[min(56vw,340px)] tac-panel-accent flex flex-col pointer-events-auto max-h-[58vh] md:max-h-full short:max-h-full overflow-hidden">
          <div className="grid grid-cols-4 sm:grid-cols-7 md:grid-cols-4 short:grid-cols-4 gap-1 p-1.5 bg-[#080a0f] border-b border-white/12 shrink-0">
            {tabs.map((c) => {
              const Icon = c.icon;
              const active = tab === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    audio.click();
                    setTab(c.id);
                  }}
                  className={`py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-bold tracking-wider chamfer-sm transition-colors ${
                    active ? 'bg-[#f5c400] text-[#0c0e13]' : 'bg-white/5 text-white/65 hover:text-white hover:bg-white/10'
                  }`}
                  style={{ fontFamily: 'var(--font-tech)' }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate">{c.label}</span>
                </button>
              );
            })}
          </div>

          {/* Body Type (Male / Female) Quick Selector */}
          <div className="grid grid-cols-2 gap-1.5 px-3 pt-2 pb-1 bg-[#0b0e16] border-b border-white/10 shrink-0">
            {(['male', 'female'] as const).map((bt) => {
              const active = (profile.look.bodyType || 'male') === bt;
              const label = bt === 'female' ? (lang === 'id' ? 'WANITA (FEMALE)' : 'FEMALE') : (lang === 'id' ? 'PRIA (MALE)' : 'MALE');
              return (
                <button
                  key={bt}
                  onClick={() => {
                    audio.click(920);
                    onUpdateLook({
                      bodyType: bt,
                      ...(bt === 'female' && (!profile.look.hairStyle || profile.look.hairStyle === 'spiky')
                        ? { hairStyle: 'ponytail', headgear: 'hair' }
                        : {}),
                    });
                  }}
                  className={`h-7 text-[10px] font-black tracking-widest chamfer-sm border transition-colors ${
                    active
                      ? bt === 'female'
                        ? 'bg-[#ec4899]/25 border-[#f472b6] text-[#fbcfe8]'
                        : 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#bae6fd]'
                      : 'bg-white/5 border-white/10 text-white/55 hover:text-white'
                  }`}
                  style={{ fontFamily: 'var(--font-tech)' }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-3 short:p-2 space-y-2">
            {tab === 'outfit' && (
              <div className="space-y-2">
                {OUTFIT_STYLES.map((item) => {
                  const active = curOutfit === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        audio.click(860);
                        onUpdateLook({ outfitStyle: item.id });
                      }}
                      className={`w-full p-2.5 tac-card flex items-center justify-between gap-2 text-left transition-colors ${
                        active ? 'border-[#f5c400] bg-[#242012] tac-rail-gold' : 'hover:border-white/35'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black italic tracking-wide text-white">{item.name}</div>
                        <div className="text-[10.5px] text-white/55 truncate">{item.desc}</div>
                      </div>
                      <span
                        className={`text-[9.5px] font-black px-2 py-0.5 shrink-0 chamfer-sm ${
                          active ? 'bg-[#f5c400] text-[#111]' : 'bg-white/10 text-white/65'
                        }`}
                      >
                        {active ? t.equipped : t.select}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'headgear' && (
              <div className="grid grid-cols-2 gap-2">
                {HEADGEAR_STYLES.map((item) => {
                  const active = curHead === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        audio.click(860);
                        onUpdateLook({ headgear: item.id });
                      }}
                      className={`p-3 tac-card text-left transition-colors ${
                        active ? 'border-[#f5c400] bg-[#242012] tac-rail-gold' : 'hover:border-white/35'
                      }`}
                    >
                      <div className="text-xs font-black italic tracking-wide truncate">{item.name}</div>
                      <div className={`text-[9.5px] font-bold mt-1 ${active ? 'text-[#f5c400]' : 'text-white/45'}`}>
                        {active ? t.equipped : t.select}
                      </div>
                    </button>
                  );
                })}
                <div className="col-span-2 pt-2 mt-1 border-t border-white/10">
                  <div className="text-[10px] font-black tracking-widest text-white/60 mb-1.5 uppercase">
                    {lang === 'id' ? 'Gaya Rambut' : 'Hair Style'}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {HAIR_STYLES.map((hs) => {
                      const active = (profile.look.hairStyle || 'spiky') === hs.id;
                      return (
                        <button
                          key={hs.id}
                          onClick={() => {
                            audio.click(900);
                            onUpdateLook({ hairStyle: hs.id, headgear: 'hair' });
                          }}
                          className={`py-2 px-2.5 tac-card text-left transition-colors ${
                            active ? 'border-[#f472b6] bg-[#2c1528]' : 'hover:border-white/35'
                          }`}
                        >
                          <div className="text-[11px] font-black italic text-white truncate">{hs.name}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === 'mask' && (
              <div className="grid grid-cols-2 gap-2">
                {MASK_STYLES.map((item) => {
                  const active = curMask === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        audio.click(860);
                        onUpdateLook({ mask: item.id });
                      }}
                      className={`p-3 tac-card text-left transition-colors ${
                        active ? 'border-[#f5c400] bg-[#242012] tac-rail-gold' : 'hover:border-white/35'
                      }`}
                    >
                      <div className="text-xs font-black italic tracking-wide truncate">{item.name}</div>
                      <div className={`text-[9.5px] font-bold mt-1 ${active ? 'text-[#f5c400]' : 'text-white/45'}`}>
                        {active ? t.equipped : t.select}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'backpack' && (
              <div className="grid grid-cols-2 gap-2">
                {BACKPACK_STYLES.map((item) => {
                  const active = curPack === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        audio.click(860);
                        onUpdateLook({ backpack: item.id });
                      }}
                      className={`p-3 tac-card text-left transition-colors ${
                        active ? 'border-[#f5c400] bg-[#242012] tac-rail-gold' : 'hover:border-white/35'
                      }`}
                    >
                      <div className="text-xs font-black italic tracking-wide truncate">{item.name}</div>
                      <div className={`text-[9.5px] font-bold mt-1 ${active ? 'text-[#f5c400]' : 'text-white/45'}`}>
                        {active ? t.equipped : t.select}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'neck' && (
              <div className="grid grid-cols-1 gap-2">
                {SCARF_STYLES.map((item) => {
                  const active = curNeck === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        audio.click(860);
                        onUpdateLook({ scarfStyle: item.id });
                      }}
                      className={`p-3 tac-card flex items-center justify-between text-left transition-colors ${
                        active ? 'border-[#f5c400] bg-[#242012] tac-rail-gold' : 'hover:border-white/35'
                      }`}
                    >
                      <div className="text-xs font-black italic tracking-wide">{item.name}</div>
                      <span
                        className={`text-[9.5px] font-black px-2 py-0.5 chamfer-sm ${
                          active ? 'bg-[#f5c400] text-[#111]' : 'bg-white/10 text-white/65'
                        }`}
                      >
                        {active ? t.equipped : t.select}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'colors' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1">
                  {colorCats.map((ck) => (
                    <button
                      key={ck.key}
                      onClick={() => {
                        audio.click();
                        setColorKey(ck.key);
                      }}
                      className={`px-2.5 py-1 text-[10px] font-bold tracking-wider chamfer-sm ${
                        colorKey === ck.key ? 'bg-[#f5c400] text-[#111]' : 'bg-white/8 text-white/70 hover:text-white'
                      }`}
                    >
                      {ck.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {VAULT_COLORS[colorKey].map((color) => {
                    const active = profile.look[colorKey] === color;
                    return (
                      <button
                        key={color}
                        onClick={() => {
                          audio.click(900);
                          onUpdateLook({ [colorKey]: color });
                        }}
                        className={`h-14 tac-card flex flex-col items-center justify-center gap-1 transition-transform active:scale-95 ${
                          active ? 'border-[#f5c400] bg-[#262113]' : 'hover:border-white/40'
                        }`}
                      >
                        {color === 'none' ? (
                          <X className="w-5 h-5 text-[#ef4444]" />
                        ) : (
                          <span className="w-7 h-7 border border-white/30 chamfer-sm" style={{ backgroundColor: color }} />
                        )}
                        <span className="text-[9.5px] font-bold text-white/65">
                          {color === 'none' ? t.none : active ? t.equipped : t.select}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'bundles' && (
              <div className="grid grid-cols-2 gap-2">
                {PRESET_OUTFITS.map((o) => {
                  const active =
                    profile.look.jacket === o.look.jacket &&
                    profile.look.scarf === o.look.scarf &&
                    (profile.look.outfitStyle || 'tactical') === (o.look.outfitStyle || 'tactical') &&
                    (profile.look.headgear || 'hair') === (o.look.headgear || 'hair') &&
                    (profile.look.backpack || 'pack') === (o.look.backpack || 'pack');
                  return (
                    <button
                      key={o.name}
                      onClick={() => {
                        audio.click(860);
                        onUpdateLook(o.look);
                      }}
                      className={`p-2.5 tac-card text-left transition-colors ${
                        active ? 'border-[#f5c400] bg-[#242012] tac-rail-gold' : 'hover:border-white/35'
                      }`}
                    >
                      <div className="flex gap-1 mb-2">
                        {[o.look.jacket, o.look.scarf, o.look.pants, o.look.boots].map((col, idx) => (
                          <span key={idx} className="w-4 h-3.5 border border-black/40" style={{ backgroundColor: col }} />
                        ))}
                      </div>
                      <div className="text-[11px] font-extrabold italic truncate">{o.name}</div>
                      <div className="text-[9px] text-white/50 uppercase tracking-wider mt-0.5 truncate">
                        {o.look.outfitStyle || 'tactical'} · {o.look.headgear || 'hair'}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="p-2.5 bg-[#080a0f] border-t border-white/12 flex gap-2">
            <button onClick={onResetLook} className="md:hidden h-9 px-3 bg-white/10 text-xs font-bold chamfer-sm">
              {t.reset}
            </button>
            <button
              onClick={() => {
                audio.click();
                onClose();
              }}
              className="flex-1 h-9 tac-btn-primary text-xs tracking-wider"
            >
              {t.saveReturn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== ARMORY PAGE (3D WEAPON INSPECT) ==================== */
export function ArmoryOverlay({
  profile,
  lang = 'en',
  selectedWeapon,
  selectedSkin,
  onSelectWeapon,
  onSelectSkin,
  onEquip,
  onUnequip,
  onBuySkin,
  onUpdateWeaponCustom,
  onClose,
}: {
  profile: PlayerProfile;
  lang?: LanguageId;
  selectedWeapon: WeaponId;
  selectedSkin: WeaponSkinId;
  onSelectWeapon: (w: WeaponId) => void;
  onSelectSkin: (s: WeaponSkinId) => void;
  onEquip: (w: WeaponId, s: WeaponSkinId) => void;
  onUnequip: () => void;
  onBuySkin: (w: WeaponId, s: WeaponSkinId, currency: 'gold' | 'ruby', cost: number) => void;
  onUpdateWeaponCustom?: (w: WeaponId, patch: Partial<WeaponAttachments>) => void;
  onClose: () => void;
}) {
  const t = getT(lang);
  const isId = lang === 'id';
  const [category, setCategory] = useState<WeaponCategory>(WEAPONS[selectedWeapon].category);
  useEffect(() => {
    setCategory(WEAPONS[selectedWeapon].category);
  }, [selectedWeapon]);
  const filteredWeapons = WEAPON_LIST.filter((w) => w.category === category);
  const curWeapon = WEAPONS[selectedWeapon];
  const curSkin = WEAPON_SKINS[selectedSkin] || WEAPON_SKINS[0];
  const skinKey = `${selectedWeapon}:${selectedSkin}`;
  const isUnlocked = selectedSkin === 0 || profile.unlockedSkins.includes(skinKey);
  const isEquipped = profile.equippedWeapon?.weapon === selectedWeapon && profile.equippedWeapon?.skin === selectedSkin;
  const savedCustom = profile.weaponCustom?.[selectedWeapon];
  const curAttach: WeaponAttachments = {
    muzzle: savedCustom?.muzzle || 'none',
    scope: savedCustom?.scope || curWeapon.defaultScope || 1,
    mag: savedCustom?.mag || 1,
    grip: savedCustom?.grip || 'none',
  };
  const calcFalloffDmg = (dist: number) => {
    const start = curWeapon.falloffStart;
    const maxR = Math.max(start + 10, curWeapon.range);
    const ratio = dist <= start
      ? 1
      : Math.max(curWeapon.minDamageRatio, 1 - ((dist - start) / (maxR - start)) * (1 - curWeapon.minDamageRatio));
    const perPellet = Math.max(1, Math.round(curWeapon.damage * ratio));
    return curWeapon.pellets > 1 ? `${perPellet}×${curWeapon.pellets}` : String(perPellet);
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col pointer-events-none">
      <PageHeader profile={profile} title={t.armoryTitle} onClose={onClose} />

      <div className="flex-1 flex flex-col justify-between p-3 sm:p-5 short:p-2 overflow-hidden gap-2">
        {/* Upper row: categories + weapon info */}
        <div className="flex items-start justify-between gap-2 sm:gap-3 min-h-0 flex-1 overflow-hidden">
          <div className="flex flex-col sm:flex-row gap-1.5 sm:gap-2 pointer-events-auto max-h-full min-h-0">
            <div className="flex sm:flex-col gap-1 tac-panel p-1 shrink-0 overflow-x-auto sm:overflow-y-auto">
              {WEAPON_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    audio.click();
                    setCategory(c.id);
                    const first = WEAPON_LIST.find((w) => w.category === c.id);
                    if (first) {
                      onSelectWeapon(first.id);
                      onSelectSkin(0);
                    }
                  }}
                  className={`px-2.5 sm:px-3 py-1.5 sm:py-2 short:py-1 text-[10px] sm:text-[10.5px] font-bold tracking-wider text-left chamfer-sm whitespace-nowrap transition-colors ${
                    category === c.id ? 'bg-[#f5c400] text-[#111]' : 'text-white/65 hover:text-white hover:bg-white/10'
                  }`}
                  style={{ fontFamily: 'var(--font-tech)' }}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="flex sm:flex-col gap-1.5 overflow-x-auto sm:overflow-y-auto pr-0.5 max-h-full">
              {filteredWeapons.map((w) => (
                <button
                  key={w.id}
                  onClick={() => {
                    audio.click();
                    onSelectWeapon(w.id);
                    onSelectSkin(0);
                  }}
                  className={`w-24 sm:w-28 short:w-24 p-2 short:p-1.5 tac-card shrink-0 transition-colors ${
                    selectedWeapon === w.id ? 'border-[#f5c400] tac-rail-gold' : 'hover:border-white/40'
                  }`}
                >
                  <div className="text-[11px] font-black italic text-left tracking-wide truncate">{w.name}</div>
                  <div className="h-7 short:h-5 mt-0.5">
                    <WeaponSilhouette weaponId={w.id} skinId={0} />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right Weapon Stats, Falloff Preview & Attachment Setup */}
          <div className="hidden sm:block w-68 short:w-56 max-h-full overflow-y-auto tac-panel-accent p-3 short:p-2 pointer-events-auto">
            <div className="text-lg short:text-sm font-black italic tracking-wide leading-tight" style={{ fontFamily: 'var(--font-tech)' }}>
              {curWeapon.name}
            </div>
            <div className="text-[10.5px] text-[#f5c400] font-bold mb-1 tracking-wider uppercase">{curSkin.name}</div>
            <p className="text-[10.5px] text-white/60 leading-snug mb-2 short:hidden">{curWeapon.description}</p>
            <div className="space-y-1">
              {[
                [t.damage, curWeapon.stats.damage],
                [t.fireRate, curWeapon.stats.rate],
                [t.range, curWeapon.stats.range],
                [t.accuracy, curWeapon.stats.accuracy],
                [t.mobility, curWeapon.stats.mobility],
              ].map(([label, val]) => (
                <div key={String(label)}>
                  <div className="flex justify-between text-[9.5px] text-white/75 mb-0.5 tabular-nums font-mono">
                    <span className="uppercase tracking-wider">{label}</span>
                    <span>{val}</span>
                  </div>
                  <div className="h-1 bg-white/10 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-[#e0202a] to-[#f5c400]" style={{ width: `${val}%` }} />
                  </div>
                </div>
              ))}
            </div>

            {/* Damage Falloff by Range */}
            <div className="mt-2 pt-2 border-t border-white/10">
              <div className="flex justify-between items-center text-[9px] font-black tracking-wider text-white/65 mb-1">
                <span>{isId ? 'DMG JARAK (FALLOFF)' : 'RANGE DAMAGE'}</span>
                <span className="text-[#38bdf8] font-mono">PEN {Math.round((curWeapon.armorPen || 0) * 100)}%</span>
              </div>
              <div className="grid grid-cols-3 gap-1 text-center font-mono">
                {[10, 35, 75].map((dist) => (
                  <div key={dist} className="bg-black/40 border border-white/10 py-0.5 px-1">
                    <div className="text-[8px] text-white/45">{dist}m</div>
                    <div className="text-[10px] font-black text-[#f5c400] tabular-nums">{calcFalloffDmg(dist)}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Per-Weapon Attachment Customization */}
            {onUpdateWeaponCustom && (
              <div className="mt-2 pt-2 border-t border-white/10 space-y-1.5">
                <div className="text-[9px] font-black tracking-wider text-[#f5c400]">
                  {isId ? 'KOSTUMISASI ATTACHMENT' : 'ATTACHMENTS SETUP'}
                </div>

                <div>
                  <div className="text-[8.5px] text-white/55 mb-0.5">SCOPE</div>
                  <div className="grid grid-cols-4 gap-1">
                    {([1, 2, 4, 8] as ScopeLevel[]).map((sc) => (
                      <button
                        key={sc}
                        onClick={() => { audio.click(640); onUpdateWeaponCustom(selectedWeapon, { scope: sc }); }}
                        className={`py-0.5 text-[9.5px] font-black border chamfer-sm transition-colors ${
                          curAttach.scope === sc
                            ? 'bg-[#f5c400] border-[#f5c400] text-[#111]'
                            : 'bg-white/5 border-white/15 text-white/70 hover:text-white'
                        }`}
                      >
                        {sc}x
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[8.5px] text-white/55 mb-0.5">MUZZLE</div>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      ['none', isId ? 'Polos' : 'None'],
                      ['silencer', 'Sil'],
                      ['compensator', 'Comp'],
                    ] as Array<[MuzzleType, string]>).map(([mz, lbl]) => (
                      <button
                        key={mz}
                        onClick={() => { audio.click(640); onUpdateWeaponCustom(selectedWeapon, { muzzle: mz }); }}
                        className={`py-0.5 text-[9px] font-black border chamfer-sm transition-colors ${
                          curAttach.muzzle === mz
                            ? 'bg-[#f5c400] border-[#f5c400] text-[#111]'
                            : 'bg-white/5 border-white/15 text-white/70 hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[8.5px] text-white/55 mb-0.5">GRIP</div>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      ['none', isId ? 'Polos' : 'None'],
                      ['foregrip', 'Fore'],
                      ['angled', 'Ang'],
                    ] as Array<[GripType, string]>).map(([gr, lbl]) => (
                      <button
                        key={gr}
                        onClick={() => { audio.click(640); onUpdateWeaponCustom(selectedWeapon, { grip: gr }); }}
                        className={`py-0.5 text-[9px] font-black border chamfer-sm transition-colors ${
                          curAttach.grip === gr
                            ? 'bg-[#f5c400] border-[#f5c400] text-[#111]'
                            : 'bg-white/5 border-white/15 text-white/70 hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[8.5px] text-white/55 mb-0.5">MAGAZINE</div>
                  <div className="grid grid-cols-3 gap-1">
                    {([1, 2, 3] as MagLevel[]).map((mg) => (
                      <button
                        key={mg}
                        onClick={() => { audio.click(640); onUpdateWeaponCustom(selectedWeapon, { mag: mg }); }}
                        className={`py-0.5 text-[9px] font-black border chamfer-sm transition-colors ${
                          curAttach.mag === mg
                            ? 'bg-[#f5c400] border-[#f5c400] text-[#111]'
                            : 'bg-white/5 border-white/15 text-white/70 hover:text-white'
                        }`}
                      >
                        Lv.{mg}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Skins & Equip Bar */}
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="text-center text-[11px] text-white/55 hidden sm:block short:hidden tracking-wide">
            {t.armoryRotateHint}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 tac-panel p-2.5 short:p-1.5">
            <div className="flex gap-2 overflow-x-auto pb-1 sm:pb-0">
              {WEAPON_SKINS.map((sk) => {
                const key = `${selectedWeapon}:${sk.id}`;
                const owned = sk.id === 0 || profile.unlockedSkins.includes(key);
                const eq = profile.equippedWeapon?.weapon === selectedWeapon && profile.equippedWeapon?.skin === sk.id;
                return (
                  <button
                    key={sk.id}
                    onClick={() => {
                      audio.click();
                      onSelectSkin(sk.id);
                    }}
                    className={`relative shrink-0 w-24 sm:w-28 short:w-24 h-16 short:h-12 p-1.5 tac-card transition-colors ${
                      selectedSkin === sk.id ? 'border-[#f5c400] bg-[#242012]' : 'hover:border-white/35'
                    }`}
                  >
                    <WeaponSilhouette weaponId={selectedWeapon} skinId={sk.id} className="w-full h-9 short:h-6" />
                    <div className="text-[9.5px] font-bold truncate mt-0.5">{sk.name}</div>
                    {!owned && (
                      <span className="absolute top-1 right-1 text-white/70">
                        <Lock className="w-3 h-3" />
                      </span>
                    )}
                    {eq && (
                      <span className="absolute top-1 right-1 bg-[#f5c400] text-[#111] p-0.5">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {profile.equippedWeapon && isEquipped && (
                <button
                  onClick={() => {
                    audio.click();
                    onUnequip();
                  }}
                  className="h-10 short:h-8 px-4 bg-white/10 hover:bg-white/20 text-xs font-bold chamfer-sm"
                >
                  {t.unequip}
                </button>
              )}
              {isUnlocked ? (
                <button
                  disabled={isEquipped}
                  onClick={() => {
                    audio.click(880);
                    onEquip(selectedWeapon, selectedSkin);
                  }}
                  className={`h-10 short:h-8 px-6 font-black italic text-xs tracking-wider ${
                    isEquipped ? 'bg-[#2a2d36] text-white/45 cursor-not-allowed chamfer-sm' : 'tac-btn-primary'
                  }`}
                >
                  {isEquipped ? t.equipped : t.equipWeapon}
                </button>
              ) : (
                <button
                  onClick={() => {
                    audio.click();
                    if (curSkin.priceGold) onBuySkin(selectedWeapon, selectedSkin, 'gold', curSkin.priceGold);
                    else if (curSkin.priceRuby) onBuySkin(selectedWeapon, selectedSkin, 'ruby', curSkin.priceRuby);
                  }}
                  className="h-10 short:h-8 px-5 tac-btn-danger text-xs flex items-center gap-1.5"
                >
                  {curSkin.priceGold ? (
                    <>
                      <Coins className="w-3.5 h-3.5 text-[#f5c400]" />
                      <span>{t.buy} {curSkin.priceGold.toLocaleString('en-US')}</span>
                    </>
                  ) : (
                    <>
                      <Gem className="w-3.5 h-3.5 text-[#e9d5ff]" />
                      <span>{t.buy} {curSkin.priceRuby}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
