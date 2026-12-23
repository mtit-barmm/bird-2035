import React from 'react';
import {
  LayoutDashboard, Target, Network, Sparkles, BarChart3, FolderKanban, FileText,
  ChevronLeft, ChevronRight, Cloud, Users, Layers, X,
  HelpCircle, ClipboardCheck, Star, Settings, ExternalLink,
  Gauge, Globe, BookOpen, Map as MapIcon, MapPin, Presentation, ChevronDown
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { MTITLogo } from '@/components/branding/Logo';
import { openExternal } from '@/lib/bird-urls';
import { useTr } from '@/lib/i18n';

interface SidebarProps {
  activeView: string;
  onViewChange: (view: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isOnline: boolean;
  lastSynced: string | null;
  planName?: string;
  isMobileMenuOpen: boolean;
  onCloseMobileMenu: () => void;
  onShowTutorial: () => void;
  onShowProfile: () => void;
}

const mainMenuItems = [
  { id: 'dashboard', label: 'MEL Dashboard', icon: LayoutDashboard, description: 'Monitor, Evaluate, Learn' },
  { id: 'swot', label: 'SWOT Analysis', icon: Target, description: 'Structured Diagnostics' },
  { id: 'systems', label: 'Systems Thinking', icon: Network, description: 'Visualize Relationships' },
  { id: 'strategy', label: 'Strategic Options', icon: Sparkles, description: 'SO/ST/WO/WT Options' },
  { id: 'scorecard', label: 'Balanced Scorecard', icon: BarChart3, description: 'Objectives & KPIs' },
  { id: 'paps', label: 'PAPs Management', icon: FolderKanban, description: 'Programs & Projects' },
  { id: 'templates', label: 'Templates Library', icon: Layers, description: 'Reusable Plan Templates' },
  { id: 'team', label: 'Team Collaboration', icon: Users, description: 'Share & Collaborate' },
  { id: 'simulator', label: 'Management Flight Simulator', icon: Gauge, description: 'What-If Policy Levers' },
  { id: 'export', label: 'Plan Generator', icon: FileText, description: 'Export Reports' },
  { id: 'settings', label: 'Settings', icon: Settings, description: 'Preferences & Account' },
];

// ── Access to Public Pages ─────────────────────────────────────────────────────
// Static pages served from /public, opened in a new tab. CLP: LP3 (investor
// confidence through transparent, public roadmap information).
const publicPageGroups = [
  {
    title: 'Roadmap & Strategy',
    pages: [
      { id: 'pub-roadmap', label: 'Investment Roadmap', href: '/roadmap.html', icon: MapIcon, description: 'BIRD 2026–2035 roadmap' },
      { id: 'pub-ieb', label: 'BEIE Framework', href: '/ieb.html', icon: Globe, description: 'Economic & investment ecosystem' },
      { id: 'pub-kpi', label: 'Strategy Map & KPIs', href: '/kpi.html', icon: BarChart3, description: 'Interactive KPI dashboard' },
      { id: 'pub-dashboard', label: 'MEL Dashboard (Public)', href: '/dashboard.html', icon: LayoutDashboard, description: 'Strategic MEL dashboard' },
      { id: 'pub-options', label: 'Strategy Formulation', href: '/options.html', icon: Sparkles, description: 'Strategic options' },
      { id: 'pub-action-plan', label: 'One-Year Action Plan', href: '/action-plan.html', icon: ClipboardCheck, description: 'Action plan 2026' },
      { id: 'pub-territorial', label: 'Territorial Orchestration', href: '/bird-territorial-orchestration.html', icon: MapPin, description: 'Layered map & targets race' },
      { id: 'pub-actors', label: 'Actors-Value Network', href: '/actors-value-network.html', icon: Network, description: 'BEIE actor mapping' },
      { id: 'pub-report', label: 'Integrated Report', href: '/report/integrated-report.html', icon: FileText, description: 'Full BIRD report' },
      { id: 'pub-slides', label: 'Consultation Deck', href: '/slides.html', icon: Presentation, description: 'Public consultation slides' },
      { id: 'pub-survey', label: 'Validation Results', href: '/survey-dashboard.html', icon: Star, description: 'What 76 respondents told us' },
    ],
  },
  {
    title: 'Provincial Outlooks',
    pages: [
      { id: 'pub-basilan', label: 'Basilan', href: '/basilan-outlook.html', icon: MapPin, description: 'Economic & investment outlook' },
      { id: 'pub-lds', label: 'Lanao del Sur', href: '/lanao-delsur-outlook.html', icon: MapPin, description: 'Economic & investment outlook' },
      { id: 'pub-lds-poa', label: 'Lanao del Sur PoA', href: '/lds-poa.html', icon: MapPin, description: 'Programme of activities' },
      { id: 'pub-mdn', label: 'Maguindanao del Norte', href: '/maguindanao-delnorte-outlook.html', icon: MapPin, description: 'Economic & investment outlook' },
      { id: 'pub-mds', label: 'Maguindanao del Sur', href: '/maguindanao-delsur-outlook.html', icon: MapPin, description: 'Economic & investment outlook' },
      { id: 'pub-sga', label: 'Special Geographic Area', href: '/sga-outlook.html', icon: MapPin, description: 'Economic & investment outlook' },
      { id: 'pub-tawi', label: 'Tawi-Tawi', href: '/tawi-tawi-outlook.html', icon: MapPin, description: 'Economic & investment outlook' },
    ],
  },
  {
    title: 'Guides & Resources',
    pages: [
      { id: 'pub-manual', label: 'User Manual', href: '/user-manual.html', icon: BookOpen, description: 'Platform guide' },
      { id: 'pub-student', label: "Student's Guide", href: '/student-guide.html', icon: BookOpen, description: 'BEIE framework primer' },
      { id: 'pub-resources', label: 'Resource Library', href: '/resources.html', icon: Layers, description: 'Documents & references' },
      { id: 'pub-contact', label: 'Contact', href: '/contact.html', icon: Users, description: 'Investment team' },
    ],
  },
];

const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onViewChange,
  isCollapsed,
  onToggleCollapse,
  isOnline,
  lastSynced,
  planName,
  isMobileMenuOpen,
  onCloseMobileMenu,
  onShowTutorial,
  onShowProfile,
}) => {
  const tr = useTr();
  const [publicPagesOpen, setPublicPagesOpen] = React.useState(false);
  const isExpanded = !isCollapsed || isMobileMenuOpen;

  const PublicPageLink = ({ page }: { page: (typeof publicPageGroups)[number]['pages'][number] }) => {
    const Icon = page.icon;
    return (
      <button
        id={`nav-public-${page.id}`}
        onClick={() => {
          openExternal(page.href);
          if (window.innerWidth < 1024) onCloseMobileMenu();
        }}
        className={cn(
          "w-full flex items-center gap-3 px-3 py-2 rounded-xl transition-all duration-200 group relative",
          "text-[#a3bfb3] hover:bg-[#022c22]/60 hover:text-[#ecfdf5]",
          isExpanded ? "pl-6" : ""
        )}
        aria-label={tr('{page} (opens in a new tab)', { page: page.label })}
      >
        <Icon className="w-4 h-4 flex-shrink-0 transition-colors group-hover:text-[#C9A84C]" />
        {isExpanded && (
          <>
            <span className="text-left text-xs font-medium truncate flex-1">{page.label}</span>
            <ExternalLink className="w-3 h-3 flex-shrink-0 opacity-50 group-hover:opacity-100 transition-opacity" />
          </>
        )}
        {!isExpanded && (
          <div className="absolute left-full ml-4 px-3 py-2 bg-[#022c22]/60 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 border border-[#C9A84C]/20 shadow-xl">
            <p className="font-semibold text-sm">{page.label}</p>
            <p className="text-[#a3bfb3] text-[10px] mt-0.5">{tr(page.description)}</p>
          </div>
        )}
      </button>
    );
  };

  const NavItem = ({ item, isSubItem = false }: { item: any; isSubItem?: boolean }) => {
    const Icon = item.icon;
    const isActive = activeView === item.id;
    const isHighlighted = item.highlight;

    return (
      <button
        id={`nav-item-${item.id}`}
        onClick={() => {
          onViewChange(item.id);
          if (window.innerWidth < 1024) onCloseMobileMenu();
        }}
        className={cn(
          "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group relative",
          isActive
            ? isHighlighted
              ? "bg-[#C9A84C] text-[#022c22] shadow-lg shadow-[#C9A84C]/30"
              : "bg-[#C9A84C] text-[#022c22] shadow-lg shadow-[#C9A84C]/20"
            : isHighlighted
              ? "text-[#E8C560] hover:bg-[#C9A84C]/10 hover:text-[#C9A84C] border border-[#C9A84C]/20"
              : "text-[#a3bfb3] hover:bg-[#022c22]/60 hover:text-[#ecfdf5]",
          isSubItem && !isCollapsed ? "pl-9 py-2" : ""
        )}
        aria-current={isActive ? 'page' : undefined}
      >
        <Icon className={cn(
          "w-5 h-5 flex-shrink-0 transition-colors",
          isActive
            ? "text-[#022c22]"
            : isHighlighted
              ? "group-hover:text-[#C9A84C]"
              : "group-hover:text-[#C9A84C]"
        )} />
        {(!isCollapsed || isMobileMenuOpen) && (
          <div className="text-left overflow-hidden flex-1">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold truncate leading-none mb-1">{tr(item.label)}</p>
              {item.badge && (
                <span className="px-1.5 py-0.5 text-[9px] font-bold bg-[#C9A84C] text-[#022c22] rounded-full uppercase tracking-wider">
                  {item.badge}
                </span>
              )}
            </div>
            {!isSubItem && (
              <p className={cn(
                "text-[10px] truncate",
                isActive
                  ? isHighlighted ? "text-[#022c22]/90" : "text-[#022c22]/90"
                  : isHighlighted ? "text-[#E8C560]/70" : "text-[#a3bfb3]"
              )}>
                {tr(item.description)}
              </p>
            )}
          </div>
        )}
        {item.external && (!isCollapsed || isMobileMenuOpen) && (
          <ExternalLink className="w-3.5 h-3.5 flex-shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" />
        )}
        {isCollapsed && !isMobileMenuOpen && (
          <div className="absolute left-full ml-4 px-3 py-2 bg-[#022c22]/60 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 border border-[#C9A84C]/20 shadow-xl">
            <div className="flex items-center gap-2">
              <p className="font-semibold text-sm">{tr(item.label)}</p>
              {item.badge && (
                <span className="px-1.5 py-0.5 text-[9px] font-bold bg-[#C9A84C] text-[#022c22] rounded-full uppercase tracking-wider">
                  {item.badge}
                </span>
              )}
            </div>
            <p className="text-[#a3bfb3] text-[10px] mt-0.5">{tr(item.description)}</p>
          </div>
        )}
      </button>
    );
  };

  return (
    <>
      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-[#022c22]/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={onCloseMobileMenu}
        />
      )}

      <aside
        id="app-sidebar"
        className={cn(
          "fixed left-0 top-0 h-full bg-[#022c22] text-white transition-all duration-300 z-50 flex flex-col border-r border-[#C9A84C]/15",
          isCollapsed ? "w-16" : "w-64",
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Header/Logo */}
        <div className="p-4 border-b border-[#C9A84C]/15 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => onViewChange('dashboard')}>
            <MTITLogo size="md" />
            {(!isCollapsed || isMobileMenuOpen) && (
              <h1 className="font-display font-bold text-sm tracking-wide text-[#ecfdf5] whitespace-nowrap">
                BIRD <span className="text-[#C9A84C]">2026–2035</span>
              </h1>
            )}
          </div>
          {isMobileMenuOpen && (
            <button onClick={onCloseMobileMenu} aria-label={tr('Close menu')} className="p-1 hover:bg-[#022c22]/60 rounded-md lg:hidden">
              <X className="w-5 h-5 text-[#a3bfb3]" />
            </button>
          )}
        </div>

        {/* Plan Context */}
        {(!isCollapsed || isMobileMenuOpen) && (
          <div className="px-4 py-4 bg-[#022c22]/30">
            <p className="text-[10px] text-[#a3bfb3] uppercase tracking-widest font-bold mb-1">{tr('Current Focus')}</p>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#C9A84C] animate-pulse" />
              <p className="text-sm font-medium text-[#ecfdf5]/90 truncate">{planName || tr('Select a Plan')}</p>
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 py-4 overflow-y-auto custom-scrollbar px-3 space-y-1">
          {mainMenuItems.map((item) => (
            <NavItem key={item.id} item={item} />
          ))}

          {/* Access to Public Pages */}
          <div className="mt-4 border-t border-[#C9A84C]/10 pt-4">
            <button
              id="sidebar-btn-public-pages"
              onClick={() => setPublicPagesOpen((o) => !o)}
              aria-expanded={publicPagesOpen}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[#a3bfb3] hover:bg-[#C9A84C]/10 hover:text-[#C9A84C] transition-all group relative"
            >
              <Globe className="w-5 h-5 flex-shrink-0" />
              {isExpanded && (
                <>
                  <span className="text-sm font-semibold flex-1 text-left">{tr('Access to Public Pages')}</span>
                  <ChevronDown className={cn("w-4 h-4 transition-transform", publicPagesOpen ? "rotate-180" : "")} />
                </>
              )}
              {!isExpanded && (
                <div className="absolute left-full ml-4 px-3 py-2 bg-[#022c22]/60 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 border border-[#C9A84C]/20 shadow-xl">
                  <p className="font-semibold text-sm">{tr('Access to Public Pages')}</p>
                  <p className="text-[#a3bfb3] text-[10px] mt-0.5">{tr('Roadmap, outlooks & guides (new tab)')}</p>
                </div>
              )}
            </button>
            {publicPagesOpen && (
              <div className="mt-1 space-y-0.5">
                {publicPageGroups.map((group) => (
                  <div key={group.title} className="pt-2">
                    {isExpanded && (
                      <p className="px-3 pb-1 text-[9px] text-[#a3bfb3]/80 uppercase tracking-widest font-bold">{tr(group.title)}</p>
                    )}
                    {group.pages.map((page) => (
                      <PublicPageLink key={page.id} page={page} />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tutorial */}
          <div className="my-4 border-t border-[#C9A84C]/10 pt-4">
            <button
              onClick={onShowTutorial}
              id="sidebar-btn-tutorial"
              className="w-full flex items-center gap-3 px-3 py-2.5 mt-1 rounded-xl text-[#a3bfb3] hover:bg-[#C9A84C]/10 hover:text-[#C9A84C] transition-all"
            >
              <HelpCircle className="w-5 h-5 flex-shrink-0" />
              {(!isCollapsed || isMobileMenuOpen) && (
                <span className="text-sm font-semibold">{tr('Navigation Tutorial')}</span>
              )}
            </button>
          </div>
        </nav>

        {/* Footer */}
        <div className="mt-auto border-t border-[#C9A84C]/15 bg-[#022c22]/80 p-3">
          <div className={cn("flex flex-col gap-2", isCollapsed && !isMobileMenuOpen ? "items-center" : "")}>
            <div className="flex items-center gap-3 px-1">
              <Cloud className={cn("w-4 h-4", isOnline ? "text-[#6ee7b7]" : "text-amber-400")} />
              {(!isCollapsed || isMobileMenuOpen) && (
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-[#a3bfb3] leading-none">
                    {isOnline ? tr('CLOUD CONNECTED') : tr('OFFLINE MODE')}
                  </span>
                  <span className="text-[9px] text-[#a3bfb3] mt-1">{lastSynced}</span>
                </div>
              )}
            </div>
            <button
              onClick={onToggleCollapse}
              className="hidden lg:flex w-full items-center gap-3 px-2 py-2 rounded-lg hover:bg-[#022c22]/60 text-[#a3bfb3] hover:text-white transition-colors"
            >
              {isCollapsed ? <ChevronRight className="w-5 h-5 mx-auto" /> : (
                <>
                  <ChevronLeft className="w-5 h-5" />
                  <span className="text-xs font-bold">{tr('COLLAPSE')}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default React.memo(Sidebar);