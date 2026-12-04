import React, { useState } from 'react';
import { UserProfile } from '../types';
import { AudioWaveLogo } from './AudioWaveLogo';
import { LogOut, Radio, Mic, Heart, Music, Send, CheckCircle2, Volume2, Sparkles, User, ShieldAlert } from 'lucide-react';

interface LoggedInDashboardProps {
  user: UserProfile;
  onLogout: () => void;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const LoggedInDashboard: React.FC<LoggedInDashboardProps> = ({
  user,
  onLogout,
  addToast,
}) => {
  const [songRequest, setSongRequest] = useState('');
  const [requestedSongs, setRequestedSongs] = useState<string[]>([
    'Cyberpunk B.Tech LoFi - CSE Department',
    'Midnight Exam Chill Synth - ECE Labs',
  ]);
  const [isLiked, setIsLiked] = useState(false);

  const handleSendSongRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!songRequest.trim()) return;

    setRequestedSongs([songRequest, ...requestedSongs]);
    addToast('success', `Song request "${songRequest}" submitted to AI DJ Nova!`);
    setSongRequest('');
  };

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">
      {/* Top Welcome Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6 bg-white rounded-3xl shadow-xl border border-purple-100">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-gradient-to-tr from-purple-700 to-indigo-600 rounded-2xl flex items-center justify-center text-white font-extrabold text-xl shadow-lg shadow-purple-600/30">
            {user.name.charAt(0)}
          </div>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">{user.name}</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800 border border-purple-200 capitalize">
                {user.role}
              </span>
            </div>
            <p className="text-xs text-purple-900/70 font-medium">
              {user.department} • Roll No: {user.collegeId || 'N/A'}
            </p>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs sm:text-sm rounded-xl border border-rose-200 flex items-center gap-2 transition"
        >
          <LogOut className="w-4 h-4" />
          <span>Log Out (Back to Auth Screen)</span>
        </button>
      </div>

      {/* Main Broadcast Player Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Live Audio Player Card */}
        <div className="lg:col-span-2 bg-gradient-to-br from-purple-900 via-indigo-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2 px-3 py-1 bg-red-600 text-white font-bold text-xs rounded-full uppercase tracking-wider animate-pulse">
              <Radio className="w-3.5 h-3.5" />
              <span>LIVE BROADCAST • 98.5 FM</span>
            </div>
            <span className="text-xs font-semibold text-purple-300">AI Voice Synthesis Active</span>
          </div>

          <div className="my-6 text-left">
            <span className="text-xs uppercase tracking-widest text-purple-300 font-bold">Now Airing</span>
            <h3 className="text-2xl sm:text-3xl font-black text-white mt-1">
              "AI DJ Nova: Engineering Finals Chill & Study Beats"
            </h3>
            <p className="text-sm text-purple-200/80 mt-2">
              Hosted by CampusWave AI • Direct Feed to College Hostels & Canteen
            </p>
          </div>

          {/* Interactive Player Controls */}
          <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-purple-600 rounded-xl text-white">
                <Volume2 className="w-5 h-5 animate-pulse" />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-white">Stream Quality: 320 kbps HD</p>
                <p className="text-[11px] text-purple-300">Connected via College Campus Wi-Fi</p>
              </div>
            </div>

            <button
              onClick={() => setIsLiked(!isLiked)}
              className={`p-3 rounded-xl border transition ${
                isLiked
                  ? 'bg-rose-500 border-rose-400 text-white'
                  : 'bg-white/10 border-white/20 text-purple-200 hover:text-white'
              }`}
            >
              <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        {/* Live Request Queue & Interactive Panel */}
        <div className="bg-white rounded-3xl p-6 shadow-xl border border-purple-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4 text-purple-900 font-bold">
              <Music className="w-5 h-5 text-purple-700" />
              <span>Request a Campus Song</span>
            </div>

            <form onSubmit={handleSendSongRequest} className="space-y-3">
              <input
                type="text"
                value={songRequest}
                onChange={(e) => setSongRequest(e.target.value)}
                placeholder="Song title or artist name..."
                className="w-full px-3.5 py-2.5 bg-purple-50/60 border border-purple-200 rounded-xl text-slate-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
              />
              <button
                type="submit"
                className="w-full py-2.5 bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit to RJ Queue</span>
              </button>
            </form>

            <div className="mt-6 text-left">
              <span className="text-xs font-bold text-purple-900/80 uppercase tracking-wider block mb-2">
                Live Song Requests Queue ({requestedSongs.length})
              </span>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {requestedSongs.map((song, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-xl bg-purple-50 border border-purple-100 text-xs font-medium text-slate-800 flex items-center gap-2"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span className="truncate">{song}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-purple-100 flex items-center justify-between text-xs text-purple-900/70">
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Auth Status: Verified</span>
            </span>
            <button
              onClick={onLogout}
              className="text-purple-700 font-bold hover:underline"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
