import React, { useState, useEffect } from 'react';
import { AnnouncementItem } from '../types';
import { getCurrentSession } from '../services/authService';
import { getRolePermissions } from '../utils/rbac';
import {
  subscribeAnnouncements,
  addAnnouncementToFirestore,
  updateAnnouncementInFirestore,
  deleteAnnouncementFromFirestore,
} from '../services/firestoreService';
import {
  Megaphone,
  Calendar,
  Clock,
  MapPin,
  PlusCircle,
  X,
  Send,
  Trash2,
  Edit,
  Search,
  Filter,
  Download,
  Paperclip,
  ShieldCheck,
} from 'lucide-react';

interface AnnouncementsTabProps {
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const AnnouncementsTab: React.FC<AnnouncementsTabProps> = ({ addToast }) => {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingAnnouncementId, setEditingAnnouncementId] = useState<string | null>(null);

  // Form state for creating/editing announcement
  const [ancTitle, setAncTitle] = useState('');
  const [ancCategory, setAncCategory] = useState<AnnouncementItem['category']>('Placement Drive');
  const [ancContent, setAncContent] = useState('');
  const [ancVenue, setAncVenue] = useState('');
  const [ancExpiryDate, setAncExpiryDate] = useState('');
  const [ancAttachmentName, setAncAttachmentName] = useState('');

  const currentUser = getCurrentSession();
  const permissions = getRolePermissions(currentUser?.role);
  const canManageAnnouncements = permissions.canManageAnnouncements;

  useEffect(() => {
    // Real-time Firestore subscription for normal announcements
    const unsubscribeAnnouncements = subscribeAnnouncements((data) => {
      setAnnouncements(data.filter((item) => item.category !== 'Live Broadcast'));
    });

    return () => {
      unsubscribeAnnouncements();
    };
  }, []);

  const handleOpenCreate = () => {
    setEditingAnnouncementId(null);
    setAncTitle('');
    setAncCategory('Placement Drive');
    setAncContent('');
    setAncVenue('');
    setAncExpiryDate('');
    setAncAttachmentName('');
    setIsCreateModalOpen(true);
  };

  const handleOpenEdit = (anc: AnnouncementItem) => {
    setEditingAnnouncementId(anc.id);
    setAncTitle(anc.title || '');
    setAncCategory(anc.category || 'Placement Drive');
    setAncContent(anc.content || anc.description || '');
    setAncVenue(anc.venue || '');
    setAncExpiryDate(anc.expiryDate || '');
    setAncAttachmentName(anc.attachmentName || '');
    setIsCreateModalOpen(true);
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ancTitle.trim() || !ancContent.trim()) {
      addToast('error', 'Please enter announcement title and details.');
      return;
    }

    try {
      const title = ancTitle.trim();
      const payload = {
        title,
        content: ancContent.trim(),
        description: ancContent.trim(),
        category: ancCategory,
        publishDate: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        venue: ancVenue.trim() || undefined,
        expiryDate: ancExpiryDate.trim() || undefined,
        attachmentName: ancAttachmentName.trim() || undefined,
        author: currentUser?.name || 'Station Admin',
      };

      if (editingAnnouncementId) {
        await updateAnnouncementInFirestore(editingAnnouncementId, payload);
        addToast('success', `Updated announcement: "${title}"`);
      } else {
        await addAnnouncementToFirestore(payload);
        addToast('success', `Published announcement: "${title}"`);
      }

      setIsCreateModalOpen(false);
      setEditingAnnouncementId(null);

      // Reset Form
      setAncTitle('');
      setAncContent('');
      setAncVenue('');
      setAncExpiryDate('');
      setAncAttachmentName('');
    } catch (e: any) {
      addToast('error', e.message || 'Failed to save announcement.');
    }
  };

  const handleDelete = async (id: string, title: string) => {
    try {
      await deleteAnnouncementFromFirestore(id);
      addToast('info', `Removed announcement "${title}"`);
    } catch (e: any) {
      addToast('error', e.message || 'Failed to delete announcement.');
    }
  };

  const categories = ['All', 'Placement Drive', 'Hackathon', 'Workshop', 'Holiday', 'Cultural Fest', 'Academic Alert', 'General'];

  const filteredAnnouncements = announcements.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.content && item.content.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      {/* Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-950 text-white p-6 sm:p-8 rounded-3xl shadow-xl border border-indigo-800/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-900/80 border border-indigo-500/30 text-indigo-200 text-xs font-extrabold uppercase tracking-widest shadow-xs">
              <Megaphone className="w-3.5 h-3.5 text-indigo-300" />
              <span>Campus Noticeboard</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
              Announcements & Circulars
            </h2>
            <p className="text-xs sm:text-sm text-indigo-200/80 font-medium leading-relaxed">
              Official campus circulars, academic notices, and department updates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-4 py-3 bg-white/10 rounded-2xl border border-white/15 text-xs font-bold text-indigo-200 backdrop-blur-md">
              <p className="text-[10px] uppercase font-extrabold text-indigo-300">Total Circulars</p>
              <p className="text-sm font-black text-white">{announcements.length} Total</p>
            </div>

            {canManageAnnouncements && (
              <button
                onClick={handleOpenCreate}
                className="px-4 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-2xl shadow-xl flex items-center gap-2 transition active:scale-95"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Create Circular</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ANNOUNCEMENTS & CIRCULARS */}
      <div className="space-y-6">
        {/* Filter and Search Bar */}
        {announcements.length > 0 && (
          <div className="bg-white p-4 rounded-2xl border border-purple-100 shadow-xs flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search campus circulars..."
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-purple-100 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" />
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold shrink-0 transition ${
                    selectedCategory === cat
                      ? 'bg-purple-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-purple-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* List or Empty State */}
        {filteredAnnouncements.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-purple-100 shadow-xl space-y-3 my-6">
            <div className="w-16 h-16 bg-indigo-50 rounded-2xl border border-indigo-100 flex items-center justify-center mx-auto text-indigo-600 shadow-inner">
              <Megaphone className="w-8 h-8 text-indigo-500" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xl font-extrabold text-slate-900">No Campus Circulars</h3>
              <p className="text-sm font-medium text-slate-500 max-w-md mx-auto">
                {announcements.length === 0
                  ? 'The station noticeboard will display circulars once published by the Admin.'
                  : 'No circulars match your search query or selected filter.'}
              </p>
            </div>
            {canManageAnnouncements && announcements.length === 0 && (
              <button
                onClick={handleOpenCreate}
                className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-2xl shadow-md inline-flex items-center gap-2 transition"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Create First Circular</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredAnnouncements.map((anc) => (
              <div
                key={anc.id}
                className="bg-white rounded-3xl p-6 border border-purple-100 shadow-md hover:shadow-lg transition space-y-4 relative"
              >
                {/* Header row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 bg-indigo-50 text-indigo-900 border border-indigo-200 rounded-full text-xs font-black">
                      {anc.category}
                    </span>
                    <span className="text-xs text-slate-500 font-bold flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-purple-600" />
                      Publish Date: {anc.publishDate || anc.date}
                    </span>
                    {anc.expiryDate && (
                      <span className="text-xs text-rose-600 font-bold flex items-center gap-1 bg-rose-50 px-2.5 py-0.5 rounded-md border border-rose-100">
                        <Clock className="w-3.5 h-3.5" />
                        Expiry Date: {anc.expiryDate}
                      </span>
                    )}
                  </div>

                  {canManageAnnouncements && (
                    <div className="flex items-center gap-1 self-end sm:self-auto">
                      <button
                        onClick={() => handleOpenEdit(anc)}
                        className="p-2 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-xl transition"
                        title="Edit Announcement"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(anc.id, anc.title)}
                        className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition"
                        title="Delete Announcement"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Title & Description */}
                <div className="space-y-2">
                  <h3 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
                    {anc.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line font-medium">
                    {anc.content || anc.description}
                  </p>
                </div>

                {/* Additional Metadata: Venue, Author, Attachment */}
                <div className="pt-3 border-t border-purple-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 font-semibold">
                  <div className="flex flex-wrap items-center gap-4">
                    {anc.venue && (
                      <span className="flex items-center gap-1 text-slate-700">
                        <MapPin className="w-3.5 h-3.5 text-purple-600" />
                        Venue: {anc.venue}
                      </span>
                    )}
                    <span className="flex items-center gap-1 text-slate-600">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      By: {anc.author || 'Admin'}
                    </span>
                  </div>

                  {anc.attachmentName && (
                    <a
                      href={anc.attachmentUrl || '#'}
                      onClick={(e) => {
                        if (!anc.attachmentUrl) {
                          e.preventDefault();
                          addToast('info', `Attachment file: ${anc.attachmentName}`);
                        }
                      }}
                      className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-900 rounded-xl border border-purple-200 text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <Paperclip className="w-3.5 h-3.5 text-purple-600" />
                      <span>Attachment: {anc.attachmentName}</span>
                      <Download className="w-3 h-3 text-purple-500" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Announcement Modal */}
      {isCreateModalOpen && canManageAnnouncements && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-purple-100 space-y-5 relative my-8">
            <button
              onClick={() => setIsCreateModalOpen(false)}
              className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-100 text-indigo-900 rounded-full text-xs font-bold">
                <Megaphone className="w-3.5 h-3.5 text-indigo-700" />
                <span>{editingAnnouncementId ? 'Edit Bulletin' : 'Station Bulletin Creator'}</span>
              </div>
              <h3 className="text-xl font-extrabold text-slate-900">
                {editingAnnouncementId ? 'Edit Campus Announcement' : 'Publish Campus Announcement'}
              </h3>
              <p className="text-xs text-slate-500">
                Post official circulars, exam dates, placement drives, or event notices.
              </p>
            </div>

            <form onSubmit={handleSaveAnnouncement} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Announcement Title
                </label>
                <input
                  type="text"
                  value={ancTitle}
                  onChange={(e) => setAncTitle(e.target.value)}
                  placeholder="e.g. Schedule for Mid-Term Examinations"
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <select
                    value={ancCategory}
                    onChange={(e) => setAncCategory(e.target.value as any)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  >
                    <option value="Placement Drive">Placement Drive</option>
                    <option value="Hackathon">Hackathon</option>
                    <option value="Workshop">Workshop</option>
                    <option value="Holiday">Holiday</option>
                    <option value="Cultural Fest">Cultural Fest</option>
                    <option value="Academic Alert">Academic Alert</option>
                    <option value="General">General</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Expiry Date (Optional)
                  </label>
                  <input
                    type="text"
                    value={ancExpiryDate}
                    onChange={(e) => setAncExpiryDate(e.target.value)}
                    placeholder="e.g. Aug 15, 2026"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Venue / Location (Optional)
                </label>
                <input
                  type="text"
                  value={ancVenue}
                  onChange={(e) => setAncVenue(e.target.value)}
                  placeholder="e.g. Main Auditorium / Block B Lab 4"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Attachment Name (Optional)
                </label>
                <input
                  type="text"
                  value={ancAttachmentName}
                  onChange={(e) => setAncAttachmentName(e.target.value)}
                  placeholder="e.g. Placement_Guidelines_2026.pdf"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Description / Content
                </label>
                <textarea
                  value={ancContent}
                  onChange={(e) => setAncContent(e.target.value)}
                  placeholder="Enter complete circular text and details..."
                  rows={4}
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-600 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 transition"
              >
                <Send className="w-4 h-4" />
                <span>Publish Announcement</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
