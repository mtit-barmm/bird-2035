import React, { lazy, Suspense } from 'react';
import { MTITLogo } from '@/components/branding/Logo';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Analytics } from '@vercel/analytics/react';
import { cleanAnalyticsEvent } from '@/lib/analytics';
import { ThemeProvider } from '@/components/theme-provider';
import { AppProvider } from '@/contexts/AppContext';
import MfaGate from '@/components/auth/MfaGate';
import AutoSignOut from '@/components/auth/AutoSignOut';
import { AuthProvider } from '@/contexts/AuthContext';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { Toaster as Sonner } from '@/components/ui/sonner';

// ─── LAZY LOADED PAGE COMPONENTS ────────────────────────────────────────────
const Index          = lazy(() => import('@/pages/Index'));
const AdminDashboard = lazy(() => import('@/pages/AdminDashboard'));
const SharedPlanView = lazy(() => import('@/pages/SharedPlanView'));
const NotFound       = lazy(() => import('@/pages/NotFound'));
const AuthCallback   = lazy(() => import('@/pages/AuthCallback'));
const ResetPassword  = lazy(() => import('@/pages/ResetPassword'));
const OAuthConsent   = lazy(() => import('@/pages/OAuthConsent'));

// ─── LOADING FALLBACK ───────────────────────────────────────────────────────
const AppLoadingFallback = React.memo(() => (
  <div className="min-h-screen bg-[#011a12] flex flex-col items-center justify-center p-6">
    <div className="relative mb-6">
      <MTITLogo size="xl" withGlow className="animate-pulse" />
      <div className="absolute -bottom-2 -right-2 w-8 h-8 border-2 border-[#C9A84C] border-t-transparent rounded-full animate-spin" />
    </div>
    <h2 className="text-[#ecfdf5] font-bold text-xl mb-2">Loading BIRD 2026-2035</h2>
    <p className="text-[#a3bfb3] text-sm">Initializing your strategic workspace…</p>
  </div>
));

// ─── ERROR BOUNDARY ─────────────────────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error?: Error }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('App Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#011a12] text-[#ecfdf5] flex items-center justify-center p-6">
          <div className="text-center max-w-md">
            <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl">⚠</span>
            </div>
            <h1 className="text-2xl font-bold mb-2">Something went wrong</h1>
            <p className="text-[#64748b] text-sm mb-4">
              {this.state.error?.message || 'An unexpected error occurred.'}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#C9A84C] text-[#011a12] font-semibold text-sm hover:bg-[#C9A84C]/90 transition-all"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ─── QUERY CLIENT ───────────────────────────────────────────────────────────
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});

// ─── MAIN APP ───────────────────────────────────────────────────────────────
const App: React.FC = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="dark" storageKey="bird-theme">
        <AppProvider>
          <BrowserRouter>
            <AuthProvider>
            <MfaGate />
            <AutoSignOut />
            <Suspense fallback={<AppLoadingFallback />}>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/platform" element={<Index />} />
                <Route path="/mel-dashboard" element={<Index />} />
                <Route path="/swot-analysis" element={<Index />} />
                <Route path="/systems-thinking" element={<Index />} />
                <Route path="/strategy-matrix" element={<Index />} />
                <Route path="/balanced-scorecard" element={<Index />} />
                <Route path="/paps-management" element={<Index />} />
                <Route path="/templates-library" element={<Index />} />
                <Route path="/team-collaboration" element={<Index />} />
                <Route path="/settings" element={<Index />} />
                <Route path="/export-plan" element={<Index />} />
                <Route path="/flight-simulator" element={<Index />} />
                <Route path="/validation-survey" element={<Index />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/share/:shareId" element={<SharedPlanView />} />
                <Route path="/shared-plan/:planId" element={<SharedPlanView />} />
                {/* Authentication */}
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/oauth/consent" element={<RequireAuth><OAuthConsent /></RequireAuth>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
            <Sonner
              position="top-right"
              richColors
              closeButton
              toastOptions={{
                style: {
                  background: 'hsl(var(--popover))',
                  border: '1px solid rgba(201,168,76,0.35)',
                  color: 'hsl(var(--popover-foreground))',
                },
              }}
            />
            </AuthProvider>
            <Analytics beforeSend={cleanAnalyticsEvent} />
          </BrowserRouter>
        </AppProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
