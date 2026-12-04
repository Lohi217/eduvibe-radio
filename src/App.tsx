import React, { useState, useEffect } from 'react';
import { AuthMode, UserProfile, ToastMessage } from './types';
import { AudioWaveLogo } from './components/AudioWaveLogo';
import { LoginForm } from './components/LoginForm';
import { SignupForm } from './components/SignupForm';
import { ForgotPasswordModal } from './components/ForgotPasswordModal';
import { HomeDashboard } from './components/HomeDashboard';
import { Toast } from './components/Toast';
import { ListenerProvider } from './context/ListenerContext';
import { RadioStreamProvider } from './context/RadioStreamContext';
import { GlobalAudioPlayer } from './components/GlobalAudioPlayer';
import { Radio, LogIn, UserPlus, ShieldCheck } from 'lucide-react';
import { getCurrentSession, clearCurrentSession, saveCurrentSession } from './services/authService';
import {
  getUserUid,
  startUserSessionInFirestore,
  updateUserLastSeenInFirestore,
  stopUserSessionInFirestore,
  saveUserToFirestore,
} from './services/firestoreService';
import { auth } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';

export default function App() {
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Restore persistent login session on initial load & Firebase Auth listener
  useEffect(() => {
    const activeSession = getCurrentSession();
    if (activeSession) {
      setCurrentUser(activeSession);
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser && firebaseUser.email) {
        const stored = getCurrentSession();
        if (!stored) {
          const userObj: UserProfile = {
            uid: firebaseUser.uid,
            name: firebaseUser.displayName || firebaseUser.email.split('@')[0],
            email: firebaseUser.email,
            role: firebaseUser.email.includes('admin') ? 'admin' : firebaseUser.email.includes('rj') ? 'broadcaster' : 'student',
            frequencyPreference: '98.5 FM CampusWave',
          };
          saveCurrentSession(userObj);
          setCurrentUser(userObj);
          await saveUserToFirestore(userObj, firebaseUser.uid);
        } else {
          stored.uid = firebaseUser.uid;
          saveCurrentSession(stored);
          await startUserSessionInFirestore(firebaseUser.uid, stored);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  // Real-time Firestore User Online Tracking ('users' collection)
  useEffect(() => {
    if (!currentUser) return;

    const uid = getUserUid(currentUser);

    // 1. Mark user as online in Firestore
    startUserSessionInFirestore(uid, currentUser);

    // 2. Heartbeat to update lastSeen timestamp
    const heartbeatInterval = setInterval(() => {
      updateUserLastSeenInFirestore(uid);
    }, 25000);

    // 3. Network and browser lifecycle handlers
    const handleOffline = () => {
      stopUserSessionInFirestore(uid);
    };

    const handleOnline = () => {
      startUserSessionInFirestore(uid, currentUser);
    };

    const handleUnload = () => {
      stopUserSessionInFirestore(uid);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);

    return () => {
      clearInterval(heartbeatInterval);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
    };
  }, [currentUser?.email]);

  // Toast Helper
  const addToast = (type: 'success' | 'error' | 'info', message: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const handleDismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleLogout = async () => {
    const activeUid = auth.currentUser?.uid || (currentUser ? getUserUid(currentUser) : null);
    if (activeUid) {
      await stopUserSessionInFirestore(activeUid);
    }
    if (auth.currentUser) {
      await auth.signOut().catch(() => {});
    }
    clearCurrentSession();
    setCurrentUser(null);
    setAuthMode('login');
    addToast('info', 'Logged out successfully. Redirected to Login page.');
  };

  const handleUpdateProfile = (updatedUser: UserProfile) => {
    const activeUid = auth.currentUser?.uid || updatedUser.uid || getUserUid(updatedUser);
    const userWithUid = { ...updatedUser, uid: activeUid };
    setCurrentUser(userWithUid);
    saveCurrentSession(userWithUid);
    saveUserToFirestore(userWithUid, activeUid);
  };

  return (
    <ListenerProvider>
      <RadioStreamProvider>
        {/* Only mount audio player when logged in */}
        {currentUser && <GlobalAudioPlayer />}

        <div className="min-h-screen bg-gradient-to-br from-purple-100/70 via-slate-50 to-indigo-100/60 text-slate-900 flex flex-col justify-between selection:bg-purple-600 selection:text-white">
          {/* Toast Notification Container */}
          <Toast toasts={toasts} onDismiss={handleDismissToast} />

          {/* Forgot Password Recovery Modal */}
          <ForgotPasswordModal
            isOpen={isForgotPasswordOpen}
            onClose={() => setIsForgotPasswordOpen(false)}
            addToast={addToast}
          />

          {currentUser ? (
            /* Authenticated Home Dashboard View */
            <HomeDashboard
              user={currentUser}
              onUpdateProfile={handleUpdateProfile}
              onLogout={handleLogout}
              addToast={addToast}
            />
          ) : (
            /* Clean & Professional Login & Signup Authentication Screen */
            <div className="w-full max-w-md mx-auto px-4 sm:px-6 py-8 sm:py-12 flex-1 flex flex-col justify-center">
              <div className="space-y-6 sm:space-y-8">
                {/* College Radio Logo & College Name (CampusWave 98.5 FM) */}
                <div className="flex flex-col items-center justify-center">
                  <AudioWaveLogo size="lg" showSubtitle={true} />
                </div>

                {/* Auth Mode Toggle Switcher */}
                <div className="flex items-center justify-center">
                  <div className="p-1 bg-purple-200/60 backdrop-blur-md rounded-2xl border border-purple-300/60 inline-flex shadow-inner">
                    <button
                      type="button"
                      onClick={() => setAuthMode('login')}
                      className={`flex items-center gap-2 px-6 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 ${
                        authMode === 'login'
                          ? 'bg-purple-700 text-white shadow-lg shadow-purple-700/30'
                          : 'text-purple-900 hover:text-purple-950 hover:bg-white/40'
                      }`}
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Sign In</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAuthMode('signup')}
                      className={`flex items-center gap-2 px-6 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 ${
                        authMode === 'signup'
                          ? 'bg-purple-700 text-white shadow-lg shadow-purple-700/30'
                          : 'text-purple-900 hover:text-purple-950 hover:bg-white/40'
                      }`}
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Create Account</span>
                    </button>
                  </div>
                </div>

                {/* Authentication Form Card */}
                <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-2xl border border-purple-100 relative overflow-hidden transition-all duration-500">
                  <div className="absolute top-0 right-0 w-40 h-40 bg-purple-200/40 rounded-full blur-2xl pointer-events-none" />

                  <div className="relative z-10">
                    {authMode === 'login' ? (
                      <LoginForm
                        onLoginSuccess={(user) => setCurrentUser(user)}
                        onSwitchToSignup={() => setAuthMode('signup')}
                        onForgotPassword={() => setIsForgotPasswordOpen(true)}
                        addToast={addToast}
                      />
                    ) : (
                      <SignupForm
                        onSignupSuccess={(user) => setCurrentUser(user)}
                        onSwitchToLogin={() => setAuthMode('login')}
                        addToast={addToast}
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Clean Footer */}
              <footer className="w-full mt-10 py-4 px-4 text-center text-xs font-semibold text-purple-900/60 border-t border-purple-200/40 bg-white/40 backdrop-blur-xs rounded-2xl">
                <div className="max-w-md mx-auto flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Radio className="w-4 h-4 text-purple-600" />
                    <span>CampusWave • 98.5 MHz</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-purple-800">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Official College Radio</span>
                  </div>
                </div>
              </footer>
            </div>
          )}
        </div>
      </RadioStreamProvider>
    </ListenerProvider>
  );
}
