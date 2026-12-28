const menus = [
  {
    id: "pricelist",
    label: "Pricelist",
    icon: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="8" cy="8" r="1.4" /></>,
  },
  {
    id: "cara-book",
    label: "Cara Book",
    icon: <path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11" />,
  },
  {
    id: "photo-gallery",
    label: "Galeri",
    icon: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M4 17l5-5 4 4 3-3 4 4" /></>,
  },
  {
    id: "rules",
    label: "Peraturan",
    icon: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v5.5M12 16.5v.01" /></>,
  },
] as const;

export type MenuId = (typeof menus)[number]["id"];

type TopTabsProps = {
  active: MenuId | null;
  actions: Record<MenuId, () => void>;
};

export default function TopTabs({ active, actions }: TopTabsProps) {
  return (
    <nav aria-label="Informasi booking" className="mt-3 grid grid-cols-4 gap-1.5">
      {menus.map(({ id, label, icon }) => (
        <button
          key={id}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={active === id}
          onClick={actions[id]}
          className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border py-2 text-[10px] font-semibold shadow-sm transition-colors min-[360px]:text-[11px] focus-visible:outline-2 focus-visible:outline-pink-700 ${
            id === "pricelist" || active === id
              ? "border-transparent bg-linear-to-br from-[#ff7ba5] to-[#f64f8b] text-white"
              : "border-pink-100 bg-white text-pink-700 hover:bg-pink-50"
          }`}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
            {icon}
          </svg>
          {label}
        </button>
      ))}
    </nav>
  );
}
