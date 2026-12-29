import { useEffect, useMemo, useState } from 'react';
import TextInput from './components/TextInput';
import LanguageSelector from './components/LanguageSelector';
import VoiceSelector from './components/VoiceSelector';
import AudioPlayer from './components/AudioPlayer';
import ErrorMessage from './components/ErrorMessage';
import { fetchHealth, fetchVoices, generateSpeech } from './services/api';

const MAX_LENGTH = 5000;

export default function App() {
  const [text, setText] = useState('Hello, welcome to our Text-to-Speech application.');
  const [voices, setVoices] = useState([]);
  const [selectedLanguage, setSelectedLanguage] = useState('');
  const [selectedVoice, setSelectedVoice] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [audioResult, setAudioResult] = useState(null);
  const [backendStatus, setBackendStatus] = useState(null);

  useEffect(() => {
    fetchHealth()
      .then(setBackendStatus)
      .catch(() => setBackendStatus({ status: 'DOWN' }));

    fetchVoices()
      .then((data) => {
        setVoices(data);
        if (data.length > 0) {
          setSelectedLanguage(data[0].language);
          setSelectedVoice(data[0].id);
        }
      })
      .catch((err) => setError(err.message));
  }, []);

  const languages = useMemo(() => {
    const map = new Map();
    voices.forEach((v) => {
      if (!map.has(v.language)) map.set(v.language, v.languageName);
    });
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [voices]);

  const filteredVoices = useMemo(
    () => voices.filter((v) => v.language === selectedLanguage),
    [voices, selectedLanguage]
  );

  const handleLanguageChange = (langCode) => {
    setSelectedLanguage(langCode);
    const matching = voices.filter((v) => v.language === langCode);
    if (matching.length > 0) setSelectedVoice(matching[0].id);
  };

  const handleGenerate = async () => {
    setError('');
    setAudioResult(null);

    if (!text.trim()) {
      setError('Please enter some text before generating speech.');
      return;
    }
    if (text.length > MAX_LENGTH) {
      setError(`Text exceeds the maximum limit of ${MAX_LENGTH} characters.`);
      return;
    }

    setLoading(true);
    try {
      const result = await generateSpeech({
        text: text.trim(),
        language: selectedLanguage,
        voice: selectedVoice,
      });
      setAudioResult(result);
    } catch (err) {
      setError(err.message || 'Network error. Please verify the backend is running.');
    } finally {
      setLoading(false);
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
            <p className="text-sm text-slate-400">
              React.js + Java Spring Boot
            </p>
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

        <TextInput text={text} setText={setText} maxLength={MAX_LENGTH} />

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

        <ErrorMessage message={error} />

        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading || !selectedVoice}
          className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:cursor-not-allowed py-3 px-4 font-semibold text-white transition-colors"
        >
          {loading ? 'Generating Speech...' : 'Generate Speech'}
        </button>

        <AudioPlayer
          audioUrl={audioResult?.fullAudioUrl}
          format={audioResult?.format}
          provider={audioResult?.provider}
        />
      </div>
    </div>
  );
}
