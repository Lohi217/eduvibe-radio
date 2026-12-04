import React from 'react';
import { Radio, Mic, Music, Users, Sparkles, Disc, Signal, Play, Pause } from 'lucide-react';
import { useActiveListeners } from '../context/ListenerContext';
import { useRadioStream } from '../context/RadioStreamContext';

export const RadioHeroPanel: React.FC = () => {
  const { startListening, stopListening, getFormattedListenerText } = useActiveListeners();
  const { currentSong, isLiveStreamActive, isPlaying, playSong, pauseSong } = useRadioStream();

  const songTitle = isLiveStreamActive ? (currentSong?.title || 'Campus Beats Vol 1') : 'Station Offline';
  const songArtist = isLiveStreamActive ? (currentSong?.artist || 'EduVibe Studio Band') : 'Waiting for Admin Broadcast';

  const handleTogglePlay = () => {
    if (!isLiveStreamActive) return;
    if (isPlaying) {
      pauseSong();
      stopListening();
    } else {
      playSong();
      startListening();
    }
  };

  return (
    <div className="relative overflow-hidden bg-gradient-to-br from-purple-950 via-purple-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 lg:p-10 flex flex-col justify-between shadow-2xl border border-purple-800/40 min-h-[480px]">
      {/* Decorative background glow circles */}
      <div className="absolute -top-24 -left-24 w-72 h-72 bg-purple-600/30 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-fuchsia-600/20 rounded-full blur-3xl pointer-events-none" />

      {/* Top Bar - Live Status & Signal Strength */}
      <div className="relative z-10 flex items-center justify-between">
        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold backdrop-blur-md ${
          isLiveStreamActive
            ? 'bg-purple-900/80 border-purple-500/30 text-rose-200'
            : 'bg-slate-900/80 border-slate-700/50 text-slate-400'
        }`}>
          <span className="relative flex h-2.5 w-2.5">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${isLiveStreamActive ? 'bg-rose-400' : 'bg-slate-400'} opacity-75`}></span>
            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${isLiveStreamActive ? 'bg-rose-500' : 'bg-slate-500'}`}></span>
          </span>
          <span className="tracking-wider uppercase font-bold">
            {isLiveStreamActive ? 'LIVE ON AIR' : 'OFFLINE'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-purple-300 bg-black/20 px-3 py-1.5 rounded-full border border-white/5">
          <Signal className={`w-3.5 h-3.5 ${isLiveStreamActive ? 'text-emerald-400' : 'text-slate-400'}`} />
          <span>{isLiveStreamActive ? '98.5 MHz • HD Stream' : 'Transmitter Standby'}</span>
        </div>
      </div>

      {/* Center Broadcast Info Card */}
      <div className="relative z-10 my-6">
        <div className="flex items-center gap-2 mb-2 text-purple-300 font-medium text-xs sm:text-sm">
          <Sparkles className="w-4 h-4 text-purple-400" />
          <span>College Radio Network</span>
        </div>

        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight">
          Tune into the Future of <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-300 via-fuchsia-300 to-indigo-200">Campus Broadcasting</span>
        </h2>

        <p className="mt-3 text-purple-200/80 text-sm sm:text-base leading-relaxed max-w-md">
          AI-generated playlists, live radio broadcasts, department announcements, and campus event streaming.
        </p>

        {/* Live Track Card */}
        <div className="mt-6 p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 shadow-lg">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="relative flex-shrink-0">
                <div className={`p-3 bg-gradient-to-tr from-purple-600 to-fuchsia-500 rounded-xl text-white shadow-md ${isLiveStreamActive && isPlaying ? 'animate-spin' : ''}`} style={{ animationDuration: '8s' }}>
                  <Disc className="w-6 h-6" />
                </div>
                <div className="absolute -bottom-1 -right-1 bg-purple-900 border border-purple-400 text-purple-200 p-0.5 rounded-full">
                  <Mic className="w-3 h-3" />
                </div>
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-purple-300">
                  {isLiveStreamActive ? 'Currently Streaming' : 'Station Offline'}
                </span>
                <h4 className="text-sm font-bold text-white">
                  {songTitle}
                </h4>
                <p className="text-xs text-purple-200/70">{songArtist}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={!isLiveStreamActive}
              className={`p-3 text-white rounded-xl transition shadow-lg flex-shrink-0 ${
                isLiveStreamActive
                  ? 'bg-purple-500 hover:bg-purple-400 shadow-purple-500/30'
                  : 'bg-slate-700/60 cursor-not-allowed opacity-60'
              }`}
              title={!isLiveStreamActive ? 'Station is Offline' : isPlaying ? 'Pause Stream' : 'Play Stream'}
            >
              {isPlaying && isLiveStreamActive ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>
          </div>

          {/* Equalizer Bar Visualization */}
          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-purple-200">
            <div className="flex items-center gap-1 h-5">
              {[60, 100, 40, 80, 30, 90, 50, 70, 40, 85, 45, 95].map((val, idx) => (
                <div
                  key={idx}
                  className={`w-1 rounded-full bg-purple-300 transition-all ${isLiveStreamActive && isPlaying ? 'animate-pulse' : 'h-1'}`}
                  style={{
                    height: isLiveStreamActive && isPlaying ? `${Math.max(20, (val * (idx % 2 === 0 ? 0.9 : 0.6)))}%` : '4px',
                    animationDuration: `${0.6 + (idx % 5) * 0.2}s`
                  }}
                />
              ))}
            </div>
            <div className={`flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${
              isLiveStreamActive && isPlaying
                ? 'text-purple-200 bg-purple-900/60 border-purple-400/30'
                : 'text-purple-300/70 bg-purple-950/40 border-purple-800/30'
            }`}>
              <Users className={`w-3.5 h-3.5 ${isLiveStreamActive && isPlaying ? 'text-purple-300 animate-pulse' : 'text-purple-400/50'}`} />
              <span>{getFormattedListenerText()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Features List */}
      <div className="relative z-10 pt-4 border-t border-purple-800/60 grid grid-cols-3 gap-2 text-center text-xs text-purple-200/90">
        <div className="p-2 rounded-xl bg-purple-900/40 border border-purple-700/30">
          <Radio className="w-4 h-4 mx-auto mb-1 text-purple-300" />
          <span className="font-semibold block truncate">Smart Radio</span>
        </div>
        <div className="p-2 rounded-xl bg-purple-900/40 border border-purple-700/30">
          <Music className="w-4 h-4 mx-auto mb-1 text-fuchsia-300" />
          <span className="font-semibold block truncate">AI Playlist</span>
        </div>
        <div className="p-2 rounded-xl bg-purple-900/40 border border-purple-700/30">
          <Mic className="w-4 h-4 mx-auto mb-1 text-indigo-300" />
          <span className="font-semibold block truncate">Campus Shows</span>
        </div>
      </div>
    </div>
  );
};
