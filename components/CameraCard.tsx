import { cameraLabel, type CameraKey } from "@/components/booking-form";

export type CameraAvailability = "available" | "full";

type CameraCardProps = {
  camera: CameraKey;
  status: CameraAvailability;
  selected: boolean;
  onSelect: () => void;
};

function badgeStyle(status: CameraAvailability): string {
  if (status === "available") return "bg-emerald-100 text-emerald-700";
  return "bg-rose-100 text-rose-700";
}

function badgeLabel(status: CameraAvailability): string {
  if (status === "available") return "Available";
  return "Booked";
}

export default function CameraCard({ camera, status, selected, onSelect }: CameraCardProps) {
  const selectable = status !== "full";

  return (
    <button
      type="button"
      disabled={!selectable}
      onClick={selectable ? onSelect : undefined}
      aria-pressed={selected}
      className={`relative flex min-w-0 scroll-my-3 flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-3 transition-colors focus-visible:outline-pink-600 ${
        selected
          ? "border-pink-400 bg-pink-50 ring-1 ring-pink-300"
          : "border-pink-100 bg-white"
      } ${selectable ? "hover:border-pink-300" : "cursor-not-allowed opacity-70"}`}
    >
      {selected && (
        <span aria-hidden="true" className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-pink-600 text-[10px] font-bold text-white">
          ✓
        </span>
      )}
      <span className="max-w-full text-xs font-semibold text-zinc-800 [overflow-wrap:anywhere]">{cameraLabel(camera)}</span>
      <span className={`max-w-full rounded-full px-1.5 py-1 text-[10px] font-semibold ${badgeStyle(status)}`}>{badgeLabel(status)}</span>
    </button>
  );
}

