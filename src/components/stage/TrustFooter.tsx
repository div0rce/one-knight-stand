import Link from "next/link";

export function TrustFooter() {
  return (
    <footer className="meta mt-14 text-center">
      <p>RUTGERS-ONLY ACCESS</p>
      <p className="mt-2">
        <Link href="/privacy" className="underline underline-offset-4">
          PRIVACY POLICY
        </Link>
      </p>
      <p className="mt-2 opacity-80">NOT AFFILIATED WITH RUTGERS UNIVERSITY</p>
    </footer>
  );
}
