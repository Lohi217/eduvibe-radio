import React, { useState } from 'react';
import { Radio, Sparkles, Volume2, VolumeX } from 'lucide-react';

interface AudioWaveLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
}

export const AudioWaveLogo: React.FC<AudioWaveLogoProps> = ({
  size = 'md',
  showSubtitle = true,
}) => {
  const [isPlaying, setIsPlaying] = useState(true);

  const iconSizes = {
    sm: 'w-6 h-6',
    md: 'w-8 h-8',
    lg: 'w-11 h-11',
  };

  const titleSizes = {
    sm: 'text-xl',
    md: 'text-2xl sm:text-3xl',
    lg: 'text-3xl sm:text-4xl',
  };

  return (
    <div className="flex flex-col items-center justify-center select-none text-center">
      {/* Top Badge & Logo Icon Box */}
      <div className="relative mb-3 flex items-center justify-center">
        {/* Glow backdrop */}
        <div className="absolute -inset-2 rounded-full bg-gradient-to-r from-purple-600 via-indigo-500 to-fuchsia-500 opacity-30 blur-lg animate-pulse-glow" />

        {/* Main Logo Disc Container */}
        <div className="relative flex items-center justify-center p-3.5 bg-gradient-to-tr from-purple-900 via-purple-700 to-indigo-600 rounded-2xl shadow-xl shadow-purple-500/20 border border-purple-400/30 text-white">
          <div className="flex items-center gap-2">
            <Radio className={`${iconSizes[size]} text-purple-200 animate-pulse`} />

            {/* Dynamic Sound Wave Bars */}
            <div
              onClick={() => setIsPlaying(!isPlaying)}
              className="flex items-end justify-center gap-1 h-7 px-1.5 cursor-pointer title='Click to toggle audio wave motion'"
            >
              <div
                className={`w-1 bg-purple-200 rounded-full ${
                  isPlaying ? 'animate-soundwave-1' : 'h-2'
                }`}
              />
              <div
                className={`w-1 bg-purple-300 rounded-full ${
                  isPlaying ? 'animate-soundwave-3' : 'h-4'
                }`}
              />
              <div
                className={`w-1 bg-white rounded-full ${
                  isPlaying ? 'animate-soundwave-2' : 'h-6'
                }`}
              />
              <div
                className={`w-1 bg-purple-300 rounded-full ${
                  isPlaying ? 'animate-soundwave-4' : 'h-3'
                }`}
              />
              <div
                className={`w-1 bg-purple-200 rounded-full ${
                  isPlaying ? 'animate-soundwave-5' : 'h-2'
                }`}
              />
            </div>
          </div>

          {/* Sound Toggle Indicator */}
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            className="absolute -top-1 -right-1 p-1 bg-purple-950/80 hover:bg-purple-900 text-purple-200 rounded-full border border-purple-400/40 text-xs shadow transition"
            title={isPlaying ? 'Pause Wave Animation' : 'Resume Wave Animation'}
          >
            {isPlaying ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Brand Name with Gradient */}
      <div className="flex items-center justify-center gap-1.5">
        <h1 className={`font-black tracking-tight text-slate-900 ${titleSizes[size]}`}>
          Campus<span className="bg-gradient-to-r from-purple-600 via-indigo-600 to-fuchsia-600 bg-clip-text text-transparent">Wave</span>
        </h1>
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200 uppercase tracking-widest shadow-xs">
          98.5 FM
        </span>
      </div>

      {/* Subtitle / Tagline */}
      {showSubtitle && (
        <p className="mt-1 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium text-purple-900/70">
          <Sparkles className="w-3.5 h-3.5 text-purple-600 animate-spin" style={{ animationDuration: '6s' }} />
          <span>College Radio Station</span>
        </p>
      )}
    </div>
  );
};
