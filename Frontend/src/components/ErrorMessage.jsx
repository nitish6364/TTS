export default function ErrorMessage({ message }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200"
    >
      <strong className="font-semibold">Error: </strong>
      {message}
    </div>
  );
}
