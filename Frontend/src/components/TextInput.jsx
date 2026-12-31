import { useRef } from 'react';

const ACCEPTED_EXTENSIONS = '.txt,.pdf,.docx,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export default function TextInput({
  text,
  setText,
  maxLength,
  onFileUpload,
  uploadingFile = false,
  uploadedFileName = '',
}) {
  const fileInputRef = useRef(null);
  const charCount = text.length;
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const isNearLimit = charCount > maxLength * 0.9;

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !onFileUpload) return;
    await onFileUpload(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="tts-text" className="text-sm font-medium text-slate-300">
          Enter or paste text
        </label>
        <div className="flex items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_EXTENSIONS}
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploadingFile}
            onClick={() => fileInputRef.current?.click()}
            className="rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 disabled:opacity-50 px-3 py-1 text-xs font-medium text-slate-200 transition-colors"
          >
            {uploadingFile ? 'Extracting...' : 'Upload TXT / PDF / DOCX'}
          </button>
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
      </div>

      <textarea
        id="tts-text"
        rows={6}
        maxLength={maxLength}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type, paste, or upload a TXT, PDF, or DOCX file..."
        className="w-full rounded-xl bg-slate-900 border border-slate-700 p-4 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>
          {wordCount} {wordCount === 1 ? 'word' : 'words'}
          {uploadedFileName ? ` · Loaded: ${uploadedFileName}` : ''}
        </span>
        <span className={isNearLimit ? 'text-amber-400 font-medium' : ''}>
          {charCount} / {maxLength} characters
        </span>
      </div>
    </div>
  );
}