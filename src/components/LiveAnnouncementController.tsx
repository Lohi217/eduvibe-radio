import React, { useState, useEffect, useRef } from 'react';
import { useRadioStream } from '../context/RadioStreamContext';
import { UserProfile, LiveAnnouncementItem } from '../types';
import {
  subscribeLiveAnnouncements,
  deleteLiveAnnouncementFromFirestore,
  addLiveAnnouncementToFirestore,
  updateLiveAnnouncementInFirestore,
  updateBroadcastStateInFirestore,
} from '../services/firestoreService';
import { Mic, MicOff, Play, Pause, Square, Radio, AlertTriangle, ShieldCheck, Volume2, History, Trash2, Clock, VolumeX } from 'lucide-react';

interface LiveAnnouncementControllerProps {
  user: UserProfile;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const LiveAnnouncementController: React.FC<LiveAnnouncementControllerProps> = ({
  user,
  addToast,
  isOpen,
  onClose,
}) => {
  const {
    liveAnnouncement,
    announcementHistory,
    startAnnouncement,
    pauseAnnouncement,
    resumeAnnouncement,
    endAnnouncement,
    deleteAnnouncementHistoryItem,
  } = useRadioStream();

  const [topic, setTopic] = useState('');
  const [audioUrlInput, setAudioUrlInput] = useState('');
  const [selectedDocId, setSelectedDocId] = useState<string>('new');
  const [activeAnnouncementDoc, setActiveAnnouncementDoc] = useState<LiveAnnouncementItem | null>(null);
  const [micPermissionDenied, setMicPermissionDenied] = useState(false);
  const [activeTab, setActiveTab] = useState<'control' | 'history'>('control');
  const [liveAnnouncementsList, setLiveAnnouncementsList] = useState<LiveAnnouncementItem[]>([]);

  useEffect(() => {
    const unsub = subscribeLiveAnnouncements((items) => {
      setLiveAnnouncementsList(items);
      // Check if an announcement in Firestore is currently marked isLive === true
      const activeLive = items.find((i) => i.isLive === true);
      if (activeLive) {
        setActiveAnnouncementDoc(activeLive);
        setSelectedDocId(activeLive.id);
      } else {
        if (activeAnnouncementDoc && !items.find((i) => i.id === activeAnnouncementDoc.id && i.isLive)) {
          setActiveAnnouncementDoc(null);
        }
        // Auto-select first item if currently on 'new' and items exist
        if (items.length > 0) {
          setSelectedDocId((prev) => (prev === 'new' ? items[0].id : prev));
        }
      }
    });
    return () => unsub();
  }, []);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  // Clean up media streams on unmount or when broadcast ends
  const stopMicrophoneTracks = () => {
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
        processorRef.current.onaudioprocess = null;
      } catch (e) {}
      processorRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        audioContextRef.current.close().catch(() => {});
      } catch (e) {}
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (broadcastChannelRef.current) {
      const ch = broadcastChannelRef.current;
      broadcastChannelRef.current = null;
      try {
        ch.close();
      } catch (e) {}
    }
  };

  const handleStartSelectedAnnouncement = async (itemToStart?: LiveAnnouncementItem) => {
    let selectedAnnouncement: LiveAnnouncementItem | null = itemToStart || null;

    if (!selectedAnnouncement) {
      if (selectedDocId !== 'new') {
        selectedAnnouncement = liveAnnouncementsList.find((i) => i.id === selectedDocId) || null;
      }
    }

    // Fallback to first available document if not explicitly selecting 'new' with custom inputs
    if (!selectedAnnouncement && selectedDocId !== 'new' && liveAnnouncementsList.length > 0) {
      selectedAnnouncement = liveAnnouncementsList[0];
    }

    if (!selectedAnnouncement) {
      // BRAND-NEW ANNOUNCEMENT CREATION (selectedDocId === 'new')
      const newTitle = topic.trim() || 'Live Campus Notice';
      const newUrl = audioUrlInput.trim() || '/song1.mp3';

      console.log('[LiveAnnouncement] Creating brand new announcement in Firestore:', { title: newTitle, audioUrl: newUrl });

      try {
        const id = await addLiveAnnouncementToFirestore({
          title: newTitle,
          message: 'Voice announcement started from admin console',
          audioUrl: newUrl,
          speakerName: user.name,
          speakerRole: user.role === 'admin' ? 'Station Admin' : 'Radio Host',
          isLive: true,
        });
        const createdAnnouncement: LiveAnnouncementItem = {
          id,
          title: newTitle,
          message: 'Voice announcement started from admin console',
          audioUrl: newUrl,
          speakerName: user.name,
          speakerRole: user.role === 'admin' ? 'Station Admin' : 'Radio Host',
          isLive: true,
          createdAt: Date.now(),
        };

        await updateBroadcastStateInFirestore({
          liveAnnouncement: {
            isLive: true,
            isPaused: false,
            speakerName: createdAnnouncement.speakerName || user.name,
            speakerRole: createdAnnouncement.speakerRole || 'Station Admin',
            title: createdAnnouncement.title,
            startTime: Date.now(),
            announcementStartTime: Date.now(),
            elapsedSeconds: 0,
            wasSongPlayingBefore: false,
            announcementAudioUrl: newUrl,
          },
        });

        console.log('[LiveAnnouncement] Created selectedAnnouncement:', createdAnnouncement);
        console.log('[LiveAnnouncement] Playing audioUrl:', createdAnnouncement.audioUrl);
        setActiveAnnouncementDoc(createdAnnouncement);
        setSelectedDocId(id);
        addToast('success', `Started announcement "${newTitle}".`);
        setTopic('');
        setAudioUrlInput('');
        return;
      } catch (err: any) {
        addToast('error', err.message || 'Failed to start announcement');
        return;
      }
    }

    // EXISTING ANNOUNCEMENT FROM FIRESTORE COLLECTION
    // Read audioUrl directly from the selected Firestore document
    const docAudioUrl = (selectedAnnouncement.audioUrl || '').trim();

    console.log('[LiveAnnouncement] Selected announcement from Firestore collection:', selectedAnnouncement);
    console.log('[LiveAnnouncement] Playing audioUrl directly from document:', docAudioUrl);

    try {
      // Update isLive = true in Firestore
      await updateLiveAnnouncementInFirestore(selectedAnnouncement.id, {
        isLive: true,
        audioUrl: docAudioUrl,
      });

      await updateBroadcastStateInFirestore({
        liveAnnouncement: {
          isLive: true,
          isPaused: false,
          speakerName: selectedAnnouncement.speakerName || user.name,
          speakerRole: selectedAnnouncement.speakerRole || 'Station Admin',
          title: selectedAnnouncement.title,
          startTime: Date.now(),
          announcementStartTime: Date.now(),
          elapsedSeconds: 0,
          wasSongPlayingBefore: false,
          announcementAudioUrl: docAudioUrl,
        },
      });

      const updatedAnnouncementDoc: LiveAnnouncementItem = {
        ...selectedAnnouncement,
        isLive: true,
        audioUrl: docAudioUrl,
      };

      console.log('[LiveAnnouncement] Active announcement updated in Firestore:', updatedAnnouncementDoc);
      setActiveAnnouncementDoc(updatedAnnouncementDoc);
      setSelectedDocId(selectedAnnouncement.id);
      addToast('success', `Started live announcement "${selectedAnnouncement.title}".`);
    } catch (err: any) {
      addToast('error', err.message || 'Failed to update announcement status');
    }
  };

  const handleStopSelectedAnnouncement = async (idToStop?: string) => {
    const targetId = idToStop || activeAnnouncementDoc?.id;

    try {
      if (targetId) {
        await updateLiveAnnouncementInFirestore(targetId, { isLive: false });
      }
      await updateBroadcastStateInFirestore({
        liveAnnouncement: null,
      });
      setActiveAnnouncementDoc(null);
      addToast('info', 'Stopped live announcement.');
    } catch (err: any) {
      addToast('error', err.message || 'Failed to stop announcement');
    }
  };

  const handleStartBroadcast = async () => {
    // Check Requirement 10: Concurrency lock
    if (liveAnnouncement.isLive) {
      addToast('error', 'Another live announcement is currently in progress.');
      return;
    }

    try {
      setMicPermissionDenied(false);
      // Check if mediaDevices API is supported
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Microphone access is not supported by your browser or in this environment.');
      }

      // Request Microphone Access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      // Initialize Web Audio Context for PCM streaming
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      const processor = audioCtx.createScriptProcessor(2048, 1, 1);
      processorRef.current = processor;

      // Initialize BroadcastChannel for Live Mic PCM Audio
      const channel = new BroadcastChannel('eduvibe_mic_audio_channel');
      broadcastChannelRef.current = channel;

      processor.onaudioprocess = (e) => {
        if (broadcastChannelRef.current) {
          try {
            const inputData = e.inputBuffer.getChannelData(0);
            const pcmArray = new Float32Array(inputData);
            broadcastChannelRef.current.postMessage({
              type: 'audio_pcm',
              pcmData: pcmArray.buffer,
              sampleRate: audioCtx.sampleRate,
            }, [pcmArray.buffer]);
          } catch (err) {
            // Silently ignore channel cleanup or transfer errors
          }
        }
      };

      // Use a mute gain node so local mic audio does not echo back into creator's speakers
      const muteGain = audioCtx.createGain();
      muteGain.gain.value = 0;

      source.connect(processor);
      processor.connect(muteGain);
      muteGain.connect(audioCtx.destination);

      const speakerRole = user.role === 'admin' ? 'Station Admin' : 'Radio Host / RJ';
      const result = startAnnouncement(user.name, speakerRole, topic.trim() || 'Campus Voice Announcement');

      if (result.success) {
        addToast('success', result.message);
      } else {
        addToast('error', result.message);
        stopMicrophoneTracks();
      }
    } catch (err: any) {
      console.warn('[LiveAnnouncementController] Microphone access restricted or denied:', err?.message || err);
      setMicPermissionDenied(true);
      addToast('info', 'Microphone access is unavailable or was denied. You can still launch a Simulated Voice Broadcast!');
    }
  };

  const handleStartSimulatedBroadcast = () => {
    if (liveAnnouncement.isLive) {
      addToast('error', 'Another live announcement is currently in progress.');
      return;
    }

    const speakerRole = user.role === 'admin' ? 'Station Admin' : 'Radio Host / RJ';
    const announcementTitle = topic.trim() || 'Campus Voice Announcement (Simulated Stream)';
    
    // Create synthetic speech audio generator via Web Speech API or Web Audio
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(
        `Attention EduVibe listeners. This is a live campus announcement from ${user.name}. ${announcementTitle}. Please stay tuned for further updates.`
      );
      utterance.rate = 0.95;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    }

    const result = startAnnouncement(user.name, speakerRole, announcementTitle);
    if (result.success) {
      addToast('success', 'Simulated Live Voice Announcement started!');
    } else {
      addToast('error', result.message);
    }
  };

  const handlePauseBroadcast = () => {
    if (audioContextRef.current && audioContextRef.current.state === 'running') {
      audioContextRef.current.suspend().catch(() => {});
    }
    pauseAnnouncement();
    addToast('info', 'Live announcement paused.');
  };

  const handleResumeBroadcast = () => {
    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume().catch(() => {});
    }
    resumeAnnouncement();
    addToast('success', 'Live announcement resumed.');
  };

  const handleEndBroadcast = () => {
    stopMicrophoneTracks();
    endAnnouncement();
    addToast('success', 'Live Voice Announcement ended. Stream resumed for all listeners.');
    setTopic('');
  };

  if (!isOpen) return null;

  const userRoleDisplay = user.role === 'admin' ? 'Station Admin' : 'Radio Host / RJ';

  const mins = Math.floor(liveAnnouncement.elapsedSeconds / 60);
  const secs = Math.floor(liveAnnouncement.elapsedSeconds % 60);
  const timerStr = `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-purple-100 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-red-600 via-rose-600 to-purple-700 p-6 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-md border border-white/20">
              <Mic className="w-6 h-6 text-white animate-pulse" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold flex items-center gap-2">
                Live Voice Announcement System
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-white/20">
                  {userRoleDisplay}
                </span>
              </h2>
              <p className="text-xs text-rose-100">Broadcast live microphone audio directly to all connected listeners</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all text-sm font-bold"
          >
            ✕
          </button>
        </div>

        {/* Modal Sub Tabs */}
        <div className="flex border-b border-purple-100 bg-purple-50/50 px-6 pt-3 gap-3">
          <button
            onClick={() => setActiveTab('control')}
            className={`pb-3 px-4 text-xs font-extrabold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'control'
                ? 'border-red-600 text-red-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Radio className="w-4 h-4" />
            <span>Go Live Console</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`pb-3 px-4 text-xs font-extrabold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'history'
                ? 'border-red-600 text-red-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Radio className="w-4 h-4" />
            <span>Live Announcements ({liveAnnouncementsList.length})</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {activeTab === 'control' ? (
            <>
              {/* Mic Permission Denied Alert */}
              {micPermissionDenied && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex flex-col gap-3 text-red-800 text-xs">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-sm text-red-900">Microphone Access Denied or Unavailable</p>
                      <p className="mt-1 text-slate-700">
                        Browser microphone access was denied or restricted in this environment. You can click below to run a simulated voice broadcast!
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={handleStartSimulatedBroadcast}
                    className="w-full py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Start Simulated Voice Announcement</span>
                  </button>
                </div>
              )}

              {/* Active Live Announcement from Firestore Collection */}
              {activeAnnouncementDoc && activeAnnouncementDoc.isLive && (
                <div className="p-6 bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white rounded-3xl shadow-xl space-y-4 border border-red-400/40">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
                      </span>
                      <span className="font-extrabold text-xs uppercase tracking-wider text-white">
                        🔴 ACTIVE LIVE ANNOUNCEMENT
                      </span>
                    </div>

                    <button
                      onClick={() => handleStopSelectedAnnouncement(activeAnnouncementDoc.id)}
                      className="px-3 py-1.5 bg-white text-red-700 hover:bg-red-50 font-black text-xs rounded-xl shadow-md transition flex items-center gap-1.5 active:scale-95"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Stop Announcement</span>
                    </button>
                  </div>

                  <div>
                    <h3 className="font-extrabold text-lg text-white leading-tight">{activeAnnouncementDoc.title}</h3>
                    <p className="text-xs text-white/90 font-medium mt-1">{activeAnnouncementDoc.message}</p>
                    {activeAnnouncementDoc.speakerName && (
                      <p className="text-[11px] text-red-100 font-semibold mt-1">
                        Announced by: {activeAnnouncementDoc.speakerName} {activeAnnouncementDoc.speakerRole ? `(${activeAnnouncementDoc.speakerRole})` : ''}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-red-100">
                    <span>Broadcast Output: Single Master Player Active</span>
                    <span className="font-mono bg-black/30 px-2 py-0.5 rounded text-[11px]">{activeAnnouncementDoc.audioUrl || '/song1.mp3'}</span>
                  </div>
                </div>
              )}

              {/* Active Broadcast Console */}
              {liveAnnouncement.isLive ? (
                <div className="space-y-6 bg-slate-900 text-white p-6 rounded-3xl border border-red-500/30 shadow-inner">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                      </span>
                      <span className="font-extrabold text-sm uppercase tracking-wider text-red-400">
                        {liveAnnouncement.isPaused ? '🔴 Announcement Paused' : '🔴 ON-AIR BROADCASTING'}
                      </span>
                    </div>

                    <div className="font-mono text-lg font-black bg-slate-800/80 px-4 py-1.5 rounded-xl border border-slate-700 text-red-400">
                      ⏱️ {timerStr}
                    </div>
                  </div>

                  <div>
                    <span className="text-xs text-slate-400 font-medium">Broadcast Topic:</span>
                    <h3 className="text-lg font-bold text-white mt-1">{liveAnnouncement.title}</h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Announced by: <strong className="text-slate-200">{liveAnnouncement.speakerName}</strong> ({liveAnnouncement.speakerRole})
                    </p>
                  </div>

                  {/* Sound Wave Indicator */}
                  {!liveAnnouncement.isPaused ? (
                    <div className="flex items-center justify-center gap-1.5 h-12 bg-slate-800/60 rounded-2xl border border-slate-700/60">
                      <span className="w-1.5 bg-red-500 rounded-full animate-bounce h-8"></span>
                      <span className="w-1.5 bg-rose-400 rounded-full animate-bounce h-10 delay-75"></span>
                      <span className="w-1.5 bg-red-500 rounded-full animate-bounce h-6 delay-150"></span>
                      <span className="w-1.5 bg-rose-400 rounded-full animate-bounce h-12 delay-200"></span>
                      <span className="w-1.5 bg-red-500 rounded-full animate-bounce h-7 delay-100"></span>
                      <span className="w-1.5 bg-rose-400 rounded-full animate-bounce h-11 delay-300"></span>
                      <span className="w-1.5 bg-red-500 rounded-full animate-bounce h-5 delay-150"></span>
                    </div>
                  ) : (
                    <div className="py-3 text-center text-xs font-semibold text-amber-400 bg-amber-950/40 rounded-xl border border-amber-800/50">
                      Microphone capture paused. Click Resume Announcement to continue broadcasting.
                    </div>
                  )}

                  {/* Announcement Controls: Start / Pause / Resume / End */}
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    {liveAnnouncement.isPaused ? (
                      <button
                        onClick={handleResumeBroadcast}
                        className="py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Resume Announce</span>
                      </button>
                    ) : (
                      <button
                        onClick={handlePauseBroadcast}
                        className="py-3 px-4 bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-sm rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
                      >
                        <Pause className="w-4 h-4 fill-current" />
                        <span>Pause Announce</span>
                      </button>
                    )}

                    <button
                      onClick={handleEndBroadcast}
                      className="py-3 px-4 bg-red-700 hover:bg-red-600 text-white font-extrabold text-sm rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
                    >
                      <Square className="w-4 h-4 fill-current" />
                      <span>End Announcement</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Pre-Broadcast Setup Form */
                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Select Announcement
                    </label>
                    <select
                      value={selectedDocId}
                      onChange={(e) => {
                        setSelectedDocId(e.target.value);
                        if (e.target.value !== 'new') {
                          const doc = liveAnnouncementsList.find((i) => i.id === e.target.value);
                          if (doc) {
                            setTopic(doc.title);
                            setAudioUrlInput('');
                          }
                        } else {
                          setTopic('');
                          setAudioUrlInput('');
                        }
                      }}
                      className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm font-semibold bg-white"
                    >
                      <option value="new">+ Create New Live Announcement</option>
                      {liveAnnouncementsList.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title} {item.isLive ? '🔴 (Currently Live)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedDocId === 'new' ? (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                          Announcement Title / Topic
                        </label>
                        <input
                          type="text"
                          value={topic}
                          onChange={(e) => setTopic(e.target.value)}
                          placeholder="e.g., Urgent Campus Weather Alert or Exam Notice"
                          className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-red-500 text-sm font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                          Audio Stream / File URL
                        </label>
                        <input
                          type="text"
                          value={audioUrlInput}
                          onChange={(e) => setAudioUrlInput(e.target.value)}
                          placeholder="e.g., https://example.com/announcement.mp3 or /song1.mp3"
                          className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-red-500 text-sm font-semibold"
                        />
                      </div>
                    </>
                  ) : (
                    (() => {
                      const selectedDoc = liveAnnouncementsList.find((i) => i.id === selectedDocId);
                      if (!selectedDoc) return null;
                      return (
                        <div className="p-4 bg-purple-50/80 rounded-2xl border border-purple-100 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-purple-900 uppercase tracking-wider">
                              Selected Announcement
                            </span>
                            {selectedDoc.isLive && (
                              <span className="px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black uppercase tracking-wider animate-pulse">
                                🔴 Currently Live
                              </span>
                            )}
                          </div>
                          <h4 className="font-black text-sm text-slate-900">{selectedDoc.title}</h4>
                          <p className="text-xs text-slate-600">{selectedDoc.message}</p>
                          <div className="pt-2 border-t border-purple-100/80 flex items-center justify-between text-xs text-slate-600">
                            <span className="font-medium">Audio Source:</span>
                            <code className="bg-purple-100 text-purple-900 px-2 py-0.5 rounded font-mono text-[11px] truncate max-w-[220px]">
                              {selectedDoc.audioUrl || 'No audio source set'}
                            </code>
                          </div>
                        </div>
                      );
                    })()
                  )}

                  <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      onClick={() => handleStartSelectedAnnouncement()}
                      className="py-4 px-6 bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-700 hover:to-rose-800 text-white font-black text-sm rounded-2xl shadow-xl hover:shadow-red-500/25 transition-all duration-300 flex items-center justify-center gap-2 active:scale-98"
                    >
                      <Play className="w-5 h-5 text-white fill-current" />
                      <span>Start Announcement</span>
                    </button>

                    <button
                      onClick={handleStartBroadcast}
                      className="py-4 px-6 bg-gradient-to-r from-purple-700 to-indigo-800 hover:from-purple-800 hover:to-indigo-900 text-white font-black text-sm rounded-2xl shadow-xl transition-all duration-300 flex items-center justify-center gap-2 active:scale-98"
                    >
                      <Mic className="w-5 h-5 text-white animate-pulse" />
                      <span>Live Mic Broadcast</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Announcement History Table */
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-800">Announcement Records</h4>
                <span className="text-xs font-semibold text-slate-500">{liveAnnouncementsList.length} Saved</span>
              </div>

              {liveAnnouncementsList.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-600">No live announcements recorded yet</p>
                  <p className="text-xs text-slate-400 mt-1">Live voice broadcasts will appear here in real-time.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {liveAnnouncementsList.map((item) => {
                    let formattedDate = 'Just now';
                    if (item.createdAt) {
                      const d = item.createdAt.toDate ? item.createdAt.toDate() : new Date(item.createdAt);
                      if (!isNaN(d.getTime())) {
                        formattedDate = d.toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        });
                      }
                    }

                    return (
                      <div
                        key={item.id}
                        className={`p-4 rounded-2xl border transition-all flex flex-col gap-3 ${
                          item.isLive
                            ? 'bg-red-50/80 border-red-300 ring-2 ring-red-200'
                            : 'bg-slate-50 hover:bg-purple-50/50 border-slate-200/80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              {item.isLive ? (
                                <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black uppercase tracking-wider animate-pulse flex items-center gap-1">
                                  🔴 LIVE NOW
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold uppercase">
                                  PAST BROADCAST
                                </span>
                              )}
                              <h5 className="font-bold text-sm text-slate-900">{item.title}</h5>
                            </div>
                            <p className="text-xs text-slate-600 font-medium">{item.message}</p>
                            <p className="text-[11px] text-slate-400 font-semibold">
                              📅 {formattedDate} {item.speakerName ? `• By ${item.speakerName}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {item.isLive ? (
                              <button
                                onClick={() => handleStopSelectedAnnouncement(item.id)}
                                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-black rounded-xl shadow transition-all flex items-center gap-1"
                              >
                                <Square className="w-3.5 h-3.5 fill-current" />
                                <span>Stop Announcement</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => handleStartSelectedAnnouncement(item)}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl shadow transition-all flex items-center gap-1"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>Start Announcement</span>
                              </button>
                            )}

                            <button
                              onClick={async () => {
                                try {
                                  await deleteLiveAnnouncementFromFirestore(item.id);
                                  addToast('info', 'Live announcement removed.');
                                } catch (e) {
                                  addToast('error', 'Failed to remove announcement.');
                                }
                              }}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-xl hover:bg-red-50 transition-all shrink-0"
                              title="Delete Record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-1 pt-1.5 border-t border-slate-200/60 flex items-center justify-between text-[11px] text-slate-500 font-medium">
                          <span>Audio Track:</span>
                          <span className="font-mono bg-slate-100 px-2 py-0.5 rounded text-[10px] text-slate-700">{item.audioUrl || 'Default Station Audio'}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
