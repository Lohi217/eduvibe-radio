import React, { useState, useRef, useEffect } from 'react';
const songTrack1 = '/song.mp3';
import { resolveAudioUrl } from '../services/firestoreService';
import { UserProfile } from '../types';
import {
  Radio,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Shuffle,
  Repeat,
  Volume2,
  VolumeX,
  Heart,
  Flame,
  Sparkles,
  Music,
  Disc,
  MessageSquare,
  Send,
  Users,
  Activity,
  Plus,
  Trash2,
  ListMusic,
  Upload,
  CheckCircle2,
  Info,
  Mic
} from 'lucide-react';
import { useActiveListeners } from '../context/ListenerContext';
import { useRadioStream, TrackItem } from '../context/RadioStreamContext';
import { getRolePermissions } from '../utils/rbac';
import { LiveAnnouncementController } from './LiveAnnouncementController';

interface LiveRadioTabProps {
  user: UserProfile;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
  onRequestSongClick: () => void;
}

// Helper to format seconds into MM:SS
function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export const LiveRadioTab: React.FC<LiveRadioTabProps> = ({
  user,
  addToast,
  onRequestSongClick,
}) => {
  const permissions = getRolePermissions(user.role);
  const isHostOrAdmin = user.role === 'admin';
  const { isPlaying: isListenerActive, startListening, stopListening, getFormattedListenerText } = useActiveListeners();

  const {
    isLiveStreamActive,
    isPlaying,
    playlist,
    currentTrackIndex,
    currentSong,
    repeatMode,
    isShuffle,
    seekTimeTarget,
    chatMessages,
    reactions,
    addReaction,
    resetReactions,
    sendChatMessage,
    deleteChatMessage,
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
    addTrackToPlaylist,
    uploadMp3Track,
    removeTrackFromPlaylist,
    updateProgress,
    volume,
    setVolume,
    isMuted,
    setIsMuted,
    liveAnnouncement,
  } = useRadioStream();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [chatMessageInput, setChatMessageInput] = useState('');
  const [showPlaylistQueue, setShowPlaylistQueue] = useState(false);
  const [isLiveAnnouncementModalOpen, setIsLiveAnnouncementModalOpen] = useState(false);

  // Derive current playing track object from currentSong or playlist
  const activeTrackSrc = resolveAudioUrl(currentSong?.src || playlist[currentTrackIndex]?.src || songTrack1);

  // Ensure listener session stops when unmounting if audio is not playing
  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  // Toggle playback for host or listener
  const handleMainPlayPause = () => {
    if (isHostOrAdmin) {
      if (isPlaying) {
        pauseSong();
        addToast('info', 'Live Radio broadcast paused.');
      } else {
        playSong();
        startListening();
        addToast('success', `Live Radio broadcasting: ${currentSong?.title || 'Campus Track'}`);
      }
    } else {
      // Listener local listening toggle
      if (isPlaying) {
        pauseSong();
        stopListening();
        addToast('info', 'Muted campus live stream.');
      } else {
        playSong();
        startListening();
        addToast('success', 'Connected to Campus Radio Live Stream.');
      }
    }
  };

  // Progress Bar click handler (Host seek)
  const handleProgressBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const totalDuration = currentSong?.durationSeconds || 240;
    if (!totalDuration || !isHostOrAdmin) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const percentage = clickX / width;
    const targetSeconds = percentage * totalDuration;

    seekTo(targetSeconds);
  };

  // Handle uploading custom MP3 files
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    for (const file of Array.from(files) as File[]) {
      if (!file.type.startsWith('audio/') && !file.name.endsWith('.mp3')) {
        addToast('error', `File ${file.name} is not an audio MP3 file.`);
        continue;
      }

      const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');

      try {
        await uploadMp3Track(file, {
          title: cleanTitle,
          artist: user.name || 'Campus DJ',
          albumArt: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=400&q=80',
          playlistName: 'Main Campus Hits',
        });
        addToast('success', `Uploaded & added "${cleanTitle}" to broadcast playlist!`);
      } catch (err: any) {
        console.error('Upload failed:', err);
        addToast('error', `Failed to upload "${cleanTitle}" to Firebase Storage.`);
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMessageInput.trim()) return;

    const userDisplayName = `${user.name}${user.department ? ` (${user.department.split(' ')[0]})` : ''}`;
    sendChatMessage(userDisplayName, chatMessageInput);
    setChatMessageInput('');
    addToast('success', 'Message posted to Live Studio Chat!');
  };

  const handleReactionClick = (type: 'hearts' | 'fire' | 'claps') => {
    if (!user || !user.email) {
      addToast('info', 'Please sign in to send live studio cheers.');
      return;
    }
    const userKey = user.email || user.name;
    const res = addReaction(type, userKey);
    if (res.success) {
      addToast('success', res.message);
    } else {
      addToast('info', res.message);
    }
  };

  const activeTitle = currentSong?.title || playlist[currentTrackIndex]?.title || 'Campus Beats Vol 1';
  const activeArtist = currentSong?.artist || playlist[currentTrackIndex]?.artist || 'EduVibe Studio Band';
  const activeAlbumArt = currentSong?.albumArt || playlist[currentTrackIndex]?.albumArt || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80';
  const totalSecs = currentSong?.durationSeconds || 240;
  const currentSecs = currentSong?.progressSeconds || 0;
  const activeDurationStr = currentSong?.duration || formatTime(totalSecs);
  const activeProgressStr = formatTime(currentSecs);
  const progressPercent = totalSecs > 0 ? Math.min(100, (currentSecs / totalSecs) * 100) : 0;

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      {/* Hidden File Input for uploading MP3s */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/mp3,audio/*"
        multiple
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Live Radio Header Banner */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-purple-950 text-white p-6 sm:p-8 rounded-3xl shadow-xl relative overflow-hidden border border-purple-800/40">
        <div className="absolute top-0 right-0 w-80 h-80 bg-fuchsia-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-widest ${
              isLiveStreamActive
                ? 'bg-red-600/90 text-white animate-pulse shadow-md shadow-red-900/50'
                : 'bg-slate-800 text-slate-300 border border-slate-700'
            }`}>
              <Radio className="w-3.5 h-3.5" />
              <span>
                {isLiveStreamActive
                  ? isPlaying
                    ? 'LIVE ON AIR • 98.5 MHz'
                    : 'LIVE • STREAM PAUSED'
                  : 'OFFLINE • STUDIO STANDBY'}
              </span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              EduVibe Campus Radio
            </h2>
            <p className="text-sm text-purple-200/80 font-medium">
              Official Campus Broadcast Stream • Studio A • Synchronized Audio Player
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-2 bg-black/30 px-4 py-2 rounded-2xl border border-white/10 shrink-0">
              <div className={`w-3 h-3 rounded-full ${isLiveStreamActive ? (isPlaying ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400') : 'bg-slate-500'}`} />
              <span className="text-xs font-bold text-purple-100">
                {isLiveStreamActive ? (isPlaying ? 'Transmitter Active' : 'Live Stream Ready') : 'Transmitter Offline'}
              </span>
            </div>

            {isHostOrAdmin && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setIsLiveAnnouncementModalOpen(true)}
                  className="px-4 py-2 rounded-2xl font-black text-xs shadow-lg transition active:scale-95 flex items-center gap-1.5 bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-700 hover:to-rose-800 text-white border border-red-400/40"
                >
                  <Mic className="w-4 h-4 text-white animate-pulse" />
                  <span>Go Live Voice Announcement</span>
                </button>

                <button
                  onClick={() => {
                    if (isPlaying) {
                      stopStream();
                      addToast('info', 'Radio Live Stream paused by ' + user.role.toUpperCase() + '.');
                    } else {
                      startStream();
                      addToast('success', 'Radio Live Stream broadcast on air!');
                    }
                  }}
                  className={`px-4 py-2 rounded-2xl font-black text-xs shadow-lg transition active:scale-95 flex items-center gap-1.5 ${
                    isPlaying
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-emerald-500 hover:bg-emerald-600 text-white'
                  }`}
                >
                  <Radio className="w-4 h-4" />
                  <span>{isPlaying ? 'Stop Broadcast' : 'Start Live Broadcast'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Broadcast Player & Interactive Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
        {/* Left Player Section (8 Cols) */}
        <div className="lg:col-span-8 bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-100 flex flex-col justify-between space-y-6">
          {/* Top Bar Info: Listener Count & Queue Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-purple-100">
            <div className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-2xl border transition ${
              isPlaying
                ? 'text-purple-800 bg-purple-100/90 border-purple-200 shadow-xs'
                : 'text-slate-600 bg-slate-100 border-slate-200'
            }`}>
              <Users className={`w-4 h-4 ${isPlaying ? 'text-purple-600 animate-pulse' : 'text-slate-400'}`} />
              <span>{getFormattedListenerText()}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowPlaylistQueue(!showPlaylistQueue)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition ${
                  showPlaylistQueue
                    ? 'bg-purple-700 text-white border-purple-700'
                    : 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
                }`}
              >
                <ListMusic className="w-4 h-4" />
                <span>Playlist Queue ({playlist.length})</span>
              </button>

              {isHostOrAdmin && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload MP3</span>
                </button>
              )}
            </div>
          </div>

          {/* Disc Visualizer & Track Info */}
          <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-8 my-2">
            {/* Rotating Disc */}
            <div className="relative shrink-0">
              <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-gradient-to-tr from-purple-900 via-indigo-800 to-purple-600 p-2 shadow-2xl flex items-center justify-center border-4 border-purple-200">
                <div
                  className={`w-full h-full rounded-full bg-purple-950 flex items-center justify-center border-2 border-purple-400/30 overflow-hidden relative ${
                    isPlaying ? 'animate-spin' : ''
                  }`}
                  style={{ animationDuration: '10s' }}
                >
                  {activeAlbumArt ? (
                    <img
                      src={activeAlbumArt}
                      alt={activeTitle}
                      className="w-full h-full object-cover opacity-85"
                    />
                  ) : (
                    <Disc className="w-16 h-16 text-purple-300" />
                  )}
                  <div className="absolute w-10 h-10 bg-purple-100 rounded-full border-4 border-purple-800 flex items-center justify-center shadow-md">
                    <Radio className="w-4 h-4 text-purple-800" />
                  </div>
                </div>
              </div>
            </div>

            {/* Track Info & Interactive Progress Bar */}
            <div className="text-center sm:text-left space-y-3 flex-1 w-full">
              <div className="space-y-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 font-extrabold text-[10px] uppercase tracking-wider mb-1">
                    <Music className="w-3 h-3" />
                    <span>Now Playing on 98.5 FM</span>
                  </div>
                  <h3 className="text-xl sm:text-3xl font-black text-slate-900 leading-tight">
                    {activeTitle}
                  </h3>
                  <p className="text-sm sm:text-base text-purple-800 font-bold mt-0.5">
                    {activeArtist}
                  </p>
                </div>

                {/* Progress Bar & Timers */}
                <div className="space-y-1.5 pt-2">
                  <div
                    onClick={handleProgressBarClick}
                    className={`w-full bg-purple-100 rounded-full h-3 overflow-hidden shadow-inner relative ${
                      isHostOrAdmin ? 'cursor-pointer group' : 'cursor-default'
                    }`}
                    title={isHostOrAdmin ? 'Click to seek playback position' : 'Live stream progress'}
                  >
                    <div
                      className="bg-gradient-to-r from-purple-700 to-indigo-600 h-full rounded-full transition-all duration-300 relative"
                      style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
                    >
                      {isHostOrAdmin && (
                        <div className="absolute right-0 top-1/2 -translate-y-1/2 w-4 h-4 bg-white border-2 border-purple-700 rounded-full opacity-0 group-hover:opacity-100 transition shadow-md" />
                      )}
                    </div>
                  </div>
                  <div className="flex justify-between text-xs font-bold text-slate-500">
                    <span>{activeProgressStr}</span>
                    <span>{activeDurationStr}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full CampusWave Audio Controls Toolbar */}
          <div className="bg-purple-50/90 p-4 rounded-2xl border border-purple-100 flex flex-wrap items-center justify-between gap-4">
            {/* Playback Controls (Admins & Radio Hosts Only) or Live Status (Students & Guests) */}
            <div className="flex items-center gap-2">
              {isHostOrAdmin ? (
                <>
                  <button
                    onClick={toggleShuffle}
                    className={`p-2.5 rounded-xl border transition ${
                      isShuffle
                        ? 'bg-purple-700 text-white border-purple-700 shadow-sm'
                        : 'bg-white text-purple-800 border-purple-200 hover:bg-purple-100'
                    }`}
                    title={isShuffle ? 'Shuffle Enabled' : 'Enable Shuffle'}
                  >
                    <Shuffle className="w-4 h-4" />
                  </button>

                  <button
                    onClick={skipPrevious}
                    className="p-3 bg-white hover:bg-purple-100 text-purple-900 border border-purple-200 rounded-xl transition shadow-xs active:scale-95"
                    title="Previous Song"
                  >
                    <SkipBack className="w-5 h-5" />
                  </button>

                  <button
                    onClick={handleMainPlayPause}
                    className="p-4 bg-purple-700 hover:bg-purple-800 text-white rounded-2xl shadow-lg shadow-purple-700/30 transition transform active:scale-95 flex items-center justify-center"
                    title={isPlaying ? 'Pause Broadcast' : 'Play Broadcast'}
                  >
                    {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
                  </button>

                  <button
                    onClick={skipNext}
                    className="p-3 bg-white hover:bg-purple-100 text-purple-900 border border-purple-200 rounded-xl transition shadow-xs active:scale-95"
                    title="Next Song"
                  >
                    <SkipForward className="w-5 h-5" />
                  </button>

                  <button
                    onClick={toggleRepeat}
                    className={`p-2.5 rounded-xl border transition flex items-center gap-1 ${
                      repeatMode !== 'none'
                        ? 'bg-purple-700 text-white border-purple-700 shadow-sm'
                        : 'bg-white text-purple-800 border-purple-200 hover:bg-purple-100'
                    }`}
                    title={`Repeat: ${repeatMode}`}
                  >
                    <Repeat className="w-4 h-4" />
                    {repeatMode === 'one' && <span className="text-[10px] font-black">1</span>}
                    {repeatMode === 'all' && <span className="text-[10px] font-black">A</span>}
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-2.5 px-4 py-2.5 bg-white rounded-xl border border-purple-200 shadow-xs">
                  <span className={`w-3 h-3 rounded-full ${isPlaying ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                  <span className="text-xs font-black tracking-wide text-purple-900 uppercase">
                    {liveAnnouncement.isLive
                      ? '🎙️ LIVE ANNOUNCEMENT'
                      : isPlaying
                      ? '🔴 LIVE BROADCAST ON AIR'
                      : '⏸ STATION PAUSED BY HOST'}
                  </span>
                </div>
              )}
            </div>

            {/* Volume Controls */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsMuted(!isMuted)}
                className="p-2 text-purple-800 hover:bg-purple-100 rounded-xl transition"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-5 h-5 text-rose-600" />
                ) : (
                  <Volume2 className="w-5 h-5" />
                )}
              </button>
              <input
                type="range"
                min="0"
                max="100"
                value={isMuted ? 0 : (Number.isFinite(volume) ? volume : 85)}
                onChange={(e) => {
                  const vol = Number(e.target.value);
                  if (Number.isFinite(vol)) {
                    setVolume(vol);
                    if (isMuted && vol > 0) {
                      setIsMuted(false);
                    }
                  }
                }}
                className="w-24 sm:w-32 accent-purple-700 cursor-pointer"
              />
              <span className="text-xs font-bold text-purple-900 min-w-[32px]">
                {isMuted ? '0%' : `${Number.isFinite(volume) ? volume : 85}%`}
              </span>
            </div>

            {/* Request Song Shortcut Button */}
            <button
              onClick={onRequestSongClick}
              className="px-4 py-2.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-1.5 transition ml-auto"
            >
              <Music className="w-4 h-4" />
              <span>Request Song</span>
            </button>
          </div>

          {/* Interactive Playlist Queue Drawer */}
          {showPlaylistQueue && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-purple-200 space-y-3 animate-fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-purple-200">
                <div className="flex items-center gap-2 text-slate-900 font-extrabold text-sm">
                  <ListMusic className="w-4 h-4 text-purple-700" />
                  <span>Campus Radio Playlist Queue</span>
                </div>
                {isHostOrAdmin ? (
                  <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    Host Control Mode
                  </span>
                ) : (
                  <span className="text-[11px] font-bold text-slate-500 bg-slate-200 px-2 py-0.5 rounded-md">
                    Listener Queue View
                  </span>
                )}
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {playlist.map((track, idx) => {
                  const isTrackActive = currentTrackIndex === idx || currentSong?.id === track.id;
                  return (
                    <div
                      key={track.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition ${
                        isTrackActive
                          ? 'bg-purple-100/90 border-purple-400 shadow-xs'
                          : 'bg-white border-slate-200 hover:border-purple-300'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={track.albumArt || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80'}
                          alt={track.title}
                          className="w-10 h-10 rounded-lg object-cover shrink-0 border border-purple-200"
                        />
                        <div className="min-w-0">
                          <p className="font-extrabold text-xs text-slate-900 truncate flex items-center gap-1.5">
                            {track.title}
                            {isTrackActive && (
                              <span className="px-1.5 py-0.5 bg-purple-700 text-white rounded-full text-[9px] uppercase tracking-wider font-black">
                                ON AIR
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-purple-800 font-medium truncate">{track.artist}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-slate-400 font-bold">{track.duration || '03:30'}</span>

                        {isHostOrAdmin ? (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => {
                                playSong(idx);
                                addToast('success', `Changed track to: ${track.title}`);
                              }}
                              className={`p-1.5 rounded-lg font-bold text-xs transition ${
                                isTrackActive
                                  ? 'bg-purple-700 text-white'
                                  : 'bg-purple-100 text-purple-800 hover:bg-purple-200'
                              }`}
                              title="Play This Song Now"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                            {playlist.length > 1 && (
                              <button
                                onClick={() => {
                                  removeTrackFromPlaylist(track.id);
                                  addToast('info', `Removed "${track.title}" from playlist.`);
                                }}
                                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition"
                                title="Remove from Playlist"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Studio Reactions (❤️ 👍 🔥 👏) */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-purple-100">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">Live Studio Cheer:</span>
              {user.role === 'admin' && (
                <button
                  onClick={() => {
                    resetReactions();
                    addToast('info', 'Reset studio reactions');
                  }}
                  className="px-2 py-0.5 text-[10px] font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg transition"
                  title="Delete / Reset Reactions (Admin Only)"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleReactionClick('hearts')}
                className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-xs flex items-center gap-1.5 transition active:scale-95"
              >
                <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
                <span>{reactions.hearts}</span>
              </button>
              <button
                onClick={() => handleReactionClick('fire')}
                className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 font-bold text-xs flex items-center gap-1.5 transition active:scale-95"
              >
                <Flame className="w-4 h-4 fill-amber-500 text-amber-500" />
                <span>{reactions.fire}</span>
              </button>
              <button
                onClick={() => handleReactionClick('claps')}
                className="px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 font-bold text-xs flex items-center gap-1.5 transition active:scale-95"
              >
                <Sparkles className="w-4 h-4 text-purple-600" />
                <span>{reactions.claps}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Live Radio Chat (4 Cols) */}
        <div className="lg:col-span-4 bg-white rounded-3xl p-6 shadow-xl border border-purple-100 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-purple-100">
              <div className="flex items-center gap-2 text-slate-900 font-extrabold text-base">
                <MessageSquare className="w-5 h-5 text-purple-700" />
                <span>Studio Live Chat</span>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[10px] font-bold">
                Student Room
              </span>
            </div>

            {/* Chat Messages Stream */}
            <div className="mt-4 space-y-3 max-h-[320px] overflow-y-auto pr-1">
              {chatMessages.length === 0 ? (
                <div className="py-12 text-center text-slate-400 font-medium text-xs space-y-1">
                  <MessageSquare className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p>No messages yet. Be the first to chat.</p>
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div key={msg.id} className="p-3 rounded-2xl bg-purple-50/70 border border-purple-100 text-xs space-y-1 relative group">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-purple-950">{msg.user}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-slate-400">{msg.time}</span>
                        {user.role === 'admin' && (
                          <button
                            onClick={() => {
                              deleteChatMessage(msg.id);
                              addToast('info', 'Deleted message from ' + msg.user);
                            }}
                            className="text-rose-400 hover:text-rose-600 p-0.5 rounded transition opacity-0 group-hover:opacity-100"
                            title="Delete Chat Message (Admin Only)"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-slate-700 font-medium leading-relaxed">{msg.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Chat Input Form / Guest Notice */}
          {permissions.canChatLive ? (
            <form onSubmit={handleSendChat} className="space-y-2 pt-2 border-t border-purple-100">
              <div className="relative">
                <input
                  type="text"
                  value={chatMessageInput}
                  onChange={(e) => setChatMessageInput(e.target.value)}
                  placeholder="Type a message to live chat..."
                  className="w-full pl-3 pr-10 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 top-1.5 p-1.5 bg-purple-700 hover:bg-purple-800 text-white rounded-lg transition"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[10px] text-slate-400 font-medium text-center">
                Real-time campus stream chat
              </p>
            </form>
          ) : (
            <div className="p-3 bg-purple-50/80 rounded-2xl border border-purple-100 text-center space-y-1 pt-2 border-t">
              <p className="font-extrabold text-xs text-purple-900">Guest User View Mode</p>
              <p className="text-[11px] text-slate-500 font-medium">
                Guests cannot send live chat messages. Sign in as Student or Faculty to participate.
              </p>
            </div>
          )}
        </div>
      </div>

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
