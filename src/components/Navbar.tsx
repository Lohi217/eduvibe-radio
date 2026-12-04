import React from 'react';
import { DashboardTab, UserProfile } from '../types';
import { getRolePermissions } from '../utils/rbac';
import { useRadioStream } from '../context/RadioStreamContext';
import { Radio, Calendar, Music, Megaphone, Podcast, User, ShieldCheck, Mic, LogOut } from 'lucide-react';

interface NavbarProps {
  activeTab: DashboardTab;
  setActiveTab: (tab: DashboardTab) => void;
  user: UserProfile;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  user,
  onLogout,
}) => {
  const permissions = getRolePermissions(user.role);
  const { isLiveStreamActive } = useRadioStream();

  const baseNavItems: { id: DashboardTab; label: string; icon: React.ElementType; badge?: string }[] = [
    { id: 'live', label: 'Live Radio', icon: Radio, badge: isLiveStreamActive ? 'LIVE' : 'OFFLINE' },
    { id: 'schedule', label: 'Schedule', icon: Calendar },
    { id: 'requests', label: 'Song Request', icon: Music },
    { id: 'announcements', label: 'Announcements', icon: Megaphone, badge: 'NEW' },
    { id: 'podcasts', label: 'Podcasts', icon: Podcast },
  ];

  if (user.role === 'admin') {
    baseNavItems.push({ id: 'admin', label: 'Admin Panel', icon: ShieldCheck, badge: 'ADMIN' });
  } else if (permissions.canApplyForHost) {
    baseNavItems.push({ id: 'become-host', label: 'Become RJ', icon: Mic, badge: 'AUDITION' });
  }

  baseNavItems.push({ id: 'profile', label: 'Profile', icon: User });

  const navItems = baseNavItems;

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-purple-100 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20">
          {/* Logo & Brand Name */}
          <div
            onClick={() => setActiveTab('live')}
            className="flex items-center gap-3 cursor-pointer group select-none"
          >
            <div className="p-2.5 bg-gradient-to-tr from-purple-800 via-purple-600 to-indigo-600 rounded-2xl text-white shadow-md shadow-purple-600/20 group-hover:scale-105 transition">
              <Radio className="w-5 h-5 sm:w-6 sm:h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                  Campus<span className="bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">Wave</span>
                </h1>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-200">
                  98.5 FM
                </span>
              </div>
              <p className="text-[10px] font-medium text-purple-900/60 hidden sm:block">
                College Radio Station
              </p>
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav className="hidden lg:flex items-center gap-1 bg-purple-50/80 p-1.5 rounded-2xl border border-purple-100">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-purple-700 text-white shadow-md shadow-purple-700/20'
                      : 'text-slate-700 hover:text-purple-900 hover:bg-purple-100/60'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-purple-600'}`} />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span
                      className={`px-1.5 py-0.2 text-[9px] font-extrabold rounded-full tracking-wider uppercase ${
                        isActive
                          ? 'bg-white text-purple-900'
                          : 'bg-purple-200 text-purple-900'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right User Actions */}
          <div className="flex items-center gap-3">
            {/* Live Indicator Pill */}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-full text-xs font-bold">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-600"></span>
              </span>
              <span>LIVE</span>
            </div>

            {/* Profile Avatar Button */}
            <button
              onClick={() => setActiveTab('profile')}
              className={`flex items-center gap-2.5 p-1.5 rounded-2xl border transition ${
                activeTab === 'profile'
                  ? 'bg-purple-100 border-purple-300'
                  : 'bg-white border-purple-200 hover:bg-purple-50'
              }`}
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-purple-700 to-indigo-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                {user.name.charAt(0)}
              </div>
              <div className="text-left hidden md:block pr-2">
                <p className="text-xs font-bold text-slate-900 truncate max-w-[100px]">{user.name}</p>
                <p className="text-[10px] text-purple-800 font-semibold capitalize">{user.role}</p>
              </div>
            </button>

            {/* Logout Icon Button */}
            <button
              onClick={onLogout}
              className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition"
              title="Sign Out to Login Page"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Navigation Horizontal Scroll Ribbon */}
        <div className="flex lg:hidden overflow-x-auto no-scrollbar gap-1 py-2 border-t border-purple-100">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition ${
                  isActive
                    ? 'bg-purple-700 text-white shadow-sm'
                    : 'bg-purple-50/80 text-purple-900 hover:bg-purple-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
