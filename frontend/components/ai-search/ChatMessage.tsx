import { Sparkle } from "../ui/Icons";

export function UserMessage({ children, time }: { children: React.ReactNode; time: string }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] md:max-w-[70%]">
        <p className="label mb-2 text-right text-[10px] text-muted">You · {time}</p>
        <div className="bg-ink px-5 py-4 text-[15px] leading-relaxed text-cream">{children}</div>
      </div>
    </div>
  );
}

export function AIMessage({
  children,
  time,
}: {
  children: React.ReactNode;
  time: string;
}) {
  return (
    <div className="flex gap-3 md:gap-5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-ink bg-cream text-terracotta">
        <Sparkle className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="label mb-2 text-[10px] text-muted">FOREAI · {time}</p>
        {children}
      </div>
    </div>
  );
}
