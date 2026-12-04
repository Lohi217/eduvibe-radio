import React, { useState, useEffect } from 'react';
import { UserProfile, HostApplication } from '../types';
import { Mic, Upload, FileText, CheckCircle2, Clock, Volume2, AlertCircle, Sparkles, Send, Music } from 'lucide-react';
import { submitHostApplication, getHostApplications } from '../services/hostService';

interface BecomeHostTabProps {
  user: UserProfile;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
  onGoToLiveStudio?: () => void;
}

export const BecomeHostTab: React.FC<BecomeHostTabProps> = ({
  user,
  addToast,
  onGoToLiveStudio,
}) => {
  const [existingApp, setExistingApp] = useState<HostApplication | null>(null);

  // Form State
  const [whyRJ, setWhyRJ] = useState('');
  const [languages, setLanguages] = useState('English, Hindi');
  const [communicationSkills, setCommunicationSkills] = useState('Fluent & High Energy');
  const [experience, setExperience] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioFileName, setAudioFileName] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeFileName, setResumeFileName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load any existing application submitted by this email
  useEffect(() => {
    const apps = getHostApplications();
    const userApp = apps.find(
      (a) => a.applicantEmail.toLowerCase() === user.email.toLowerCase()
    );
    if (userApp) {
      setExistingApp(userApp);
    }
  }, [user.email]);

  const handleAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setAudioFile(file);
      setAudioFileName(file.name);
      addToast('info', `Selected audio sample: ${file.name}`);
    }
  };

  const handleResumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setResumeFile(file);
      setResumeFileName(file.name);
      addToast('info', `Selected resume file: ${file.name}`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!whyRJ.trim() || !languages.trim() || !communicationSkills.trim() || !experience.trim()) {
      addToast('error', 'Please fill in all mandatory application fields.');
      return;
    }

    if (!audioFileName) {
      addToast('error', 'Please upload an audio sample recording of your RJ voice demo.');
      return;
    }

    setIsSubmitting(true);

    setTimeout(() => {
      setIsSubmitting(false);

      const newApp = submitHostApplication({
        applicantName: user.name,
        applicantEmail: user.email,
        applicantRole: user.role,
        whyRJ: whyRJ.trim(),
        languages: languages.trim(),
        communicationSkills: communicationSkills.trim(),
        experience: experience.trim(),
        audioSampleName: audioFileName,
        audioSampleUrl: 'https://actions.google.com/sounds/v1/ambiences/coffee_shop.ogg',
        resumeName: resumeFileName || undefined,
      });

      setExistingApp(newApp);
      addToast('success', 'Your Radio Host application has been submitted successfully to Station Admin!');
    }, 800);
  };

  // If user is ALREADY a Radio Host (broadcaster)
  if (user.role === 'broadcaster') {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-gradient-to-br from-purple-900 via-indigo-900 to-purple-950 text-white rounded-3xl p-8 shadow-xl border border-purple-800 text-center space-y-4">
          <div className="w-16 h-16 bg-purple-600/30 rounded-2xl border border-purple-400/40 flex items-center justify-center mx-auto text-purple-200">
            <Mic className="w-8 h-8 text-amber-300 animate-pulse" />
          </div>
          <h2 className="text-3xl font-extrabold text-white">You Are An Approved Radio Host!</h2>
          <p className="text-purple-200 text-sm max-w-xl mx-auto">
            Congratulations, <span className="text-white font-bold">{user.name}</span>! You have full broadcasting access to EduVibe Radio 98.5 FM. You can host live shows, stream audio, manage playlists, and upload tracks.
          </p>
          {onGoToLiveStudio && (
            <button
              onClick={onGoToLiveStudio}
              className="px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-sm rounded-xl shadow-lg transition transform active:scale-95 inline-flex items-center gap-2"
            >
              <Music className="w-4 h-4" />
              <span>Launch RJ Live Studio Controls</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // If user is a Guest
  if (user.role === 'guest') {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-white rounded-3xl p-8 shadow-xl border border-purple-100 text-center space-y-4">
          <div className="w-16 h-16 bg-purple-50 rounded-2xl border border-purple-100 flex items-center justify-center mx-auto text-purple-700">
            <Mic className="w-8 h-8 text-purple-600" />
          </div>
          <h2 className="text-2xl font-black text-slate-900">Guest Accounts Cannot Apply</h2>
          <p className="text-slate-600 text-xs max-w-md mx-auto leading-relaxed">
            Guests cannot apply for Radio Host. Please sign in as a registered Student or Faculty member to apply for Radio Host auditions on EduVibe Radio 98.5 FM.
          </p>
        </div>
      </div>
    );
  }

  // If user has submitted an application and it's being reviewed
  if (existingApp) {
    const isAccepted = existingApp.status === 'Accepted';
    const isRejected = existingApp.status === 'Rejected';
    const isInterview = existingApp.status === 'Interview';

    return (
      <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
        <div className={`p-8 rounded-3xl shadow-xl border text-center space-y-5 ${
          isAccepted
            ? 'bg-gradient-to-br from-emerald-900 via-teal-900 to-emerald-950 text-white border-emerald-700'
            : isRejected
            ? 'bg-gradient-to-br from-rose-900 via-slate-900 to-rose-950 text-white border-rose-800'
            : isInterview
            ? 'bg-gradient-to-br from-amber-900 via-indigo-900 to-amber-950 text-white border-amber-700'
            : 'bg-gradient-to-br from-purple-900 via-slate-900 to-indigo-950 text-white border-purple-800'
        }`}>
          <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center mx-auto">
            {isAccepted ? (
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            ) : isInterview ? (
              <Sparkles className="w-8 h-8 text-amber-300" />
            ) : isRejected ? (
              <AlertCircle className="w-8 h-8 text-rose-400" />
            ) : (
              <Clock className="w-8 h-8 text-purple-300 animate-pulse" />
            )}
          </div>

          <div>
            <span className={`px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-widest ${
              isAccepted
                ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/50'
                : isRejected
                ? 'bg-rose-500/30 text-rose-200 border border-rose-400/50'
                : isInterview
                ? 'bg-amber-500/30 text-amber-200 border border-amber-400/50'
                : 'bg-purple-500/30 text-purple-200 border border-purple-400/50'
            }`}>
              Application Status: {existingApp.status}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-3">
              {isAccepted
                ? 'Congratulations! Your Application Has Been Approved!'
                : isInterview
                ? 'You are shortlisted for a Studio Audition / Interview!'
                : isRejected
                ? 'Application Decision: Not Selected'
                : 'Radio Host Application Under Review'}
            </h2>
            <p className="mt-2 text-sm text-purple-200/90 max-w-xl mx-auto">
              {isAccepted
                ? 'Your role has been upgraded to Radio Host! Refresh or open Live Radio to access studio broadcast controls.'
                : isInterview
                ? 'The Station Admin has requested an audition session. Please check your college email or contact Station Admin at admin@college.edu.'
                : isRejected
                ? 'Thank you for applying. We encourage you to refine your audio sample and apply in the next audition cycle.'
                : 'Your application along with your voice audio sample is being evaluated by the Station Admin team.'}
            </p>
          </div>

          {/* Application Details Summary */}
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-5 text-left text-xs space-y-2 border border-white/15 max-w-xl mx-auto">
            <p className="text-purple-200"><strong className="text-white">Applied By:</strong> {existingApp.applicantName} ({existingApp.applicantEmail})</p>
            <p className="text-purple-200"><strong className="text-white">Why RJ:</strong> {existingApp.whyRJ}</p>
            <p className="text-purple-200"><strong className="text-white">Languages:</strong> {existingApp.languages}</p>
            <p className="text-purple-200"><strong className="text-white">Audio Sample:</strong> {existingApp.audioSampleName}</p>
            <p className="text-purple-200"><strong className="text-white">Submitted On:</strong> {existingApp.submittedAt}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      {/* Banner */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-purple-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-800 flex flex-col sm:flex-row items-center gap-6">
        <div className="p-4 bg-purple-600/30 rounded-2xl border border-purple-400/30 shrink-0">
          <Mic className="w-10 h-10 text-amber-300" />
        </div>
        <div className="space-y-1 text-center sm:text-left">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-400 text-slate-950 tracking-wider">
            Station Auditions Open
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Become a Radio Host (RJ)
          </h2>
          <p className="text-xs sm:text-sm text-purple-200/90 font-medium">
            Host campus talk shows, play top track playlists, and broadcast live on 98.5 FM EduVibe Radio!
          </p>
        </div>
      </div>

      {/* Application Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-100 space-y-5">
        <h3 className="text-lg font-extrabold text-slate-900 pb-3 border-b border-purple-100 flex items-center justify-between">
          <span>Radio Host Application Form</span>
          <span className="text-xs font-bold text-purple-700 bg-purple-50 px-3 py-1 rounded-full border border-purple-100">
            {user.role.toUpperCase()} AUDITION
          </span>
        </h3>

        {/* Why do you want to become an RJ? */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Why do you want to become an RJ? <span className="text-rose-600">*</span>
          </label>
          <textarea
            value={whyRJ}
            onChange={(e) => setWhyRJ(e.target.value)}
            rows={3}
            required
            placeholder="Describe your passion for radio hosting, story telling, or music curation on campus..."
            className="w-full px-4 py-3 bg-slate-50 border border-purple-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition"
          />
        </div>

        {/* Languages Known & Communication Skills */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Languages Known <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
              required
              placeholder="e.g. English, Hindi, Spanish"
              className="w-full px-4 py-3 bg-slate-50 border border-purple-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Communication Skills <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={communicationSkills}
              onChange={(e) => setCommunicationSkills(e.target.value)}
              required
              placeholder="e.g. Fluent, Expressive, Energetic, Engaging"
              className="w-full px-4 py-3 bg-slate-50 border border-purple-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition"
            />
          </div>
        </div>

        {/* Previous Experience */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Previous Experience <span className="text-rose-600">*</span>
          </label>
          <textarea
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            rows={2}
            required
            placeholder="Mention any prior public speaking, podcasting, stage hosting, or YouTube/radio experience..."
            className="w-full px-4 py-3 bg-slate-50 border border-purple-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-600 focus:bg-white transition"
          />
        </div>

        {/* Audio Sample Upload & Resume Upload */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Audio Sample Upload */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Audio Sample Upload <span className="text-rose-600">*</span>
            </label>
            <div className="border-2 border-dashed border-purple-200 hover:border-purple-500 rounded-2xl p-4 bg-purple-50/50 hover:bg-purple-50 text-center transition cursor-pointer relative">
              <input
                type="file"
                accept="audio/*"
                onChange={handleAudioChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <div className="flex flex-col items-center gap-1.5">
                <Volume2 className="w-6 h-6 text-purple-600" />
                <span className="text-xs font-bold text-purple-900">
                  {audioFileName ? audioFileName : 'Upload Voice Audio Demo (.mp3, .wav, .m4a)'}
                </span>
                <span className="text-[10px] text-slate-500 font-medium">Click or drag audio file here</span>
              </div>
            </div>
          </div>

          {/* Resume Upload (Optional) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Resume Upload <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <div className="border-2 border-dashed border-purple-200 hover:border-purple-500 rounded-2xl p-4 bg-purple-50/50 hover:bg-purple-50 text-center transition cursor-pointer relative">
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={handleResumeChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <div className="flex flex-col items-center gap-1.5">
                <FileText className="w-6 h-6 text-purple-600" />
                <span className="text-xs font-bold text-purple-900">
                  {resumeFileName ? resumeFileName : 'Upload CV / Resume (.pdf, .docx)'}
                </span>
                <span className="text-[10px] text-slate-500 font-medium">Optional supporting document</span>
              </div>
            </div>
          </div>
        </div>

        {/* Submit Application Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-4 bg-gradient-to-r from-purple-700 via-purple-600 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-black text-sm rounded-2xl shadow-lg shadow-purple-600/25 flex items-center justify-center gap-2 transition transform active:scale-98 disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Submitting Application to Station Admin...</span>
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              <span>Apply for Radio Host Audition</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};
