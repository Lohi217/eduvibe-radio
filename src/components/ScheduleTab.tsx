import React, { useState, useEffect } from 'react';
import { ScheduleItem } from '../types';
import { getApprovedRadioHosts, ApprovedRadioHost } from '../services/hostService';
import { getCurrentSession } from '../services/authService';
import {
  subscribeSchedules,
  addScheduleToFirestore,
  updateScheduleInFirestore,
  deleteScheduleFromFirestore,
} from '../services/firestoreService';
import {
  Calendar,
  Clock,
  Mic,
  Sparkles,
  Filter,
  Bell,
  CheckCircle2,
  UserCheck,
  Radio,
  Search,
  PlusCircle,
  LayoutGrid,
  ListFilter,
  MapPin,
  X,
  Send,
  Play,
  ChevronRight,
  UserX,
  Trash2,
  Edit3,
} from 'lucide-react';

interface ScheduleTabProps {
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
  onTuneInLive?: () => void;
}

export const ScheduleTab: React.FC<ScheduleTabProps> = ({ addToast, onTuneInLive }) => {
  const [scheduleList, setScheduleList] = useState<ScheduleItem[]>([]);
  const [approvedRadioHosts, setApprovedRadioHosts] = useState<ApprovedRadioHost[]>(getApprovedRadioHosts());
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [selectedDay, setSelectedDay] = useState<'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday'>('Monday');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [reminders, setReminders] = useState<Record<string, boolean>>({});

  const currentSession = getCurrentSession();
  const canManageSchedule = currentSession && (currentSession.role === 'admin' || currentSession.role === 'broadcaster');

  useEffect(() => {
    // Subscribe to Firestore real-time schedule
    const unsubscribe = subscribeSchedules((data) => {
      setScheduleList(data);
    });

    setApprovedRadioHosts(getApprovedRadioHosts());

    const refreshHosts = () => {
      setApprovedRadioHosts(getApprovedRadioHosts());
    };

    window.addEventListener('eduvibe_approved_hosts_updated', refreshHosts);
    return () => {
      unsubscribe();
      window.removeEventListener('eduvibe_approved_hosts_updated', refreshHosts);
    };
  }, []);

  // Show Modal State
  const [isProposeModalOpen, setIsProposeModalOpen] = useState<boolean>(false);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [showTitle, setShowTitle] = useState('');
  const [selectedHostId, setSelectedHostId] = useState<string>('unassigned');
  const [customHostName, setCustomHostName] = useState('');
  const [hostRole, setHostRole] = useState('');
  const [category, setCategory] = useState<ScheduleItem['category']>('Music');
  const [day, setDay] = useState<ScheduleItem['day']>('Monday');
  const [timeSlot, setTimeSlot] = useState('02:00 PM - 03:30 PM');
  const [department, setDepartment] = useState('CSE');
  const [description, setDescription] = useState('');

  // Day list
  const days: ScheduleItem['day'][] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const categories = ['All', 'Music', 'Tech & AI', 'Campus News', 'Talk Show', 'Exam Special', 'Sports & Culture'];

  // Toggle Reminder
  const toggleReminder = (id: string, title: string) => {
    const updated = !reminders[id];
    setReminders((prev) => ({ ...prev, [id]: updated }));
    addToast(
      updated ? 'success' : 'info',
      updated
        ? `Reminder set for "${title}". You'll be notified 10 mins before on-air time!`
        : `Reminder cancelled for "${title}".`
    );
  };

  const handleOpenCreateModal = () => {
    setEditingScheduleId(null);
    setShowTitle('');
    setSelectedHostId('unassigned');
    setCustomHostName('');
    setHostRole('');
    setCategory('Music');
    setDay('Monday');
    setTimeSlot('02:00 PM - 03:30 PM');
    setDepartment('CSE');
    setDescription('');
    setIsProposeModalOpen(true);
  };

  const handleOpenEditModal = (item: ScheduleItem) => {
    setEditingScheduleId(item.id);
    setShowTitle(item.title);
    setSelectedHostId('unassigned');
    setCustomHostName(item.host || '');
    setHostRole(item.hostRole || '');
    setCategory(item.category || 'Music');
    setDay(item.day);
    setTimeSlot(item.time);
    setDepartment(item.department || 'CSE');
    setDescription(item.description || '');
    setIsProposeModalOpen(true);
  };

  const handleDeleteShow = async (id: string, title: string) => {
    try {
      await deleteScheduleFromFirestore(id);
      addToast('info', `Deleted schedule slot "${title}".`);
    } catch (err: any) {
      addToast('error', err.message || 'Failed to delete schedule slot.');
    }
  };

  // Handle Show Submit (Add or Edit) to Firestore
  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showTitle.trim()) {
      addToast('error', 'Please enter a show title.');
      return;
    }

    let hostName = customHostName.trim() || 'Unassigned';
    let assignedRole = 'Radio Host';

    if (selectedHostId !== 'unassigned') {
      const foundHost = approvedRadioHosts.find((h) => h.id === selectedHostId);
      if (foundHost) {
        hostName = foundHost.name;
        assignedRole = `${foundHost.role} (${foundHost.department})`;
      }
    }

    try {
      const title = showTitle.trim();
      if (editingScheduleId) {
        await updateScheduleInFirestore(editingScheduleId, {
          time: timeSlot.trim(),
          day,
          title,
          host: hostName,
          hostRole: hostRole.trim() || assignedRole,
          category,
          department: department.trim() || 'General',
          description: description.trim() || 'Official broadcast scheduled on CampusWave Radio.',
        });
        addToast('success', `Updated schedule slot "${title}"!`);
      } else {
        await addScheduleToFirestore({
          time: timeSlot.trim(),
          day,
          title,
          host: hostName,
          hostRole: hostRole.trim() || assignedRole,
          category,
          department: department.trim() || 'General',
          status: 'Upcoming',
          description: description.trim() || 'Official broadcast scheduled on CampusWave Radio.',
          room: 'Studio A (Main Block)',
          tags: ['Station Show', category],
        });
        addToast('success', `Schedule slot "${title}" published for ${day}!`);
      }

      setIsProposeModalOpen(false);
      setEditingScheduleId(null);

      // Reset form
      setShowTitle('');
      setSelectedHostId('unassigned');
      setCustomHostName('');
      setHostRole('');
      setDescription('');
    } catch (err: any) {
      addToast('error', err.message || 'Failed to save schedule.');
    }
  };

  // Filtered schedule for Daily View
  const dailyFilteredSchedule = scheduleList.filter((item) => {
    const matchesDay = item.day === selectedDay;
    const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesQuery =
      searchQuery === '' ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.host && item.host.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.department && item.department.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesDay && matchesCat && matchesQuery;
  });

  // Current live show if any
  const liveShow = scheduleList.find((s) => s.isLiveNow || s.status === 'Live');

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-purple-950 via-indigo-900 to-slate-900 text-white p-6 sm:p-8 rounded-3xl shadow-2xl relative overflow-hidden border border-purple-800/40">
        <div className="absolute top-0 right-0 w-80 h-80 bg-fuchsia-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-800/80 border border-purple-500/30 text-purple-200 text-xs font-extrabold uppercase tracking-widest shadow-xs">
              <Calendar className="w-3.5 h-3.5 text-purple-300" />
              <span>CampusWave Timetable</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
              Station Schedule
            </h2>
            <p className="text-xs sm:text-sm text-purple-200/80 font-medium leading-relaxed">
              View live radio broadcasts, talk shows, and student programs synced in real-time with Firestore.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {liveShow && (
              <div className="px-3.5 py-2 rounded-2xl bg-rose-600/90 text-white border border-rose-400/30 backdrop-blur-md flex items-center gap-2 shadow-lg">
                <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping" />
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-rose-100">Live On Air Now</p>
                  <p className="text-xs font-black truncate max-w-[160px]">{liveShow.title}</p>
                </div>
              </div>
            )}

            {canManageSchedule && (
              <button
                onClick={handleOpenCreateModal}
                className="px-4 py-3 bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white font-extrabold text-xs rounded-2xl shadow-xl flex items-center gap-2 transition active:scale-95"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Create Schedule Slot</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Global No Schedule State */}
      {scheduleList.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-purple-100 shadow-xl space-y-4 my-6">
          <div className="w-16 h-16 bg-purple-50 rounded-2xl border border-purple-100 flex items-center justify-center mx-auto text-purple-600 shadow-inner">
            <Radio className="w-8 h-8 text-purple-500" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xl font-extrabold text-slate-900">No schedules available.</h3>
            <p className="text-sm font-medium text-slate-500 max-w-md mx-auto">
              The station schedule will appear here after it is published.
            </p>
          </div>
          {canManageSchedule && (
            <button
              onClick={() => setIsProposeModalOpen(true)}
              className="px-5 py-3 bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-xs rounded-2xl shadow-md inline-flex items-center gap-2 transition"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Create Station Schedule</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* View Switcher Bar & Filters Container */}
          <div className="bg-white rounded-3xl p-5 shadow-xl border border-purple-100 space-y-4">
            {/* View Switcher & Search Bar */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 pb-4 border-b border-purple-100">
              {/* Daily vs Weekly Toggle */}
              <div className="flex items-center gap-2 bg-purple-50 p-1.5 rounded-2xl border border-purple-200/60 self-start">
                <button
                  onClick={() => setViewMode('daily')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition ${
                    viewMode === 'daily'
                      ? 'bg-purple-700 text-white shadow-md'
                      : 'text-purple-900 hover:bg-purple-100'
                  }`}
                >
                  <ListFilter className="w-4 h-4" />
                  <span>Daily Schedule View</span>
                </button>

                <button
                  onClick={() => setViewMode('weekly')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition ${
                    viewMode === 'weekly'
                      ? 'bg-purple-700 text-white shadow-md'
                      : 'text-purple-900 hover:bg-purple-100'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>Weekly Overview Cards</span>
                </button>
              </div>

              {/* Search Box */}
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 absolute left-3.5 top-3 text-purple-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search schedule by title or host..."
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-600 transition"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-slate-600 rounded-full"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Day Selector Tabs (Shown in Daily View mode) */}
            {viewMode === 'daily' && (
              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                  Select Day of Week:
                </span>
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {days.map((d) => {
                    const countForDay = scheduleList.filter((s) => s.day === d).length;
                    const hasLiveOnDay = scheduleList.some((s) => s.day === d && (s.isLiveNow || s.status === 'Live'));
                    const isSelected = selectedDay === d;

                    return (
                      <button
                        key={d}
                        onClick={() => setSelectedDay(d)}
                        className={`px-4 py-2.5 rounded-2xl text-xs font-bold shrink-0 transition flex items-center gap-2 border ${
                          isSelected
                            ? 'bg-purple-700 border-purple-700 text-white shadow-lg shadow-purple-700/25'
                            : 'bg-purple-50/70 border-purple-100 text-purple-950 hover:bg-purple-100'
                        }`}
                      >
                        <span>{d}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                            isSelected ? 'bg-white/20 text-white' : 'bg-purple-200/80 text-purple-900'
                          }`}
                        >
                          {countForDay}
                        </span>
                        {hasLiveOnDay && (
                          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" title="Live show on air" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Category Pills */}
            <div className="pt-2 border-t border-purple-100 flex items-center gap-2 overflow-x-auto no-scrollbar">
              <Filter className="w-3.5 h-3.5 text-purple-600 shrink-0" />
              <span className="text-xs font-bold text-slate-700 shrink-0">Category:</span>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold shrink-0 transition border ${
                    selectedCategory === cat
                      ? 'bg-purple-100 border-purple-300 text-purple-950 shadow-xs'
                      : 'bg-slate-50 border-slate-200/80 text-slate-600 hover:text-purple-900 hover:bg-purple-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* VIEW 1: DAILY SCHEDULE VIEW */}
          {viewMode === 'daily' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between px-2">
                <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-purple-700" />
                  <span>
                    {selectedDay}'s Timetable ({dailyFilteredSchedule.length} Shows Scheduled)
                  </span>
                </h3>
              </div>

              {scheduleList.length === 0 ? (
                <div className="p-12 text-center bg-white rounded-3xl border border-purple-100 shadow-xl space-y-3 my-6">
                  <div className="w-16 h-16 bg-purple-50 rounded-2xl border border-purple-100 flex items-center justify-center mx-auto text-purple-600 shadow-inner">
                    <Calendar className="w-8 h-8 text-purple-500" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xl font-extrabold text-slate-900">No Scheduled Programs</h3>
                    <p className="text-sm font-medium text-slate-500 max-w-md mx-auto">
                      The station schedule will appear here after it is published by an Admin.
                    </p>
                  </div>
                  {canManageSchedule && (
                    <button
                      onClick={handleOpenCreateModal}
                      className="px-5 py-3 bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-xs rounded-2xl shadow-md inline-flex items-center gap-2 transition"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Create First Schedule</span>
                    </button>
                  )}
                </div>
              ) : dailyFilteredSchedule.length === 0 ? (
                <div className="p-12 text-center bg-white rounded-3xl border border-purple-100 shadow-xs space-y-2">
                  <Radio className="w-10 h-10 text-purple-300 mx-auto" />
                  <h4 className="text-base font-bold text-slate-800">No shows scheduled for {selectedDay}</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Try changing category filter or searching for another show name.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {dailyFilteredSchedule.map((item) => {
                    const hasReminder = !!reminders[item.id];
                    const isLive = item.isLiveNow || item.status === 'Live';
                    const isCompleted = item.status === 'Completed';
                    const statusText = isLive ? 'Live' : isCompleted ? 'Completed' : 'Upcoming';
                    const isHostAssigned = item.host && item.host.trim() && item.host.toLowerCase() !== 'unassigned';

                    return (
                      <div
                        key={item.id}
                        className={`p-6 rounded-3xl bg-white border shadow-md transition-all hover:shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative overflow-hidden ${
                          isLive
                            ? 'border-rose-400 ring-2 ring-rose-400/30 bg-gradient-to-r from-rose-50/30 via-white to-purple-50/40'
                            : 'border-purple-100 hover:border-purple-200'
                        }`}
                      >
                        {/* Left Side: Time Slot Badge & Details */}
                        <div className="flex flex-col sm:flex-row items-start gap-4 flex-1">
                          {/* Time Slot Container */}
                          <div className="p-4 bg-gradient-to-b from-purple-100 to-indigo-50 text-purple-900 rounded-2xl flex sm:flex-col items-center justify-center shrink-0 min-w-[130px] border border-purple-200/60 shadow-xs">
                            <Clock className="w-5 h-5 mb-1 text-purple-700 hidden sm:block" />
                            <span className="text-xs font-extrabold text-center leading-tight">{item.time}</span>
                            <span className="text-[10px] text-purple-800/70 font-bold mt-1 uppercase tracking-wider">
                              {item.day}
                            </span>
                          </div>

                          {/* Content Details */}
                          <div className="space-y-2 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                  isLive
                                    ? 'bg-rose-600 text-white animate-pulse'
                                    : isCompleted
                                    ? 'bg-slate-200 text-slate-700'
                                    : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                }`}
                              >
                                {statusText}
                              </span>

                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-purple-100 text-purple-900 border border-purple-200">
                                {item.category}
                              </span>

                              {item.department && (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                                  Dept: {item.department}
                                </span>
                              )}
                            </div>

                            <h3 className="text-xl font-extrabold text-slate-900 leading-snug">{item.title}</h3>

                            {/* Host & Location Info */}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 font-semibold">
                              {isHostAssigned ? (
                                <span className="flex items-center gap-1.5 text-purple-950 font-bold">
                                  <Mic className="w-4 h-4 text-purple-700" />
                                  Assigned Radio Host: {item.host} {item.hostRole && `(${item.hostRole})`}
                                </span>
                              ) : (
                                <span className="flex items-center gap-1.5 text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 font-extrabold text-xs">
                                  <UserX className="w-4 h-4 text-amber-600" />
                                  No Radio Host assigned.
                                </span>
                              )}

                              {item.room && (
                                <span className="flex items-center gap-1 text-slate-500">
                                  <MapPin className="w-3.5 h-3.5 text-purple-600" />
                                  {item.room}
                                </span>
                              )}
                            </div>

                            {/* Description */}
                            {item.description && (
                              <p className="text-xs text-slate-600 leading-relaxed pt-1 font-normal">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Right Side: Actions */}
                        <div className="flex items-center gap-3 shrink-0 self-end lg:self-center w-full lg:w-auto justify-end pt-3 lg:pt-0 border-t lg:border-t-0 border-purple-100">
                          {isLive && onTuneInLive && (
                            <button
                              onClick={onTuneInLive}
                              className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center gap-1.5 transition transform active:scale-95"
                            >
                              <Play className="w-4 h-4 fill-current" />
                              <span>Tune In Live</span>
                            </button>
                          )}

                          <button
                            onClick={() => toggleReminder(item.id, item.title)}
                            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition ${
                              hasReminder
                                ? 'bg-emerald-100 border border-emerald-300 text-emerald-800 shadow-xs'
                                : 'bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-900'
                            }`}
                          >
                            {hasReminder ? (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                <span>Reminder Set</span>
                              </>
                            ) : (
                              <>
                                <Bell className="w-4 h-4 text-purple-600" />
                                <span>Remind Me</span>
                              </>
                            )}
                          </button>

                          {canManageSchedule && (
                            <div className="flex items-center gap-1.5 border-l border-purple-100 pl-3">
                              <button
                                onClick={() => handleOpenEditModal(item)}
                                className="p-2.5 rounded-xl text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 transition"
                                title="Edit Schedule Slot"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteShow(item.id, item.title)}
                                className="p-2.5 rounded-xl text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition"
                                title="Delete Schedule Slot"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* VIEW 2: WEEKLY OVERVIEW CARDS VIEW */}
          {viewMode === 'weekly' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between px-2">
                <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <LayoutGrid className="w-5 h-5 text-purple-700" />
                  <span>Weekly Schedule Overview (Monday - Sunday)</span>
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {days.map((d) => {
                  const dayShows = scheduleList.filter(
                    (s) =>
                      s.day === d &&
                      (selectedCategory === 'All' || s.category === selectedCategory) &&
                      (searchQuery === '' ||
                        s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        (s.host && s.host.toLowerCase().includes(searchQuery.toLowerCase())))
                  );
                  const hasLiveOnDay = dayShows.some((s) => s.isLiveNow || s.status === 'Live');

                  return (
                    <div
                      key={d}
                      className={`rounded-3xl bg-white border shadow-md flex flex-col justify-between overflow-hidden transition hover:shadow-xl ${
                        hasLiveOnDay ? 'border-rose-400 ring-2 ring-rose-400/20' : 'border-purple-100'
                      }`}
                    >
                      {/* Card Header */}
                      <div className="p-4 bg-gradient-to-r from-purple-900 via-indigo-900 to-purple-950 text-white flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-base text-white">{d}</h4>
                          {hasLiveOnDay && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-rose-600 text-white animate-pulse">
                              LIVE
                            </span>
                          )}
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/10 backdrop-blur-md border border-white/10 text-purple-200">
                          {dayShows.length} Shows
                        </span>
                      </div>

                      {/* Day Shows Mini-List */}
                      <div className="p-4 space-y-3 flex-1 bg-slate-50/50">
                        {dayShows.length === 0 ? (
                          <p className="text-xs text-slate-400 italic py-6 text-center">No shows scheduled for {d}</p>
                        ) : (
                          dayShows.map((s) => {
                            const hasReminder = !!reminders[s.id];
                            const isHostAssigned = s.host && s.host.trim() && s.host.toLowerCase() !== 'unassigned';

                            return (
                              <div
                                key={s.id}
                                className={`p-3.5 rounded-2xl bg-white border transition shadow-xs hover:border-purple-300 space-y-1.5 ${
                                  s.isLiveNow || s.status === 'Live' ? 'border-rose-300 bg-rose-50/30' : 'border-purple-100'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-extrabold text-purple-900 bg-purple-100 px-2 py-0.5 rounded-md">
                                    {s.time}
                                  </span>
                                  <span className="text-[10px] font-bold text-slate-500">{s.category}</span>
                                </div>

                                <h5 className="text-xs font-extrabold text-slate-900 leading-snug">{s.title}</h5>

                                <div className="flex items-center justify-between pt-1">
                                  {isHostAssigned ? (
                                    <span className="text-[11px] text-purple-950 font-semibold flex items-center gap-1">
                                      <Mic className="w-3 h-3 text-purple-600" />
                                      {s.host}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] text-amber-800 font-bold bg-amber-50 px-1.5 py-0.5 rounded-md">
                                      No Host assigned
                                    </span>
                                  )}

                                  <button
                                    onClick={() => toggleReminder(s.id, s.title)}
                                    className={`p-1.5 rounded-lg transition ${
                                      hasReminder ? 'text-emerald-600 bg-emerald-50' : 'text-slate-400 hover:text-purple-700'
                                    }`}
                                    title="Toggle reminder"
                                  >
                                    {hasReminder ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Card Footer Button */}
                      <div className="p-3 bg-white border-t border-purple-100 text-center">
                        <button
                          onClick={() => {
                            setSelectedDay(d);
                            setViewMode('daily');
                          }}
                          className="text-xs font-extrabold text-purple-700 hover:text-purple-900 flex items-center justify-center gap-1 mx-auto transition"
                        >
                          <span>View Full {d} Timeline</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Featured Approved Student RJs Spotlight */}
      {approvedRadioHosts.length > 0 && (
        <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-purple-950 text-white p-6 sm:p-8 rounded-3xl shadow-xl space-y-4 border border-purple-800/40">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-purple-300" />
            <h3 className="text-xl font-extrabold">Meet Our Station Student RJs & Presenters</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {approvedRadioHosts.map((host) => (
              <div
                key={host.id}
                className="p-5 rounded-2xl bg-white/10 border border-white/10 backdrop-blur-md space-y-3 flex flex-col justify-between hover:bg-white/15 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    {host.avatarUrl ? (
                      <img
                        src={host.avatarUrl}
                        alt={host.name}
                        className="w-12 h-12 rounded-xl object-cover border-2 border-purple-400 shadow-md shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-purple-600 text-white font-extrabold flex items-center justify-center text-base shadow-md border border-purple-400/40 shrink-0">
                        {host.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <h4 className="text-sm font-extrabold text-white truncate">{host.name}</h4>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 bg-purple-800/80 text-purple-100 rounded-md text-[10px] font-bold">
                          {host.role}
                        </span>
                        <span className="text-[11px] text-purple-200 font-medium truncate">{host.department}</span>
                      </div>
                    </div>
                  </div>

                  {host.bio && (
                    <p className="text-xs text-purple-200/90 leading-relaxed line-clamp-3">
                      {host.bio}
                    </p>
                  )}
                </div>

                {host.assignedShows && host.assignedShows.length > 0 && (
                  <div className="pt-2 border-t border-purple-800/40 space-y-1">
                    <span className="text-[10px] uppercase font-extrabold tracking-wider text-purple-300 block">
                      Assigned Shows ({host.assignedShows.length}):
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {host.assignedShows.map((show, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 bg-indigo-950/80 border border-indigo-700/60 text-indigo-200 rounded-md text-[10px] font-semibold"
                        >
                          🎙️ {show}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Show Creation Modal (Admin / Radio Hosts Only) */}
      {isProposeModalOpen && canManageSchedule && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-purple-100 space-y-5 relative my-8">
            <button
              onClick={() => setIsProposeModalOpen(false)}
              className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-100 text-purple-900 rounded-full text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-purple-700" />
                <span>Station Schedule Manager</span>
              </div>
              <h3 className="text-xl font-extrabold text-slate-900">
                {editingScheduleId ? 'Edit Schedule Slot' : 'Create New Schedule Slot'}
              </h3>
              <p className="text-xs text-slate-500">
                {editingScheduleId
                  ? 'Update the details for this scheduled radio show slot.'
                  : 'Publish a new radio show schedule slot to CampusWave Radio 98.5 FM.'}
              </p>
            </div>

            <form onSubmit={handleCreateShow} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Show Title
                </label>
                <input
                  type="text"
                  value={showTitle}
                  onChange={(e) => setShowTitle(e.target.value)}
                  placeholder="e.g. AI & Robotics Weekly Digest"
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Assign Radio Host
                </label>
                <select
                  value={selectedHostId}
                  onChange={(e) => setSelectedHostId(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                >
                  <option value="unassigned">-- No Radio Host assigned --</option>
                  {approvedRadioHosts.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.department})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ScheduleItem['category'])}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                  >
                    <option value="Music">Music</option>
                    <option value="Tech & AI">Tech & AI</option>
                    <option value="Campus News">Campus News</option>
                    <option value="Talk Show">Talk Show</option>
                    <option value="Exam Special">Exam Special</option>
                    <option value="Sports & Culture">Sports & Culture</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Day of Week
                  </label>
                  <select
                    value={day}
                    onChange={(e) => setDay(e.target.value as ScheduleItem['day'])}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                  >
                    {days.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Time Slot
                  </label>
                  <input
                    type="text"
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    placeholder="e.g. 02:00 PM - 03:30 PM"
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. CSE / Robotics"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Description / Summary
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Format, topics, or playlist details..."
                  rows={3}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 transition"
              >
                {editingScheduleId ? <Edit3 className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                <span>{editingScheduleId ? 'Save Schedule Changes' : 'Publish Schedule Slot'}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
