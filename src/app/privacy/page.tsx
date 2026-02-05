import Link from "next/link";

export const metadata = {
  title: "Privacy",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-6 py-20">
      <div className="mt-4 flex min-w-max items-center justify-between gap-6 overflow-x-auto whitespace-nowrap sm:gap-8">
        <h1 className="headline whitespace-nowrap text-[clamp(1.35rem,3.4vw,2.25rem)]">
          PRIVACY POLICY
        </h1>
        <Link
          href="/"
          className="inline-flex h-8 shrink-0 items-center rounded-full border border-white/15 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--white-muted)] transition hover:border-white/35 hover:text-[var(--white-primary)] sm:h-9 sm:px-4 sm:text-[11px]"
        >
          ← Back Home
        </Link>
      </div>
      <p className="instruction mt-4">Last Updated: February 5, 2026</p>
      <p className="instruction mt-4">
        This Privacy Policy describes how One Knight Stand (&quot;we&quot;,
        &quot;our&quot;, &quot;us&quot;) collects, uses, discloses, and protects
        your information when you interact with our service, including our
        landing page, match runs, surveys, and related features (collectively,
        the &quot;Service&quot;). By using the Service, you consent to the terms
        of this Privacy Policy.
      </p>

      <section className="mt-10 space-y-6 rounded-2xl border border-white/10 bg-[var(--black-soft)]/80 p-6">
        <div>
          <h2 className="headline text-xl">1. INFORMATION WE COLLECT</h2>
          <div className="instruction mt-3 space-y-3">
            <p>a. Email Identifier</p>
            <p className="pl-4">• Your Rutgers ScarletMail address used for verification and unique identification within the Service.</p>
            <p>b. Survey Responses</p>
            <p className="pl-4">• Answers you provide in connection with the match run process.</p>
            <p>c. Match-Run Event Data</p>
            <p className="pl-4">• Time-stamped audit events and confirmation intent that are necessary for pairing, sequencing, and quality review of the match run.</p>
          </div>
        </div>

        <div>
          <h2 className="headline text-xl">2. USE OF INFORMATION</h2>
          <div className="instruction mt-3 space-y-1">
            <p>a. To verify your eligibility to participate in match runs.</p>
            <p>b. To execute, evaluate, and manage your match run.</p>
            <p>c. To ensure the integrity and safety of Service operations.</p>
            <p>d. To perform internal analytics related to system health and usage.</p>
          </div>
        </div>

        <div>
          <h2 className="headline text-xl">3. INFORMATION WE DO NOT COLLECT</h2>
          <div className="instruction mt-3 space-y-1">
            <p>a. Private messages, communications, or messaging history between users.</p>
            <p>b. Profile browsing history or preference data unrelated to match runs.</p>
            <p>c. Third-party advertising identifiers, analytics identifiers, or social media account data.</p>
            <p>d. Geolocation data beyond that minimally required for service integrity.</p>
          </div>
        </div>

        <div>
          <h2 className="headline text-xl">4. DATA RETENTION AND DELETION</h2>
          <div className="instruction mt-3 space-y-2">
            <p>a. Match-Run Data Retention</p>
            <p className="pl-4">Collected data is retained only for the duration necessary to operate the Service, conduct safety reviews, and maintain post-run integrity checks.</p>
            <p>b. Deletion Policy</p>
            <p className="pl-4">After completion of the final match reveal and any internal review processes, all personal data collected in connection with your match run is deleted from our active systems.</p>
          </div>
        </div>

        <div>
          <h2 className="headline text-xl">5. DATA SECURITY</h2>
          <p className="instruction mt-3">
            We employ administrative, technical, and physical safeguards
            designed to protect information against unauthorized access,
            disclosure, alteration, or destruction. While no security measure is
            perfect, we take reasonable steps to secure your data consistent
            with industry practice.
          </p>
        </div>

        <div>
          <h2 className="headline text-xl">6. DISCLOSURE OF INFORMATION</h2>
          <p className="instruction mt-3">
            We do not sell, rent, or share your personal information with third
            parties except to facilitate Service operations, comply with legal
            obligations, enforce agreements, or protect rights, property, or
            safety.
          </p>
        </div>

        <div>
          <h2 className="headline text-xl">7. USERS UNDER 18</h2>
          <p className="instruction mt-3">
            The Service is intended for individuals who are currently enrolled
            Rutgers students. Persons under the age of 18 are not eligible to
            use the Service.
          </p>
        </div>

        <div>
          <h2 className="headline text-xl">8. CONTACT AND QUESTIONS</h2>
          <p className="instruction mt-3">
            If you have any questions about this Privacy Policy or our data
            practices, you may contact us at:
          </p>
          <p className="instruction mt-2">mn801@scarletmail.rutgers.edu</p>
        </div>

        <div>
          <h2 className="headline text-xl">9. AFFILIATION DISCLAIMER</h2>
          <p className="instruction mt-3">
            One Knight Stand is not affiliated with or endorsed by Rutgers
            University. Rutgers is a trademark of Rutgers, The State University
            of New Jersey.
          </p>
        </div>

        <div>
          <h2 className="headline text-xl">10. CHANGES TO THIS POLICY</h2>
          <p className="instruction mt-3">
            We may update this Privacy Policy from time to time. If material
            changes are made, we will provide notice via the Service by updating
            this page.
          </p>
        </div>
      </section>

    </main>
  );
}
