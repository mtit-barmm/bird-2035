import React, { useEffect, useState } from 'react';
import {
  User as UserIcon, Bell, Palette, Cpu, Shield, Languages, Plug, Save, CheckCircle2, AlertTriangle, Loader2,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { StratLogo } from '@/components/branding/Logo';

// Show a control only when it takes effect. Anything still being built gets a
// plain <NotYet> note instead of a switch.
type TabId = 'profile' | 'notifications' | 'theme' | 'ai' | 'security' | 'language' | 'integrations';

const PLANNED_INTEGRATIONS = [
  'WhatsApp Business', 'Gmail', 'Google Analytics', 'Google Drive', 'Google Sheets',
  'Google Calendar', 'Zapier', 'Trello', 'Slack', 'GitHub',
];

const SettingsPage: React.FC = () => {
  const { user, profile, updateProfile, updatePassword } = useAuth();
  const [tab, setTab] = useState<TabId>('profile');
  const [profileForm, setProfileForm] = useState({
    full_name: '', organization: '', job_title: '', phone: '',
  });
  const [passwordForm, setPasswordForm] = useState({ next: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setProfileForm({
        full_name: profile.full_name || '',
        organization: profile.organization || '',
        job_title: profile.job_title || '',
        phone: profile.phone || '',
      });
    }
  }, [profile]);

  const save = async (action: () => Promise<unknown>) => {
    setLoading(true); setError(null); setSavedAt(null);
    try {
      await action();
      setSavedAt(new Date().toLocaleTimeString());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : (e as { message?: string })?.message || 'Your change was not saved. Please try again.');
    } finally { setLoading(false); }
  };

  const handleSaveProfile = () => save(() => updateProfile(profileForm));

  const handleChangePassword = () => save(async () => {
    if (passwordForm.next !== passwordForm.confirm) throw new Error('Passwords do not match.');
    if (passwordForm.next.length < 6) throw new Error('Use at least 6 characters.');
    await updatePassword(passwordForm.next);
    setPasswordForm({ next: '', confirm: '' });
  });

  const TABS: { id: TabId; label: string; icon: any }[] = [
    { id: 'profile', label: 'Profile', icon: UserIcon },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'theme', label: 'Theme', icon: Palette },
    { id: 'ai', label: 'BIRD Assistant', icon: Cpu },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'language', label: 'Language', icon: Languages },
    { id: 'integrations', label: 'Integrations', icon: Plug },
  ];

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center gap-4 mb-8">
        <StratLogo size="lg" withGlow />
        <div>
          <h1 className="text-3xl font-black text-white tracking-tight">Settings</h1>
          <p className="text-[#a3bfb3] text-sm">Configure your BIRD 2026–2035 platform experience</p>
        </div>
        {savedAt && (
          <div className="ml-auto flex items-center gap-2 text-xs text-[#6ee7b7]">
            <CheckCircle2 className="w-4 h-4" /> Saved at {savedAt}
          </div>
        )}
        {error && (
          <div role="alert" className="ml-auto flex items-center gap-2 text-sm text-rose-300">
            <AlertTriangle className="w-4 h-4" /> {error}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6">
        <aside className="bg-[#022c22]/60 border border-[#C9A84C]/15 rounded-2xl p-3 h-fit lg:sticky lg:top-4">
          {TABS.map(t => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button key={t.id} onClick={() => { setTab(t.id); setError(null); setSavedAt(null); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  active ? 'bg-[#C9A84C] text-[#022c22] shadow-lg shadow-[#C9A84C]/20' : 'text-[#a3bfb3] hover:bg-[#022c22]/60 hover:text-white'
                }`}>
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </aside>

        <main className="bg-[#022c22]/60 border border-[#C9A84C]/15 rounded-2xl p-6 min-h-[480px]">
          {tab === 'profile' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-white">Profile Settings</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Full Name" value={profileForm.full_name} onChange={(v) => setProfileForm(s => ({ ...s, full_name: v }))} />
                <Field label="Organization" value={profileForm.organization} onChange={(v) => setProfileForm(s => ({ ...s, organization: v }))} />
                <Field label="Job Title" value={profileForm.job_title} onChange={(v) => setProfileForm(s => ({ ...s, job_title: v }))} />
                <Field label="Phone" value={profileForm.phone} onChange={(v) => setProfileForm(s => ({ ...s, phone: v }))} />
                <Field label="Email (read-only)" value={user?.email || ''} onChange={() => {}} disabled />
              </div>
              <PrimaryBtn onClick={handleSaveProfile} loading={loading}>Save Profile</PrimaryBtn>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-white">Notification Settings</h2>
              <NotYet>
                KPI alerts, team mentions and the weekly digest are not sent yet, so there is nothing to switch on or off.
                Your choices will appear here when they are.
              </NotYet>
            </div>
          )}

          {tab === 'theme' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-white">Theme</h2>
              <div className="rounded-xl border border-[#C9A84C]/20 bg-[#022c22]/60 p-4 text-sm text-[#ecfdf5]/85 leading-relaxed">
                BIRD uses a single brand theme — Liquid Glass deep green and gold — so the
                platform matches the public roadmap and dashboard pages and every module stays
                readable. Light mode will return once each module has a tested light palette.
              </div>
            </div>
          )}

          {tab === 'ai' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-white">BIRD Assistant</h2>
              <div className="rounded-xl border border-[#C9A84C]/20 bg-[#022c22]/60 p-4 text-sm text-[#ecfdf5]/85 leading-relaxed space-y-2">
                <p>
                  The assistant and every “Add” or “Suggest” button run in your browser on the BIRD 2026–2035 report,
                  the Master KPI Registry and the provincial outlooks. Nothing you type is sent to an outside AI service, and it
                  keeps working without a connection once the page has loaded.
                </p>
                <p>
                  Figures come from the Master KPI Registry and the report’s data register (Table 7-6). Suggestions are the report’s own
                  survey-scored SWOT factors, TOWS options, BSC objectives and KPIs, and Phase 1 PAPs, matched to your plan.
                </p>
                <p>There is nothing to configure.</p>
              </div>
            </div>
          )}

          {tab === 'security' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-white">Security Settings</h2>
              <div>
                <h3 className="font-bold text-white mb-3">Change Password</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Field label="New Password" type="password" value={passwordForm.next} onChange={(v) => setPasswordForm(s => ({ ...s, next: v }))} />
                  <Field label="Confirm Password" type="password" value={passwordForm.confirm} onChange={(v) => setPasswordForm(s => ({ ...s, confirm: v }))} />
                </div>
                <PrimaryBtn onClick={handleChangePassword} loading={loading}>Update Password</PrimaryBtn>
              </div>
              <NotYet>
                Two-factor authentication and automatic sign-out are not available yet. Until they are, use a strong password
                that you use nowhere else, and sign out on shared computers.
              </NotYet>
            </div>
          )}

          {tab === 'language' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-white">Language Settings</h2>
              <NotYet>BIRD is in English only for now.</NotYet>
            </div>
          )}

          {tab === 'integrations' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-white">Integrations</h2>
              <NotYet>
                <p>BIRD does not connect to these services yet:</p>
                <ul className="list-disc pl-5 my-2 grid sm:grid-cols-2 gap-x-6">
                  {PLANNED_INTEGRATIONS.map((name) => <li key={name}>{name}</li>)}
                </ul>
                <p>Never share an API key or password for them in a comment or a plan.</p>
              </NotYet>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

// Helpers
const NotYet: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="rounded-xl border border-[#C9A84C]/20 bg-[#022c22]/60 p-4 text-sm text-[#ecfdf5]/85 leading-relaxed">
    <p className="font-bold text-[#E8C560] mb-1">Not available yet</p>
    <div>{children}</div>
  </div>
);

const Field: React.FC<{ label: string; value: string; onChange: (v: string) => void; type?: string; disabled?: boolean }> =
  ({ label, value, onChange, type = 'text', disabled }) => (
  <div>
    <label className="block text-xs font-bold text-[#a3bfb3] uppercase tracking-wider mb-1.5">{label}</label>
    <input type={type} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}
      className="w-full px-3 py-2 bg-background border border-[#C9A84C]/20 rounded-lg text-sm text-foreground placeholder:text-[#a3bfb3] focus:outline-none focus:ring-2 focus:ring-[#C9A84C] disabled:opacity-60" />
  </div>
);

const PrimaryBtn: React.FC<{ onClick: () => void; loading?: boolean; children: React.ReactNode }> =
  ({ onClick, loading, children }) => (
  <button onClick={onClick} disabled={loading}
    className="mt-4 px-5 py-2.5 bg-gradient-to-r from-[#C9A84C] to-[#B8942E] text-[#022c22] rounded-xl font-bold text-sm hover:shadow-lg hover:shadow-[#C9A84C]/20 disabled:opacity-50 transition-all flex items-center gap-2">
    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
    {children}
  </button>
);

export default SettingsPage;
