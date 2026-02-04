import Link from "next/link";

export const metadata = {
  title: "Privacy",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-6 py-20">
      <p className="meta">Privacy</p>
      <h1 className="headline mt-4 text-4xl">PRIVACY POLICY</h1>

      <section className="mt-10 space-y-6 rounded-2xl border border-white/10 bg-[var(--black-soft)]/80 p-6">
        <div>
          <h2 className="headline text-xl">WHAT WE COLLECT</h2>
          <p className="instruction mt-2">ScarletMail address, survey responses, confirmation intent, and match-run audit events.</p>
        </div>
        <div>
          <h2 className="headline text-xl">WHAT WE DO NOT COLLECT</h2>
          <p className="instruction mt-2">No direct messages, no profile browsing history, no third-party ad identifiers.</p>
        </div>
        <div>
          <h2 className="headline text-xl">RETENTION</h2>
          <p className="instruction mt-2">Data is retained only for event operations, safety review, and post-run integrity checks.</p>
        </div>
        <div>
          <h2 className="headline text-xl">CONTACT</h2>
          <p className="instruction mt-2">mn801@scarletmail.rutgers.edu</p>
        </div>
      </section>

      <p className="meta mt-8">NOT AFFILIATED WITH RUTGERS UNIVERSITY</p>
      <Link href="/" className="instruction mt-4 inline-block underline underline-offset-4">
        Return
      </Link>
    </main>
  );
}
