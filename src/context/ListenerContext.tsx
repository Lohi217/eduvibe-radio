import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  subscribeListenerSessions,
  startListenerSessionInFirestore,
  stopListenerSessionInFirestore,
  getUserUid,
} from '../services/firestoreService';
import { getCurrentSession } from '../services/authService';

interface ListenerContextType {
  activeListenerCount: number;
  isPlaying: boolean;
  isListening: boolean;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
  getFormattedListenerText: () => string;
}

const ListenerContext = createContext<ListenerContextType | undefined>(undefined);

export const ListenerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const activeDocKeyRef = useRef<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeListenerCount, setActiveListenerCount] = useState<number>(0);
  const isListeningRef = useRef<boolean>(false);

  // Subscribe to real-time listener session count from Firestore
  useEffect(() => {
    const unsubscribe = subscribeListenerSessions((count) => {
      setActiveListenerCount(count);
    });
    return () => unsubscribe();
  }, []);

  // Stop listening session
  const stopListening = useCallback(() => {
    isListeningRef.current = false;
    setIsPlaying(false);

    const targetKey = activeDocKeyRef.current || getUserUid();
    if (targetKey) {
      stopListenerSessionInFirestore(targetKey);
      activeDocKeyRef.current = null;
    }
  }, []);

  // Start or sync listening session
  const startListening = useCallback(() => {
    isListeningRef.current = true;
    setIsPlaying(true);

    const currentUser = getCurrentSession();
    const uid = getUserUid(currentUser);

    const userName = currentUser?.name || 'Campus Listener';
    const userRole = currentUser?.role || 'student';
    const userDepartment = currentUser?.department || '';

    // Deactivate previous docKey if different
    if (activeDocKeyRef.current && activeDocKeyRef.current !== uid) {
      stopListenerSessionInFirestore(activeDocKeyRef.current);
    }

    activeDocKeyRef.current = uid;
    startListenerSessionInFirestore(uid, userName, uid, userRole, userDepartment);
  }, []);

  // Handle auth session change and network offline events
  useEffect(() => {
    const handleAuthOrSessionChange = () => {
      const current = getCurrentSession();
      if (!current) {
        stopListening();
      }
    };

    const handleOffline = () => {
      stopListening();
    };

    window.addEventListener('eduvibe_user_session_changed', handleAuthOrSessionChange);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('eduvibe_user_session_changed', handleAuthOrSessionChange);
      window.removeEventListener('offline', handleOffline);
    };
  }, [stopListening]);

  const toggleListening = useCallback(() => {
    if (isListeningRef.current) {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  // Clean up session on window/tab exit or unload
  useEffect(() => {
    const handleUnload = () => {
      if (isListeningRef.current) {
        const targetKey = activeDocKeyRef.current || getUserUid();
        if (targetKey) {
          stopListenerSessionInFirestore(targetKey);
        }
      }
    };

    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);

    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
    };
  }, []);

  const getFormattedListenerText = useCallback(() => {
    if (activeListenerCount === 1) {
      return '1 Active Listener';
    }
    return `${activeListenerCount} Active Listeners`;
  }, [activeListenerCount]);

  return (
    <ListenerContext.Provider
      value={{
        activeListenerCount,
        isPlaying,
        isListening: isListeningRef.current,
        startListening,
        stopListening,
        toggleListening,
        getFormattedListenerText,
      }}
    >
      {children}
    </ListenerContext.Provider>
  );
};

export const useActiveListeners = (): ListenerContextType => {
  const context = useContext(ListenerContext);
  if (!context) {
    throw new Error('useActiveListeners must be used within a ListenerProvider');
  }
  return context;
};
