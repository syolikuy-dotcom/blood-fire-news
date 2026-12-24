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
import { getT } from '../services/i18n';
import type { GuildInfo, LanguageId, LoadoutPerkId, MailItem, ModalId, PetId, PlayerProfile } from '../types/game';

interface FreeFireHubsProps {
  activeModal: ModalId;
  profile: PlayerProfile;
  lang?: LanguageId;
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
  lang = 'en',
  onClose,
  onSelectPet,
  onSelectLoadout,
  onClaimMail,
  onClaimAllMails,
  onCreateGuild,
  onLeaveGuild,
  onClaimGuildWeekly,
}: FreeFireHubsProps) {
  const t = getT(lang);
  const [lbTab, setLbTab] = useState<'br' | 'cs' | 'kills'>('br');
  const [guildName, setGuildName] = useState('');
  const [guildTag, setGuildTag] = useState('');
  const [guildMotto, setGuildMotto] = useState('Play sharp, climb together.');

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
    onCreateGuild(nm, tg, guildMotto.trim().slice(0, 48) || 'Play sharp, climb together.');
    setGuildName('');
    setGuildTag('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-4 short:p-1.5 pointer-events-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          audio.click();
          onClose();
        }
      }}
    >
      {/* ==================== PET COMPANION ==================== */}
      {activeModal === 'pet' && (
        <div className="w-full max-w-3xl short:max-w-[90vw] tac-panel-accent overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col">
          <div className="h-12 short:h-8 px-5 short:px-3 bg-[#090c12] border-b border-white/12 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-base short:text-xs font-black italic tracking-widest text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
              <PawPrint className="w-5 h-5 short:w-3.5 short:h-3.5" />
              <span>{t.petTitle}</span>
            </div>
            <button onClick={onClose} aria-label={t.close} className="text-white/60 hover:text-white">
              <X className="w-5 h-5 short:w-4 short:h-4" />
            </button>
          </div>

          <div className="p-4 sm:p-5 short:p-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 short:grid-cols-4 gap-3 short:gap-1.5 overflow-y-auto">
            {PETS.map((pet) => {
              const eq = activePet === pet.id;
              return (
                <div
                  key={pet.id}
                  className={`p-4 short:p-2 tac-card flex flex-col justify-between transition-colors ${
                    eq ? 'border-[#f5c400] bg-[#1e1b11] tac-rail-gold' : 'hover:border-white/30'
                  }`}
                >
                  <div>
                    <div
                      className="h-20 short:h-10 mb-3 short:mb-1.5 flex items-center justify-center border border-white/10 chamfer-sm"
                      style={{ background: `linear-gradient(135deg, ${pet.accent}, #0c1018)` }}
                    >
                      <PawPrint className="w-10 h-10 short:w-6 short:h-6" style={{ color: pet.color }} />
                    </div>
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="text-base short:text-xs font-black italic truncate" style={{ color: pet.color }}>
                        {pet.name}
                      </div>
                      <span className="text-[10px] short:text-[8px] font-bold text-white/55 truncate">{pet.title}</span>
                    </div>
                    <div className="text-xs short:text-[10px] font-bold text-white mt-1 short:mt-0.5 truncate">{pet.skillName}</div>
                    <p className="text-[11px] short:text-[9px] text-white/65 leading-snug mt-1 short:mt-0.5 line-clamp-2">{pet.description}</p>
                  </div>
                  <button
                    onClick={() => {
                      audio.click(860);
                      onSelectPet(pet.id);
                    }}
                    className={`mt-4 short:mt-2 h-9 short:h-6 w-full font-black text-xs short:text-[9.5px] flex items-center justify-center gap-1 ${
                      eq ? 'tac-btn-primary' : 'bg-white/10 hover:bg-white/20 text-white chamfer-sm'
                    }`}
                  >
                    {eq ? (
                      <>
                        <Check className="w-3.5 h-3.5 short:w-3 short:h-3" />
                        <span>{t.equipped}</span>
                      </>
                    ) : (
                      <span>{t.select}</span>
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
        <div className="w-full max-w-3xl short:max-w-[90vw] tac-panel-accent overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col">
          <div className="h-12 short:h-8 px-5 short:px-3 bg-[#090c12] border-b border-white/12 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-base short:text-xs font-black italic tracking-widest text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
              <Package className="w-5 h-5 short:w-3.5 short:h-3.5" />
              <span>{t.loadoutTitle}</span>
            </div>
            <button onClick={onClose} aria-label={t.close} className="text-white/60 hover:text-white">
              <X className="w-5 h-5 short:w-4 short:h-4" />
            </button>
          </div>
          <div className="px-5 py-2 short:hidden bg-[#080b10] border-b border-white/10 text-xs text-white/65 shrink-0">
            {lang === 'id'
              ? 'Pilih 1 perlengkapan tempur yang otomatis aktif sejak awal pertandingan BR, CS, & Lone Wolf.'
              : 'Equip 1 tactical perk active automatically at the start of BR, CS, and Lone Wolf matches.'}
          </div>

          <div className="p-4 sm:p-5 short:p-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 short:grid-cols-4 gap-3 short:gap-1.5 overflow-y-auto">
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
                  className={`p-4 short:p-2 tac-card cursor-pointer flex flex-col justify-between transition-colors ${
                    eq ? 'border-[#f5c400] bg-[#1e1b11] tac-rail-gold' : 'hover:border-white/35'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2 short:mb-1">
                      <span className="text-[10px] short:text-[8px] font-black px-2 short:px-1.5 py-0.5 text-[#090c12] chamfer-sm" style={{ backgroundColor: lk.color }}>
                        {lk.shortTag}
                      </span>
                      <span className="text-[10px] short:text-[8px] text-white/50 font-bold uppercase">{lk.category}</span>
                    </div>
                    <div className="text-sm short:text-[10.5px] font-black italic text-white truncate">{lk.name}</div>
                    <p className="text-[11px] short:text-[9px] text-white/65 leading-snug mt-1 short:mt-0.5 line-clamp-2">{lk.description}</p>
                  </div>
                  <div className={`mt-4 short:mt-2 h-8 short:h-6 w-full flex items-center justify-center text-xs short:text-[9px] font-black ${eq ? 'tac-btn-primary' : 'bg-white/10 text-white/80 chamfer-sm'}`}>
                    {eq ? t.equipped : t.select}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== GUILD / CLAN ==================== */}
      {activeModal === 'guild' && (
        <div className="w-full max-w-2xl short:max-w-[90vw] tac-panel-accent overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col">
          <div className="h-12 short:h-8 px-5 short:px-3 bg-[#090c12] border-b border-white/12 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-base short:text-xs font-black italic tracking-widest text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
              <Shield className="w-5 h-5 short:w-3.5 short:h-3.5" />
              <span>{t.guildTitle}</span>
            </div>
            <button onClick={onClose} aria-label={t.close} className="text-white/60 hover:text-white">
              <X className="w-5 h-5 short:w-4 short:h-4" />
            </button>
          </div>

          <div className="p-5 short:p-2 overflow-y-auto">
            {!profile.guild ? (
              <div className="grid grid-cols-1 md:grid-cols-2 short:grid-cols-2 gap-4 short:gap-2">
                <form onSubmit={handleGuildSubmit} className="tac-card p-4 short:p-2.5 space-y-3 short:space-y-1.5">
                  <div className="text-sm short:text-xs font-black italic text-[#f5c400] flex items-center gap-1.5">
                    <Plus className="w-4 h-4 short:w-3.5 short:h-3.5" /> {lang === 'id' ? 'BUAT GUILD BARU' : 'CREATE CLAN'}
                  </div>
                  <div>
                    <label className="text-[11px] short:text-[9.5px] text-white/60 block mb-1 short:mb-0.5">{lang === 'id' ? 'Nama Guild' : 'Clan Name'}</label>
                    <input
                      value={guildName}
                      onChange={(e) => setGuildName(e.target.value)}
                      placeholder="Garuda Esports"
                      maxLength={18}
                      className="w-full h-9 short:h-7 px-3 short:px-2 bg-[#090c12] border border-white/15 text-xs short:text-[11px] text-white outline-none focus:border-[#f5c400]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] short:text-[9.5px] text-white/60 block mb-1 short:mb-0.5">{lang === 'id' ? 'Tag (2–4 Huruf)' : 'Tag (2–4 Chars)'}</label>
                    <input
                      value={guildTag}
                      onChange={(e) => setGuildTag(e.target.value.toUpperCase())}
                      placeholder="GRD"
                      maxLength={4}
                      className="w-full h-9 short:h-7 px-3 short:px-2 bg-[#090c12] border border-white/15 text-xs short:text-[11px] font-mono text-white uppercase outline-none focus:border-[#f5c400]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] short:text-[9.5px] text-white/60 block mb-1 short:mb-0.5">{lang === 'id' ? 'Slogan' : 'Motto'}</label>
                    <input
                      value={guildMotto}
                      onChange={(e) => setGuildMotto(e.target.value)}
                      maxLength={48}
                      className="w-full h-9 short:h-7 px-3 short:px-2 bg-[#090c12] border border-white/15 text-xs short:text-[11px] text-white outline-none focus:border-[#f5c400]"
                    />
                  </div>
                  <button type="submit" className="w-full h-10 short:h-7 tac-btn-primary text-xs short:text-[10px] tracking-wider">
                    {lang === 'id' ? 'DIRIKAN GUILD (GRATIS)' : 'FOUND CLAN (FREE)'}
                  </button>
                </form>

                <div className="space-y-2.5 short:space-y-1.5">
                  <div className="text-xs short:text-[10px] font-black tracking-wider text-white/65">
                    {lang === 'id' ? 'GUILD REKOMENDASI' : 'FEATURED CLANS'}
                  </div>
                  {[
                    { name: 'Garuda Strike', tag: 'GRD', motto: 'Competitive ranked squads nightly.' },
                    { name: 'Viper Elite', tag: 'VPR', motto: 'Clash Squad & Lone Wolf specialists.' },
                    { name: 'Solara Kings', tag: 'SLR', motto: 'Tactical drops and clean rotations.' },
                  ].map((g) => (
                    <div key={g.tag} className="p-3.5 short:p-2 tac-card flex items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="text-sm short:text-xs font-black italic text-white truncate">
                          <span className="text-[#f5c400] mr-1.5">[{g.tag}]</span>
                          {g.name}
                        </div>
                        <div className="text-[11px] short:text-[9px] text-white/55 truncate">{g.motto}</div>
                      </div>
                      <button
                        onClick={() => onCreateGuild(g.name, g.tag, g.motto)}
                        className="h-8 short:h-6 px-3 short:px-2.5 tac-btn-danger text-[11px] short:text-[9.5px] shrink-0"
                      >
                        {lang === 'id' ? 'GABUNG' : 'JOIN'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 tac-card tac-rail-gold flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xl font-black italic text-white">
                      <span className="text-[#f5c400] mr-2">[{profile.guild.tag}]</span>
                      {profile.guild.name}
                    </div>
                    <div className="text-xs text-white/65 mt-0.5">{profile.guild.motto}</div>
                    <div className="text-[11px] text-white/55 mt-1 tabular-nums font-mono">
                      Lv.{profile.guild.level} · Dog Tags: {profile.guild.dogTags}/1800
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={profile.guild.weeklyClaimed}
                      onClick={onClaimGuildWeekly}
                      className={`h-9 px-4 text-xs font-black chamfer-sm ${
                        profile.guild.weeklyClaimed
                          ? 'bg-white/10 text-white/40 cursor-not-allowed'
                          : 'bg-[#22c55e] hover:bg-[#16a34a] text-[#090c12]'
                      }`}
                    >
                      {profile.guild.weeklyClaimed ? t.claimed : `${t.claim} +800G +25R`}
                    </button>
                    <button
                      onClick={onLeaveGuild}
                      className="h-9 px-3 bg-white/10 hover:bg-[#e0202a] text-white text-xs font-bold flex items-center gap-1 chamfer-sm"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{lang === 'id' ? 'KELUAR' : 'LEAVE'}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-black tracking-wider text-white/65 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#f5c400]" />
                    <span>{lang === 'id' ? 'ANGGOTA' : 'MEMBERS'} ({profile.guild.members.length})</span>
                  </div>
                  {(profile.guild as GuildInfo).members.map((m) => (
                    <div key={m.name} className="p-2.5 tac-card flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Crown
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: m.role === 'Leader' ? '#f5c400' : m.role === 'Officer' ? '#38bdf8' : '#64748b' }}
                        />
                        <span className="font-bold truncate">{m.name}</span>
                        <span className="text-[10px] text-white/50">{m.role}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 tabular-nums font-mono">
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
        <div className="w-full max-w-2xl short:max-w-[90vw] tac-panel-accent overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col">
          <div className="h-12 short:h-8 px-5 short:px-3 bg-[#090c12] border-b border-white/12 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-base short:text-xs font-black italic tracking-widest text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
              <Trophy className="w-5 h-5 short:w-3.5 short:h-3.5" />
              <span>{t.leaderboardTitle}</span>
            </div>
            <button onClick={onClose} aria-label={t.close} className="text-white/60 hover:text-white">
              <X className="w-5 h-5 short:w-4 short:h-4" />
            </button>
          </div>

          <div className="flex bg-[#080a0f] border-b border-white/10 shrink-0">
            {[
              { id: 'br', label: 'BR RANKED' },
              { id: 'cs', label: 'CS RANKED' },
              { id: 'kills', label: 'TOP KILLS' },
            ].map((tb) => (
              <button
                key={tb.id}
                onClick={() => {
                  audio.click();
                  setLbTab(tb.id as 'br' | 'cs' | 'kills');
                }}
                className={`flex-1 h-10 short:h-7 text-xs short:text-[10px] font-bold tracking-wider border-b-2 ${
                  lbTab === tb.id ? 'border-[#f5c400] text-[#f5c400] bg-white/5' : 'border-transparent text-white/60 hover:text-white'
                }`}
                style={{ fontFamily: 'var(--font-tech)' }}
              >
                {tb.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 sm:p-4 short:p-2 space-y-1.5 short:space-y-1">
            {standings.map((row, idx) => {
              const info = getRankInfo(lbTab === 'cs' ? row.csPoints : row.rankPoints);
              const val =
                lbTab === 'br'
                  ? `${row.rankPoints.toLocaleString('en-US')} RP`
                  : lbTab === 'cs'
                    ? `${row.csPoints.toLocaleString('en-US')} RP`
                    : `${row.kills.toLocaleString('en-US')} Kills`;
              return (
                <div
                  key={row.uid}
                  className={`px-3.5 py-2.5 short:px-2.5 short:py-1.5 tac-card flex items-center justify-between gap-3 ${
                    row.isPlayer ? 'bg-[#261f0e] border-[#f5c400] tac-rail-gold' : idx < 3 ? 'border-white/20' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 short:gap-2 min-w-0">
                    <span
                      className="w-7 short:w-6 text-center font-black italic text-sm short:text-xs tabular-nums font-mono shrink-0"
                      style={{ color: idx === 0 ? '#f5c400' : idx === 1 ? '#cbd5e1' : idx === 2 ? '#cd7f32' : '#64748b' }}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm short:text-[11px] font-black truncate">
                        {row.guildTag !== '-' && <span className="text-[#f5c400] mr-1">[{row.guildTag}]</span>}
                        {row.name}
                        {row.isPlayer && <span className="ml-1.5 text-[10px] short:text-[8.5px] text-[#f5c400]">({lang === 'id' ? 'KAMU' : 'YOU'})</span>}
                      </div>
                      <div className="text-[11px] short:text-[9px] text-white/55 tabular-nums font-mono">
                        {info.label} · {row.wins} Wins
                      </div>
                    </div>
                  </div>
                  <div className="text-xs sm:text-sm short:text-[11px] font-black text-[#f5c400] tabular-nums font-mono shrink-0">{val}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== MAIL / INBOX ==================== */}
      {activeModal === 'mail' && (
        <div className="w-full max-w-2xl short:max-w-[90vw] tac-panel-accent overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col">
          <div className="h-12 short:h-8 px-5 short:px-3 bg-[#090c12] border-b border-white/12 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 text-base short:text-xs font-black italic tracking-widest text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
              <Mail className="w-5 h-5 short:w-3.5 short:h-3.5" />
              <span>{t.mailTitle}</span>
            </div>
            <div className="flex items-center gap-2">
              {unclaimedMails.length > 0 && (
                <button onClick={() => onClaimAllMails(unclaimedMails)} className="h-8 short:h-6 px-3 short:px-2.5 tac-btn-primary text-[11px] short:text-[9px]">
                  {t.claimAll} ({unclaimedMails.length})
                </button>
              )}
              <button onClick={onClose} aria-label={t.close} className="text-white/60 hover:text-white">
                <X className="w-5 h-5 short:w-4 short:h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 short:p-2 space-y-2.5 short:space-y-1.5">
            {SYSTEM_MAILS.map((m) => {
              const claimed = claimedMailIds.includes(m.id);
              return (
                <div
                  key={m.id}
                  className={`p-4 short:p-2.5 tac-card ${claimed ? 'opacity-70' : 'border-[#f5c400]/45 tac-rail-gold'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[10px] font-bold text-[#f5c400] uppercase">
                        <span>{m.category}</span>
                        <span className="text-white/40">· {m.sender} · {m.date}</span>
                      </div>
                      <div className="text-sm font-black italic text-white mt-0.5">{m.title}</div>
                      <p className="text-xs text-white/65 leading-relaxed mt-1">{m.body}</p>
                      <div className="flex flex-wrap items-center gap-3 mt-2.5 text-xs font-bold tabular-nums font-mono">
                        {m.rewardGold && (
                          <span className="flex items-center gap-1 text-[#f5c400]">
                            <Coins className="w-3.5 h-3.5" /> +{m.rewardGold.toLocaleString('en-US')}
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
                      className={`h-9 px-4 text-xs font-black shrink-0 chamfer-sm ${
                        claimed ? 'bg-white/10 text-white/40 cursor-not-allowed' : 'bg-[#22c55e] hover:bg-[#16a34a] text-[#090c12]'
                      }`}
                    >
                      {claimed ? t.claimed : t.claim}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="px-5 py-2.5 bg-[#080b10] border-t border-white/10 text-[11px] text-white/55 flex items-center gap-1.5 shrink-0">
            <Flame className="w-3.5 h-3.5 text-[#f5c400]" />
            <span>
              {lang === 'id'
                ? 'Hadiah event, pembaruan sistem, dan bonus rank dikirim langsung ke kotak pesan ini.'
                : 'Event rewards, patch notes, and ranked bonuses are delivered directly to your inbox.'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
