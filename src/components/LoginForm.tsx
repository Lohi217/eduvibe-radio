import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, ArrowRight, ShieldCheck } from 'lucide-react';
import { UserProfile } from '../types';
import { loginUser, saveCurrentSession } from '../services/authService';
import { auth, googleProvider } from '../firebase';
import { signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { saveUserToFirestore, getUserFromFirestore, startUserSessionInFirestore } from '../services/firestoreService';

interface LoginFormProps {
  onLoginSuccess: (user: UserProfile) => void;
  onSwitchToSignup: () => void;
  onForgotPassword: () => void;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onLoginSuccess,
  onSwitchToSignup,
  onForgotPassword,
  addToast,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email.trim() || !password) {
      addToast('error', 'Please enter both Email Address and Password.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      addToast('error', 'Please enter a valid email address.');
      return;
    }

    setIsLoading(true);

    try {
      // 1. Attempt Firebase Auth Email/Password login
      let userCredential = await signInWithEmailAndPassword(auth, email.trim(), password).catch(() => null);
      if (!userCredential && email.trim() && password) {
        userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password).catch(() => null);
      }
      
      let userProfile: UserProfile | null = null;
      if (userCredential && userCredential.user) {
        userProfile = await getUserFromFirestore(userCredential.user.email || email.trim());
      }

      // 2. Fallback to registered accounts database if not in Firebase Auth
      if (!userProfile) {
        const result = loginUser(email.trim(), password);
        if (!result.success || !result.user) {
          addToast('error', result.message);
          setIsLoading(false);
          return;
        }
        userProfile = result.user;
      }

      const uid = userCredential?.user?.uid || auth.currentUser?.uid;
      if (uid && userProfile) {
        userProfile.uid = uid;
      }
      await saveUserToFirestore(userProfile, uid);
      await startUserSessionInFirestore(uid, userProfile);
      saveCurrentSession(userProfile);
      addToast('success', `Welcome back, ${userProfile.name}!`);
      onLoginSuccess(userProfile);
    } catch (err: any) {
      console.error('Login error:', err);
      addToast('error', err.message || 'Login failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const firebaseUser = result.user;

      let userProfile: UserProfile | null = await getUserFromFirestore(firebaseUser.email || firebaseUser.uid);

      if (!userProfile) {
        const role = firebaseUser.email?.includes('admin') ? 'admin' : firebaseUser.email?.includes('rj') ? 'broadcaster' : 'student';
        userProfile = {
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Campus Listener',
          email: firebaseUser.email || `${firebaseUser.uid}@college.edu`,
          role: role,
          collegeId: 'CW-2026-STUDENT',
          department: 'Computer Science & Engineering',
          year: '3rd Year',
          frequencyPreference: '98.5 FM CampusWave',
          bio: 'CampusWave student listener & music enthusiast',
          favoriteGenre: 'Lo-Fi Beats & Synthwave',
          listeningHours: 0,
          trackRequests: 0,
          studentVerified: true,
        };
      }

      await saveUserToFirestore(userProfile, firebaseUser.uid);
      await startUserSessionInFirestore(firebaseUser.uid, userProfile);
      saveCurrentSession(userProfile);
      addToast('success', `Logged in as ${userProfile.name}`);
      onLoginSuccess(userProfile);
    } catch (err: any) {
      console.error('Google Sign In Error:', err);
      // Friendly fallback if popups are blocked or config requires setup
      addToast('error', err.message || 'Google Sign-In failed. Please try Email/Password.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleDemoFill = (roleType: 'student' | 'faculty' | 'admin' | 'broadcaster' | 'guest') => {
    switch (roleType) {
      case 'student':
        setEmail('rahul.sharma@college.edu');
        setPassword('CampusWave2026!');
        addToast('info', 'Filled Student account. Click Sign In to authenticate.');
        break;
      case 'faculty':
        setEmail('dr.kapoor@college.edu');
        setPassword('FacultyWave2026!');
        addToast('info', 'Filled Faculty account. Click Sign In to authenticate.');
        break;
      case 'admin':
        setEmail('admin@college.edu');
        setPassword('AdminRadio2026!');
        addToast('info', 'Filled Station Admin account. Click Sign In to authenticate.');
        break;
      case 'broadcaster':
        setEmail('ananya.rj@college.edu');
        setPassword('RadioHost2026!');
        addToast('info', 'Filled Radio Host (RJ) account. Click Sign In to authenticate.');
        break;
      case 'guest':
        setEmail('guest.user@gmail.com');
        setPassword('GuestRadio2026!');
        addToast('info', 'Filled Guest account. Click Sign In to authenticate.');
        break;
    }
  };

  return (
    <div className="w-full max-w-md mx-auto space-y-6">
      {/* Form Header */}
      <div className="text-left">
        <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Welcome Back
        </h3>
        <p className="mt-1 text-sm text-purple-900/70 font-medium">
          Sign in to access CampusWave Radio streams, podcast studio, & requests.
        </p>
      </div>

      {/* Google Sign-In Button */}
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={isGoogleLoading}
        className="w-full py-3 px-4 bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm rounded-xl border border-slate-200 shadow-xs flex items-center justify-center gap-3 transition active:scale-[0.99] disabled:opacity-60"
      >
        {isGoogleLoading ? (
          <div className="w-4 h-4 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
        ) : (
          <svg className="w-5 h-5" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
        )}
        <span>Sign in with Google</span>
      </button>

      {/* Divider */}
      <div className="relative flex items-center justify-center my-4">
        <div className="border-t border-purple-200 w-full"></div>
        <span className="bg-white px-3 text-xs font-semibold text-purple-900/60 uppercase tracking-wider relative">
          Or with Email
        </span>
      </div>

      {/* Demo Credentials Quick Selector Chips */}
      <div className="p-3 rounded-2xl bg-purple-50/80 border border-purple-100 flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs text-purple-900 font-semibold">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
            <span>Pre-registered Demo Accounts:</span>
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => handleDemoFill('student')}
            className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 text-purple-800 font-medium hover:bg-purple-600 hover:text-white transition shadow-xs"
          >
            Student
          </button>
          <button
            type="button"
            onClick={() => handleDemoFill('faculty')}
            className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 text-purple-800 font-medium hover:bg-purple-600 hover:text-white transition shadow-xs"
          >
            Faculty
          </button>
          <button
            type="button"
            onClick={() => handleDemoFill('broadcaster')}
            className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 text-purple-800 font-medium hover:bg-purple-600 hover:text-white transition shadow-xs"
          >
            Radio Host
          </button>
          <button
            type="button"
            onClick={() => handleDemoFill('admin')}
            className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 text-amber-800 font-medium hover:bg-amber-600 hover:text-white transition shadow-xs"
          >
            Admin
          </button>
          <button
            type="button"
            onClick={() => handleDemoFill('guest')}
            className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 text-slate-700 font-medium hover:bg-slate-700 hover:text-white transition shadow-xs"
          >
            Guest
          </button>
        </div>
      </div>

      {/* Login Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Email Field */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Email Address
          </label>
          <div className="relative rounded-xl shadow-xs">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-purple-400">
              <Mail className="w-5 h-5" />
            </div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@domain.com"
              required
              className="w-full pl-11 pr-4 py-3 bg-white border border-purple-200 rounded-xl text-slate-900 text-sm font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent transition"
            />
          </div>
        </div>

        {/* Password Field */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Password
            </label>
            <button
              type="button"
              onClick={onForgotPassword}
              className="text-xs font-semibold text-purple-700 hover:text-purple-900 hover:underline transition"
            >
              Forgot Password?
            </button>
          </div>
          <div className="relative rounded-xl shadow-xs">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-purple-400">
              <Lock className="w-5 h-5" />
            </div>
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              required
              className="w-full pl-11 pr-11 py-3 bg-white border border-purple-200 rounded-xl text-slate-900 text-sm font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent transition"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-purple-700 transition"
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Remember Me Checkbox */}
        <div className="flex items-center justify-between py-1">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 border-purple-300"
            />
            <span className="text-xs font-medium text-slate-600">Keep me logged in</span>
          </label>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3.5 px-4 bg-gradient-to-r from-purple-700 via-purple-600 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-bold text-sm rounded-xl shadow-lg shadow-purple-600/25 flex items-center justify-center gap-2 transition active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Authenticating...</span>
            </>
          ) : (
            <>
              <span>Sign In to CampusWave</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {/* Switch to Signup Prompt */}
      <div className="pt-2 text-center text-sm font-medium text-slate-600">
        Don't have an account yet?{' '}
        <button
          type="button"
          onClick={onSwitchToSignup}
          className="font-bold text-purple-700 hover:text-purple-900 hover:underline transition ml-1"
        >
          Create New Account
        </button>
      </div>
    </div>
  );
};
