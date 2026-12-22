"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useOrganization } from "@/context/OrganizationContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { boardService, Board } from "@/services/boardService";
import { Post } from "@/services/postService";
import { useMyOverview, useTrendingPosts } from "@/hooks/useFeedbackData";
import { OverviewPanel } from "@/components/dashboard/OverviewPanel";
import { CreatePostDialog } from "@/components/feedback/CreatePostDialog";
import { StatusPill } from "@/components/dashboard/StatusPill";
import { formatDate } from "@/components/dashboard/format";
import { useToast } from "@/hooks/use-toast";
import { publicPortalUrl } from "@/lib/publicPortalUrl";
import { memberBoardHref, memberPostHref } from "@/lib/memberFeedbackUrl";
import { cn } from "@/lib/utils";
import { IconDisplay } from "@/components/ui/icon-picker";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { OrganizationSwitcher } from "@/components/organization/OrganizationSwitcher";
import { RoleSelectionModal } from "@/components/RoleSelectionModal";
import { Building2, Loader2, User, LogOut, Briefcase, Rocket, Palette, Code, TrendingUp, UserCircle, MessageSquare, ThumbsUp, Plus, ArrowRight, Lock, Globe, LayoutDashboard, Activity, CheckCircle2, PanelLeft } from "lucide-react";

export default function DashboardPage() {
  const { user, refreshUser } = useAuth();
  const { organization, organizationRole, loading: orgLoading } = useOrganization();
  const { toast } = useToast();
  const feedbackUrl = publicPortalUrl(organization?.subdomain);
  const roadmapUrl = publicPortalUrl(organization?.subdomain, "/roadmap");

  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showCreatePost, setShowCreatePost] = useState(false);

  useEffect(() => {
    setSidebarCollapsed(localStorage.getItem("member-sidebar-collapsed") === "1");
  }, []);

  const toggleSidebar = () => {
    setSidebarCollapsed((value) => {
      localStorage.setItem("member-sidebar-collapsed", value ? "0" : "1");
      return !value;
    });
  };

  // Member overview: ONE endpoint feeds the stat cards, pipeline bar,
  // recent table, submissions list, and updates timeline. The SWR key
  // embeds the active org id, so switching orgs refetches cleanly.
  const {
    stats,
    posts: myPosts,
    updates,
    error: overviewError,
    isLoading: overviewLoading,
    refresh: refreshOverview,
  } = useMyOverview(organization?.id);
  const { posts: trendingPosts } = useTrendingPosts(organization?.id);

  useEffect(() => {
    if (!orgLoading) {
      fetchBoards();
    }
  }, [orgLoading, organization?.id]);

  const fetchBoards = async () => {
    try {
      setLoading(true);
      setBoards([]);
      setShowCreatePost(false);
      const boardsResponse = await boardService.getAllBoards();
      setBoards(boardsResponse.data.boards || []);
    } catch (error: any) {
      console.error('Dashboard error:', error);
      toast({
        title: "Error",
        description: "Failed to load dashboard data",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const router = useRouter();
  const { logout } = useAuth();

  const handleLogout = async () => {
    await logout();
  };

  const handleNewFeedback = () => {
    if (boards.length > 0) setShowCreatePost(true);
  };

  const boardHref = (board: Board) => memberBoardHref(board, organization?.subdomain);
  const postHref = (post: Post) => memberPostHref(post, boards, organization?.subdomain);

  const openHref = (href: string | null) => {
    if (!href) return;
    if (href.startsWith("/")) router.push(href);
    else window.location.assign(href);
  };

  const getUserInitials = () => {
    if (user?.name) {
      return user.name
        .split(' ')
        .map(n => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
    }
    return user?.email?.[0]?.toUpperCase() || 'U';
  };

  return (
    <ProtectedRoute allowedRoles={["owner", "admin", "member", "user"]}>
      <div className="h-screen flex flex-col bg-background overflow-hidden">
        {/* Navbar — brand primary color */}
        <nav className="fixed top-0 left-0 right-0 bg-primary border-b border-primary shadow-sm z-50 flex-shrink-0">
          <div className="container mx-auto flex items-center justify-between px-4 py-3">
            {/* Left side - Brand + Org Switcher + Nav Links */}
            <div className="flex items-center gap-6">
              <Link href="/dashboard" className="text-lg font-bold tracking-tight text-white">
                Dashboard
              </Link>

              {/* Organization Switcher */}
              <OrganizationSwitcher />

              {/* Navigation Links */}
              <div className="hidden md:flex items-center gap-1">
                {feedbackUrl && (
                  <a
                    href={feedbackUrl}
                    className="text-sm font-medium text-white/80 hover:text-white hover:bg-white/10 px-2.5 py-1.5 rounded-md transition-colors"
                  >
                    Feedback Boards
                  </a>
                )}
                {roadmapUrl && (
                  <a
                    href={roadmapUrl}
                    className="text-sm font-medium text-white/80 hover:text-white hover:bg-white/10 px-2.5 py-1.5 rounded-md transition-colors"
                  >
                    Roadmap
                  </a>
                )}
              </div>
            </div>

            {/* Right side - Admin Button + Role Badge + User Menu */}
            <div className="flex items-center gap-3">
              {/* Admin Dashboard Button - Only for Admins/Owners */}
              {(organizationRole === 'owner' || organizationRole === 'admin') && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => router.push('/admin')}
                  className="hidden md:flex gap-2 bg-white/10 text-white border-white/20 hover:bg-white/20 hover:text-white"
                >
                  <Building2 className="h-4 w-4" />
                  Admin Dashboard
                </Button>
              )}

              {organization && (
                <div className="hidden lg:flex items-center gap-2 text-sm text-white/80">
                  <Building2 className="h-4 w-4" />
                  <span>{organizationRole === 'owner' ? 'Owner' : organizationRole === 'admin' ? 'Admin' : 'Member'}</span>
                </div>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-10 w-10 rounded-full hover:bg-white/10">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={user?.avatar_url} alt={user?.name || user?.email} />
                      <AvatarFallback>{getUserInitials()}</AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">{user?.name}</p>
                      <p className="text-xs leading-none text-muted-foreground">
                        {user?.email}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => router.push('/dashboard')} className="cursor-pointer">
                    <User className="mr-2 h-4 w-4" />
                    <span>Profile</span>
                  </DropdownMenuItem>
                  {/* Switch to Admin Dashboard — only shown for owners and admins */}
                  {(organizationRole === 'owner' || organizationRole === 'admin') && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => router.push('/admin')} className="cursor-pointer">
                        <Building2 className="mr-2 h-4 w-4" />
                        <span>Switch to Admin Dashboard</span>
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-red-600">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </nav>

        {/* Main Content & Sidebar */}
        {loading || orgLoading ? (
          <div className="flex-1 flex justify-center items-center h-full mt-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-1 mt-[72px] overflow-hidden">
            {/* Notion-style Sidebar */}
            <aside id="member-sidebar" aria-label="Member navigation" className={cn("border-r border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex flex-col justify-between shrink-0 h-full overflow-y-auto transition-[width] duration-200", sidebarCollapsed ? "w-16 p-2" : "w-52 p-4")}>
              <div className="space-y-6">
                {/* Workspace Header */}
                <div className="space-y-2">
                  <button type="button" onClick={toggleSidebar} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!sidebarCollapsed} aria-controls="member-sidebar" className="flex h-9 w-9 items-center justify-center rounded-md text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <PanelLeft className="h-4 w-4" />
                  </button>
                  {!sidebarCollapsed && <p className="text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Workspace</p>}
                  <div className={cn("flex items-center gap-3 p-1.5 rounded-lg border border-gray-100 dark:border-zinc-900 bg-gray-50/50 dark:bg-zinc-900/20", sidebarCollapsed && "justify-center")} title={sidebarCollapsed ? organization?.name || "My Organization" : undefined}>
                    {sidebarCollapsed && <span className="sr-only">{organization?.name || "My Organization"}</span>}
                    <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                      {organization?.name?.[0]?.toUpperCase() || "W"}
                    </div>
                    {!sidebarCollapsed && <div className="min-w-0">
                      <p className="text-sm font-semibold truncate text-gray-900 dark:text-white">
                        {organization?.name || "My Organization"}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        {organizationRole === 'owner' ? 'Owner' : organizationRole === 'admin' ? 'Admin' : 'Member'}
                      </p>
                    </div>}
                  </div>
                </div>

                {/* Sidebar Navigation */}
                <div className="space-y-2">
                  {!sidebarCollapsed && <p className="text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-2">Menu</p>}
                  <TabsList className="flex flex-col space-y-1 bg-transparent p-0 w-full h-auto">
                    <TabsTrigger
                      value="overview"
                      className={cn("w-full justify-start gap-3 px-3 py-2 h-10 rounded-md transition-all text-left text-sm font-medium border-0 bg-transparent text-gray-600 dark:text-gray-400 data-[state=active]:bg-gray-100 dark:data-[state=active]:bg-zinc-900 data-[state=active]:text-gray-900 dark:data-[state=active]:text-white hover:bg-gray-50 dark:hover:bg-zinc-900/50 hover:text-gray-900 dark:hover:text-white shrink-0 shadow-none", sidebarCollapsed && "justify-center px-0")}
                      title={sidebarCollapsed ? "Overview" : undefined}
                    >
                      <LayoutDashboard className="h-4 w-4 shrink-0" />
                      <span className={sidebarCollapsed ? "sr-only" : undefined}>Overview</span>
                    </TabsTrigger>
                    
                    <TabsTrigger
                      value="my-feedback"
                      className={cn("w-full justify-start gap-3 px-3 py-2 h-10 rounded-md transition-all text-left text-sm font-medium border-0 bg-transparent text-gray-600 dark:text-gray-400 data-[state=active]:bg-gray-100 dark:data-[state=active]:bg-zinc-900 data-[state=active]:text-gray-900 dark:data-[state=active]:text-white hover:bg-gray-50 dark:hover:bg-zinc-900/50 hover:text-gray-900 dark:hover:text-white shrink-0 shadow-none", sidebarCollapsed && "justify-center px-0")}
                      title={sidebarCollapsed ? "My Feedback" : undefined}
                    >
                      <MessageSquare className="h-4 w-4 shrink-0" />
                      <span className={sidebarCollapsed ? "sr-only" : undefined}>My Feedback</span>
                    </TabsTrigger>

                    <TabsTrigger
                      value="activity"
                      className={cn("w-full justify-start gap-3 px-3 py-2 h-10 rounded-md transition-all text-left text-sm font-medium border-0 bg-transparent text-gray-600 dark:text-gray-400 data-[state=active]:bg-gray-100 dark:data-[state=active]:bg-zinc-900 data-[state=active]:text-gray-900 dark:data-[state=active]:text-white hover:bg-gray-50 dark:hover:bg-zinc-900/50 hover:text-gray-900 dark:hover:text-white shrink-0 shadow-none", sidebarCollapsed && "justify-center px-0")}
                      title={sidebarCollapsed ? "Activity" : undefined}
                    >
                      <Activity className="h-4 w-4 shrink-0" />
                      <span className={sidebarCollapsed ? "sr-only" : undefined}>Activity</span>
                    </TabsTrigger>
                  </TabsList>
                </div>
              </div>

              {/* Sidebar Footer Info — Job Role card with Change */}
              <div className="pt-4 border-t border-gray-100 dark:border-zinc-900">
                <div className={cn("flex items-center gap-2 rounded-lg bg-gray-50 dark:bg-zinc-900/50 border border-gray-100 dark:border-zinc-900/40", sidebarCollapsed ? "justify-center p-1.5" : "p-2.5")} title={sidebarCollapsed ? user?.job_role_name || "Job Role" : undefined}>
                  {sidebarCollapsed && <span className="sr-only">Job role: {user?.job_role_name || "Not Set"}</span>}
                  <div className="p-2 rounded-md bg-primary/10 text-primary shrink-0">
                    <IconDisplay iconName={user?.job_role_icon || "UserCircle"} className="h-4 w-4" />
                  </div>
                  {!sidebarCollapsed && <div className="min-w-0 flex-1">
                    <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-zinc-500">Job Role</p>
                    <p className="text-xs font-semibold text-gray-900 dark:text-white truncate">
                      {user?.job_role_name || user?.job_role?.replace('_', ' ') || "Not Set"}
                    </p>
                  </div>}
                  {!sidebarCollapsed && (organizationRole === 'admin' || organizationRole === 'owner') && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowRoleModal(true)}
                      className="h-7 text-[11px] px-2 shrink-0"
                    >
                      Change
                    </Button>
                  )}
                </div>
              </div>
            </aside>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto bg-gray-50/50 dark:bg-zinc-900/10 h-full">
              <div className="max-w-[1200px] mx-auto py-5 px-5 space-y-5">
                {/* Header Title */}
                <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
                  <div>
                    <h1 className="type-page-title text-xl font-bold font-headline text-gray-900 dark:text-white">
                      Welcome back{user?.name ? `, ${user.name.split(" ")[0]}` : ""}
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Here's what's happening with your feedback.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {roadmapUrl && (
                      <Button variant="outline" size="sm" asChild>
                        <a href={roadmapUrl}>View roadmap</a>
                      </Button>
                    )}
                    <Button size="sm" onClick={handleNewFeedback} disabled={loading || boards.length === 0} className="gap-1.5">
                      <Plus className="h-4 w-4" /> New feedback
                    </Button>
                  </div>
                </div>

                {/* Overview Tab Content */}
                <TabsContent value="overview" className="mt-0 space-y-6 focus-visible:outline-none">
                  <OverviewPanel
                    organizationId={organization?.id}
                    feedbackUrl={feedbackUrl}
                    postHref={postHref}
                    canPost={!loading && boards.length > 0}
                    isLoading={overviewLoading}
                    error={overviewError}
                    onRetry={refreshOverview}
                    stats={stats}
                    myPosts={myPosts}
                    updates={updates}
                    trendingPosts={trendingPosts}
                    onNewFeedback={handleNewFeedback}
                    onViewAll={() => setActiveTab("my-feedback")}
                  />
                </TabsContent>

                {/* My Feedback Tab Content */}
                <TabsContent value="my-feedback" className="mt-0 space-y-6 focus-visible:outline-none">
                  <div className="space-y-6">
                    {/* Feedback Boards Section */}
                    <Card className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 shadow-sm">
                      <CardHeader>
                        <CardTitle className="text-lg font-bold">Feedback Boards</CardTitle>
                        <CardDescription className="text-xs text-gray-500">
                          Browse boards, submit feedback, and engage with your team's ideas
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {boards.length === 0 ? (
                          <div className="text-center py-8 text-gray-500">
                            <p className="text-lg font-medium">No boards available</p>
                            <p className="text-sm mt-2">Contact an admin to create boards</p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {boards.map((board) => (
                              <Card 
                                key={board.id} 
                                className="hover:shadow-lg transition-all duration-200 border border-gray-250 dark:border-zinc-800 hover:border-blue-200 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900 group cursor-pointer"
                                style={{ borderLeftWidth: '4px', borderLeftColor: board.color }}
                                onClick={() => openHref(boardHref(board))}
                              >
                                <CardHeader className="pb-3 px-4 pt-4">
                                  <div className="flex items-start justify-between">
                                    <div className="flex items-center gap-3">
                                      <div className="flex-1 min-w-0">
                                        <CardTitle className="text-sm font-semibold flex items-center gap-2 text-gray-900 dark:text-white truncate">
                                          {board.name}
                                        </CardTitle>
                                        <div className="flex items-center gap-1.5 mt-0.5">
                                          {board.is_private ? (
                                            <span className="flex items-center gap-1 text-[10px] text-orange-500 font-medium">
                                              <Lock className="h-2.5 w-2.5" />
                                              Private
                                            </span>
                                          ) : (
                                            <span className="flex items-center gap-1 text-[10px] text-green-500 font-medium">
                                              <Globe className="h-2.5 w-2.5" />
                                              Public
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </CardHeader>
                                <CardContent className="space-y-3 px-4 pb-4">
                                  <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2 min-h-[32px]">
                                    {board.description || 'Share your ideas and feedback for this board'}
                                  </p>

                                  {/* Board Stats & Action */}
                                  <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-zinc-800/60">
                                    <div className="flex items-center gap-1 font-medium">
                                      <MessageSquare className="h-3 w-3" />
                                      <span>{board.post_count || 0} posts</span>
                                    </div>
                                    <span className="text-primary group-hover:translate-x-1 transition-transform inline-flex items-center gap-0.5 text-xs font-semibold">
                                      Open Board <ArrowRight className="h-3 w-3" />
                                    </span>
                                  </div>
                                </CardContent>
                              </Card>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* My Submissions Section */}
                    <Card className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 shadow-sm">
                      <CardHeader>
                        <CardTitle className="text-lg font-bold">My Submissions</CardTitle>
                        <CardDescription className="text-xs text-gray-500">
                          Track all your feedback submissions and their status
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {myPosts.length === 0 ? (
                          <div className="text-center py-8 text-gray-500">
                            <MessageSquare className="h-12 w-12 mx-auto mb-4 text-gray-300 dark:text-zinc-705" />
                            <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">No feedback submitted yet</p>
                            <p className="text-xs text-gray-400 mt-1">Start by posting your first feedback on any board above!</p>
                            {boards.length > 0 && (
                              <Button 
                                className="mt-4 text-xs h-9"
                                onClick={handleNewFeedback}
                              >
                                <Plus className="h-4 w-4 mr-2" />
                                Submit Feedback
                              </Button>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {myPosts.map((post) => (
                              <Card 
                                key={post.id} 
                                className="hover:shadow-md transition-all cursor-pointer bg-white dark:bg-zinc-900 border border-gray-150 dark:border-zinc-800 hover:border-gray-300 dark:hover:border-zinc-700"
                                onClick={() => openHref(postHref(post))}
                              >
                                <CardContent className="p-4">
                                  <div className="flex items-start justify-between">
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 mb-1">
                                        <h4 className="font-semibold text-sm text-gray-900 dark:text-white truncate">{post.title}</h4>
                                        <StatusPill status={post.status} />
                                      </div>
                                      {post.description && (
                                        <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-1 mb-2">
                                          {post.description}
                                        </p>
                                      )}
                                      <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                                        <span className="flex items-center gap-1">
                                          <span 
                                            className="w-2.5 h-2.5 rounded-full inline-block"
                                            style={{ backgroundColor: post.board?.color }}
                                          />
                                          {post.board?.name || 'Unknown Board'}
                                        </span>
                                        <span className="flex items-center gap-1 font-medium text-gray-700 dark:text-gray-300">
                                          <ThumbsUp className="h-3 w-3" />
                                          {post.upvotes || 0}
                                        </span>
                                        <span className="flex items-center gap-1">
                                          <MessageSquare className="h-3 w-3" />
                                          {post.comment_count || 0}
                                        </span>
                                        <span>{formatDate(post.created_at)}</span>
                                      </div>
                                    </div>
                                    <Button 
                                      size="sm" 
                                      variant="ghost"
                                      className="h-8 w-8 p-0 hover:bg-gray-105 dark:hover:bg-zinc-800"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openHref(postHref(post));
                                      }}
                                    >
                                      <ArrowRight className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </CardContent>
                              </Card>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                {/* Activity Tab Content */}
                <TabsContent value="activity" className="mt-0 space-y-6 focus-visible:outline-none">
                  <Card className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 shadow-sm">
                    <CardHeader>
                      <CardTitle className="text-lg font-bold">Organization Boards</CardTitle>
                      <CardDescription className="text-xs text-gray-500">
                        All feedback boards in {organization?.name || 'your organization'}.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {boards.length === 0 ? (
                        <div className="text-center py-8 text-gray-500">
                          <p className="text-lg font-medium">No boards available</p>
                          <p className="text-sm mt-2">Contact an admin to create boards</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {boards.map((board) => (
                            <Card key={board.id} className="hover:shadow-lg transition-shadow border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 cursor-pointer" onClick={() => openHref(boardHref(board))}>
                              <CardHeader>
                                <div className="flex items-center gap-3">
                                  <div>
                                    <CardTitle className="text-base text-gray-900 dark:text-white">{board.name}</CardTitle>
                                    <CardDescription className="text-xs">
                                      {board.is_private ? '🔒 Private' : '🌐 Public'}
                                    </CardDescription>
                                  </div>
                                </div>
                              </CardHeader>
                              <CardContent>
                                <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2 min-h-[32px]">
                                  {board.description || 'No description'}
                                </p>
                                <div className="mt-3 flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-zinc-800/60">
                                  <span>Category: {board.category || 'General'}</span>
                                  <span>{board.post_count || 0} posts</span>
                                </div>
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              </div>
            </div>
          </Tabs>
        )}
      </div>

      {boards.length > 0 && (
        <CreatePostDialog
          open={showCreatePost}
          onOpenChange={setShowCreatePost}
          boardSlug={boards[0].slug}
          boardOptions={boards.map(({ slug, name }) => ({ slug, name }))}
          onPostCreated={() => {
            setShowCreatePost(false);
            refreshOverview();
          }}
        />
      )}

      {/* Role Selection Modal — admin/owner only */}
      {(organizationRole === 'admin' || organizationRole === 'owner') && (
        <RoleSelectionModal
          open={showRoleModal}
          organizationId={organization?.id}
          organizationName={organization?.name}
          isChangingRole={true}
          onComplete={async () => {
            setShowRoleModal(false);
            await refreshUser();
            toast({ title: "Success!", description: "Job role updated." });
          }}
        />
      )}
    </ProtectedRoute>
  );
}
