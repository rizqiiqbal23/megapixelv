import { networks, type CarouselConfig } from "@/lib/carousel";

const icons = {
  Instagram: <><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6"/></>,
  TikTok: <path fill="currentColor" stroke="none" d="M14 2h3c.3 3 2 4.5 5 5v3.5c-2 0-3.5-.6-5-1.6V16a7 7 0 1 1-8-6.9v3.7A3.3 3.3 0 1 0 13.3 16V2Z"/>,
  WhatsApp: <><path d="M4 17a9.4 9.4 0 1 1 3 3l-5 1.5Z"/><path strokeWidth="2.8" d="M8.5 8.5q1 5 7 7M8.5 8l1 2m5 4.5 1.5 1"/></>,
};

export default function SocialFooter({ links }: Pick<CarouselConfig, "links">) {
  return (
    <footer aria-label="Media sosial" className="relative flex shrink-0 justify-center gap-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
      {networks.map(name => (
        <a key={name} aria-label={name} href={links[name]} aria-disabled={links[name] === "#"}
          onClick={e => { if (links[name] === "#") e.preventDefault(); }}
          target={links[name] === "#" ? undefined : "_blank"} rel="noopener noreferrer"
          className="grid size-10 place-items-center rounded-full border border-pink-100 bg-white text-pink-600 shadow-sm hover:bg-pink-50">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{icons[name]}</svg>
        </a>
      ))}
    </footer>
  );
}
