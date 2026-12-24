import { ChoiceScreen, GuestScreen, LoadingScreen, LoginScreen } from './components/AuthScreens';
import type { LanguageId, PageId } from './types/game';

export function AuthChoiceBundle({
  page,
  lang = 'en',
  onChangeLang,
  onLoadingDone,
  onGoLogin,
  onGoGuest,
  onGoChoice,
  onQuickTest,
  onGoogleSignIn,
  onLogin,
  onRegister,
  onGuestContinue,
}: {
  page: PageId;
  lang?: LanguageId;
  onChangeLang: (l: LanguageId) => void;
  onLoadingDone: () => void;
  onGoLogin: () => void;
  onGoGuest: () => void;
  onGoChoice: () => void;
  onQuickTest: () => void;
  onGoogleSignIn: () => Promise<string | null>;
  onLogin: (email: string, password: string) => Promise<string | null>;
  onRegister: (nickname: string, email: string, password: string) => Promise<string | null>;
  onGuestContinue: (nickname: string) => Promise<string | null>;
}) {
  if (page === 'loading') return <LoadingScreen lang={lang} onDone={onLoadingDone} />;
  if (page === 'choice') {
    return (
      <ChoiceScreen
        lang={lang}
        onChangeLang={onChangeLang}
        onLoginChoice={onGoLogin}
        onGuestChoice={onGoGuest}
        onGoogleSignIn={onGoogleSignIn}
        onQuickTest={onQuickTest}
      />
    );
  }
  if (page === 'login') {
    return <LoginScreen lang={lang} onBack={onGoChoice} onLogin={onLogin} onRegister={onRegister} onGoogleSignIn={onGoogleSignIn} />;
  }
  if (page === 'guest') return <GuestScreen lang={lang} onBack={onGoChoice} onContinue={onGuestContinue} />;
  return null;
}
