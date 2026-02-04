import type { ButtonHTMLAttributes } from "react";

type StageActionProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
  label: string;
};

export function StageAction({ label, type = "button", ...props }: StageActionProps) {
  return (
    <button
      type={type}
      className="mt-10 w-full max-w-sm rounded-full bg-[var(--scarlet-primary)] px-6 py-3 text-sm font-semibold uppercase tracking-[0.24em] text-[var(--white-primary)] transition hover:bg-[var(--scarlet-dim)] disabled:cursor-not-allowed disabled:opacity-50"
      {...props}
    >
      {label}
    </button>
  );
}
