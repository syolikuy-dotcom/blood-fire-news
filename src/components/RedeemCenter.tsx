import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Coins,
  Gem,
  ShieldCheck,
  Ticket,
  ChevronRight,
  Clock,
  Info,
} from 'lucide-react';
import { hashRedeemCode, REDEEM_REWARDS } from '../data/catalog';
import { audio } from '../services/audio';
import { getT } from '../services/i18n';
import type { LanguageId, PlayerProfile } from '../types/game';

interface RedeemCenterProps {
  profile: PlayerProfile;
  lang?: LanguageId;
  header: React.ReactNode;
  onRedeem: (
    code: string,
    legacyReward: [number, number] | null,
  ) => Promise<{ ok: boolean; gold: number; ruby: number; error?: string }>;
}

export function RedeemCenter({ profile, lang = 'en', header, onRedeem }: RedeemCenterProps) {
  const t = getT(lang);
  const [code, setCode] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [busy, setBusy] = useState(false);
  const [reward, setReward] = useState<{ code: string; gold: number; ruby: number } | null>(null);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        const cleaned = text.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
        setCode(cleaned);
        setStatusMsg(null);
        audio.click(820);
      }
    } catch {
      setStatusMsg({
        text: lang === 'id' ? 'Akses clipboard dibatasi. Tempel manual dengan Ctrl+V.' : 'Clipboard access blocked. Paste manually with Ctrl+V.',
        tone: 'err',
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (clean.length < 4) {
      setStatusMsg({
        text: lang === 'id' ? 'Masukkan kode redeem minimal 4 karakter.' : 'Enter a valid code (minimum 4 characters).',
        tone: 'err',
      });
      return;
    }
    if (profile.redeemedCodes.includes(clean)) {
      setStatusMsg({
        text: lang === 'id' ? 'Kode ini sudah pernah diklaim.' : 'This code has already been claimed on your account.',
        tone: 'err',
      });
      return;
    }
    const legacy = REDEEM_REWARDS[hashRedeemCode('bf|' + clean.replace(/[^A-Z0-9]/g, ''))] || null;
    setBusy(true);
    const res = await onRedeem(clean, legacy);
    setBusy(false);
    if (!res.ok) {
      audio.click(220);
      setStatusMsg({
        text: res.error || (lang === 'id' ? 'Kode tidak valid atau sudah kedaluwarsa.' : 'Code not found, mistyped, or expired.'),
        tone: 'err',
      });
      return;
    }
    audio.victory();
    setStatusMsg({
      text: lang === 'id' ? 'Kode berhasil ditukarkan. Hadiah masuk ke akun.' : 'Code redeemed successfully. Rewards credited.',
      tone: 'ok',
    });
    setCode('');
    setReward({ code: clean, gold: res.gold, ruby: res.ruby });
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col pointer-events-auto bg-[#080a0f]/96 overflow-hidden">
      {header}

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 short:p-2 flex items-center justify-center">
        <div className="w-full max-w-4xl short:max-w-[90vw] grid grid-cols-1 lg:grid-cols-[1.25fr_0.85fr] short:grid-cols-[1.2fr_0.8fr] gap-5 short:gap-2.5 items-stretch">
          {/* Left Main Redemption Panel */}
          <div className="tac-panel-accent p-5 sm:p-7 short:p-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 short:gap-2 mb-4 short:mb-2">
                <div className="w-11 h-11 short:w-8 short:h-8 bg-[#f5c400]/12 border border-[#f5c400]/45 flex items-center justify-center shrink-0 chamfer-sm">
                  <Ticket className="w-5 h-5 short:w-4 short:h-4 text-[#f5c400]" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-2xl sm:text-3xl short:text-lg font-black italic tracking-wide text-white leading-none" style={{ fontFamily: 'var(--font-display)' }}>
                    {t.redeemTitle}
                  </h2>
                  <p className="text-xs short:text-[10px] text-white/60 mt-1 short:mt-0.5 truncate">{t.redeemSub}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 px-3.5 short:py-1.5 short:px-2.5 tac-card mb-5 short:mb-2 text-xs short:text-[10px]">
                <div className="flex items-center gap-2 text-white/75 min-w-0">
                  <ShieldCheck className="w-4 h-4 short:w-3.5 short:h-3.5 text-[#34d399] shrink-0" />
                  <span className="truncate font-bold text-white">{profile.nickname}</span>
                  <span className="text-white/30">·</span>
                  <span className="font-mono tabular-nums text-white/65">ID {profile.playerId}</span>
                </div>
                <span className="text-[11px] short:text-[9.5px] font-mono text-[#34d399] tabular-nums">
                  {profile.redeemedCodes.length} {t.claimed.toLowerCase()}
                </span>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 short:space-y-2">
                <div>
                  <div className="flex items-center justify-between mb-1.5 short:mb-1">
                    <label htmlFor="sp-redeem-input" className="text-xs short:text-[10px] font-bold text-white/75 tracking-wide">
                      {t.redeemCodeLabel}
                    </label>
                    <button
                      type="button"
                      onClick={handlePaste}
                      className="flex items-center gap-1 text-[11px] short:text-[9.5px] font-bold text-[#f5c400] hover:text-[#ffe066] transition-colors"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5 short:w-3 short:h-3" />
                      <span>{t.paste}</span>
                    </button>
                  </div>
                  <div className="flex items-center bg-[#090c12] border border-white/20 focus-within:border-[#f5c400] px-3.5 short:px-2.5 h-14 short:h-9 chamfer-sm transition-colors">
                    <input
                      id="sp-redeem-input"
                      value={code}
                      maxLength={24}
                      autoFocus
                      onChange={(e) => {
                        setCode(e.target.value.toUpperCase());
                        setStatusMsg(null);
                      }}
                      placeholder="SP2026XXXXXX"
                      className="flex-1 bg-transparent outline-none text-base sm:text-lg short:text-sm font-mono font-bold tracking-[0.16em] uppercase text-white placeholder:text-white/25"
                    />
                    {code && (
                      <button
                        type="button"
                        onClick={() => {
                          setCode('');
                          setStatusMsg(null);
                        }}
                        className="text-xs short:text-[10px] text-white/45 hover:text-white px-2"
                      >
                        {t.clear}
                      </button>
                    )}
                  </div>
                </div>

                {statusMsg && (
                  <div
                    className={`px-3.5 py-2.5 short:py-1.5 text-xs short:text-[10px] font-semibold border chamfer-sm ${
                      statusMsg.tone === 'ok'
                        ? 'bg-[#0e2218] border-[#34d399]/50 text-[#6ee7b7]'
                        : 'bg-[#291114] border-[#ef4444]/50 text-[#fca5a5]'
                    }`}
                  >
                    {statusMsg.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || !code.trim()}
                  className="w-full h-12 short:h-8 tac-btn-primary disabled:opacity-40 text-base short:text-xs tracking-wider inline-flex items-center justify-center gap-2"
                >
                  <span>{busy ? t.redeemBusy : t.redeemBtn}</span>
                  <ChevronRight className="w-5 h-5 short:w-4 short:h-4" />
                </button>
              </form>
            </div>

            <div className="mt-6 pt-4 short:mt-2.5 short:pt-2 border-t border-white/10 grid grid-cols-3 gap-3 short:gap-1.5 text-center">
              <div>
                <div className="text-xs short:text-[9.5px] font-black text-[#f5c400] tracking-wider">{lang === 'id' ? 'INSTAN' : 'INSTANT'}</div>
                <div className="text-[11px] short:text-[8.5px] text-white/50 mt-0.5">{lang === 'id' ? 'Langsung ke saldo' : 'Direct credit'}</div>
              </div>
              <div>
                <div className="text-xs short:text-[9.5px] font-black text-white tracking-wider">{lang === 'id' ? '1x PER AKUN' : '1x PER ACCOUNT'}</div>
                <div className="text-[11px] short:text-[8.5px] text-white/50 mt-0.5">{lang === 'id' ? 'Anti duplikasi' : 'Verified unique'}</div>
              </div>
              <div>
                <div className="text-xs short:text-[9.5px] font-black text-[#38bdf8] tracking-wider">{lang === 'id' ? 'SINKRON' : 'SYNCED'}</div>
                <div className="text-[11px] short:text-[8.5px] text-white/50 mt-0.5">{lang === 'id' ? 'Tersimpan otomatis' : 'Cloud saved'}</div>
              </div>
            </div>
          </div>

          {/* Right Rail: History + Guidelines */}
          <div className="flex flex-col gap-4 short:gap-2">
            <div className="tac-panel p-5 short:p-2.5">
              <div className="flex items-center gap-2 text-xs short:text-[10px] font-bold tracking-widest text-white/90 mb-3 short:mb-1.5" style={{ fontFamily: 'var(--font-tech)' }}>
                <Info className="w-4 h-4 short:w-3.5 short:h-3.5 text-[#f5c400]" />
                <span>{t.redeemGuide}</span>
              </div>
              <ol className="space-y-2 short:space-y-1 text-xs short:text-[9.5px] text-white/70 leading-relaxed short:leading-snug list-decimal list-inside">
                {lang === 'id' ? (
                  <>
                    <li>Masukkan kode alfanumerik tanpa spasi. Huruf kecil diubah otomatis.</li>
                    <li>Setiap kode memiliki kuota dan berlaku satu kali per akun.</li>
                    <li>Hadiah Gold dan Ruby otomatis bertambah di header atas.</li>
                  </>
                ) : (
                  <>
                    <li>Enter alphanumeric codes without spaces. Case is normalized automatically.</li>
                    <li>Each code may only be claimed once per STRIKEPOINT account.</li>
                    <li>Gold and Ruby balances update immediately after verification.</li>
                  </>
                )}
              </ol>
            </div>

            <div className="flex-1 tac-panel p-5 short:p-2.5 flex flex-col min-h-[180px] short:min-h-[92px]">
              <div className="flex items-center justify-between mb-3 short:mb-1.5">
                <div className="flex items-center gap-2 text-xs short:text-[10px] font-bold tracking-widest text-white/90" style={{ fontFamily: 'var(--font-tech)' }}>
                  <Clock className="w-4 h-4 short:w-3.5 short:h-3.5 text-[#38bdf8]" />
                  <span>{t.claimHistory}</span>
                </div>
                <span className="text-[11px] short:text-[9.5px] font-mono tabular-nums text-white/50">{profile.redeemedCodes.length}</span>
              </div>

              {profile.redeemedCodes.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-6 short:py-2">
                  <Ticket className="w-8 h-8 short:w-5 short:h-5 text-white/20 mb-2 short:mb-1" />
                  <p className="text-xs short:text-[9.5px] text-white/45">{t.noRedeems}</p>
                </div>
              ) : (
                <div className="space-y-2 short:space-y-1 overflow-y-auto max-h-[200px] short:max-h-[110px] pr-1">
                  {profile.redeemedCodes.map((c) => (
                    <div key={c} className="flex items-center justify-between px-3 py-2 short:px-2 short:py-1 tac-card">
                      <span className="font-mono text-xs short:text-[10px] font-bold tracking-wider text-white/90 truncate">{c}</span>
                      <span className="flex items-center gap-1 text-[10px] short:text-[8.5px] font-bold text-[#34d399] shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5 short:w-3 short:h-3" />
                        {t.claimed}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {reward && (
        <div className="absolute inset-0 z-40 bg-black/80 flex items-center justify-center p-4" onClick={() => setReward(null)}>
          <div className="w-full max-w-sm tac-panel-accent p-6 text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <CheckCircle2 className="w-12 h-12 text-[#34d399] mx-auto mb-2" />
            <h3 className="text-2xl font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-display)' }}>
              {t.rewardReceived}
            </h3>
            <p className="text-xs font-mono text-white/60 mt-1 mb-5">{reward.code}</p>
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="p-3 tac-card">
                <Coins className="w-6 h-6 text-[#f5c400] mx-auto mb-1" />
                <div className="text-lg font-black tabular-nums font-mono text-[#f5c400]">+{reward.gold.toLocaleString('en-US')}</div>
                <div className="text-[10px] text-white/55">GOLD</div>
              </div>
              <div className="p-3 tac-card">
                <Gem className="w-6 h-6 text-[#c084fc] mx-auto mb-1" />
                <div className="text-lg font-black tabular-nums font-mono text-[#c084fc]">+{reward.ruby.toLocaleString('en-US')}</div>
                <div className="text-[10px] text-white/55">RUBY</div>
              </div>
            </div>
            <button onClick={() => setReward(null)} className="w-full h-11 tac-btn-primary text-sm tracking-wider">
              {t.done}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
