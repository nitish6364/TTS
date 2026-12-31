import { useEffect, useMemo, useRef, useState } from 'react';

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function AudioPlayer({
  audioUrl,
  format = 'mp3',
  provider = 'backend',
  canDownload = true,
  isRecording = false,
  fallbackSpeech,
  onFallbackPlayOrResume,
  onFallbackPause,
  onFallbackStop,
  onFallbackDownload,
  onFallbackMuteChange,
}) {
  const audioRef = useRef(null);
  const rafRef = useRef(null);
  const lastFrameRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);

  const isFallback = !audioUrl && Boolean(fallbackSpeech);
  const showFallbackRecord = Boolean(isFallback && onFallbackDownload);
  const showDownload = Boolean(audioUrl && canDownload);

  const estimatedDuration = useMemo(() => {
    const text = fallbackSpeech?.text || '';
    if (!text) return 0;
    const isIndic = /[\u0C80-\u0CFF\u0900-\u097F]/.test(text);
    const charsPerSec = isIndic ? 9.5 : 13.5;
    return Math.max(2.5, text.length / charsPerSec);
  }, [fallbackSpeech?.text]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    lastFrameRef.current = null;
    if (audioRef.current) {
      audioRef.current.loop = false;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [audioUrl, fallbackSpeech?.text]);

  useEffect(() => {
    if (isFallback && typeof fallbackSpeech?.muted === 'boolean') {
      setMuted(fallbackSpeech.muted);
    }
  }, [isFallback, fallbackSpeech?.muted]);

  useEffect(() => {
    if (!isFallback || !fallbackSpeech) return;

    const status = fallbackSpeech.status;

    if (status === 'stopped') {
      setIsPlaying(false);
      setCurrentTime(0);
      lastFrameRef.current = null;
      return;
    }

    if (status === 'paused') {
      setIsPlaying(false);
      lastFrameRef.current = null;
      return;
    }

    setIsPlaying(true);

    const tick = (now) => {
      if (lastFrameRef.current !== null) {
        const dt = (now - lastFrameRef.current) / 1000;
        setCurrentTime((prev) => {
          const next = prev + dt * playbackRate;
          if (estimatedDuration > 0 && next >= estimatedDuration) {
            setIsPlaying(false);
            return estimatedDuration;
          }
          return next;
        });
      }
      lastFrameRef.current = now;
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = null;
    };
  }, [isFallback, fallbackSpeech, estimatedDuration, playbackRate]);

  if (!audioUrl && !fallbackSpeech) return null;

  const totalTime = isFallback ? estimatedDuration : duration;
  const progressPct = totalTime > 0 ? Math.min(100, (currentTime / totalTime) * 100) : 0;
  const filename = `speech.${format || 'mp3'}`;

  const handleTogglePlay = () => {
    if (isFallback) {
      if (fallbackSpeech.status === 'playing') {
        onFallbackPause?.();
      } else {
        onFallbackPlayOrResume?.();
      }
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    el.loop = false;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const handleSeek = (e) => {
    const next = Number(e.target.value);
    setCurrentTime(next);
    if (!isFallback && audioRef.current) {
      audioRef.current.currentTime = next;
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (audioRef.current) {
      audioRef.current.muted = nextMuted;
    }
    if (isFallback) {
      onFallbackMuteChange?.(nextMuted);
    }
  };

  const handleVolumeChange = (e) => {
    const next = Number(e.target.value);
    setVolume(next);
    const nextMuted = next === 0;
    setMuted(nextMuted);
    if (audioRef.current) {
      audioRef.current.volume = next;
      audioRef.current.muted = nextMuted;
    }
    if (isFallback) {
      onFallbackMuteChange?.(nextMuted);
    }
  };

  const handleCycleSpeed = () => {
    const speeds = [0.85, 1, 1.15, 1.35];
    const next = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
    setPlaybackRate(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  const handleDownload = async () => {
    if (!audioUrl) return;
    try {
      const res = await fetch(audioUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
    } catch {
      const a = document.createElement('a');
      a.href = audioUrl;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  return (
    <div className="space-y-2 transition-opacity duration-300">
      {!isFallback && (
        <audio
          ref={audioRef}
          src={audioUrl}
          loop={false}
          preload="metadata"
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(0);
          }}
        />
      )}

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="flex flex-1 items-center rounded-xl border border-slate-700/70 bg-slate-950/90 shadow-lg overflow-hidden">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="flex h-11 w-12 shrink-0 items-center justify-center border-r border-slate-800 hover:bg-white/5 active:scale-95 transition-all"
          >
            {isPlaying ? (
              <span className="flex gap-1">
                <span className="h-3.5 w-1 rounded-full bg-slate-100" />
                <span className="h-3.5 w-1 rounded-full bg-slate-100" />
              </span>
            ) : (
              <span className="ml-0.5 border-y-[7px] border-y-transparent border-l-[12px] border-l-slate-100" />
            )}
          </button>

          <div className="flex flex-1 items-center gap-3 px-3.5">
            <span className="text-xs font-mono tabular-nums text-slate-300 whitespace-nowrap">
              {formatTime(currentTime)}
            </span>

            <div className="relative flex flex-1 items-center h-5">
              <div className="h-2 w-full rounded-full bg-slate-800/90 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 via-indigo-400 to-fuchsia-400 will-change-[width]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={totalTime || 1}
                step={0.05}
                value={Math.min(currentTime, totalTime || 1)}
                onChange={handleSeek}
                disabled={isFallback}
                aria-label="Seek audio"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
              />
            </div>

            <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
              {isFallback ? `~${formatTime(totalTime)}` : formatTime(totalTime)}
            </span>
          </div>

          {!isFallback && (
            <button
              type="button"
              onClick={handleCycleSpeed}
              title="Playback speed"
              className="h-11 px-2.5 border-l border-slate-800 text-xs font-medium text-slate-300 hover:bg-white/5 transition-colors"
            >
              {playbackRate}x
            </button>
          )}

          <div className="flex items-center border-l border-slate-800">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="flex h-11 w-11 shrink-0 items-center justify-center hover:bg-white/5 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-slate-200">
                {muted || volume === 0 ? (
                  <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z" />
                ) : (
                  <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" />
                )}
              </svg>
            </button>
            {!isFallback && (
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={handleVolumeChange}
                aria-label="Volume"
                className="hidden sm:block mr-3 w-14 accent-indigo-400 cursor-pointer"
              />
            )}
          </div>
        </div>

        {showDownload && (
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600/90 hover:bg-indigo-500 active:scale-[0.98] px-4 text-sm font-medium text-white shadow-md transition-all"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
              <path d="M12 3a1 1 0 0 1 1 1v9.59l2.3-2.3a1 1 0 1 1 1.4 1.42l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.42L11 13.59V4a1 1 0 0 1 1-1ZM5 19a1 1 0 0 1 1-1h12a1 1 0 1 1 0 2H6a1 1 0 0 1-1-1Z" />
            </svg>
            <span>Download {(format || 'MP3').toUpperCase()}</span>
          </button>
        )}

        {showFallbackRecord && (
          <button
            type="button"
            onClick={onFallbackDownload}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-600/90 hover:bg-amber-500 active:scale-[0.98] px-4 text-sm font-medium text-white shadow-md transition-all"
          >
            <span>{isRecording ? 'Stop & Save' : 'Record Tab Audio'}</span>
          </button>
        )}
      </div>

      <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
        <span>
          {isFallback
            ? `Browser voice fallback · ${fallbackSpeech.voiceLabel}`
            : `${provider} · ${filename}`}
        </span>
        {isFallback && (
          <button
            type="button"
            onClick={onFallbackStop}
            className="text-slate-300 hover:text-white transition-colors"
          >
            Stop speech
          </button>
        )}
      </div>
    </div>
  );
}