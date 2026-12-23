// src/components/auth/RequireAuth.tsx
// Route guard. While the session is being restored it shows a spinner; when
// signed out it shows an inline sign-in gate (the app has no /login route —
// sign-in is the AuthModal) and remembers the current URL so Google and
// email flows return the user here afterwards.
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { rememberPostAuthRedirect } from '@/contexts/AuthContext';
import { AuthModal } from '@/components/auth/AuthModal';
import { useTr } from '@/lib/i18n';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const tr = useTr();
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const [modalOpen, setModalOpen] = useState(true);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      rememberPostAuthRedirect(`${location.pathname}${location.search}`);
    }
  }, [isLoading, isAuthenticated, location.pathname, location.search]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#011a12] flex items-center justify-center" role="status" aria-label={tr('Loading')}>
        <div className="w-10 h-10 border-2 border-[#C9A84C] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#011a12] text-[#ecfdf5] flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-bold mb-2">{tr('Sign in required')}</h1>
          <p className="text-[#a3bfb3] text-sm mb-5">{tr('Please sign in to continue.')}</p>
          <button
            onClick={() => setModalOpen(true)}
            className="px-4 py-2 rounded-lg bg-[#C9A84C] text-[#011a12] font-semibold text-sm hover:bg-[#C9A84C]/90 transition-all"
          >
            {tr('Sign in')}
          </button>
        </div>
        <AuthModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
      </div>
    );
  }

  return <>{children}</>;
}
