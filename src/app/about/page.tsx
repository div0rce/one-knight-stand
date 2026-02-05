import Link from "next/link";

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-[var(--black-true)] px-6 pt-[86px] pb-20 text-[var(--white-primary)]">
      <div className="mx-auto w-full max-w-3xl border border-white/10 bg-[var(--black-soft)]/70 p-8">
        <div className="mt-4 flex min-w-max items-center justify-between gap-6 overflow-x-auto whitespace-nowrap sm:gap-8">
          <h1 className="headline whitespace-nowrap text-[clamp(1.35rem,3.2vw,2.25rem)]">
            WHOIS?
          </h1>
          <div className="flex shrink-0 items-center gap-2 whitespace-nowrap sm:gap-4">
            <Link
              href="/"
              className="inline-flex h-8 items-center rounded-full border border-white/15 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--white-muted)] transition hover:border-white/35 hover:text-[var(--white-primary)] sm:h-9 sm:px-4 sm:text-[11px]"
            >
              ← Back Home
            </Link>
            <Link
              href="/privacy"
              className="inline-flex h-8 items-center rounded-full border border-white/15 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--white-muted)] transition hover:border-white/35 hover:text-[var(--white-primary)] sm:h-9 sm:px-4 sm:text-[11px]"
            >
              Privacy
            </Link>
          </div>
        </div>
        <p className="instruction mt-6">Connect (if you care):</p>
        <div className="mt-2 flex items-center gap-2">
          <a
            href="https://www.linkedin.com/in/mn801"
            target="_blank"
            rel="noreferrer"
            aria-label="LinkedIn profile"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-[var(--white-primary)] transition hover:border-white/35 hover:text-[var(--scarlet-primary)]"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="h-5 w-5 fill-current"
            >
              <path d="M6.94 8.5a1.56 1.56 0 1 1 0-3.12 1.56 1.56 0 0 1 0 3.12ZM5.5 9.77h2.88V19H5.5V9.77Zm4.7 0h2.76v1.26h.04c.38-.73 1.33-1.5 2.74-1.5 2.93 0 3.47 1.93 3.47 4.44V19h-2.88v-4.42c0-1.05-.02-2.4-1.46-2.4-1.46 0-1.68 1.14-1.68 2.32V19H10.2V9.77Z" />
            </svg>
          </a>
          <a
            href="https://www.instagram.com/moustafanasr_/"
            target="_blank"
            rel="noreferrer"
            aria-label="Instagram profile"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-[var(--white-primary)] transition hover:border-white/35 hover:text-[var(--scarlet-primary)]"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="h-5 w-5 fill-current"
            >
              <path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm10.5 1.5a1 1 0 1 1-1 1 1 1 0 0 1 1-1ZM12 7a5 5 0 1 1-5 5 5 5 0 0 1 5-5Zm0 2a3 3 0 1 0 3 3 3 3 0 0 0-3-3Z" />
            </svg>
          </a>
        </div>
        <p className="instruction mt-6">
          One Knight Stand exists because, at some point, we all got tired of
          swiping through noise and wondering whether the next profile actually
          meant anything.
        </p>
        <p className="instruction mt-3">
          I built this because I wanted something that behaved like an event,
          not a feed. Rather, a single, intentional pairing with no endless scroll, no
          shimmering swipes, and no dopamine roulette.
        </p>
        <p className="instruction mt-3">
          In fact, Rumv (rumv.me) and I were chasing almost the same idea. They
          got to it first in the wild. Credit where it&apos;s due. Good on you for
          shipping that!
        </p>
        <p className="instruction mt-3">
          One Knight Stand is different in one way: it&apos;s a{" "}
          <strong>single run, singular pairing, then it&apos;s over</strong>. No
          profiles. No browsing. No second chances.
        </p>
        <p className="instruction mt-3">
          This was built as a personal project by a Rutgers student who quietly
          thought, &quot;Why hasn&apos;t anyone just done this, but cleanly?&quot;
        </p>
        <p className="instruction mt-3">
          If you&apos;re here, you probably already know what got you annoyed with
          the rest of the ecosystem. You&apos;re not wrong.
        </p>
        <p className="instruction mt-3">
          - Moustafa Nasr (RU HC; Class of &apos;27)
        </p>

      </div>
    </main>
  );
}
