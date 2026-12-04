import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  increment,
  Timestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, auth } from '../firebase';
import { UserProfile, AnnouncementItem, LiveAnnouncementItem, ScheduleItem, SongRequestItem, PodcastEpisode } from '../types';
import { getCurrentSession } from './authService';
const songTrack1 = '/song.mp3';
const songTrack2 = '/song1.mp3';

export const resolveAudioUrl = (url?: string | null): string => {
  if (!url || typeof url !== 'string') return songTrack1;
  const trimmed = url.trim();
  if (!trimmed) return songTrack1;

  const lower = trimmed.toLowerCase();

  if (lower.includes('song1')) {
    return songTrack2;
  }

  if (lower.includes('song') || lower.includes('/src/assets/')) {
    return songTrack1;
  }

  return trimmed;
};

export interface FirestoreSong {
  id: string;
  title: string;
  artist: string;
  albumArt?: string;
  src: string;
  duration?: string;
  durationSeconds?: number;
  playlistName?: string;
  uploadedAt?: any;
}

// ==========================================
// 1. USERS COLLECTION ('users')
// ==========================================
export const getUserDocId = (uidOrEmail?: string | null, user?: UserProfile | null): string => {
  if (auth.currentUser?.uid) return auth.currentUser.uid;
  if (uidOrEmail && !uidOrEmail.includes('@') && uidOrEmail !== 'guest_user') return uidOrEmail;
  if (user?.uid && !user.uid.includes('@')) return user.uid;
  const current = getCurrentSession();
  if (current?.uid && !current.uid.includes('@')) return current.uid;
  return 'guest_user';
};

export const getUserUid = (user?: UserProfile | null): string => {
  return getUserDocId(null, user);
};

export const upsertUserInFirestore = async (
  user: UserProfile,
  explicitUid?: string,
  options: { isOnline?: boolean; isLogin?: boolean } = {}
): Promise<string | null> => {
  const uid = (explicitUid && !explicitUid.includes('@'))
    ? explicitUid
    : user.uid || auth.currentUser?.uid || getUserDocId(null, user);

  if (!uid || uid === 'guest_user') return null;

  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);

    const userEmail = (user.email || auth.currentUser?.email || '').trim().toLowerCase();
    const isOnline = options.isOnline !== undefined ? options.isOnline : true;

    if (!snap.exists()) {
      // CREATE exactly one document using Firebase Auth UID
      await setDoc(
        userRef,
        {
          uid,
          name: user.name || 'Campus User',
          email: userEmail,
          role: user.role || 'student',
          collegeId: user.collegeId || 'CW-2026',
          department: user.department || '',
          year: user.year || '',
          bio: user.bio || '',
          favoriteGenre: user.favoriteGenre || '',
          avatarUrl: user.avatarUrl || '',
          isOnline,
          createdAt: serverTimestamp(),
          lastLogin: serverTimestamp(),
          lastSeen: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      // UPDATE existing document only (never create another document)
      const updateData: Record<string, any> = {
        uid,
        updatedAt: serverTimestamp(),
      };
      if (user.name) updateData.name = user.name;
      if (userEmail) updateData.email = userEmail;
      if (user.role) updateData.role = user.role;
      if (user.collegeId !== undefined) updateData.collegeId = user.collegeId;
      if (user.department !== undefined) updateData.department = user.department;
      if (user.year !== undefined) updateData.year = user.year;
      if (user.bio !== undefined) updateData.bio = user.bio;
      if (user.favoriteGenre !== undefined) updateData.favoriteGenre = user.favoriteGenre;
      if (user.avatarUrl !== undefined) updateData.avatarUrl = user.avatarUrl;

      if (options.isLogin) {
        updateData.isOnline = true;
        updateData.lastLogin = serverTimestamp();
        updateData.lastSeen = serverTimestamp();
      } else if (options.isOnline !== undefined) {
        updateData.isOnline = options.isOnline;
        updateData.lastSeen = serverTimestamp();
      }

      await setDoc(userRef, updateData, { merge: true });
    }

    return uid;
  } catch (error: any) {
    console.error('Error in upsertUserInFirestore:', error?.code || error?.message || error);
    return null;
  }
};

export const saveUserToFirestore = async (user: UserProfile, explicitUid?: string): Promise<void> => {
  await upsertUserInFirestore(user, explicitUid, { isOnline: true });
};

export const getUserFromFirestore = async (
  emailOrUid: string
): Promise<UserProfile | null> => {
  try {
    const currentUser = auth.currentUser;

    // Prefer the Firebase Authentication UID.
    const uid =
      currentUser?.uid ||
      (emailOrUid && !emailOrUid.includes('@') ? emailOrUid : null);

    if (uid) {
      const userRef = doc(db, 'users', uid);
      const snap = await getDoc(userRef);

      if (snap.exists()) {
        return snap.data() as UserProfile;
      }
    }

    // If only an email is available, find the existing UID document
    // by querying the email field. Do NOT create a document using the email.
    if (emailOrUid?.includes('@')) {
      const qEmail = query(
        collection(db, 'users'),
        where('email', '==', emailOrUid.trim().toLowerCase())
      );

      const qEmailSnap = await getDocs(qEmail);

      if (!qEmailSnap.empty) {
        return qEmailSnap.docs[0].data() as UserProfile;
      }
    }

    return null;
  } catch (error) {
    console.error('Error getting user from Firestore:', error);
    return null;
  }
};

// ==========================================
// 2. ANNOUNCEMENTS COLLECTION ('announcements')
// ==========================================
export const subscribeAnnouncements = (callback: (items: AnnouncementItem[]) => void) => {
  const colRef = collection(db, 'announcements');
  return onSnapshot(colRef, (snap) => {
    const items: AnnouncementItem[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ...(data as Omit<AnnouncementItem, 'id'>),
      };
    });
    // Preserve history order (newest announcements first)
    items.sort((a: any, b: any) => {
      const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.timestamp || 0);
      const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.timestamp || 0);
      return tB - tA;
    });
    callback(items);
  }, (err) => {
    console.error('Announcements Firestore subscription error:', err);
  });
};

export const addAnnouncementToFirestore = async (item: Omit<AnnouncementItem, 'id'>): Promise<string> => {
  try {
    const colRef = collection(db, 'announcements');
    const docRef = await addDoc(colRef, {
      ...item,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (err) {
    console.error('Error adding announcement to Firestore:', err);
    return '';
  }
};

export const updateAnnouncementInFirestore = async (id: string, updates: Partial<AnnouncementItem>): Promise<void> => {
  if (!id) return;
  try {
    const docRef = doc(db, 'announcements', id);
    await setDoc(docRef, updates, { merge: true });
  } catch (err) {
    console.error('Error updating announcement in Firestore:', err);
  }
};

export const deleteAnnouncementFromFirestore = async (id: string): Promise<void> => {
  if (!id) return;
  try {
    const docRef = doc(db, 'announcements', id);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Error deleting announcement from Firestore:', err);
  }
};

// ==========================================
// 2B. LIVE ANNOUNCEMENTS COLLECTION ('liveAnnouncements')
// ==========================================
export const subscribeLiveAnnouncements = (callback: (items: LiveAnnouncementItem[]) => void) => {
  const colRef = collection(db, 'liveAnnouncements');
  return onSnapshot(colRef, (snap) => {
    const items: LiveAnnouncementItem[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || 'Live Voice Notice'),
        message: String(data.message || data.content || data.description || ''),
        createdAt: data.createdAt || data.timestamp || Date.now(),
        audioUrl: String(data.audioUrl || data.announcementAudioUrl || data.url || data.audio || ''),
        speakerName: String(data.speakerName || data.createdBy || data.author || 'Admin'),
        speakerRole: String(data.speakerRole || ''),
        createdBy: String(data.createdBy || data.speakerName || 'Admin'),
        isLive: Boolean(data.isLive),
      };
    });

    // Sort newest live announcements first
    items.sort((a: any, b: any) => {
      const getTime = (val: any) => {
        if (!val) return 0;
        if (typeof val === 'number') return val;
        if (val.toMillis) return val.toMillis();
        if (val.toDate) return val.toDate().getTime();
        const parsed = new Date(val).getTime();
        return isNaN(parsed) ? 0 : parsed;
      };
      return getTime(b.createdAt) - getTime(a.createdAt);
    });

    callback(items);
  }, (err) => {
    console.error('Live Announcements Firestore subscription error:', err);
  });
};

export const addLiveAnnouncementToFirestore = async (item: Omit<LiveAnnouncementItem, 'id' | 'createdAt'> & { createdAt?: any }): Promise<string> => {
  try {
    const colRef = collection(db, 'liveAnnouncements');
    const docRef = await addDoc(colRef, {
      ...item,
      createdAt: item.createdAt || serverTimestamp(),
    });
    return docRef.id;
  } catch (err) {
    console.error('Error adding live announcement to Firestore:', err);
    return '';
  }
};

export const updateLiveAnnouncementInFirestore = async (id: string, updates: Partial<LiveAnnouncementItem>): Promise<void> => {
  if (!id) return;
  try {
    const docRef = doc(db, 'liveAnnouncements', id);
    await setDoc(docRef, updates, { merge: true });
  } catch (err) {
    console.error('Error updating live announcement in Firestore:', err);
  }
};

export const deleteLiveAnnouncementFromFirestore = async (id: string): Promise<void> => {
  if (!id) return;
  try {
    const docRef = doc(db, 'liveAnnouncements', id);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Error deleting live announcement from Firestore:', err);
  }
};

// ==========================================
// 2C. REAL-TIME LIVE ANNOUNCEMENT RADIO CONTROL ('radioControl/liveAnnouncement')
// ==========================================
export interface RadioControlLiveAnnouncementDoc {
  active: boolean;
  hostName: string;
  startedAt?: any;
  updatedAt?: any;
  announcementType: 'live';
}

export const subscribeRadioControlLiveAnnouncement = (
  callback: (data: RadioControlLiveAnnouncementDoc | null) => void
): (() => void) => {
  const docRef = doc(db, 'radioControl', 'liveAnnouncement');
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        callback({
          active: Boolean(data?.active),
          hostName: String(data?.hostName || ''),
          startedAt: data?.startedAt || null,
          updatedAt: data?.updatedAt || null,
          announcementType: 'live',
        });
      } else {
        callback({
          active: false,
          hostName: '',
          startedAt: null,
          updatedAt: null,
          announcementType: 'live',
        });
      }
    },
    (error) => {
      console.error('Error subscribing to radioControl/liveAnnouncement:', error);
    }
  );
};

export const startLiveAnnouncementInRadioControl = async (
  hostName: string
): Promise<void> => {
  try {
    const docRef = doc(db, 'radioControl', 'liveAnnouncement');
    await setDoc(
      docRef,
      {
        active: true,
        hostName: hostName || 'Radio Host',
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        announcementType: 'live',
      },
      { merge: true }
    );
  } catch (err) {
    console.error('Error starting live announcement in radioControl:', err);
    throw err;
  }
};

export const endLiveAnnouncementInRadioControl = async (): Promise<void> => {
  try {
    const docRef = doc(db, 'radioControl', 'liveAnnouncement');
    await setDoc(
      docRef,
      {
        active: false,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.error('Error ending live announcement in radioControl:', err);
    throw err;
  }
};

// ==========================================
// 3. SCHEDULES COLLECTION ('schedules')
// ==========================================
export const subscribeSchedules = (callback: (items: ScheduleItem[]) => void) => {
  const colRef = collection(db, 'schedules');
  return onSnapshot(colRef, (snap) => {
    const items: ScheduleItem[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ScheduleItem, 'id'>),
    }));

    const dayOrder: Record<string, number> = {
      Monday: 1,
      Tuesday: 2,
      Wednesday: 3,
      Thursday: 4,
      Friday: 5,
      Saturday: 6,
      Sunday: 7,
    };

    items.sort((a, b) => {
      const orderA = dayOrder[a.day] || 8;
      const orderB = dayOrder[b.day] || 8;
      if (orderA !== orderB) return orderA - orderB;
      const tA = (a as any).createdAt?.toMillis ? (a as any).createdAt.toMillis() : 0;
      const tB = (b as any).createdAt?.toMillis ? (b as any).createdAt.toMillis() : 0;
      return tB - tA;
    });

    callback(items);
  }, (err) => {
    console.error('Schedules Firestore subscription error:', err);
  });
};

export const addScheduleToFirestore = async (item: Omit<ScheduleItem, 'id'>): Promise<string> => {
  try {
    const colRef = collection(db, 'schedules');
    const docRef = await addDoc(colRef, {
      ...item,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (err) {
    console.error('Error adding schedule to Firestore:', err);
    return '';
  }
};

export const updateScheduleInFirestore = async (id: string, updates: Partial<ScheduleItem>): Promise<void> => {
  if (!id) return;
  try {
    const docRef = doc(db, 'schedules', id);
    await updateDoc(docRef, updates);
  } catch (err) {
    console.error('Error updating schedule in Firestore:', err);
  }
};

export const deleteScheduleFromFirestore = async (id: string): Promise<void> => {
  if (!id) return;
  try {
    const docRef = doc(db, 'schedules', id);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Error deleting schedule from Firestore:', err);
  }
};

// ==========================================
// 4. SONG REQUESTS COLLECTION ('songRequests')
// ==========================================
export const subscribeSongRequests = (callback: (items: SongRequestItem[]) => void) => {
  const colRef = collection(db, 'songRequests');
  return onSnapshot(colRef, (snap) => {
    const items: SongRequestItem[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SongRequestItem, 'id'>),
    }));
    callback(items);
  }, (err) => {
    console.error('SongRequests Firestore subscription error:', err);
  });
};

export const addSongRequestToFirestore = async (item: Omit<SongRequestItem, 'id'>): Promise<string> => {
  try {
    const colRef = collection(db, 'songRequests');
    const docRef = await addDoc(colRef, {
      ...item,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (err) {
    console.error('Error adding song request to Firestore:', err);
    return '';
  }
};

export const updateSongRequestInFirestore = async (id: string, updates: Partial<SongRequestItem>): Promise<void> => {
  if (!id) return;
  try {
    const docRef = doc(db, 'songRequests', id);
    await updateDoc(docRef, updates);
  } catch (err) {
    console.error('Error updating song request in Firestore:', err);
  }
};

export const updateSongRequestStatusInFirestore = async (id: string, newStatus: 'Pending' | 'Playing' | 'Completed'): Promise<void> => {
  if (!id) return;
  try {
    const docRef = doc(db, 'songRequests', id);
    await updateDoc(docRef, { status: newStatus });
  } catch (err) {
    console.error('Error updating song request status in Firestore:', err);
  }
};

export const likeSongRequestInFirestore = async (id: string, userIdentifier: string): Promise<{ success: boolean; message: string }> => {
  if (!id) return { success: false, message: 'Invalid song request ID' };
  try {
    const docRef = doc(db, 'songRequests', id);
    const snap = await getDoc(docRef);

    if (!snap.exists()) {
      return { success: false, message: 'Song request not found.' };
    }

    const data = snap.data() as SongRequestItem;
    const likedByUsers = data.likedByUsers || [];
    let currentLikes = data.likesCount ?? data.upvotes ?? 0;

    if (likedByUsers.includes(userIdentifier)) {
      // Already liked, toggle off or inform
      const updatedUsers = likedByUsers.filter((u) => u !== userIdentifier);
      const newCount = Math.max(0, currentLikes - 1);
      await updateDoc(docRef, {
        likedByUsers: updatedUsers,
        likesCount: newCount,
        upvotes: newCount,
      });
      return { success: true, message: `Removed like for "${data.title}"` };
    } else {
      // Add like
      const updatedUsers = [...likedByUsers, userIdentifier];
      const newCount = currentLikes + 1;
      await updateDoc(docRef, {
        likedByUsers: updatedUsers,
        likesCount: newCount,
        upvotes: newCount,
      });
      return { success: true, message: `Liked "${data.title}"!` };
    }
  } catch (err) {
    console.error('Error liking song request in Firestore:', err);
    return { success: false, message: 'Failed to like song request' };
  }
};

export const deleteSongRequestFromFirestore = async (id: string): Promise<void> => {
  if (!id) return;
  try {
    const docRef = doc(db, 'songRequests', id);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Error deleting song request from Firestore:', err);
  }
};

// ==========================================
// 4.5. PODCASTS COLLECTION ('podcasts')
// ==========================================
export const subscribePodcasts = (callback: (items: PodcastEpisode[]) => void) => {
  const colRef = collection(db, 'podcasts');
  return onSnapshot(colRef, (snap) => {
    console.log("Podcast count:", snap.size);
    console.log("Podcast docs:", snap.docs.map(doc => doc.data()));
    const items: PodcastEpisode[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title || 'Untitled Podcast',
        description: data.description || '',
        thumbnailUrl: data.thumbnailUrl || '',
        coverGradient: data.coverGradient || 'from-purple-900 to-indigo-950',
        category: data.category || 'General',
        duration: data.duration || '15:00',
        uploadedBy: data.uploadedBy || data.host || 'Podcast Host',
        host: data.host || data.uploadedBy || 'Podcast Host',
        date: data.date || '',
        plays: typeof data.plays === 'number' ? data.plays : 0,
        likes: typeof data.likes === 'number' ? data.likes : 0,
        likedByUsers: Array.isArray(data.likedByUsers) ? data.likedByUsers : [],
        series: data.series || 'Campus Series',
        audioUrl: resolveAudioUrl(data.audioUrl),
      };
    });

    items.sort((a: any, b: any) => {
      const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.timestamp || 0);
      const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.timestamp || 0);
      return tB - tA;
    });

    callback(items);
  }, (err) => {
    console.error('Podcasts Firestore subscription error:', err);
  });
};

export const uploadFileToStorage = async (file: File, folder: string): Promise<string> => {
  const cleanFileName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const storageRef = ref(storage, `${folder}/${Date.now()}_${cleanFileName}`);
  const snapshot = await uploadBytes(storageRef, file);
  return await getDownloadURL(snapshot.ref);
};

export const addPodcastToFirestore = async (item: Omit<PodcastEpisode, 'id'>): Promise<string> => {
  try {
    const colRef = collection(db, 'podcasts');
    const docRef = await addDoc(colRef, {
      ...item,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (err) {
    console.error('Error adding podcast to Firestore:', err);
    return '';
  }
};

export const updatePodcastInFirestore = async (id: string, updates: Partial<PodcastEpisode>): Promise<void> => {
  if (!id) return;
  try {
    const docRef = doc(db, 'podcasts', id);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.error('Error updating podcast in Firestore:', err);
  }
};

export const deletePodcastFromFirestore = async (id: string): Promise<void> => {
  if (!id) return;
  try {
    const docRef = doc(db, 'podcasts', id);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Error deleting podcast from Firestore:', err);
  }
};

export const recordPodcastListenInFirestore = async (podcastId: string): Promise<void> => {
  try {
    const docRef = doc(db, 'podcasts', podcastId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const currentPlays = snap.data().plays || 0;
      await updateDoc(docRef, { plays: currentPlays + 1 });
    }
  } catch (err) {
    console.error('Error recording podcast listen in Firestore:', err);
  }
};

export const likePodcastInFirestore = async (
  podcastId: string,
  userIdentifier: string
): Promise<{ success: boolean; message: string; likesCount: number; alreadyLiked?: boolean }> => {
  try {
    const docRef = doc(db, 'podcasts', podcastId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      return { success: false, message: 'Podcast episode not found.', likesCount: 0 };
    }

    const data = snap.data() as PodcastEpisode;
    const likedBy = data.likedByUsers || [];

    if (likedBy.includes(userIdentifier)) {
      return {
        success: false,
        message: 'You have already liked this podcast. Only one like per user is allowed.',
        likesCount: data.likes || 0,
        alreadyLiked: true,
      };
    }

    const updatedLikedBy = [...likedBy, userIdentifier];
    const newLikesCount = updatedLikedBy.length;

    await updateDoc(docRef, {
      likedByUsers: updatedLikedBy,
      likes: newLikesCount,
    });

    return {
      success: true,
      message: `Liked "${data.title}"! ❤️`,
      likesCount: newLikesCount,
    };
  } catch (err: any) {
    console.error('Error liking podcast in Firestore:', err);
    return { success: false, message: err.message || 'Failed to like podcast.', likesCount: 0 };
  }
};

// ==========================================
// 4.5. REAL-TIME LOGGED-IN USERS TRACKING ('users' collection)
// ==========================================
export interface UserSessionDoc {
  id: string; // docId in 'users'
  userId: string;
  name: string;
  email: string;
  role: string;
  isOnline: boolean;
  loginTime?: any;
  lastSeen?: any;
}

export const subscribeOnlineUserSessions = (
  callback: (users: UserSessionDoc[], count: number) => void
): (() => void) => {
  const usersRef = collection(db, 'users');
  const onlineQuery = query(usersRef, where('isOnline', '==', true));

  let timerId: ReturnType<typeof setInterval> | null = null;
  let latestSnapshotDocs: any[] = [];

  const processAndCallback = () => {
    const userMap = new Map<string, UserSessionDoc>();
    const nowMs = Date.now();

    latestSnapshotDocs.forEach((docSnap) => {
      const data = docSnap.data();
      const uid = docSnap.id;
      // Filter out any legacy non-UID documents if they exist
      if (uid === 'guest_user' || uid.includes('@')) return;

      const lastSeenRaw = data.lastSeen;
      let isStale = false;
      if (lastSeenRaw) {
        let lastSeenMs: number | null = null;
        if (typeof lastSeenRaw.toMillis === 'function') {
          lastSeenMs = lastSeenRaw.toMillis();
        } else if (typeof lastSeenRaw.toDate === 'function') {
          lastSeenMs = lastSeenRaw.toDate().getTime();
        } else if (lastSeenRaw.seconds) {
          lastSeenMs = lastSeenRaw.seconds * 1000;
        } else if (typeof lastSeenRaw === 'number') {
          lastSeenMs = lastSeenRaw;
        } else if (typeof lastSeenRaw === 'string') {
          const p = new Date(lastSeenRaw).getTime();
          if (!isNaN(p)) lastSeenMs = p;
        }
        if (lastSeenMs !== null && nowMs - lastSeenMs > 90000) {
          isStale = true;
        }
      }

      if (data.isOnline !== true || isStale) {
        return;
      }

      const sessionDoc: UserSessionDoc = {
        id: uid,
        userId: uid,
        name: data.name || 'Campus User',
        email: data.email || '',
        role: data.role || 'student',
        isOnline: true,
        loginTime: data.lastLogin || data.createdAt || null,
        lastSeen: data.lastSeen || null,
      };

      // Map strictly by UID - exactly one entry per Firebase Auth UID
      userMap.set(uid, sessionDoc);
    });

    const list = Array.from(userMap.values());
    callback(list, list.length);
  };

  const unsub = onSnapshot(
    onlineQuery,
    (snapshot) => {
      latestSnapshotDocs = snapshot.docs;
      processAndCallback();
    },
    (err: any) => {
      console.error('users collection Firestore subscription error:', err?.code || err?.message || err);
    }
  );

  timerId = setInterval(() => {
    if (latestSnapshotDocs.length > 0) {
      processAndCallback();
    }
  }, 15000);

  return () => {
    unsub();
    if (timerId) clearInterval(timerId);
  };
};

const lastSeenWriteTimeMap: Record<string, number> = {};

export const startUserSessionInFirestore = async (
  uidOrEmail?: string | null,
  user?: UserProfile | null
): Promise<void> => {
  const targetUid = (uidOrEmail && !uidOrEmail.includes('@')) ? uidOrEmail : undefined;
  if (user) {
    await upsertUserInFirestore(user, targetUid, { isOnline: true, isLogin: true });
  } else {
    const uid = targetUid || auth.currentUser?.uid || getUserDocId();
    if (uid && uid !== 'guest_user') {
      const userRef = doc(db, 'users', uid);
      await setDoc(
        userRef,
        {
          uid,
          isOnline: true,
          lastLogin: serverTimestamp(),
          lastSeen: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  }
};

export const updateUserLastSeenInFirestore = async (uidOrEmail?: string | null): Promise<void> => {
  const uid = (uidOrEmail && !uidOrEmail.includes('@')) ? uidOrEmail : (auth.currentUser?.uid || getUserDocId());
  if (!uid || uid === 'guest_user') return;

  const now = Date.now();
  if (lastSeenWriteTimeMap[uid] && now - lastSeenWriteTimeMap[uid] < 15000) {
    return;
  }
  lastSeenWriteTimeMap[uid] = now;

  try {
    const userRef = doc(db, 'users', uid);
    await setDoc(
      userRef,
      {
        uid,
        isOnline: true,
        lastSeen: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err: any) {
    console.error('Error updating lastSeen in users:', err?.code || err?.message || err);
  }
};

export const stopUserSessionInFirestore = async (uidOrEmail?: string | null): Promise<void> => {
  const uid = (uidOrEmail && !uidOrEmail.includes('@')) ? uidOrEmail : (auth.currentUser?.uid || getUserDocId());
  if (!uid || uid === 'guest_user') return;

  try {
    const userRef = doc(db, 'users', uid);
    await setDoc(
      userRef,
      {
        uid,
        isOnline: false,
        lastSeen: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err: any) {
    console.error('Error stopping user session in users:', err?.code || err?.message || err);
  }
};

// ==========================================
// 5. LISTENER SESSIONS COLLECTION ('listenerSessions')
// Real-time listener tracking and active session management
// ==========================================
export interface ActiveListenerDoc {
  id: string;
  sessionKey: string;
  userName: string;
  userId: string;
  role: string;
  department?: string;
  active: boolean;
  isActive: boolean;
  joinedAt?: any;
  leftAt?: any;
  listeningMinutes?: number;
  lastSeen?: any;
}

export const subscribeActiveListeners = (callback: (listeners: ActiveListenerDoc[]) => void) => {
  const colRef = collection(db, 'listenerSessions');
  const activeQuery = query(colRef, where('isActive', '==', true));
  return onSnapshot(
    activeQuery,
    (snap) => {
      const list: ActiveListenerDoc[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        list.push({
          id: docSnap.id,
          sessionKey: docSnap.id,
          userName: data.userName || data.name || 'Campus Listener',
          userId: data.userId || docSnap.id,
          role: data.role || 'student',
          department: data.department || '',
          active: true,
          isActive: true,
          joinedAt: data.joinedAt || data.startedAt || data.lastActive || null,
          leftAt: data.leftAt || null,
          listeningMinutes: Number(data.listeningMinutes || 0),
          lastSeen: data.lastSeen || data.lastActive || null,
        });
      });
      callback(list);
    },
    (err) => {
      console.error('listenerSessions Firestore subscription error:', err);
    }
  );
};

export const subscribeListenerSessions = (callback: (count: number) => void) => {
  const colRef = collection(db, 'listenerSessions');
  const activeQuery = query(colRef, where('isActive', '==', true));
  return onSnapshot(
    activeQuery,
    (snap) => {
      callback(snap.size);
    },
    (err) => {
      console.error('listenerSessions Firestore subscription error:', err);
    }
  );
};

export const startListenerSessionInFirestore = async (
  sessionKey: string,
  userName: string,
  userId?: string,
  role?: string,
  department?: string
): Promise<void> => {
  try {
    const docRef = doc(db, 'listenerSessions', sessionKey);
    await setDoc(
      docRef,
      {
        active: true,
        isActive: true,
        userName,
        userId: userId || sessionKey,
        role: role || 'student',
        department: department || '',
        joinedAt: serverTimestamp(),
        leftAt: null,
        listeningMinutes: 0,
        lastSeen: serverTimestamp(),
        lastActive: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.error('Error starting listener session in Firestore:', err);
  }
};

export const stopListenerSessionInFirestore = async (sessionKey: string): Promise<void> => {
  if (!sessionKey) return;
  try {
    const docRef = doc(db, 'listenerSessions', sessionKey);
    await setDoc(
      docRef,
      {
        active: false,
        isActive: false,
        leftAt: serverTimestamp(),
        lastSeen: serverTimestamp(),
        lastActive: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    // Ignore error silently
  }
};

// ==========================================
// 5.5 CHAT MESSAGES COLLECTION ('chat_messages')
// Real-time campus stream chat synchronization
// ==========================================
export interface ChatMessageDoc {
  id: string;
  user: string;
  text: string;
  time: string;
  timestamp: number;
}

export const subscribeChatMessages = (callback: (messages: ChatMessageDoc[]) => void) => {
  const colRef = collection(db, 'chat_messages');
  const q = query(colRef, orderBy('timestamp', 'desc'), limit(100));
  return onSnapshot(q, (snap) => {
    const list: ChatMessageDoc[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      let ts = data.timestamp;
      if (typeof ts !== 'number') {
        if (ts?.toMillis) {
          ts = ts.toMillis();
        } else if (ts?.seconds) {
          ts = ts.seconds * 1000;
        } else {
          ts = Date.now();
        }
      }
      list.push({
        id: docSnap.id,
        user: String(data.user || 'Campus User'),
        text: String(data.text || ''),
        time: String(data.time || new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })),
        timestamp: ts,
      });
    });
    // Ensure descending order (newest first)
    list.sort((a, b) => b.timestamp - a.timestamp);
    callback(list);
  }, (err) => {
    console.error('chat_messages Firestore subscription error:', err);
  });
};

export const sendChatMessageToFirestore = async (userName: string, text: string): Promise<void> => {
  if (!text || !text.trim()) return;
  try {
    const colRef = collection(db, 'chat_messages');
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const ts = Date.now();
    await addDoc(colRef, {
      user: userName || 'Campus User',
      text: text.trim(),
      time: timeStr,
      timestamp: ts,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.error('Error sending chat message to Firestore:', err);
  }
};

export const deleteChatMessageFromFirestore = async (msgId: string): Promise<void> => {
  if (!msgId) return;
  try {
    const docRef = doc(db, 'chat_messages', msgId);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Error deleting chat message from Firestore:', err);
  }
};

// ==========================================
// 6. SONGS COLLECTION ('songs') & STORAGE UPLOAD
// ==========================================
export const uploadMp3ToStorageAndFirestore = async (
  file: File,
  metadata: {
    title: string;
    artist: string;
    albumArt?: string;
    playlistName?: string;
    duration?: string;
    durationSeconds?: number;
  }
): Promise<FirestoreSong> => {
  const cleanFileName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const storageRef = ref(storage, `songs/${Date.now()}_${cleanFileName}`);
  const snapshot = await uploadBytes(storageRef, file);
  const downloadUrl = await getDownloadURL(snapshot.ref);
  console.log('[Firebase Storage] Song uploaded successfully. Download URL:', downloadUrl);

  const songData: Omit<FirestoreSong, 'id'> & { downloadURL: string; url: string } = {
    title: metadata.title,
    artist: metadata.artist,
    albumArt: metadata.albumArt || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80',
    src: downloadUrl,
    downloadURL: downloadUrl,
    url: downloadUrl,
    duration: metadata.duration || '03:45',
    durationSeconds: metadata.durationSeconds || 225,
    playlistName: metadata.playlistName || 'Main Campus Hits',
    uploadedAt: serverTimestamp(),
  };

  const docRef = await addDoc(collection(db, 'songs'), songData);
  return {
    id: docRef.id,
    title: songData.title,
    artist: songData.artist,
    albumArt: songData.albumArt,
    src: songData.src,
    duration: songData.duration,
    durationSeconds: songData.durationSeconds,
    playlistName: songData.playlistName,
    uploadedAt: songData.uploadedAt,
  };
};

export const subscribeFirestoreSongs = (callback: (songs: FirestoreSong[]) => void) => {
  const colRef = collection(db, 'songs');
  return onSnapshot(colRef, (snap) => {
    const items: FirestoreSong[] = snap.docs
      .map((d) => {
        const data = d.data();
        const rawUrl = data.src || data.downloadURL || data.url || '';
        const songUrl = typeof rawUrl === 'string' && !rawUrl.startsWith('blob:') ? rawUrl : '';
        return {
          id: d.id,
          title: data.title || 'Campus Track',
          artist: data.artist || 'Campus Artist',
          albumArt: data.albumArt || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80',
          src: songUrl,
          duration: data.duration || '03:45',
          durationSeconds: data.durationSeconds || 225,
          playlistName: data.playlistName || 'Main Campus Hits',
          uploadedAt: data.uploadedAt,
        };
      })
      .filter((item) => Boolean(item.src));
    callback(items);
  }, (err) => {
    console.error('Songs Firestore subscription error:', err);
  });
};

export const addSongToFirestore = async (song: Omit<FirestoreSong, 'id'>): Promise<string> => {
  try {
    const colRef = collection(db, 'songs');
    const docRef = await addDoc(colRef, {
      ...song,
      uploadedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (err) {
    console.error('Error adding song to Firestore:', err);
    return '';
  }
};

export const deleteSongFromFirestore = async (id: string): Promise<void> => {
  if (!id) return;
  try {
    const docRef = doc(db, 'songs', id);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Error deleting song from Firestore:', err);
  }
};

// ==========================================
// 7. BROADCAST STATE SYNC ('broadcastState/current')
// ==========================================
export const subscribeBroadcastState = (callback: (state: any) => void) => {
  const docRef = doc(db, 'broadcastState', 'current');
  return onSnapshot(docRef, (snap) => {
    if (snap.exists()) {
      callback(snap.data());
    }
  }, (err) => {
    console.error('BroadcastState Firestore subscription error:', err);
  });
};

export const updateBroadcastStateInFirestore = async (state: any): Promise<void> => {
  try {
    if (!state || typeof state !== 'object') return;

    const cleanState: Record<string, any> = {};
    if (state.broadcastStatus !== undefined) cleanState.broadcastStatus = String(state.broadcastStatus);
    if (state.isLiveStreamActive !== undefined) cleanState.isLiveStreamActive = Boolean(state.isLiveStreamActive);
    if (state.isPlaying !== undefined) cleanState.isPlaying = Boolean(state.isPlaying);
    if (state.listenerCount !== undefined) cleanState.listenerCount = Number(state.listenerCount);
    if (state.streamUrl !== undefined) cleanState.streamUrl = String(state.streamUrl);
    if (state.currentSongUrl !== undefined) {
      cleanState.currentSongUrl = String(state.currentSongUrl);
    } else if (state.currentSong?.src) {
      cleanState.currentSongUrl = String(state.currentSong.src);
    }

    if (state.currentTrackIndex !== undefined) cleanState.currentTrackIndex = Number(state.currentTrackIndex);
    
    if (state.songStartTime !== undefined && state.songStartTime !== null) {
      cleanState.songStartTime = typeof state.songStartTime === 'number' ? state.songStartTime : Date.now();
    } else if (state.currentSong?.startedAt) {
      cleanState.songStartTime = Number(state.currentSong.startedAt);
    } else if (state.songStartTime === null) {
      cleanState.songStartTime = null;
    }

    if (state.liveAnnouncement !== undefined) {
      if (state.liveAnnouncement) {
        const annStart = Number(state.liveAnnouncement.announcementStartTime || state.liveAnnouncement.startTime || Date.now());
        cleanState.liveAnnouncement = {
          isLive: Boolean(state.liveAnnouncement.isLive),
          isPaused: Boolean(state.liveAnnouncement.isPaused),
          speakerName: String(state.liveAnnouncement.speakerName || ''),
          speakerRole: String(state.liveAnnouncement.speakerRole || ''),
          title: String(state.liveAnnouncement.title || ''),
          startTime: annStart,
          announcementStartTime: annStart,
          elapsedSeconds: Number(state.liveAnnouncement.elapsedSeconds || 0),
          wasSongPlayingBefore: Boolean(state.liveAnnouncement.wasSongPlayingBefore),
          announcementAudioUrl: String(state.liveAnnouncement.announcementAudioUrl || ''),
        };
      } else {
        cleanState.liveAnnouncement = null;
      }
    }

    if (state.currentSong) {
      const s = state.currentSong;
      let songUrl = String(s.src || s.downloadURL || s.url || state.currentSongUrl || state.streamUrl || '');
      if (songUrl.startsWith('blob:')) songUrl = '';
      cleanState.currentSong = {
        id: String(s.id || ''),
        title: String(s.title || ''),
        artist: String(s.artist || ''),
        albumArt: String(s.albumArt || ''),
        duration: String(s.duration || '03:45'),
        durationSeconds: Number(s.durationSeconds || 0),
        src: songUrl,
      };
    } else if (state.currentSong === null) {
      cleanState.currentSong = null;
    }

    if (Array.isArray(state.playlist)) {
      cleanState.playlist = state.playlist.map((t: any) => {
        let tSrc = String(t.src || t.downloadURL || t.url || '');
        if (tSrc.startsWith('blob:')) tSrc = '';
        return {
          id: String(t.id || ''),
          title: String(t.title || ''),
          artist: String(t.artist || ''),
          src: tSrc,
          albumArt: String(t.albumArt || ''),
          duration: String(t.duration || '03:45'),
          durationSeconds: Number(t.durationSeconds || 0),
          playlistName: String(t.playlistName || 'Main Campus Hits'),
        };
      }).filter((t: any) => Boolean(t.src));
    }

    const docRef = doc(db, 'broadcastState', 'current');
    await setDoc(docRef, {
      ...cleanState,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  } catch (err) {
    console.error('Error updating broadcast state in Firestore:', err);
  }
};

export const incrementReactionInFirestore = async (type: 'hearts' | 'fire' | 'claps'): Promise<void> => {
  try {
    const docRef = doc(db, 'broadcastState', 'current');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, {
        [`reactions.${type}`]: increment(1),
      });
    } else {
      await setDoc(docRef, {
        reactions: {
          hearts: type === 'hearts' ? 1 : 0,
          fire: type === 'fire' ? 1 : 0,
          claps: type === 'claps' ? 1 : 0,
        },
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.error('Error incrementing reaction in Firestore:', err);
  }
};

export const resetReactionsInFirestore = async (): Promise<void> => {
  try {
    const docRef = doc(db, 'broadcastState', 'current');
    await updateDoc(docRef, {
      reactions: { hearts: 0, fire: 0, claps: 0 },
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.error('Error resetting reactions in Firestore:', err);
  }
};

// No-op initial collection seeder (ensures no demo data or deleted items are auto-recreated)
export const seedInitialFirestoreCollections = async () => {};
