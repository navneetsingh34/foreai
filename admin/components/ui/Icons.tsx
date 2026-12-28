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
export const FileDoc = ({ className }: P) => (
  <svg {...base(className)}><path d="M14 3H6v18h12V7l-4-4Z" /><path d="M14 3v4h4M9 13h6M9 17h4" /></svg>
);
export const Trash = ({ className }: P) => (
  <svg {...base(className)}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
);
export const Grid = ({ className }: P) => (
  <svg {...base(className)}><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" /></svg>
);
export const List = ({ className }: P) => (
  <svg {...base(className)}><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></svg>
);
export const Plus = ({ className }: P) => (
  <svg {...base(className)}><path d="M12 5v14M5 12h14" /></svg>
);
export const Mail = ({ className }: P) => (
  <svg {...base(className)}><path d="M3 5h18v14H3z" /><path d="m3 6 9 7 9-7" /></svg>
);
export const Cog = ({ className }: P) => (
  <svg {...base(className)}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></svg>
);
export const Search = ({ className }: P) => (
  <svg {...base(className)}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
);
export const ChevronDown = ({ className }: P) => (
  <svg {...base(className)}><path d="m6 9 6 6 6-6" /></svg>
);
export const Logout = ({ className }: P) => (
  <svg {...base(className)}><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11" /></svg>
);
export const Users = ({ className }: P) => (
  <svg {...base(className)}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.2.6 3.5 2.8 3.5 6" /></svg>
);
export const Tag = ({ className }: P) => (
  <svg {...base(className)}><path d="M3 12V4h8l10 10-8 8L3 12Z" /><path d="M7.5 8h.01" /></svg>
);
export const Gauge = ({ className }: P) => (
  <svg {...base(className)}><path d="M4 18a8 8 0 1 1 16 0" /><path d="m12 18 4-6" /><path d="M12 18h.01" /></svg>
);
export const User = ({ className }: P) => (
  <svg {...base(className)}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
);
