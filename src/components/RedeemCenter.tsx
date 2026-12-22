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
import type { PlayerProfile } from '../types/game';

interface RedeemCenterProps {
  profile: PlayerProfile;
  header: React.ReactNode;
  onRedeem: (code: string, gold: number, ruby: number) => Promise<boolean>;
}

export function RedeemCenter({ profile, header, onRedeem }: RedeemCenterProps) {
  const [code, setCode] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [busy, setBusy] = useState(false);
  const [reward, setReward] = useState<{ code: string; gold: number; ruby: number } | null>(null);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        const cleaned = text.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
        setCode(cleaned);
        setStatusMsg(null);
        audio.click(820);
      }
    } catch {
      setStatusMsg({ text: 'Akses clipboard dibatasi browser. Tempel manual dengan Ctrl+V.', tone: 'err' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4) {
      setStatusMsg({ text: 'Masukkan kode redeem yang valid (minimal 4 karakter).', tone: 'err' });
      return;
    }
    const rw = REDEEM_REWARDS[hashRedeemCode('bf|' + clean)];
    if (!rw) {
      setStatusMsg({ text: 'Kode tidak ditemukan, salah ketik, atau sudah kedaluwarsa.', tone: 'err' });
      audio.click(220);
      return;
    }
    if (profile.redeemedCodes.includes(clean)) {
      setStatusMsg({ text: 'Kode ini sudah pernah diklaim pada akunmu.', tone: 'err' });
      return;
    }
    setBusy(true);
    const ok = await onRedeem(clean, rw[0], rw[1]);
    setBusy(false);
    if (!ok) {
      setStatusMsg({ text: 'Kode gagal diverifikasi atau sudah terpakai.', tone: 'err' });
      return;
    }
    audio.victory();
    setStatusMsg({ text: 'Kode berhasil ditukarkan. Hadiah sudah masuk ke akunmu.', tone: 'ok' });
    setCode('');
    setReward({ code: clean, gold: rw[0], ruby: rw[1] });
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col pointer-events-auto bg-[#090c12]/96 overflow-hidden">
      {header}

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 flex items-center justify-center">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-[1.25fr_0.85fr] gap-5 items-stretch">
          {/* Left Main Redemption Panel */}
          <div className="bg-[#111620] border border-white/12 p-5 sm:p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-11 h-11 bg-[#f5c400]/12 border border-[#f5c400]/40 flex items-center justify-center shrink-0">
                  <Ticket className="w-5 h-5 text-[#f5c400]" />
                </div>
                <div className="min-w-0">
                  <h2
                    className="text-2xl sm:text-3xl font-black italic tracking-wide text-white leading-none"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    PUSAT PENUKARAN KODE
                  </h2>
                  <p className="text-xs text-white/60 mt-1">
                    Tukarkan kode hadiah resmi STRIKEPOINT langsung ke brankas akunmu.
                  </p>
                </div>
              </div>

              {/* Account summary bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 px-3.5 bg-[#0b0e15] border border-white/10 mb-5 text-xs">
                <div className="flex items-center gap-2 text-white/75 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-[#34d399] shrink-0" />
                  <span className="truncate font-bold text-white">{profile.nickname}</span>
                  <span className="text-white/30">·</span>
                  <span className="font-mono tabular-nums text-white/65">ID {profile.playerId}</span>
                </div>
                <span className="text-[11px] font-mono text-[#34d399] tabular-nums">
                  {profile.redeemedCodes.length} kode diklaim
                </span>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="sp-redeem-input" className="text-xs font-bold text-white/75 tracking-wide">
                      Kode Hadiah
                    </label>
                    <button
                      type="button"
                      onClick={handlePaste}
                      className="flex items-center gap-1 text-[11px] font-bold text-[#f5c400] hover:text-[#ffe066] transition-colors"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" />
                      <span>Tempel</span>
                    </button>
                  </div>
                  <div className="flex items-center bg-[#090c12] border border-white/20 focus-within:border-[#f5c400] px-3.5 h-14 transition-colors">
                    <input
                      id="sp-redeem-input"
                      value={code}
                      maxLength={24}
                      autoFocus
                      onChange={(e) => {
                        setCode(e.target.value.toUpperCase());
                        setStatusMsg(null);
                      }}
                      placeholder="Contoh: SP2026XXXXXX"
                      className="flex-1 bg-transparent outline-none text-base sm:text-lg font-mono font-bold tracking-[0.16em] uppercase text-white placeholder:normal-case placeholder:tracking-normal placeholder:font-sans placeholder:text-sm placeholder:text-white/35"
                    />
                    {code && (
                      <button
                        type="button"
                        onClick={() => {
                          setCode('');
                          setStatusMsg(null);
                        }}
                        className="text-xs text-white/45 hover:text-white px-2"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>

                {statusMsg && (
                  <div
                    className={`px-3.5 py-2.5 text-xs font-semibold border ${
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
                  className="w-full h-12 bg-[#f5c400] hover:bg-[#ffd426] disabled:bg-white/12 disabled:text-white/40 text-[#111216] font-black italic text-base tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>{busy ? 'MEMVERIFIKASI KODE...' : 'TUKARKAN SEKARANG'}</span>
                  <ChevronRight className="w-5 h-5" />
                </button>
              </form>
            </div>

            <div className="mt-6 pt-4 border-t border-white/10 grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-xs font-black text-[#f5c400]">INSTAN</div>
                <div className="text-[11px] text-white/50 mt-0.5">Langsung ke saldo</div>
              </div>
              <div>
                <div className="text-xs font-black text-white">1x PER AKUN</div>
                <div className="text-[11px] text-white/50 mt-0.5">Anti duplikasi</div>
              </div>
              <div>
                <div className="text-xs font-black text-[#38bdf8]">SINKRON</div>
                <div className="text-[11px] text-white/50 mt-0.5">Tersimpan otomatis</div>
              </div>
            </div>
          </div>

          {/* Right Rail: History + Guidelines */}
          <div className="flex flex-col gap-4">
            <div className="bg-[#111620] border border-white/12 p-5">
              <div className="flex items-center gap-2 text-xs font-black tracking-wider text-white/90 mb-3">
                <Info className="w-4 h-4 text-[#f5c400]" />
                <span>PANDUAN PENUKARAN</span>
              </div>
              <ol className="space-y-2.5 text-xs text-white/70 leading-relaxed list-decimal list-inside">
                <li>Masukkan kode alfanumerik tanpa spasi. Huruf kecil akan diubah otomatis.</li>
                <li>Setiap kode memiliki kuota dan hanya berlaku satu kali per akun STRIKEPOINT.</li>
                <li>Hadiah Gold dan Ruby otomatis bertambah di pojok kiri atas setelah berhasil.</li>
              </ol>
            </div>

            <div className="flex-1 bg-[#111620] border border-white/12 p-5 flex flex-col min-h-[190px]">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-xs font-black tracking-wider text-white/90">
                  <Clock className="w-4 h-4 text-[#38bdf8]" />
                  <span>RIWAYAT KLAIM</span>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-white/50">
                  {profile.redeemedCodes.length}
                </span>
              </div>

              {profile.redeemedCodes.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
                  <Ticket className="w-8 h-8 text-white/20 mb-2" />
                  <p className="text-xs text-white/45">Belum ada kode yang ditukarkan pada akun ini.</p>
                </div>
              ) : (
                <div className="space-y-2 overflow-y-auto max-h-[200px] pr-1">
                  {profile.redeemedCodes.map((c) => (
                    <div
                      key={c}
                      className="flex items-center justify-between px-3 py-2 bg-[#0b0e15] border border-white/10"
                    >
                      <span className="font-mono text-xs font-bold tracking-wider text-white/90 truncate">{c}</span>
                      <span className="flex items-center gap-1 text-[10px] font-bold text-[#34d399] shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Diklaim
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reward Celebration Modal */}
      {reward && (
        <div
          className="absolute inset-0 z-40 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setReward(null)}
        >
          <div
            className="w-full max-w-sm bg-[#111620] border border-[#f5c400] p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <CheckCircle2 className="w-12 h-12 text-[#34d399] mx-auto mb-2" />
            <h3 className="text-2xl font-black italic text-[#f5c400]" style={{ fontFamily: 'var(--font-display)' }}>
              HADIAH DITERIMA
            </h3>
            <p className="text-xs font-mono text-white/60 mt-1 mb-5">Kode: {reward.code}</p>
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="p-3 bg-[#0b0e15] border border-white/10">
                <Coins className="w-6 h-6 text-[#f5c400] mx-auto mb-1" />
                <div className="text-lg font-black tabular-nums text-[#f5c400]">
                  +{reward.gold.toLocaleString('id-ID')}
                </div>
                <div className="text-[10px] text-white/55">GOLD</div>
              </div>
              <div className="p-3 bg-[#0b0e15] border border-white/10">
                <Gem className="w-6 h-6 text-[#c084fc] mx-auto mb-1" />
                <div className="text-lg font-black tabular-nums text-[#c084fc]">
                  +{reward.ruby.toLocaleString('id-ID')}
                </div>
                <div className="text-[10px] text-white/55">RUBY</div>
              </div>
            </div>
            <button
              onClick={() => setReward(null)}
              className="w-full h-11 bg-[#f5c400] hover:bg-[#ffd426] text-[#111] font-black text-sm tracking-wider"
            >
              SELESAI
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
