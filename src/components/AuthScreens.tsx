import { useEffect, useState } from 'react';
import { Flame, ArrowLeft, Shuffle, LogIn, UserCheck } from 'lucide-react';
import { audio } from '../services/audio';

export function LoadingScreen({ onDone }: { onDone: () => void }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 1450;
    let raf = 0;
    const step = (now: number) => {
      const pct = Math.min(100, Math.round(((now - start) / duration) * 100));
      setProgress(pct);
      if (pct < 100) {
        raf = requestAnimationFrame(step);
      } else {
        setTimeout(onDone, 180);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [onDone]);

  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-end pb-14 px-6 bg-gradient-to-b from-[#090b10]/85 via-[#180a0d]/80 to-[#090a0d]/95">
      <div className="mb-auto mt-20 flex flex-col items-center text-center">
        <div className="flex items-center gap-3 text-[#f5c400] mb-3">
          <Flame className="w-10 h-10" fill="#e0202a" stroke="#f5c400" strokeWidth={1.6} />
        </div>
        <h1
          className="text-6xl sm:text-7xl font-black italic tracking-wider text-white"
          style={{ fontFamily: 'var(--font-display)', textShadow: '0 4px 0 #8a0c14, 0 0 28px rgba(224,32,42,0.55)' }}
        >
          BLOOD FIRE
        </h1>
        <p className="mt-2 text-xs sm:text-sm tracking-[0.26em] text-white/60 uppercase">
          Battle Royale 3D
        </p>
      </div>

      <div className="w-full max-w-md">
        <div className="flex items-center justify-between text-xs font-semibold tracking-wider text-white/75 mb-2">
          <span>Memuat arena & aset 3D...</span>
          <span className="font-mono tabular-nums text-[#f5c400]">{progress}%</span>
        </div>
        <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#d6141f] via-[#ff4b2b] to-[#f5c400] transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export function ChoiceScreen({
  onLoginChoice,
  onGuestChoice,
  onQuickTest,
}: {
  onLoginChoice: () => void;
  onGuestChoice: () => void;
  onQuickTest: () => void;
}) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end items-center md:items-end px-6 sm:px-12 pb-10 sm:pb-14 pointer-events-none">
      <div className="w-full max-w-md pointer-events-auto flex flex-col items-center md:items-end text-center md:text-right">
        <h1
          className="text-6xl sm:text-7xl font-black italic tracking-wider leading-none text-white"
          style={{ fontFamily: 'var(--font-display)', textShadow: '0 4px 0 #8c0c14, 0 0 26px rgba(224,32,42,0.55)' }}
        >
          BLOOD FIRE
        </h1>
        <p className="mt-2 mb-6 text-sm text-white/70 max-w-xs">
          Geser layar untuk memutar karakter 3D. Pilih mode masuk untuk mulai bertarung.
        </p>

        <div className="flex items-center gap-3 w-full">
          <button
            onClick={() => {
              audio.unlock();
              audio.click();
              onLoginChoice();
            }}
            className="flex-1 h-12 flex items-center justify-center gap-2 bg-[#12141a]/95 border border-white/25 hover:border-[#e0202a] text-white font-bold tracking-wide text-sm transition-colors skew-tab"
          >
            <LogIn className="w-4 h-4 text-[#e0202a]" />
            <span className="whitespace-nowrap">LOGIN BF</span>
          </button>

          <button
            onClick={() => {
              audio.unlock();
              audio.click();
              onGuestChoice();
            }}
            className="flex-1 h-12 flex items-center justify-center gap-2 bg-[#f5c400] hover:bg-[#ffd22b] text-[#111216] font-black tracking-wide text-sm transition-colors skew-tab"
          >
            <UserCheck className="w-4 h-4" />
            <span className="whitespace-nowrap">GUEST</span>
          </button>
        </div>

        <button
          onClick={() => {
            audio.unlock();
            audio.click(820);
            onQuickTest();
          }}
          className="mt-3 flex items-center gap-1.5 text-xs text-white/60 hover:text-white transition-colors py-1 px-2"
          title="Masuk instan akun lokal"
        >
          <Shuffle className="w-3.5 h-3.5" />
          <span>Main cepat akun lokal</span>
        </button>
      </div>
    </div>
  );
}

export function LoginScreen({
  onBack,
  onLogin,
  onRegister,
}: {
  onBack: () => void;
  onLogin: (email: string, password: string) => Promise<string | null>;
  onRegister: (nickname: string, email: string, password: string) => Promise<string | null>;
}) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const canSubmit = email.trim().length > 3 && password.length >= 6 && (tab === 'login' || nickname.trim().length >= 3);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || busy) return;
    audio.click();
    setBusy(true);
    setMsg(tab === 'login' ? 'Sedang masuk...' : 'Mendaftarkan akun...');
    const err =
      tab === 'login'
        ? await onLogin(email.trim(), password)
        : await onRegister(nickname.trim(), email.trim(), password);
    setBusy(false);
    if (err) setMsg(err);
  };

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center md:justify-end px-5 sm:px-12 pointer-events-none">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-[#0c0e13]/92 border border-[#d6141f]/70 p-6 sm:p-7 pointer-events-auto shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={() => {
              audio.click();
              onBack();
            }}
            className="flex items-center gap-1.5 text-xs font-semibold text-white/65 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </button>
          <span className="text-xs font-bold tracking-widest text-[#f5c400]">AKUN BF</span>
        </div>

        <div className="flex border-b border-white/15 mb-5">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setMsg('');
            }}
            className={`flex-1 pb-2.5 text-sm font-bold tracking-wider border-b-2 transition-colors ${
              tab === 'login' ? 'border-[#e0202a] text-white' : 'border-transparent text-white/45 hover:text-white/75'
            }`}
          >
            LOGIN
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setMsg('');
            }}
            className={`flex-1 pb-2.5 text-sm font-bold tracking-wider border-b-2 transition-colors ${
              tab === 'register' ? 'border-[#e0202a] text-white' : 'border-transparent text-white/45 hover:text-white/75'
            }`}
          >
            DAFTAR
          </button>
        </div>

        <div className="space-y-3">
          {tab === 'register' && (
            <input
              type="text"
              value={nickname}
              maxLength={16}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Nickname (3-16 karakter)"
              className="w-full h-11 px-4 bg-[#141720] border border-white/20 focus:border-[#e0202a] outline-none text-sm text-white placeholder:text-white/40"
            />
          )}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Anda"
            autoComplete="email"
            className="w-full h-11 px-4 bg-[#141720] border border-white/20 focus:border-[#e0202a] outline-none text-sm text-white placeholder:text-white/40"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (minimal 6 karakter)"
            autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
            className="w-full h-11 px-4 bg-[#141720] border border-white/20 focus:border-[#e0202a] outline-none text-sm text-white placeholder:text-white/40"
          />
        </div>

        <button
          type="submit"
          disabled={!canSubmit || busy}
          className={`mt-5 w-full h-12 font-black tracking-wider text-sm transition-colors ${
            canSubmit && !busy
              ? 'bg-[#e0202a] hover:bg-[#ff2c36] text-white'
              : 'bg-[#3b1216] text-white/40 cursor-not-allowed'
          }`}
        >
          {busy ? 'MEMPROSES...' : tab === 'login' ? 'LOGIN' : 'DAFTAR AKUN'}
        </button>

        {msg && <p className="mt-3 text-center text-xs text-[#ff8a8a] min-h-[16px]">{msg}</p>}
      </form>
    </div>
  );
}

export function GuestScreen({
  onBack,
  onContinue,
}: {
  onBack: () => void;
  onContinue: (nickname: string) => Promise<string | null>;
}) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const valid = name.trim().length >= 3 && /^[A-Za-z0-9_ ]+$/.test(name.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || busy) {
      setMsg('Nickname 3-16 karakter (huruf, angka, spasi, atau _).');
      return;
    }
    audio.click();
    setBusy(true);
    setMsg('Menyiapkan akun Guest...');
    const err = await onContinue(name.trim());
    setBusy(false);
    if (err) setMsg(err);
  };

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center md:justify-end px-5 sm:px-12 pointer-events-none">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-[#0c0e13]/92 border border-[#f5c400]/70 p-6 sm:p-7 pointer-events-auto shadow-2xl"
      >
        <button
          type="button"
          onClick={() => {
            audio.click();
            onBack();
          }}
          className="flex items-center gap-1.5 text-xs font-semibold text-white/65 hover:text-white transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali</span>
        </button>

        <h2 className="text-3xl font-black italic tracking-wide text-white" style={{ fontFamily: 'var(--font-display)' }}>
          HALO, <span className="text-[#f5c400]">GUEST!</span>
        </h2>
        <p className="mt-1.5 mb-5 text-sm text-white/70">
          Masukkan nickname kamu untuk langsung terjun ke arena Blood Fire.
        </p>

        <input
          type="text"
          value={name}
          maxLength={16}
          autoFocus
          onChange={(e) => {
            setName(e.target.value);
            setMsg('');
          }}
          placeholder="Masukkan nama Anda..."
          className="w-full h-12 px-4 bg-[#141720] border border-white/25 focus:border-[#f5c400] outline-none text-sm text-white placeholder:text-white/40"
        />

        <button
          type="submit"
          disabled={!valid || busy}
          className={`mt-4 w-full h-12 font-black tracking-wider text-sm transition-colors ${
            valid && !busy
              ? 'bg-[#f5c400] hover:bg-[#ffd22b] text-[#111216]'
              : 'bg-[#3d3414] text-white/40 cursor-not-allowed'
          }`}
        >
          {busy ? 'MENYIAPKAN...' : 'LANJUT KE LOBI'}
        </button>

        {msg && <p className="mt-3 text-center text-xs text-[#ff8a8a]">{msg}</p>}
      </form>
    </div>
  );
}
