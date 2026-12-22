// src/hooks/useAuth.ts
// Thin re-export. The implementation lives in src/contexts/AuthContext.tsx and
// runs once at the app root, so every consumer shares one session, one profile
// and one onAuthStateChange subscription. Existing `import { useAuth }` call
// sites (AppLayout, AuthModal, SettingsPage, …) keep working unchanged.
export { useAuthContext as useAuth } from '@/contexts/AuthContext';
export type { UserProfile } from '@/contexts/AuthContext';
