export default function VoiceSelector({ voices, selectedVoice, onChange }) {
  return (
    <div className="space-y-2">
      <label htmlFor="voice-select" className="block text-sm font-medium text-slate-300">
        Voice
      </label>
      <select
        id="voice-select"
        value={selectedVoice}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        {voices.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name} — {v.accent}, {v.style}
          </option>
        ))}
      </select>
    </div>
  );
}
