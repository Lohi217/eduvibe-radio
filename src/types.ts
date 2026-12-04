export type AuthMode = 'login' | 'signup';

export type UserRole = 'student' | 'broadcaster' | 'faculty' | 'guest' | 'admin';

export interface UserProfile {
  uid?: string;
  name: string;
  email: string;
  role: UserRole;
  collegeId?: string;
  department?: string;
  year?: string;
  designation?: string;
  frequencyPreference?: string;
  avatarUrl?: string;
  bio?: string;
  favoriteGenre?: string;
  listeningHours?: number;
  trackRequests?: number;
  studentVerified?: boolean;
}

export interface HostApplication {
  id: string;
  applicantName: string;
  applicantEmail: string;
  applicantRole: UserRole;
  whyRJ: string;
  languages: string;
  communicationSkills: string;
  experience: string;
  audioSampleName?: string;
  audioSampleUrl?: string;
  resumeName?: string;
  submittedAt: string;
  status: 'Pending' | 'Accepted' | 'Rejected' | 'Interview';
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}

export type DashboardTab = 'live' | 'schedule' | 'requests' | 'announcements' | 'podcasts' | 'profile' | 'admin' | 'become-host';

export interface ScheduleItem {
  id: string;
  time: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
  title: string;
  host: string;
  hostRole: string;
  category: 'Music' | 'Tech & AI' | 'Campus News' | 'Talk Show' | 'Exam Special' | 'Sports & Culture';
  department: string;
  status?: 'Upcoming' | 'Live' | 'Completed';
  isLiveNow?: boolean;
  description?: string;
  room?: string;
  listenersCount?: number;
  tags?: string[];
}

export interface SongRequestItem {
  id: string;
  title: string;
  artist: string;
  requestedBy: string;
  requestedByEmail?: string;
  department: string;
  dedicationMessage?: string;
  likesCount: number;
  likedByUsers: string[];
  timeRequested: string;
  timestamp: number;
  status: 'Pending' | 'Playing' | 'Completed';
  upvotes?: number;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  description?: string;
  content: string;
  category: 'Placement Drive' | 'Hackathon' | 'Workshop' | 'Holiday' | 'Cultural Fest' | 'Academic Alert' | 'General' | string;
  publishDate: string;
  date: string;
  expiryDate?: string;
  attachmentName?: string;
  attachmentUrl?: string;
  author: string;
  venue?: string;
  time?: string;
  audioDuration?: string;
  isImportant?: boolean;
  deadline?: string;
  badgeText?: string;
  tags?: string[];
  registeredCount?: number;
}

export interface LiveAnnouncementItem {
  id: string;
  title: string;
  message: string;
  createdAt: any;
  audioUrl?: string;
  speakerName?: string;
  speakerRole?: string;
  isLive?: boolean;
}

export interface PodcastEpisode {
  id: string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  coverGradient?: string;
  audioUrl?: string;
  category: string;
  duration: string;
  uploadedBy: string;
  host: string;
  date: string;
  plays: number;
  likes: number;
  likedByUsers?: string[];
  series?: string;
}
