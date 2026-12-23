import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { StratLogo } from '@/components/branding/Logo';
import {
  Users, Eye, UserCheck, Smartphone, AlertTriangle, ArrowLeft, Loader2, Search, Download, Shield, type LucideIcon
} from 'lucide-react';

// Platform-wide view for BIRD administrators (public.admins). Team admins manage
// their own members in Team Collaboration and do not see this page.

interface Signup {
  id: string;
  email: string;
  full_name: string | null;
  organization: string | null;
  job_title: string | null;
  created_at: string;
}

interface Visit {
  id: string;
  user_id: string | null;
  page: string | null;
  user_agent: string | null;
  created_at: string;
}

interface Activity {
  id: string;
  action_type: string;
  entity_type: string | null;
  details: unknown;
  created_at: string;
}

const VISIT_LIMIT = 1000;

const deviceOf = (userAgent: string | null): string => {
  if (!userAgent) return 'Unknown';
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(userAgent)) return 'Tablet';
  if (/Mobi|iPhone|Android/i.test(userAgent)) return 'Mobile';
  return 'Desktop';
};

const countBy = <T,>(rows: T[], key: (row: T) => string): [string, number][] => {
  const counts = new Map<string, number>();
  rows.forEach((row) => counts.set(key(row), (counts.get(key(row)) || 0) + 1));
  return [...counts].sort((a, b) => b[1] - a[1]);
};

// A cell that starts with = + - or @ would run as a formula in Excel.
const csvCell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

const AdminDashboard: React.FC = () => {
  const { user, isAuthenticated, isAdmin, isLoading } = useAuth();
  const navigate = useNavigate();

  const [signups, setSignups] = useState<Signup[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [totals, setTotals] = useState({ signups: 0, visits: 0 });
  const [activity, setActivity] = useState<Activity[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<'created_at' | 'email'>('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      setLoadingData(true);
      try {
        const [profilesRes, visitsRes, activityRes] = await Promise.all([
          supabase.from('user_profiles').select('id, email, full_name, organization, job_title, created_at', { count: 'exact' })
            .order('created_at', { ascending: false }).limit(1000),
          supabase.from('visit_logs').select('id, user_id, page, user_agent, created_at', { count: 'exact' })
            .order('created_at', { ascending: false }).limit(VISIT_LIMIT),
          supabase.from('activity_logs').select('id, action_type, entity_type, details, created_at')
            .order('created_at', { ascending: false }).limit(200),
        ]);
        setSignups((profilesRes.data || []) as Signup[]);
        setVisits((visitsRes.data || []) as Visit[]);
        setActivity((activityRes.data || []) as Activity[]);
        setTotals({ signups: profilesRes.count ?? 0, visits: visitsRes.count ?? 0 });
        setErrors([
          profilesRes.error && `Sign-ups: ${profilesRes.error.message}`,
          visitsRes.error && `Visits: ${visitsRes.error.message}`,
          activityRes.error && `Activity: ${activityRes.error.message}`,
        ].filter((e): e is string => !!e));
      } finally { setLoadingData(false); }
    })();
  }, [isAdmin]);

  // ─── Stats (visit breakdowns cover the latest VISIT_LIMIT visits) ───
  const stats = useMemo(() => {
    const devices = countBy(visits, (v) => deviceOf(v.user_agent));
    const mobile = devices.find(([d]) => d === 'Mobile')?.[1] ?? 0;
    return {
      devices,
      pages: countBy(visits, (v) => v.page || 'Unknown').slice(0, 6),
      mobileShare: visits.length ? `${Math.round((mobile / visits.length) * 100)}%` : '—',
      signedInShare: visits.length ? `${Math.round((visits.filter((v) => v.user_id).length / visits.length) * 100)}%` : '—',
    };
  }, [visits]);

  // Signups over time (last 14 days)
  const signupsByDay = useMemo(() => {
    const days: Record<string, number> = {};
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today); d.setDate(today.getDate() - i);
      days[d.toISOString().split('T')[0]] = 0;
    }
    signups.forEach(s => {
      const day = (s.created_at || '').split('T')[0];
      if (day in days) days[day]++;
    });
    return days;
  }, [signups]);

  // Filter + sort
  const filteredSignups = useMemo(() => {
    let arr = [...signups];
    if (search) {
      const q = search.toLowerCase();
      arr = arr.filter(s =>
        (s.email || '').toLowerCase().includes(q) ||
        (s.full_name || '').toLowerCase().includes(q) ||
        (s.organization || '').toLowerCase().includes(q));
    }
    arr.sort((a, b) => {
      const va = a[sortKey] || '';
      const vb = b[sortKey] || '';
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return arr;
  }, [signups, search, sortKey, sortDir]);

  const exportCSV = () => {
    const rows = [
      ['Email', 'Name', 'Organization', 'Job title', 'Signed up'],
      ...filteredSignups.map(s => [s.email, s.full_name || '', s.organization || '', s.job_title || '', s.created_at]),
    ];
    const csv = rows.map(r => r.map(csvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `signups_${Date.now()}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md text-center">
          <Shield className="w-10 h-10 text-amber-400 mx-auto mb-4" />
          <h1 className="text-xl font-black text-white mb-2">Administrators only</h1>
          <p className="text-sm text-slate-400 mb-6">
            {isAuthenticated
              ? `You are signed in as ${user?.email}, which is not a platform administrator.`
              : 'Sign in with a platform administrator account to open this page.'}
          </p>
          <button onClick={() => navigate('/platform')} className="px-4 py-2 bg-cyan-600 text-white rounded-lg text-sm font-bold hover:bg-cyan-500">
            Go to the platform
          </button>
        </div>
      </div>
    );
  }

  const maxSignupCount = Math.max(...Object.values(signupsByDay), 1);

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate('/platform')} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <StratLogo size="lg" withGlow />
            <div>
              <h1 className="text-2xl font-black text-white">Super Admin Dashboard</h1>
              <p className="text-xs text-slate-500">Logged in as {user?.email}</p>
            </div>
          </div>
          <button onClick={exportCSV} className="px-4 py-2 bg-cyan-600 text-white rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-cyan-500">
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>

        {errors.length > 0 && (
          <div role="alert" className="mb-6 flex gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <div>
              <p className="font-bold">Some figures could not be loaded, so they are missing below.</p>
              {errors.map((e) => <p key={e}>{e}</p>)}
            </div>
          </div>
        )}

        {/* Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <StatCard icon={Users} label="Sign-ups" value={totals.signups} tone="text-cyan-400" />
          <StatCard icon={Eye} label="Visits" value={totals.visits} tone="text-blue-400" />
          <StatCard icon={UserCheck} label="Signed-in visits" value={stats.signedInShare} tone="text-emerald-400" />
          <StatCard icon={Smartphone} label="On mobile" value={stats.mobileShare} tone="text-amber-400" />
        </div>
        {totals.visits > VISIT_LIMIT && (
          <p className="-mt-3 mb-6 text-xs text-slate-500">Visit shares, pages and devices cover the latest {VISIT_LIMIT.toLocaleString()} visits.</p>
        )}

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white mb-3">Sign-ups over time (14 days)</h3>
            <div className="flex items-end gap-1 h-32">
              {Object.entries(signupsByDay).map(([day, count]) => (
                <div key={day} className="flex-1 flex flex-col items-center gap-1" title={`${day}: ${count}`}>
                  <div className="text-[9px] text-slate-500">{count || ''}</div>
                  <div className="w-full bg-gradient-to-t from-cyan-600 to-cyan-400 rounded-sm"
                    style={{ height: `${Math.max((count / maxSignupCount) * 90, 4)}px` }} />
                  <div className="text-[8px] text-[#ecfdf5]/70">{day.slice(8)}</div>
                </div>
              ))}
            </div>
          </div>

          <CountList title="Most visited pages" rows={stats.pages} />
          <CountList title="Devices used" rows={stats.devices} />
        </div>

        {/* Filters */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-3 flex flex-wrap gap-3">
          <div className="flex-1 min-w-[200px] flex items-center gap-2 bg-slate-800 px-3 rounded-lg">
            <Search className="w-4 h-4 text-slate-500" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search email, name, organization..."
              className="flex-1 bg-transparent py-2 outline-none text-sm text-white placeholder:text-slate-500" />
          </div>
          <select value={`${sortKey}:${sortDir}`} onChange={(e) => {
            const [k, d] = e.target.value.split(':');
            setSortKey(k as 'created_at' | 'email'); setSortDir(d as 'asc' | 'desc');
          }} className="bg-slate-800 px-3 rounded-lg text-sm text-white outline-none">
            <option value="created_at:desc">Newest first</option>
            <option value="created_at:asc">Oldest first</option>
            <option value="email:asc">Email A-Z</option>
            <option value="email:desc">Email Z-A</option>
          </select>
        </div>

        {/* Signups Table */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden mb-6">
          <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
            <h3 className="font-bold text-white">Sign-ups ({filteredSignups.length})</h3>
            {loadingData && <Loader2 className="w-4 h-4 text-slate-500 animate-spin" />}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-800/40 text-slate-400 text-xs uppercase tracking-wider">
                <tr>
                  <th className="text-left px-4 py-3">Email</th>
                  <th className="text-left px-4 py-3">Name</th>
                  <th className="text-left px-4 py-3">Organization</th>
                  <th className="text-left px-4 py-3">Job title</th>
                  <th className="text-left px-4 py-3">Signed up</th>
                </tr>
              </thead>
              <tbody>
                {filteredSignups.map(s => (
                  <tr key={s.id} className="border-t border-slate-800 hover:bg-slate-800/30">
                    <td className="px-4 py-3 text-white font-medium">{s.email}</td>
                    <td className="px-4 py-3 text-slate-300">{s.full_name || '—'}</td>
                    <td className="px-4 py-3 text-slate-300">{s.organization || '—'}</td>
                    <td className="px-4 py-3 text-slate-300">{s.job_title || '—'}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{new Date(s.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
                {filteredSignups.length === 0 && !loadingData && (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500 text-sm">No sign-ups match your search</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Activity */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-800 flex items-center gap-2">
            <h3 className="font-bold text-white">Latest changes to plans</h3>
          </div>
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-800">
            {activity.map(a => (
              <div key={a.id} className="px-5 py-3 hover:bg-slate-800/30">
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-cyan-400 mt-2" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white font-medium">{[a.action_type, a.entity_type].filter(Boolean).join(' · ').replace(/_/g, ' ')}</p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">{JSON.stringify(a.details)}</p>
                  </div>
                  <span className="text-[10px] text-[#ecfdf5]/70">{new Date(a.created_at).toLocaleString()}</span>
                </div>
              </div>
            ))}
            {activity.length === 0 && (
              <div className="px-5 py-8 text-center text-slate-500 text-sm">No recent activity</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const CountList: React.FC<{ title: string; rows: [string, number][] }> = ({ title, rows }) => (
  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
    <h3 className="text-sm font-bold text-white mb-3">{title}</h3>
    <div className="space-y-3">
      {rows.map(([name, count]) => (
        <div key={name} className="flex items-center justify-between gap-3 text-sm">
          <span className="text-slate-300 truncate">{name}</span>
          <span className="text-white font-bold">{count}</span>
        </div>
      ))}
      {rows.length === 0 && <p className="text-xs text-slate-500">No data yet</p>}
    </div>
  </div>
);

const StatCard: React.FC<{ icon: LucideIcon; label: string; value: string | number; tone: string }> = ({ icon: Icon, label, value, tone }) => (
  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
    <Icon className={`w-5 h-5 ${tone} mb-2`} />
    <p className="text-xs text-slate-500 uppercase tracking-wider font-bold">{label}</p>
    <p className="text-2xl font-black text-white mt-1">{value}</p>
  </div>
);

export default AdminDashboard;
