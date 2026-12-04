import React, { useState } from 'react';
import { User, Mail, Lock, Eye, EyeOff, Hash, Building2, ArrowRight, CheckCircle2, GraduationCap, Briefcase } from 'lucide-react';
import { UserProfile } from '../types';
import { registerUser, saveCurrentSession } from '../services/authService';
import { auth, googleProvider } from '../firebase';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import { saveUserToFirestore, getUserFromFirestore, startUserSessionInFirestore } from '../services/firestoreService';

interface SignupFormProps {
  onSignupSuccess: (user: UserProfile) => void;
  onSwitchToLogin: () => void;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

type AllowedSignupRole = 'student' | 'faculty' | 'guest';

export const SignupForm: React.FC<SignupFormProps> = ({
  onSignupSuccess,
  onSwitchToLogin,
  addToast,
}) => {
  const [role, setRole] = useState<AllowedSignupRole>('student');

  // Common fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // Student specific fields
  const [rollNumber, setRollNumber] = useState('');
  const [studentDepartment, setStudentDepartment] = useState('Computer Science & Engineering');
  const [academicYear, setAcademicYear] = useState('3rd Year');

  // Faculty specific fields
  const [facultyId, setFacultyId] = useState('');
  const [facultyDepartment, setFacultyDepartment] = useState('Computer Science & Engineering');
  const [designation, setDesignation] = useState('Assistant Professor');

  // Compute password strength score (0 to 4)
  const getPasswordStrength = () => {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    return score;
  };

  const strength = getPasswordStrength();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate Common required fields
    if (!fullName.trim() || !email.trim() || !password || !confirmPassword) {
      addToast('error', 'Please fill in all required fields (Full Name, Email Address, Password, and Confirm Password).');
      return;
    }

    // Role specific validation
    if (role === 'student') {
      if (!rollNumber.trim() || !studentDepartment.trim() || !academicYear.trim()) {
        addToast('error', 'Please provide Roll Number, Department, and Academic Year for Student registration.');
        return;
      }
    } else if (role === 'faculty') {
      if (!facultyId.trim() || !facultyDepartment.trim() || !designation.trim()) {
        addToast('error', 'Please provide Faculty ID, Department, and Designation for Faculty registration.');
        return;
      }
    }

    // Validate Email Format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      addToast('error', 'Please enter a valid email address (e.g. name@domain.com).');
      return;
    }

    // Validate Password Strength & Match
    if (password.length < 6) {
      addToast('error', 'Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      addToast('error', 'Password and Confirm Password do not match. Please verify.');
      return;
    }

    if (!agreedToTerms) {
      addToast('error', 'Please agree to the CampusWave Radio Terms & Guidelines.');
      return;
    }

    setIsLoading(true);

    try {
      let newProfile: UserProfile;

      if (role === 'student') {
        newProfile = {
          name: fullName.trim(),
          email: email.trim().toLowerCase(),
          role: 'student',
          collegeId: rollNumber.trim(),
          department: studentDepartment.trim(),
          year: academicYear.trim(),
          frequencyPreference: '98.5 FM CampusWave Student Beats',
          listeningHours: 0,
          trackRequests: 0,
          studentVerified: true,
        };
      } else if (role === 'faculty') {
        newProfile = {
          name: fullName.trim(),
          email: email.trim().toLowerCase(),
          role: 'faculty',
          collegeId: facultyId.trim(),
          department: facultyDepartment.trim(),
          designation: designation.trim(),
          frequencyPreference: '98.5 FM Faculty Channel',
          listeningHours: 0,
          trackRequests: 0,
          studentVerified: true,
        };
      } else {
        newProfile = {
          name: fullName.trim(),
          email: email.trim().toLowerCase(),
          role: 'guest',
          frequencyPreference: '98.5 FM Visitor Channel',
          listeningHours: 0,
          trackRequests: 0,
          studentVerified: false,
        };
      }

      // Create Firebase Auth user
      let userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password).catch(() => null);
      if (!userCredential) {
        userCredential = await signInWithEmailAndPassword(auth, email.trim(), password).catch(() => null);
      }
      const uid = userCredential?.user?.uid || auth.currentUser?.uid;
      if (uid && newProfile) {
        newProfile.uid = uid;
      }

      // Save to Firestore
      await saveUserToFirestore(newProfile, uid);
      await startUserSessionInFirestore(uid, newProfile);

      // Register local session
      registerUser(newProfile, password);
      saveCurrentSession(newProfile);

      addToast('success', `Account created successfully! Welcome to CampusWave, ${fullName.trim()}.`);
      onSignupSuccess(newProfile);
    } catch (err: any) {
      console.error('Signup error:', err);
      addToast('error', err.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setIsGoogleLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const firebaseUser = result.user;

      let userProfile: UserProfile | null = await getUserFromFirestore(firebaseUser.email || firebaseUser.uid);

      if (!userProfile) {
        userProfile = {
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Campus Listener',
          email: firebaseUser.email || `${firebaseUser.uid}@college.edu`,
          role: 'student',
          collegeId: 'CW-2026-STUDENT',
          department: 'Computer Science & Engineering',
          year: '3rd Year',
          frequencyPreference: '98.5 FM CampusWave',
          bio: 'CampusWave student listener',
          favoriteGenre: 'Lo-Fi Beats & Synthwave',
          listeningHours: 0,
          trackRequests: 0,
          studentVerified: true,
        };
      }

      await saveUserToFirestore(userProfile, firebaseUser.uid);
      await startUserSessionInFirestore(firebaseUser.uid, userProfile);
      saveCurrentSession(userProfile);
      addToast('success', `Signed up with Google as ${userProfile.name}`);
      onSignupSuccess(userProfile);
    } catch (err: any) {
      console.error('Google Sign Up Error:', err);
      addToast('error', err.message || 'Google Sign-Up failed.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto space-y-5">
      {/* Form Header */}
      <div className="text-left">
        <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Create Account
        </h3>
        <p className="mt-1 text-sm text-purple-900/70 font-medium">
          Select your account type to register on CampusWave.
        </p>
      </div>

      {/* Google Sign-Up Button */}
      <button
        type="button"
        onClick={handleGoogleSignUp}
        disabled={isGoogleLoading}
        className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm rounded-xl border border-slate-200 shadow-xs flex items-center justify-center gap-3 transition active:scale-[0.99] disabled:opacity-60"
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
        <span>Sign up with Google</span>
      </button>

      {/* Account Type Selector Tabs */}
      <div>
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
          Select Account Type
        </label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'student', label: 'Student', icon: User },
            { id: 'faculty', label: 'Faculty', icon: Building2 },
            { id: 'guest', label: 'Guest', icon: Hash },
          ].map((item) => {
            const Icon = item.icon;
            const isSelected = role === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRole(item.id as AllowedSignupRole)}
                className={`py-2 px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-extrabold transition ${
                  isSelected
                    ? 'bg-purple-700 border-purple-700 text-white shadow-md'
                    : 'bg-white border-purple-200 text-purple-900 hover:bg-purple-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Full Name */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
            Full Name <span className="text-rose-600">*</span>
          </label>
          <div className="relative rounded-xl shadow-xs">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-purple-400">
              <User className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={role === 'faculty' ? 'e.g. Dr. Anish Kapoor' : role === 'student' ? 'e.g. Rahul Sharma' : 'e.g. Alex Smith'}
              required
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-purple-200 rounded-xl text-slate-900 text-sm font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent transition"
            />
          </div>
        </div>

        {/* STUDENT FIELDS */}
        {role === 'student' && (
          <>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Roll Number <span className="text-rose-600">*</span>
              </label>
              <div className="relative rounded-xl shadow-xs">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-purple-400">
                  <Hash className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="e.g. 21BTECH088"
                  required
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-purple-200 rounded-xl text-slate-900 text-sm font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Department <span className="text-rose-600">*</span>
                </label>
                <div className="relative rounded-xl shadow-xs">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-purple-400">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <select
                    value={studentDepartment}
                    onChange={(e) => setStudentDepartment(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-purple-200 rounded-xl text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent transition appearance-none"
                  >
                    <option value="Computer Science & Engineering">Computer Science & Eng</option>
                    <option value="Electronics & Communication">Electronics & Comm</option>
                    <option value="Electrical Engineering">Electrical Engineering</option>
                    <option value="Mechanical Engineering">Mechanical Engineering</option>
                    <option value="Information Technology">Information Technology</option>
                    <option value="Civil Engineering">Civil Engineering</option>
                    <option value="Business Administration">Business Admin</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Academic Year <span className="text-rose-600">*</span>
                </label>
                <div className="relative rounded-xl shadow-xs">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-purple-400">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <select
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-purple-200 rounded-xl text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent transition appearance-none"
                  >
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                    <option value="PG / Masters">PG / Masters</option>
                  </select>
                </div>
              </div>
            </div>
          </>
        )}

        {/* FACULTY FIELDS */}
        {role === 'faculty' && (
          <>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Faculty ID <span className="text-rose-600">*</span>
              </label>
              <div className="relative rounded-xl shadow-xs">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-purple-400">
                  <Hash className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={facultyId}
                  onChange={(e) => setFacultyId(e.target.value)}
                  placeholder="e.g. FAC-9012"
                  required
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-purple-200 rounded-xl text-slate-900 text-sm font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Department <span className="text-rose-600">*</span>
                </label>
                <div className="relative rounded-xl shadow-xs">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-purple-400">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <select
                    value={facultyDepartment}
                    onChange={(e) => setFacultyDepartment(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-purple-200 rounded-xl text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent transition appearance-none"
                  >
                    <option value="Computer Science & Engineering">Computer Science & Eng</option>
                    <option value="Electronics & Communication">Electronics & Comm</option>
                    <option value="Electrical Engineering">Electrical Engineering</option>
                    <option value="Mechanical Engineering">Mechanical Engineering</option>
                    <option value="Humanities & Social Sciences">Humanities & Sciences</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Designation <span className="text-rose-600">*</span>
                </label>
                <div className="relative rounded-xl shadow-xs">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-purple-400">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="e.g. Associate Professor"
                    required
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-purple-200 rounded-xl text-slate-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent transition"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {/* Email Address */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
            Email Address <span className="text-rose-600">*</span>
          </label>
          <div className="relative rounded-xl shadow-xs">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-purple-400">
              <Mail className="w-4 h-4" />
            </div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={role === 'guest' ? 'guest@gmail.com' : 'user@college.edu'}
              required
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-purple-200 rounded-xl text-slate-900 text-sm font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent transition"
            />
          </div>
        </div>

        {/* Password & Confirm Password */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Password <span className="text-rose-600">*</span>
            </label>
            <div className="relative rounded-xl shadow-xs">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-purple-400">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full pl-9 pr-9 py-2.5 bg-white border border-purple-200 rounded-xl text-slate-900 text-sm font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-purple-700"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Confirm Password <span className="text-rose-600">*</span>
            </label>
            <div className="relative rounded-xl shadow-xs">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-purple-400">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full pl-9 pr-3 py-2.5 bg-white border border-purple-200 rounded-xl text-slate-900 text-sm font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent transition"
              />
            </div>
          </div>
        </div>

        {/* Password Strength Meter */}
        {password && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
              <span>Password Strength:</span>
              <span className={strength <= 1 ? 'text-rose-600' : strength <= 3 ? 'text-amber-600' : 'text-emerald-600'}>
                {strength <= 1 ? 'Weak' : strength <= 3 ? 'Medium' : 'Strong'}
              </span>
            </div>
            <div className="flex gap-1 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className={`h-full flex-1 transition-all ${strength >= 1 ? (strength <= 1 ? 'bg-rose-500' : strength <= 3 ? 'bg-amber-500' : 'bg-emerald-500') : 'bg-transparent'}`} />
              <div className={`h-full flex-1 transition-all ${strength >= 2 ? (strength <= 3 ? 'bg-amber-500' : 'bg-emerald-500') : 'bg-transparent'}`} />
              <div className={`h-full flex-1 transition-all ${strength >= 3 ? (strength <= 3 ? 'bg-amber-500' : 'bg-emerald-500') : 'bg-transparent'}`} />
              <div className={`h-full flex-1 transition-all ${strength >= 4 ? 'bg-emerald-500' : 'bg-transparent'}`} />
            </div>
          </div>
        )}

        {/* Terms Agreement Checkbox */}
        <div className="pt-1">
          <label className="flex items-start gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={agreedToTerms}
              onChange={(e) => setAgreedToTerms(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded text-purple-600 focus:ring-purple-500 border-purple-300"
            />
            <span className="text-xs text-slate-600 leading-tight">
              I agree to the <span className="text-purple-700 font-bold">CampusWave Terms & Conditions</span>.
            </span>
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
              <span>Creating Account...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4" />
              <span>Complete Registration</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {/* Switch to Login Link */}
      <div className="text-center text-sm font-medium text-slate-600">
        Already registered on CampusWave?{' '}
        <button
          type="button"
          onClick={onSwitchToLogin}
          className="font-bold text-purple-700 hover:text-purple-900 hover:underline transition ml-1"
        >
          Sign In Here
        </button>
      </div>
    </div>
  );
};
