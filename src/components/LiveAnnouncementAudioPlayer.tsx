import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Volume2, VolumeX, AlertCircle, Loader2 } from 'lucide-react';

interface LiveAnnouncementAudioPlayerProps {
  audioUrl: string;
  announcementTitle?: string;
  className?: string;
  autoPlay?: boolean;
  onEnded?: () => void;
}

export const LiveAnnouncementAudioPlayer: React.FC<LiveAnnouncementAudioPlayerProps> = ({
  audioUrl,
  announcementTitle,
  className = '',
  autoPlay = false,
  onEnded,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Resolved audio URL strictly from Firestore Live Announcements audioUrl prop
  const resolvedUrl = audioUrl && typeof audioUrl === 'string' && audioUrl.trim().length > 0 ? audioUrl.trim() : '';

  useEffect(() => {
    setIsPlaying(false);
    setIsLoading(false);
    setCurrentTime(0);
    setHasError(false);
    setErrorMessage(null);
  }, [resolvedUrl]);

  // Handle autoPlay when autoPlay prop is true and resolvedUrl is available
  useEffect(() => {
    if (autoPlay && resolvedUrl && audioRef.current) {
      console.log('[LiveAnnouncementAudioPlayer] Auto-playing audioUrl:', resolvedUrl, 'for announcement:', announcementTitle);
      setIsLoading(true);
      // Pause any other playing HTML5 announcement audio elements on the page
      document.querySelectorAll('audio.live-announcement-html5-player').forEach((el) => {
        if (el !== audioRef.current && el instanceof HTMLAudioElement) {
          el.pause();
        }
      });

      audioRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsLoading(false);
          setHasError(false);
          setErrorMessage(null);
        })
        .catch((err) => {
          console.error('[LiveAnnouncementAudioPlayer] HTML5 autoPlay error:', err);
          setIsPlaying(false);
          setIsLoading(false);
        });
    }
  }, [autoPlay, resolvedUrl, announcementTitle]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!resolvedUrl) {
      setHasError(true);
      setErrorMessage('No audio URL specified for this announcement.');
      return;
    }

    const audio = audioRef.current;
    if (!audio) {
      setHasError(true);
      setErrorMessage('Audio element is not ready.');
      return;
    }

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      console.log('[LiveAnnouncementAudioPlayer] User toggled play for audioUrl:', resolvedUrl, 'announcement:', announcementTitle);
      setIsLoading(true);
      setHasError(false);
      setErrorMessage(null);

      // Pause any other playing HTML5 announcement audio elements on the page
      document.querySelectorAll('audio.live-announcement-html5-player').forEach((el) => {
        if (el !== audio && el instanceof HTMLAudioElement) {
          el.pause();
        }
      });

      // Explicit user interaction -> call audio.play()
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsLoading(false);
          setHasError(false);
          setErrorMessage(null);
        })
        .catch((err) => {
          console.error('[LiveAnnouncementAudioPlayer] HTML5 playback error:', err);
          setIsPlaying(false);
          setIsLoading(false);
          setHasError(true);
          setErrorMessage('Failed to play audio. Please check audio URL or format.');
        });
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration || 0);
      setHasError(false);
      setErrorMessage(null);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (audioRef.current) {
      const nextMute = !isMuted;
      audioRef.current.muted = nextMute;
      setIsMuted(nextMute);
    }
  };

  const handleError = (e: React.SyntheticEvent<HTMLAudioElement, Event>) => {
    setIsLoading(false);
    setIsPlaying(false);
    setHasError(true);
    const mediaError = (e.currentTarget as HTMLAudioElement).error;
    let msg = 'Failed to load audio file.';
    if (mediaError) {
      if (mediaError.code === 1) msg = 'Audio playback aborted.';
      else if (mediaError.code === 2) msg = 'Network error while loading audio.';
      else if (mediaError.code === 3) msg = 'Audio decoding error.';
      else if (mediaError.code === 4) msg = 'Audio format not supported or URL invalid.';
    }
    setErrorMessage(msg);
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className={`bg-red-50/90 rounded-2xl p-3 border border-red-100 shadow-xs space-y-2.5 ${className}`}>
      {/* Hidden HTML5 Audio Element for dedicated Live Announcement playback - ONLY rendered when resolvedUrl exists */}
      {Boolean(resolvedUrl) && (
        <audio
          ref={audioRef}
          src={resolvedUrl}
          className="live-announcement-html5-player hidden"
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onLoadStart={() => setIsLoading(true)}
          onCanPlay={() => setIsLoading(false)}
          onPlaying={() => {
            setIsLoading(false);
            setIsPlaying(true);
            setHasError(false);
            setErrorMessage(null);
          }}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(0);
            if (onEnded) onEnded();
          }}
          onError={handleError}
        />
      )}

      {/* Main Playback Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            disabled={!resolvedUrl || isLoading}
            className={`w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-white shadow-md transition-all shrink-0 ${
              !resolvedUrl
                ? 'bg-slate-400 cursor-not-allowed opacity-60'
                : isLoading
                ? 'bg-red-500 cursor-wait'
                : isPlaying
                ? 'bg-red-700 hover:bg-red-800 ring-2 ring-red-400/50 active:scale-95'
                : 'bg-red-600 hover:bg-red-500 active:scale-95'
            }`}
            title={
              !resolvedUrl
                ? 'Audio URL is missing for this announcement'
                : isLoading
                ? 'Loading audio...'
                : isPlaying
                ? 'Pause Live Announcement'
                : 'Play Live Announcement'
            }
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin text-white" />
            ) : isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>

          <div>
            <p className="text-xs font-black text-slate-900 line-clamp-1">
              {isLoading
                ? '⏳ Loading Announcement Audio...'
                : isPlaying
                ? '▶ Live Announcement Playing'
                : (announcementTitle || 'Live Announcement Audio')}
            </p>
            <p className="text-[10px] text-slate-500 font-bold">
              {formatTime(currentTime)} / {formatTime(duration)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          disabled={!resolvedUrl}
          className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-100/60 rounded-xl transition disabled:opacity-40 disabled:cursor-not-allowed"
          title={isMuted ? 'Unmute' : 'Mute'}
        >
          {isMuted ? <VolumeX className="w-4 h-4 text-red-600" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Seek/Progress Bar */}
      <div className="flex items-center gap-2">
        <input
          type="range"
          min="0"
          max={duration || 100}
          value={currentTime}
          onChange={handleSeek}
          disabled={!resolvedUrl || isLoading}
          className="w-full h-1.5 bg-red-200/80 rounded-lg appearance-none cursor-pointer accent-red-600 disabled:opacity-40 disabled:cursor-not-allowed"
        />
      </div>

      {(!resolvedUrl || hasError || errorMessage) && (
        <p className="text-[11px] font-bold text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-xl border border-amber-200 flex items-center gap-1.5 shadow-2xs">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{errorMessage || 'Audio URL is missing or invalid for this announcement. Please specify a valid audio file URL.'}</span>
        </p>
      )}
    </div>
  );
};
