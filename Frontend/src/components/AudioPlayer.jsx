export default function AudioPlayer({ audioUrl, format, provider }) {
  if (!audioUrl) return null;

  return (
    <div className="rounded-xl bg-slate-900/90 border border-slate-700 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-emerald-400">
          Audio Generated Successfully
        </span>
        <span className="text-xs uppercase tracking-wider px-2 py-0.5 rounded bg-slate-800 text-slate-300">
          {format} · {provider}
        </span>
      </div>

      <audio controls src={audioUrl} className="w-full" />

      <div className="flex justify-end">
        <a
          href={audioUrl}
          download={`speech.${format || 'wav'}`}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-sm font-medium text-white transition-colors"
        >
          Download Audio (.{format || 'wav'})
        </a>
      </div>
    </div>
  );
}
