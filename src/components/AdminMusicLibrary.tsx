import React, { useState, useRef } from 'react';
import {
  Music,
  Upload,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Shuffle,
  Repeat,
  Trash2,
  Edit3,
  Search,
  Plus,
  FolderPlus,
  Disc,
  CheckCircle2,
  ListMusic,
  Radio,
  X,
  Volume2
} from 'lucide-react';
import { useRadioStream, TrackItem } from '../context/RadioStreamContext';
import { UserProfile } from '../types';
import { addSongToFirestore } from '../services/firestoreService';

interface AdminMusicLibraryProps {
  user: UserProfile;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const AdminMusicLibrary: React.FC<AdminMusicLibraryProps> = ({ user, addToast }) => {
  const {
    isLiveStreamActive,
    isPlaying,
    playlist,
    playlists,
    activePlaylistName,
    currentTrackIndex,
    currentSong,
    repeatMode,
    isShuffle,
    playSong,
    pauseSong,
    skipNext,
    skipPrevious,
    toggleShuffle,
    toggleRepeat,
    startStream,
    stopStream,
    uploadMp3Track,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    updateTrackInfo,
    createPlaylistFolder,
    deletePlaylistFolder,
    setActivePlaylistFilter,
  } = useRadioStream();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [songUrl, setSongUrl] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [isAddingUrlSong, setIsAddingUrlSong] = useState(false);

  // Playlist creation state
  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDesc, setNewFolderDesc] = useState('');

  // Edit track state
  const [editingTrack, setEditingTrack] = useState<TrackItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editArtist, setEditArtist] = useState('');
  const [editAlbumArt, setEditAlbumArt] = useState('');

  // Upload handler for Firebase Storage & Firestore metadata
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    addToast('info', 'Uploading MP3 track to Firebase Storage...');

    for (const file of Array.from(files) as File[]) {
      if (!file.type.startsWith('audio/') && !file.name.endsWith('.mp3')) {
        addToast('error', `File "${file.name}" is not a valid audio file.`);
        continue;
      }

      const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');

      try {
        await uploadMp3Track(file, {
          title: cleanTitle,
          artist: user.name || 'Campus RJ',
          playlistName: activePlaylistName === 'All Songs' ? 'Main Campus Hits' : activePlaylistName,
        });
        addToast('success', `Uploaded & saved "${cleanTitle}" to Storage & Firestore!`);
      } catch (err) {
        console.error('Upload error:', err);
        addToast('error', `Failed to upload "${cleanTitle}".`);
      }
    }

    setIsUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAddSongByUrl = async (e: React.FormEvent) => {
  e.preventDefault();

  const url = songUrl.trim();

  if (!songTitle.trim() || !songArtist.trim() || !url) {
    addToast('error', 'Please fill all song details.');
    return;
  }

  if (!/^https:\/\/raw\.githubusercontent\.com\//i.test(url)) {
    addToast('error', 'Please enter a valid GitHub Raw URL.');
    return;
  }

  setIsAddingUrlSong(true);

  try {
    const id = await addSongToFirestore({
      title: songTitle.trim(),
      artist: songArtist.trim(),
      src: url,
      playlistName:
        activePlaylistName === 'All Songs'
          ? 'Main Campus Hits'
          : activePlaylistName,
    });

    if (!id) throw new Error('Song could not be saved.');

    addToast('success', 'Song added to Music Library!');
    setSongUrl('');
    setSongTitle('');
    setSongArtist('');
  } catch (error) {
    console.error('Add song URL error:', error);
    addToast('error', 'Could not add song. Check Firestore permissions.');
  } finally {
    setIsAddingUrlSong(false);
  }
};

  // Create playlist folder
  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) {
      addToast('error', 'Please enter a playlist name.');
      return;
    }
    createPlaylistFolder(newFolderName.trim(), newFolderDesc.trim());
    addToast('success', `Created playlist folder: "${newFolderName.trim()}"`);
    setNewFolderName('');
    setNewFolderDesc('');
    setShowNewFolderModal(false);
  };

  // Open edit modal for track
  const handleOpenEdit = (track: TrackItem) => {
    setEditingTrack(track);
    setEditTitle(track.title);
    setEditArtist(track.artist);
    setEditAlbumArt(track.albumArt || '');
  };

  // Save edited track
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrack) return;
    if (!editTitle.trim() || !editArtist.trim()) {
      addToast('error', 'Song title and artist are required.');
      return;
    }

    updateTrackInfo(editingTrack.id, {
      title: editTitle.trim(),
      artist: editArtist.trim(),
      albumArt: editAlbumArt.trim() || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80',
    });

    addToast('success', `Updated track details for "${editTitle.trim()}"`);
    setEditingTrack(null);
  };

  // Filtered tracks
  const filteredTracks = playlist.filter((track) => {
    const matchesPlaylist =
      activePlaylistName === 'All Songs' ||
      !track.playlistName ||
      track.playlistName === activePlaylistName;

    const query = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !query ||
      track.title.toLowerCase().includes(query) ||
      track.artist.toLowerCase().includes(query);

    return matchesPlaylist && matchesSearch;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/mp3,audio/*"
        multiple
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* On-Air Live Player Console Banner */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-purple-950 text-white p-6 sm:p-8 rounded-3xl shadow-xl border border-purple-800/40 space-y-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-purple-800/60 pb-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-800/80 text-purple-200 font-extrabold text-[10px] uppercase tracking-widest mb-1">
              <Radio className="w-3.5 h-3.5 text-purple-300" />
              <span>Broadcast Control Console</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white">
              Music Library & On-Air Stream Switcher
            </h3>
            <p className="text-xs text-purple-200/80 font-medium">
              Changes made here update every connected listener's audio player in real-time.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center gap-2 transition active:scale-95"
            >
              <Upload className="w-4 h-4" />
              <span>Upload MP3 Songs</span>
            </button>
          </div>
        </div>

        {/* Live On-Air Track Indicator & Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center bg-black/30 p-4 sm:p-6 rounded-2xl border border-white/10">
          <div className="md:col-span-5 flex items-center gap-4">
            <div className="relative shrink-0 w-16 h-16 rounded-2xl overflow-hidden border-2 border-purple-400/40 shadow-lg bg-purple-950">
              <img
                src={currentSong?.albumArt || playlist[currentTrackIndex]?.albumArt || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80'}
                alt={currentSong?.title || 'On Air Track'}
                className={`w-full h-full object-cover ${isPlaying ? 'opacity-100' : 'opacity-70'}`}
              />
              <div className="absolute inset-0 bg-purple-900/20 flex items-center justify-center">
                <Disc className={`w-8 h-8 text-white ${isPlaying ? 'animate-spin' : ''}`} style={{ animationDuration: '8s' }} />
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${isPlaying ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
                <span className="text-[10px] font-black text-purple-300 uppercase tracking-widest">
                  {isPlaying ? 'CURRENTLY ON AIR' : 'BROADCAST PAUSED'}
                </span>
              </div>
              <h4 className="text-base font-extrabold text-white truncate">
                {currentSong?.title || playlist[currentTrackIndex]?.title || 'Select a Song'}
              </h4>
              <p className="text-xs text-purple-200/80 font-medium truncate">
                {currentSong?.artist || playlist[currentTrackIndex]?.artist || 'Campus RJ'}
              </p>
            </div>
          </div>

          {/* Quick Player Controls for Broadcaster */}
          <div className="md:col-span-7 flex flex-wrap items-center justify-start md:justify-end gap-3">
            <button
              onClick={toggleShuffle}
              className={`p-2.5 rounded-xl border transition ${
                isShuffle ? 'bg-purple-600 text-white border-purple-500 shadow-md' : 'bg-white/10 text-purple-200 border-white/10 hover:bg-white/20'
              }`}
              title={isShuffle ? 'Shuffle Active' : 'Enable Shuffle'}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              onClick={skipPrevious}
              className="p-3 bg-white/10 hover:bg-white/20 text-white rounded-xl border border-white/10 transition active:scale-95"
              title="Previous Track"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              onClick={() => (isPlaying ? pauseSong() : playSong())}
              className="p-3.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-lg transition active:scale-95 flex items-center justify-center font-extrabold"
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>

            <button
              onClick={skipNext}
              className="p-3 bg-white/10 hover:bg-white/20 text-white rounded-xl border border-white/10 transition active:scale-95"
              title="Next Track"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              onClick={toggleRepeat}
              className={`p-2.5 rounded-xl border transition flex items-center gap-1 ${
                repeatMode !== 'none' ? 'bg-purple-600 text-white border-purple-500 shadow-md' : 'bg-white/10 text-purple-200 border-white/10 hover:bg-white/20'
              }`}
              title={`Repeat: ${repeatMode}`}
            >
              <Repeat className="w-4 h-4" />
              {repeatMode === 'one' && <span className="text-[10px] font-black">1</span>}
              {repeatMode === 'all' && <span className="text-[10px] font-black">A</span>}
            </button>
          </div>
        </div>
      </div>

      {/* Main Music Library Table & Playlist Manager Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-100 space-y-6">
        {/* Playlist Filter Pills & New Playlist Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-purple-100">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {playlists.map((folder) => {
              const isActive = activePlaylistName === folder.name;
              return (
                <button
                  key={folder.id}
                  onClick={() => setActivePlaylistFilter(folder.name)}
                  className={`px-4 py-2 rounded-2xl text-xs font-extrabold transition shrink-0 flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-purple-700 text-white shadow-md shadow-purple-700/20'
                      : 'bg-purple-50 text-purple-800 hover:bg-purple-100 border border-purple-200'
                  }`}
                >
                  <ListMusic className="w-3.5 h-3.5" />
                  <span>{folder.name}</span>
                </button>
              );
            })}
          </div>

          <button
            onClick={() => setShowNewFolderModal(true)}
            className="px-3.5 py-2 bg-purple-100 hover:bg-purple-200 text-purple-900 border border-purple-200 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition shrink-0"
          >
            <FolderPlus className="w-4 h-4 text-purple-700" />
            <span>Create Playlist</span>
          </button>
        </div>

        {/* Search & Actions Toolbar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-purple-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search library tracks or artists..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-purple-200 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
            />
          </div>

          <div className="text-xs font-extrabold text-slate-500">
            Showing {filteredTracks.length} of {playlist.length} total tracks
          </div>
        </div>

{/* Add Song Using GitHub Raw URL */}
<div className="mb-6 rounded-2xl border border-purple-200 bg-white p-5">
  <h3 className="mb-4 text-sm font-extrabold text-purple-900">
    Add Song Using GitHub Raw URL
  </h3>

  <form onSubmit={handleAddSongByUrl} className="space-y-3">
    <input
      type="text"
      value={songTitle}
      onChange={(e) => setSongTitle(e.target.value)}
      placeholder="Song Title"
      className="w-full rounded-xl border p-3 text-sm"
    />

    <input
      type="text"
      value={songArtist}
      onChange={(e) => setSongArtist(e.target.value)}
      placeholder="Artist Name"
      className="w-full rounded-xl border p-3 text-sm"
    />

    <input
      type="url"
      value={songUrl}
      onChange={(e) => setSongUrl(e.target.value)}
      placeholder="Paste GitHub Raw MP3 URL"
      className="w-full rounded-xl border p-3 text-sm"
    />

    <button
      type="submit"
      disabled={isAddingUrlSong}
      className="rounded-xl bg-purple-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
    >
      {isAddingUrlSong ? 'Adding Song...' : 'Add Song'}
    </button>
  </form>
</div>
        {/* Songs Table */}
        <div className="overflow-x-auto rounded-2xl border border-purple-100">
          <table className="w-full text-left text-xs">
            <thead className="bg-purple-50/80 text-purple-950 font-extrabold uppercase tracking-wider border-b border-purple-100">
              <tr>
                <th className="px-4 py-3.5">#</th>
                <th className="px-4 py-3.5">Song Title & Artist</th>
                <th className="px-4 py-3.5">Playlist Folder</th>
                <th className="px-4 py-3.5">Duration</th>
                <th className="px-4 py-3.5 text-right">Admin Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-50">
              {filteredTracks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400 font-medium">
                    <Music className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p>No tracks found in this playlist. Click "Upload MP3 Songs" to add new tracks.</p>
                  </td>
                </tr>
              ) : (
                filteredTracks.map((track, idx) => {
                  const globalIdx = playlist.findIndex((t) => t.id === track.id);
                  const isTrackActive = currentTrackIndex === globalIdx || currentSong?.id === track.id;

                  return (
                    <tr
                      key={track.id}
                      className={`hover:bg-purple-50/50 transition ${
                        isTrackActive ? 'bg-purple-50/90 font-bold' : ''
                      }`}
                    >
                      <td className="px-4 py-3 text-slate-400 font-extrabold">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={track.albumArt || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80'}
                            alt={track.title}
                            className="w-10 h-10 rounded-xl object-cover shrink-0 border border-purple-200 shadow-xs"
                          />
                          <div>
                            <p className="font-extrabold text-slate-900 text-xs flex items-center gap-2">
                              <span>{track.title}</span>
                              {isTrackActive && (
                                <span className="px-2 py-0.5 bg-purple-700 text-white rounded-full text-[9px] uppercase tracking-wider font-black">
                                  ON AIR
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-purple-800 font-medium">{track.artist}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2.5 py-1 bg-purple-100/80 text-purple-800 rounded-xl font-bold text-[11px] border border-purple-200">
                          {track.playlistName || 'Main Campus Hits'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500 font-bold">{track.duration || '03:30'}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              playSong(globalIdx);
                              addToast('success', `Broadcasting "${track.title}" on air now!`);
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition ${
                              isTrackActive
                                ? 'bg-purple-700 text-white shadow-sm'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                            }`}
                            title="Play On Air Now"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>{isTrackActive ? 'Playing' : 'Play On Air'}</span>
                          </button>

                          <button
                            onClick={() => handleOpenEdit(track)}
                            className="p-2 text-purple-700 hover:bg-purple-100 rounded-xl transition"
                            title="Edit Track Information"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          {playlist.length > 1 && (
                            <button
                              onClick={() => {
                                removeTrackFromPlaylist(track.id);
                                addToast('info', `Removed "${track.title}" from library.`);
                              }}
                              className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition"
                              title="Delete Track"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Playlist Folder Modal */}
      {showNewFolderModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-scale-in border border-purple-100">
            <div className="flex items-center justify-between pb-3 border-b border-purple-100">
              <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <FolderPlus className="w-5 h-5 text-purple-700" />
                <span>Create New Playlist Folder</span>
              </h4>
              <button
                onClick={() => setShowNewFolderModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePlaylist} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Playlist Name *</label>
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="e.g. Cultural Fest Special 2026..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description (Optional)</label>
                <input
                  type="text"
                  value={newFolderDesc}
                  onChange={(e) => setNewFolderDesc(e.target.value)}
                  placeholder="e.g. Curated energetic beats for evening campus fest..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewFolderModal(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl text-xs font-bold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-xs rounded-xl shadow-md transition"
                >
                  Create Playlist
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Track Modal */}
      {editingTrack && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-scale-in border border-purple-100">
            <div className="flex items-center justify-between pb-3 border-b border-purple-100">
              <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-purple-700" />
                <span>Edit Track Information</span>
              </h4>
              <button
                onClick={() => setEditingTrack(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Song Title *</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Artist Name *</label>
                <input
                  type="text"
                  value={editArtist}
                  onChange={(e) => setEditArtist(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Album Cover Image URL</label>
                <input
                  type="text"
                  value={editAlbumArt}
                  onChange={(e) => setEditAlbumArt(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-purple-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTrack(null)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl text-xs font-bold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-xs rounded-xl shadow-md transition"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
