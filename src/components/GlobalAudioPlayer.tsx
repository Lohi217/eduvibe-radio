import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useRadioStream } from '../context/RadioStreamContext';
import { useActiveListeners } from '../context/ListenerContext';
import { resolveAudioUrl } from '../services/firestoreService';
import { LIVE_STREAM_URL } from '../config/radio';
import { Radio, Play, AlertCircle } from 'lucide-react';

export const GlobalAudioPlayer: React.FC = () => {
  const { startListening, stopListening } = useActiveListeners();
  const {
    streamUrl,
    isLiveStreamActive,
    currentSong,
    isPlaying,
    volume,
    isMuted,
    seekTimeTarget,
    liveAnnouncement,
    isAnnouncementAudioPlaying,
    repeatMode,
    skipNext,
    updateProgress,
    clearSeekTarget,
  } = useRadioStream();

  const isAnnouncementActive = liveAnnouncement.isLive || Boolean(isAnnouncementAudioPlaying);

  const liveStreamSrc = LIVE_STREAM_URL;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Persistent refs to track currently loaded audio src and last skipped url
  const currentLoadedSrcRef = useRef<string>('');
  const lastSkippedUrlRef = useRef<string | null>(null);
  const announcementAudioRef = useRef<HTMLAudioElement | null>(null);

  const rawCandidate = currentSong?.src || streamUrl || '';
  const resolvedCandidate = resolveAudioUrl(rawCandidate);

  const isValidUrl = (url?: string | null): boolean => {
    if (!url || typeof url !== 'string' || url.trim() === '') return false;
    const trimmed = url.trim();
    if (trimmed.startsWith('blob:')) return false;
    return (
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('/') ||
      trimmed.startsWith('./') ||
      trimmed.startsWith('data:audio')
    );
  };

  const isValidAnnouncementAudioSource = (url?: string | null): boolean => {
    if (!url || typeof url !== 'string') return false;
    const trimmed = url.trim();
    if (trimmed.length === 0) return false;
    // Live announcements must NOT use LIVE_STREAM_URL or live Icecast stream
    if (trimmed === LIVE_STREAM_URL) return false;
    if (trimmed.startsWith('blob:')) return false;
    return (
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('/') ||
      trimmed.startsWith('./') ||
      trimmed.startsWith('data:audio')
    );
  };

  const validSrc = isValidUrl(resolvedCandidate) ? resolvedCandidate.trim() : '';

  // Calculate live position based on songStartTime (startedAt)
  const calculateLivePosition = useCallback((): number => {
    const songStartTime = currentSong?.startedAt;
    if (!songStartTime || !isPlaying) return 0;
    const elapsed = (Date.now() - songStartTime) / 1000;
    return Math.max(0, elapsed);
  }, [currentSong?.startedAt, isPlaying]);

  // Safe seek helper matching specification
  const performSeek = useCallback((audio: HTMLAudioElement, targetTime: number) => {
    if (!Number.isFinite(targetTime) || targetTime < 0) return;
    try {
      const maxDuration = Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : (currentSong?.durationSeconds || 600);
      const safeTime = Math.min(targetTime, Math.max(0, maxDuration - 0.5));
      if (Math.abs((audio.currentTime || 0) - safeTime) > 0.5) {
        audio.currentTime = safeTime;
        console.log(`[GlobalAudioPlayer] Synchronized HTML audio currentTime to ${safeTime}s (target: ${targetTime}s)`);
      }
    } catch (e: any) {
      console.warn('[GlobalAudioPlayer] Could not set currentTime:', e?.message || String(e));
    }
  }, [currentSong?.durationSeconds]);

  // 1. Initialize & sync audio element src ONLY when validSrc actually changes to a different song URL
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !validSrc) return;

    if (currentLoadedSrcRef.current !== validSrc) {
      console.log('[GlobalAudioPlayer] Loading new audio src track:', validSrc);
      currentLoadedSrcRef.current = validSrc;
      audio.src = validSrc;
      audio.load();
      setAudioError(null);
    }
  }, [validSrc]);

  // 2. Control playback (play / pause) and sync live position on join / track start / resume
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !validSrc) return;

    let isMounted = true;

    const syncAndPlay = () => {
      if (!isMounted || !audioRef.current) return;

      const audio = audioRef.current;
      const livePosition = calculateLivePosition();
      const dur = Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : (currentSong?.durationSeconds || 0);

      // Check if song duration exceeded
      if (dur > 0 && livePosition >= dur) {
        console.log('[GlobalAudioPlayer] Live position exceeds song duration, skipping to next track');
        if (lastSkippedUrlRef.current !== validSrc) {
          lastSkippedUrlRef.current = validSrc;
          skipNext();
        }
        return;
      }

      // Always set audio.currentTime = livePosition before play
      if (audio.paused || Math.abs((audio.currentTime || 0) - livePosition) > 1.5) {
        performSeek(audio, livePosition);
      }

      if (audio.paused) {
        console.log('[GlobalAudioPlayer] Starting playback at calculated position:', livePosition, 'url:', validSrc);
        audio
          .play()
          .then(() => {
            if (!isMounted) return;
            setAutoplayBlocked(false);
            setAudioError(null);
            startListening();
            // Ensure position wasn't reset by browser on initial play
            const currentLivePos = calculateLivePosition();
            if (Math.abs((audio.currentTime || 0) - currentLivePos) > 1.5) {
              performSeek(audio, currentLivePos);
            }
          })
          .catch((err: any) => {
            if (!isMounted) return;
            stopListening();
            if (err?.name === 'NotAllowedError' || err?.name === 'AutoplayError') {
              setAutoplayBlocked(true);
            } else if (err?.name !== 'AbortError') {
              console.error('[GlobalAudioPlayer] Audio playback error for URL:', validSrc, err?.message || String(err));
              setAudioError('Unable to load audio');
              if (lastSkippedUrlRef.current !== validSrc) {
                lastSkippedUrlRef.current = validSrc;
                console.warn('[GlobalAudioPlayer] Automatically skipping unplayable song to next available track...');
                skipNext();
              }
            }
          });
      } else {
        startListening();
      }
    };

    if (isPlaying && isLiveStreamActive && !isAnnouncementActive) {
      if (audio.readyState >= 1) {
        syncAndPlay();
      } else {
        const handleMetadataReady = () => {
          syncAndPlay();
        };
        audio.addEventListener('loadedmetadata', handleMetadataReady, { once: true });
        audio.addEventListener('canplay', handleMetadataReady, { once: true });
        return () => {
          isMounted = false;
          audio.removeEventListener('loadedmetadata', handleMetadataReady);
          audio.removeEventListener('canplay', handleMetadataReady);
        };
      }
    } else {
      if (!audio.paused) {
        audio.pause();
      }
      stopListening();
    }

    return () => {
      isMounted = false;
    };
  }, [
    isPlaying,
    isLiveStreamActive,
    validSrc,
    isAnnouncementActive,
    currentSong?.startedAt,
    calculateLivePosition,
    performSeek,
    skipNext,
    startListening,
    stopListening,
  ]);

  // 3. Global user gesture unlock listener
  useEffect(() => {
    const unlockOnGesture = () => {
      const audio = audioRef.current;
      if (audio && isPlaying && !isAnnouncementActive && audio.paused && validSrc) {
        const livePos = calculateLivePosition();
        performSeek(audio, livePos);
        audio
          .play()
          .then(() => {
            setAutoplayBlocked(false);
            const currentLivePos = calculateLivePosition();
            if (Math.abs((audio.currentTime || 0) - currentLivePos) > 1.5) {
              performSeek(audio, currentLivePos);
            }
          })
          .catch(() => {});
      }

      const annAudio = announcementAudioRef.current;
      if (
        annAudio &&
        liveAnnouncement.isLive &&
        !liveAnnouncement.isPaused &&
        annAudio.paused &&
        isValidAnnouncementAudioSource(liveAnnouncement.announcementAudioUrl)
      ) {
        annAudio.play().catch(() => {});
      }
    };

    window.addEventListener('click', unlockOnGesture, { capture: true });
    window.addEventListener('pointerdown', unlockOnGesture, { capture: true });
    window.addEventListener('keydown', unlockOnGesture, { capture: true });

    return () => {
      window.removeEventListener('click', unlockOnGesture, { capture: true });
      window.removeEventListener('pointerdown', unlockOnGesture, { capture: true });
      window.removeEventListener('keydown', unlockOnGesture, { capture: true });
    };
  }, [
    isPlaying,
    isAnnouncementActive,
    validSrc,
    calculateLivePosition,
    performSeek,
    liveAnnouncement.isLive,
    liveAnnouncement.isPaused,
    liveAnnouncement.announcementAudioUrl,
  ]);

  // 4. Handle manual seek target commands
  useEffect(() => {
    const audio = audioRef.current;
    if (seekTimeTarget !== null && audio) {
      const targetTime = seekTimeTarget;
      clearSeekTarget();

      const doSeek = () => {
        performSeek(audio, targetTime);
      };

      if (audio.readyState >= 1) {
        doSeek();
      } else {
        audio.addEventListener('loadedmetadata', doSeek, { once: true });
      }
    }
  }, [seekTimeTarget, clearSeekTarget, performSeek]);

  // 5. Handle volume & mute settings for both song audio and announcement audio
  useEffect(() => {
    const numericVol = typeof volume === 'number' && Number.isFinite(volume) ? volume : 85;
    const normalizedVol = Math.min(1, Math.max(0, numericVol / 100));
    
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : normalizedVol;
      audioRef.current.muted = isMuted;
    }
    if (announcementAudioRef.current) {
      announcementAudioRef.current.volume = isMuted ? 0 : normalizedVol;
      announcementAudioRef.current.muted = isMuted;
    }
  }, [volume, isMuted]);

  // 6. Real-Time Live Announcement Audio Playback Control
  useEffect(() => {
    const annAudio = announcementAudioRef.current;
    if (!annAudio) return;

    if (liveAnnouncement.isLive && !liveAnnouncement.isPaused) {
      const rawAudioUrl = liveAnnouncement.announcementAudioUrl || liveStreamSrc;
      const isConfigured = Boolean(rawAudioUrl && typeof rawAudioUrl === 'string' && rawAudioUrl.trim().length > 0);

      if (isConfigured) {
        if (isValidAnnouncementAudioSource(rawAudioUrl)) {
          const targetSrc = rawAudioUrl!.trim();
          if (annAudio.src !== targetSrc) {
            annAudio.src = targetSrc;
            annAudio.load();
            annAudio.play().catch((err: any) => {
              if (err?.name === 'NotAllowedError' || err?.name === 'AutoplayError') {
                console.warn('[GlobalAudioPlayer] Announcement audio playback blocked or waiting for user gesture:', err?.message || String(err));
              } else if (err?.name !== 'AbortError') {
                console.warn('[GlobalAudioPlayer] Announcement audio playback error for source:', targetSrc, err?.message || String(err));
              }
            });
          } else if (annAudio.paused) {
            annAudio.play().catch((err: any) => {
              if (err?.name === 'NotAllowedError' || err?.name === 'AutoplayError') {
                console.warn('[GlobalAudioPlayer] Announcement audio playback blocked or waiting for user gesture:', err?.message || String(err));
              } else if (err?.name !== 'AbortError') {
                console.warn('[GlobalAudioPlayer] Announcement audio playback error for source:', targetSrc, err?.message || String(err));
              }
            });
          }
        } else {
          console.warn('[GlobalAudioPlayer] Announcement audio source is invalid:', rawAudioUrl, '- no playback triggered.');
          if (!annAudio.paused) {
            annAudio.pause();
          }
          if (annAudio.hasAttribute('src')) {
            annAudio.removeAttribute('src');
            annAudio.load();
          }
        }
      } else {
        // No announcement audio file attached (e.g. live voice/mic broadcast)
        // Safely clear src without calling play()
        if (!annAudio.paused) {
          annAudio.pause();
        }
        if (annAudio.hasAttribute('src')) {
          annAudio.removeAttribute('src');
          annAudio.load();
        }
      }
    } else {
      if (!annAudio.paused) {
        annAudio.pause();
        try {
          annAudio.currentTime = 0;
        } catch (e) {}
      }
      if (annAudio.hasAttribute('src')) {
        annAudio.removeAttribute('src');
        annAudio.load();
      }
    }
  }, [liveAnnouncement.isLive, liveAnnouncement.isPaused, liveAnnouncement.announcementAudioUrl]);

  const handleLoadedMetadata = () => {
    setAudioError(null);
    if (audioRef.current) {
      const dur = audioRef.current.duration || 0;
      if (Number.isFinite(dur) && dur > 0 && currentSong) {
        updateProgress(audioRef.current.currentTime || 0, dur);
      }
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      const cur = Number.isFinite(audioRef.current.currentTime) ? audioRef.current.currentTime : 0;
      const dur = Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0
        ? audioRef.current.duration
        : currentSong?.durationSeconds || 1;
      updateProgress(cur, dur);
    }
  };

  const handleEnded = () => {
    const audio = audioRef.current;
    if (repeatMode === 'one' && audio) {
      performSeek(audio, 0);
      audio.play().catch(() => {});
    } else {
      skipNext();
    }
  };

  const handleAudioError = (e: React.SyntheticEvent<HTMLAudioElement, Event>) => {
    const targetElement = e.currentTarget;
    const mediaErr = targetElement?.error;

    if (mediaErr && mediaErr.code === 1) {
      return;
    }

    const src = targetElement?.src || validSrc || rawCandidate || 'Unknown source';
    console.error(
      '[GlobalAudioPlayer] Audio media element failed to load exact URL:',
      src,
      'Error code:',
      mediaErr?.code || 'unknown',
      mediaErr?.message || ''
    );

    let reason = 'Audio unavailable';

    setAudioError(reason);
    if (isPlaying && lastSkippedUrlRef.current !== src) {
      lastSkippedUrlRef.current = src;
      console.warn('[GlobalAudioPlayer] Automatically skipping failed song URL to next available track...');
      skipNext();
    }
  };

  const handleManualUnlockAudio = () => {
    if (audioRef.current && validSrc) {
      const livePos = calculateLivePosition();
      performSeek(audioRef.current, livePos);
      audioRef.current
        .play()
        .then(() => {
          setAutoplayBlocked(false);
          setAudioError(null);
        })
        .catch((err: any) => console.error('[GlobalAudioPlayer] Unlock audio error:', err?.message || String(err)));
    }
  };

  return (
    <>
      <audio
        ref={audioRef}
        key="global-radio-audio-player"
        preload="auto"
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
        onError={handleAudioError}
      />

      <audio
        ref={announcementAudioRef}
        key="global-announcement-audio-player"
        preload="none"
      />

      {/* Floating unlock banner if browser blocked autoplay */}
      {autoplayBlocked && isPlaying && !liveAnnouncement.isLive && (
        <div className="fixed bottom-4 right-4 z-50 animate-bounce">
          <button
            onClick={handleManualUnlockAudio}
            className="px-5 py-3 bg-gradient-to-r from-purple-700 to-indigo-800 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-2xl border border-purple-400 flex items-center gap-2 hover:scale-105 active:scale-95 transition"
          >
            <Radio className="w-5 h-5 text-fuchsia-300 animate-pulse" />
            <span>Click to Join Live Campus Stream Audio</span>
            <Play className="w-4 h-4 text-emerald-400 fill-current ml-1" />
          </button>
        </div>
      )}

      {/* Audio banner if no valid URL or error */}
      {isPlaying && !validSrc && (
        <div className="fixed bottom-4 left-4 z-50 max-w-sm">
          <div className="px-4 py-3 bg-amber-950/90 border border-amber-500/80 text-amber-100 font-medium text-xs sm:text-sm rounded-xl shadow-xl flex items-center gap-2 backdrop-blur-md">
            <AlertCircle className="w-5 h-5 text-amber-300 shrink-0" />
            <span>No songs available</span>
          </div>
        </div>
      )}

      {audioError && isPlaying && validSrc && (
        <div className="fixed bottom-4 left-4 z-50 max-w-sm">
          <div className="px-4 py-3 bg-red-900/90 border border-red-500 text-red-100 font-medium text-xs sm:text-sm rounded-xl shadow-xl flex items-center gap-2 backdrop-blur-md">
            <AlertCircle className="w-5 h-5 text-red-300 shrink-0" />
            <span>{audioError}</span>
          </div>
        </div>
      )}
    </>
  );
};
