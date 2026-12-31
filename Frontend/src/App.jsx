import { useEffect, useMemo, useRef, useState } from 'react';
import TextInput from './components/TextInput';
import LanguageSelector from './components/LanguageSelector';
import VoiceSelector from './components/VoiceSelector';
import AudioPlayer from './components/AudioPlayer';
import ErrorMessage from './components/ErrorMessage';
import {
  extractDocumentText,
  fetchHealth,
  fetchVoices,
  generateSpeech,
} from './services/api';

const MAX_LENGTH = 5000;
const INITIAL_TEXT = 'Hello, This is Text to speech Generator and developed by Nitishkumar.';

const LANGUAGE_LABELS = {
  'kn-IN': 'Kannada',
  'en-US': 'English',
  'hi-IN': 'Hindi',
  'mr-IN': 'Marathi',
  'es-ES': 'Spanish',
};

function detectBrowserLang(text, selectedLanguage) {
  if (selectedLanguage && selectedLanguage !== 'auto') return selectedLanguage;
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn-IN';
  if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';
  if (/[¡¿áéíóúñü]/i.test(text)) return 'es-ES';
  return 'en-US';
}

function buildGenderVoicesForLanguage(lang, backendVoices) {
  const langLabel = LANGUAGE_LABELS[lang] || lang;
  const existing = backendVoices.filter((v) => v.language === lang);

  const hasMale = existing.some((v) => (v.gender || '').toLowerCase() === 'male');
  const hasFemale = existing.some((v) => (v.gender || '').toLowerCase() === 'female');

  const merged = [...existing];
  if (!hasFemale) {
    merged.push({
      id: `${lang.toLowerCase()}-female-1`,
      name: `${langLabel} Female`,
      language: lang,
      languageName: langLabel,
      gender: 'female',
      accent: lang,
      style: 'Backend / Fallback TTS',
    });
  }
  if (!hasMale) {
    merged.push({
      id: `${lang.toLowerCase()}-male-1`,
      name: `${langLabel} Male`,
      language: lang,
      languageName: langLabel,
      gender: 'male',
      accent: lang,
      style: 'Backend / Fallback TTS',
    });
  }
  return merged;
}

function resolveGender(voiceObj, voiceId) {
  const g = (voiceObj?.gender || '').toLowerCase();
  if (g === 'male' || g === 'female') return g;
  const id = (voiceId || '').toLowerCase();
  if (id.includes('female') || id.includes('bella') || id.includes('sarah')) return 'female';
  if (id.includes('male') || id.includes('roger') || id.includes('charlie')) return 'male';
  return 'female';
}

function pickBrowserVoiceForLanguageAndGender(voices, lang, gender) {
  if (!voices || voices.length === 0) return null;

  const exactLang = voices.filter((v) => v.lang.toLowerCase() === lang.toLowerCase());
  const prefix = lang.split('-')[0].toLowerCase();
  const prefixLang = voices.filter(
    (v) => v.lang.toLowerCase().startsWith(`${prefix}-`) || v.lang.toLowerCase() === prefix
  );

  const pool = exactLang.length > 0 ? exactLang : prefixLang;
  if (pool.length === 0) return null;

  const maleHints = [
    'male', 'david', 'mark', 'guy', 'roger', 'rishi', 'prabhat', 'gagan', 'jorge', 'diego', 'alvaro',
  ];
  const femaleHints = [
    'female', 'zira', 'aria', 'jenny', 'hazel', 'bella', 'sarah', 'neerja', 'sapna', 'swara', 'helena', 'elvira',
  ];
  const hints = gender === 'male' ? maleHints : femaleHints;

  const hinted = pool.find((v) => hints.some((h) => v.name.toLowerCase().includes(h)));
  if (hinted) return hinted;

  if (pool.length >= 2) {
    return gender === 'male' ? pool[pool.length - 1] : pool[0];
  }
  return pool[0];
}

export default function App() {
  const [text, setText] = useState(INITIAL_TEXT);
  const [voices, setVoices] = useState([]);
  const [browserVoices, setBrowserVoices] = useState([]);
  const [selectedLanguage, setSelectedLanguage] = useState('auto');
  const [selectedVoice, setSelectedVoice] = useState('auto');
  const [detectedLanguage, setDetectedLanguage] = useState(() =>
    detectBrowserLang(INITIAL_TEXT, 'auto')
  );
  const [loading, setLoading] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [error, setError] = useState('');
  const [fallbackNotice, setFallbackNotice] = useState('');
  const [browserSpeech, setBrowserSpeech] = useState(null);
  const [audioResult, setAudioResult] = useState(null);
  const [backendStatus, setBackendStatus] = useState(null);
  const [isRecording, setIsRecording] = useState(false);

  const utteranceRef = useRef(null);
  const speechRunIdRef = useRef(0);
  const fallbackMutedRef = useRef(false);
  const recorderRef = useRef(null);
  const recordStreamRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    fetchHealth()
      .then(setBackendStatus)
      .catch(() => setBackendStatus({ status: 'DOWN' }));

    fetchVoices()
      .then((data) => setVoices(Array.isArray(data) ? data : []))
      .catch((err) => setError(err.message));

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => setBrowserVoices(window.speechSynthesis.getVoices());
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
      return () => {
        speechRunIdRef.current += 1;
        window.speechSynthesis.onvoiceschanged = null;
        window.speechSynthesis.cancel();
        try {
          recorderRef.current?.stop();
        } catch {
          // ignore
        }
        recordStreamRef.current?.getTracks().forEach((t) => t.stop());
      };
    }
  }, []);

  const languages = useMemo(() => {
    const map = new Map();
    map.set('auto', 'Auto Detect');
    Object.entries(LANGUAGE_LABELS).forEach(([code, label]) => map.set(code, label));
    voices.forEach((v) => {
      if (v.language && !map.has(v.language)) {
        map.set(v.language, v.languageName || v.language);
      }
    });
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [voices]);

  const effectiveLanguage = useMemo(() => {
    if (selectedLanguage !== 'auto') return selectedLanguage;
    return detectBrowserLang(text, 'auto');
  }, [selectedLanguage, text]);

  const languageVoiceOptions = useMemo(
    () => buildGenderVoicesForLanguage(effectiveLanguage, voices),
    [effectiveLanguage, voices]
  );

  const filteredVoices = useMemo(() => {
    const autoOption = {
      id: 'auto',
      name: 'Auto (Match Language)',
      accent: '',
      style: '',
    };
    return [autoOption, ...languageVoiceOptions];
  }, [languageVoiceOptions]);

  const activeVoiceObj = useMemo(() => {
    if (selectedVoice === 'auto') {
      return languageVoiceOptions[0] || null;
    }
    return languageVoiceOptions.find((v) => v.id === selectedVoice) || languageVoiceOptions[0] || null;
  }, [languageVoiceOptions, selectedVoice]);

  const cancelBrowserSpeech = () => {
    speechRunIdRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const startBrowserSpeech = (speechText, lang, voiceId) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return false;
    }

    const synth = window.speechSynthesis;
    cancelBrowserSpeech();
    const runId = speechRunIdRef.current;

    const options = buildGenderVoicesForLanguage(lang, voices);
    const chosenOption =
      voiceId === 'auto'
        ? options[0]
        : options.find((v) => v.id === voiceId) || options[0];

    const gender = resolveGender(chosenOption, voiceId);
    const matchedBrowserVoice = pickBrowserVoiceForLanguageAndGender(browserVoices, lang, gender);

    const utterance = new SpeechSynthesisUtterance(speechText);
    utterance.lang = matchedBrowserVoice?.lang || lang;
    utterance.pitch = gender === 'male' ? 0.9 : 1.05;
    utterance.rate = lang === 'kn-IN' ? 0.92 : 0.98;
    utterance.volume = fallbackMutedRef.current ? 0 : 1;
    if (matchedBrowserVoice) {
      utterance.voice = matchedBrowserVoice;
    }

    const label = `${chosenOption?.name || gender} (${matchedBrowserVoice?.name || lang}, ${gender})`;

    utterance.onstart = () => {
      if (speechRunIdRef.current !== runId) return;
      setBrowserSpeech((prev) => ({
        text: speechText,
        lang,
        voiceId,
        gender,
        voiceLabel: label,
        charIndex: prev?.charIndex || 0,
        muted: fallbackMutedRef.current,
        status: 'playing',
      }));
    };
    utterance.onboundary = (event) => {
      if (speechRunIdRef.current !== runId) return;
      if (typeof event.charIndex === 'number') {
        setBrowserSpeech((prev) => (prev ? { ...prev, charIndex: event.charIndex } : prev));
      }
    };
    utterance.onpause = () => {
      if (speechRunIdRef.current !== runId) return;
      setBrowserSpeech((prev) => (prev ? { ...prev, status: 'paused' } : prev));
    };
    utterance.onresume = () => {
      if (speechRunIdRef.current !== runId) return;
      setBrowserSpeech((prev) => (prev ? { ...prev, status: 'playing' } : prev));
    };
    utterance.onend = () => {
      if (speechRunIdRef.current !== runId) return;
      setBrowserSpeech((prev) => (prev ? { ...prev, status: 'stopped', charIndex: 0 } : prev));
    };
    utterance.onerror = () => {
      if (speechRunIdRef.current !== runId) return;
      setBrowserSpeech((prev) => (prev ? { ...prev, status: 'stopped', charIndex: 0 } : prev));
    };

    utteranceRef.current = utterance;
    setBrowserSpeech({
      text: speechText,
      lang,
      voiceId,
      gender,
      voiceLabel: label,
      charIndex: 0,
      muted: fallbackMutedRef.current,
      status: 'playing',
    });
    synth.speak(utterance);
    return true;
  };

  const handlePlayOrResume = () => {
    if (!browserSpeech || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    if (browserSpeech.status === 'paused') {
      synth.resume();
      setBrowserSpeech((prev) => (prev ? { ...prev, status: 'playing' } : prev));
      return;
    }
    startBrowserSpeech(browserSpeech.text, browserSpeech.lang, browserSpeech.voiceId);
  };

  const handlePause = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.pause();
    setBrowserSpeech((prev) => (prev ? { ...prev, status: 'paused' } : prev));
  };

  const handleStop = () => {
    cancelBrowserSpeech();
    setBrowserSpeech((prev) => (prev ? { ...prev, status: 'stopped', charIndex: 0 } : prev));
  };

  const handleFallbackMuteChange = (nextMuted) => {
    fallbackMutedRef.current = nextMuted;
    if (nextMuted) {
      cancelBrowserSpeech();
    }
    setBrowserSpeech((prev) => (prev ? { ...prev, muted: nextMuted } : prev));
  };

  const stopTabRecording = () => {
    try {
      recorderRef.current?.stop();
    } catch {
      // ignore
    }
    recordStreamRef.current?.getTracks().forEach((t) => t.stop());
    recordStreamRef.current = null;
    recorderRef.current = null;
    setIsRecording(false);
  };

  const handleRecordFallbackAudio = async () => {
    setError('');
    if (isRecording) {
      stopTabRecording();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError('Tab audio recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        stream.getTracks().forEach((t) => t.stop());
        setError('No tab audio track shared. Check "Share tab audio" in the prompt.');
        return;
      }
      const recorder = new MediaRecorder(new MediaStream(audioTracks));
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `tts-${browserSpeech?.lang || detectedLanguage}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        stream.getTracks().forEach((t) => t.stop());
      };

      recordStreamRef.current = stream;
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      if (browserSpeech) {
        startBrowserSpeech(browserSpeech.text, browserSpeech.lang, browserSpeech.voiceId);
      }
    } catch {
      setError('Recording cancelled or blocked by browser.');
    }
  };

  const handleLanguageChange = (langCode) => {
    setSelectedLanguage(langCode);
    setSelectedVoice('auto');
    setDetectedLanguage(langCode === 'auto' ? detectBrowserLang(text, 'auto') : langCode);
  };

  const handleTextChange = (nextText) => {
    setText(nextText);
    if (!nextText.trim()) {
      setUploadedFileName('');
    }
    if (selectedLanguage === 'auto') {
      setDetectedLanguage(detectBrowserLang(nextText, 'auto'));
    }
  };

  const handleFileUpload = async (file) => {
    setError('');
    setFallbackNotice('');
    setUploadingFile(true);
    try {
      const result = await extractDocumentText(file);
      const extractedText = result.text || '';
      setText(extractedText);
      setUploadedFileName(result.filename || file.name);
      if (selectedLanguage === 'auto') {
        setDetectedLanguage(detectBrowserLang(extractedText, 'auto'));
      }
      if (result.truncated) {
        setFallbackNotice(
          `Extracted text was trimmed to ${MAX_LENGTH} characters from ${result.filename || file.name}.`
        );
      }
    } catch (err) {
      setError(err?.message || 'Failed to extract text from document.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleGenerate = async () => {
    const trimmed = text.trim();
    setError('');
    setFallbackNotice('');
    setAudioResult(null);
    fallbackMutedRef.current = false;

    if (!trimmed) {
      setError('Please enter some text before generating speech.');
      return;
    }
    if (trimmed.length > MAX_LENGTH) {
      setError(`Text exceeds the maximum limit of ${MAX_LENGTH} characters.`);
      return;
    }

    const requestLang =
      selectedLanguage === 'auto' ? detectBrowserLang(trimmed, 'auto') : selectedLanguage;

    setLoading(true);
    cancelBrowserSpeech();
    setBrowserSpeech(null);

    try {
      const backendVoiceId =
        activeVoiceObj && voices.some((v) => v.id === activeVoiceObj.id)
          ? activeVoiceObj.id
          : 'auto';

      const result = await generateSpeech({
        text: trimmed,
        language: requestLang,
        voice: backendVoiceId,
      });

      const resolvedLang = result.language || requestLang;
      setDetectedLanguage(resolvedLang);
      setAudioResult(result);

      if (result.provider === 'local-fallback') {
        setFallbackNotice(
          `Backend fallback active (${resolvedLang}). Audio generated once for playback and download.`
        );
      }
    } catch (err) {
      const message = err?.message || 'Network error. Please verify the backend is running.';
      const isNetworkFailure =
        message.includes('Failed to fetch') ||
        message.includes('NetworkError') ||
        message.includes('HTTP 502') ||
        message.includes('HTTP 503');

      if (isNetworkFailure) {
        setDetectedLanguage(requestLang);
        const spoke = startBrowserSpeech(trimmed, requestLang, activeVoiceObj?.id || 'auto');
        if (spoke) {
          setFallbackNotice(
            `Backend unreachable. Playing ${requestLang} once via browser TTS.`
          );
          return;
        }
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const downloadHref = audioResult?.fullAudioUrl || audioResult?.audioUrl || '';
  const downloadName = `speech-${audioResult?.language || detectedLanguage}.${audioResult?.format || 'mp3'}`;

  const handleDownloadAudio = async () => {
    if (!downloadHref) return;
    try {
      const res = await fetch(downloadHref);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = downloadName;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
    } catch {
      const link = document.createElement('a');
      link.href = downloadHref;
      link.download = downloadName;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl space-y-6 rounded-2xl bg-slate-900/60 border border-slate-800 p-6 sm:p-8 shadow-2xl">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Text-to-Speech Studio
            </h1>
            <p className="text-sm text-slate-400">React.js + Java Spring Boot</p>
          </div>
          {backendStatus && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium w-fit ${
                backendStatus.status === 'UP'
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  backendStatus.status === 'UP' ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
              {backendStatus.status === 'UP'
                ? `Backend UP (${backendStatus.provider})`
                : 'Backend Offline'}
            </span>
          )}
        </header>

        <TextInput
          text={text}
          setText={handleTextChange}
          maxLength={MAX_LENGTH}
          onFileUpload={handleFileUpload}
          uploadingFile={uploadingFile}
          uploadedFileName={uploadedFileName}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <LanguageSelector
            languages={languages}
            selectedLanguage={selectedLanguage}
            onChange={handleLanguageChange}
          />
          <VoiceSelector
            voices={filteredVoices}
            selectedVoice={selectedVoice}
            onChange={setSelectedVoice}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/50 px-4 py-2.5 text-xs text-slate-400">
          <span>
            Language:{' '}
            <strong className="text-slate-200">
              {selectedLanguage === 'auto' ? `Auto (${detectedLanguage})` : selectedLanguage}
            </strong>
          </span>
          <span>
            Selected Voice:{' '}
            <strong className="text-indigo-300">
              {activeVoiceObj
                ? `${activeVoiceObj.name}${activeVoiceObj.gender ? ` · ${activeVoiceObj.gender}` : ''}`
                : selectedVoice}
            </strong>
          </span>
        </div>

        <ErrorMessage message={error} />

        {fallbackNotice && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            {fallbackNotice}
          </div>
        )}

        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading || uploadingFile || !selectedVoice}
          className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:cursor-not-allowed py-3 px-4 font-semibold text-white transition-colors"
        >
          {loading ? 'Generating Speech...' : 'Generate Speech'}
        </button>

        {audioResult && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <p>
              Detected language:{' '}
              <span className="text-slate-200 font-medium">{audioResult.language}</span>
              {' · '}
              Voice used:{' '}
              <span className="text-slate-200 font-medium">{audioResult.voice}</span>
            </p>
            {downloadHref && (
              <button
                type="button"
                onClick={handleDownloadAudio}
                className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 font-medium text-white"
              >
                Download Audio
              </button>
            )}
          </div>
        )}

        <AudioPlayer
          audioUrl={downloadHref}
          format={audioResult?.format}
          provider={audioResult?.provider}
          canDownload={Boolean(downloadHref)}
          isRecording={isRecording}
          fallbackSpeech={browserSpeech}
          onFallbackPlayOrResume={handlePlayOrResume}
          onFallbackPause={handlePause}
          onFallbackStop={handleStop}
          onFallbackDownload={handleRecordFallbackAudio}
          onFallbackMuteChange={handleFallbackMuteChange}
        />
      </div>
    </div>
  );
}