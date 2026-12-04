import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
const songTrack1 = '/song.mp3';
const songTrack2 = '/song1.mp3';
import { getCurrentSession } from '../services/authService';
import {
  subscribeBroadcastState,
  updateBroadcastStateInFirestore,
  uploadMp3ToStorageAndFirestore,
  subscribeFirestoreSongs,
  incrementReactionInFirestore,
  resetReactionsInFirestore,
  subscribeChatMessages,
  sendChatMessageToFirestore,
  deleteChatMessageFromFirestore,
  addAnnouncementToFirestore,
  addLiveAnnouncementToFirestore,
  subscribeRadioControlLiveAnnouncement,
  startLiveAnnouncementInRadioControl,
  endLiveAnnouncementInRadioControl,
} from '../services/firestoreService';

import {
  LIVE_STREAM_URL,
  isLiveStreamUrlConfigured,
} from '../config/radio';

const isHostOrAdmin = (): boolean => {
  const user = getCurrentSession();
  return user?.role === 'admin';
};

export interface TrackItem {
  id: string;
  title: string;
  artist: string;
  src: string;
  albumArt?: string;
  duration?: string;
  durationSeconds?: number;
  playlistName?: string;
  addedAt?: number;
}

export interface CurrentSong {
  id?: string;
  title: string;
  artist: string;
  albumArt?: string;
  duration: string;
  durationSeconds: number;
  progressSeconds: number;
  src?: string;
  startedAt?: number;
  pausedAtPosition?: number;
}

export interface ChatMessageItem {
  id: string;
  user: string;
  text: string;
  time: string;
  timestamp: number;
}

export interface ReactionsState {
  hearts: number;
  fire: number;
  claps: number;
}

export interface PlaylistFolder {
  id: string;
  name: string;
  description?: string;
  coverArt?: string;
}

export type RepeatMode = 'none' | 'one' | 'all';

export interface LiveAnnouncementState {
  isLive: boolean;
  isPaused: boolean;
  speakerName: string;
  speakerRole: string;
  title: string;
  startTime: number;
  announcementStartTime?: number;
  elapsedSeconds: number;
  wasSongPlayingBefore: boolean;
  announcementAudioUrl?: string;
}

export interface LiveAnnouncementHistoryItem {
  id: string;
  speakerName: string;
  speakerRole: string;
  title: string;
  date: string;
  time: string;
  duration: string;
  durationSeconds: number;
  timestamp: number;
}

export interface RadioStreamState {
  streamUrl: string;
  isLiveStreamActive: boolean;
  isPlaying: boolean;
  volume: number;
  isMuted: boolean;
  playlist: TrackItem[];
  playlists: PlaylistFolder[];
  activePlaylistName: string;
  currentTrackIndex: number;
  currentSong: CurrentSong | null;
  repeatMode: RepeatMode;
  isShuffle: boolean;
  seekTimeTarget: number | null; // Used for broadcasting manual seek commands
  chatMessages: ChatMessageItem[];
  reactions: ReactionsState;
  userReactedMap: Record<string, string[]>;
  liveAnnouncement: LiveAnnouncementState;
  announcementHistory: LiveAnnouncementHistoryItem[];
  isAnnouncementAudioPlaying?: boolean;
}

interface RadioStreamContextType extends RadioStreamState {
  // Broadcaster / Player actions
  setStreamUrl: (url: string) => Promise<void>;
  startStream: (song?: Partial<TrackItem>) => void;
  stopStream: () => void;
  playSong: (index?: number) => void;
  pauseSong: () => void;
  skipNext: () => void;
  skipPrevious: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  seekTo: (seconds: number) => void;
  clearSeekTarget: () => void;
  setVolume: (volume: number) => void;
  setIsMuted: (isMuted: boolean) => void;

  // Live Voice Announcement System Actions
  startAnnouncement: (speakerName: string, speakerRole: string, title?: string, announcementAudioUrl?: string) => { success: boolean; message: string };
  pauseAnnouncement: () => void;
  resumeAnnouncement: () => void;
  endAnnouncement: () => void;
  updateAnnouncementTimer: (seconds: number) => void;
  deleteAnnouncementHistoryItem: (id: string) => void;

  // Track & Playlist library management (Admins / Radio Hosts)
  uploadMp3Track: (
    file: File,
    metadata: { title: string; artist: string; albumArt?: string; playlistName?: string }
  ) => Promise<TrackItem>;
  addTrackToPlaylist: (track: Omit<TrackItem, 'id' | 'addedAt'>) => void;
  removeTrackFromPlaylist: (trackId: string) => void;
  updateTrackInfo: (trackId: string, info: Partial<TrackItem>) => void;
  createPlaylistFolder: (name: string, description?: string) => void;
  deletePlaylistFolder: (id: string) => void;
  setActivePlaylistFilter: (name: string) => void;

  // Interactivity & Chat
  setStreamSong: (song: Partial<TrackItem> | null) => void;
  updateProgress: (progressSeconds: number, durationSeconds?: number) => void;
  sendChatMessage: (userName: string, text: string) => void;
  deleteChatMessage: (msgId: string) => void;
  addReaction: (type: 'hearts' | 'fire' | 'claps', userKey: string) => { success: boolean; message: string };
  resetReactions: () => void;
}

const STORAGE_KEY = 'eduvibe_radio_stream_state_v4';
const CHANNEL_NAME = 'eduvibe_radio_stream_sync_v4';

export const DEFAULT_PLAYLIST: TrackItem[] = [
  {
    id: 'track-1',
    title: 'Campus Beats Vol 1',
    artist: 'EduVibe Studio Band',
    src: songTrack1,
    albumArt: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80',
    duration: '04:15',
    durationSeconds: 255,
    playlistName: 'Main Campus Hits',
    addedAt: Date.now() - 100000,
  },
  {
    id: 'track-2',
    title: 'Chill Vibes & Lo-Fi Mix',
    artist: 'RJ Alex & Campus Crew',
    src: songTrack2,
    albumArt: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400&q=80',
    duration: '04:50',
    durationSeconds: 290,
    playlistName: 'Main Campus Hits',
    addedAt: Date.now() - 50000,
  },
];

export const DEFAULT_FOLDERS: PlaylistFolder[] = [
  { id: 'folder-all', name: 'All Songs', description: 'Complete library of campus tracks' },
  { id: 'folder-main', name: 'Main Campus Hits', description: 'Top trending tunes around campus' },
  { id: 'folder-lofi', name: 'Exam Focus & Lo-Fi', description: 'Calm background instrumentals' },
];

export const DEFAULT_ANNOUNCEMENT_HISTORY: LiveAnnouncementHistoryItem[] = [
  {
    id: 'ann_hist_1',
    speakerName: 'Station Admin',
    speakerRole: 'Chief Administrator',
    title: 'Emergency Campus Weather & Library Schedule Update',
    date: 'Jul 28, 2026',
    time: '10:30 AM',
    duration: '01:15',
    durationSeconds: 75,
    timestamp: Date.now() - 86400000,
  },
  {
    id: 'ann_hist_2',
    speakerName: 'Ananya Verma',
    speakerRole: 'Radio Host (Morning RJ)',
    title: 'Annual Hackathon Registration Deadline Extended',
    date: 'Jul 27, 2026',
    time: '02:15 PM',
    duration: '00:48',
    durationSeconds: 48,
    timestamp: Date.now() - 172800000,
  },
];

const resolveAudioUrl = (url?: string | null): string => {
  if (!url || typeof url !== 'string') return songTrack1;
  const trimmed = url.trim();
  if (!trimmed) return songTrack1;

  const lower = trimmed.toLowerCase();

  if (lower.includes('song1')) {
    return songTrack2;
  }

  if (lower.includes('song') || lower.includes('/src/assets/')) {
    return songTrack1;
  }

  return trimmed;
};

const initialRadioState: RadioStreamState = {
  streamUrl:'',
  isLiveStreamActive: true,
  isPlaying: false,
  volume: 85,
  isMuted: false,
  playlist: DEFAULT_PLAYLIST,
  playlists: DEFAULT_FOLDERS,
  activePlaylistName: 'All Songs',
  currentTrackIndex: 0,
  currentSong: {
    id: DEFAULT_PLAYLIST[0].id,
    title: DEFAULT_PLAYLIST[0].title,
    artist: DEFAULT_PLAYLIST[0].artist,
    albumArt: DEFAULT_PLAYLIST[0].albumArt,
    duration: DEFAULT_PLAYLIST[0].duration || '04:15',
    durationSeconds: DEFAULT_PLAYLIST[0].durationSeconds || 255,
    progressSeconds: 0,
    src: DEFAULT_PLAYLIST[0].src,
  },
  repeatMode: 'none',
  isShuffle: false,
  seekTimeTarget: null,
  chatMessages: [],
  reactions: { hearts: 0, fire: 0, claps: 0 },
  userReactedMap: {},
  liveAnnouncement: {
    isLive: false,
    isPaused: false,
    speakerName: '',
    speakerRole: '',
    title: '',
    startTime: 0,
    elapsedSeconds: 0,
    wasSongPlayingBefore: false,
  },
  announcementHistory: DEFAULT_ANNOUNCEMENT_HISTORY,
  isAnnouncementAudioPlaying: false,
};

const RadioStreamContext = createContext<RadioStreamContextType | undefined>(undefined);

// Helper to parse "3:45" to seconds
function parseDurationToSeconds(durStr?: string): number {
  if (!durStr) return 210;
  const parts = durStr.split(':').map((p) => parseInt(p.trim(), 10));
  if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
    return parts[0] * 60 + parts[1];
  }
  return 210;
}

export const RadioStreamProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<RadioStreamState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const restoredPlaylist = Array.isArray(parsed.playlist) && parsed.playlist.filter((t: any) => Boolean(t.src)).length > 0
          ? parsed.playlist.map((t: any) => ({ ...t, src: resolveAudioUrl(t.src) }))
          : DEFAULT_PLAYLIST;

        const restoredCurrentSong = parsed.currentSong && parsed.currentSong.src
          ? { ...parsed.currentSong, src: resolveAudioUrl(parsed.currentSong.src) }
          : initialRadioState.currentSong;

        return {
          streamUrl: resolveAudioUrl(parsed.streamUrl ||''),
          isLiveStreamActive: parsed.isLiveStreamActive ?? true,
          isPlaying: parsed.isPlaying ?? false,
          playlist: restoredPlaylist,
          playlists: Array.isArray(parsed.playlists) && parsed.playlists.length > 0 ? parsed.playlists : DEFAULT_FOLDERS,
          activePlaylistName: parsed.activePlaylistName || 'All Songs',
          currentTrackIndex: typeof parsed.currentTrackIndex === 'number' ? parsed.currentTrackIndex : 0,
          currentSong: restoredCurrentSong,
          repeatMode: parsed.repeatMode || 'none',
          isShuffle: parsed.isShuffle ?? false,
          seekTimeTarget: null,
          chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : [],
          reactions: parsed.reactions ?? { hearts: 0, fire: 0, claps: 0 },
          userReactedMap: parsed.userReactedMap ?? {},
          liveAnnouncement: parsed.liveAnnouncement || initialRadioState.liveAnnouncement,
          announcementHistory: Array.isArray(parsed.announcementHistory) ? parsed.announcementHistory : DEFAULT_ANNOUNCEMENT_HISTORY,
        };
      }
    } catch (e) {
      console.error('Error loading radio stream state:', e);
    }
    return initialRadioState;
  });

// Helper to safely sanitize object for JSON serialization (removing DOM nodes, functions, circular refs, and blob URLs)
const isDomOrNonPlainObject = (obj: any): boolean => {
  if (!obj || typeof obj !== 'object') return false;
  if (typeof obj.nodeType === 'number') return true;
  if (typeof obj.play === 'function' && 'currentTime' in obj) return true;
  if (obj.constructor && typeof obj.constructor.name === 'string') {
    const cName = obj.constructor.name;
    if (
      cName.includes('Audio') ||
      cName.includes('Media') ||
      cName.includes('Element') ||
      cName.includes('Node') ||
      cName.includes('Event') ||
      cName.includes('Fiber') ||
      cName.includes('Window') ||
      cName.includes('Synthetic')
    ) {
      return true;
    }
  }
  if (typeof window !== 'undefined') {
    if (
      (typeof HTMLElement !== 'undefined' && obj instanceof HTMLElement) ||
      (typeof Event !== 'undefined' && obj instanceof Event) ||
      (typeof Node !== 'undefined' && obj instanceof Node)
    ) {
      return true;
    }
  }
  return false;
};

const sanitizeForJson = (obj: any, seen = new WeakSet()): any => {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') {
    if (typeof obj === 'function' || typeof obj === 'symbol') return undefined;
    if (typeof obj === 'string' && obj.startsWith('blob:')) {
      return '';
    }
    return obj;
  }
  if (isDomOrNonPlainObject(obj)) {
    return undefined;
  }
  if ('current' in obj && (obj.current === null || isDomOrNonPlainObject(obj.current))) {
    return undefined;
  }
  if (seen.has(obj)) {
    return undefined;
  }
  seen.add(obj);

  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeForJson(item, seen)).filter((item) => item !== undefined);
  }

  const cleanObj: Record<string, any> = {};
  for (const key of Object.keys(obj)) {
    if (key.startsWith('__react') || key.startsWith('_react')) continue;
    const val = sanitizeForJson(obj[key], seen);
    if (val !== undefined) {
      cleanObj[key] = val;
    }
  }
  return cleanObj;
};

  // Save to localStorage & broadcast
  const updateAndBroadcast = useCallback((newState: RadioStreamState) => {
    setState(newState);
    try {
      // Don't save transient seekTimeTarget to localStorage
      const { seekTimeTarget, ...toSave } = newState;
      const cleanToSave = sanitizeForJson(toSave);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanToSave));
      } catch (quotaErr) {
        console.warn('LocalStorage quota exceeded, saving lightweight state fallback...', quotaErr);
        // Strip out large data URLs or trim heavy fields
        const sanitizedPlaylist = (cleanToSave.playlist || []).map((track: any) => {
          if (track.src && track.src.length > 2000) {
            return { ...track, src: '' };
          }
          return track;
        });
        const sanitizedCurrentSong =
          cleanToSave.currentSong && cleanToSave.currentSong.src && cleanToSave.currentSong.src.length > 2000
            ? { ...cleanToSave.currentSong, src: '' }
            : cleanToSave.currentSong;

        const lightweightToSave = {
          ...cleanToSave,
          playlist: sanitizedPlaylist,
          currentSong: sanitizedCurrentSong,
          chatMessages: (cleanToSave.chatMessages || []).slice(-15),
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(lightweightToSave));
        } catch (ignored) {
          // Ignore further storage errors if quota is completely exhausted
        }
      }

      const bc = new BroadcastChannel(CHANNEL_NAME);
      bc.postMessage(cleanToSave);
      bc.close();
    } catch (e) {
      console.warn('Error syncing radio stream state:', e);
    }
  }, []);

  // Listen for BroadcastChannel & storage sync from other tabs/windows
  useEffect(() => {
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = (event) => {
        if (event.data && typeof event.data === 'object') {
          setState(event.data);
        }
      };
    } catch {}

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          setState((prev) => ({
            ...prev,
            ...parsed,
            volume: prev.volume, // retain local client volume preference
            isMuted: prev.isMuted, // retain local client mute preference
          }));
        } catch {}
      }
    };

    window.addEventListener('storage', handleStorageChange);

    // Fast sync fallback interval to catch state changes across tabs instantly
    const interval = setInterval(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);

          if (parsed.isLiveStreamActive) {
            return;
          }
            setState((prev) => {
             if (
               prev.isPlaying !== parsed.isPlaying ||
               prev.isLiveStreamActive !== parsed.isLiveStreamActive ||
               prev.currentSong?.id !== parsed.currentSong?.id ||
               prev.liveAnnouncement?.isLive !== parsed.liveAnnouncement?.isLive ||
               prev.liveAnnouncement?.isPaused !== parsed.liveAnnouncement?.isPaused ||
               prev.currentTrackIndex !== parsed.currentTrackIndex
                ) {
              return {
                ...prev,
                ...parsed,
                volume: prev.volume,
                isMuted: prev.isMuted,
              };
            }
            return prev;
          });
        }
      } catch {}
    }, 1000);

    return () => {
      if (bc) bc.close();
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(interval);
    };
  }, []);

  // Subscribe to real-time Firestore Broadcast State & Synchronize playback for all listeners
  useEffect(() => {
    const unsubscribe = subscribeBroadcastState((broadcastData) => {
      if (!broadcastData) return;

      const broadcastStatus = broadcastData.broadcastStatus || (broadcastData.isLiveStreamActive ? 'LIVE' : 'OFFLINE');
      const isLive = broadcastStatus === 'LIVE';
      const isPlaying = isLive ? (broadcastData.isPlaying ?? true) : false;

      let parsedStartTime: number | undefined = undefined;
      if (typeof broadcastData.songStartTime === 'number') {
        parsedStartTime = broadcastData.songStartTime;
      } else if (typeof broadcastData.songStartTime === 'string') {
        const val = Number(broadcastData.songStartTime);
        if (Number.isFinite(val) && val > 0) parsedStartTime = val;
      } else if (broadcastData.songStartTime?.toMillis) {
        parsedStartTime = broadcastData.songStartTime.toMillis();
      } else if (broadcastData.songStartTime?.seconds) {
        parsedStartTime = broadcastData.songStartTime.seconds * 1000;
      }

      setState((prev) => {
        const songStartTimeMs = parsedStartTime ?? prev.currentSong?.startedAt ?? 0;
        const elapsedSeconds = isPlaying ? Math.max(0, (Date.now() - songStartTimeMs) / 1000) : 0;
        let updatedSong: CurrentSong | null = null;

        if (isLive && (broadcastData.currentSong || broadcastData.currentSongUrl)) {
          const rawSong = broadcastData.currentSong || {};
          const durSec = rawSong.durationSeconds || parseDurationToSeconds(rawSong.duration);
          const songSrc = resolveAudioUrl(broadcastData.currentSongUrl || rawSong.src || broadcastData.streamUrl);

          const isSameSong = prev.currentSong && (
            (rawSong.id && prev.currentSong.id === rawSong.id) ||
            (songSrc && prev.currentSong.src === songSrc)
          );

          if (isSameSong && prev.currentSong) {
            updatedSong = {
              ...prev.currentSong,
              title: rawSong.title || prev.currentSong.title,
              artist: rawSong.artist || prev.currentSong.artist,
              albumArt: rawSong.albumArt || prev.currentSong.albumArt,
              duration: rawSong.duration || prev.currentSong.duration,
              durationSeconds: durSec || prev.currentSong.durationSeconds,
              src: songSrc || prev.currentSong.src,
              startedAt: songStartTimeMs,
              progressSeconds: elapsedSeconds,
            };
          } else {
            updatedSong = {
              id: rawSong.id || `track-${songStartTimeMs}`,
              title: rawSong.title || 'Live Campus Broadcast',
              artist: rawSong.artist || 'Station Admin',
              albumArt: rawSong.albumArt || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80',
              duration: rawSong.duration || '03:45',
              durationSeconds: durSec,
              progressSeconds: elapsedSeconds,
              src: songSrc,
              startedAt: songStartTimeMs,
              pausedAtPosition: 0,
            };
          }
        }

        const nextPlaylist = Array.isArray(broadcastData.playlist) && broadcastData.playlist.length > 0
          ? broadcastData.playlist.map((t: any) => ({ ...t, src: resolveAudioUrl(t.src) }))
          : prev.playlist;

        const songChanged = Boolean(
          updatedSong && prev.currentSong &&
          (updatedSong.id !== prev.currentSong.id || updatedSong.src !== prev.currentSong.src)
        );

        const rawAnnouncement = broadcastData.liveAnnouncement;
        let nextLiveAnnouncement = prev.liveAnnouncement;
        if (rawAnnouncement) {
          const annStartTime = Number(rawAnnouncement.announcementStartTime || rawAnnouncement.startTime || Date.now());
          nextLiveAnnouncement = {
            isLive: Boolean(rawAnnouncement.isLive),
            isPaused: Boolean(rawAnnouncement.isPaused),
            speakerName: String(rawAnnouncement.speakerName || ''),
            speakerRole: String(rawAnnouncement.speakerRole || ''),
            title: String(rawAnnouncement.title || ''),
            startTime: annStartTime,
            announcementStartTime: annStartTime,
            elapsedSeconds: Number(rawAnnouncement.elapsedSeconds || 0),
            wasSongPlayingBefore: Boolean(rawAnnouncement.wasSongPlayingBefore),
            announcementAudioUrl: String(rawAnnouncement.announcementAudioUrl || ''),
          };
        } else if (broadcastData.hasOwnProperty('liveAnnouncement') && rawAnnouncement === null) {
          nextLiveAnnouncement = {
            isLive: false,
            isPaused: false,
            speakerName: '',
            speakerRole: '',
            title: '',
            startTime: 0,
            announcementStartTime: 0,
            elapsedSeconds: 0,
            wasSongPlayingBefore: false,
            announcementAudioUrl: '',
          };
        }

        const activeListenerCount = typeof broadcastData.listenerCount === 'number'
          ? broadcastData.listenerCount
          : prev.listenerCount;

        return {
          ...prev,
          isLiveStreamActive: isLive,
          isPlaying: isPlaying,
          currentSong: updatedSong || (isLive ? prev.currentSong : null),
          streamUrl: resolveAudioUrl(updatedSong?.src || broadcastData.currentSongUrl || broadcastData.streamUrl || prev.streamUrl),
          playlist: nextPlaylist,
          reactions: broadcastData.reactions ?? prev.reactions ?? { hearts: 0, fire: 0, claps: 0 },
          listenerCount: activeListenerCount,
          liveAnnouncement: nextLiveAnnouncement,
          seekTimeTarget: prev.seekTimeTarget,
        };
      });
    });

    const unsubSongs = subscribeFirestoreSongs((firestoreSongs) => {
      if (firestoreSongs && firestoreSongs.length > 0) {
        setState((prev) => {
          const validSongs: TrackItem[] = firestoreSongs
            .map((fs) => ({
              id: fs.id,
              title: fs.title,
              artist: fs.artist,
              src: resolveAudioUrl(fs.src),
              albumArt: fs.albumArt || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80',
              duration: fs.duration || '03:45',
              durationSeconds: fs.durationSeconds || parseDurationToSeconds(fs.duration),
              playlistName: fs.playlistName || 'Main Campus Hits',
              addedAt: fs.uploadedAt?.toMillis ? fs.uploadedAt.toMillis() : Date.now(),
            }))
            .filter((s) => Boolean(s.src));

          if (validSongs.length === 0) return prev;

          const existingIds = new Set(validSongs.map((s) => s.id));
          const combinedPlaylist = [...validSongs, ...DEFAULT_PLAYLIST.filter((d) => !existingIds.has(d.id))];

          let nextSong = prev.currentSong;
          if (!nextSong || !nextSong.src) {
            const first = combinedPlaylist[0];
            nextSong = {
              id: first.id,
              title: first.title,
              artist: first.artist,
              albumArt: first.albumArt,
              duration: first.duration || '03:45',
              durationSeconds: first.durationSeconds || 225,
              progressSeconds: 0,
              src: first.src,
            };
          }

          return {
            ...prev,
            playlist: combinedPlaylist,
            currentSong: nextSong,
            streamUrl: nextSong?.src || combinedPlaylist[0]?.src || prev.streamUrl,
          };
        });
      }
    });

    return () => {
      unsubscribe();
      unsubSongs();
    };
  }, []);

  // Real-time Firestore Live Announcement Radio Control ('radioControl/liveAnnouncement')
  useEffect(() => {
    const unsubRadioControl = subscribeRadioControlLiveAnnouncement((data) => {
      if (!data) return;
      if (data.active) {
        let startedAtMs = Date.now();
        if (typeof data.startedAt === 'number') {
          startedAtMs = data.startedAt;
        } else if (data.startedAt?.toMillis) {
          startedAtMs = data.startedAt.toMillis();
        } else if (data.startedAt?.seconds) {
          startedAtMs = data.startedAt.seconds * 1000;
        } else if (data.startedAt) {
          const parsed = new Date(data.startedAt).getTime();
          if (!isNaN(parsed)) startedAtMs = parsed;
        }

        const elapsed = Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000));

        setState((prev) => {
          if (prev.liveAnnouncement.isLive && prev.liveAnnouncement.speakerName === data.hostName) {
            return prev;
          }
          return {
            ...prev,
            isPlaying: false,
            liveAnnouncement: {
              isLive: true,
              isPaused: false,
              speakerName: data.hostName || 'Radio Host',
              speakerRole: 'Radio Host / RJ',
              title: 'Live Voice Announcement',
              startTime: startedAtMs,
              announcementStartTime: startedAtMs,
              elapsedSeconds: elapsed,
              wasSongPlayingBefore: prev.isPlaying,
              announcementAudioUrl: '',
            },
          };
        });
      } else {
        setState((prev) => {
          if (!prev.liveAnnouncement.isLive) return prev;
          return {
            ...prev,
            isPlaying: prev.liveAnnouncement.wasSongPlayingBefore ? true : prev.isPlaying,
            liveAnnouncement: {
              isLive: false,
              isPaused: false,
              speakerName: '',
              speakerRole: '',
              title: '',
              startTime: 0,
              elapsedSeconds: 0,
              wasSongPlayingBefore: false,
              announcementAudioUrl: '',
            },
          };
        });
      }
    });

    return () => unsubRadioControl();
  }, []);

  // Real-time Firestore Chat Synchronization for all connected users (Admin, Student, Faculty)
  useEffect(() => {
    const unsubscribeChat = subscribeChatMessages((messages) => {
      setState((prev) => ({
        ...prev,
        chatMessages: messages,
      }));
    });
    return () => unsubscribeChat();
  }, []);

  // Track processed announcement IDs for audio playback
  const processedAnnouncementIdsRef = useRef<Set<string>>(new Set());

  const setStreamUrl = useCallback(
    async (url: string) => {
      const cleanUrl = url.trim();
      setState((prev) => {
        const newState: RadioStreamState = {
          ...prev,
          streamUrl: cleanUrl,
          currentSong: prev.currentSong
            ? { ...prev.currentSong, src: cleanUrl }
            : {
                id: 'live-stream-track',
                title: 'Campus Beats Live Audio Stream',
                artist: 'EduVibe Radio 98.5 FM',
                albumArt: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80',
                duration: 'LIVE',
                durationSeconds: 0,
                progressSeconds: 0,
                src: cleanUrl,
              },
        };
        updateAndBroadcast(newState);
        return newState;
      });

      if (isHostOrAdmin()) {
        await updateBroadcastStateInFirestore({
          streamUrl: cleanUrl,
          isLiveStreamActive: true,
          broadcastStatus: 'LIVE',
        });
      }
    },
    [updateAndBroadcast]
  );

  // Broadcaster actions
  const setVolume = useCallback((volume: number) => {
    setState((prev) => {
      const newState = { ...prev, volume };
      updateAndBroadcast(newState);
      return newState;
    });
  }, [updateAndBroadcast]);

  const setIsMuted = useCallback((isMuted: boolean) => {
    setState((prev) => {
      const newState = { ...prev, isMuted };
      updateAndBroadcast(newState);
      return newState;
    });
  }, [updateAndBroadcast]);

  const playSong = useCallback(
    (index?: number) => {
      setState((prev) => {
        const now = Date.now();
        const playlistToUse = prev.playlist.length > 0 ? prev.playlist : DEFAULT_PLAYLIST;
        if (playlistToUse.length === 0) return prev;

        let targetIdx = typeof index === 'number' ? index : prev.currentTrackIndex;
        if (typeof index !== 'number' && prev.currentSong) {
          const foundIdx = playlistToUse.findIndex(
            (t) => t.id === prev.currentSong?.id || (t.src && t.src === prev.currentSong?.src)
          );
          if (foundIdx !== -1) {
            targetIdx = foundIdx;
          }
        }

        const safeIdx = Math.max(0, Math.min(targetIdx, playlistToUse.length - 1));
        const track = playlistToUse[safeIdx];
        if (!track) return prev;

        const isSameSong = prev.currentSong?.id === track.id && typeof index !== 'number';
        const startPos = isSameSong ? (prev.currentSong?.progressSeconds || 0) : 0;
        const actualSongStartTime = isSameSong ? (now - startPos * 1000) : now;

        const currentSongData = {
          id: track.id,
          title: track.title,
          artist: track.artist,
          albumArt: track.albumArt,
          duration: track.duration || '03:30',
          durationSeconds: track.durationSeconds || parseDurationToSeconds(track.duration),
          progressSeconds: startPos,
          src: track.src,
          startedAt: actualSongStartTime,
          pausedAtPosition: startPos,
        };

        const newState: RadioStreamState = {
          ...prev,
          streamUrl: track.src,
          isLiveStreamActive: false,
          isPlaying: true,
          currentTrackIndex: safeIdx,
          currentSong: currentSongData,
        };
        updateAndBroadcast(newState);
        return newState;
      });
    },
    [updateAndBroadcast]
  );

  const pauseSong = useCallback(() => {
    setState((prev) => {
      const now = Date.now();
      let currentPos = prev.currentSong?.progressSeconds || 0;
      if (prev.currentSong?.startedAt) {
        currentPos = (now - prev.currentSong.startedAt) / 1000 + (prev.currentSong.pausedAtPosition || 0);
      }
      const newState: RadioStreamState = {
        ...prev,
        isPlaying: false,
        currentSong: prev.currentSong
          ? {
              ...prev.currentSong,
              progressSeconds: currentPos,
              pausedAtPosition: currentPos,
              startedAt: undefined,
            }
          : null,
      };
      updateAndBroadcast(newState);
      if (isHostOrAdmin()) {
        updateBroadcastStateInFirestore({
          isPlaying: false,
        });
      }
      return newState;
    });
  }, [updateAndBroadcast]);

  const skipNext = useCallback(() => {
    setState((prev) => {
      const now = Date.now();
      const playlistToUse = prev.playlist.length > 0 ? prev.playlist : DEFAULT_PLAYLIST;
      if (playlistToUse.length === 0) return prev;

      let currentIdx = prev.currentTrackIndex;
      if (prev.currentSong) {
        const foundIdx = playlistToUse.findIndex(
          (t) => t.id === prev.currentSong?.id || (t.src && t.src === prev.currentSong?.src)
        );
        if (foundIdx !== -1) {
          currentIdx = foundIdx;
        }
      }

      let nextIdx = currentIdx + 1;
      if (prev.isShuffle) {
        nextIdx = Math.floor(Math.random() * playlistToUse.length);
      } else if (nextIdx >= playlistToUse.length) {
        nextIdx = 0;
      }

      const track = playlistToUse[nextIdx];
      if (!track) return prev;

      const newState: RadioStreamState = {
        ...prev,
        streamUrl: track.src,
        isLiveStreamActive: true,
        isPlaying: true,
        currentTrackIndex: nextIdx,
        currentSong: {
          id: track.id,
          title: track.title,
          artist: track.artist,
          albumArt: track.albumArt,
          duration: track.duration || '03:30',
          durationSeconds: track.durationSeconds || parseDurationToSeconds(track.duration),
          progressSeconds: 0,
          src: track.src,
          startedAt: now,
          pausedAtPosition: 0,
        },
      };
      updateAndBroadcast(newState);
      if (isHostOrAdmin()) {
        updateBroadcastStateInFirestore({
          broadcastStatus: 'LIVE',
          isLiveStreamActive: true,
          isPlaying: true,
          currentTrackIndex: nextIdx,
          currentSong: {
            id: track.id,
            title: track.title,
            artist: track.artist,
            albumArt: track.albumArt,
            duration: track.duration || '03:30',
            durationSeconds: track.durationSeconds || parseDurationToSeconds(track.duration),
            src: track.src,
          },
          currentSongUrl: track.src,
          songStartTime: now,
          playlist: playlistToUse,
          streamUrl: track.src,
        });
      }
      return newState;
    });
  }, [updateAndBroadcast]);

  const skipPrevious = useCallback(() => {
    setState((prev) => {
      const now = Date.now();
      const playlistToUse = prev.playlist.length > 0 ? prev.playlist : DEFAULT_PLAYLIST;
      if (playlistToUse.length === 0) return prev;

      let currentIdx = prev.currentTrackIndex;
      if (prev.currentSong) {
        const foundIdx = playlistToUse.findIndex(
          (t) => t.id === prev.currentSong?.id || (t.src && t.src === prev.currentSong?.src)
        );
        if (foundIdx !== -1) {
          currentIdx = foundIdx;
        }
      }

      let prevIdx = currentIdx - 1;
      if (prevIdx < 0) {
        prevIdx = playlistToUse.length - 1;
      }

      const track = playlistToUse[prevIdx];
      if (!track) return prev;

      const newState: RadioStreamState = {
        ...prev,
        streamUrl: track.src,
        isLiveStreamActive: true,
        isPlaying: true,
        currentTrackIndex: prevIdx,
        currentSong: {
          id: track.id,
          title: track.title,
          artist: track.artist,
          albumArt: track.albumArt,
          duration: track.duration || '03:30',
          durationSeconds: track.durationSeconds || parseDurationToSeconds(track.duration),
          progressSeconds: 0,
          src: track.src,
          startedAt: now,
          pausedAtPosition: 0,
        },
      };
      updateAndBroadcast(newState);
      if (isHostOrAdmin()) {
        updateBroadcastStateInFirestore({
          broadcastStatus: 'LIVE',
          isLiveStreamActive: true,
          isPlaying: true,
          currentTrackIndex: prevIdx,
          currentSong: {
            id: track.id,
            title: track.title,
            artist: track.artist,
            albumArt: track.albumArt,
            duration: track.duration || '03:30',
            durationSeconds: track.durationSeconds || parseDurationToSeconds(track.duration),
            src: track.src,
          },
          currentSongUrl: track.src,
          songStartTime: now,
          playlist: playlistToUse,
          streamUrl: track.src,
        });
      }
      return newState;
    });
  }, [updateAndBroadcast]);

  const toggleShuffle = useCallback(() => {
    setState((prev) => {
      const newState: RadioStreamState = {
        ...prev,
        isShuffle: !prev.isShuffle,
      };
      updateAndBroadcast(newState);
      return newState;
    });
  }, [updateAndBroadcast]);

  const toggleRepeat = useCallback(() => {
    setState((prev) => {
      const modes: RepeatMode[] = ['none', 'one', 'all'];
      const currentIdx = modes.indexOf(prev.repeatMode);
      const nextMode = modes[(currentIdx + 1) % modes.length];
      const newState: RadioStreamState = {
        ...prev,
        repeatMode: nextMode,
      };
      updateAndBroadcast(newState);
      return newState;
    });
  }, [updateAndBroadcast]);

  const seekTo = useCallback((seconds: number) => {
    setState((prev) => {
      if (!prev.currentSong) return prev;
      const now = Date.now();
      const newSongStartTime = now - Math.max(0, seconds) * 1000;
      const newState: RadioStreamState = {
        ...prev,
        seekTimeTarget: seconds,
        currentSong: {
          ...prev.currentSong,
          progressSeconds: seconds,
          startedAt: prev.isPlaying ? newSongStartTime : undefined,
          pausedAtPosition: 0,
        },
      };
      updateAndBroadcast(newState);
      if (isHostOrAdmin()) {
        updateBroadcastStateInFirestore({
          songStartTime: newSongStartTime,
        });
      }
      return newState;
    });
  }, [updateAndBroadcast]);

  const clearSeekTarget = useCallback(() => {
    setState((prev) => ({ ...prev, seekTimeTarget: null }));
  }, []);

  const startStream = useCallback(
    (songData?: Partial<TrackItem>) => {
      const now = Date.now();
      setState((prev) => {
        let song = prev.currentSong;
        if (songData && songData.title) {
          const durSec = parseDurationToSeconds(songData.duration);
          song = {
            id: songData.id || `track-${Date.now()}`,
            title: songData.title,
            artist: songData.artist || 'Campus Artist',
            duration: songData.duration || '03:30',
            durationSeconds: durSec,
            progressSeconds: 0,
            albumArt: songData.albumArt,
            src: songData.src || prev.streamUrl || prev.playlist[0]?.src || '',
          };
        } else if (!song || !song.src) {
          const defaultTrack = prev.playlist[0];
          if (defaultTrack) {
            song = {
              id: defaultTrack.id,
              title: defaultTrack.title,
              artist: defaultTrack.artist,
              duration: defaultTrack.duration || '03:30',
              durationSeconds: defaultTrack.durationSeconds || 210,
              progressSeconds: 0,
              startedAt: now,
              pausedAtPosition: 0,
              albumArt: defaultTrack.albumArt,
              src: defaultTrack.src,
            };
          } else {
            song = null;
          }
        }
        const newState: RadioStreamState = {
          ...prev,
          isLiveStreamActive: true,
          isPlaying: true,
          currentSong: song,
        };
        updateAndBroadcast(newState);
        if (isHostOrAdmin()) {
          updateBroadcastStateInFirestore({
            broadcastStatus: 'LIVE',
            isLiveStreamActive: true,
            isPlaying: true,
            currentSong: song ? {
              id: song.id,
              title: song.title,
              artist: song.artist,
              albumArt: song.albumArt,
              duration: song.duration,
              durationSeconds: song.durationSeconds,
              src: song.src,
            } : null,
            currentSongUrl: song?.src || prev.streamUrl,
            songStartTime: now,
            playlist: prev.playlist,
            streamUrl: song?.src || prev.streamUrl,
          });
        }
        return newState;
      });
    },
    [updateAndBroadcast]
  );

  const stopStream = useCallback(() => {
    setState((prev) => {
      const newState: RadioStreamState = {
        ...prev,
        isLiveStreamActive: false,
        isPlaying: false,
        currentSong: null,
      };
      updateAndBroadcast(newState);
      if (isHostOrAdmin()) {
        updateBroadcastStateInFirestore({
          broadcastStatus: 'OFFLINE',
          isLiveStreamActive: false,
          isPlaying: false,
          currentSong: null,
          songStartTime: null,
        });
      }
      return newState;
    });
  }, [updateAndBroadcast]);

  // Upload MP3 to Firebase Storage and Save Metadata in Firestore
  const uploadMp3Track = useCallback(
    async (
      file: File,
      metadata: { title: string; artist: string; albumArt?: string; playlistName?: string }
    ): Promise<TrackItem> => {
      const fsSong = await uploadMp3ToStorageAndFirestore(file, metadata);
      const newTrack: TrackItem = {
        id: fsSong.id,
        title: fsSong.title,
        artist: fsSong.artist,
        src: fsSong.src,
        albumArt: fsSong.albumArt,
        duration: fsSong.duration || '03:45',
        durationSeconds: fsSong.durationSeconds || 225,
        playlistName: fsSong.playlistName || 'Main Campus Hits',
        addedAt: Date.now(),
      };

      setState((prev) => {
        const updatedPlaylist = [newTrack, ...prev.playlist];
        const newState = {
          ...prev,
          playlist: updatedPlaylist,
        };
        updateAndBroadcast(newState);
        return newState;
      });

      return newTrack;
    },
    [updateAndBroadcast]
  );

  // Playlist & Music Library Management
  const addTrackToPlaylist = useCallback(
    (trackData: Omit<TrackItem, 'id' | 'addedAt'>) => {
      setState((prev) => {
        const newTrack: TrackItem = {
          ...trackData,
          id: `track-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          addedAt: Date.now(),
          playlistName: trackData.playlistName || prev.activePlaylistName || 'Main Campus Hits',
        };
        const updatedPlaylist = [...prev.playlist, newTrack];
        const newState: RadioStreamState = {
          ...prev,
          playlist: updatedPlaylist,
        };
        updateAndBroadcast(newState);
        return newState;
      });
    },
    [updateAndBroadcast]
  );

  const removeTrackFromPlaylist = useCallback(
    (trackId: string) => {
      setState((prev) => {
        const filtered = prev.playlist.filter((t) => t.id !== trackId);
        let safeIdx = prev.currentTrackIndex;
        if (safeIdx >= filtered.length) {
          safeIdx = Math.max(0, filtered.length - 1);
        }

        const newCurrent = filtered[safeIdx];
        const newState: RadioStreamState = {
          ...prev,
          playlist: filtered,
          currentTrackIndex: safeIdx,
          currentSong: newCurrent
            ? {
                id: newCurrent.id,
                title: newCurrent.title,
                artist: newCurrent.artist,
                albumArt: newCurrent.albumArt,
                duration: newCurrent.duration || '03:30',
                durationSeconds: newCurrent.durationSeconds || parseDurationToSeconds(newCurrent.duration),
                progressSeconds: 0,
                src: newCurrent.src,
              }
            : null,
        };
        updateAndBroadcast(newState);
        return newState;
      });
    },
    [updateAndBroadcast]
  );

  const updateTrackInfo = useCallback(
    (trackId: string, info: Partial<TrackItem>) => {
      setState((prev) => {
        const updated = prev.playlist.map((t) => {
          if (t.id === trackId) {
            return { ...t, ...info };
          }
          return t;
        });

        let updatedSong = prev.currentSong;
        if (updatedSong && updatedSong.id === trackId) {
          updatedSong = {
            ...updatedSong,
            title: info.title || updatedSong.title,
            artist: info.artist || updatedSong.artist,
            albumArt: info.albumArt || updatedSong.albumArt,
            src: info.src || updatedSong.src,
          };
        }

        const newState: RadioStreamState = {
          ...prev,
          playlist: updated,
          currentSong: updatedSong,
        };
        updateAndBroadcast(newState);
        return newState;
      });
    },
    [updateAndBroadcast]
  );

  const createPlaylistFolder = useCallback(
    (name: string, description?: string) => {
      if (!name.trim()) return;
      setState((prev) => {
        if (prev.playlists.some((p) => p.name.toLowerCase() === name.trim().toLowerCase())) {
          return prev;
        }
        const newFolder: PlaylistFolder = {
          id: `folder-${Date.now()}`,
          name: name.trim(),
          description: description || 'Custom Campus Playlist',
        };
        const newState: RadioStreamState = {
          ...prev,
          playlists: [...prev.playlists, newFolder],
        };
        updateAndBroadcast(newState);
        return newState;
      });
    },
    [updateAndBroadcast]
  );

  const deletePlaylistFolder = useCallback(
    (id: string) => {
      setState((prev) => {
        const filtered = prev.playlists.filter((p) => p.id !== id);
        const newState: RadioStreamState = {
          ...prev,
          playlists: filtered,
        };
        updateAndBroadcast(newState);
        return newState;
      });
    },
    [updateAndBroadcast]
  );

  const setActivePlaylistFilter = useCallback(
    (name: string) => {
      setState((prev) => {
        const newState: RadioStreamState = {
          ...prev,
          activePlaylistName: name,
        };
        updateAndBroadcast(newState);
        return newState;
      });
    },
    [updateAndBroadcast]
  );

  const setStreamSong = useCallback(
    (songData: Partial<TrackItem> | null) => {
      setState((prev) => {
        if (!songData) {
          const newState: RadioStreamState = { ...prev, currentSong: null };
          updateAndBroadcast(newState);
          if (isHostOrAdmin()) {
            updateBroadcastStateInFirestore({
              currentSong: null,
              currentSongUrl: '',
              songStartTime: null,
            });
          }
          return newState;
        }
        const now = Date.now();
        const durSec = parseDurationToSeconds(songData.duration);
        const song: CurrentSong = {
          id: songData.id || `track-${now}`,
          title: songData.title || 'Campus Live Track',
          artist: songData.artist || 'EduVibe Studio Band',
          duration: songData.duration || '03:30',
          durationSeconds: durSec,
          progressSeconds: 0,
          startedAt: now,
          pausedAtPosition: 0,
          albumArt: songData.albumArt,
          src: songData.src,
        };
        const newState: RadioStreamState = {
          ...prev,
          isLiveStreamActive: true,
          isPlaying: true,
          currentSong: song,
          streamUrl: songData.src || prev.streamUrl,
          userReactedMap: {},
        };
        updateAndBroadcast(newState);
        if (isHostOrAdmin()) {
          updateBroadcastStateInFirestore({
            broadcastStatus: 'LIVE',
            isLiveStreamActive: true,
            isPlaying: true,
            currentSong: {
              id: song.id,
              title: song.title,
              artist: song.artist,
              albumArt: song.albumArt,
              duration: song.duration,
              durationSeconds: song.durationSeconds,
              src: song.src,
            },
            currentSongUrl: song.src,
            songStartTime: now,
            streamUrl: song.src || prev.streamUrl,
          });
        }
        return newState;
      });
    },
    [updateAndBroadcast]
  );

  const updateProgress = useCallback(
    (progressSeconds: number, durationSeconds?: number) => {
      setState((prev) => {
        if (!prev.currentSong) return prev;
        const updatedDur = durationSeconds && durationSeconds > 0 ? durationSeconds : prev.currentSong.durationSeconds;
        const mins = Math.floor(updatedDur / 60);
        const secs = Math.floor(updatedDur % 60);
        const formattedDur = `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;

        return {
          ...prev,
          currentSong: {
            ...prev.currentSong,
            progressSeconds: Math.floor(progressSeconds),
            durationSeconds: Math.floor(updatedDur),
            duration: formattedDur,
          },
        };
      });
    },
    []
  );

  const sendChatMessage = useCallback(
    (userName: string, text: string) => {
      if (!text || !text.trim()) return;
      sendChatMessageToFirestore(userName, text);
    },
    []
  );

  const deleteChatMessage = useCallback(
    (msgId: string) => {
      if (!msgId) return;
      deleteChatMessageFromFirestore(msgId);
    },
    []
  );

  const userReactedMapRef = useRef(state.userReactedMap);
  useEffect(() => {
    userReactedMapRef.current = state.userReactedMap;
  }, [state.userReactedMap]);

  const addReaction = useCallback(
    (type: 'hearts' | 'fire' | 'claps', userKey: string) => {
      const userReactions = userReactedMapRef.current[userKey] || [];
      if (userReactions.includes(type)) {
        return { success: false, message: 'You have already sent this reaction for the current track!' };
      }

      const updatedUserReactions = [...userReactions, type];
      userReactedMapRef.current = {
        ...userReactedMapRef.current,
        [userKey]: updatedUserReactions,
      };

      setState((prev) => ({
        ...prev,
        userReactedMap: {
          ...prev.userReactedMap,
          [userKey]: updatedUserReactions,
        },
      }));

      // Single increment write to Firestore
      incrementReactionInFirestore(type).catch(() => {});

      return { success: true, message: 'Reaction sent to live stream!' };
    },
    []
  );

  const resetReactions = useCallback(() => {
    if (!isHostOrAdmin()) return;
    setState((prev) => ({
      ...prev,
      reactions: { hearts: 0, fire: 0, claps: 0 },
      userReactedMap: {},
    }));
    resetReactionsInFirestore();
  }, []);

  // Live Voice Announcement Handlers
  const startAnnouncement = useCallback(
    (speakerName: string, speakerRole: string, title?: string, announcementAudioUrl?: string) => {
      if (!isHostOrAdmin()) {
        return { success: false, message: 'Only admin or host can start live announcements.' };
      }
      let result = { success: true, message: '' };
      setState((prev) => {
        if (prev.liveAnnouncement.isLive) {
          result = {
            success: false,
            message: 'Another live announcement is currently in progress.',
          };
          return prev;
        }

        const wasSongPlaying = prev.isPlaying;
        const now = Date.now();
        const newState: RadioStreamState = {
          ...prev,
          isPlaying: false, // Pause currently playing song/stream for all listeners
          liveAnnouncement: {
            isLive: true,
            isPaused: false,
            speakerName,
            speakerRole,
            title: title || 'Campus Live Voice Notice',
            startTime: now,
            announcementStartTime: now,
            elapsedSeconds: 0,
            wasSongPlayingBefore: wasSongPlaying,
            announcementAudioUrl: announcementAudioUrl || '',
          },
        };

        result = {
          success: true,
          message: `Live Voice Announcement initialized by ${speakerName}!`,
        };
        updateAndBroadcast(newState);
        if (isHostOrAdmin()) {
          startLiveAnnouncementInRadioControl(speakerName).catch(() => {});
          updateBroadcastStateInFirestore({
            liveAnnouncement: newState.liveAnnouncement,
            isPlaying: false,
          }).catch(() => {});

          addLiveAnnouncementToFirestore({
            title: newState.liveAnnouncement.title,
            message: `Live voice broadcast by ${speakerName} (${speakerRole})`,
            audioUrl: announcementAudioUrl || '',
            speakerName,
            speakerRole,
          }).catch(() => {});
        }
        return newState;
      });
      return result;
    },
    [updateAndBroadcast, isHostOrAdmin]
  );

  const pauseAnnouncement = useCallback(() => {
    if (!isHostOrAdmin()) return;
    setState((prev) => {
      if (!prev.liveAnnouncement.isLive) return prev;
      const newState: RadioStreamState = {
        ...prev,
        liveAnnouncement: {
          ...prev.liveAnnouncement,
          isPaused: true,
        },
      };
      updateAndBroadcast(newState);
      if (isHostOrAdmin()) {
        updateBroadcastStateInFirestore({
          liveAnnouncement: newState.liveAnnouncement,
        }).catch(() => {});
      }
      return newState;
    });
  }, [updateAndBroadcast, isHostOrAdmin]);

  const resumeAnnouncement = useCallback(() => {
    if (!isHostOrAdmin()) return;
    setState((prev) => {
      if (!prev.liveAnnouncement.isLive) return prev;
      const newState: RadioStreamState = {
        ...prev,
        liveAnnouncement: {
          ...prev.liveAnnouncement,
          isPaused: false,
        },
      };
      updateAndBroadcast(newState);
      if (isHostOrAdmin()) {
        updateBroadcastStateInFirestore({
          liveAnnouncement: newState.liveAnnouncement,
        }).catch(() => {});
      }
      return newState;
    });
  }, [updateAndBroadcast, isHostOrAdmin]);

  const updateAnnouncementTimer = useCallback(
    (seconds: number) => {
      setState((prev) => {
        if (!prev.liveAnnouncement.isLive) return prev;
        return {
          ...prev,
          liveAnnouncement: {
            ...prev.liveAnnouncement,
            elapsedSeconds: seconds,
          },
        };
      });
    },
    []
  );

  const endAnnouncement = useCallback(() => {
    if (!isHostOrAdmin()) return;
    setState((prev) => {
      if (!prev.liveAnnouncement.isLive) return prev;

      const { speakerName, speakerRole, title, elapsedSeconds, wasSongPlayingBefore } = prev.liveAnnouncement;

      const mins = Math.floor(elapsedSeconds / 60);
      const secs = Math.floor(elapsedSeconds % 60);
      const formattedDuration = `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;

      const now = new Date();
      const newHistoryItem: LiveAnnouncementHistoryItem = {
        id: `ann_hist_${Date.now()}`,
        speakerName: speakerName || 'Campus Admin',
        speakerRole: speakerRole || 'Broadcaster',
        title: title || 'Campus Live Voice Notice',
        date: now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        time: now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        duration: formattedDuration,
        durationSeconds: elapsedSeconds,
        timestamp: Date.now(),
      };

      const updatedHistory = [newHistoryItem, ...prev.announcementHistory];

      const newState: RadioStreamState = {
        ...prev,
        isPlaying: wasSongPlayingBefore ? true : prev.isPlaying,
        liveAnnouncement: {
          isLive: false,
          isPaused: false,
          speakerName: '',
          speakerRole: '',
          title: '',
          startTime: 0,
          elapsedSeconds: 0,
          wasSongPlayingBefore: false,
        },
        announcementHistory: updatedHistory,
      };

      updateAndBroadcast(newState);
      if (isHostOrAdmin()) {
        endLiveAnnouncementInRadioControl().catch(() => {});
        updateBroadcastStateInFirestore({
          liveAnnouncement: newState.liveAnnouncement,
          isPlaying: newState.isPlaying,
        }).catch(() => {});
      }
      return newState;
    });
  }, [updateAndBroadcast, isHostOrAdmin]);

  const deleteAnnouncementHistoryItem = useCallback(
    (id: string) => {
      setState((prev) => {
        const newState: RadioStreamState = {
          ...prev,
          announcementHistory: prev.announcementHistory.filter((item) => item.id !== id),
        };
        updateAndBroadcast(newState);
        return newState;
      });
    },
    [updateAndBroadcast]
  );

  return (
    <RadioStreamContext.Provider
      value={{
        ...state,
        setStreamUrl,
        startStream,
        stopStream,
        playSong,
        pauseSong,
        skipNext,
        skipPrevious,
        toggleShuffle,
        toggleRepeat,
        seekTo,
        clearSeekTarget,
        setVolume,
        setIsMuted,
        startAnnouncement,
        pauseAnnouncement,
        resumeAnnouncement,
        endAnnouncement,
        updateAnnouncementTimer,
        deleteAnnouncementHistoryItem,
        uploadMp3Track,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        updateTrackInfo,
        createPlaylistFolder,
        deletePlaylistFolder,
        setActivePlaylistFilter,
        setStreamSong,
        updateProgress,
        sendChatMessage,
        deleteChatMessage,
        addReaction,
        resetReactions,
      }}
    >
      {children}
    </RadioStreamContext.Provider>
  );
};

export const useRadioStream = () => {
  const context = useContext(RadioStreamContext);
  if (!context) {
    throw new Error('useRadioStream must be used within a RadioStreamProvider');
  }
  return context;
};
