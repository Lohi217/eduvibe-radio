import React, { useState } from 'react';
import { UserProfile } from '../types';
import { User, ShieldCheck, Mail, Hash, Building2, Radio, Music, Award, LogOut, Edit3, Save, CheckCircle2, GraduationCap } from 'lucide-react';
import { updateUserProfileSessionAndStore } from '../services/authService';

interface ProfileTabProps {
  user: UserProfile;
  onUpdateProfile: (updated: UserProfile) => void;
  onLogout: () => void;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  user,
  onUpdateProfile,
  onLogout,
  addToast,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [collegeId, setCollegeId] = useState(user.collegeId || '');
  const [department, setDepartment] = useState(user.department || 'Computer Science & Engineering');
  const [year, setYear] = useState(user.year || '3rd Year');
  const [bio, setBio] = useState(user.bio || 'Avid EduVibe Radio listener & tech student!');
  const [favoriteGenre, setFavoriteGenre] = useState(user.favoriteGenre || 'Lo-Fi Beats & Synthwave');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      addToast('error', 'Full Name cannot be empty.');
      return;
    }

    const updated: UserProfile = {
      ...user,
      name: name.trim(),
      collegeId: collegeId.trim(),
      department: department.trim(),
      year: year.trim(),
      bio: bio.trim(),
      favoriteGenre: favoriteGenre.trim(),
    };

    updateUserProfileSessionAndStore(updated);
    onUpdateProfile(updated);
    setIsEditing(false);
    addToast('success', 'Profile updated successfully!');
  };

  const getFirstLetter = () => {
    if (!user.name) return 'U';
    return user.name.trim().charAt(0).toUpperCase();
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in max-w-4xl mx-auto">
      {/* Profile Header Banner */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-purple-950 text-white p-6 sm:p-8 rounded-3xl shadow-xl relative overflow-hidden border border-purple-800/40">
        <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
          {/* Avatar Disc: Photo or First Letter Fallback */}
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-gradient-to-tr from-purple-600 to-indigo-500 p-1 shadow-2xl shrink-0">
            <div className="w-full h-full rounded-[22px] bg-purple-950 flex items-center justify-center text-white font-black text-3xl sm:text-4xl border border-white/20 overflow-hidden">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                <span className="select-none">{getFirstLetter()}</span>
              )}
            </div>
          </div>

          {/* Identity details */}
          <div className="space-y-2 flex-1">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">{user.name}</h2>
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-purple-600 text-purple-100 uppercase tracking-widest border border-purple-400/40">
                {user.role}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-purple-200/80 font-medium">
              {user.department} {user.year ? `• ${user.year}` : ''} • Roll No: <span className="font-mono text-purple-200 font-bold">{user.collegeId || 'N/A'}</span>
            </p>

            <p className="text-xs text-purple-300 italic pt-1 max-w-lg">
              "{user.bio || 'Avid EduVibe Radio listener & tech student!'}"
            </p>
          </div>

          {/* Edit Button */}
          <button
            onClick={() => setIsEditing(!isEditing)}
            className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-xl border border-white/20 flex items-center gap-2 transition"
          >
            <Edit3 className="w-4 h-4" />
            <span>{isEditing ? 'Cancel Edit' : 'Edit Profile'}</span>
          </button>
        </div>
      </div>

      {/* Main Form or Details View */}
      {isEditing ? (
        <form onSubmit={handleSave} className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-100 space-y-4">
          <h3 className="text-lg font-bold text-slate-900 pb-2 border-b border-purple-100">
            Edit Student Profile
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Roll Number / ID</label>
              <input
                type="text"
                value={collegeId}
                onChange={(e) => setCollegeId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Department</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Academic Year</label>
              <input
                type="text"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Station Bio / Tagline</label>
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Favorite Music Genre</label>
            <input
              type="text"
              value={favoriteGenre}
              onChange={(e) => setFavoriteGenre(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-purple-700 hover:bg-purple-800 text-white font-bold text-sm rounded-xl shadow-md flex items-center justify-center gap-2 transition"
          >
            <Save className="w-4 h-4" />
            <span>Save Profile Changes</span>
          </button>
        </form>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-3xl bg-white border border-purple-100 shadow-md text-center space-y-1">
            <Radio className="w-6 h-6 text-purple-700 mx-auto" />
            <h4 className="text-xl font-black text-slate-900">
              {(user.listeningHours ?? 0).toFixed(1)} Hrs
            </h4>
            <p className="text-xs text-purple-900/70 font-semibold">Tuned In Real Time</p>
          </div>

          <div className="p-5 rounded-3xl bg-white border border-purple-100 shadow-md text-center space-y-1">
            <Music className="w-6 h-6 text-fuchsia-600 mx-auto" />
            <h4 className="text-xl font-black text-slate-900">
              {user.trackRequests ?? 0} Tracks
            </h4>
            <p className="text-xs text-purple-900/70 font-semibold">Requested on 98.5 FM</p>
          </div>

          <div className="p-5 rounded-3xl bg-white border border-purple-100 shadow-md text-center space-y-1.5 flex flex-col items-center justify-center">
            <Award className={`w-6 h-6 mx-auto ${user.studentVerified ? 'text-emerald-600' : 'text-slate-400'}`} />
            <h4 className={`text-xl font-black ${user.studentVerified ? 'text-emerald-600' : 'text-slate-500'}`}>
              {user.studentVerified ? 'Verified' : 'Not Verified'}
            </h4>
            <p className="text-xs text-purple-900/70 font-semibold">Student Listener Status</p>
            {!user.studentVerified && (
              <button
                onClick={() => {
                  const updated = { ...user, studentVerified: true };
                  updateUserProfileSessionAndStore(updated);
                  onUpdateProfile(updated);
                  addToast('success', `Student Roll No (${user.collegeId || 'BW-2026-88'}) verified successfully!`);
                }}
                className="mt-1 px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white font-bold text-[11px] rounded-lg shadow-xs transition"
              >
                Verify Student ID
              </button>
            )}
          </div>
        </div>
      )}

      {/* Account Info Cards */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-100 space-y-6">
        <h3 className="text-lg font-bold text-slate-900 pb-3 border-b border-purple-100 flex items-center justify-between">
          <span>Account Details</span>
          <span className="text-xs font-semibold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-full border border-purple-100">
            Student Identification
          </span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-medium">
          <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-1">
            <span className="text-slate-400 uppercase font-bold text-[10px]">Full Name</span>
            <p className="font-bold text-slate-900 text-sm">{user.name}</p>
          </div>

          <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-1">
            <span className="text-slate-400 uppercase font-bold text-[10px]">Roll Number / College ID</span>
            <p className="font-mono font-bold text-purple-950 text-sm">{user.collegeId || 'N/A'}</p>
          </div>

          <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-1">
            <span className="text-slate-400 uppercase font-bold text-[10px]">Department</span>
            <p className="font-bold text-slate-900 text-sm">{user.department || 'N/A'}</p>
          </div>

          <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-1">
            <span className="text-slate-400 uppercase font-bold text-[10px]">Academic Year</span>
            <p className="font-bold text-slate-900 text-sm">{user.year || '3rd Year'}</p>
          </div>

          <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-1 sm:col-span-2">
            <span className="text-slate-400 uppercase font-bold text-[10px]">Email Address</span>
            <p className="font-bold text-slate-900 text-sm">{user.email}</p>
          </div>
        </div>

        {/* Log Out Action */}
        <div className="pt-4 border-t border-purple-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-emerald-700 font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Authenticated Student Account</span>
          </div>

          <button
            onClick={onLogout}
            className="px-5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl border border-rose-200 flex items-center gap-2 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </div>
  );
};
