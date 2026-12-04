import { SongRequestItem } from '../types';

const STORAGE_KEY = 'eduvibe_song_requests_v3';

// Broadcast custom event when song requests update
const notifyUpdate = () => {
  window.dispatchEvent(new Event('eduvibe_song_requests_updated'));
};

export const getSongRequests = (): SongRequestItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const items: SongRequestItem[] = JSON.parse(raw);
    if (!Array.isArray(items)) {
      return [];
    }

    // Sort queue by: 1. Highest Likes, 2. Request Time (newest first)
    return items.sort((a, b) => {
      const likesA = a.likesCount ?? a.upvotes ?? 0;
      const likesB = b.likesCount ?? b.upvotes ?? 0;
      if (likesB !== likesA) {
        return likesB - likesA;
      }
      return (b.timestamp || 0) - (a.timestamp || 0);
    });
  } catch (error) {
    console.error('Error reading song requests:', error);
    return [];
  }
};

export const addSongRequest = (data: {
  title: string;
  artist?: string;
  requestedBy: string;
  requestedByEmail?: string;
  department?: string;
  dedicationMessage?: string;
}): SongRequestItem => {
  const requests = getSongRequests();

  const now = new Date();
  const timeFormatted = `${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • ${now.toLocaleDateString()}`;

  const newRequest: SongRequestItem = {
    id: `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    title: data.title.trim(),
    artist: data.artist?.trim() || 'Requested Track',
    requestedBy: data.requestedBy.trim(),
    requestedByEmail: data.requestedByEmail?.trim() || '',
    department: data.department?.trim() || 'General',
    dedicationMessage: data.dedicationMessage?.trim() || '',
    likesCount: 0,
    likedByUsers: [],
    timeRequested: timeFormatted,
    timestamp: Date.now(),
    status: 'Pending',
    upvotes: 0,
  };

  const updated = [newRequest, ...requests];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  notifyUpdate();
  return newRequest;
};

export const likeSongRequest = (
  requestId: string,
  userIdentifier: string
): { success: boolean; message: string; likesCount: number; alreadyLiked?: boolean } => {
  const requests = getSongRequests();
  const index = requests.findIndex((r) => r.id === requestId);

  if (index === -1) {
    return { success: false, message: 'Song request not found.', likesCount: 0 };
  }

  const req = requests[index];
  const likedBy = req.likedByUsers || [];

  if (likedBy.includes(userIdentifier)) {
    return {
      success: false,
      message: 'You have already liked this song request! Only one like per user is allowed.',
      likesCount: req.likesCount || 0,
      alreadyLiked: true,
    };
  }

  // Add user to likedByUsers array and increment likesCount
  const updatedLikedBy = [...likedBy, userIdentifier];
  const newLikesCount = updatedLikedBy.length;

  requests[index] = {
    ...req,
    likedByUsers: updatedLikedBy,
    likesCount: newLikesCount,
    upvotes: newLikesCount,
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
  notifyUpdate();

  return {
    success: true,
    message: `Liked "${req.title}"! (${newLikesCount} 👍 Likes)`,
    likesCount: newLikesCount,
  };
};

export const updateSongRequestStatus = (
  requestId: string,
  status: 'Pending' | 'Playing' | 'Completed'
): boolean => {
  const requests = getSongRequests();
  const index = requests.findIndex((r) => r.id === requestId);

  if (index === -1) {
    return false;
  }

  requests[index] = {
    ...requests[index],
    status,
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
  notifyUpdate();
  return true;
};

export const deleteSongRequest = (requestId: string): boolean => {
  const requests = getSongRequests();
  const filtered = requests.filter((r) => r.id !== requestId);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  notifyUpdate();
  return true;
};
