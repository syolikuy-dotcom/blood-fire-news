import { useMemo, useState } from 'react';
import {
  X,
  Check,
  Coins,
  Gem,
  Mail,
  Trophy,
  Shield,
  Users,
  PawPrint,
  Package,
  Flame,
  Crown,
  Sparkles,
  LogOut,
  Plus,
} from 'lucide-react';
import { LOADOUT_PERKS, PETS, SEED_LEADERBOARD, SYSTEM_MAILS, getRankInfo } from '../data/catalog';
import { audio } from '../services/audio';
import type { GuildInfo, LoadoutPerkId, MailItem, ModalId, PetId, PlayerProfile } from '../types/game';

interface FreeFireHubsProps {
  activeModal: ModalId;
  profile: PlayerProfile;
  onClose: () => void;
  onSelectPet: (id: PetId) => void;
  onSelectLoadout: (id: LoadoutPerkId) => void;
  onClaimMail: (mail: MailItem) => void;
  onClaimAllMails: (mails: MailItem[]) => void;
  onCreateGuild: (name: string, tag: string, motto: string) => void;
  onLeaveGuild: () => void;
  onClaimGuildWeekly: () => void;
}

export function FreeFireHubs({
  activeModal,
  profile,
  onClose,
  onSelectPet,
  onSelectLoadout,
  onClaimMail,
  onClaimAllMails,
  onCreateGuild,
  onLeaveGuild,
  onClaimGuildWeekly,
}: FreeFireHubsProps) {
  const [lbTab, setLbTab] = useState<'br' | 'cs' | 'kills'>('br');
  const [guildName, setGuildName] = useState('');
  const [guildTag, setGuildTag] = useState('');
  const [guildMotto, setGuildMotto] = useState('Solid, Gas Rank, Booyah!');

  const claimedMailIds = profile.claimedMailIds || [];
  const unclaimedMails = SYSTEM_MAILS.filter((m) => !claimedMailIds.includes(m.id));
  const activePet = profile.equippedPet || 'falco';
  const activeLoadout = profile.equippedLoadout || 'armor-crate';

  const standings = useMemo(() => {
    const me = {
      uid: profile.uid,
      name: profile.nickname,
      rankPoints: profile.rankPoints,
      csPoints: Math.round(profile.rankPoints * 0.88 + profile.wins * 45),
      kills: profile.totalKills,
      wins: profile.wins,
      guildTag: profile.guild?.tag || '-',
      isPlayer: true,
    };
    const merged = [...SEED_LEADERBOARD, me];
    merged.sort((a, b) =>
      lbTab === 'br' ? b.rankPoints - a.rankPoints : lbTab === 'cs' ? b.csPoints - a.csPoints : b.kills - a.kills,
    );
    return merged;
  }, [lbTab, profile.uid, profile.nickname, profile.rankPoints, profile.totalKills, profile.wins, profile.guild?.tag]);

  if (
    activeModal !== 'pet' &&
    activeModal !== 'loadout' &&
    activeModal !== 'guild' &&
    activeModal !== 'leaderboard' &&
    activeModal !== 'mail'
  ) {
    return null;
  }

  const handleGuildSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nm = guildName.trim().slice(0, 18);
    const tg = guildTag.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (nm.length < 3 || tg.length < 2) return;
    onCreateGuild(nm, tg, guildMotto.trim().slice(0, 48) || 'Solid & Booyah!');
    setGuildName('');
    setGuildTag('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-2 sm:p-4 short:p-1.5 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          audio.click();
          onClose();
        }
      }}
    >
      {/* ==================== PET COMPANION ==================== */}
      {activeModal === 'pet' && (
        <div className="w-full max-w-3xl bg-[#0d1118] border border-white/15 overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col">
          <div className="h-12 px-5 bg-[#151a25] border-b border-white/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-lg font-black italic text-[#f5c400]">
              <PawPrint className="w-5 h-5" />
              <span>PET COMPANION</span>
            </div>
            <button onClick={onClose} aria-label="Tutup" className="text-white/60 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-y-auto">
            {PETS.map((pet) => {
              const eq = activePet === pet.id;
              return (
                <div
                  key={pet.id}
                  className={`p-4 border-2 flex flex-col justify-between transition-colors ${
                    eq ? 'border-[#f5c400] bg-[#1b1912]' : 'border-white/12 bg-[#131823] hover:border-white/30'
                  }`}
                >
                  <div>
                    <div
                      className="h-20 mb-3 flex items-center justify-center border border-white/10"
                      style={{ background: `linear-gradient(135deg, ${pet.accent}, #0e121a)` }}
                    >
                      <PawPrint className="w-10 h-10" style={{ color: pet.color }} />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-base font-black italic" style={{ color: pet.color }}>
                        {pet.name}
                      </div>
                      <span className="text-[10px] font-bold text-white/55">{pet.title}</span>
                    </div>
                    <div className="text-xs font-bold text-white mt-1">{pet.skillName}</div>
                    <p className="text-[11px] text-white/65 leading-relaxed mt-1">{pet.description}</p>
                  </div>
                  <button
                    onClick={() => {
                      audio.click(860);
                      onSelectPet(pet.id);
                    }}
                    className={`mt-4 h-9 w-full font-black text-xs flex items-center justify-center gap-1.5 ${
                      eq ? 'bg-[#f5c400] text-[#111]' : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    {eq ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>DIBAWA</span>
                      </>
                    ) : (
                      <span>PILIH PET</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== PRE-MATCH LOADOUT ==================== */}
      {activeModal === 'loadout' && (
        <div className="w-full max-w-3xl bg-[#0d1118] border border-white/15 overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col">
          <div className="h-12 px-5 bg-[#151a25] border-b border-white/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-lg font-black italic text-[#f5c400]">
              <Package className="w-5 h-5" />
              <span>LOADOUT TAKTIS</span>
            </div>
            <button onClick={onClose} aria-label="Tutup" className="text-white/60 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="px-5 py-2.5 bg-[#0a0d13] border-b border-white/10 text-xs text-white/65 shrink-0">
            Pilih 1 perlengkapan tempur yang otomatis aktif sejak awal pertandingan BR, CS, & Lone Wolf.
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-y-auto">
            {LOADOUT_PERKS.map((lk) => {
              const eq = activeLoadout === lk.id;
              return (
                <div
                  key={lk.id}
                  onClick={() => {
                    audio.click(820);
                    onSelectLoadout(lk.id);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && onSelectLoadout(lk.id)}
                  className={`p-4 border-2 cursor-pointer flex flex-col justify-between transition-colors ${
                    eq ? 'border-[#f5c400] bg-[#1b1912]' : 'border-white/12 bg-[#131823] hover:border-white/35'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className="text-[10px] font-black px-2 py-0.5 text-[#090c12]"
                        style={{ backgroundColor: lk.color }}
                      >
                        {lk.shortTag}
                      </span>
                      <span className="text-[10px] text-white/50 font-bold uppercase">{lk.category}</span>
                    </div>
                    <div className="text-sm font-black italic text-white">{lk.name}</div>
                    <p className="text-[11px] text-white/65 leading-relaxed mt-1">{lk.description}</p>
                  </div>
                  <div
                    className={`mt-4 h-8 w-full flex items-center justify-center text-xs font-black ${
                      eq ? 'bg-[#f5c400] text-[#111]' : 'bg-white/10 text-white/80'
                    }`}
                  >
                    {eq ? 'TERPASANG' : 'PASANG'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== GUILD / CLAN ==================== */}
      {activeModal === 'guild' && (
        <div className="w-full max-w-2xl bg-[#0d1118] border border-white/15 overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col">
          <div className="h-12 px-5 bg-[#151a25] border-b border-white/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-lg font-black italic text-[#f5c400]">
              <Shield className="w-5 h-5" />
              <span>GUILD & SKUAD</span>
            </div>
            <button onClick={onClose} aria-label="Tutup" className="text-white/60 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 overflow-y-auto">
            {!profile.guild ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <form onSubmit={handleGuildSubmit} className="bg-[#131823] border border-white/12 p-4 space-y-3">
                  <div className="text-sm font-black italic text-[#f5c400] flex items-center gap-1.5">
                    <Plus className="w-4 h-4" /> BUAT GUILD BARU
                  </div>
                  <div>
                    <label className="text-[11px] text-white/60 block mb-1">Nama Guild</label>
                    <input
                      value={guildName}
                      onChange={(e) => setGuildName(e.target.value)}
                      placeholder="Contoh: Garuda Esports"
                      maxLength={18}
                      className="w-full h-9 px-3 bg-[#0a0d13] border border-white/15 text-xs text-white outline-none focus:border-[#f5c400]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-white/60 block mb-1">Tag Guild (2–4 Huruf)</label>
                    <input
                      value={guildTag}
                      onChange={(e) => setGuildTag(e.target.value.toUpperCase())}
                      placeholder="GRD"
                      maxLength={4}
                      className="w-full h-9 px-3 bg-[#0a0d13] border border-white/15 text-xs font-mono text-white uppercase outline-none focus:border-[#f5c400]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-white/60 block mb-1">Slogan Guild</label>
                    <input
                      value={guildMotto}
                      onChange={(e) => setGuildMotto(e.target.value)}
                      maxLength={48}
                      className="w-full h-9 px-3 bg-[#0a0d13] border border-white/15 text-xs text-white outline-none focus:border-[#f5c400]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full h-10 bg-[#f5c400] hover:bg-[#ffd22b] text-[#111] font-black text-xs tracking-wider"
                  >
                    DIRIKAN GUILD (GRATIS)
                  </button>
                </form>

                <div className="space-y-2.5">
                  <div className="text-xs font-black tracking-wider text-white/65">GUILD REKOMENDASI</div>
                  {[
                    { name: 'Garuda Strike', tag: 'GRD', motto: 'Push Grandmaster bareng tiap malam!' },
                    { name: 'Viper Elite', tag: 'VPR', motto: 'Clash Squad & Lone Wolf solid.' },
                    { name: 'Solara Kings', tag: 'SLR', motto: 'Santai tapi tetap Booyah!' },
                  ].map((g) => (
                    <div key={g.tag} className="p-3.5 bg-[#131823] border border-white/12 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-black italic text-white">
                          <span className="text-[#f5c400] mr-1.5">[{g.tag}]</span>
                          {g.name}
                        </div>
                        <div className="text-[11px] text-white/55 truncate">{g.motto}</div>
                      </div>
                      <button
                        onClick={() => onCreateGuild(g.name, g.tag, g.motto)}
                        className="h-8 px-3 bg-[#e0202a] hover:bg-[#ff2c36] text-white text-[11px] font-black shrink-0"
                      >
                        GABUNG
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 bg-[#141925] border border-[#f5c400]/45 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xl font-black italic text-white">
                      <span className="text-[#f5c400] mr-2">[{profile.guild.tag}]</span>
                      {profile.guild.name}
                    </div>
                    <div className="text-xs text-white/65 mt-0.5">{profile.guild.motto}</div>
                    <div className="text-[11px] text-white/55 mt-1 tabular-nums">
                      Lv.{profile.guild.level} · Dog Tags: {profile.guild.dogTags}/1800
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={profile.guild.weeklyClaimed}
                      onClick={onClaimGuildWeekly}
                      className={`h-9 px-4 text-xs font-black ${
                        profile.guild.weeklyClaimed
                          ? 'bg-white/10 text-white/40 cursor-not-allowed'
                          : 'bg-[#22c55e] hover:bg-[#16a34a] text-[#090c12]'
                      }`}
                    >
                      {profile.guild.weeklyClaimed ? 'HADIAH DIKLAIM' : 'KLAIM +800G +25R'}
                    </button>
                    <button
                      onClick={onLeaveGuild}
                      className="h-9 px-3 bg-white/10 hover:bg-[#e0202a] text-white text-xs font-bold flex items-center gap-1"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>KELUAR</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-black tracking-wider text-white/65 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#f5c400]" />
                    <span>ANGGOTA ({profile.guild.members.length})</span>
                  </div>
                  {(profile.guild as GuildInfo).members.map((m) => (
                    <div
                      key={m.name}
                      className="p-2.5 bg-[#131823] border border-white/10 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Crown
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: m.role === 'Leader' ? '#f5c400' : m.role === 'Officer' ? '#38bdf8' : '#64748b' }}
                        />
                        <span className="font-bold truncate">{m.name}</span>
                        <span className="text-[10px] text-white/50">{m.role}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 tabular-nums">
                        <span className="text-[11px] text-[#f5c400]">{m.rank}</span>
                        <span className="text-[11px] text-white/60">{m.contrib} Tag</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== LEADERBOARD ==================== */}
      {activeModal === 'leaderboard' && (
        <div className="w-full max-w-2xl bg-[#0d1118] border border-white/15 overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col">
          <div className="h-12 px-5 bg-[#151a25] border-b border-white/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-lg font-black italic text-[#f5c400]">
              <Trophy className="w-5 h-5" />
              <span>LEADERBOARD MUSIM 1</span>
            </div>
            <button onClick={onClose} aria-label="Tutup" className="text-white/60 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex bg-[#0a0d13] border-b border-white/10 shrink-0">
            {[
              { id: 'br', label: 'BR RANKED' },
              { id: 'cs', label: 'CS RANKED' },
              { id: 'kills', label: 'TOP KILL' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  audio.click();
                  setLbTab(t.id as 'br' | 'cs' | 'kills');
                }}
                className={`flex-1 h-10 text-xs font-black tracking-wider border-b-2 ${
                  lbTab === t.id ? 'border-[#f5c400] text-[#f5c400] bg-white/5' : 'border-transparent text-white/60 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-1.5">
            {standings.map((row, idx) => {
              const info = getRankInfo(lbTab === 'cs' ? row.csPoints : row.rankPoints);
              const val =
                lbTab === 'br'
                  ? `${row.rankPoints.toLocaleString('id-ID')} RP`
                  : lbTab === 'cs'
                    ? `${row.csPoints.toLocaleString('id-ID')} RP`
                    : `${row.kills.toLocaleString('id-ID')} Kill`;
              return (
                <div
                  key={row.uid}
                  className={`px-3.5 py-2.5 border flex items-center justify-between gap-3 ${
                    row.isPlayer
                      ? 'bg-[#261f0e] border-[#f5c400]'
                      : idx < 3
                        ? 'bg-[#171c27] border-white/20'
                        : 'bg-[#121620] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-7 text-center font-black italic text-sm tabular-nums shrink-0"
                      style={{ color: idx === 0 ? '#f5c400' : idx === 1 ? '#cbd5e1' : idx === 2 ? '#cd7f32' : '#64748b' }}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-black truncate">
                        {row.guildTag !== '-' && <span className="text-[#f5c400] mr-1">[{row.guildTag}]</span>}
                        {row.name}
                        {row.isPlayer && <span className="ml-1.5 text-[10px] text-[#f5c400]">(KAMU)</span>}
                      </div>
                      <div className="text-[11px] text-white/55 tabular-nums">
                        {info.label} · {row.wins} Menang
                      </div>
                    </div>
                  </div>
                  <div className="text-xs sm:text-sm font-black text-[#f5c400] tabular-nums shrink-0">{val}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== MAIL / INBOX ==================== */}
      {activeModal === 'mail' && (
        <div className="w-full max-w-2xl bg-[#0d1118] border border-white/15 overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col">
          <div className="h-12 px-5 bg-[#151a25] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 text-lg font-black italic text-[#f5c400]">
              <Mail className="w-5 h-5" />
              <span>KOTAK PESAN</span>
            </div>
            <div className="flex items-center gap-2">
              {unclaimedMails.length > 0 && (
                <button
                  onClick={() => onClaimAllMails(unclaimedMails)}
                  className="h-8 px-3 bg-[#f5c400] hover:bg-[#ffd22b] text-[#111] text-[11px] font-black"
                >
                  KLAIM SEMUA ({unclaimedMails.length})
                </button>
              )}
              <button onClick={onClose} aria-label="Tutup" className="text-white/60 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {SYSTEM_MAILS.map((m) => {
              const claimed = claimedMailIds.includes(m.id);
              return (
                <div
                  key={m.id}
                  className={`p-4 border ${claimed ? 'bg-[#11151d] border-white/10 opacity-80' : 'bg-[#161c28] border-[#f5c400]/40'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[10px] font-bold text-[#f5c400] uppercase">
                        <span>{m.category}</span>
                        <span className="text-white/40">· {m.sender} · {m.date}</span>
                      </div>
                      <div className="text-sm font-black italic text-white mt-0.5">{m.title}</div>
                      <p className="text-xs text-white/65 leading-relaxed mt-1">{m.body}</p>
                      <div className="flex flex-wrap items-center gap-3 mt-2.5 text-xs font-bold tabular-nums">
                        {m.rewardGold && (
                          <span className="flex items-center gap-1 text-[#f5c400]">
                            <Coins className="w-3.5 h-3.5" /> +{m.rewardGold.toLocaleString('id-ID')}
                          </span>
                        )}
                        {m.rewardRuby && (
                          <span className="flex items-center gap-1 text-[#c084fc]">
                            <Gem className="w-3.5 h-3.5" /> +{m.rewardRuby}
                          </span>
                        )}
                        {m.rewardExp && (
                          <span className="flex items-center gap-1 text-[#38bdf8]">
                            <Sparkles className="w-3.5 h-3.5" /> +{m.rewardExp} EXP
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      disabled={claimed}
                      onClick={() => onClaimMail(m)}
                      className={`h-9 px-4 text-xs font-black shrink-0 ${
                        claimed ? 'bg-white/10 text-white/40 cursor-not-allowed' : 'bg-[#22c55e] hover:bg-[#16a34a] text-[#090c12]'
                      }`}
                    >
                      {claimed ? 'DIKLAIM' : 'KLAIM'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="px-5 py-2.5 bg-[#0a0d13] border-t border-white/10 text-[11px] text-white/55 flex items-center gap-1.5 shrink-0">
            <Flame className="w-3.5 h-3.5 text-[#f5c400]" />
            <span>Hadiah event, update sistem, dan bonus rank dikirim langsung ke kotak pesan ini.</span>
          </div>
        </div>
      )}
    </div>
  );
}
