import type { ReactNode } from "react";

type StageShellProps = {
  children: ReactNode;
};

export function StageShell({ children }: StageShellProps) {
  return (
    <section className="relative z-10 mx-auto flex min-h-screen w-full max-w-3xl flex-col items-center justify-center px-6 py-20 text-center">
      {children}
    </section>
  );
}
