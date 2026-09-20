import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useEffect, useState } from "react";
import { notificationAPI } from "../../api";
import {
  LayoutDashboard,
  Users,
  FileText,
  Upload,
  Search,
  GitBranch,
  Briefcase,
  CalendarDays,
  BarChart3,
  ClipboardList,
  Settings,
  LogOut,
  Menu,
  X,
  BrainCircuit,
  ChevronDown,
  User,
  Moon,
  Sun,
  Bell,
  CheckCheck,
  Clock3,
} from "lucide-react";
import clsx from "clsx";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/candidates", label: "Candidates", icon: Users },
  { to: "/pipeline", label: "Pipeline", icon: GitBranch },
  { to: "/resumes", label: "Resumes", icon: FileText },
  { to: "/upload", label: "Upload", icon: Upload },
  { to: "/jobs", label: "Jobs", icon: Briefcase },
  { to: "/screening", label: "Screening", icon: Search },
  { to: "/interviews", label: "Interviews", icon: CalendarDays },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/reports", label: "Reports", icon: ClipboardList },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(false);

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const [notificationsRes, countRes] = await Promise.all([
        notificationAPI.getAll(),
        notificationAPI.getUnreadCount(),
      ]);
      setNotifications(notificationsRes.data.data || []);
      setUnreadCount(countRes.data.count || 0);
    } catch (error) {
      console.error("Notification fetch failed:", error);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(() => fetchNotifications(), 30000);
    return () => clearInterval(interval);
  }, [user?._id, user?.id]);

  const formatRelativeTime = (value) => {
    const diffMs = Date.now() - new Date(value).getTime();
    const diffMinutes = Math.max(0, Math.round(diffMs / 60000));
    if (diffMinutes < 1) return "Just now";
    if (diffMinutes < 60)
      return `${diffMinutes} minute${diffMinutes === 1 ? "" : "s"} ago`;
    const diffHours = Math.round(diffMinutes / 60);
    if (diffHours < 24)
      return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;
    const diffDays = Math.round(diffHours / 24);
    if (diffDays < 2) return "Yesterday";
    return new Date(value).toLocaleDateString();
  };

  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      try {
        await notificationAPI.markRead(notification._id);
        setNotifications((prev) =>
          prev.map((item) =>
            item._id === notification._id ? { ...item, isRead: true } : item,
          ),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch (error) {
        console.error("Failed to mark notification as read:", error);
      }
    }

    if (notification.relatedType === "Candidate" && notification.relatedId) {
      navigate(`/candidates/${notification.relatedId}`);
    } else if (notification.relatedType === "Resume") {
      navigate("/resumes");
    } else if (notification.relatedType === "Interview") {
      navigate("/interviews");
    } else if (notification.relatedType === "Job") {
      navigate("/jobs");
    }

    setNotificationsOpen(false);
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationAPI.markAllRead();
      setNotifications((prev) =>
        prev.map((item) => ({ ...item, isRead: true })),
      );
      setUnreadCount(0);
    } catch (error) {
      console.error("Failed to mark all notifications as read:", error);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center justify-between gap-3 px-6 py-5 border-b border-gray-200 dark:border-slate-700">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
            <BrainCircuit className="w-5 h-5 text-white" />
          </div>
          <span className="text-lg font-bold text-gray-900 dark:text-slate-100">
            SmartHire AI
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDarkMode((v) => !v)}
          className="p-2 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-100 transition-colors dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          aria-label="Toggle dark mode"
        >
          {darkMode ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {navItems.map(({ to, label, icon: Icon, exact }) => (
          <NavLink
            key={to}
            to={to}
            end={exact}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              clsx(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary-50 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
              )
            }
          >
            <Icon className="w-4 h-4 flex-shrink-0" />
            {label}
          </NavLink>
        ))}
        {user?.role === "admin" && (
          <NavLink
            to="/admin"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              clsx(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary-50 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
              )
            }
          >
            <Settings className="w-4 h-4 flex-shrink-0" />
            Admin
          </NavLink>
        )}
      </nav>

      {/* User */}
      <div className="border-t border-gray-200 p-3 dark:border-slate-700">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm text-red-600 hover:bg-red-50 transition-colors font-medium dark:hover:bg-red-950/30"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="flex h-screen bg-gray-50 overflow-hidden dark:bg-slate-950">
        {/* Desktop sidebar */}
        <aside className="hidden lg:flex lg:flex-col w-56 bg-white border-r border-gray-200 flex-shrink-0 dark:bg-slate-900 dark:border-slate-700">
          <SidebarContent />
        </aside>

        {/* Mobile sidebar */}
        {sidebarOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setSidebarOpen(false)}
            />
            <aside className="relative flex flex-col w-56 bg-white shadow-xl dark:bg-slate-900">
              <button
                className="absolute top-4 right-4 p-1 rounded text-gray-700 dark:text-slate-200"
                onClick={() => setSidebarOpen(false)}
              >
                <X className="w-5 h-5" />
              </button>
              <SidebarContent />
            </aside>
          </div>
        )}

        {/* Main content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top bar */}
          <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between flex-shrink-0 dark:bg-slate-900 dark:border-slate-700">
            <button
              className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 dark:text-slate-200"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex-1 lg:flex-none" />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDarkMode((v) => !v)}
                className="p-2 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-100 transition-colors dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                aria-label="Toggle dark mode"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((v) => !v)}
                  className="relative p-2 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-100 transition-colors dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden dark:bg-slate-900 dark:border-slate-700">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-slate-700">
                      <div>
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100">
                          Notifications
                        </h3>
                        <p className="text-xs text-gray-500 dark:text-slate-400">
                          {unreadCount} unread
                        </p>
                      </div>
                    </div>

                    <div className="max-h-80 overflow-y-auto">
                      {loadingNotifications ? (
                        <div className="p-4 text-sm text-gray-500 dark:text-slate-300">
                          Loading...
                        </div>
                      ) : notifications.length === 0 ? (
                        <div className="p-6 text-center text-gray-500 dark:text-slate-300">
                          <div className="mb-2 flex justify-center">
                            <Bell className="w-8 h-8 text-gray-400" />
                          </div>
                          <p className="font-medium">No notifications yet.</p>
                        </div>
                      ) : (
                        notifications.map((notification) => (
                          <button
                            key={notification._id}
                            type="button"
                            onClick={() =>
                              handleNotificationClick(notification)
                            }
                            className={clsx(
                              "w-full text-left px-4 py-3 border-b border-gray-100 transition-colors dark:border-slate-800",
                              notification.isRead
                                ? "bg-white hover:bg-gray-50 dark:bg-slate-900 dark:hover:bg-slate-800"
                                : "bg-primary-50 hover:bg-primary-100 dark:bg-slate-800/80 dark:hover:bg-slate-700",
                            )}
                          >
                            <div className="flex items-start gap-2">
                              <div className="mt-0.5 rounded-full bg-white p-1.5 shadow-sm dark:bg-slate-700">
                                {notification.isRead ? (
                                  <CheckCheck className="w-3.5 h-3.5 text-gray-500 dark:text-slate-300" />
                                ) : (
                                  <Clock3 className="w-3.5 h-3.5 text-primary-600 dark:text-primary-300" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-sm font-medium text-gray-900 dark:text-slate-100 truncate">
                                    {notification.title}
                                  </p>
                                  {!notification.isRead && (
                                    <span className="w-2 h-2 rounded-full bg-primary-600" />
                                  )}
                                </div>
                                <p className="mt-1 text-xs text-gray-600 dark:text-slate-300 line-clamp-2">
                                  {notification.message}
                                </p>
                                <p className="mt-2 text-[11px] text-gray-400 dark:text-slate-400">
                                  {formatRelativeTime(notification.createdAt)}
                                </p>
                              </div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>

                    <div className="border-t border-gray-200 p-3 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="w-full text-center text-sm font-medium text-primary-600 hover:text-primary-700 dark:text-primary-300 dark:hover:text-primary-200"
                      >
                        Mark all as read
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors text-sm dark:hover:bg-slate-800"
                >
                  <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center overflow-hidden dark:bg-primary-900/40">
                    {user?.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user?.name || "User"}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs font-bold text-primary-700 dark:text-primary-300">
                        {user?.name?.[0]?.toUpperCase()}
                      </span>
                    )}
                  </div>
                  <span className="hidden sm:block font-medium text-gray-700 dark:text-slate-200">
                    {user?.name}
                  </span>
                  <span className="hidden sm:block text-xs text-gray-400 capitalize bg-gray-100 px-1.5 py-0.5 rounded dark:bg-slate-800 dark:text-slate-300">
                    {user?.role}
                  </span>
                  <ChevronDown className="w-4 h-4 text-gray-400 dark:text-slate-300" />
                </button>
                {userMenuOpen && (
                  <div className="absolute right-0 top-full mt-1 w-44 bg-white border border-gray-200 rounded-lg shadow-lg z-50 py-1 dark:bg-slate-900 dark:border-slate-700">
                    <NavLink
                      to="/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <User className="w-4 h-4" /> Profile
                    </NavLink>
                    <hr className="my-1 border-gray-100 dark:border-slate-700" />
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 w-full dark:hover:bg-red-950/30"
                    >
                      <LogOut className="w-4 h-4" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Page content */}
          <main className="flex-1 overflow-y-auto bg-gray-50 dark:bg-slate-950">
            <div className="p-6 max-w-7xl mx-auto">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
