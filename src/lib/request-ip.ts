import type { NextRequest } from "next/server";

function shouldTrustProxy() {
  return process.env.VERCEL === "1" || process.env.TRUST_PROXY === "1";
}

export function getRequestIp(request: NextRequest) {
  if (shouldTrustProxy()) {
    const forwardedFor = request.headers.get("x-forwarded-for");
    if (forwardedFor) {
      const first = forwardedFor.split(",")[0]?.trim();
      if (first) return first;
    }
  }

  return request.ip ?? null;
}
