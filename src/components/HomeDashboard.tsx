import React, { useState, useEffect } from 'react';
import { DashboardTab, UserProfile } from '../types';
import { useActiveListeners } from '../context/ListenerContext';
import { Navbar } from './Navbar';
import { LiveRadioTab } from './LiveRadioTab';
import { ScheduleTab } from './ScheduleTab';
import { SongRequestTab } from './SongRequestTab';
import { AnnouncementsTab } from './AnnouncementsTab';
import { PodcastsTab } from './PodcastsTab';
import { ProfileTab } from './ProfileTab';
import { AdminDashboardTab } from './AdminDashboardTab';
import { BecomeHostTab } from './BecomeHostTab';
import { LiveAnnouncementBanner } from './LiveAnnouncementBanner';

interface HomeDashboardProps {
  user: UserProfile;
  onUpdateProfile: (user: UserProfile) => void;
  onLogout: () => void;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  user,
  onUpdateProfile,
  onLogout,
  addToast,
}) => {
  const isHostOrAdmin = user.role === 'admin' || user.role === 'broadcaster';
  const [activeTab, setActiveTab] = useState<DashboardTab>(isHostOrAdmin ? 'admin' : 'live');
  const { isPlaying } = useActiveListeners();

  // Accumulate listening hours in real time when active playback is running
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      onUpdateProfile({
        ...user,
        listeningHours: Number(((user.listeningHours ?? 0) + 0.1).toFixed(1)),
      });
    }, 10000);

    return () => clearInterval(interval);
  }, [isPlaying, user, onUpdateProfile]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      {/* Global Live Voice Announcement Banner */}
      <LiveAnnouncementBanner />

      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogout={onLogout}
      />

      {/* Tab Main Content View */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-1">
        {activeTab === 'live' && (
          <LiveRadioTab
            user={user}
            addToast={addToast}
            onRequestSongClick={() => setActiveTab('requests')}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleTab addToast={addToast} onTuneInLive={() => setActiveTab('live')} />
        )}

        {activeTab === 'requests' && (
          <SongRequestTab user={user} onUpdateProfile={onUpdateProfile} addToast={addToast} />
        )}

        {activeTab === 'announcements' && <AnnouncementsTab addToast={addToast} />}

        {activeTab === 'podcasts' && <PodcastsTab addToast={addToast} />}

        {activeTab === 'admin' && (
          <AdminDashboardTab user={user} addToast={addToast} />
        )}

        {activeTab === 'become-host' && (
          <BecomeHostTab
            user={user}
            addToast={addToast}
            onGoToLiveStudio={() => setActiveTab('live')}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileTab
            user={user}
            onUpdateProfile={onUpdateProfile}
            onLogout={onLogout}
            addToast={addToast}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="w-full bg-white border-t border-purple-100 py-6 px-4 text-center text-xs font-semibold text-purple-900/60">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>CampusWave – Official College Radio • 98.5 MHz Main Stream</p>
          <div className="flex items-center gap-4 text-purple-800">
            <button
              onClick={() => setActiveTab('profile')}
              className="text-purple-700 hover:underline font-bold"
            >
              Logged in as {user.name}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
