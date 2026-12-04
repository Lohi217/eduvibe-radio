import { ScheduleItem } from '../types';

const SCHEDULES_KEY = 'eduvibe_schedules_v1';

export const getSchedules = (): ScheduleItem[] => {
  try {
    const raw = localStorage.getItem(SCHEDULES_KEY);
    if (!raw) {
      localStorage.setItem(SCHEDULES_KEY, JSON.stringify([]));
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Error reading schedules:', e);
    return [];
  }
};

export const saveSchedules = (schedules: ScheduleItem[]): void => {
  try {
    localStorage.setItem(SCHEDULES_KEY, JSON.stringify(schedules));
    window.dispatchEvent(new Event('eduvibe_schedules_updated'));
    window.dispatchEvent(new Event('eduvibe_approved_hosts_updated'));
  } catch (e) {
    console.error('Error saving schedules:', e);
  }
};

export const addSchedule = (item: Omit<ScheduleItem, 'id'>): ScheduleItem => {
  const current = getSchedules();
  const newItem: ScheduleItem = {
    ...item,
    id: `s-${Date.now()}`,
  };
  const updated = [...current, newItem];
  saveSchedules(updated);
  return newItem;
};

export const deleteSchedule = (id: string): void => {
  const current = getSchedules();
  const updated = current.filter((s) => s.id !== id);
  saveSchedules(updated);
};
