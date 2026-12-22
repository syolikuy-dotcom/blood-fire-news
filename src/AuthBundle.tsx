import { ChoiceScreen, GuestScreen, LoadingScreen, LoginScreen } from './components/AuthScreens';
import type { PageId } from './types/game';

export function AuthChoiceBundle({
  page,
  onLoadingDone,
  onGoLogin,
  onGoGuest,
  onGoChoice,
  onQuickTest,
  onLogin,
  onRegister,
  onGuestContinue,
}: {
  page: PageId;
  onLoadingDone: () => void;
  onGoLogin: () => void;
  onGoGuest: () => void;
  onGoChoice: () => void;
  onQuickTest: () => void;
  onLogin: (email: string, password: string) => Promise<string | null>;
  onRegister: (nickname: string, email: string, password: string) => Promise<string | null>;
  onGuestContinue: (nickname: string) => Promise<string | null>;
}) {
  if (page === 'loading') return <LoadingScreen onDone={onLoadingDone} />;
  if (page === 'choice') return <ChoiceScreen onLoginChoice={onGoLogin} onGuestChoice={onGoGuest} onQuickTest={onQuickTest} />;
  if (page === 'login') return <LoginScreen onBack={onGoChoice} onLogin={onLogin} onRegister={onRegister} />;
  if (page === 'guest') return <GuestScreen onBack={onGoChoice} onContinue={onGuestContinue} />;
  return null;
}
