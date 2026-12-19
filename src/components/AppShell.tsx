import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Award,
  Bell,
  BookMarked,
  Briefcase,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileText,
  FolderLock,
  GitBranch,
  History,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  UserCircle2,
  X,
} from "lucide-react";
import { LANGUAGE_OPTIONS } from "../lib/i18n";
import type { ThemePreference } from "../lib/theme";
import type { SupportedLanguage } from "../types/form";
import { BrandMark } from "./BrandMark";
import { SidebarBotCard } from "./FormSaathiIllustrations";
import { ProfileMenu } from "./ProfileMenu";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { AnimatedBackground } from "./world/AnimatedBackground";

export type AppRoute =
  | "overview"
  | "documents"
  | "mission"
  | "applications"
  | "history"
  | "radar"
  | "vault"
  | "knowledge"
  | "locker"
  | "quest"
  | "profile"
  | "settings"
  | "verify";

export interface GlobalSearchItem {
  id: string;
  title: string;
  subtitle: string;
  group: "Pages" | "Documents" | "Applications" | "Guides";
  route: AppRoute;
}

export interface ShellNotification {
  id: string;
  title: string;
  detail: string;
  tone: "info" | "warning" | "urgent";
  route: AppRoute;
}

interface NavItemDef {
  id: AppRoute;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  group: "workspace" | "tools" | "system";
}

export const NAV_ITEMS: NavItemDef[] = [
  { id: "overview", label: "Overview", shortLabel: "Home", icon: LayoutDashboard, group: "workspace" },
  { id: "documents", label: "My Documents", shortLabel: "Docs", icon: FileText, group: "workspace" },
  { id: "mission", label: "Mission Control", shortLabel: "Mission", icon: Cpu, group: "workspace" },
  { id: "verify", label: "Evidence Lab", shortLabel: "Evidence", icon: GitBranch, group: "workspace" },
  { id: "applications", label: "Applications", shortLabel: "Applications", icon: Briefcase, group: "workspace" },
  { id: "history", label: "My Activity & History", shortLabel: "History", icon: History, group: "workspace" },
  { id: "radar", label: "Life Event Radar", shortLabel: "Radar", icon: CalendarClock, group: "tools" },
  { id: "vault", label: "Memory Vault", shortLabel: "Vault", icon: ShieldCheck, group: "tools" },
  { id: "knowledge", label: "Knowledge Centre", shortLabel: "Guides", icon: BookMarked, group: "tools" },
  { id: "locker", label: "Secure Locker", shortLabel: "Locker", icon: FolderLock, group: "tools" },
  { id: "quest", label: "Form Quest", shortLabel: "Quest", icon: Award, group: "system" },
  { id: "profile", label: "Profile & Account", shortLabel: "Profile", icon: UserCircle2, group: "system" },
  { id: "settings", label: "Settings", shortLabel: "Settings", icon: Settings, group: "system" },
];

const GROUP_LABELS: Record<NavItemDef["group"], string> = {
  workspace: "WORKSPACE",
  tools: "INTELLIGENCE & PRIVACY",
  system: "LEARNING & PREFERENCES",
};

interface AppShellProps {
  activeRoute: AppRoute;
  activeDocTitle?: string | null;
  language: SupportedLanguage;
  theme: ThemePreference;
  hasSessionData: boolean;
  worldBusy?: boolean;
  counts: Partial<Record<AppRoute, number>>;
  searchItems?: GlobalSearchItem[];
  notifications?: ShellNotification[];
  onNavigate: (route: AppRoute) => void;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onChangeTheme: (theme: ThemePreference) => void;
  onOpenAssistant: () => void;
  onOpenFeatureTour: () => void;
  onOpenAuth: (mode?: "signin" | "register") => void;
  onRequestReset: () => void;
  children: ReactNode;
}

export function AppShell({
  activeRoute,
  activeDocTitle,
  language,
  theme,
  hasSessionData,
  worldBusy = false,
  counts,
  searchItems = [],
  notifications = [],
  onNavigate,
  onChangeLanguage,
  onChangeTheme,
  onOpenAssistant,
  onOpenFeatureTour,
  onOpenAuth,
  onRequestReset,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const currentNav = NAV_ITEMS.find((i) => i.id === activeRoute) ?? NAV_ITEMS[0];

  // Keyboard shortcut Cmd/Ctrl+K for global search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    } else {
      setSearchQuery("");
    }
  }, [searchOpen]);

  // Close popovers on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const allSearchItems: GlobalSearchItem[] = useMemo(() => {
    const navEntries: GlobalSearchItem[] = NAV_ITEMS.map((item) => ({
      id: `page-${item.id}`,
      title: item.label,
      subtitle: GROUP_LABELS[item.group],
      group: "Pages",
      route: item.id,
    }));
    return [...navEntries, ...searchItems];
  }, [searchItems]);

  const filteredSearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allSearchItems.slice(0, 10);
    return allSearchItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [allSearchItems, searchQuery]);

  const handleSelect = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
    setNotifOpen(false);
    setSearchOpen(false);
  };

  const renderNavGroups = (isCompact: boolean) => {
    const groups: NavItemDef["group"][] = ["workspace", "tools", "system"];
    return (
      <div className="space-y-5">
        {groups.map((grp) => {
          const items = NAV_ITEMS.filter((i) => i.group === grp);
          return (
            <div key={grp} className="space-y-1">
              {!isCompact && (
                <p className="px-3 pb-1 text-[10.5px] font-semibold text-muted tracking-wider">
                  {GROUP_LABELS[grp]}
                </p>
              )}
              {items.map((item) => {
                const Icon = item.icon;
                const active = activeRoute === item.id;
                const count = counts[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    title={isCompact ? item.label : undefined}
                    aria-current={active ? "page" : undefined}
                    className={`w-full flex items-center ${
                      isCompact ? "justify-center px-2" : "justify-between px-3"
                    } py-2.5 rounded-xl text-sm transition-all cursor-pointer ${
                      active
                        ? "fs-btn-gradient font-semibold m3-elev-1"
                        : "text-ink hover:bg-surface-container hover:text-charcoal font-medium"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-[18px] h-[18px] shrink-0 ${
                          active ? "text-white" : "text-muted"
                        }`}
                        aria-hidden="true"
                      />
                      {!isCompact && (
                        <span className="whitespace-nowrap leading-snug">{item.label}</span>
                      )}
                    </span>
                    {!isCompact && typeof count === "number" && count > 0 && (
                      <span
                        className={`text-[11px] tabular-nums ml-2 shrink-0 px-1.5 py-0.5 rounded-md ${
                          active
                            ? "bg-white/20 text-white font-semibold"
                            : "bg-surface-container text-muted"
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  };

  const mobileBottomNav: Array<{
    id: AppRoute | "copilot";
    label: string;
    icon: typeof LayoutDashboard;
    hideBelowSm?: boolean;
  }> = [
    { id: "overview", label: "Home", icon: LayoutDashboard },
    { id: "documents", label: "Docs", icon: FileText },
    { id: "mission", label: "Mission", icon: Cpu, hideBelowSm: true },
    { id: "applications", label: "Applications", icon: Briefcase },
    { id: "copilot", label: "Copilot", icon: MessageSquareText },
  ];

  return (
    <div className="relative min-h-screen bg-app-bg text-charcoal overflow-x-clip">
      <AnimatedBackground scene={activeRoute} isBusy={worldBusy} intensity="normal" />
      <div className="relative z-10 min-h-screen flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`no-print hidden lg:flex flex-col shrink-0 sticky top-0 h-screen fs-chrome-frosted border-r border-line transition-[width] duration-200 ease-out ${
          collapsed ? "w-[74px]" : "w-[264px]"
        }`}
      >
        {/* Brand header preserving exact BrandMark logo untouched */}
        <div
          className={`h-16 flex items-center border-b border-line shrink-0 ${
            collapsed ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelect("overview")}
            className="flex items-center gap-2.5 cursor-pointer min-w-0"
            title="FormSaathi AI Overview"
          >
            <BrandMark className="w-7 h-7 shrink-0" />
            {!collapsed && (
              <span className="font-display text-[18px] font-bold tracking-tight text-charcoal whitespace-nowrap truncate">
                FormSaathi <span className="text-gblue-dark font-semibold">AI</span>
              </span>
            )}
          </button>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="w-7 h-7 rounded-md flex items-center justify-center text-muted hover:text-charcoal hover:bg-surface-container transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Navigation links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {renderNavGroups(collapsed)}
          {!collapsed && (
            <div className="pt-1">
              <SidebarBotCard onExplore={onOpenFeatureTour} />
            </div>
          )}
        </nav>

        {/* Bottom sidebar collapse / subtle independent identity footer */}
        <div className="border-t border-line p-2.5 shrink-0">
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="w-full h-9 rounded-lg flex items-center justify-center text-muted hover:text-charcoal hover:bg-surface-container transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <p className="px-2 py-1 text-[10.5px] text-muted leading-snug text-center">
              Session-only docs · Local-first privacy
            </p>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-scrim backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="Mobile navigation"
            className="relative z-10 w-[280px] max-w-[86vw] h-full bg-canvas border-r border-line flex flex-col m3-elev-3 animate-fs-in"
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-line shrink-0">
              <button
                type="button"
                onClick={() => handleSelect("overview")}
                className="flex items-center gap-2.5 cursor-pointer"
              >
                <BrandMark className="w-7 h-7 shrink-0" />
                <span className="font-display text-[17px] font-bold tracking-tight text-charcoal whitespace-nowrap">
                  FormSaathi <span className="text-gblue-dark font-semibold">AI</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="w-10 h-10 rounded-lg flex items-center justify-center text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {renderNavGroups(false)}
              <SidebarBotCard
                onExplore={() => {
                  setMobileOpen(false);
                  onOpenFeatureTour();
                }}
              />
            </nav>
            <div className="border-t border-line p-3 space-y-2.5 shrink-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted">Theme</span>
                <ThemeSwitcher value={theme} onChange={onChangeTheme} variant="compact" />
              </div>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-surface-container border border-line">
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onChangeLanguage(opt.code)}
                    className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      language === opt.code
                        ? "bg-canvas text-gblue-dark m3-elev-1"
                        : "text-ink hover:text-charcoal"
                    }`}
                  >
                    {opt.nativeLabel}
                  </button>
                ))}
              </div>
              {hasSessionData && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onRequestReset();
                  }}
                  className="sm:hidden w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-gred-dark bg-gred-soft hover:bg-gred-soft/80 border border-gred/20 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Reset Session
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">
        {/* Clean Sticky Top Navigation Bar */}
        <header className="no-print sticky top-0 z-30 h-14 lg:h-16 fs-chrome-frosted border-b border-line px-2.5 min-[380px]:px-3 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-4 shrink-0">
          <div className="absolute top-0 inset-x-0 h-[3px] fs-spectrum-bar pointer-events-none" aria-hidden="true" />
          {/* Left: Mobile menu + visible FormSaathi AI brand / Desktop global search */}
          <div className="flex items-center gap-1 min-[380px]:gap-1.5 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-ink hover:bg-surface-container cursor-pointer shrink-0"
            >
              <Menu className="w-[18px] h-[18px] sm:w-5 sm:h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleSelect("overview")}
              className="lg:hidden flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0 cursor-pointer"
              aria-label="FormSaathi AI home"
            >
              <BrandMark className="w-6 h-6 shrink-0" />
              <span className="font-display text-[13.5px] min-[380px]:text-[15px] sm:text-[17px] font-bold tracking-tight text-charcoal whitespace-nowrap">
                FormSaathi <span className="text-gblue-dark font-semibold">AI</span>
              </span>
            </button>

            {/* Desktop Global Search trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden lg:flex items-center justify-between gap-3 w-full max-w-sm px-3.5 py-2 rounded-xl bg-surface border border-line text-xs text-muted hover:border-line-strong hover:text-charcoal transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Search pages, documents, guides…</span>
              </span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-canvas border border-line text-muted shrink-0">
                Ctrl K
              </kbd>
            </button>
          </div>

          {/* Right: Working controls only */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Compact Language Selector */}
            <div
              role="group"
              aria-label="Explanation language"
              className="hidden xl:inline-flex items-center p-0.5 rounded-lg bg-surface-container border border-line shrink-0"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onChangeLanguage(opt.code)}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    language === opt.code
                      ? "bg-canvas text-gblue-dark m3-elev-1"
                      : "text-ink hover:text-charcoal"
                  }`}
                >
                  {opt.nativeLabel}
                </button>
              ))}
            </div>

            {/* Compact Theme Switcher */}
            <div className="hidden sm:block">
              <ThemeSwitcher value={theme} onChange={onChangeTheme} variant="compact" />
            </div>

            {/* Notifications popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                }}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="relative inline-flex items-center justify-center w-9 h-9 sm:w-9 sm:h-9 rounded-xl text-ink hover:bg-surface-container border border-transparent hover:border-line transition-colors cursor-pointer"
              >
                <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
                {notifications.length > 0 && (
                  <span
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-gred ring-2 ring-canvas"
                    aria-hidden="true"
                  />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[300px] max-w-[90vw] rounded-2xl bg-canvas border border-line m3-elev-3 overflow-hidden z-40 animate-fs-drawer">
                  <div className="px-4 py-3 border-b border-line flex items-center justify-between">
                    <p className="text-xs font-bold text-charcoal">Notifications</p>
                    <span className="text-[11px] text-muted tabular-nums">
                      {notifications.length} active
                    </span>
                  </div>
                  {notifications.length === 0 ? (
                    <div className="p-5 text-center space-y-1">
                      <p className="text-xs font-medium text-charcoal">All clear</p>
                      <p className="text-[11px] text-muted leading-snug">
                        Real deadline alerts and draft reminders appear here once you analyze a document.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-line max-h-72 overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleSelect(n.route)}
                          className="w-full text-left px-4 py-3 hover:bg-surface transition-colors cursor-pointer space-y-0.5"
                        >
                          <p
                            className={`text-xs font-semibold ${
                              n.tone === "urgent"
                                ? "text-gred-dark"
                                : n.tone === "warning"
                                ? "text-gyellow-dark"
                                : "text-gblue-dark"
                            }`}
                          >
                            {n.title}
                          </p>
                          <p className="text-[11px] text-muted leading-snug">{n.detail}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Grounded Copilot Trigger */}
            <button
              type="button"
              onClick={onOpenAssistant}
              aria-label="Open Copilot assistant"
              className="inline-flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:h-9 px-0 sm:px-3 rounded-xl text-xs font-semibold bg-gblue-soft border border-gblue/25 text-gblue-deep hover:bg-gblue-soft/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquareText className="w-4 h-4 text-gblue-dark shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Copilot</span>
            </button>

            {/* Real Account / Guest Profile Menu */}
            <ProfileMenu
              vaultCount={counts.vault ?? 0}
              hasSessionData={hasSessionData}
              onNavigate={handleSelect}
              onOpenAuth={onOpenAuth}
              onRequestReset={onRequestReset}
            />
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className="flex-1 min-w-0">
          {activeRoute !== "overview" && (
            <div className="no-print lg:hidden px-3.5 sm:px-6 py-2 border-b border-line bg-surface/60 flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-charcoal truncate">{currentNav.label}</span>
              {activeDocTitle && (activeRoute === "documents" || activeRoute === "mission") && (
                <span className="text-muted truncate max-w-[55%]">{activeDocTitle}</span>
              )}
            </div>
          )}
          {children}
        </main>

        <footer className="no-print border-t border-line fs-chrome-frosted mt-auto">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted">
            <p className="font-medium text-charcoal">
              FormSaathi AI <span className="font-normal text-muted">· Understand • Plan • Complete • Protect</span>
            </p>
            <p className="text-center sm:text-right">
              Session-only documents · Local-first Memory Vault · Never submits externally
            </p>
          </div>
        </footer>
      </div>

      {/* Dedicated Mobile Bottom Navigation Bar — always shows full "Applications" label */}
      <nav
        aria-label="Mobile quick navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 fs-chrome-frosted border-t border-line px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))]"
      >
        <div className="absolute top-0 inset-x-0 h-[2px] fs-spectrum-bar pointer-events-none" aria-hidden="true" />
        <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,1.55fr)_minmax(0,0.95fr)] sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)] gap-1">
          {mobileBottomNav.map((item) => {
            const Icon = item.icon;
            const active = item.id !== "copilot" && activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === "copilot") {
                    onOpenAssistant();
                  } else {
                    handleSelect(item.id);
                  }
                }}
                aria-current={active ? "page" : undefined}
                className={`${
                  item.hideBelowSm ? "hidden sm:flex" : "flex"
                } flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[11px] font-medium transition-colors cursor-pointer min-w-0 ${
                  active
                    ? "text-gblue-dark bg-gblue-soft font-semibold"
                    : "text-muted hover:text-charcoal"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap leading-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-scrim backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Global workspace search"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-canvas border border-line m3-elev-3 overflow-hidden animate-fs-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-line flex items-center gap-2.5">
              <Search className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to a page, document, application, or guide…"
                className="flex-1 bg-transparent text-sm text-charcoal placeholder:text-muted outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="w-7 h-7 rounded-md flex items-center justify-center text-muted hover:text-charcoal hover:bg-surface-container cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {filteredSearch.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted">
                  No matches found for “{searchQuery}”.
                </p>
              ) : (
                filteredSearch.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.route)}
                    className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-surface-container transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-charcoal truncate">{item.title}</p>
                      <p className="text-[11px] text-muted truncate">{item.subtitle}</p>
                    </div>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-surface text-muted shrink-0">
                      {item.group}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
