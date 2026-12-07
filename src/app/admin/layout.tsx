"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useIsNarrow } from "@/hooks/useIsNarrow";
import { useOrganization } from "@/context/OrganizationContext";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OrganizationSwitcher } from "@/components/organization/OrganizationSwitcher";
import { ChangelogPopover } from "@/components/changelog/ChangelogPopover";
import { ShellIcon } from "@/components/shell/ShellIcon";
import { RangePills } from "@/components/admin/RangePills";
import {
  DashboardRangeProvider,
  useDashboardRange,
} from "@/components/admin/dashboard-range";
import { resolvePlan } from "@/config/plans";
import { UpgradeDialog } from "@/components/UpgradeDialog";
import {
  Activity,
  ArrowLeft,
  Bell,
  Briefcase,
  Building2,
  Clock,
  Code,
  CreditCard,
  ChevronUp,
  CircleDollarSign,
  ExternalLink,
  Flag,
  KeyRound,
  LayoutDashboard,
  List,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Moon,
  PanelLeft,
  Palette,
  Plug,
  Settings,
  Settings2,
  Sparkles,
  Sun,
  User,
  Users,
  Webhook,
  X,
  Zap,
} from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { useTheme } from "@/components/theme-provider";
import "./admin.css";

const ACCOUNT_MENU_ITEM =
  "flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13px] font-medium text-foreground outline-none data-[highlighted]:bg-muted focus:bg-muted focus:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

const SETTINGS_TABS = [
  { tab: "profile", icon: User, label: "Profile" },
  { tab: "general", icon: Settings2, label: "General" },
  { tab: "branding", icon: Palette, label: "Branding" },
  { tab: "revenue", icon: CircleDollarSign, label: "Revenue" },
  { tab: "members", icon: Users, label: "Members" },
  { tab: "roles", icon: Briefcase, label: "Job Roles" },
  { tab: "subdomain", icon: ExternalLink, label: "Subdomain" },
  { tab: "webhooks", icon: Webhook, label: "Webhooks" },
  { tab: "api-keys", icon: KeyRound, label: "API Keys" },
  { tab: "widgets", icon: Code, label: "Widgets" },
  { tab: "integrations", icon: Plug, label: "Integrations" },
  { tab: "notifications", icon: Bell, label: "Notifications" },
  { tab: "billing", icon: CreditCard, label: "Billing" },
  { tab: "tracked-users", icon: Activity, label: "Tracked Users" },
] as const;

function getPageTitle(pathname: string | null): string {
  if (!pathname) return "Dashboard";
  if (pathname === "/admin") return "Dashboard";
  if (pathname.startsWith("/admin/organization") || pathname.startsWith("/admin/settings")) {
    return "Organization settings";
  }
  if (pathname.startsWith("/admin/autopilot")) return "Smart Flow";
  if (pathname.startsWith("/admin/ai-chat")) return "AI Chat";
  if (pathname.startsWith("/admin/customer-sentiment")) return "Customer Sentiment";
  if (pathname.startsWith("/admin/feedback")) return "Feedback";
  if (pathname.startsWith("/admin/roadmap")) return "Roadmap";
  if (pathname.startsWith("/admin/changelog")) return "Changelog";
  if (pathname.startsWith("/admin/users")) return "Users";
  if (pathname.startsWith("/admin/billing")) return "Billing";
  if (pathname.startsWith("/admin/webhooks")) return "Webhooks";
  if (pathname.startsWith("/admin/widgets")) return "Widgets";
  if (pathname.startsWith("/admin/api-keys")) return "API Keys";
  if (pathname.startsWith("/admin/api-docs")) return "API Docs";
  if (pathname.startsWith("/admin/tracked-users")) return "Tracked Users";
  if (pathname.startsWith("/admin/boards")) return "Boards";
  return "Admin";
}

function isSettingsPath(pathname: string | null): boolean {
  return (
    !!pathname &&
    (pathname.startsWith("/admin/organization") ||
      pathname.startsWith("/admin/settings"))
  );
}

type SidebarProps = {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onNavigate: () => void;
};

function SidebarLink({
  href,
  icon: Icon,
  label,
  active,
  onNavigate,
}: {
  href: string;
  icon: typeof LayoutDashboard;
  label: string;
  active: boolean;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      className={cn("admin-nav__item", active && "is-active")}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      onClick={onNavigate}
    >
      <ShellIcon icon={Icon} className="admin-nav__icon" />
      <span className="admin-nav__label">{label}</span>
    </Link>
  );
}

function MainSidebar({ collapsed, onToggleCollapsed, onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { organization, organizationRole, loading: orgLoading } = useOrganization();
  const [feedbackPath, setFeedbackPath] = useState("/admin/feedback");
  const [accountOpen, setAccountOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const isNarrow = useIsNarrow(1024);
  const effectiveCollapsed = collapsed && !isNarrow;
  const freePlan = !orgLoading && !!organization && resolvePlan(organization) === "free";

  useEffect(() => {
    const validateFeedbackPath = async () => {
      try {
        const { boardService } = await import("@/services/boardService");
        const response = await boardService.getAllBoards();
        const fetchedBoards = response.data.boards;

        if (fetchedBoards.length > 0) {
          const lastBoard = localStorage.getItem("lastVisitedBoard");
          const lastBoardExists =
            lastBoard && fetchedBoards.some((b) => b.slug === lastBoard);

          if (lastBoardExists) {
            setFeedbackPath(`/admin/feedback/boards/${lastBoard}`);
          } else {
            localStorage.setItem("lastVisitedBoard", fetchedBoards[0].slug);
            setFeedbackPath(`/admin/feedback/boards/${fetchedBoards[0].slug}`);
          }
        } else {
          setFeedbackPath("/admin/feedback/welcome");
          localStorage.removeItem("lastVisitedBoard");
        }
      } catch (error) {
        console.error("Error validating feedback path:", error);
        setFeedbackPath("/admin/feedback/welcome");
      }
    };

    validateFeedbackPath();
  }, []);

  const toggleTheme = () => {
    setTheme(resolvedTheme === "light" ? "dark" : "light");
  };

  const mainNav = [
    { name: "Dashboard", path: "/admin", icon: LayoutDashboard, matchPrefix: false },
    { name: "Smart Flow", path: "/admin/autopilot", icon: Zap, matchPrefix: true },
    { name: "AI Chat", path: "/admin/ai-chat", icon: MessageSquare, matchPrefix: true },
    ...(['owner', 'admin'].includes(organizationRole || '') ? [{ name: "Customer Sentiment", path: "/admin/customer-sentiment", icon: Activity, matchPrefix: true }] : []),
  ];

  const workspaceNav = [
    { name: "Feedback", path: feedbackPath, icon: List, matchPrefix: true },
    { name: "Roadmap", path: "/admin/roadmap", icon: Flag, matchPrefix: true },
    { name: "Changelog", path: "/admin/changelog", icon: Clock, matchPrefix: true },
    { name: "Users", path: "/admin/users", icon: Users, matchPrefix: true },
  ];

  const isCurrent = (item: { path: string; matchPrefix: boolean }) => {
    if (!pathname) return false;
    return item.matchPrefix ? pathname.startsWith(item.path) : pathname === item.path;
  };

  return (
    <>
      <div className="admin-sidebar__top">
        <div className="admin-sidebar__row">
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="admin-collapse"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            <ShellIcon icon={PanelLeft} />
          </button>
          <div className="admin-org">
            <OrganizationSwitcher className="admin-org__trigger" compact={collapsed} />
          </div>
        </div>
      </div>

      <nav className="admin-sidebar__scroll" aria-label="Admin">
        {mainNav.map((item) => (
          <SidebarLink
            key={item.path}
            href={item.path}
            icon={item.icon}
            label={item.name}
            active={isCurrent(item)}
            onNavigate={onNavigate}
          />
        ))}

        <div className="admin-nav__section">Workspace</div>

        {workspaceNav.map((item) => (
          <SidebarLink
            key={item.path}
            href={item.path}
            icon={item.icon}
            label={item.name}
            active={isCurrent(item)}
            onNavigate={onNavigate}
          />
        ))}

        <div className="admin-nav__bottom">
          <SidebarLink
            href="/admin/organization"
            icon={Settings}
            label="Settings"
            active={isSettingsPath(pathname)}
            onNavigate={onNavigate}
          />
        </div>
      </nav>

      <div className="admin-sidebar__foot">
        {freePlan && !effectiveCollapsed && (
          <div className="flex flex-col gap-1 rounded-lg bg-muted px-3 py-2.5">
            <div className="flex items-center gap-1.5">
              <Sparkles
                className="size-3.5 text-primary"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span className="text-[12.5px] font-semibold text-foreground">
                Free plan
              </span>
            </div>
            <p className="m-0 text-xs leading-[1.5] text-muted-foreground">
              Upgrade to Starter or Pro to unlock more.
            </p>
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              className="self-start text-[12.5px] font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Upgrade plan →
            </button>
          </div>
        )}

        <div className="admin-sidebar__user-row">
          <DropdownMenu open={accountOpen} onOpenChange={setAccountOpen}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="admin-user"
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={accountOpen}
              >
                <Avatar className="admin-user__avatar">
                  <AvatarImage
                    src={user?.avatar_url || undefined}
                    alt={user?.name || "User"}
                  />
                  <AvatarFallback
                    className="text-xs font-semibold"
                    style={{
                      background: "color-mix(in oklab, var(--color-accent) 14%, transparent)",
                      color: "var(--color-ink)",
                    }}
                  >
                    {user?.name?.[0]?.toUpperCase() || "U"}
                  </AvatarFallback>
                </Avatar>
                <span className="admin-user__name">{user?.name || "User"}</span>
                <ChevronUp
                  className="admin-user__chevron"
                  size={14}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              side={effectiveCollapsed ? "right" : "top"}
              align={effectiveCollapsed ? "end" : "start"}
              sideOffset={8}
              collisionPadding={8}
              className="w-[224px] rounded-[10px] border border-border bg-background p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.08)] !z-[calc(var(--z-sticky-nav,300)+10)]"
            >
              {freePlan && (
                <>
                  <DropdownMenuItem
                    className={cn(
                      ACCOUNT_MENU_ITEM,
                      "text-primary data-[highlighted]:text-primary focus:text-primary [&_svg]:text-primary"
                    )}
                    onSelect={() => {
                      setAccountOpen(false);
                      window.setTimeout(() => setUpgradeOpen(true), 0);
                    }}
                  >
                    <Sparkles strokeWidth={1.5} aria-hidden="true" />
                    Upgrade plan
                  </DropdownMenuItem>
                  <div className="my-1 h-px bg-border" role="separator" />
                </>
              )}

              <DropdownMenuItem
                className={ACCOUNT_MENU_ITEM}
                onSelect={() => router.push("/admin/organization?tab=profile")}
              >
                <User strokeWidth={1.5} aria-hidden="true" />
                Profile
              </DropdownMenuItem>
              <DropdownMenuItem
                className={ACCOUNT_MENU_ITEM}
                onSelect={() => router.push("/admin/organization")}
              >
                <Building2 strokeWidth={1.5} aria-hidden="true" />
                Organization settings
              </DropdownMenuItem>
              <DropdownMenuItem
                className={ACCOUNT_MENU_ITEM}
                onSelect={() => router.push("/contact")}
              >
                <Mail strokeWidth={1.5} aria-hidden="true" />
                Contact us
              </DropdownMenuItem>

              <div className="my-1 h-px bg-border" role="separator" />

              <DropdownMenuItem
                className={ACCOUNT_MENU_ITEM}
                onSelect={() => router.push("/dashboard")}
              >
                <Users strokeWidth={1.5} aria-hidden="true" />
                Switch to member view
              </DropdownMenuItem>

              <div className="my-1 h-px bg-border" role="separator" />

              <DropdownMenuItem
                className={cn(
                  ACCOUNT_MENU_ITEM,
                  "text-destructive data-[highlighted]:text-destructive focus:text-destructive [&_svg]:text-destructive"
                )}
                onSelect={logout}
              >
                <LogOut strokeWidth={1.5} aria-hidden="true" />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="admin-sidebar__utils">
            <ChangelogPopover />
            <button
              type="button"
              onClick={toggleTheme}
              className="admin-icon-btn"
              aria-label={`Switch to ${resolvedTheme === "light" ? "dark" : "light"} mode`}
            >
              <ShellIcon icon={resolvedTheme === "light" ? Moon : Sun} />
            </button>
          </div>
        </div>

        <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} />
      </div>
    </>
  );
}

function SettingsSidebar({ collapsed, onToggleCollapsed, onNavigate }: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { organization } = useOrganization();
  const [lastPage, setLastPage] = useState("/admin");

  useEffect(() => {
    const stored = sessionStorage.getItem("admin-last-page");
    if (stored && !isSettingsPath(stored)) setLastPage(stored);
  }, []);

  const standalone = pathname?.startsWith("/admin/settings");
  const activeTab = standalone
    ? "integrations"
    : searchParams.get("tab") || "general";
  const plan = resolvePlan(organization).toUpperCase();

  const selectTab = (tab: string) => {
    onNavigate();
    router.replace(`/admin/organization?tab=${tab}`);
  };

  return (
    <>
      <div className="admin-sidebar__top">
        <div className="admin-sidebar__row">
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="admin-collapse"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            <ShellIcon icon={PanelLeft} />
          </button>
          <Link
            href={lastPage}
            className="admin-back"
            onClick={onNavigate}
            aria-label="Back to app"
          >
            <ShellIcon icon={ArrowLeft} />
            <span className="admin-nav__label">Back to app</span>
          </Link>
        </div>
      </div>

      <div className="admin-org-head">
        <div className="admin-org-head__name">
          <ShellIcon icon={Building2} className="admin-org-head__icon" />
          <span>{organization?.name || "Organization"}</span>
        </div>
        <Badge variant="outline" className="admin-org-head__badge">
          {plan}
        </Badge>
      </div>

      <nav className="admin-sidebar__scroll" aria-label="Organization settings">
        {SETTINGS_TABS.map(({ tab, icon: Icon, label }) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => selectTab(tab)}
              className={cn("admin-nav__item", active && "is-active")}
              aria-current={active ? "page" : undefined}
              aria-label={label}
            >
              <ShellIcon icon={Icon} className="admin-nav__icon" />
              <span className="admin-nav__label">{label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}

function DashboardTopbarActions() {
  const router = useRouter();
  const { range, setRange } = useDashboardRange();

  return (
    <>
      <RangePills range={range} onChange={setRange} />
      <Button
        onClick={() => router.push("/dashboard")}
        variant="outline"
        className="gap-2 h-9 px-4 text-sm font-medium"
      >
        <ShellIcon icon={Users} />
        Member view
      </Button>
    </>
  );
}

function RoadmapTopbarActions() {
  const { user } = useAuth();
  const isAdminOrOwner =
    user?.organization_role === "admin" || user?.organization_role === "owner";

  return (
    <>
      {isAdminOrOwner && (
        <Button
          variant="outline"
          className="h-auto py-1.5 px-3 text-[13px] font-medium shadow-none"
          onClick={() => window.dispatchEvent(new Event("roadmap:new-roadmap"))}
        >
          New roadmap
        </Button>
      )}
      <Button
        className="h-auto py-1.5 px-3 text-[13px] font-medium shadow-none"
        onClick={() => window.dispatchEvent(new Event("roadmap:create-item"))}
      >
        Create item
      </Button>
    </>
  );
}

export default function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setCollapsed(localStorage.getItem("admin-sidebar-collapsed") === "1");
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!pathname || isSettingsPath(pathname)) return;
    sessionStorage.setItem("admin-last-page", pathname);
  }, [pathname]);

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      const next = !value;
      localStorage.setItem("admin-sidebar-collapsed", next ? "1" : "0");
      return next;
    });
  };

  const settings = isSettingsPath(pathname);
  const dashboard = pathname === "/admin";
  const roadmap = !!pathname?.startsWith("/admin/roadmap");
  const title = getPageTitle(pathname);

  return (
    <DashboardRangeProvider>
      <div
        className={cn(
          "admin-shell",
          pathname === "/admin/customer-sentiment" && "admin-shell--sentiment",
          collapsed && "is-collapsed",
          mobileOpen && "is-mobile-open"
        )}
      >
        <aside id="admin-sidebar" className="admin-sidebar" aria-label="Admin navigation">
          {settings ? (
            <Suspense fallback={null}>
              <SettingsSidebar
                collapsed={collapsed}
                onToggleCollapsed={toggleCollapsed}
                onNavigate={() => setMobileOpen(false)}
              />
            </Suspense>
          ) : (
            <MainSidebar
              collapsed={collapsed}
              onToggleCollapsed={toggleCollapsed}
              onNavigate={() => setMobileOpen(false)}
            />
          )}
        </aside>

        {mobileOpen && (
          <button
            type="button"
            className="admin-scrim"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
        )}

        <div className="admin-frame">
          <header className={cn("admin-topbar", roadmap && "admin-topbar--roadmap")}>
            <div className="admin-topbar__left">
              <button
                type="button"
                className="admin-topbar__menu"
                onClick={() => setMobileOpen((value) => !value)}
                aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
                aria-expanded={mobileOpen}
                aria-controls="admin-sidebar"
              >
                <ShellIcon icon={mobileOpen ? X : Menu} />
              </button>
              <p className="admin-topbar__title">{title}</p>
            </div>

            <div className="admin-topbar__actions">
              {dashboard && <DashboardTopbarActions />}
              {roadmap && <RoadmapTopbarActions />}
            </div>
          </header>

          <main className="admin-main">
            {settings && !pathname?.startsWith("/admin/organization") ? (
              <div className="settings-content">{children}</div>
            ) : (
              children
            )}
          </main>
        </div>
      </div>
    </DashboardRangeProvider>
  );
}
