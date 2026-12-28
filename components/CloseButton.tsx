type CloseButtonProps = {
  label: string;
  onClose: () => void;
  overlay?: boolean;
};

export default function CloseButton({ label, onClose, overlay }: CloseButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClose}
      className={`${overlay ? "absolute right-3 top-3 z-10" : ""} grid size-10 shrink-0 place-items-center rounded-full border border-pink-200 bg-white text-pink-700 shadow-sm transition-colors hover:bg-pink-50 focus-visible:outline-2 focus-visible:outline-pink-500`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <path d="m6 6 12 12M18 6 6 18" />
      </svg>
    </button>
  );
}
