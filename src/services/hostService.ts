import { HostApplication, UserRole } from '../types';
import { getRegisteredAccounts, saveCurrentSession, getCurrentSession } from './authService';
import { getSchedules } from './scheduleService';

const HOST_APPLICATIONS_KEY = 'eduvibe_host_applications_v1';
const HOST_NOTIFICATIONS_KEY = 'eduvibe_host_notifications_v1';

const DEFAULT_APPLICATIONS: HostApplication[] = [];

export interface ApprovedRadioHost {
  id: string;
  email: string;
  name: string;
  role: 'Radio Host';
  department: string;
  bio?: string;
  avatarUrl?: string;
  assignedShows: string[];
}

export const getHostApplications = (): HostApplication[] => {
  try {
    const raw = localStorage.getItem(HOST_APPLICATIONS_KEY);
    if (!raw) {
      localStorage.setItem(HOST_APPLICATIONS_KEY, JSON.stringify(DEFAULT_APPLICATIONS));
      return DEFAULT_APPLICATIONS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_APPLICATIONS;
  } catch (e) {
    console.error('Error fetching host applications:', e);
    return DEFAULT_APPLICATIONS;
  }
};

export const submitHostApplication = (
  application: Omit<HostApplication, 'id' | 'submittedAt' | 'status'>
): HostApplication => {
  const apps = getHostApplications();
  const newApp: HostApplication = {
    ...application,
    id: `app-${Date.now()}`,
    submittedAt: new Date().toLocaleString(),
    status: 'Pending',
  };

  const updated = [newApp, ...apps];
  try {
    localStorage.setItem(HOST_APPLICATIONS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('eduvibe_approved_hosts_updated'));
  } catch (e) {
    console.error('Error saving host application:', e);
  }

  return newApp;
};

export const updateApplicationStatus = (
  appId: string,
  newStatus: 'Accepted' | 'Rejected' | 'Interview'
): { success: boolean; applicantEmail?: string } => {
  const apps = getHostApplications();
  const appIndex = apps.findIndex((a) => a.id === appId);

  if (appIndex === -1) {
    return { success: false };
  }

  apps[appIndex].status = newStatus;
  try {
    localStorage.setItem(HOST_APPLICATIONS_KEY, JSON.stringify(apps));
  } catch (e) {
    console.error('Error updating application status:', e);
  }

  const applicantEmail = apps[appIndex].applicantEmail;

  if (newStatus === 'Accepted') {
    promoteUserToRadioHost(applicantEmail);

    // Save persistent approval notification for applicant
    addHostNotification(applicantEmail, {
      id: `notif-${Date.now()}`,
      title: 'Congratulations!',
      message: 'Your Radio Host application has been approved. You are now officially an EduVibe Radio Host!',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
  } else {
    // If status changed away from Accepted, demote host
    demoteRadioHost(applicantEmail);
  }

  window.dispatchEvent(new Event('eduvibe_approved_hosts_updated'));
  return { success: true, applicantEmail };
};

export const deleteHostApplication = (appId: string): boolean => {
  const apps = getHostApplications();
  const target = apps.find((a) => a.id === appId);
  const updated = apps.filter((a) => a.id !== appId);

  try {
    localStorage.setItem(HOST_APPLICATIONS_KEY, JSON.stringify(updated));
    if (target) {
      demoteRadioHost(target.applicantEmail);
    }
    window.dispatchEvent(new Event('eduvibe_approved_hosts_updated'));
    return true;
  } catch (e) {
    console.error('Error deleting host application:', e);
    return false;
  }
};

export const promoteUserToRadioHost = (email: string): boolean => {
  try {
    const REGISTERED_USERS_KEY = 'eduvibe_registered_users_v2';
    const raw = localStorage.getItem(REGISTERED_USERS_KEY);
    if (!raw) return false;

    const accounts = JSON.parse(raw);
    const normalizedEmail = email.trim().toLowerCase();

    if (accounts[normalizedEmail]) {
      accounts[normalizedEmail].profile.role = 'broadcaster';
      localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(accounts));

      const currentSession = getCurrentSession();
      if (currentSession && currentSession.email.toLowerCase() === normalizedEmail) {
        currentSession.role = 'broadcaster';
        saveCurrentSession(currentSession);
      }
      return true;
    }
  } catch (e) {
    console.error('Error promoting user to host:', e);
  }
  return false;
};

export const demoteRadioHost = (email: string): boolean => {
  try {
    const REGISTERED_USERS_KEY = 'eduvibe_registered_users_v2';
    const raw = localStorage.getItem(REGISTERED_USERS_KEY);
    if (!raw) return false;

    const accounts = JSON.parse(raw);
    const normalizedEmail = email.trim().toLowerCase();

    if (accounts[normalizedEmail]) {
      accounts[normalizedEmail].profile.role = 'student';
      localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(accounts));

      const currentSession = getCurrentSession();
      if (currentSession && currentSession.email.toLowerCase() === normalizedEmail) {
        currentSession.role = 'student';
        saveCurrentSession(currentSession);
      }
      return true;
    }
  } catch (e) {
    console.error('Error demoting radio host:', e);
  }
  return false;
};

export const getApprovedRadioHosts = (): ApprovedRadioHost[] => {
  const apps = getHostApplications();
  const acceptedApps = apps.filter((a) => a.status === 'Accepted');
  const registeredAccounts = getRegisteredAccounts();
  const schedules = getSchedules();

  const hosts: ApprovedRadioHost[] = [];

  for (const app of acceptedApps) {
    const normEmail = app.applicantEmail.trim().toLowerCase();
    const userAcc = registeredAccounts[normEmail];

    // Exclude if demoted or not broadcaster in user profile
    if (userAcc && userAcc.profile.role !== 'broadcaster') {
      continue;
    }

    const hostName = app.applicantName || (userAcc ? userAcc.profile.name : 'Radio Host');
    const assignedShows = schedules
      .filter((s) => s.host.toLowerCase().includes(hostName.toLowerCase()))
      .map((s) => s.title);

    hosts.push({
      id: app.id,
      email: app.applicantEmail,
      name: hostName,
      role: 'Radio Host',
      department: userAcc?.profile.department || 'Campus Station',
      bio: userAcc?.profile.bio || app.whyRJ || app.experience || '',
      avatarUrl: userAcc?.profile.avatarUrl,
      assignedShows,
    });
  }

  return hosts;
};

export interface HostNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
}

export const getHostNotifications = (email: string): HostNotification[] => {
  try {
    const raw = localStorage.getItem(HOST_NOTIFICATIONS_KEY);
    if (!raw) return [];
    const store = JSON.parse(raw);
    return store[email.toLowerCase()] || [];
  } catch (e) {
    return [];
  }
};

export const addHostNotification = (email: string, notification: HostNotification) => {
  try {
    const raw = localStorage.getItem(HOST_NOTIFICATIONS_KEY);
    const store = raw ? JSON.parse(raw) : {};
    const normalizedEmail = email.toLowerCase();
    const existing = store[normalizedEmail] || [];
    store[normalizedEmail] = [notification, ...existing];
    localStorage.setItem(HOST_NOTIFICATIONS_KEY, JSON.stringify(store));
  } catch (e) {
    console.error('Error adding host notification:', e);
  }
};

export const clearHostNotifications = (email: string) => {
  try {
    const raw = localStorage.getItem(HOST_NOTIFICATIONS_KEY);
    if (!raw) return;
    const store = JSON.parse(raw);
    delete store[email.toLowerCase()];
    localStorage.setItem(HOST_NOTIFICATIONS_KEY, JSON.stringify(store));
  } catch (e) {
    console.error('Error clearing notifications:', e);
  }
};
