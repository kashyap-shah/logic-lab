export function DrawerClose({ onClose, label }: { onClose?: () => void; label: string }) {
  if (!onClose) return null;
  return (
    <button className="btn-ghost ml-auto flex h-8 w-8 items-center justify-center lg:hidden" onClick={onClose} aria-label={label}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <path d="M2 2l10 10M12 2L2 12" />
      </svg>
    </button>
  );
}
