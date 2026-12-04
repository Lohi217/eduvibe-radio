import { UserProfile } from '../types';
import { auth } from '../firebase';
import { signOut as firebaseSignOut } from 'firebase/auth';

const REGISTERED_USERS_KEY = 'eduvibe_registered_users_v2';
const CURRENT_SESSION_KEY = 'eduvibe_current_user_session_v2';

export interface StoredUserAccount {
  profile: UserProfile;
  password: string;
}

// Initial pre-registered default accounts
const DEFAULT_ACCOUNTS: Record<string, StoredUserAccount> = {
  'rahul.sharma@college.edu': {
    profile: {
      name: 'Rahul Sharma',
      email: 'rahul.sharma@college.edu',
      role: 'student',
      collegeId: 'BW-2026-88',
      department: 'Computer Science & Engineering',
      year: '3rd Year',
      frequencyPreference: '98.5 FM CampusWave Radio Beats',
      bio: 'College student & AI radio enthusiast',
      favoriteGenre: 'Lo-Fi Beats & Cyberpunk Synthwave',
      listeningHours: 0,
      trackRequests: 0,
      studentVerified: true,
    },
    password: 'CampusWave2026!',
  },
  'dr.kapoor@college.edu': {
    profile: {
      name: 'Dr. Kapoor',
      email: 'dr.kapoor@college.edu',
      role: 'faculty',
      collegeId: 'FAC-9012',
      department: 'Electronics & Communication',
      year: 'Faculty Member',
      designation: 'Associate Professor & Advisor',
      frequencyPreference: '98.5 FM CampusWave Radio Beats',
      bio: 'Faculty advisor for campus radio broadcasting',
      favoriteGenre: 'Classical & Acoustic Jazz',
      listeningHours: 0,
      trackRequests: 0,
      studentVerified: true,
    },
    password: 'FacultyWave2026!',
  },
  'admin@college.edu': {
    profile: {
      name: 'Station Admin',
      email: 'admin@college.edu',
      role: 'admin',
      collegeId: 'ADM-001',
      department: 'Station Management & Broadcast Operations',
      frequencyPreference: '98.5 FM Master Control',
      bio: 'Chief Station Administrator & Broadcast Manager',
      favoriteGenre: 'All Genres & Live Studio Streams',
      listeningHours: 0,
      trackRequests: 0,
      studentVerified: true,
    },
    password: 'AdminRadio2026!',
  },
  'ananya.rj@college.edu': {
    profile: {
      name: 'Ananya Verma',
      email: 'ananya.rj@college.edu',
      role: 'broadcaster',
      collegeId: 'BW-2026-12',
      department: 'Mass Communication & Journalism',
      year: '4th Year',
      frequencyPreference: '98.5 FM Morning Wave Live',
      bio: 'Official CampusWave Radio Host & Morning RJ',
      favoriteGenre: 'Indie Pop & Campus Hits',
      listeningHours: 0,
      trackRequests: 0,
      studentVerified: true,
    },
    password: 'RadioHost2026!',
  },
  'guest.user@gmail.com': {
    profile: {
      name: 'Alex Guest',
      email: 'guest.user@gmail.com',
      role: 'guest',
      frequencyPreference: '98.5 FM Visitor Listener',
      bio: 'Visiting listener & campus radio fan',
      favoriteGenre: 'Acoustic & Chillout',
      listeningHours: 0,
      trackRequests: 0,
      studentVerified: false,
    },
    password: 'GuestRadio2026!',
  },
};

// Helper to initialize accounts if empty
function initializeAccounts(): Record<string, StoredUserAccount> {
  try {
    const raw = localStorage.getItem(REGISTERED_USERS_KEY);
    if (!raw) {
      localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(DEFAULT_ACCOUNTS));
      return DEFAULT_ACCOUNTS;
    }
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : DEFAULT_ACCOUNTS;
  } catch (e) {
    console.error('Error reading registered users from storage:', e);
    return DEFAULT_ACCOUNTS;
  }
}

export const getRegisteredAccounts = (): Record<string, StoredUserAccount> => {
  return initializeAccounts();
};

export const registerUser = (
  profile: UserProfile,
  password: string
): { success: boolean; message: string } => {
  const accounts = initializeAccounts();
  const normalizedEmail = profile.email.trim().toLowerCase();

  if (accounts[normalizedEmail]) {
    return {
      success: false,
      message: 'An account with this email address already exists. Please sign in instead.',
    };
  }

  const updatedProfile: UserProfile = {
    ...profile,
    email: normalizedEmail,
  };

  accounts[normalizedEmail] = {
    profile: updatedProfile,
    password: password,
  };

  try {
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(accounts));
  } catch (e) {
    console.error('Error saving new user to storage:', e);
  }

  // Auto-login session on register
  saveCurrentSession(updatedProfile);

  return {
    success: true,
    message: 'Account created successfully!',
  };
};

export const loginUser = (
  email: string,
  password: string
): { success: boolean; user?: UserProfile; message: string } => {
  const accounts = initializeAccounts();
  const normalizedEmail = email.trim().toLowerCase();

  const userAccount = accounts[normalizedEmail];

  if (!userAccount) {
    return {
      success: false,
      message: 'Account not found. Please create an account first.',
    };
  }

  if (userAccount.password !== password) {
    return {
      success: false,
      message: 'Incorrect password. Please verify your credentials.',
    };
  }

  saveCurrentSession(userAccount.profile);

  return {
    success: true,
    user: userAccount.profile,
    message: `Welcome back, ${userAccount.profile.name}!`,
  };
};

export const getCurrentSession = (): UserProfile | null => {
  try {
    const sessionRaw = localStorage.getItem(CURRENT_SESSION_KEY);
    if (sessionRaw) {
      const user = JSON.parse(sessionRaw);
      if (user && user.email && user.name) {
        return user;
      }
    }
  } catch (e) {
    console.error('Error getting current session:', e);
  }
  return null;
};

export const saveCurrentSession = (user: UserProfile): void => {
  try {
    localStorage.setItem(CURRENT_SESSION_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event('eduvibe_user_session_changed'));
  } catch (e) {
    console.error('Error saving session:', e);
  }
};

export const clearCurrentSession = (): void => {
  try {
    localStorage.removeItem(CURRENT_SESSION_KEY);
    window.dispatchEvent(new Event('eduvibe_user_session_changed'));
    firebaseSignOut(auth).catch((err) => {
      console.warn("Firebase signout warning:", err);
    });
  } catch (e) {
    console.error('Error clearing session:', e);
  }
};

export const updateUserProfileSessionAndStore = (updatedProfile: UserProfile): void => {
  saveCurrentSession(updatedProfile);

  try {
    const accounts = initializeAccounts();
    const normalizedEmail = updatedProfile.email.trim().toLowerCase();
    if (accounts[normalizedEmail]) {
      accounts[normalizedEmail].profile = updatedProfile;
      localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(accounts));
    }
  } catch (e) {
    console.error('Error updating user profile in store:', e);
  }
};

