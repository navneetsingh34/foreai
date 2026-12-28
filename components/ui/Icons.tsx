type P = { className?: string };
const base = (className?: string) => ({
  className: className ?? "h-4 w-4",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  viewBox: "0 0 24 24",
  "aria-hidden": true,
});

export const ArrowRight = ({ className }: P) => (
  <svg {...base(className)}><path d="M4 12h15M13 6l6 6-6 6" /></svg>
);
export const ArrowUpRight = ({ className }: P) => (
  <svg {...base(className)}><path d="M7 17 17 7M8 7h9v9" /></svg>
);
export const Sparkle = ({ className }: P) => (
  <svg {...base(className)}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></svg>
);
export const Send = ({ className }: P) => (
  <svg {...base(className)}><path d="M4 12 20 4l-6 16-2.5-6.5L4 12Z" /></svg>
);
export const FileDoc = ({ className }: P) => (
  <svg {...base(className)}><path d="M14 3H6v18h12V7l-4-4Z" /><path d="M14 3v4h4M9 13h6M9 17h4" /></svg>
);
export const Eye = ({ className }: P) => (
  <svg {...base(className)}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
);
export const Download = ({ className }: P) => (
  <svg {...base(className)}><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
);
export const Plus = ({ className }: P) => (
  <svg {...base(className)}><path d="M12 5v14M5 12h14" /></svg>
);
export const ChevronDown = ({ className }: P) => (
  <svg {...base(className)}><path d="m6 9 6 6 6-6" /></svg>
);
export const Menu = ({ className }: P) => (
  <svg {...base(className)}><path d="M3 7h18M3 12h18M3 17h18" /></svg>
);
export const Logout = ({ className }: P) => (
  <svg {...base(className)}><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11" /></svg>
);
export const Search = ({ className }: P) => (
  <svg {...base(className)}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
);
export const Bookmark = ({ className, filled }: P & { filled?: boolean }) => (
  <svg {...base(className)} fill={filled ? "currentColor" : "none"}><path d="M6 3.5h12V21l-6-4.5L6 21V3.5Z" /></svg>
);
export const Folder = ({ className }: P) => (
  <svg {...base(className)}><path d="M3 6h6l2 2.5h10V19H3V6Z" /></svg>
);
