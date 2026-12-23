import { useEffect, useState } from 'react';
import { Flame, ArrowLeft, Shuffle, LogIn, UserCheck, Globe } from 'lucide-react';
import { audio } from '../services/audio';
import { getT } from '../services/i18n';
import type { LanguageId } from '../types/game';

export function LoadingScreen({ lang = 'en', onDone }: { lang?: LanguageId; onDone: () => void }) {
  const t = getT(lang);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 1400;
    let raf = 0;
    const step = (now: number) => {
      const pct = Math.min(100, Math.round(((now - start) / duration) * 100));
      setProgress(pct);
      if (pct < 100) {
        raf = requestAnimationFrame(step);
      } else {
        setTimeout(onDone, 160);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [onDone]);

  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-end pb-14 short:pb-6 px-6 safe-pad bg-gradient-to-b from-[#080a0f]/88 via-[#180a0e]/82 to-[#07090d]/96">
      <div className="mb-auto mt-20 short:mt-8 flex flex-col items-center text-center">
        <div className="flex items-center gap-3 text-[#f5c400] mb-3 short:mb-2">
          <Flame className="w-10 h-10 short:w-8 short:h-8" fill="#e0202a" stroke="#f5c400" strokeWidth={1.6} />
        </div>
        <h1
          className="text-6xl sm:text-7xl short:text-5xl font-black italic tracking-wider text-white"
          style={{ fontFamily: 'var(--font-display)', textShadow: '0 4px 0 #8a0c14, 0 0 28px rgba(224,32,42,0.55)' }}
        >
          STRIKEPOINT
        </h1>
        <p className="mt-2 text-xs sm:text-sm tracking-[0.26em] text-white/65 font-semibold" style={{ fontFamily: 'var(--font-tech)' }}>
          {t.loadingSub}
        </p>
      </div>

      <div className="w-full max-w-md">
        <div className="flex items-center justify-between text-xs font-semibold tracking-wider text-white/75 mb-2">
          <span>{t.loadingAssets}</span>
          <span className="font-mono tabular-nums text-[#f5c400]">{progress}%</span>
        </div>
        <div className="h-2 w-full bg-white/10 overflow-hidden chamfer-sm">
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
  lang = 'en',
  onChangeLang,
  onLoginChoice,
  onGuestChoice,
  onQuickTest,
}: {
  lang?: LanguageId;
  onChangeLang: (l: LanguageId) => void;
  onLoginChoice: () => void;
  onGuestChoice: () => void;
  onQuickTest: () => void;
}) {
  const t = getT(lang);

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between items-center md:items-end px-6 sm:px-12 short:px-6 pt-4 pb-10 sm:pb-14 short:pb-5 safe-pad pointer-events-none">
      {/* Top-right compact Language Switcher */}
      <div className="self-end pointer-events-auto flex items-center gap-1 tac-panel px-1.5 py-1 chamfer-sm">
        <Globe className="w-3.5 h-3.5 text-[#f5c400] mx-1" />
        {(['en', 'id'] as const).map((code) => (
          <button
            key={code}
            onClick={() => {
              audio.click();
              onChangeLang(code);
            }}
            className={`px-2 py-0.5 text-[10px] font-black tracking-wider chamfer-sm transition-colors ${
              lang === code ? 'bg-[#f5c400] text-[#0c0e13]' : 'text-white/60 hover:text-white'
            }`}
          >
            {code.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="w-full max-w-md pointer-events-auto flex flex-col items-center md:items-end text-center md:text-right">
        <h1
          className="text-6xl sm:text-7xl short:text-5xl font-black italic tracking-wider leading-none text-white"
          style={{ fontFamily: 'var(--font-display)', textShadow: '0 4px 0 #8c0c14, 0 0 26px rgba(224,32,42,0.55)' }}
        >
          STRIKEPOINT
        </h1>
        <p className="mt-2 mb-5 short:mb-3 text-sm short:text-xs text-white/70 max-w-xs">
          {t.choiceTagline}
        </p>

        <div className="flex items-center gap-3 w-full">
          <button
            onClick={() => {
              audio.unlock();
              audio.click();
              onLoginChoice();
            }}
            className="flex-1 h-12 short:h-10 flex items-center justify-center gap-2 tac-card border-white/25 hover:border-[#e0202a] text-white font-bold tracking-wider text-sm transition-colors skew-tab"
          >
            <LogIn className="w-4 h-4 text-[#e0202a]" />
            <span className="whitespace-nowrap" style={{ fontFamily: 'var(--font-tech)' }}>{t.signIn}</span>
          </button>

          <button
            onClick={() => {
              audio.unlock();
              audio.click();
              onGuestChoice();
            }}
            className="flex-1 h-12 short:h-10 flex items-center justify-center gap-2 tac-btn-primary tac-sheen text-sm tracking-wider"
          >
            <UserCheck className="w-4 h-4" />
            <span className="whitespace-nowrap" style={{ fontFamily: 'var(--font-tech)' }}>{t.guest}</span>
          </button>
        </div>

        <button
          onClick={() => {
            audio.unlock();
            audio.click(820);
            onQuickTest();
          }}
          className="mt-3 flex items-center gap-1.5 text-xs text-white/60 hover:text-white transition-colors py-1 px-2"
          title={t.quickLocal}
        >
          <Shuffle className="w-3.5 h-3.5" />
          <span>{t.quickLocal}</span>
        </button>
      </div>
    </div>
  );
}

export function LoginScreen({
  lang = 'en',
  onBack,
  onLogin,
  onRegister,
}: {
  lang?: LanguageId;
  onBack: () => void;
  onLogin: (email: string, password: string) => Promise<string | null>;
  onRegister: (nickname: string, email: string, password: string) => Promise<string | null>;
}) {
  const t = getT(lang);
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
    setMsg(t.processing);
    const err =
      tab === 'login'
        ? await onLogin(email.trim(), password)
        : await onRegister(nickname.trim(), email.trim(), password);
    setBusy(false);
    if (err) setMsg(err);
  };

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center md:justify-end px-5 sm:px-12 safe-pad pointer-events-none">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md tac-panel-accent p-6 sm:p-7 short:p-4 pointer-events-auto shadow-2xl"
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
            <span>{t.back}</span>
          </button>
          <span className="text-xs font-bold tracking-[0.16em] text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
            {t.accountHeader}
          </span>
        </div>

        <div className="flex border-b border-white/15 mb-5 short:mb-3">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setMsg('');
            }}
            className={`flex-1 pb-2.5 text-sm font-bold tracking-wider border-b-2 transition-colors ${
              tab === 'login' ? 'border-[#e0202a] text-white' : 'border-transparent text-white/45 hover:text-white/75'
            }`}
            style={{ fontFamily: 'var(--font-tech)' }}
          >
            {t.loginTab}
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
            style={{ fontFamily: 'var(--font-tech)' }}
          >
            {t.registerTab}
          </button>
        </div>

        <div className="space-y-3 short:space-y-2">
          {tab === 'register' && (
            <input
              type="text"
              value={nickname}
              maxLength={16}
              onChange={(e) => setNickname(e.target.value)}
              placeholder={lang === 'id' ? 'Nickname (3–16 karakter)' : 'Callsign (3–16 chars)'}
              className="w-full h-11 short:h-9 px-4 tac-card focus:border-[#e0202a] outline-none text-sm text-white placeholder:text-white/40"
            />
          )}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            autoComplete="email"
            className="w-full h-11 short:h-9 px-4 tac-card focus:border-[#e0202a] outline-none text-sm text-white placeholder:text-white/40"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={lang === 'id' ? 'Password (min. 6 karakter)' : 'Password (min. 6 chars)'}
            autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
            className="w-full h-11 short:h-9 px-4 tac-card focus:border-[#e0202a] outline-none text-sm text-white placeholder:text-white/40"
          />
        </div>

        <button
          type="submit"
          disabled={!canSubmit || busy}
          className={`mt-5 short:mt-3 w-full h-12 short:h-10 font-black tracking-wider text-sm transition-colors ${
            canSubmit && !busy ? 'tac-btn-danger' : 'bg-[#3b1216] text-white/40 cursor-not-allowed chamfer-sm'
          }`}
        >
          {busy ? t.processing : tab === 'login' ? t.loginTab : t.createAccount}
        </button>

        {msg && <p className="mt-3 text-center text-xs text-[#ff8a8a] min-h-[16px]">{msg}</p>}
      </form>
    </div>
  );
}

export function GuestScreen({
  lang = 'en',
  onBack,
  onContinue,
}: {
  lang?: LanguageId;
  onBack: () => void;
  onContinue: (nickname: string) => Promise<string | null>;
}) {
  const t = getT(lang);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const valid = name.trim().length >= 3 && /^[A-Za-z0-9_ ]+$/.test(name.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || busy) {
      setMsg(lang === 'id' ? 'Nickname 3–16 karakter (huruf, angka, spasi, atau _).' : 'Callsign must be 3–16 chars (letters, numbers, space, or _).');
      return;
    }
    audio.click();
    setBusy(true);
    setMsg(t.processing);
    const err = await onContinue(name.trim());
    setBusy(false);
    if (err) setMsg(err);
  };

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center md:justify-end px-5 sm:px-12 safe-pad pointer-events-none">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md tac-panel-accent p-6 sm:p-7 short:p-4 pointer-events-auto shadow-2xl"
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
          <span>{t.back}</span>
        </button>

        <h2 className="text-3xl font-black italic tracking-wide text-white" style={{ fontFamily: 'var(--font-display)' }}>
          {t.guestTitle} <span className="text-[#f5c400]">ID</span>
        </h2>
        <p className="mt-1.5 mb-5 short:mb-3 text-sm short:text-xs text-white/70">{t.guestSub}</p>

        <input
          type="text"
          value={name}
          maxLength={16}
          autoFocus
          onChange={(e) => {
            setName(e.target.value);
            setMsg('');
          }}
          placeholder={t.guestPlaceholder}
          className="w-full h-12 short:h-10 px-4 tac-card focus:border-[#f5c400] outline-none text-sm text-white placeholder:text-white/40"
        />

        <button
          type="submit"
          disabled={!valid || busy}
          className={`mt-4 w-full h-12 short:h-10 font-black tracking-wider text-sm transition-colors ${
            valid && !busy ? 'tac-btn-primary' : 'bg-[#3d3414] text-white/40 cursor-not-allowed chamfer-sm'
          }`}
        >
          {busy ? t.processing : t.continueLobby}
        </button>

        {msg && <p className="mt-3 text-center text-xs text-[#ff8a8a]">{msg}</p>}
      </form>
    </div>
  );
}
