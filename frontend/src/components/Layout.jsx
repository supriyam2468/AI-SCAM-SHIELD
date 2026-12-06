import React, { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Shield,
  ScanSearch,
  BrainCircuit,
  ShieldAlert,
  LifeBuoy,
  Users,
  BookOpen,
  LayoutDashboard,
  FileText,
  Settings,
  Lock,
  Bell,
  Menu,
  X,
  LogOut,
  Accessibility,
  Globe,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../api/client.js';

export default function Layout({ children }) {
  const { user, language, setLanguage, elderlyMode, toggleElderlyMode, unreadNotifications, refreshUser, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const navigate = useNavigate();

  const navItems = [
    { to: '/', label: 'Home', icon: Shield },
    { to: '/scanner', label: 'Smart Scanner', icon: ScanSearch },
    { to: '/intelligence', label: 'AI Intelligence', icon: BrainCircuit },
    { to: '/prevent', label: 'Before You Act', icon: ShieldAlert },
    { to: '/emergency', label: 'Emergency Help', icon: LifeBuoy, danger: true },
    { to: '/community', label: 'Scam Intel', icon: Globe },
    { to: '/family', label: 'Family Guardian', icon: Users },
    { to: '/learn', label: 'Learning Zone', icon: BookOpen },
    { to: '/dashboard', label: 'My Dashboard', icon: LayoutDashboard },
    { to: '/reports', label: 'Reports', icon: FileText },
    { to: '/settings', label: 'Settings & 2FA', icon: Settings }
  ];

  if (user && (user.role === 'admin' || user.role === 'moderator')) {
    navItems.push({ to: '/admin', label: 'Admin Portal', icon: Lock });
  }

  useEffect(() => {
    if (notifOpen && user) {
      apiRequest('/notifications').then(setNotifications).catch(() => {});
    }
  }, [notifOpen, user]);

  const markRead = async (id) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    refreshUser();
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-[#FAF2EA]/90 border-b border-[#E7D4C0] shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-lg bg-[#F4E5D6] text-[#172554]"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#172554] to-[#2563EB] flex items-center justify-center text-white shadow">
                <Shield size={22} />
              </div>
              <div>
                <div className="font-extrabold text-[#172554] leading-tight text-base sm:text-lg">AI SCAM SHIELD</div>
                <div className="text-[11px] font-semibold tracking-wide text-[#0D9488]">Detect. Explain. Prevent. Protect.</div>
              </div>
            </Link>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Emergency Quick Button */}
            <Link
              to="/emergency"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-xs sm:text-sm shadow-sm transition"
            >
              <LifeBuoy size={16} />
              I&apos;ve Been Scammed
            </Link>

            {/* Elderly Mode */}
            <button
              onClick={toggleElderlyMode}
              title="Toggle Elderly-Friendly Large Interface"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition ${
                elderlyMode
                  ? 'bg-[#0D9488] text-white border-[#0D9488]'
                  : 'bg-[#FFFDFB] text-[#172554] border-[#DFBE9F] hover:bg-[#F4E5D6]'
              }`}
            >
              <Accessibility size={15} />
              <span className="hidden md:inline">{elderlyMode ? 'Simple View ON' : 'Elderly Mode'}</span>
            </button>

            {/* Language Switcher */}
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Language"
              className="px-2.5 py-1.5 rounded-xl bg-[#FFFDFB] border border-[#DFBE9F] text-[#172554] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              <option value="en">English (EN)</option>
              <option value="kn">ಕನ್ನಡ (KN)</option>
              <option value="hi">हिंदी (HI)</option>
            </select>

            {/* Notifications */}
            {user && (
              <div className="relative">
                <button
                  onClick={() => setNotifOpen(!notifOpen)}
                  className="relative p-2 rounded-xl bg-[#FFFDFB] border border-[#DFBE9F] text-[#172554] hover:bg-[#F4E5D6]"
                  aria-label="Notifications"
                >
                  <Bell size={18} />
                  {unreadNotifications > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadNotifications}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 skin-card p-3 z-50 max-h-96 overflow-y-auto">
                    <div className="flex items-center justify-between mb-2 pb-2 border-b border-[#EAD3BE]">
                      <span className="font-bold text-sm text-[#172554]">Security & Family Alerts</span>
                      <button onClick={() => setNotifOpen(false)} className="text-xs text-[#475569]">Close</button>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[#475569] py-3 text-center">No notifications yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {notifications.map((n) => (
                          <div
                            key={n.id}
                            onClick={() => markRead(n.id)}
                            className={`p-2.5 rounded-lg cursor-pointer text-xs border ${
                              n.read ? 'bg-[#FAF2EA]/60 border-[#EAD3BE]' : 'bg-[#EFF6FF] border-[#93C5FD]'
                            }`}
                          >
                            <div className="font-bold text-[#172554]">{n.title}</div>
                            <div className="text-[#475569] mt-0.5">{n.message}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Auth Button */}
            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/settings"
                  className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#172554] text-xs font-bold"
                >
                  <UserCheck size={14} className="text-[#0D9488]" />
                  <span>{user.name.split(' ')[0]}</span>
                  {user.two_factor_enabled && <span className="px-1.5 py-0.5 rounded bg-[#16A34A]/15 text-[#16A34A] text-[10px]">2FA</span>}
                </Link>
                <button
                  onClick={() => {
                    logout();
                    navigate('/auth');
                  }}
                  className="p-2 rounded-xl bg-[#FFFDFB] border border-[#DFBE9F] text-[#475569] hover:text-[#DC2626]"
                  title="Sign Out"
                >
                  <LogOut size={17} />
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold shadow-sm"
              >
                2FA Login
              </Link>
            )}
          </div>
        </div>

        {/* Horizontal Navigation Bar (Desktop - only shown after 2FA sign-in) */}
        {user && (
          <nav className="hidden lg:block border-t border-[#EAD3BE] bg-[#F6E9DC]/85">
            <div className="max-w-7xl mx-auto px-4 flex items-center gap-1 overflow-x-auto py-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                        isActive
                          ? item.danger
                            ? 'bg-[#DC2626] text-white shadow-sm'
                            : 'bg-[#172554] text-white shadow-sm'
                          : item.danger
                          ? 'text-[#DC2626] hover:bg-[#FEE2E2]'
                          : 'text-[#172554] hover:bg-[#EAD3BE]/70'
                      }`
                    }
                  >
                    <Icon size={14} />
                    {item.label}
                  </NavLink>
                );
              })}
            </div>
          </nav>
        )}

        {/* Mobile Drawer */}
        {mobileOpen && user && (
          <div className="lg:hidden border-t border-[#EAD3BE] bg-[#FAF2EA] px-4 py-3 grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold ${
                      isActive ? 'bg-[#172554] text-white' : 'bg-[#FFFDFB] text-[#172554] border border-[#EAD3BE]'
                    }`
                  }
                >
                  <Icon size={15} />
                  {item.label}
                </NavLink>
              );
            })}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">{children}</main>

      {/* Footer */}
      <footer className="mt-12 border-t border-[#E6D1BC] bg-[#F4E5D6]/80 py-6 text-xs text-[#475569]">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            <span className="font-bold text-[#172554]">AI Scam Shield</span> — Detect. Explain. Prevent. Protect. | Protected by 2FA & Privacy-First Redaction
          </div>
          <div className="flex items-center gap-4">
            <span>India Cybercrime Helpline: <strong className="text-[#DC2626]">1930</strong></span>
            <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="text-[#2563EB] underline font-semibold">
              cybercrime.gov.in
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
