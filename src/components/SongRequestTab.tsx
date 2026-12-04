import React, { useState, useEffect } from 'react';
import { SongRequestItem, UserProfile } from '../types';
import {
  subscribeSongRequests,
  addSongRequestToFirestore,
  likeSongRequestInFirestore,
  updateSongRequestStatusInFirestore,
  deleteSongRequestFromFirestore,
} from '../services/firestoreService';
import { getRolePermissions } from '../utils/rbac';
import {
  Music,
  ThumbsUp,
  Send,
  Sparkles,
  CheckCircle2,
  Search,
  Disc,
  X,
  User,
  Hash,
  Building2,
  Heart,
  Radio,
  PlayCircle,
  CheckCheck,
  Clock,
  Trash2,
  ShieldCheck,
} from 'lucide-react';

interface SongRequestTabProps {
  user: UserProfile;
  onUpdateProfile?: (updated: UserProfile) => void;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const SongRequestTab: React.FC<SongRequestTabProps> = ({
  user,
  onUpdateProfile,
  addToast,
}) => {
  const [requests, setRequests] = useState<SongRequestItem[]>([]);

  // Form Fields
  const [studentName, setStudentName] = useState(user.name || '');
  const [rollNumber, setRollNumber] = useState(user.collegeId || '');
  const [department, setDepartment] = useState(user.department || 'Computer Science & Engineering');
  const [songName, setSongName] = useState('');
  const [dedicationMessage, setDedicationMessage] = useState('');

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Playing' | 'Completed'>('All');

  // Success Popup State
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [submittedDetails, setSubmittedDetails] = useState<{
    studentName: string;
    rollNumber: string;
    department: string;
    songName: string;
    dedicationMessage: string;
  } | null>(null);

  const permissions = getRolePermissions(user.role);
  const canManageStatus = permissions.canManageSongRequests;

  useEffect(() => {
    // Real-time Firestore subscription for Song Requests
    const unsubscribe = subscribeSongRequests((data) => {
      setRequests(data);
    });

    return () => unsubscribe();
  }, []);

  const handleLike = async (id: string, songTitle: string) => {
    const userIdentifier = user.email || user.collegeId || user.name || 'anonymous_user';
    try {
      const result = await likeSongRequestInFirestore(id, userIdentifier);
      addToast(result.success ? 'success' : 'info', result.message);
    } catch (err: any) {
      addToast('error', err.message || 'Failed to update like.');
    }
  };

  const handleStatusChange = async (id: string, newStatus: 'Pending' | 'Playing' | 'Completed') => {
    if (!canManageStatus) return;

    try {
      await updateSongRequestStatusInFirestore(id, newStatus);
      addToast('success', `Song request status updated to "${newStatus}"`);
    } catch (err: any) {
      addToast('error', err.message || 'Failed to update status.');
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!canManageStatus) return;

    try {
      await deleteSongRequestFromFirestore(id);
      addToast('info', `Removed song request "${title}"`);
    } catch (err: any) {
      addToast('error', err.message || 'Failed to delete request.');
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!studentName.trim()) {
      addToast('error', 'Please enter your Student Name.');
      return;
    }
    if (!rollNumber.trim()) {
      addToast('error', 'Please enter your Roll Number.');
      return;
    }
    if (!department.trim()) {
      addToast('error', 'Please enter or select your Department.');
      return;
    }
    if (!songName.trim()) {
      addToast('error', 'Please enter the Song Name.');
      return;
    }

    const requestedByFormatted = `${studentName.trim()} (${rollNumber.trim()})`;

    try {
      await addSongRequestToFirestore({
        title: songName.trim(),
        artist: 'Campus Jukebox',
        timestamp: Date.now(),
        requestedBy: requestedByFormatted,
        requestedByEmail: user.email,
        department: department.trim(),
        dedicationMessage: dedicationMessage.trim(),
        timeRequested: 'Just Now',
        status: 'Pending',
        upvotes: 1,
        likesCount: 1,
        likedByUsers: [user.email || user.collegeId || user.name || 'anonymous_user'],
      });

      if (onUpdateProfile) {
        onUpdateProfile({
          ...user,
          trackRequests: (user.trackRequests ?? 0) + 1,
        });
      }

      // Save details for success popup
      setSubmittedDetails({
        studentName: studentName.trim(),
        rollNumber: rollNumber.trim(),
        department: department.trim(),
        songName: songName.trim(),
        dedicationMessage: dedicationMessage.trim(),
      });

      // Reset song & dedication fields
      setSongName('');
      setDedicationMessage('');

      // Open Success Popup Modal
      setShowSuccessModal(true);
      addToast('success', `Song request for "${songName.trim()}" submitted successfully!`);
    } catch (err: any) {
      addToast('error', err.message || 'Failed to submit song request.');
    }
  };

  const filteredRequests = requests.filter((r) => {
    const matchesSearch =
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.requestedBy.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.department.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'All' || r.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      {/* Banner */}
      <div className="bg-gradient-to-r from-purple-950 via-indigo-900 to-slate-900 text-white p-6 sm:p-8 rounded-3xl shadow-xl border border-purple-800/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-72 h-72 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-800/80 border border-purple-500/30 text-purple-200 rounded-full text-xs font-extrabold uppercase tracking-widest mb-2 shadow-xs">
              <Music className="w-3.5 h-3.5 text-purple-300" />
              <span>Campus Jukebox & Dedications</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Request a Song on 98.5 FM
            </h2>
            <p className="text-xs sm:text-sm text-purple-200/80 mt-1 max-w-xl font-medium leading-relaxed">
              Submit your favorite tracks with personal dedication notes for college friends, classmates, or faculty on CampusWave Radio!
            </p>
          </div>

          <div className="px-4 py-3 bg-white/10 rounded-2xl border border-white/15 text-xs font-bold text-purple-200 backdrop-blur-md flex items-center gap-3 shrink-0">
            <Radio className="w-5 h-5 text-purple-400" />
            <div>
              <p className="text-[10px] uppercase font-extrabold text-purple-300">Live Jukebox Queue</p>
              <p className="text-sm font-black text-white">{requests.length} Song Requests</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
        {/* Left Form: Submit New Song Request (5 Cols) */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-100 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-purple-100">
            <div className="flex items-center gap-2 text-slate-900 font-extrabold text-lg">
              <Sparkles className="w-5 h-5 text-purple-700" />
              <span>Song Request Form</span>
            </div>
            <span className="text-[10px] font-bold text-purple-800 bg-purple-100 px-2 py-0.5 rounded-full">
              98.5 FM
            </span>
          </div>

          {permissions.canRequestSongs ? (
            <form onSubmit={handleSubmitRequest} className="space-y-4 text-xs">
              {/* Listener Name */}
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-purple-600" />
                  <span>Your Name ({user.role.toUpperCase()})</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g. Rahul Sharma / Guest Listener"
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-600 transition"
                />
              </div>

              {/* ID / Roll Number */}
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-purple-600" />
                  <span>ID / Roll No / Guest Code</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="e.g. 21BTechCSE042 or GUEST-985"
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-600 transition"
                />
              </div>

              {/* Department */}
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-purple-600" />
                  <span>Department / Affiliation</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Computer Science / General Audience"
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-600 transition"
                />
              </div>

              {/* Song Name */}
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 text-purple-600" />
                  <span>Song Name</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={songName}
                  onChange={(e) => setSongName(e.target.value)}
                  placeholder="e.g. Starboy / Aasa Kooda / Sapphire"
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-600 transition"
                />
              </div>

              {/* Dedication Message */}
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-rose-500" />
                  <span>Dedication Message</span>
                </label>
                <textarea
                  value={dedicationMessage}
                  onChange={(e) => setDedicationMessage(e.target.value)}
                  placeholder="e.g. Dedicated to my B.Tech lab partners in CSE Section B!"
                  rows={3}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-600 transition resize-none"
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full py-3.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-purple-600/25 flex items-center justify-center gap-2 transition transform active:scale-95"
              >
                <Send className="w-4 h-4" />
                <span>Submit Song Request</span>
              </button>
            </form>
          ) : (
            <div className="py-10 px-6 bg-purple-50/80 rounded-2xl border border-purple-100 text-center space-y-3">
              <div className="w-12 h-12 bg-purple-100 rounded-2xl flex items-center justify-center mx-auto text-purple-700">
                <Music className="w-6 h-6" />
              </div>
              <h4 className="font-extrabold text-slate-900 text-sm">Guest Mode Access</h4>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                Guest accounts cannot submit song requests. Please sign in as a Student or Faculty member to dedicate tracks on CampusWave Radio 98.5 FM.
              </p>
            </div>
          )}
        </div>

        {/* Right List: Live Campus Song Queue (7 Cols) */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-100 space-y-5 flex flex-col">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-purple-100">
            <div className="flex items-center gap-2 text-slate-900 font-extrabold text-lg">
              <Disc className="w-5 h-5 text-purple-700 animate-spin" style={{ animationDuration: '10s' }} />
              <span>Campus Request Queue</span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {/* Search Bar */}
              <div className="relative flex-1 sm:w-44">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-purple-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search..."
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-2.5 py-1.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-600"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Playing">Playing</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          {/* EMPTY STATE REQUIREMENT */}
          {filteredRequests.length === 0 ? (
            <div className="flex-1 min-h-[280px] flex flex-col items-center justify-center text-center p-8 bg-slate-50/70 rounded-2xl border border-dashed border-purple-200 space-y-3">
              <div className="w-16 h-16 rounded-full bg-purple-100/80 border border-purple-200 flex items-center justify-center text-purple-600 shadow-inner">
                <Music className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base sm:text-lg font-extrabold text-slate-800">
                  No song requests yet. Be the first to request a song.
                </h4>
                <p className="text-xs text-purple-900/60 max-w-sm mx-auto font-medium">
                  Fill out the song request form on the left to add your favorite track to the 98.5 FM Jukebox queue!
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRequests.map((item) => {
                const userIdentifier = user.email || user.collegeId || user.name || 'anonymous_user';
                const hasUserLiked = item.likedByUsers?.includes(userIdentifier);
                const likesCount = item.likesCount ?? item.upvotes ?? 0;

                const isPending = item.status === 'Pending';
                const isPlaying = item.status === 'Playing';
                const isCompleted = item.status === 'Completed';

                return (
                  <div
                    key={item.id}
                    className={`p-4 sm:p-5 rounded-2xl border transition flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                      isPlaying
                        ? 'bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border-emerald-300 ring-2 ring-emerald-400/30'
                        : isCompleted
                        ? 'bg-slate-50 border-slate-200 opacity-70'
                        : 'bg-white border-purple-150 hover:border-purple-300 shadow-xs'
                    }`}
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Status Badge */}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${
                            isPlaying
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : isCompleted
                              ? 'bg-slate-200 text-slate-700'
                              : 'bg-amber-100 text-amber-900 border border-amber-300'
                          }`}
                        >
                          {isPlaying && <PlayCircle className="w-3 h-3 animate-pulse" />}
                          {isCompleted && <CheckCheck className="w-3 h-3" />}
                          {isPending && <Clock className="w-3 h-3" />}
                          <span>{item.status}</span>
                        </span>

                        <span className="text-[11px] text-slate-400 font-medium">{item.timeRequested}</span>
                      </div>

                      {/* Song Title */}
                      <h4 className="font-extrabold text-slate-900 text-base sm:text-lg leading-tight truncate">
                        {item.title}
                      </h4>

                      {/* Requested By */}
                      <p className="text-xs text-slate-600 font-semibold">
                        Requested by: <span className="font-extrabold text-purple-950">{item.requestedBy}</span>{' '}
                        {item.department && <span className="text-slate-500">({item.department})</span>}
                      </p>

                      {/* Dedication Note if present */}
                      {item.dedicationMessage && (
                        <p className="text-[11px] text-purple-900/90 italic bg-purple-50/80 px-2.5 py-1 rounded-lg border border-purple-100 max-w-md">
                          "{item.dedicationMessage}"
                        </p>
                      )}

                      {/* Admin / Host Controls (Pending -> Playing -> Completed) */}
                      {canManageStatus && (
                        <div className="pt-2 flex flex-wrap items-center gap-1.5 border-t border-purple-100/80">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mr-1">
                            <ShieldCheck className="w-3 h-3 text-purple-600" /> Admin/Host Status:
                          </span>

                          <button
                            type="button"
                            onClick={() => handleStatusChange(item.id, 'Pending')}
                            disabled={isPending}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition ${
                              isPending
                                ? 'bg-amber-500 text-white shadow-xs'
                                : 'bg-slate-100 hover:bg-amber-100 text-slate-700'
                            }`}
                          >
                            Pending
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStatusChange(item.id, 'Playing')}
                            disabled={isPlaying}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition ${
                              isPlaying
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-slate-100 hover:bg-emerald-100 text-slate-700'
                            }`}
                          >
                            Playing
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStatusChange(item.id, 'Completed')}
                            disabled={isCompleted}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition ${
                              isCompleted
                                ? 'bg-slate-700 text-white shadow-xs'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            Completed
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(item.id, item.title)}
                            className="p-1 text-slate-400 hover:text-rose-600 transition ml-auto"
                            title="Delete Request"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Like Button & Real-time Count */}
                    <div className="flex sm:flex-col items-center justify-between sm:justify-center gap-2 shrink-0 self-stretch sm:self-center pt-2 sm:pt-0 border-t sm:border-t-0 border-purple-100">
                      <button
                        type="button"
                        onClick={() => handleLike(item.id, item.title)}
                        className={`px-3.5 py-2.5 rounded-2xl border flex items-center sm:flex-col gap-1.5 transition active:scale-95 ${
                          hasUserLiked
                            ? 'bg-purple-700 border-purple-700 text-white shadow-md'
                            : 'bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-900'
                        }`}
                        title={
                          hasUserLiked
                            ? 'You have liked this song request'
                            : 'Tap to like this song request'
                        }
                      >
                        <ThumbsUp
                          className={`w-4 h-4 ${hasUserLiked ? 'fill-current text-white' : 'text-purple-700'}`}
                        />
                        <span className="text-xs font-black">
                          👍 {likesCount} {likesCount === 1 ? 'Like' : 'Likes'}
                        </span>
                      </button>

                      {hasUserLiked && (
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          ✓ Liked
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Success Popup Modal */}
      {showSuccessModal && submittedDetails && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-purple-100 space-y-6 relative text-center">
            <button
              onClick={() => setShowSuccessModal(false)}
              className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Animated Check Icon */}
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner border border-emerald-200">
              <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
            </div>

            <div className="space-y-1">
              <h3 className="text-2xl font-black text-slate-900">Song Request Submitted!</h3>
              <p className="text-xs text-purple-900/70 font-semibold">
                Your track has been added to the CampusWave Radio 98.5 FM live queue.
              </p>
            </div>

            {/* Submitted Summary Box */}
            <div className="bg-purple-50/80 rounded-2xl p-4 text-left border border-purple-100 space-y-2.5 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-purple-200/60">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Song Name</span>
                <span className="font-extrabold text-purple-950 text-sm">{submittedDetails.songName}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-400 font-bold uppercase text-[9px] block">Student Name</span>
                  <span className="font-extrabold text-slate-800">{submittedDetails.studentName}</span>
                </div>

                <div>
                  <span className="text-slate-400 font-bold uppercase text-[9px] block">Roll Number</span>
                  <span className="font-extrabold text-slate-800">{submittedDetails.rollNumber}</span>
                </div>
              </div>

              <div>
                <span className="text-slate-400 font-bold uppercase text-[9px] block">Department</span>
                <span className="font-semibold text-slate-800">{submittedDetails.department}</span>
              </div>

              {submittedDetails.dedicationMessage && (
                <div className="pt-2 border-t border-purple-200/60">
                  <span className="text-slate-400 font-bold uppercase text-[9px] block mb-0.5">Dedication Message</span>
                  <p className="p-2.5 rounded-xl bg-white text-slate-700 italic border border-purple-100 text-xs">
                    "{submittedDetails.dedicationMessage}"
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2">
              <button
                onClick={() => setShowSuccessModal(false)}
                className="w-full py-3.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-lg transition"
              >
                Done & View Request Queue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
