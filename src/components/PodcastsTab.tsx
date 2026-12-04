import React, { useState, useEffect, useRef } from 'react';
import { PodcastEpisode } from '../types';
import {
  subscribePodcasts,
  addPodcastToFirestore,
  updatePodcastInFirestore,
  deletePodcastFromFirestore,
  recordPodcastListenInFirestore,
  likePodcastInFirestore,
  uploadFileToStorage,
} from '../services/firestoreService';
const songTrack1 = '/song.mp3';
import { getCurrentSession } from '../services/authService';
import { getRolePermissions } from '../utils/rbac';
import {
  Podcast,
  Play,
  Pause,
  Heart,
  Headphones,
  Clock,
  Sparkles,
  PlusCircle,
  X,
  Send,
  Trash2,
  Edit3,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface PodcastsTabProps {
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const PodcastsTab: React.FC<PodcastsTabProps> = ({ addToast }) => {
  const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]);
  const [activeEpisode, setActiveEpisode] = useState<PodcastEpisode | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const podcastAudioRef = useRef<HTMLAudioElement | null>(null);

  // Form states for uploading a podcast
  const [podTitle, setPodTitle] = useState('');
  const [podCategory, setPodCategory] = useState('Engineering & Career');
  const [podDuration, setPodDuration] = useState('20:00');
  const [podSeries, setPodSeries] = useState('EduVibe Campus Talks');
  const [podDescription, setPodDescription] = useState('');
  const [podThumbnail, setPodThumbnail] = useState('');
  const [podAudioFile, setPodAudioFile] = useState<File | null>(null);
  const [podThumbnailFile, setPodThumbnailFile] = useState<File | null>(null);

  // Form states for editing a podcast
  const [editingEpisode, setEditingEpisode] = useState<PodcastEpisode | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('Engineering & Career');
  const [editDuration, setEditDuration] = useState('20:00');
  const [editSeries, setEditSeries] = useState('EduVibe Campus Talks');
  const [editHost, setEditHost] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editAudioFile, setEditAudioFile] = useState<File | null>(null);
  const [editThumbnailFile, setEditThumbnailFile] = useState<File | null>(null);

  const currentUser = getCurrentSession();
  const permissions = getRolePermissions(currentUser?.role);
  const userIdentifier = currentUser?.email || 'guest-user';
  const canPublishPodcast = permissions.canManagePodcasts;

  useEffect(() => {
    const unsubscribe = subscribePodcasts((data) => {
      setEpisodes(data);
      setActiveEpisode((prev) => {
        if (!prev) return null;
        return data.find((e) => e.id === prev.id) || prev;
      });
    });

    return () => unsubscribe();
  }, []);

  const handleTogglePlay = async (ep: PodcastEpisode) => {
    if (!ep.audioUrl || !ep.audioUrl.trim()) {
      addToast('warning', `No audio file URL available for podcast: "${ep.title}"`);
      return;
    }

    const audio = podcastAudioRef.current;

    if (activeEpisode?.id === ep.id && audio) {
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
        addToast('info', 'Podcast playback paused.');
      } else {
        // Pause any other announcement HTML5 players
        document.querySelectorAll('audio.live-announcement-html5-player').forEach((el) => {
          if (el instanceof HTMLAudioElement) el.pause();
        });

        audio
          .play()
          .then(() => {
            setIsPlaying(true);
          })
          .catch((e) => {
            console.error('[PodcastAudioPlayer] Error playing audio:', e);
          });
        addToast('info', `Resumed podcast: "${ep.title}"`);
      }
    } else {
      setActiveEpisode(ep);
      setIsPlaying(true);
      const audioUrl = ep.audioUrl.trim();

      if (audio) {
        audio.src = audioUrl;
        audio.load();

        // Pause any live announcement audio
        document.querySelectorAll('audio.live-announcement-html5-player').forEach((el) => {
          if (el instanceof HTMLAudioElement) el.pause();
        });

        audio
          .play()
          .then(() => {
            setIsPlaying(true);
          })
          .catch((e) => {
            console.error('[PodcastAudioPlayer] Error playing podcast audio:', e);
          });
      }

      await recordPodcastListenInFirestore(ep.id);
      addToast('success', `Now playing podcast: "${ep.title}"`);
    }
  };

  const toggleMainPlay = () => {
    const audio = podcastAudioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
        })
        .catch((e) => {
          console.error('[PodcastAudioPlayer] Error playing podcast audio:', e);
        });
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const targetTime = parseFloat(e.target.value);
    setCurrentTime(targetTime);
    if (podcastAudioRef.current) {
      podcastAudioRef.current.currentTime = targetTime;
    }
  };

  const toggleMute = () => {
    if (podcastAudioRef.current) {
      const nextMute = !isMuted;
      podcastAudioRef.current.muted = nextMute;
      setIsMuted(nextMute);
    }
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleLike = async (ep: PodcastEpisode) => {
    if (!currentUser) {
      addToast('info', 'Please sign in to like podcasts.');
      return;
    }

    const res = await likePodcastInFirestore(ep.id, userIdentifier);
    if (res.success) {
      addToast('success', res.message);
    } else {
      addToast('info', res.message);
    }
  };

  const handleDeletePodcast = async (epId: string, title: string) => {
    try {
      await deletePodcastFromFirestore(epId);
      if (activeEpisode?.id === epId) {
        setActiveEpisode(null);
      }
      addToast('info', `Deleted podcast: "${title}"`);
    } catch (err: any) {
      addToast('error', err.message || 'Failed to delete podcast.');
    }
  };

  const handlePublishPodcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!podTitle.trim() || !podDescription.trim()) {
      addToast('error', 'Please enter podcast title and description.');
      return;
    }

    try {
      setIsUploading(true);
      let audioUrl = songTrack1;

      if (podAudioFile) {
        addToast('info', 'Uploading audio file to Firebase Storage...');
        audioUrl = await uploadFileToStorage(podAudioFile, 'podcasts');
      }

      let thumbnailUrl = podThumbnail.trim();
      if (podThumbnailFile) {
        thumbnailUrl = await uploadFileToStorage(podThumbnailFile, 'podcast_thumbnails');
      }

      const publisherName = currentUser?.name || 'Station RJ';
      const now = new Date();
      const dateFormatted = now.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

      const title = podTitle.trim();
      await addPodcastToFirestore({
        title,
        description: podDescription.trim(),
        thumbnailUrl,
        coverGradient: 'from-purple-900 to-indigo-950',
        category: podCategory.trim() || 'General',
        duration: podDuration.trim() || '15:00',
        uploadedBy: publisherName,
        host: publisherName,
        date: dateFormatted,
        plays: 0,
        likes: 0,
        likedByUsers: [],
        series: podSeries.trim() || 'EduVibe Campus Series',
        audioUrl,
      });

      setIsUploadModalOpen(false);

      // Reset Form
      setPodTitle('');
      setPodDescription('');
      setPodThumbnail('');
      setPodAudioFile(null);
      setPodThumbnailFile(null);
      setPodDuration('20:00');
      setPodSeries('EduVibe Campus Talks');

      addToast('success', `Podcast episode "${title}" published successfully!`);
    } catch (err: any) {
      console.error('Error publishing podcast:', err);
      addToast('error', err.message || 'Failed to upload podcast.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleOpenEditModal = (ep: PodcastEpisode) => {
    setEditingEpisode(ep);
    setEditTitle(ep.title);
    setEditCategory(ep.category || 'Engineering & Career');
    setEditDuration(ep.duration || '20:00');
    setEditSeries(ep.series || 'EduVibe Campus Talks');
    setEditHost(ep.host || ep.uploadedBy || '');
    setEditDescription(ep.description);
    setEditAudioFile(null);
    setEditThumbnailFile(null);
  };

  const handleSaveEditPodcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEpisode) return;

    try {
      setIsUploading(true);
      let audioUrl = editingEpisode.audioUrl;
      if (editAudioFile) {
        addToast('info', 'Uploading new audio file to Firebase Storage...');
        audioUrl = await uploadFileToStorage(editAudioFile, 'podcasts');
      }

      let thumbnailUrl = editingEpisode.thumbnailUrl || '';
      if (editThumbnailFile) {
        thumbnailUrl = await uploadFileToStorage(editThumbnailFile, 'podcast_thumbnails');
      }

      await updatePodcastInFirestore(editingEpisode.id, {
        title: editTitle.trim() || editingEpisode.title,
        description: editDescription.trim() || editingEpisode.description,
        category: editCategory.trim() || editingEpisode.category,
        duration: editDuration.trim() || editingEpisode.duration,
        series: editSeries.trim() || editingEpisode.series,
        host: editHost.trim() || editingEpisode.host,
        audioUrl,
        thumbnailUrl,
      });

      setEditingEpisode(null);
      setEditAudioFile(null);
      setEditThumbnailFile(null);
      addToast('success', 'Podcast episode updated successfully!');
    } catch (err: any) {
      addToast('error', err.message || 'Failed to update podcast episode.');
    } finally {
      setIsUploading(false);
    }
  };

  const formatEpisodeCountText = (count: number) => {
    if (count === 1) return '1 Episode';
    return `${count} Episodes`;
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      {/* Banner */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-purple-950 text-white p-6 sm:p-8 rounded-3xl shadow-xl border border-purple-800/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-fuchsia-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-800/80 border border-purple-500/30 text-purple-200 text-xs font-extrabold uppercase tracking-widest shadow-xs">
              <Podcast className="w-3.5 h-3.5 text-purple-300" />
              <span>EduVibe Radio On-Demand Library</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
              Campus Podcasts & Talks
            </h2>
            <p className="text-xs sm:text-sm text-purple-200/80 font-medium leading-relaxed">
              Listen anytime to podcasts published by college administrators and approved Radio Hosts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-4 py-3 bg-white/10 rounded-2xl border border-white/15 text-xs font-bold text-purple-200 backdrop-blur-md">
              <p className="text-[10px] uppercase font-extrabold text-purple-300">Library Size</p>
              <p className="text-sm font-black text-white">{formatEpisodeCountText(episodes.length)}</p>
            </div>

            {canPublishPodcast && (
              <button
                onClick={() => setIsUploadModalOpen(true)}
                className="px-4 py-3 bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white font-extrabold text-xs rounded-2xl shadow-xl flex items-center gap-2 transition active:scale-95"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Upload Podcast</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Hidden HTML5 Audio Element for Podcast Playback */}
      <audio
        ref={podcastAudioRef}
        src={activeEpisode?.audioUrl || ''}
        className="podcast-html5-player hidden"
        onTimeUpdate={() => {
          if (podcastAudioRef.current) {
            setCurrentTime(podcastAudioRef.current.currentTime);
          }
        }}
        onLoadedMetadata={() => {
          if (podcastAudioRef.current) {
            setDuration(podcastAudioRef.current.duration || 0);
          }
        }}
        onEnded={() => setIsPlaying(false)}
        onError={() => {
          setIsPlaying(false);
          addToast('warning', 'Audio unavailable for this podcast episode.');
        }}
      />

      {/* Active Podcast Player Sticky Widget */}
      {activeEpisode && Boolean(activeEpisode.audioUrl && activeEpisode.audioUrl.trim().length > 0) && (
        <div className="p-5 rounded-3xl bg-gradient-to-r from-purple-950 via-purple-900 to-indigo-950 text-white shadow-2xl border border-purple-700/50 flex flex-col md:flex-row items-center justify-between gap-4 animate-slide-up">
          <div className="flex items-center gap-4 w-full md:w-auto">
            <button
              onClick={toggleMainPlay}
              className="p-3.5 bg-purple-500 hover:bg-purple-400 text-white rounded-2xl shadow-lg transition shrink-0 active:scale-95"
              title={isPlaying ? 'Pause Podcast' : 'Play Podcast'}
            >
              {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
            </button>
            <div className="min-w-0 flex-1">
              <span className="text-[10px] uppercase font-bold text-purple-300 tracking-wider">
                Now Playing Episode (Independent Player)
              </span>
              <h4 className="text-sm sm:text-base font-extrabold text-white truncate max-w-sm sm:max-w-md">
                {activeEpisode.title}
              </h4>
              <p className="text-xs text-purple-200/80">
                Uploaded By: {activeEpisode.uploadedBy} • {formatTime(currentTime)} / {formatTime(duration)}
              </p>
            </div>
          </div>

          {/* Seek Bar & Audio Controls */}
          <div className="flex items-center gap-3 w-full md:w-1/3">
            <input
              type="range"
              min="0"
              max={duration || 100}
              step="0.1"
              value={currentTime}
              onChange={handleSeek}
              className="w-full accent-purple-400 h-1.5 bg-purple-950/60 rounded-lg cursor-pointer"
            />
            <button
              onClick={toggleMute}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-purple-200 hover:text-white transition"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end shrink-0">
            <span className="text-xs font-bold text-purple-200 flex items-center gap-1 bg-white/10 px-3 py-1.5 rounded-xl border border-white/10">
              <Headphones className="w-3.5 h-3.5 text-purple-300" />
              {activeEpisode.plays} Listens
            </span>
            <button
              onClick={() => handleLike(activeEpisode)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 ${
                activeEpisode.likedByUsers?.includes(userIdentifier)
                  ? 'bg-rose-500 border-rose-400 text-white shadow-md'
                  : 'bg-white/10 border-white/20 text-purple-200 hover:text-white'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${activeEpisode.likedByUsers?.includes(userIdentifier) ? 'fill-current' : ''}`} />
              <span>{activeEpisode.likes} Likes</span>
            </button>
          </div>
        </div>
      )}

      {/* Episodes Grid or Empty State */}
      {episodes.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-purple-100 shadow-xl space-y-3 my-6">
          <div className="w-16 h-16 bg-purple-50 rounded-2xl border border-purple-100 flex items-center justify-center mx-auto text-purple-600 shadow-inner">
            <Podcast className="w-8 h-8 text-purple-500" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xl font-extrabold text-slate-900">No Podcasts Available</h3>
            <p className="text-sm font-medium text-slate-500 max-w-md mx-auto">
              Podcasts will appear here after they are published by the Admin or an approved Radio Host.
            </p>
          </div>
          {canPublishPodcast && (
            <button
              onClick={() => setIsUploadModalOpen(true)}
              className="px-5 py-3 bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-xs rounded-2xl shadow-md inline-flex items-center gap-2 transition"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Upload First Podcast</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {episodes.map((ep) => {
            const isCurrentActive = activeEpisode?.id === ep.id;
            const isLiked = ep.likedByUsers?.includes(userIdentifier);

            return (
              <div
                key={ep.id}
                className={`rounded-3xl bg-white border shadow-md transition hover:shadow-xl flex flex-col justify-between overflow-hidden ${
                  isCurrentActive ? 'border-purple-500 ring-2 ring-purple-400/30' : 'border-purple-100'
                }`}
              >
                {/* Cover Header */}
                <div className={`p-6 bg-gradient-to-tr ${ep.coverGradient || 'from-purple-900 to-indigo-950'} text-white space-y-3 relative min-h-[160px] flex flex-col justify-between overflow-hidden`}>
                  {Boolean(ep.thumbnailUrl && ep.thumbnailUrl.trim().length > 0) && (
                    <div className="absolute inset-0 z-0">
                      <img
                        src={ep.thumbnailUrl?.trim()}
                        alt={ep.title}
                        className="w-full h-full object-cover opacity-35 mix-blend-overlay transition-opacity duration-300"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    </div>
                  )}

                  <div className="relative z-10 flex items-center justify-between text-xs font-bold text-purple-200">
                    <span className="px-2.5 py-0.5 rounded-full bg-white/10 backdrop-blur-md border border-white/10">
                      {ep.category}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-1 bg-black/20 px-2 py-0.5 rounded-md">
                        <Clock className="w-3.5 h-3.5" />
                        {ep.duration}
                      </span>
                      {canPublishPodcast && (
                        <div className="flex items-center gap-1 bg-black/40 backdrop-blur-md px-2 py-0.5 rounded-md">
                          <button
                            onClick={() => handleOpenEditModal(ep)}
                            className="p-1 hover:text-purple-300 transition"
                            title="Edit Podcast"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeletePodcast(ep.id, ep.title)}
                            className="p-1 hover:text-rose-400 transition"
                            title="Delete Podcast"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="relative z-10 space-y-1 pr-12">
                    <h3 className="text-lg font-extrabold leading-snug line-clamp-2">{ep.title}</h3>
                    <p className="text-xs text-purple-200/80">Series: {ep.series || 'Campus Special'}</p>
                  </div>

                  {/* Play Button */}
                  {(() => {
                    const hasAudio = Boolean(ep.audioUrl && ep.audioUrl.trim().length > 0);
                    return (
                      <button
                        onClick={() => handleTogglePlay(ep)}
                        disabled={!hasAudio}
                        className={`absolute bottom-4 right-4 z-20 p-3 text-white rounded-2xl shadow-xl transition transform ${
                          hasAudio
                            ? 'bg-purple-500 hover:bg-purple-400 hover:scale-105 active:scale-95 cursor-pointer'
                            : 'bg-slate-500/50 cursor-not-allowed opacity-60'
                        }`}
                        title={
                          hasAudio
                            ? (isCurrentActive && isPlaying ? 'Pause Podcast' : 'Play Podcast')
                            : 'Audio unavailable for this podcast'
                        }
                      >
                        {isCurrentActive && isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                      </button>
                    );
                  })()}
                </div>

                {/* Body details */}
                <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{ep.description}</p>

                    <div className="pt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-semibold">
                      <span className="px-2.5 py-1 bg-purple-50 text-purple-900 rounded-lg border border-purple-100 font-bold">
                        Uploaded By: {ep.uploadedBy || ep.host}
                      </span>
                      <span className="px-2.5 py-1 bg-slate-50 text-slate-700 rounded-lg border border-slate-200">
                        Date: {ep.date}
                      </span>
                    </div>
                  </div>

                  {/* Real-Time User Engagement Counters */}
                  <div className="pt-3 border-t border-purple-100 flex items-center justify-between text-xs text-slate-600 font-extrabold">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1.5 text-purple-900">
                        <Headphones className="w-4 h-4 text-purple-600" />
                        <span>👂 {ep.plays} Listens</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-rose-600">
                        <Heart className="w-4 h-4 text-rose-500 fill-rose-100" />
                        <span>❤️ {ep.likes} Likes</span>
                      </span>
                    </div>

                    <button
                      onClick={() => handleLike(ep)}
                      className={`px-3 py-1.5 rounded-xl border transition flex items-center gap-1 ${
                        isLiked
                          ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                          : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
                      <span>{isLiked ? 'Liked' : 'Like'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Podcast Modal */}
      {isUploadModalOpen && canPublishPodcast && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-purple-100 space-y-5 relative my-8">
            <button
              onClick={() => setIsUploadModalOpen(false)}
              className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-100 text-purple-900 rounded-full text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-purple-700" />
                <span>Station Podcast Manager</span>
              </div>
              <h3 className="text-xl font-extrabold text-slate-900">Upload Campus Podcast</h3>
              <p className="text-xs text-slate-500">
                Publish recorded radio shows, student audio interviews, or tech talks.
              </p>
            </div>

            <form onSubmit={handlePublishPodcast} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Podcast Title *
                </label>
                <input
                  type="text"
                  value={podTitle}
                  onChange={(e) => setPodTitle(e.target.value)}
                  placeholder="e.g. Masterclass: Generative AI Projects & Code Review"
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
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
                  className="w-full px-3 py-2 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 cursor-pointer file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-100 file:text-purple-800 hover:file:bg-purple-200"
                />
                {podAudioFile && (
                  <p className="mt-1 text-[11px] text-emerald-600 font-semibold">
                    Selected audio: {podAudioFile.name}
                  </p>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Thumbnail Image (Optional)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPodThumbnailFile(e.target.files?.[0] || null)}
                  className="w-full px-3 py-2 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 cursor-pointer file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-100 file:text-purple-800 hover:file:bg-purple-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <select
                    value={podCategory}
                    onChange={(e) => setPodCategory(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                  >
                    <option value="Engineering & Career">Engineering & Career</option>
                    <option value="Tech & AI">Tech & AI</option>
                    <option value="Entertainment">Entertainment</option>
                    <option value="Campus Life">Campus Life</option>
                    <option value="Alumni Spotlight">Alumni Spotlight</option>
                    <option value="Music & Arts">Music & Arts</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Duration
                  </label>
                  <input
                    type="text"
                    value={podDuration}
                    onChange={(e) => setPodDuration(e.target.value)}
                    placeholder="e.g. 24:15"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Series / Show Name
                </label>
                <input
                  type="text"
                  value={podSeries}
                  onChange={(e) => setPodSeries(e.target.value)}
                  placeholder="e.g. TechWave Weekly / Hostel Confessions"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Description *
                </label>
                <textarea
                  value={podDescription}
                  onChange={(e) => setPodDescription(e.target.value)}
                  placeholder="Provide episode details, topics discussed, and guest speakers..."
                  rows={3}
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isUploading}
                className="w-full py-3.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{isUploading ? 'Uploading Podcast...' : 'Publish Podcast to Library'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Podcast Modal */}
      {editingEpisode && canPublishPodcast && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-purple-100 space-y-5 relative my-8">
            <button
              onClick={() => setEditingEpisode(null)}
              className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-100 text-purple-900 rounded-full text-xs font-bold">
                <Edit3 className="w-3.5 h-3.5 text-purple-700" />
                <span>Edit Podcast Episode</span>
              </div>
              <h3 className="text-xl font-extrabold text-slate-900">Update Episode Details</h3>
            </div>

            <form onSubmit={handleSaveEditPodcast} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Podcast Title *
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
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
                  onChange={(e) => setEditAudioFile(e.target.files?.[0] || null)}
                  className="w-full px-3 py-2 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 cursor-pointer file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-100 file:text-purple-800 hover:file:bg-purple-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Duration
                  </label>
                  <input
                    type="text"
                    value={editDuration}
                    onChange={(e) => setEditDuration(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Series
                  </label>
                  <input
                    type="text"
                    value={editSeries}
                    onChange={(e) => setEditSeries(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Host / Speaker
                  </label>
                  <input
                    type="text"
                    value={editHost}
                    onChange={(e) => setEditHost(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Description *
                </label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={3}
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isUploading}
                className="w-full py-3.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{isUploading ? 'Saving Changes...' : 'Save Podcast Changes'}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
