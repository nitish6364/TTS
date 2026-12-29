export default function TextInput({ text, setText, maxLength }) {
  const charCount = text.length;
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const isNearLimit = charCount > maxLength * 0.9;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label htmlFor="tts-text" className="text-sm font-medium text-slate-300">
          Enter or paste text
        </label>
        {text && (
          <button
            type="button"
            onClick={() => setText('')}
            className="text-xs text-slate-400 hover:text-rose-400 transition-colors"
          >
            Clear text
          </button>
        )}
      </div>

      <textarea
        id="tts-text"
        rows={6}
        maxLength={maxLength}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type or paste the text you want to convert into natural-sounding speech..."
        className="w-full rounded-xl bg-slate-900 border border-slate-700 p-4 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
      />

      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
        <span className={isNearLimit ? 'text-amber-400 font-medium' : ''}>
          {charCount} / {maxLength} characters
        </span>
      </div>
    </div>
  );
}
