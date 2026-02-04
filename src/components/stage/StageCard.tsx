import type { ReactNode } from "react";

type StageCardProps = {
  children: ReactNode;
};

export function StageCard({ children }: StageCardProps) {
  return (
    <div className="mt-10 w-full rounded-2xl border border-white/10 bg-[var(--black-soft)]/80 p-6 text-left shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur">
      {children}
    </div>
  );
}
