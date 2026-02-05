import Link from "next/link";

export function TrustFooter() {
  return (
    <footer className="mt-[28px] mb-[28px] text-center text-[10px] uppercase tracking-[0.12em] text-[var(--white-muted)] opacity-60">
      <p>
        Rutgers email required · Data deleted after results · Not affiliated
        with Rutgers University
      </p>
      <p className="mt-2">
        <Link href="/privacy" className="underline underline-offset-4">
          Privacy policy
        </Link>
      </p>
    </footer>
  );
}
