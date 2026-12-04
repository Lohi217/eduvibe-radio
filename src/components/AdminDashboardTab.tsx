import React, { useState, useEffect } from 'react';
const songTrack1 = '/song.mp3';
import { useActiveListeners } from '../context/ListenerContext';
import { useRadioStream } from '../context/RadioStreamContext';
import {
  ScheduleItem,
  SongRequestItem,
  AnnouncementItem,
  PodcastEpisode,
  UserProfile,
} from '../types';
import {
  subscribeSongRequests,
  updateSongRequestStatusInFirestore,
  deleteSongRequestFromFirestore,
  subscribeAnnouncements,
  addAnnouncementToFirestore,
  deleteAnnouncementFromFirestore,
  subscribeSchedules,
  addScheduleToFirestore,
  updateScheduleInFirestore,
  deleteScheduleFromFirestore,
  subscribePodcasts,
  addPodcastToFirestore,
  updatePodcastInFirestore,
  deletePodcastFromFirestore,
  uploadFileToStorage,
  subscribeActiveListeners,
  ActiveListenerDoc,
  subscribeOnlineUserSessions,
  UserSessionDoc,
  subscribeRadioControlLiveAnnouncement,
  startLiveAnnouncementInRadioControl,
  endLiveAnnouncementInRadioControl,
} from '../services/firestoreService';
import { LIVE_STREAM_URL } from '../config/radio';
import {
  getSongRequests,
  updateSongRequestStatus,
  deleteSongRequest,
} from '../services/songRequestService';
import {
  getSchedules,
  addSchedule,
  deleteSchedule,
} from '../services/scheduleService';
import {
  getAnnouncements,
  addAnnouncement,
  deleteAnnouncement,
} from '../services/announcementService';
import {
  ShieldCheck,
  Radio,
  PlusCircle,
  Calendar,
  Music,
  Megaphone,
  Podcast,
  CheckCircle2,
  Clock,
  XCircle,
  Trash2,
  Edit3,
  Play,
  Square,
  AlertTriangle,
  Activity,
  Users,
  Volume2,
  Signal,
  Layers,
  Sparkles,
  Award,
  MapPin,
  Tag,
  Search,
  Filter,
  ArrowUp,
  Sliders,
  Send,
  Eye,
  Settings,
  Mic,
  Upload,
} from 'lucide-react';

import {
  getHostApplications,
  updateApplicationStatus,
  promoteUserToRadioHost,
} from '../services/hostService';
import { HostApplication } from '../types';
import { AdminMusicLibrary } from './AdminMusicLibrary';
import { LiveAnnouncementController } from './LiveAnnouncementController';
import { ListMusic } from 'lucide-react';

interface AdminDashboardTabProps {
  user: UserProfile;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

type AdminSubTab = 'stream' | 'music-library' | 'host-apps' | 'announcements' | 'schedule' | 'requests' | 'podcasts';

export const AdminDashboardTab: React.FC<AdminDashboardTabProps> = ({ user, addToast }) => {
  const { activeListenerCount, getFormattedListenerText } = useActiveListeners();
  const { streamUrl, setStreamUrl, isLiveStreamActive, currentSong, startStream, stopStream, setStreamSong } = useRadioStream();

  const [activeSubTab, setActiveSubTab] = useState<AdminSubTab>('stream');
  const [isLiveAnnouncementModalOpen, setIsLiveAnnouncementModalOpen] = useState(false);
  const [activeListenersList, setActiveListenersList] = useState<ActiveListenerDoc[]>([]);
  const [onlineUsersList, setOnlineUsersList] = useState<UserSessionDoc[]>([]);
  const [onlineUsersCount, setOnlineUsersCount] = useState<number>(0);

  // Real-time Firestore users and listenerSessions Subscriptions for Admin Panel
  useEffect(() => {
    const unsubOnlineUsers = subscribeOnlineUserSessions((users, count) => {
      setOnlineUsersList(users);
      setOnlineUsersCount(count);
    });

    const unsubActiveListeners = subscribeActiveListeners((listeners) => {
      setActiveListenersList(listeners);
    });

    return () => {
      unsubOnlineUsers();
      unsubActiveListeners();
    };
  }, []);

  const formatJoinedTime = (joinedAt: any) => {
    if (!joinedAt) return 'Just now';
    let date: Date | null = null;
    if (joinedAt?.toDate && typeof joinedAt.toDate === 'function') {
      date = joinedAt.toDate();
    } else if (joinedAt?.seconds) {
      date = new Date(joinedAt.seconds * 1000);
    } else if (typeof joinedAt === 'number') {
      date = new Date(joinedAt);
    } else if (typeof joinedAt === 'string') {
      date = new Date(joinedAt);
    }
    if (!date || isNaN(date.getTime())) return 'Just now';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  // Live Stream Control State
  const [streamBitrate, setStreamBitrate] = useState<string>('320 kbps (HD Stereo)');
  const [activeShowTitle, setActiveShowTitle] = useState<string>('Campus Pulse Radio');
  const [activeHost, setActiveHost] = useState<string>('Station Admin');
  const [emergencyBanner, setEmergencyBanner] = useState<string>('');
  const [isMicOn, setIsMicOn] = useState<boolean>(true);
  const [customStreamUrlInput, setCustomStreamUrlInput] = useState<string>(streamUrl || '');

  useEffect(() => {
    if (streamUrl) {
      setCustomStreamUrlInput(streamUrl);
    }
  }, [streamUrl]);

  const handleSaveStreamUrl = async () => {
    if (!customStreamUrlInput.trim()) {
      addToast('error', 'Please enter a valid streaming URL');
      return;
    }
    await setStreamUrl(customStreamUrlInput.trim());
    addToast('success', 'Saved stream URL in Firestore! All connected listeners are synchronized.');
  };

  // Real-Time Live Announcement Control ('radioControl/liveAnnouncement')
  const [liveAnnouncementControl, setLiveAnnouncementControl] = useState<{ active: boolean; hostName: string } | null>(null);
  const [isUpdatingLiveAnnouncement, setIsUpdatingLiveAnnouncement] = useState(false);

  useEffect(() => {
    const unsub = subscribeRadioControlLiveAnnouncement((data) => {
      setLiveAnnouncementControl(data);
    });
    return () => unsub();
  }, []);

  const handleStartLiveAnnouncementAction = async () => {
    setIsUpdatingLiveAnnouncement(true);
    try {
      const host = user.name || activeHost || 'Station Admin';
      await startLiveAnnouncementInRadioControl(host);
      addToast('success', `Live Announcement started by ${host}!`);
    } catch (err) {
      console.error(err);
      addToast('error', 'Failed to start Live Announcement in Firestore.');
    } finally {
      setIsUpdatingLiveAnnouncement(false);
    }
  };

  const handleEndLiveAnnouncementAction = async () => {
    setIsUpdatingLiveAnnouncement(true);
    try {
      await endLiveAnnouncementInRadioControl();
      addToast('info', 'Live Announcement ended.');
    } catch (err) {
      console.error(err);
      addToast('error', 'Failed to end Live Announcement in Firestore.');
    } finally {
      setIsUpdatingLiveAnnouncement(false);
    }
  };

  // New Song On Air Form State
  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newTrackArtist, setNewTrackArtist] = useState('');
  const [newTrackDuration, setNewTrackDuration] = useState('03:30');

  // Data Collections State
  const [hostApplications, setHostApplications] = useState<HostApplication[]>(getHostApplications());

  const handleUpdateHostAppStatus = (appId: string, status: 'Accepted' | 'Rejected' | 'Interview', applicantEmail: string) => {
    updateApplicationStatus(appId, status);
    if (status === 'Accepted') {
      promoteUserToRadioHost(applicantEmail);
      addToast('success', `Application ACCEPTED! ${applicantEmail} promoted to Radio Host (broadcaster).`);
    } else if (status === 'Interview') {
      addToast('info', `Marked application as Shortlisted for Interview.`);
    } else {
      addToast('error', `Rejected Radio Host application.`);
    }
    setHostApplications(getHostApplications());
  };

  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [songRequests, setSongRequests] = useState<SongRequestItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [podcasts, setPodcasts] = useState<PodcastEpisode[]>([]);

  useEffect(() => {
    // Subscribe to Firestore Song Requests in real-time
    const unsubRequests = subscribeSongRequests((data) => {
      setSongRequests(data);
    });

    // Subscribe to Firestore Announcements in real-time
    const unsubAnnouncements = subscribeAnnouncements((data) => {
      setAnnouncements(data);
    });

    // Subscribe to Firestore Schedules in real-time
    const unsubSchedules = subscribeSchedules((data) => {
      setSchedules(data);
    });

    // Subscribe to Firestore Podcasts in real-time
    const unsubPodcasts = subscribePodcasts((data) => {
      console.log("ADMIN PODCAST DATA:", data);
      setPodcasts(data);
    });

    return () => {
      unsubRequests();
      unsubAnnouncements();
      unsubSchedules();
      unsubPodcasts();
    };
  }, []);

  // --- Form States ---
  // Announcement Form
  const [ancTitle, setAncTitle] = useState('');
  const [ancCategory, setAncCategory] = useState<AnnouncementItem['category']>('Placement Drive');
  const [ancDate, setAncDate] = useState('');
  const [ancTime, setAncTime] = useState('');
  const [ancVenue, setAncVenue] = useState('');
  const [ancAuthor, setAncAuthor] = useState('');
  const [ancContent, setAncContent] = useState('');
  const [ancBadgeText, setAncBadgeText] = useState('');
  const [ancEligibility, setAncEligibility] = useState('');
  const [ancDeadline, setAncDeadline] = useState('');

  // Schedule Form
  const [schTitle, setSchTitle] = useState('');
  const [schHost, setSchHost] = useState('');
  const [schHostRole, setSchHostRole] = useState('');
  const [schDay, setSchDay] = useState<ScheduleItem['day']>('Monday');
  const [schTime, setSchTime] = useState('');
  const [schCategory, setSchCategory] = useState<ScheduleItem['category']>('Campus News');
  const [schDepartment, setSchDepartment] = useState('CSE');
  const [schRoom, setSchRoom] = useState('Studio A (Main Block)');
  const [schDescription, setSchDescription] = useState('');

  // Podcast Form
  const [podTitle, setPodTitle] = useState('');
  const [podSeries, setPodSeries] = useState('');
  const [podHost, setPodHost] = useState('');
  const [podDuration, setPodDuration] = useState('');
  const [podCategory, setPodCategory] = useState('Engineering & Career');
  const [podDescription, setPodDescription] = useState('');
  const [podAudioFile, setPodAudioFile] = useState<File | null>(null);
  const [podThumbnailFile, setPodThumbnailFile] = useState<File | null>(null);
  const [isUploadingPod, setIsUploadingPod] = useState(false);

  // Edit Podcast State
  const [editingPodcast, setEditingPodcast] = useState<PodcastEpisode | null>(null);
  const [editPodTitle, setEditPodTitle] = useState('');
  const [editPodSeries, setEditPodSeries] = useState('');
  const [editPodHost, setEditPodHost] = useState('');
  const [editPodDuration, setEditPodDuration] = useState('');
  const [editPodCategory, setEditPodCategory] = useState('Engineering & Career');
  const [editPodDescription, setEditPodDescription] = useState('');
  const [editPodAudioFile, setEditPodAudioFile] = useState<File | null>(null);
  const [editPodThumbnailFile, setEditPodThumbnailFile] = useState<File | null>(null);

  // Search & Filter
  const [requestFilter, setRequestFilter] = useState<'All' | 'Pending' | 'Playing' | 'Completed'>('All');

  // --- Stream Control Handlers ---
  const handleStartLiveStream = () => {
    startStream();
    addToast('success', '🔴 LIVE STREAM STARTED! Studio feed broadcasting on 98.5 MHz.');
  };

  const handleStopLiveStream = () => {
    stopStream();
    addToast('error', '⏹ LIVE STREAM STOPPED! Studio feed is currently offline.');
  };

  const handleSetOnAirSong = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTrackTitle.trim() || !newTrackArtist.trim()) {
      addToast('error', 'Please enter both song title and artist name.');
      return;
    }

    setStreamSong({
      title: newTrackTitle.trim(),
      artist: newTrackArtist.trim(),
      duration: newTrackDuration.trim() || '03:30',
    });

    addToast('success', `🎵 Now Playing on Air: "${newTrackTitle.trim()}" by ${newTrackArtist.trim()}`);
    setNewTrackTitle('');
    setNewTrackArtist('');
  };

  // --- Add Handlers ---
  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ancTitle.trim() || !ancContent.trim()) {
      addToast('error', 'Please fill in mandatory announcement title and details.');
      return;
    }

    try {
      const title = ancTitle.trim();
      const formattedPublishDate = ancDate.trim() || new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

      await addAnnouncementToFirestore({
        title,
        content: ancContent.trim(),
        description: ancContent.trim(),
        category: ancCategory,
        publishDate: formattedPublishDate,
        date: formattedPublishDate,
        venue: ancVenue.trim() || undefined,
        author: ancAuthor.trim() || user.name || 'College Admin',
        expiryDate: ancDeadline.trim() || undefined,
        badgeText: ancBadgeText.trim() || undefined,
      });

      addToast('success', `Added announcement: "${title}"`);

      // Reset Form
      setAncTitle('');
      setAncDate('');
      setAncTime('');
      setAncVenue('');
      setAncAuthor('');
      setAncContent('');
      setAncBadgeText('');
      setAncEligibility('');
      setAncDeadline('');
    } catch (err: any) {
      addToast('error', err.message || 'Failed to publish announcement.');
    }
  };

  const handleDeleteAnnouncement = async (id: string, title: string) => {
    try {
      await deleteAnnouncementFromFirestore(id);
      addToast('info', `Deleted announcement "${title}"`);
    } catch (err: any) {
      addToast('error', err.message || 'Failed to delete announcement.');
    }
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schTitle.trim() || !schHost.trim() || !schTime.trim()) {
      addToast('error', 'Please enter show title, host name, and time slot.');
      return;
    }

    try {
      const title = schTitle.trim();
      if (editingScheduleId) {
        await updateScheduleInFirestore(editingScheduleId, {
          title,
          host: schHost.trim(),
          hostRole: schHostRole.trim() || 'Broadcaster RJ',
          day: schDay,
          time: schTime.trim(),
          category: schCategory,
          department: schDepartment,
          room: schRoom,
          description: schDescription.trim() || 'Live scheduled broadcast on EduVibe Radio 98.5 FM.',
        });
        addToast('success', `Updated schedule slot: "${title}"`);
        setEditingScheduleId(null);
      } else {
        await addScheduleToFirestore({
          title,
          host: schHost.trim(),
          hostRole: schHostRole.trim() || 'Broadcaster RJ',
          day: schDay,
          time: schTime.trim(),
          category: schCategory,
          department: schDepartment,
          room: schRoom,
          description: schDescription.trim() || 'Live scheduled broadcast on EduVibe Radio 98.5 FM.',
          listenersCount: 0,
          tags: [schCategory, 'Radio Show'],
        });
        addToast('success', `Added schedule slot: "${title}" on ${schDay}`);
      }

      // Reset Form
      setSchTitle('');
      setSchHost('');
      setSchHostRole('');
      setSchTime('');
      setSchDescription('');
    } catch (err: any) {
      addToast('error', err.message || 'Failed to save schedule slot.');
    }
  };

  const handleStartEditSchedule = (sch: ScheduleItem) => {
    setEditingScheduleId(sch.id);
    setSchTitle(sch.title);
    setSchHost(sch.host);
    setSchHostRole(sch.hostRole || '');
    setSchDay(sch.day);
    setSchTime(sch.time);
    setSchCategory(sch.category);
    setSchDepartment(sch.department || 'CSE');
    setSchRoom(sch.room || 'Studio A (Main Block)');
    setSchDescription(sch.description || '');
  };

  const handleCancelEditSchedule = () => {
    setEditingScheduleId(null);
    setSchTitle('');
    setSchHost('');
    setSchHostRole('');
    setSchTime('');
    setSchDescription('');
  };

  const handleDeleteSchedule = async (id: string, title: string) => {
    try {
      await deleteScheduleFromFirestore(id);
      addToast('info', `Removed schedule slot "${title}"`);
      if (editingScheduleId === id) {
        handleCancelEditSchedule();
      }
    } catch (err: any) {
      addToast('error', err.message || 'Failed to delete schedule slot.');
    }
  };

  const handleSongStatusChange = async (id: string, newStatus: 'Pending' | 'Playing' | 'Completed') => {
    try {
      await updateSongRequestStatusInFirestore(id, newStatus);
      addToast('success', `Updated song request status to "${newStatus}"`);
    } catch (err: any) {
      addToast('error', err.message || 'Failed to update song request status.');
    }
  };

  const handleDeleteSongRequest = async (id: string) => {
    try {
      await deleteSongRequestFromFirestore(id);
      addToast('info', 'Deleted song request.');
    } catch (err: any) {
      addToast('error', err.message || 'Failed to delete request.');
    }
  };

  const handleAddPodcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!podTitle.trim() || !podHost.trim()) {
      addToast('error', 'Please fill in episode title and host name.');
      return;
    }

    const title = podTitle.trim();
    const publisherName = podHost.trim();
    const now = new Date();
    const dateFormatted = now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    try {
      setIsUploadingPod(true);
      let audioUrl = songTrack1;
      if (podAudioFile) {
        addToast('info', 'Uploading MP3 audio file to Firebase Storage...');
        audioUrl = await uploadFileToStorage(podAudioFile, 'podcasts');
      }

      let thumbnailUrl = '';
      if (podThumbnailFile) {
        thumbnailUrl = await uploadFileToStorage(podThumbnailFile, 'podcast_thumbnails');
      }

      await addPodcastToFirestore({
        title,
        description: podDescription.trim() || 'Exclusive campus podcast recorded live at Studio A.',
        thumbnailUrl,
        coverGradient: 'from-purple-900 to-indigo-950',
        category: podCategory || 'Engineering & Career',
        duration: podDuration.trim() || '20:00',
        uploadedBy: publisherName,
        host: publisherName,
        date: dateFormatted,
        plays: 0,
        likes: 0,
        likedByUsers: [],
        series: podSeries.trim() || 'Special Feature Series',
        audioUrl,
      });

      addToast('success', `Published podcast episode: "${title}"`);

      // Reset Form
      setPodTitle('');
      setPodSeries('');
      setPodHost('');
      setPodDuration('');
      setPodDescription('');
      setPodAudioFile(null);
      setPodThumbnailFile(null);
    } catch (err: any) {
      addToast('error', err.message || 'Failed to publish podcast.');
    } finally {
      setIsUploadingPod(false);
    }
  };

  const handleOpenEditPodcast = (pod: PodcastEpisode) => {
    setEditingPodcast(pod);
    setEditPodTitle(pod.title);
    setEditPodSeries(pod.series || '');
    setEditPodHost(pod.host || pod.uploadedBy || '');
    setEditPodDuration(pod.duration || '20:00');
    setEditPodCategory(pod.category || 'Engineering & Career');
    setEditPodDescription(pod.description || '');
    setEditPodAudioFile(null);
    setEditPodThumbnailFile(null);
  };

  const handleSaveEditPodcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPodcast) return;

    try {
      setIsUploadingPod(true);
      let audioUrl = editingPodcast.audioUrl;
      if (editPodAudioFile) {
        addToast('info', 'Uploading new MP3 audio file to Firebase Storage...');
        audioUrl = await uploadFileToStorage(editPodAudioFile, 'podcasts');
      }

      let thumbnailUrl = editingPodcast.thumbnailUrl || '';
      if (editPodThumbnailFile) {
        thumbnailUrl = await uploadFileToStorage(editPodThumbnailFile, 'podcast_thumbnails');
      }

      await updatePodcastInFirestore(editingPodcast.id, {
        title: editPodTitle.trim() || editingPodcast.title,
        description: editPodDescription.trim() || editingPodcast.description,
        category: editPodCategory.trim() || editingPodcast.category,
        duration: editPodDuration.trim() || editingPodcast.duration,
        series: editPodSeries.trim() || editingPodcast.series,
        host: editPodHost.trim() || editingPodcast.host,
        audioUrl,
        thumbnailUrl,
      });

      setEditingPodcast(null);
      setEditPodAudioFile(null);
      setEditPodThumbnailFile(null);
      addToast('success', 'Podcast episode updated successfully!');
    } catch (err: any) {
      addToast('error', err.message || 'Failed to update podcast episode.');
    } finally {
      setIsUploadingPod(false);
    }
  };

  const handleDeletePodcast = async (id: string, title: string) => {
    try {
      await deletePodcastFromFirestore(id);
      addToast('info', `Removed podcast "${title}"`);
    } catch (err: any) {
      addToast('error', err.message || 'Failed to delete podcast.');
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-purple-950 to-indigo-950 text-white p-6 sm:p-8 rounded-3xl shadow-xl border border-purple-800/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-900/80 border border-purple-500/30 text-purple-200 text-xs font-extrabold uppercase tracking-widest shadow-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-purple-300" />
              <span>EduVibe Radio Admin Control Console</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
              Radio Management & Broadcast Hub
            </h2>
            <p className="text-xs sm:text-sm text-purple-200/80 font-medium leading-relaxed">
              Manage live stream feeds, post official announcements, configure broadcast schedules, approve song requests, and publish podcasts.
            </p>
          </div>

          {/* Quick Stream Status Badge & Toggle */}
          <div className="flex flex-col items-end gap-3 shrink-0 bg-white/10 p-4 rounded-2xl border border-white/15 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-purple-200">
                Stream Status:
              </span>
              {isLiveStreamActive ? (
                <span className="px-3 py-1 rounded-full text-xs font-black bg-rose-600 text-white uppercase tracking-wider animate-pulse flex items-center gap-1.5 shadow-md">
                  <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                  LIVE ON AIR
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full text-xs font-black bg-slate-700 text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Square className="w-3 h-3 fill-current text-slate-400" />
                  OFFLINE
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setIsLiveAnnouncementModalOpen(true)}
                className="px-4 py-2 bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-700 hover:to-rose-800 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-red-600/30 flex items-center gap-2 transition active:scale-95 border border-red-400/40"
              >
                <Mic className="w-4 h-4 text-white animate-pulse" />
                <span>Go Live Voice Announcement</span>
              </button>

              {isLiveStreamActive ? (
                <button
                  onClick={handleStopLiveStream}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-xl shadow-lg flex items-center gap-2 transition active:scale-95"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop Live Stream</span>
                </button>
              ) : (
                <button
                  onClick={handleStartLiveStream}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-lg flex items-center gap-2 transition active:scale-95"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Start Live Stream</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Admin Quick Metrics Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-white border border-purple-100 shadow-sm flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-purple-100 text-purple-800">
            <Megaphone className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase text-slate-400">Announcements</p>
            <p className="text-xl font-black text-slate-900">{announcements.length} Published</p>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-purple-100 shadow-sm flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-indigo-100 text-indigo-800">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase text-slate-400">Schedule Slots</p>
            <p className="text-xl font-black text-slate-900">{schedules.length} Shows</p>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-purple-100 shadow-sm flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-amber-100 text-amber-800">
            <Music className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase text-slate-400">Song Requests</p>
            <p className="text-xl font-black text-slate-900">{songRequests.length} Total</p>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-purple-100 shadow-sm flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-fuchsia-100 text-fuchsia-800">
            <Podcast className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase text-slate-400">Podcasts</p>
            <p className="text-xl font-black text-slate-900">{podcasts.length} Episodes</p>
          </div>
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="bg-white rounded-3xl p-2 shadow-md border border-purple-100 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setActiveSubTab('stream')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-extrabold transition-all shrink-0 ${
            activeSubTab === 'stream'
              ? 'bg-purple-700 text-white shadow-lg shadow-purple-700/25'
              : 'text-slate-600 hover:text-purple-900 hover:bg-purple-50'
          }`}
        >
          <Radio className="w-4 h-4" />
          <span>Live Stream Control</span>
        </button>

        <button
          onClick={() => setActiveSubTab('music-library')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-extrabold transition-all shrink-0 ${
            activeSubTab === 'music-library'
              ? 'bg-purple-700 text-white shadow-lg shadow-purple-700/25'
              : 'text-slate-600 hover:text-purple-900 hover:bg-purple-50'
          }`}
        >
          <ListMusic className="w-4 h-4" />
          <span>Music Library & Playlists</span>
        </button>

        <button
          onClick={() => {
            setHostApplications(getHostApplications());
            setActiveSubTab('host-apps');
          }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-extrabold transition-all shrink-0 ${
            activeSubTab === 'host-apps'
              ? 'bg-purple-700 text-white shadow-lg shadow-purple-700/25'
              : 'text-slate-600 hover:text-purple-900 hover:bg-purple-50'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Host Applications ({hostApplications.filter(a => a.status === 'Pending').length} New)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('announcements')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-extrabold transition-all shrink-0 ${
            activeSubTab === 'announcements'
              ? 'bg-purple-700 text-white shadow-lg shadow-purple-700/25'
              : 'text-slate-600 hover:text-purple-900 hover:bg-purple-50'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          <span>Add Announcement</span>
        </button>

        <button
          onClick={() => setActiveSubTab('schedule')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-extrabold transition-all shrink-0 ${
            activeSubTab === 'schedule'
              ? 'bg-purple-700 text-white shadow-lg shadow-purple-700/25'
              : 'text-slate-600 hover:text-purple-900 hover:bg-purple-50'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Add Schedule</span>
        </button>

        <button
          onClick={() => setActiveSubTab('requests')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-extrabold transition-all shrink-0 ${
            activeSubTab === 'requests'
              ? 'bg-purple-700 text-white shadow-lg shadow-purple-700/25'
              : 'text-slate-600 hover:text-purple-900 hover:bg-purple-50'
          }`}
        >
          <Music className="w-4 h-4" />
          <span>Song Requests</span>
        </button>

        <button
          onClick={() => setActiveSubTab('podcasts')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-extrabold transition-all shrink-0 ${
            activeSubTab === 'podcasts'
              ? 'bg-purple-700 text-white shadow-lg shadow-purple-700/25'
              : 'text-slate-600 hover:text-purple-900 hover:bg-purple-50'
          }`}
        >
          <Podcast className="w-4 h-4" />
          <span>Manage Podcasts</span>
        </button>
      </div>

      {/* ==================== SUB-TAB 1: LIVE STREAM CONTROL ==================== */}
      {activeSubTab === 'stream' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-100 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-purple-100">
              <div>
                <h3 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-purple-700" />
                  <span>Main Studio Broadcast Stream Console</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Control the live studio transmitter, manage mic feeds, set emergency overlays, and monitor listeners.
                </p>
              </div>

              {/* Start / Stop Toggle Button */}
              <div>
                {isLiveStreamActive ? (
                  <button
                    onClick={handleStopLiveStream}
                    className="px-6 py-3.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-2xl shadow-xl flex items-center gap-2.5 transition active:scale-95"
                  >
                    <Square className="w-4 h-4 fill-current" />
                    <span>Stop Live Stream</span>
                  </button>
                ) : (
                  <button
                    onClick={handleStartLiveStream}
                    className="px-6 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-2xl shadow-xl flex items-center gap-2.5 transition active:scale-95"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Start Live Stream</span>
                  </button>
                )}
              </div>
            </div>

            {/* Real-Time Live Voice Announcement (radioControl/liveAnnouncement) Card */}
            <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-r from-red-950 via-slate-900 to-purple-950 text-white shadow-xl border border-red-500/30 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-red-500/20">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-red-600/30 rounded-2xl border border-red-500/40 text-red-400">
                    <Mic className="w-6 h-6 animate-pulse" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-lg font-black text-white">
                        Real-Time Live Announcement Control
                      </h4>
                      {liveAnnouncementControl?.active ? (
                        <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase bg-red-600 text-white flex items-center gap-1.5 animate-pulse shadow-md">
                          <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                          🔴 LIVE ON AIR
                        </span>
                      ) : (
                        <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1.5">
                          <Square className="w-2.5 h-2.5 fill-current text-slate-400" />
                          OFFLINE
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-red-200/80 mt-1">
                      Controls Firestore document <code className="font-mono text-purple-300 bg-black/40 px-1.5 py-0.5 rounded">radioControl/liveAnnouncement</code> with live voice stream audio.
                    </p>
                  </div>
                </div>

                {/* Main START / END LIVE ANNOUNCEMENT Toggle Buttons */}
                <div className="flex items-center gap-3">
                  {liveAnnouncementControl?.active ? (
                    <button
                      onClick={handleEndLiveAnnouncementAction}
                      disabled={isUpdatingLiveAnnouncement}
                      className="px-6 py-3.5 bg-red-600 hover:bg-red-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-xl flex items-center gap-2 transition disabled:opacity-50 border border-red-400/40 cursor-pointer"
                    >
                      <Square className="w-4 h-4 fill-current" />
                      <span>END LIVE ANNOUNCEMENT</span>
                    </button>
                  ) : (
                    <button
                      onClick={handleStartLiveAnnouncementAction}
                      disabled={isUpdatingLiveAnnouncement}
                      className="px-6 py-3.5 bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-700 hover:to-rose-800 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-xl flex items-center gap-2 transition disabled:opacity-50 border border-red-400/40 cursor-pointer"
                    >
                      <Mic className="w-4 h-4 text-white animate-pulse" />
                      <span>START LIVE ANNOUNCEMENT</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-black/30 border border-red-500/20 space-y-1.5">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Active Host & State</span>
                  <p className="text-sm font-bold text-white">
                    Host: <span className="text-purple-300 font-black">{liveAnnouncementControl?.hostName || activeHost || user.name || 'Station Admin'}</span>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Status: {liveAnnouncementControl?.active ? 'Active (Live Announcement broadcasting to listeners)' : 'Inactive (Normal radio stream / music mode)'}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-black/30 border border-purple-500/20 space-y-1.5">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Live Streaming Server URL (Caster.fm)</span>
                  <div className="font-mono text-[11px] text-purple-200 truncate bg-slate-950 px-2.5 py-1.5 rounded-lg border border-purple-800/40">
                    {LIVE_STREAM_URL}
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Configured in <span className="font-mono text-purple-300">src/config/radio.ts</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Live Audio Meter & Status Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Studio Status Card */}
              <div className="p-6 rounded-3xl bg-slate-900 text-white space-y-4 shadow-lg border border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold text-purple-300 uppercase tracking-widest">
                    Transmitter Link
                  </span>
                  <Signal className="w-5 h-5 text-emerald-400 animate-pulse" />
                </div>
                <div>
                  <h4 className="text-lg font-black text-white">
                    {isLiveStreamActive ? 'Transmitter Active (98.5 MHz)' : 'Transmitter Powered Off'}
                  </h4>
                  <p className="text-xs text-slate-400 mt-1">
                    Bitrate: <span className="text-purple-300 font-bold">{streamBitrate}</span>
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                  <span>Latency: 12ms</span>
                  <span>Server: Studio-A-CloudRun</span>
                </div>
              </div>

              {/* Active Show Details */}
              <div className="p-6 rounded-3xl bg-gradient-to-br from-purple-900 to-slate-900 text-white space-y-4 shadow-lg border border-purple-800/40">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold text-purple-300 uppercase tracking-widest">
                    Current Show On Air
                  </span>
                  <Radio className="w-5 h-5 text-purple-300" />
                </div>
                <div>
                  <input
                    type="text"
                    value={activeShowTitle}
                    onChange={(e) => setActiveShowTitle(e.target.value)}
                    className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-1.5 text-sm font-extrabold text-white focus:outline-none focus:ring-2 focus:ring-purple-400"
                    placeholder="Show Title..."
                  />
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-xs text-purple-200">Host:</span>
                    <input
                      type="text"
                      value={activeHost}
                      onChange={(e) => setActiveHost(e.target.value)}
                      className="bg-white/10 border border-white/20 rounded-xl px-2.5 py-1 text-xs font-bold text-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* 1. Logged-in Users Real-Time Card */}
              <div className="p-6 rounded-3xl bg-white border border-indigo-100 space-y-4 shadow-md">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">
                    Logged-in Users
                  </span>
                  <div className="p-2 bg-indigo-50 text-indigo-700 rounded-xl border border-indigo-150">
                    <Users className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-slate-900 bg-indigo-50 px-4 py-1.5 rounded-xl border border-indigo-200">
                    {onlineUsersCount}
                  </span>
                  <span className="text-xs text-indigo-900 font-bold">
                    {onlineUsersCount === 1 ? '1 User Online' : `${onlineUsersCount} Users Online`}
                  </span>
                </div>
                <div className="pt-3 border-t border-indigo-100 flex items-center justify-between text-xs text-slate-500 font-medium">
                  <span className="text-indigo-900 font-bold">Active User Tracking</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Online Now
                  </span>
                </div>
              </div>

              {/* 2. Active Listeners Real-Time Card */}
              <div className="p-6 rounded-3xl bg-white border border-purple-100 space-y-4 shadow-md">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">
                    Active Listeners
                  </span>
                  <div className="p-2 bg-purple-50 text-purple-700 rounded-xl border border-purple-150">
                    <Radio className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-slate-900 bg-purple-50 px-4 py-1.5 rounded-xl border border-purple-200">
                    {activeListenerCount}
                  </span>
                  <span className="text-xs text-purple-900 font-bold">
                    {getFormattedListenerText()}
                  </span>
                </div>

                <div className="pt-3 border-t border-purple-100 flex items-center justify-between text-xs text-slate-500 font-medium">
                  <span className="text-purple-900 font-bold">Radio Stream Tuning</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-200 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" />
                    Live Tuning
                  </span>
                </div>
              </div>
            </div>

            {/* Real-Time Connected Logged-In Users List Card */}
            <div className="p-6 rounded-3xl bg-white border border-indigo-100 space-y-4 shadow-lg">
              <div className="flex items-center justify-between pb-3 border-b border-indigo-100">
                <div className="flex items-center gap-2">
                  <div className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                  </div>
                  <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-indigo-700" />
                    <span>Real-Time Logged-In Users ({onlineUsersList.length})</span>
                  </h4>
                </div>
                <span className="text-[11px] font-extrabold text-indigo-800 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
                  Online Users
                </span>
              </div>

              {onlineUsersList.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 font-semibold bg-indigo-50/50 rounded-2xl border border-dashed border-indigo-200">
                  No users currently online.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-72 overflow-y-auto pr-1">
                  {onlineUsersList.map((usr) => (
                    <div
                      key={usr.id}
                      className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-150 flex items-center justify-between text-xs hover:border-indigo-300 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-indigo-700 text-white font-extrabold flex items-center justify-center shrink-0 shadow-xs">
                          {(usr.name || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-extrabold text-slate-900 truncate">
                            {usr.name}
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium truncate">
                            {usr.email}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-indigo-200 text-indigo-900 border border-indigo-300">
                              {usr.role || 'student'}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <div className="text-[10px] font-extrabold text-emerald-600 flex items-center gap-1 justify-end">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          <span>Online</span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1 font-medium">
                          {formatJoinedTime(usr.loginTime || usr.lastSeen)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Real-Time Connected Active Listeners List Card */}
            <div className="p-6 rounded-3xl bg-white border border-purple-100 space-y-4 shadow-lg">
              <div className="flex items-center justify-between pb-3 border-b border-purple-100">
                <div className="flex items-center gap-2">
                  <div className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-purple-500"></span>
                  </div>
                  <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Radio className="w-4 h-4 text-purple-700" />
                    <span>Active Radio Listeners ({activeListenersList.length})</span>
                  </h4>
                </div>
                <span className="text-[11px] font-extrabold text-purple-800 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
                  Live Listeners
                </span>
              </div>

              {activeListenersList.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 font-semibold bg-purple-50/50 rounded-2xl border border-dashed border-purple-200">
                  No active listeners currently connected to live stream.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-72 overflow-y-auto pr-1">
                  {activeListenersList.map((listener) => (
                    <div
                      key={listener.id}
                      className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-150 flex items-center justify-between text-xs hover:border-purple-300 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-purple-700 text-white font-extrabold flex items-center justify-center shrink-0 shadow-xs">
                          {(listener.userName || 'L').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-extrabold text-slate-900 truncate">
                            {listener.userName}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-purple-200 text-purple-900 border border-purple-300">
                              {listener.role || 'student'}
                            </span>
                            {listener.department && (
                              <span className="text-[10px] text-slate-500 font-semibold truncate max-w-[120px]">
                                • {listener.department}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <div className="text-[10px] font-extrabold text-purple-600 flex items-center gap-1 justify-end">
                          <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" />
                          <span>Listening</span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1 font-medium">
                          {formatJoinedTime(listener.joinedAt)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Radio Streaming URL Firestore Config Card */}
            <div className="p-6 rounded-3xl bg-slate-900 text-white space-y-4 shadow-xl border border-purple-900/60">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-purple-900/80 rounded-xl text-purple-200 border border-purple-700/50">
                    <Radio className="w-5 h-5 text-purple-200 animate-pulse" />
                  </div>
                  <div>
                    <h4 className="text-base font-extrabold text-white">Radio Station Streaming URL</h4>
                    <p className="text-xs text-purple-200/80">
                      Auto-synchronizes stream playback across all connected radio listeners.
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shrink-0">
                  Stream Active
                </span>
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-bold text-purple-200">
                  Streaming Source Link (Direct Audio MP3 / Icecast / HLS URL):
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={customStreamUrlInput}
                    onChange={(e) => setCustomStreamUrlInput(e.target.value)}
                    placeholder="https://firebasestorage.googleapis.com/... or https://stream.zeno.fm/f3wvbbqmdg8uv"
                    className="flex-1 bg-slate-950 border border-purple-500/40 rounded-2xl px-4 py-2.5 text-xs font-mono text-purple-100 placeholder-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-400"
                  />
                  <button
                    onClick={handleSaveStreamUrl}
                    className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs font-extrabold rounded-2xl shadow-md transition active:scale-95 flex items-center justify-center gap-2 shrink-0 border border-purple-400/30"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Save Stream URL</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <span className="text-purple-300 text-[11px] font-semibold">Quick Presets:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomStreamUrlInput(songTrack1);
                      setStreamUrl(songTrack1);
                      addToast('success', 'Set stream URL to Default Campus Track');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-purple-950 hover:bg-purple-900 text-[11px] font-bold text-purple-200 border border-purple-800/80"
                  >
                    Default Campus Audio
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomStreamUrlInput('https://stream.zeno.fm/f3wvbbqmdg8uv');
                      setStreamUrl('https://stream.zeno.fm/f3wvbbqmdg8uv');
                      addToast('success', 'Set stream URL to Zeno FM Stream');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-purple-950 hover:bg-purple-900 text-[11px] font-bold text-purple-200 border border-purple-800/80"
                  >
                    Zeno FM Broadcast
                  </button>
                </div>
              </div>
            </div>

            {/* Live Song Broadcast Control Card */}
            <div className="p-6 rounded-3xl bg-purple-900 text-white space-y-4 shadow-xl border border-purple-800">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-base font-extrabold text-white flex items-center gap-2">
                    <Music className="w-5 h-5 text-purple-300" />
                    <span>On-Air Song Control</span>
                  </h4>
                  <p className="text-xs text-purple-200/80">
                    {currentSong
                      ? `Currently On Air: "${currentSong.title}" by ${currentSong.artist} (${currentSong.duration})`
                      : 'No track currently set. Enter details below to launch song on air.'}
                  </p>
                </div>
                {currentSong && (
                  <button
                    onClick={() => {
                      setStreamSong(null);
                      addToast('info', 'Cleared on-air track.');
                    }}
                    className="px-3 py-1.5 bg-rose-600/80 hover:bg-rose-600 text-white rounded-xl text-xs font-bold transition"
                  >
                    Clear Track
                  </button>
                )}
              </div>

              <form onSubmit={handleSetOnAirSong} className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2">
                <input
                  type="text"
                  value={newTrackTitle}
                  onChange={(e) => setNewTrackTitle(e.target.value)}
                  placeholder="Song Title (e.g. Campus Anthem Remix)..."
                  className="sm:col-span-5 px-3.5 py-2.5 bg-white/10 border border-white/20 rounded-xl text-xs font-semibold text-white placeholder-purple-300/60 focus:outline-none focus:ring-2 focus:ring-purple-400"
                />
                <input
                  type="text"
                  value={newTrackArtist}
                  onChange={(e) => setNewTrackArtist(e.target.value)}
                  placeholder="Artist / Band Name..."
                  className="sm:col-span-4 px-3.5 py-2.5 bg-white/10 border border-white/20 rounded-xl text-xs font-semibold text-white placeholder-purple-300/60 focus:outline-none focus:ring-2 focus:ring-purple-400"
                />
                <input
                  type="text"
                  value={newTrackDuration}
                  onChange={(e) => setNewTrackDuration(e.target.value)}
                  placeholder="Duration (03:30)..."
                  className="sm:col-span-1 px-3 py-2.5 bg-white/10 border border-white/20 rounded-xl text-xs font-semibold text-white placeholder-purple-300/60 focus:outline-none focus:ring-2 focus:ring-purple-400 text-center"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs rounded-xl shadow-md transition"
                >
                  Start Track
                </button>
              </form>
            </div>

            {/* Emergency Broadcast Ticker Control */}
            <div className="p-6 rounded-3xl bg-purple-50 border border-purple-200 space-y-3">
              <label className="block text-xs font-extrabold text-purple-950 uppercase tracking-wider">
                Emergency Ticker Alert Overlay (Shows on Student Player Screen)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={emergencyBanner}
                  onChange={(e) => setEmergencyBanner(e.target.value)}
                  placeholder="e.g. URGENT: Campus Placement Registration extended till 8:00 PM!"
                  className="flex-1 px-4 py-2.5 bg-white border border-purple-200 rounded-2xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
                <button
                  onClick={() => {
                    if (emergencyBanner.trim()) {
                      addToast('success', 'Published Emergency Radio Ticker to all listeners!');
                    } else {
                      addToast('info', 'Cleared emergency banner ticker.');
                    }
                  }}
                  className="px-5 py-2.5 bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-xs rounded-2xl shadow-md transition"
                >
                  Publish Ticker
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 1.25: MUSIC LIBRARY & PLAYLISTS ==================== */}
      {activeSubTab === 'music-library' && (
        <AdminMusicLibrary user={user} addToast={addToast} />
      )}

      {/* ==================== SUB-TAB 1.5: HOST APPLICATIONS ==================== */}
      {activeSubTab === 'host-apps' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-100 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-purple-100">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-purple-700" />
                <span>Radio Host (RJ) Applicant Auditions ({hostApplications.length})</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Review RJ applicant profiles, listen to voice sample tapes, shortlist candidates, or approve them to grant full broadcast controls.
              </p>
            </div>

            <button
              onClick={() => setHostApplications(getHostApplications())}
              className="px-4 py-2 bg-purple-50 hover:bg-purple-100 text-purple-900 rounded-xl text-xs font-bold transition flex items-center gap-1.5 self-start sm:self-auto"
            >
              <Activity className="w-3.5 h-3.5 text-purple-700" />
              <span>Refresh Applications</span>
            </button>
          </div>

          {hostApplications.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <Mic className="w-10 h-10 text-slate-400 mx-auto" />
              <p className="text-sm font-extrabold text-slate-700">No Radio Host Applications Submitted Yet</p>
              <p className="text-xs text-slate-500">
                When students or faculty submit RJ audition forms on the "Become a Radio Host" page, they will appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6">
              {hostApplications.map((app) => (
                <div
                  key={app.id}
                  className="p-6 rounded-3xl bg-slate-50 border border-purple-150 shadow-xs hover:shadow-md transition space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-purple-200/60">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-purple-700 text-white font-extrabold text-sm flex items-center justify-center shadow-md">
                        {app.applicantName.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="text-base font-extrabold text-slate-900">{app.applicantName}</h4>
                        <p className="text-xs text-purple-900 font-semibold">{app.applicantEmail} • <span className="uppercase">{app.applicantRole}</span></p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                        app.status === 'Accepted'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : app.status === 'Interview'
                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                          : app.status === 'Rejected'
                          ? 'bg-rose-100 text-rose-800 border border-rose-300'
                          : 'bg-purple-100 text-purple-900 border border-purple-300'
                      }`}>
                        {app.status}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">{app.submittedAt}</span>
                    </div>
                  </div>

                  {/* Application content details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-2 bg-white p-4 rounded-2xl border border-purple-100">
                      <p className="font-bold text-slate-900 uppercase text-[10px] tracking-wider text-purple-800">
                        Why RJ / Motivation:
                      </p>
                      <p className="text-slate-700 font-medium leading-relaxed">{app.whyRJ}</p>
                    </div>

                    <div className="space-y-2 bg-white p-4 rounded-2xl border border-purple-100">
                      <p className="font-bold text-slate-900 uppercase text-[10px] tracking-wider text-purple-800">
                        Prior Experience:
                      </p>
                      <p className="text-slate-700 font-medium leading-relaxed">{app.experience}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs">
                    <div className="flex flex-wrap items-center gap-4 text-slate-700 font-semibold">
                      <span><strong>Languages:</strong> {app.languages}</span>
                      <span>•</span>
                      <span><strong>Skills:</strong> {app.communicationSkills}</span>
                      {app.audioSampleName && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 text-purple-800 bg-purple-100 px-2.5 py-1 rounded-lg font-bold">
                            <Volume2 className="w-3.5 h-3.5" />
                            Audio Tape: {app.audioSampleName}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Admin Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleUpdateHostAppStatus(app.id, 'Accepted', app.applicantEmail)}
                        disabled={app.status === 'Accepted'}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve & Promote RJ</span>
                      </button>

                      <button
                        onClick={() => handleUpdateHostAppStatus(app.id, 'Interview', app.applicantEmail)}
                        disabled={app.status === 'Interview'}
                        className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-extrabold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Shortlist Interview</span>
                      </button>

                      <button
                        onClick={() => handleUpdateHostAppStatus(app.id, 'Rejected', app.applicantEmail)}
                        disabled={app.status === 'Rejected'}
                        className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl transition flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 2: ADD ANNOUNCEMENT ==================== */}
      {activeSubTab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Form Side */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-100 space-y-6">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-purple-700" />
                <span>Post New Official College Announcement</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Add placement drives, hackathons, workshops, holidays, or cultural fest notices.
              </p>
            </div>

            <form onSubmit={handleAddAnnouncement} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Announcement Title *
                </label>
                <input
                  type="text"
                  value={ancTitle}
                  onChange={(e) => setAncTitle(e.target.value)}
                  placeholder="e.g. Amazon Web Services (AWS) Student Cloud Hackathon"
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Notice Category *
                  </label>
                  <select
                    value={ancCategory}
                    onChange={(e) => setAncCategory(e.target.value as AnnouncementItem['category'])}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  >
                    <option value="Placement Drive">Placement Drive</option>
                    <option value="Hackathon">Hackathon</option>
                    <option value="Workshop">Workshop</option>
                    <option value="Holiday">Holiday</option>
                    <option value="Cultural Fest">Cultural Fest</option>
                    <option value="Academic Alert">Academic Alert</option>
                    <option value="General">General</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Event Date(s)
                  </label>
                  <input
                    type="text"
                    value={ancDate}
                    onChange={(e) => setAncDate(e.target.value)}
                    placeholder="e.g. August 10 - August 12, 2026"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Timings
                  </label>
                  <input
                    type="text"
                    value={ancTime}
                    onChange={(e) => setAncTime(e.target.value)}
                    placeholder="e.g. 09:30 AM Onwards"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Venue / Campus Location
                  </label>
                  <input
                    type="text"
                    value={ancVenue}
                    onChange={(e) => setAncVenue(e.target.value)}
                    placeholder="e.g. Main Auditorium & Lab B"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Publishing Authority / Author
                  </label>
                  <input
                    type="text"
                    value={ancAuthor}
                    onChange={(e) => setAncAuthor(e.target.value)}
                    placeholder="e.g. Training & Placement Cell"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Highlight Badge Text
                  </label>
                  <input
                    type="text"
                    value={ancBadgeText}
                    onChange={(e) => setAncBadgeText(e.target.value)}
                    placeholder="e.g. Highest Package: 42 LPA"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Eligibility Criteria
                  </label>
                  <input
                    type="text"
                    value={ancEligibility}
                    onChange={(e) => setAncEligibility(e.target.value)}
                    placeholder="e.g. 7th & 8th Sem (Min 7.0 CGPA)"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Registration Deadline
                  </label>
                  <input
                    type="text"
                    value={ancDeadline}
                    onChange={(e) => setAncDeadline(e.target.value)}
                    placeholder="e.g. August 05, 2026 • 05:00 PM"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Full Announcement Description *
                </label>
                <textarea
                  value={ancContent}
                  onChange={(e) => setAncContent(e.target.value)}
                  placeholder="Enter detailed notice description including registration link, schedule, requirements..."
                  rows={4}
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-extrabold text-xs rounded-2xl shadow-lg flex items-center justify-center gap-2 transition"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Publish Announcement Now</span>
              </button>
            </form>
          </div>

          {/* List & Management Side */}
          <div className="lg:col-span-5 space-y-4">
            <h4 className="text-base font-extrabold text-slate-900 flex items-center justify-between">
              <span>Existing Announcements ({announcements.length})</span>
            </h4>

            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {announcements.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-white border border-purple-100 shadow-sm hover:shadow-md transition space-y-2 relative group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-purple-100 text-purple-900 border border-purple-200">
                      {item.category}
                    </span>

                    <button
                      onClick={() => handleDeleteAnnouncement(item.id, item.title)}
                      className="text-slate-400 hover:text-rose-600 p-1 rounded-lg transition"
                      title="Delete notice"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <h5 className="text-sm font-extrabold text-slate-900 leading-snug">{item.title}</h5>

                  <p className="text-[11px] text-slate-500 line-clamp-2">{item.content}</p>

                  <div className="flex items-center justify-between text-[10px] text-purple-900 font-bold pt-2 border-t border-purple-50">
                    <span>{item.date}</span>
                    <span>By {item.author}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 3: ADD / EDIT SCHEDULE ==================== */}
      {activeSubTab === 'schedule' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Schedule Form */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-100 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-purple-700" />
                  <span>{editingScheduleId ? 'Edit Radio Show Schedule Slot' : 'Add Radio Show Schedule Slot'}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Configure weekly radio programs, DJ sessions, talk shows, and special exam broadcasts.
                </p>
              </div>
              {editingScheduleId && (
                <button
                  type="button"
                  onClick={handleCancelEditSchedule}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <form onSubmit={handleAddSchedule} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Show Title *
                </label>
                <input
                  type="text"
                  value={schTitle}
                  onChange={(e) => setSchTitle(e.target.value)}
                  placeholder="e.g. Sunset Acoustic & Campus Confessions"
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Day of Week *
                  </label>
                  <select
                    value={schDay}
                    onChange={(e) => setSchDay(e.target.value as ScheduleItem['day'])}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  >
                    <option value="Monday">Monday</option>
                    <option value="Tuesday">Tuesday</option>
                    <option value="Wednesday">Wednesday</option>
                    <option value="Thursday">Thursday</option>
                    <option value="Friday">Friday</option>
                    <option value="Saturday">Saturday</option>
                    <option value="Sunday">Sunday</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Time Slot *
                  </label>
                  <input
                    type="text"
                    value={schTime}
                    onChange={(e) => setSchTime(e.target.value)}
                    placeholder="e.g. 04:30 PM - 06:00 PM"
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Host Name *
                  </label>
                  <input
                    type="text"
                    value={schHost}
                    onChange={(e) => setSchHost(e.target.value)}
                    placeholder="e.g. RJ Vikram & RJ Sneha"
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Host Role / Designation
                  </label>
                  <input
                    type="text"
                    value={schHostRole}
                    onChange={(e) => setSchHostRole(e.target.value)}
                    placeholder="e.g. Cultural Club Leaders / Final Year CSE"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Genre / Category
                  </label>
                  <select
                    value={schCategory}
                    onChange={(e) => setSchCategory(e.target.value as ScheduleItem['category'])}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  >
                    <option value="Campus News">Campus News</option>
                    <option value="Music">Music</option>
                    <option value="Tech & AI">Tech & AI</option>
                    <option value="Talk Show">Talk Show</option>
                    <option value="Exam Special">Exam Special</option>
                    <option value="Sports & Culture">Sports & Culture</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Department / Faculty
                  </label>
                  <input
                    type="text"
                    value={schDepartment}
                    onChange={(e) => setSchDepartment(e.target.value)}
                    placeholder="e.g. CSE / All Departments"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Studio Room Location
                </label>
                <input
                  type="text"
                  value={schRoom}
                  onChange={(e) => setSchRoom(e.target.value)}
                  placeholder="e.g. Studio A (Main Block)"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Show Description
                </label>
                <textarea
                  value={schDescription}
                  onChange={(e) => setSchDescription(e.target.value)}
                  placeholder="Brief synopsis of what listeners can expect in this show..."
                  rows={3}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-extrabold text-xs rounded-2xl shadow-lg flex items-center justify-center gap-2 transition"
              >
                {editingScheduleId ? <Edit3 className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
                <span>{editingScheduleId ? 'Update Schedule Slot' : 'Save Schedule Slot'}</span>
              </button>
            </form>
          </div>

          {/* Schedule List */}
          <div className="lg:col-span-5 space-y-4">
            <h4 className="text-base font-extrabold text-slate-900">
              Active Weekly Schedule ({schedules.length} Shows)
            </h4>

            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {schedules.map((sch) => (
                <div
                  key={sch.id}
                  className={`p-4 rounded-2xl bg-white border transition space-y-2 ${
                    editingScheduleId === sch.id
                      ? 'border-purple-600 ring-2 ring-purple-600/30 shadow-md'
                      : 'border-purple-100 shadow-sm hover:shadow-md'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-900">
                      {sch.day} • {sch.time}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleStartEditSchedule(sch)}
                        className="text-slate-400 hover:text-purple-700 p-1 transition"
                        title="Edit slot"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteSchedule(sch.id, sch.title)}
                        className="text-slate-400 hover:text-rose-600 p-1 transition"
                        title="Delete slot"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <h5 className="text-sm font-extrabold text-slate-900">{sch.title}</h5>
                  <p className="text-[11px] text-purple-900 font-bold">
                    Host: {sch.host} {sch.hostRole && `(${sch.hostRole})`}
                  </p>
                  {sch.description && (
                    <p className="text-[11px] text-slate-500 line-clamp-2">{sch.description}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 4: SONG REQUESTS ==================== */}
      {activeSubTab === 'requests' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-100 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-purple-100">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                <Music className="w-5 h-5 text-purple-700" />
                <span>View & Manage Student Song Requests</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Approve, queue, or mark song requests submitted by students across campus.
              </p>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2">
              {(['All', 'Pending', 'Playing', 'Completed'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setRequestFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                    requestFilter === st
                      ? 'bg-purple-700 text-white shadow-sm'
                      : 'bg-purple-50 text-purple-900 hover:bg-purple-100'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Requests Table / Cards */}
          {songRequests.filter((req) => requestFilter === 'All' || req.status === requestFilter).length === 0 ? (
            <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-purple-200 space-y-2">
              <Music className="w-10 h-10 text-purple-400 mx-auto" />
              <p className="text-base font-extrabold text-slate-800">
                No song requests yet. Be the first to request a song.
              </p>
              <p className="text-xs text-slate-500">
                Song requests submitted by students will appear here in real time.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {songRequests
                .filter((req) => requestFilter === 'All' || req.status === requestFilter)
                .map((req) => {
                  const likes = req.likesCount ?? req.upvotes ?? 0;
                  return (
                    <div
                      key={req.id}
                      className="p-5 rounded-2xl bg-white border border-purple-100 shadow-sm hover:shadow-md transition space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h5 className="text-base font-extrabold text-slate-900">{req.title}</h5>
                          <p className="text-xs font-bold text-purple-800">{req.artist}</p>
                        </div>

                        <span
                          className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            req.status === 'Playing'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : req.status === 'Completed'
                              ? 'bg-slate-100 text-slate-600'
                              : 'bg-amber-100 text-amber-800 border border-amber-300'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-purple-50/70 text-xs text-slate-700 space-y-1">
                        <p className="font-semibold">
                          Requested by: <strong className="text-slate-900">{req.requestedBy}</strong>{' '}
                          {req.department && `(${req.department})`}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Likes: <strong className="text-purple-900">👍 {likes} Likes</strong> • {req.timeRequested}
                        </p>
                        {req.dedicationMessage && (
                          <p className="text-[11px] text-slate-600 italic pt-1">"{req.dedicationMessage}"</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => {
                              setStreamSong({
                                title: req.title,
                                artist: req.artist || 'Requested Track',
                                duration: '03:30',
                              });
                              handleSongStatusChange(req.id, 'Playing');
                              addToast('success', `🎵 Played "${req.title}" live on air!`);
                            }}
                            className="px-3 py-1.5 bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center gap-1"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Play On Air Now</span>
                          </button>

                          <button
                            onClick={() => handleSongStatusChange(req.id, 'Playing')}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition"
                          >
                            Set 'Playing'
                          </button>

                          <button
                            onClick={() => handleSongStatusChange(req.id, 'Completed')}
                            className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-xl transition"
                          >
                            Set 'Completed'
                          </button>
                        </div>

                        <button
                          onClick={() => handleDeleteSongRequest(req.id)}
                          className="p-2 text-slate-400 hover:text-rose-600 transition"
                          title="Delete request"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 5: MANAGE PODCASTS ==================== */}
      {activeSubTab === 'podcasts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Podcast Form */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-100 space-y-6">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                <Podcast className="w-5 h-5 text-purple-700" />
                <span>Publish New Podcast Episode</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Upload or link recorded campus podcast shows, alumni series, and faculty interviews.
              </p>
            </div>

            <form onSubmit={handleAddPodcast} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Episode Title *
                </label>
                <input
                  type="text"
                  value={podTitle}
                  onChange={(e) => setPodTitle(e.target.value)}
                  placeholder="e.g. Ep. 15: AI Agents & Full-Stack Cloud Architecture"
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Podcast Series Name
                  </label>
                  <input
                    type="text"
                    value={podSeries}
                    onChange={(e) => setPodSeries(e.target.value)}
                    placeholder="e.g. TechWave Series"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Host / Guests *
                  </label>
                  <input
                    type="text"
                    value={podHost}
                    onChange={(e) => setPodHost(e.target.value)}
                    placeholder="e.g. Prof. S. Rao & Alumni Guests"
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Duration (e.g. 28:45)
                  </label>
                  <input
                    type="text"
                    value={podDuration}
                    onChange={(e) => setPodDuration(e.target.value)}
                    placeholder="e.g. 32:15"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={podCategory}
                    onChange={(e) => setPodCategory(e.target.value)}
                    placeholder="e.g. Engineering & Career"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-purple-600" />
                  <span>Audio File (MP3)</span>
                </label>
                <input
                  type="file"
                  accept="audio/*,.mp3"
                  onChange={(e) => setPodAudioFile(e.target.files?.[0] || null)}
                  className="w-full px-3 py-2 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold cursor-pointer file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-100 file:text-purple-800 hover:file:bg-purple-200"
                />
                {podAudioFile && (
                  <p className="mt-1 text-[11px] text-emerald-600 font-semibold">
                    Selected: {podAudioFile.name}
                  </p>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Episode Synopsis & Description
                </label>
                <textarea
                  value={podDescription}
                  onChange={(e) => setPodDescription(e.target.value)}
                  placeholder="In-depth summary of topics covered in this podcast episode..."
                  rows={3}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isUploadingPod}
                className="w-full py-3.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-extrabold text-xs rounded-2xl shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{isUploadingPod ? 'Uploading Podcast...' : 'Publish Podcast Episode'}</span>
              </button>
            </form>
          </div>

          {/* Podcasts List */}
          <div className="lg:col-span-5 space-y-4">
            <h4 className="text-base font-extrabold text-slate-900">
              Published Episodes ({podcasts.length})
            </h4>

            {podcasts.length === 0 ? (
              <div className="p-8 bg-white rounded-3xl border border-purple-100 shadow-sm text-center space-y-2">
                <Podcast className="w-8 h-8 text-purple-400 mx-auto" />
                <h5 className="text-sm font-extrabold text-slate-900">No Podcasts Available</h5>
                <p className="text-xs text-slate-500">
                  Publish your first campus podcast episode using the form on the left.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                {podcasts.map((pod) => (
                  <div
                    key={pod.id}
                    className="p-4 rounded-2xl bg-white border border-purple-100 shadow-sm hover:shadow-md transition space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-fuchsia-100 text-fuchsia-900">
                        {pod.series} • {pod.duration}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleOpenEditPodcast(pod)}
                          className="text-slate-400 hover:text-purple-600 p-1 transition"
                          title="Edit podcast"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeletePodcast(pod.id, pod.title)}
                          className="text-slate-400 hover:text-rose-600 p-1 transition"
                          title="Delete podcast"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <h5 className="text-sm font-extrabold text-slate-900">{pod.title}</h5>
                    <p className="text-[11px] text-slate-500 font-medium">By {pod.host}</p>
                    <p className="text-[11px] text-slate-600 line-clamp-2">{pod.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Podcast Modal */}
      {editingPodcast && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-purple-100 space-y-5 relative my-8">
            <button
              onClick={() => setEditingPodcast(null)}
              className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition"
            >
              <XCircle className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-100 text-purple-900 rounded-full text-xs font-bold">
                <Edit3 className="w-3.5 h-3.5 text-purple-700" />
                <span>Podcast Editor</span>
              </div>
              <h3 className="text-xl font-extrabold text-slate-900">Edit Podcast Episode</h3>
            </div>

            <form onSubmit={handleSaveEditPodcast} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Episode Title *
                </label>
                <input
                  type="text"
                  value={editPodTitle}
                  onChange={(e) => setEditPodTitle(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-purple-600" />
                  <span>Replace Audio File (MP3 Optional)</span>
                </label>
                <input
                  type="file"
                  accept="audio/*,.mp3"
                  onChange={(e) => setEditPodAudioFile(e.target.files?.[0] || null)}
                  className="w-full px-3 py-2 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold cursor-pointer file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-100 file:text-purple-800 hover:file:bg-purple-200"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Podcast Series
                  </label>
                  <input
                    type="text"
                    value={editPodSeries}
                    onChange={(e) => setEditPodSeries(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Host / Guests
                  </label>
                  <input
                    type="text"
                    value={editPodHost}
                    onChange={(e) => setEditPodHost(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Duration
                  </label>
                  <input
                    type="text"
                    value={editPodDuration}
                    onChange={(e) => setEditPodDuration(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={editPodCategory}
                    onChange={(e) => setEditPodCategory(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  value={editPodDescription}
                  onChange={(e) => setEditPodDescription(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isUploadingPod}
                className="w-full py-3.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-extrabold text-xs rounded-2xl shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{isUploadingPod ? 'Saving Changes...' : 'Save Podcast Changes'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Live Voice Announcement Modal Controller */}
      <LiveAnnouncementController
        user={user}
        addToast={addToast}
        isOpen={isLiveAnnouncementModalOpen}
        onClose={() => setIsLiveAnnouncementModalOpen(false)}
      />
    </div>
  );
};
