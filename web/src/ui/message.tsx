type MessageProps = { action: string; onAction: () => void; children: string };

/** A short message with one thing to do about it, for as long as that is possible. */
export function Message({ action, onAction, children }: MessageProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-field bg-ink py-1 pr-1 pl-4 text-left font-semibold text-ground">
      <span className="line-clamp-2 min-w-0 wrap-anywhere">{children}</span>
      <button
        type="button"
        onClick={onAction}
        className="min-h-12 flex-none rounded-field px-3 font-extrabold text-deep-green underline underline-offset-4"
      >
        {action}
      </button>
    </div>
  );
}
