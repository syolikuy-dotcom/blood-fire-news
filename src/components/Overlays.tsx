import { useState } from 'react';
import {
  X,
  Coins,
  Gem,
  Check,
  Lock,
  Copy,
  RotateCcw,
  Flame,
} from 'lucide-react';
import {
  PRESET_OUTFITS,
  VAULT_COLORS,
  WEAPON_CATEGORIES,
  WEAPON_LIST,
  WEAPON_SKINS,
  WEAPONS,
  getRankInfo,
} from '../data/catalog';
import { audio } from '../services/audio';
import type {
  CharacterLook,
  PlayerProfile,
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
  const rankInfo = getRankInfo(profile.rankPoints);

  const copyId = () => {
    try {
      navigator.clipboard.writeText(profile.playerId);
    } catch {
      // ignore
    }
    onToast(`ID ${profile.playerId} disalin`, 'success');
  };

  const share = () => {
    const text = `STRIKEPOINT | ${profile.nickname} | ID: ${profile.playerId} | Rank: ${rankInfo.label} | Kills: ${profile.totalKills}`;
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
                      <span>STRIKE</span>
                      <Flame className="w-5 h-5" fill="#e0202a" />
                      <span>PASS</span>
                    </div>
                    <div className="text-xs text-white/55 mt-1">Musim 1 Aktif · {profile.wins} Booyah</div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="p-3 bg-[#181b24] border border-white/10 space-y-2">
                    <div className="flex items-center gap-4">
                      <RankEmblem rank={rankInfo.label} className="w-12 h-14 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] text-white/55 font-bold">RANKED MUSIM 1</div>
                        <div className="text-lg font-black italic truncate" style={{ color: rankInfo.tier.color }}>
                          {rankInfo.label}
                        </div>
                        <div className="text-xs text-white/75 tabular-nums">
                          {profile.rankPoints.toLocaleString('id-ID')} RP
                          {rankInfo.nextTier && (
                            <span className="text-white/45"> · Next {rankInfo.nextTier.name} ({rankInfo.nextTier.minPoints})</span>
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
                  ['Tipe Akun', profile.accountType === 'email' ? 'Akun SP' : profile.accountType === 'guest' ? 'Guest' : 'Lokal'],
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

