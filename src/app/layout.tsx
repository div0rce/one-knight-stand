import type { Metadata } from "next";
import localFont from "next/font/local";
import Image from "next/image";
import Link from "next/link";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "One Knight Stand",
  description: "Rutgers-only OTP gated funnel.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <header className="fixed inset-x-0 top-0 z-[70]">
          <div className="flex h-14 w-full items-center justify-between gap-5 border-b border-white/10 bg-[var(--black-true)]/70 px-3 backdrop-blur-sm sm:px-6">
            <a
              href="/"
              aria-label="Back to home"
              className="flex min-w-0 items-center gap-2 pr-2 sm:gap-3"
            >
              <Image
                src="/knight-watermark.svg"
                alt=""
                aria-hidden="true"
                width={20}
                height={20}
                className="h-5 w-5 select-none object-contain"
                priority={false}
              />
              <p className="meta truncate text-[10px] sm:text-[11px]">
                ONEKNIGHTSTAND
              </p>
            </a>
            <div className="flex shrink-0 items-center gap-1.5 pl-2 sm:gap-2">
              <Link
                href="/about"
                className="inline-flex h-7 items-center rounded-full border border-white/15 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--white-muted)] transition hover:border-white/35 hover:text-[var(--white-primary)] sm:h-8 sm:px-4 sm:text-[11px]"
              >
                About
              </Link>
              <Link
                href="/privacy"
                className="inline-flex h-7 items-center rounded-full border border-white/15 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--white-muted)] transition hover:border-white/35 hover:text-[var(--white-primary)] sm:h-8 sm:px-4 sm:text-[11px]"
              >
                Privacy
              </Link>
            </div>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
