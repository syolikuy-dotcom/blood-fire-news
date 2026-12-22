import { useState } from 'react';
import {
  X,
  Coins,
  Gem,
  Check,
  Lock,
  Copy,
  RotateCcw,
  Ticket,
  Trophy,
  Sparkles,
  Flame,
  Volume2,
  VolumeX,
  LogOut,
  Shield,
  Target,
  Crosshair,
  ChevronRight,
  Zap,
} from 'lucide-react';
import {
  AVATARS,
  DAILY_MISSIONS,
  GAME_MODES,
  OPERATORS,
  PRESET_OUTFITS,
  ROYALE_PRIZES,
  SHOP_ITEMS,
  VAULT_COLORS,
  WEAPON_CATEGORIES,
  WEAPON_LIST,
  WEAPON_SKINS,
  WEAPONS,
  hashRedeemCode,
  REDEEM_REWARDS,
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
  RoyalePrize,
  ShopItem,
  WeaponCategory,
  WeaponId,
  WeaponSkinId,
} from '../types/game';
import { AvatarGlyph, RankEmblem, WeaponSilhouette } from './Icons';

function PageHeader({
  profile,
  title,
  onClose,
}: {
  profile: PlayerProfile;
  title: string;
  onClose: () => void;
}) {
  return (
    <div className="h-12 px-3 sm:px-5 bg-[#0b0d12]/92 border-b border-white/10 flex items-center justify-between gap-3 pointer-events-auto">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 border border-[#f5c400] overflow-hidden shrink-0">
          <AvatarGlyph avatar={profile.avatar} look={profile.look} />
        </div>
        <div className="min-w-0 hidden sm:block">
          <div className="text-xs font-black italic truncate leading-tight">{profile.nickname}</div>
          <div className="text-[10px] text-white/55 tabular-nums">Lv.{profile.level}</div>
        </div>
        <div className="flex items-center gap-3 ml-2 text-xs font-bold tabular-nums">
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

      <div className="flex items-center gap-3 shrink-0">
        <span className="text-xs sm:text-sm font-black italic tracking-widest text-[#f5c400]">
          {title}
        </span>
        <button
          onClick={() => {
            audio.click();
            onClose();
          }}
          aria-label="Tutup"
          className="w-8 h-8 flex items-center justify-center text-[#ff5a36] hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

/* ==================== PROFILE PAGE ==================== */
export function ProfileOverlay({
  profile,
  onClose,
  onOpenAvatar,
  onToast,
}: {
  profile: PlayerProfile;
  onClose: () => void;
  onOpenAvatar: () => void;
  onToast: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}) {
  const [tab, setTab] = useState<0 | 1 | 2>(0);
  const kda = profile.matches > 0 ? (profile.totalKills / Math.max(1, profile.matches - profile.wins)).toFixed(2) : '0.00';
  const winRate = profile.matches > 0 ? Math.round((profile.wins / profile.matches) * 100) : 0;

  const copyId = () => {
    try {
      navigator.clipboard.writeText(profile.playerId);
    } catch {
      // ignore
    }
    onToast(`ID ${profile.playerId} disalin`, 'success');
  };

  const share = () => {
    const text = `Blood Fire | ${profile.nickname} | ID: ${profile.playerId} | Rank: ${profile.rank} | Kills: ${profile.totalKills}`;
    try {
      navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    onToast('Profil disalin ke clipboard', 'success');
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col pointer-events-none">
      <PageHeader profile={profile} title="PROFIL" onClose={onClose} />
      <div className="flex-1 flex flex-col md:flex-row justify-end items-stretch p-3 sm:p-5 gap-4 overflow-hidden">
        <div className="w-full md:w-[58%] lg:w-[56%] max-w-2xl bg-[#11131a]/92 border border-white/15 flex flex-col pointer-events-auto overflow-hidden">
          <div className="flex bg-[#090a0e] border-b border-white/10">
            {['GALERI', 'STATISTIK', 'RIWAYAT MATCH'].map((lb, idx) => (
              <button
                key={lb}
                onClick={() => {
                  audio.click();
                  setTab(idx as 0 | 1 | 2);
                }}
                className={`flex-1 h-10 text-xs font-black tracking-wider border-t-2 transition-colors ${
                  tab === idx
                    ? 'bg-[#e8eaee] text-[#14161a] border-[#f5c400]'
                    : 'text-white/60 hover:text-white border-transparent'
                }`}
              >
                {lb}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {tab === 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div className="p-3 bg-gradient-to-r from-[#2c2411] to-[#1a1814] border border-[#f5c400]/40 flex items-center gap-3">
                    <button
                      onClick={onOpenAvatar}
                      className="w-14 h-14 border-2 border-[#f5c400] overflow-hidden shrink-0 hover:opacity-90"
                    >
                      <AvatarGlyph avatar={profile.avatar} look={profile.look} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="text-base font-black italic truncate">{profile.nickname}</div>
                      <div className="text-xs text-white/65 tabular-nums">Lv.{profile.level} · EXP {profile.exp}/{profile.level * 100}</div>
                      <button
                        onClick={copyId}
                        className="mt-1 flex items-center gap-1 text-[11px] text-[#f5c400] font-mono tabular-nums"
                      >
                        <span>ID: {profile.playerId}</span>
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="p-4 bg-[#191b24] border border-[#f5c400]/30 text-center">
                    <div className="flex items-center justify-center gap-2 text-lg font-black italic text-[#f5c400]">
                      <span>BLOOD</span>
                      <Flame className="w-5 h-5" fill="#e0202a" />
                      <span>PASS</span>
                    </div>
                    <div className="text-xs text-white/55 mt-1">Musim 1 Aktif · {profile.wins} Booyah</div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="p-3 bg-[#181b24] border border-white/10 flex items-center gap-4">
                    <RankEmblem rank={profile.rank} className="w-12 h-14 shrink-0" />
                    <div>
                      <div className="text-[11px] text-white/55 font-bold">RANKED MUSIM 1</div>
                      <div className="text-lg font-black italic text-[#f5c400]">{profile.rank}</div>
                      <div className="text-xs text-white/75 tabular-nums">Skor: {profile.rankPoints} RP</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-center">
                    <div className="p-3 bg-[#181b24] border border-white/10">
                      <div className="text-lg font-black tabular-nums">{profile.totalKills}</div>
                      <div className="text-[10px] text-white/55">TOTAL KILL</div>
                    </div>
                    <div className="p-3 bg-[#181b24] border border-white/10">
                      <div className="text-lg font-black tabular-nums text-[#f5c400]">{winRate}%</div>
                      <div className="text-[10px] text-white/55">WIN RATE</div>
                    </div>
                    <div className="p-3 bg-[#181b24] border border-white/10">
                      <div className="text-lg font-black tabular-nums">{kda}</div>
                      <div className="text-[10px] text-white/55">RASIO K/D</div>
                    </div>
                    <div className="p-3 bg-[#181b24] border border-white/10">
                      <div className="text-lg font-black tabular-nums">{profile.matches}</div>
                      <div className="text-[10px] text-white/55">TOTAL MATCH</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 1 && (
              <div className="space-y-1.5 max-w-md">
                {[
                  ['Nickname', profile.nickname],
                  ['ID Pemain', profile.playerId],
                  ['Level', `Lv.${profile.level}`],
                  ['EXP', `${profile.exp} / ${profile.level * 100}`],
                  ['Rank', `${profile.rank} (${profile.rankPoints} RP)`],
                  ['Gold', profile.gold.toLocaleString('id-ID')],
                  ['Ruby', profile.ruby.toLocaleString('id-ID')],
                  ['Total Match', String(profile.matches)],
                  ['Booyah / Menang', String(profile.wins)],
                  ['Total Eliminasi', String(profile.totalKills)],
                  ['Total Damage', profile.totalDamage.toLocaleString('id-ID')],
                  ['Skin Terbuka', String(profile.unlockedSkins.length)],
                  ['Tipe Akun', profile.accountType === 'email' ? 'Akun BF' : profile.accountType === 'guest' ? 'Guest' : 'Lokal'],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between py-2 px-3 border-b border-white/10 text-xs sm:text-sm">
                    <span className="text-white/60">{k}</span>
                    <span className="font-bold tabular-nums">{v}</span>
                  </div>
                ))}
              </div>
            )}

            {tab === 2 && (
              <div className="space-y-2">
                {profile.matchHistory.length === 0 ? (
                  <div className="py-12 text-center text-sm text-white/50">
                    Belum ada pertandingan selesai. Tekan MULAI untuk bertarung!
                  </div>
                ) : (
                  profile.matchHistory.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 border flex items-center justify-between gap-3 ${
                        m.booyah ? 'bg-[#2b2210] border-[#f5c400]/50' : 'bg-[#171922] border-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-black italic ${m.booyah ? 'text-[#f5c400]' : 'text-white'}`}>
                            {m.booyah ? 'BOOYAH! #1' : `#${m.placement}/${m.totalPlayers}`}
                          </span>
                          <span className="text-xs text-white/70 truncate">{m.mode} · {m.mapName}</span>
                        </div>
                        <div className="text-[11px] text-white/55 tabular-nums mt-0.5">
                          {m.kills} Kill · {m.damage} DMG · +{m.goldEarned}G · +{m.expEarned} EXP
                        </div>
                      </div>
                      {m.rankDelta !== 0 && (
                        <div className={`text-xs font-black tabular-nums ${m.rankDelta > 0 ? 'text-[#34d399]' : 'text-[#f87171]'}`}>
                          {m.rankDelta > 0 ? `+${m.rankDelta}` : m.rankDelta} RP
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="p-3 bg-[#090a0e] border-t border-white/10 flex justify-between items-center">
            <button onClick={onOpenAvatar} className="text-xs font-bold text-white/75 hover:text-[#f5c400] px-3 py-1.5">
              Ubah Foto Profil
            </button>
            <button
              onClick={share}
              className="h-9 px-6 bg-[#f5c400] hover:bg-[#ffd22b] text-[#111] font-black italic text-xs tracking-wider"
            >
              BAGIKAN
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== VAULT PAGE (3D FASHION) ==================== */
const VAULT_CATS: Array<{ key: keyof CharacterLook | 'outfit'; label: string }> = [
  { key: 'hair', label: 'Rambut' },
  { key: 'glasses', label: 'Kacamata' },
  { key: 'scarf', label: 'Syal' },
  { key: 'jacket', label: 'Jaket' },
  { key: 'pants', label: 'Celana' },
  { key: 'boots', label: 'Sepatu' },
  { key: 'outfit', label: 'Setelan' },
];

export function VaultOverlay({
  profile,
  onUpdateLook,
  onResetLook,
  onClose,
}: {
  profile: PlayerProfile;
  onUpdateLook: (patch: Partial<CharacterLook>) => void;
  onResetLook: () => void;
  onClose: () => void;
}) {
  const [cat, setCat] = useState<keyof CharacterLook | 'outfit'>('hair');

  return (
    <div className="absolute inset-0 z-20 flex flex-col pointer-events-none">
      <PageHeader profile={profile} title="VAULT" onClose={onClose} />
      <div className="flex-1 flex flex-col md:flex-row justify-between items-stretch p-3 sm:p-5 overflow-hidden">
        {/* Bottom-left reset button */}
        <div className="hidden md:flex flex-col justify-end pointer-events-auto">
          <p className="text-xs text-white/60 mb-2">Geser karakter 3D untuk memutar</p>
          <button
            onClick={() => {
              audio.click();
              onResetLook();
            }}
            className="h-9 px-4 bg-[#14161c]/95 border border-white/25 hover:border-[#f5c400] flex items-center gap-2 text-xs font-bold w-fit"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>RESET TAMPILAN</span>
          </button>
        </div>

        {/* Right Customization Drawer */}
        <div className="mt-auto md:mt-0 w-full md:w-[340px] bg-[#10121a]/92 border border-white/15 flex flex-col pointer-events-auto max-h-[54vh] md:max-h-full">
          <div className="flex flex-wrap gap-1 p-2 bg-[#090a0e] border-b border-white/10">
            {VAULT_CATS.map((c) => (
              <button
                key={c.key}
                onClick={() => {
                  audio.click();
                  setCat(c.key);
                }}
                className={`px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                  cat === c.key ? 'bg-[#f5c400] text-[#111]' : 'bg-white/5 text-white/70 hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {cat === 'outfit' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 gap-2">
                {PRESET_OUTFITS.map((o) => {
                  const active = (Object.keys(o.look) as Array<keyof CharacterLook>).every(
                    (k) => profile.look[k] === o.look[k],
                  );
                  return (
                    <button
                      key={o.name}
                      onClick={() => {
                        audio.click(860);
                        onUpdateLook(o.look);
                      }}
                      className={`p-2.5 border text-left transition-colors ${
                        active ? 'border-[#f5c400] bg-[#2a2414]' : 'border-white/15 bg-[#181b24] hover:border-white/35'
                      }`}
                    >
                      <div className="flex gap-1 mb-2">
                        {[o.look.jacket, o.look.scarf, o.look.pants, o.look.boots].map((col, idx) => (
                          <span key={idx} className="w-4 h-4 rounded-sm border border-black/40" style={{ backgroundColor: col }} />
                        ))}
                      </div>
                      <div className="text-[11px] font-bold truncate">{o.name}</div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {VAULT_COLORS[cat].map((color) => {
                  const active = profile.look[cat] === color;
                  return (
                    <button
                      key={color}
                      onClick={() => {
                        audio.click(900);
                        onUpdateLook({ [cat]: color });
                      }}
                      className={`h-16 border-2 flex flex-col items-center justify-center gap-1 transition-transform active:scale-95 ${
                        active ? 'border-[#f5c400] bg-[#292416]' : 'border-white/15 bg-[#181b24] hover:border-white/40'
                      }`}
                    >
                      {color === 'none' ? (
                        <X className="w-6 h-6 text-[#ef4444]" />
                      ) : (
                        <span className="w-8 h-8 rounded-full border border-white/25" style={{ backgroundColor: color }} />
                      )}
                      <span className="text-[10px] text-white/65">{color === 'none' ? 'Tanpa' : active ? 'Dipakai' : 'Pilih'}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="p-2.5 bg-[#090a0e] border-t border-white/10 flex gap-2">
            <button
              onClick={onResetLook}
              className="md:hidden h-9 px-3 bg-white/10 text-xs font-bold"
            >
              Reset
            </button>
            <button
              onClick={() => {
                audio.click();
                onClose();
              }}
              className="flex-1 h-9 bg-[#f5c400] hover:bg-[#ffd22b] text-[#111] font-black italic text-xs tracking-wider"
            >
              SIMPAN & KEMBALI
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
  selectedWeapon,
  selectedSkin,
  onSelectWeapon,
  onSelectSkin,
  onEquip,
  onUnequip,
  onBuySkin,
  onClose,
}: {
  profile: PlayerProfile;
  selectedWeapon: WeaponId;
  selectedSkin: WeaponSkinId;
  onSelectWeapon: (w: WeaponId) => void;
  onSelectSkin: (s: WeaponSkinId) => void;
  onEquip: (w: WeaponId, s: WeaponSkinId) => void;
  onUnequip: () => void;
  onBuySkin: (w: WeaponId, s: WeaponSkinId, currency: 'gold' | 'ruby', cost: number) => void;
  onClose: () => void;
}) {
  const [category, setCategory] = useState<WeaponCategory>(WEAPONS[selectedWeapon].category);
  const filteredWeapons = WEAPON_LIST.filter((w) => w.category === category);
  const curWeapon = WEAPONS[selectedWeapon];
  const curSkin = WEAPON_SKINS[selectedSkin] || WEAPON_SKINS[0];
  const skinKey = `${selectedWeapon}:${selectedSkin}`;
  const isUnlocked = selectedSkin === 0 || profile.unlockedSkins.includes(skinKey);
  const isEquipped = profile.equippedWeapon?.weapon === selectedWeapon && profile.equippedWeapon?.skin === selectedSkin;

  return (
    <div className="absolute inset-0 z-20 flex flex-col pointer-events-none">
      <PageHeader profile={profile} title="ARMORY 3D" onClose={onClose} />

      <div className="flex-1 flex flex-col justify-between p-3 sm:p-5 overflow-hidden">
        {/* Upper row: categories + weapon info */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-2 pointer-events-auto">
            <div className="flex sm:flex-col gap-1 bg-[#0b0d12]/90 p-1 border border-white/15">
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
                  className={`px-3 py-1.5 sm:py-2 text-[11px] font-black tracking-wide text-left transition-colors ${
                    category === c.id ? 'bg-[#f5c400] text-[#111]' : 'text-white/70 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="flex sm:flex-col gap-1.5">
              {filteredWeapons.map((w) => (
                <button
                  key={w.id}
                  onClick={() => {
                    audio.click();
                    onSelectWeapon(w.id);
                    onSelectSkin(0);
                  }}
                  className={`w-24 sm:w-28 p-2 border bg-[#11131a]/92 transition-colors ${
                    selectedWeapon === w.id ? 'border-[#f5c400]' : 'border-white/15 hover:border-white/40'
                  }`}
                >
                  <div className="text-[11px] font-black text-left">{w.name}</div>
                  <div className="h-7 mt-0.5">
                    <WeaponSilhouette weaponId={w.id} skinId={0} />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right Weapon Stats */}
          <div className="hidden sm:block w-64 bg-[#0b0d12]/90 border border-white/15 p-3.5 pointer-events-auto">
            <div className="text-xl font-black italic tracking-wide">{curWeapon.name}</div>
            <div className="text-xs text-[#f5c400] font-semibold mb-1.5">{curSkin.name}</div>
            <p className="text-[11px] text-white/65 leading-snug mb-3">{curWeapon.description}</p>
            <div className="space-y-1.5">
              {[
                ['Damage', curWeapon.stats.damage],
                ['Rate of Fire', curWeapon.stats.rate],
                ['Jarak', curWeapon.stats.range],
                ['Akurasi', curWeapon.stats.accuracy],
                ['Mobilitas', curWeapon.stats.mobility],
              ].map(([label, val]) => (
                <div key={String(label)}>
                  <div className="flex justify-between text-[10px] text-white/75 mb-0.5 tabular-nums">
                    <span>{label}</span>
                    <span>{val}</span>
                  </div>
                  <div className="h-1.5 bg-white/10 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-[#e0202a] to-[#f5c400]" style={{ width: `${val}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Skins & Equip Bar */}
        <div className="pointer-events-auto flex flex-col gap-2.5">
          <div className="text-center text-[11px] text-white/55 hidden sm:block">
            Geser senjata 3D untuk memutar 360°
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 bg-[#0b0d12]/92 border border-white/15 p-2.5">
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
                    className={`relative shrink-0 w-24 sm:w-28 h-16 p-1.5 border-2 bg-[#161922] transition-colors ${
                      selectedSkin === sk.id ? 'border-[#f5c400]' : 'border-white/15 hover:border-white/35'
                    }`}
                  >
                    <WeaponSilhouette weaponId={selectedWeapon} skinId={sk.id} className="w-full h-9" />
                    <div className="text-[10px] font-bold truncate mt-0.5">{sk.name}</div>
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
                  className="h-10 px-4 bg-white/10 hover:bg-white/20 text-xs font-bold"
                >
                  LEPAS
                </button>
              )}
              {isUnlocked ? (
                <button
                  disabled={isEquipped}
                  onClick={() => {
                    audio.click(880);
                    onEquip(selectedWeapon, selectedSkin);
                  }}
                  className={`h-10 px-6 font-black italic text-xs tracking-wider ${
                    isEquipped
                      ? 'bg-[#2a2d36] text-white/45 cursor-not-allowed'
                      : 'bg-[#f5c400] hover:bg-[#ffd22b] text-[#111]'
                  }`}
                >
                  {isEquipped ? 'DIPAKAI' : 'PAKAI SENJATA'}
                </button>
              ) : (
                <button
                  onClick={() => {
                    audio.click();
                    if (curSkin.priceGold) onBuySkin(selectedWeapon, selectedSkin, 'gold', curSkin.priceGold);
                    else if (curSkin.priceRuby) onBuySkin(selectedWeapon, selectedSkin, 'ruby', curSkin.priceRuby);
                  }}
                  className="h-10 px-5 bg-[#e0202a] hover:bg-[#ff2c36] text-white font-black text-xs flex items-center gap-1.5"
                >
                  {curSkin.priceGold ? (
                    <>
                      <Coins className="w-3.5 h-3.5 text-[#f5c400]" />
                      <span>BELI {curSkin.priceGold.toLocaleString('id-ID')}</span>
                    </>
                  ) : (
                    <>
                      <Gem className="w-3.5 h-3.5 text-[#e9d5ff]" />
                      <span>BELI {curSkin.priceRuby}</span>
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

/* ==================== REDEEM PAGE ==================== */
export function RedeemOverlay({
  profile,
  onRedeem,
  onClose,
}: {
  profile: PlayerProfile;
  onRedeem: (code: string, gold: number, ruby: number) => Promise<boolean>;
  onClose: () => void;
}) {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reward, setReward] = useState<[number, number] | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase().replace(/\s+/g, '');
    if (!clean) {
      setOk(false);
      setMsg('Masukkan kode terlebih dahulu.');
      return;
    }
    const rw = REDEEM_REWARDS[hashRedeemCode('bf|' + clean)];
    if (!rw) {
      setOk(false);
      setMsg('Kode tidak valid atau sudah kedaluwarsa.');
      return;
    }
    if (profile.redeemedCodes.includes(clean)) {
      setOk(false);
      setMsg('Kode ini sudah pernah kamu gunakan.');
      return;
    }
    setBusy(true);
    const success = await onRedeem(clean, rw[0], rw[1]);
    setBusy(false);
    if (!success) {
      setOk(false);
      setMsg('Kode sudah pernah diklaim di akun ini.');
      return;
    }
    setOk(true);
    setMsg('Hadiah berhasil dikirim ke akunmu!');
    setCode('');
    setReward(rw);
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col pointer-events-none bg-gradient-to-br from-[#090a0e]/88 via-[#180a0e]/80 to-[#090a0e]/90">
      <PageHeader profile={profile} title="REDEEM KODE" onClose={onClose} />
      <div className="flex-1 flex flex-col items-center justify-center p-6 pointer-events-auto">
        <form onSubmit={handleSubmit} className="w-full max-w-lg text-center">
          <Ticket className="w-12 h-12 text-[#f5c400] mx-auto mb-3" />
          <h2 className="text-3xl font-black italic tracking-wider mb-2" style={{ fontFamily: 'var(--font-display)' }}>
            TUKARKAN KODE HADIAH
          </h2>
          <p className="text-sm text-white/65 mb-6">
            Masukkan kode promo Blood Fire untuk mendapatkan Gold & Ruby gratis.
          </p>

          <div className="flex items-center bg-[#0c0e14] border-2 border-[#e0202a] px-4 h-14">
            <Ticket className="w-5 h-5 text-white/50 mr-3 shrink-0" />
            <input
              value={code}
              maxLength={24}
              autoFocus
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setMsg('');
              }}
              placeholder="MASUKKAN KODE REDEEM..."
              className="flex-1 bg-transparent outline-none text-base italic tracking-widest uppercase text-white placeholder:normal-case placeholder:tracking-normal placeholder:text-white/35"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="mt-5 h-12 w-full sm:w-72 bg-gradient-to-b from-[#ffdf38] to-[#eda000] hover:from-[#ffe761] hover:to-[#ffae0a] text-[#111] font-black italic text-base tracking-wider inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span>{busy ? 'MEMERIKSA...' : 'KONFIRMASI'}</span>
            <ChevronRight className="w-5 h-5" />
          </button>

          {msg && <p className={`mt-4 text-sm font-bold ${ok ? 'text-[#34d399]' : 'text-[#ff7a7a]'}`}>{msg}</p>}
        </form>
      </div>

      {reward && (
        <div className="absolute inset-0 z-40 bg-black/75 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-xs bg-[#11131a] border-2 border-[#f5c400] p-6 text-center">
            <h3 className="text-xl font-black italic text-[#f5c400] mb-4">KODE BERHASIL!</h3>
            <div className="space-y-2 mb-5">
              <div className="flex items-center justify-center gap-2 text-xl font-black tabular-nums">
                <Coins className="w-6 h-6 text-[#f5c400]" />
                <span>+{reward[0].toLocaleString('id-ID')}</span>
              </div>
              <div className="flex items-center justify-center gap-2 text-xl font-black tabular-nums">
                <Gem className="w-6 h-6 text-[#c084fc]" />
                <span>+{reward[1].toLocaleString('id-ID')}</span>
              </div>
            </div>
            <button
              onClick={() => setReward(null)}
              className="w-full h-10 bg-[#f5c400] text-[#111] font-black text-sm"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== ALL MODALS ==================== */
export function LobbyModals({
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
  onSpinRoyale,
  onClaimMission,
  onClaimEvent,
  onAddCurrency,
  onAdminBoost,
  onAdminReset,
  onSetAvatar,
  onToggleSound,
  onUpdateLook,
  onLogout,
  onOpenAdmin,
}: {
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
  onSpinRoyale: (currency: 'gold' | 'ruby') => RoyalePrize | null;
  onClaimMission: (id: string, gold: number, ruby: number, exp: number) => void;
  onClaimEvent: () => void;
  onAddCurrency: (gold: number, ruby: number) => void;
  onAdminBoost: () => void;
  onAdminReset: () => void;
  onSetAvatar: (id: AvatarId) => void;
  onToggleSound: () => void;
  onUpdateLook: (patch: Partial<CharacterLook>) => void;
  onLogout: () => void;
  onOpenAdmin: () => void;
}) {
  const [wheelRot, setWheelRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [spinPrize, setSpinPrize] = useState<RoyalePrize | null>(null);

  if (!activeModal) return null;

  const triggerSpin = (currency: 'gold' | 'ruby') => {
    if (spinning) return;
    const prize = onSpinRoyale(currency);
    if (!prize) return;
    const idx = ROYALE_PRIZES.findIndex((p) => p.id === prize.id);
    const segAngle = 360 / ROYALE_PRIZES.length;
    const targetOffset = 360 - (idx * segAngle + segAngle / 2);
    setSpinning(true);
    setSpinPrize(null);
    setWheelRot((prev) => prev + 360 * 5 + (targetOffset - (prev % 360)));
    setTimeout(() => {
      setSpinning(false);
      setSpinPrize(prize);
      audio.victory();
    }, 2400);
  };

  if (activeModal === 'charQuick') {
    return (
      <div className="absolute right-3 sm:right-5 top-16 bottom-20 w-64 bg-[#0b0e14]/95 border border-white/20 p-4 z-40 pointer-events-auto flex flex-col overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-black italic tracking-wider text-[#f5c400]">WARNA CEPAT</h3>
          <button onClick={onClose} className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
        {(['hair', 'jacket', 'scarf'] as const).map((k) => (
          <div key={k} className="mb-4">
            <div className="text-[11px] font-bold text-white/60 mb-2 uppercase">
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
                  className={`w-7 h-7 rounded-full border-2 ${profile.look[k] === c ? 'border-[#f5c400] scale-110' : 'border-white/20'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        ))}
        <button onClick={onClose} className="mt-auto h-9 bg-[#f5c400] text-[#111] font-black text-xs">
          SELESAI
        </button>
      </div>
    );
  }

  return (
    <div
      className="absolute inset-0 z-40 bg-black/75 flex items-center justify-center p-4 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !spinning) onClose();
      }}
    >
      {activeModal === 'modes' && (
        <div className="w-full max-w-3xl bg-[#0e1017] border border-white/20 p-5 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-black italic tracking-wider text-[#f5c400]" style={{ fontFamily: 'var(--font-display)' }}>
              PILIH MODE PERTANDINGAN
            </h3>
            <button onClick={onClose} className="text-white/60 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {GAME_MODES.map((m) => {
              const sel = selectedModeId === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    audio.click();
                    onSelectMode(m.id);
                    onClose();
                  }}
                  className={`p-4 border-2 text-left transition-all flex flex-col justify-between min-h-[126px] ${
                    sel
                      ? 'border-[#f5c400] bg-gradient-to-br from-[#342711] to-[#171922]'
                      : 'border-white/15 bg-[#151822] hover:border-white/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold tracking-wider text-white/60">
                      {m.ranked ? 'MUSIM 1 RANKED' : 'MODE BEBAS'}
                    </span>
                    {m.id === 'training' ? (
                      <Target className="w-4 h-4 text-[#38bdf8]" />
                    ) : m.ranked ? (
                      <Trophy className="w-4 h-4 text-[#f5c400]" />
                    ) : (
                      <Crosshair className="w-4 h-4 text-[#e0202a]" />
                    )}
                  </div>
                  <div className="mt-3">
                    <div className="text-lg font-black italic leading-none">{m.title}</div>
                    <div className="text-xs text-white/65 mt-1">{m.subtitle} · {m.botCount + 1} Pemain</div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-4 pt-3 border-t border-white/10 flex justify-end gap-2">
            <button
              onClick={() => {
                onClose();
                onStartMode('training');
              }}
              className="h-9 px-4 bg-white/10 hover:bg-white/20 text-xs font-bold"
            >
              MASUK TRAINING
            </button>
          </div>
        </div>
      )}

      {activeModal === 'shop' && (
        <div className="w-full max-w-2xl max-h-[85vh] bg-[#0e1017] border border-white/20 flex flex-col shadow-2xl">
          <div className="p-4 border-b border-white/10 flex items-center justify-between">
            <div>
              <h3 className="text-xl font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-display)' }}>TOKO BLOOD FIRE</h3>
              <p className="text-xs text-white/60">Skin & bundle langsung masuk ke Armory / Vault</p>
            </div>
            <button onClick={onClose} className="text-white/60 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SHOP_ITEMS.map((item) => {
              const owned = item.weaponUnlock
                ? profile.unlockedSkins.includes(`${item.weaponUnlock.weapon}:${item.weaponUnlock.skin}`)
                : profile.ownedItems.includes(item.id);
              return (
                <div key={item.id} className="p-3.5 bg-[#151822] border border-white/15 flex flex-col justify-between gap-3">
                  <div>
                    <div className="h-16 bg-gradient-to-br from-[#1f2432] to-[#101219] flex items-center justify-center p-2 mb-2">
                      {item.weaponUnlock ? (
                        <WeaponSilhouette weaponId={item.weaponUnlock.weapon} skinId={item.weaponUnlock.skin} />
                      ) : (
                        <div className="flex gap-1.5">
                          {item.outfitUnlock &&
                            [item.outfitUnlock.jacket, item.outfitUnlock.scarf, item.outfitUnlock.boots].map((c, i) => (
                              <span key={i} className="w-8 h-8 rounded-sm border border-white/20" style={{ backgroundColor: c }} />
                            ))}
                        </div>
                      )}
                    </div>
                    <div className="text-sm font-black">{item.name}</div>
                    <div className="text-[11px] text-white/60 mt-0.5">{item.description}</div>
                  </div>
                  <button
                    disabled={owned}
                    onClick={() => onBuyShopItem(item)}
                    className={`h-9 w-full font-black text-xs flex items-center justify-center gap-1.5 ${
                      owned ? 'bg-white/10 text-white/50 cursor-not-allowed' : 'bg-[#e0202a] hover:bg-[#ff2c36] text-white'
                    }`}
                  >
                    {owned ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>DIMILIKI</span>
                      </>
                    ) : item.priceGold ? (
                      <>
                        <Coins className="w-3.5 h-3.5 text-[#f5c400]" />
                        <span>{item.priceGold.toLocaleString('id-ID')} GOLD</span>
                      </>
                    ) : (
                      <>
                        <Gem className="w-3.5 h-3.5 text-[#e9d5ff]" />
                        <span>{item.priceRuby} RUBY</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeModal === 'luckRoyale' && (
        <div className="w-full max-w-md bg-[#0e1017] border border-[#f5c400]/50 p-5 text-center shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xl font-black italic text-[#f5c400] flex items-center gap-2" style={{ fontFamily: 'var(--font-display)' }}>
              <Sparkles className="w-5 h-5" />
              <span>LUCK ROYALE</span>
            </h3>
            <button disabled={spinning} onClick={onClose} className="text-white/60 hover:text-white"><X className="w-5 h-5" /></button>
          </div>

          {/* Animated Prize Wheel */}
          <div className="relative w-60 h-60 mx-auto my-4">
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[16px] border-l-transparent border-r-transparent border-t-[#f5c400]" />
            <div
              className="w-full h-full rounded-full border-4 border-[#f5c400] overflow-hidden"
              style={{
                transform: `rotate(${wheelRot}deg)`,
                transition: spinning ? 'transform 2.35s cubic-bezier(0.14, 0.85, 0.2, 1)' : 'none',
              }}
            >
              <svg viewBox="-100 -100 200 200" className="w-full h-full">
                {ROYALE_PRIZES.map((p, i) => {
                  const seg = 360 / ROYALE_PRIZES.length;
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
                        stroke="#111"
                        strokeWidth="1.5"
                      />
                      <text
                        x={(64 * Math.cos(am)).toFixed(1)}
                        y={(64 * Math.sin(am)).toFixed(1)}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${(i + 0.5) * seg} ${(64 * Math.cos(am)).toFixed(1)} ${(64 * Math.sin(am)).toFixed(1)})`}
                        className="fill-white text-[10px] font-black"
                      >
                        {p.shortLabel}
                      </text>
                    </g>
                  );
                })}
                <circle r="14" fill="#f5c400" stroke="#111" strokeWidth="2" />
              </svg>
            </div>
          </div>

          <div className="min-h-[28px] text-sm font-black text-[#f5c400] mb-4">
            {spinning ? 'Memutar roda keberuntungan...' : spinPrize ? `Selamat! Dapat ${spinPrize.label}` : 'Putar untuk skin langka & saldo'}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              disabled={spinning}
              onClick={() => triggerSpin('gold')}
              className="h-10 bg-[#f5c400] hover:bg-[#ffd22b] text-[#111] font-black text-xs disabled:opacity-50"
            >
              SPIN · 150 GOLD
            </button>
            <button
              disabled={spinning}
              onClick={() => triggerSpin('ruby')}
              className="h-10 bg-[#7c3aed] hover:bg-[#8b5cf6] text-white font-black text-xs disabled:opacity-50"
            >
              SPIN · 15 RUBY
            </button>
          </div>
        </div>
      )}

      {activeModal === 'misi' && (
        <div className="w-full max-w-md bg-[#0e1017] border border-white/20 p-5 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-display)' }}>MISI HARIAN</h3>
            <button onClick={onClose} className="text-white/60 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
          <div className="space-y-2.5">
            {DAILY_MISSIONS.map((m) => {
              const rawVal = m.progressKey === 'loginDone' ? (profile.missionProgress.loginDone ? 1 : 0) : profile.missionProgress[m.progressKey];
              const done = rawVal >= m.goal;
              const claimed = profile.claimedMissions.includes(m.id);
              return (
                <div key={m.id} className="p-3 bg-[#151822] border border-white/10 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold">{m.title}</div>
                    <div className="text-[11px] text-white/60">{m.description}</div>
                    <div className="text-[11px] text-[#f5c400] tabular-nums mt-0.5">
                      +{m.rewardGold} Gold · +{m.rewardRuby} Ruby · +{m.rewardExp} EXP ({Math.min(rawVal, m.goal)}/{m.goal})
                    </div>
                  </div>
                  <button
                    disabled={!done || claimed}
                    onClick={() => onClaimMission(m.id, m.rewardGold, m.rewardRuby, m.rewardExp)}
                    className={`h-8 px-3.5 text-xs font-black shrink-0 ${
                      claimed
                        ? 'bg-white/10 text-white/40 cursor-not-allowed'
                        : done
                          ? 'bg-[#f5c400] hover:bg-[#ffd22b] text-[#111]'
                          : 'bg-white/10 text-white/45 cursor-not-allowed'
                    }`}
                  >
                    {claimed ? 'DIKLAIM' : 'KLAIM'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeModal === 'event' && (
        <div className="w-full max-w-md bg-[#0e1017] border border-[#e0202a]/70 p-6 text-center shadow-2xl">
          <Flame className="w-12 h-12 text-[#f5c400] mx-auto mb-2" fill="#e0202a" />
          <h3 className="text-2xl font-black italic text-white mb-2" style={{ fontFamily: 'var(--font-display)' }}>
            EVENT PELUNCURAN 3D
          </h3>
          <p className="text-sm text-white/70 mb-5">
            Rayakan pembaruan Blood Fire 3D! Klaim bonus selamat datang satu kali untuk modal awalmu.
          </p>
          <div className="flex justify-center gap-5 mb-5 text-base font-black tabular-nums">
            <span className="flex items-center gap-1.5 text-[#f5c400]"><Coins className="w-5 h-5" /> +1.000 Gold</span>
            <span className="flex items-center gap-1.5 text-[#c084fc]"><Gem className="w-5 h-5" /> +50 Ruby</span>
          </div>
          <button
            disabled={profile.claimedMissions.includes('event-launch-3d')}
            onClick={() => {
              onClaimEvent();
              onClose();
            }}
            className="w-full h-11 bg-[#e0202a] hover:bg-[#ff2c36] disabled:bg-white/15 disabled:text-white/45 text-white font-black text-sm mb-2.5"
          >
            {profile.claimedMissions.includes('event-launch-3d') ? 'SUDAH DIKLAIM' : 'KLAIM HADIAH EVENT'}
          </button>
          <button onClick={onClose} className="w-full h-9 text-xs text-white/65 hover:text-white">
            TUTUP
          </button>
        </div>
      )}

      {activeModal === 'topup' && (
        <div className="w-full max-w-sm bg-[#0e1017] border border-white/20 p-5 text-center shadow-2xl">
          <h3 className="text-xl font-black italic text-[#f5c400] mb-1" style={{ fontFamily: 'var(--font-display)' }}>ISI SALDO</h3>
          <p className="text-xs text-white/60 mb-4">Bonus paket suplai gratis untuk uji coba arena</p>
          <div className="space-y-2.5 mb-4">
            <button
              onClick={() => {
                onAddCurrency(5000, 0);
                onClose();
              }}
              className="w-full h-11 bg-[#f5c400] hover:bg-[#ffd22b] text-[#111] font-black text-sm flex items-center justify-center gap-2"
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
          <button onClick={onClose} className="text-xs text-white/65 hover:text-white py-1">BATAL</button>
        </div>
      )}

      {activeModal === 'avatar' && (
        <div className="w-full max-w-sm bg-[#0e1017] border border-white/20 p-5 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-black italic text-[#f5c400]">FOTO PROFIL</h3>
            <button onClick={onClose} className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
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

      {activeModal === 'operators' && (
        <div className="w-full max-w-2xl bg-[#0e1017] border border-white/20 p-5 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-xl font-black italic text-[#f5c400] flex items-center gap-2" style={{ fontFamily: 'var(--font-display)' }}>
                <Zap className="w-5 h-5" />
                <span>OPERATOR & SKILL AKTIF</span>
              </h3>
              <p className="text-xs text-white/60">Tekan tombol V di arena tempur untuk mengaktifkan skill</p>
            </div>
            <button onClick={onClose} className="text-white/60 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {OPERATORS.map((op) => {
              const active = (profile.operatorSkill || 'kira') === op.id;
              return (
                <div
                  key={op.id}
                  className={`p-4 border flex flex-col justify-between gap-3 ${
                    active ? 'bg-[#1a1812] border-[#f5c400]' : 'bg-[#151822] border-white/15'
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

      {activeModal === 'settings' && (
        <div className="w-full max-w-sm bg-[#0e1017] border border-white/20 p-5 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-black italic tracking-wider text-[#f5c400]">PENGATURAN PRO</h3>
            <button onClick={onClose} className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-3 text-xs mb-4">
            <button
              onClick={onToggleSound}
              className="w-full h-10 bg-[#171a24] border border-white/15 hover:border-[#f5c400] font-bold flex items-center justify-center gap-2"
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-[#f5c400]" /> : <VolumeX className="w-4 h-4 text-white/50" />}
              <span>SUARA: {soundOn ? 'ON' : 'OFF'}</span>
            </button>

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

            <div>
              <div className="text-white/70 mb-1.5">Kualitas Grafis 3D</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['high', 'medium', 'low'] as const).map((g) => (
                  <button
                    key={g}
                    onClick={() => onUpdateSettings({ graphics: g })}
                    className={`h-8 text-[10px] font-black border ${
                      settings.graphics === g ? 'bg-[#f5c400] text-[#111] border-[#f5c400]' : 'bg-[#171a24] text-white/70 border-white/15'
                    }`}
                  >
                    {g === 'high' ? 'TINGGI' : g === 'medium' ? 'SEDANG' : 'PERFORMA'}
                  </button>
                ))}
              </div>
            </div>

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

            <div className="flex items-center justify-between pt-1">
              <span className="text-white/70">Auto-Loot</span>
              <button
                onClick={() => onUpdateSettings({ autoLoot: !settings.autoLoot })}
                className={`px-3 py-1 text-[10px] font-black ${settings.autoLoot ? 'bg-[#22c55e] text-[#111]' : 'bg-white/10 text-white/60'}`}
              >
                {settings.autoLoot ? 'AKTIF' : 'MATI'}
              </button>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-white/70">Tampilkan FPS</span>
              <button
                onClick={() => onUpdateSettings({ showFps: !settings.showFps })}
                className={`px-3 py-1 text-[10px] font-black ${settings.showFps ? 'bg-[#38bdf8] text-[#111]' : 'bg-white/10 text-white/60'}`}
              >
                {settings.showFps ? 'AKTIF' : 'MATI'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {profile.role === 'admin' && (
              <button
                onClick={onOpenAdmin}
                className="w-full h-9 bg-[#171a24] border border-[#f5c400]/50 text-xs font-bold flex items-center justify-center gap-2 text-[#f5c400]"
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

      {activeModal === 'admin' && (
        <div className="w-full max-w-xs bg-[#0e1017] border border-[#f5c400]/60 p-5 text-center shadow-2xl">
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
