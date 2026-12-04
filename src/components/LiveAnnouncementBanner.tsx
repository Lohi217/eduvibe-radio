import React, { useEffect, useRef, useState } from 'react';
import { useRadioStream } from '../context/RadioStreamContext';
import { getCurrentSession } from '../services/authService';
import { Volume2, VolumeX, Radio, Mic, Pause, Play, AlertCircle } from 'lucide-react';

export const LiveAnnouncementBanner: React.FC = () => {
  const { liveAnnouncement, updateAnnouncementTimer } = useRadioStream();
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Sync Timer when live broadcast is active
  useEffect(() => {
    if (!liveAnnouncement.isLive || liveAnnouncement.isPaused) return;

    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - liveAnnouncement.startTime) / 1000);
      updateAnnouncementTimer(elapsed > 0 ? elapsed : 0);
    }, 1000);

    return () => clearInterval(interval);
  }, [liveAnnouncement.isLive, liveAnnouncement.isPaused, liveAnnouncement.startTime, updateAnnouncementTimer]);

  if (!liveAnnouncement.isLive) return null;

  const mins = Math.floor(liveAnnouncement.elapsedSeconds / 60);
  const secs = Math.floor(liveAnnouncement.elapsedSeconds % 60);
  const formattedTimer = `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white shadow-2xl border-b-2 border-red-400/30 animate-in slide-in-from-top duration-300">
      <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Left Side: Live Badge & Speaker Info */}
        <div className="flex items-center gap-3 sm:gap-4 text-center sm:text-left">
          <div className="relative flex items-center justify-center">
            <span className="relative flex h-4 w-4">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
              <span className="relative inline-flex rounded-full h-4 w-4 bg-white"></span>
            </span>
            <div className="ml-2 px-2.5 py-0.5 rounded-full bg-black/30 backdrop-blur-md border border-white/20 text-xs font-black tracking-wider uppercase flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5 text-red-200 animate-pulse" />
              <span>LIVE ANNOUNCEMENT</span>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h3 className="font-extrabold text-sm sm:text-base tracking-tight text-white drop-shadow-sm">
                {liveAnnouncement.title || 'Campus Special Voice Notice'}
              </h3>
              <span className="text-xs px-2 py-0.5 rounded bg-white/20 font-medium text-white/90">
                Announced by: <strong className="text-white">{liveAnnouncement.speakerName || 'Admin'}</strong>
                {liveAnnouncement.speakerRole ? ` (${liveAnnouncement.speakerRole})` : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Center/Right: Visualizer, Status & Timer */}
        <div className="flex items-center gap-4">
          {/* Animated Equalizer Waveform */}
          {!liveAnnouncement.isPaused ? (
            <div className="flex items-center gap-1 h-5 px-3 py-1 bg-black/20 rounded-lg border border-white/10">
              <span className="w-1 bg-white rounded-full animate-bounce h-3"></span>
              <span className="w-1 bg-white rounded-full animate-bounce h-5 delay-75"></span>
              <span className="w-1 bg-white rounded-full animate-bounce h-2 delay-150"></span>
              <span className="w-1 bg-white rounded-full animate-bounce h-4 delay-200"></span>
              <span className="w-1 bg-white rounded-full animate-bounce h-3 delay-100"></span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/30 text-amber-100 rounded-lg text-xs font-bold border border-amber-300/30">
              <Pause className="w-3.5 h-3.5" />
              <span>BROADCAST PAUSED</span>
            </div>
          )}

          {/* Microphone Timer */}
          <div className="font-mono text-xs sm:text-sm font-black bg-black/40 px-3 py-1 rounded-lg border border-white/20 tracking-wider">
            ⏱️ {formattedTimer}
          </div>

          {/* Mute Audio Toggle for Listener */}
          <button
            onClick={() => setIsAudioMuted(!isAudioMuted)}
            className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-all font-semibold text-xs flex items-center gap-1"
            title={isAudioMuted ? 'Unmute Live Announcement' : 'Mute Live Announcement'}
          >
            {isAudioMuted ? (
              <>
                <VolumeX className="w-4 h-4 text-red-200" />
                <span className="hidden md:inline">Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4" />
                <span className="hidden md:inline">Live Audio</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
