import { AnnouncementItem } from '../types';

const ANNOUNCEMENTS_STORAGE_KEY = 'eduvibe_announcements_v1';

const notifyUpdate = () => {
  window.dispatchEvent(new Event('eduvibe_announcements_updated'));
};

export const getAnnouncements = (): AnnouncementItem[] => {
  try {
    const raw = localStorage.getItem(ANNOUNCEMENTS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('Error reading announcements:', error);
    return [];
  }
};

export const saveAnnouncements = (items: AnnouncementItem[]): void => {
  try {
    localStorage.setItem(ANNOUNCEMENTS_STORAGE_KEY, JSON.stringify(items));
    notifyUpdate();
  } catch (error) {
    console.error('Error saving announcements:', error);
  }
};

export const addAnnouncement = (data: {
  title: string;
  content: string;
  description?: string;
  category: AnnouncementItem['category'];
  publishDate?: string;
  expiryDate?: string;
  attachmentName?: string;
  attachmentUrl?: string;
  author?: string;
  venue?: string;
  time?: string;
  badgeText?: string;
  tags?: string[];
}): AnnouncementItem => {
  const current = getAnnouncements();
  const now = new Date();
  const formattedPublishDate = now.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const newItem: AnnouncementItem = {
    id: `anc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    title: data.title.trim(),
    content: data.content.trim(),
    description: (data.description || data.content).trim(),
    category: data.category || 'General',
    publishDate: data.publishDate || formattedPublishDate,
    date: data.publishDate || formattedPublishDate,
    expiryDate: data.expiryDate?.trim() || undefined,
    attachmentName: data.attachmentName?.trim() || undefined,
    attachmentUrl: data.attachmentUrl?.trim() || undefined,
    author: data.author?.trim() || 'Admin',
    venue: data.venue?.trim() || undefined,
    time: data.time?.trim() || undefined,
    badgeText: data.badgeText?.trim() || undefined,
    tags: data.tags || [data.category, 'Official Notice'],
  };

  const updated = [newItem, ...current];
  saveAnnouncements(updated);
  return newItem;
};

export const deleteAnnouncement = (id: string): void => {
  const current = getAnnouncements();
  const updated = current.filter((a) => a.id !== id);
  saveAnnouncements(updated);
};
