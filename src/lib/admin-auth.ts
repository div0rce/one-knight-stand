import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { getMatchAdminToken } from "@/lib/match-run";
import { adminUsers } from "@/lib/schema";
import { readSessionCookie } from "@/lib/session";

export type AdminRole = "admin" | "operator" | "auditor";

export type AdminPrincipal = {
  email: string;
  role: AdminRole;
  source: "session" | "legacy-token";
  sessionFresh: boolean;
};

const DEFAULT_ADMIN_SESSION_MAX_AGE_SECONDS = 30 * 60;

function getMaxAdminSessionAgeSeconds() {
  const raw = process.env.ADMIN_SESSION_MAX_AGE_SECONDS;
  if (!raw) return DEFAULT_ADMIN_SESSION_MAX_AGE_SECONDS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_ADMIN_SESSION_MAX_AGE_SECONDS;
  }
  return Math.floor(parsed);
}

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

function forbidden() {
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function requireAdminPrincipal(
  request: NextRequest,
  allowedRoles: AdminRole[],
) {
  const session = readSessionCookie(request);

  if (session) {
    const maxAgeSeconds = getMaxAdminSessionAgeSeconds();
    const nowSeconds = Math.floor(Date.now() / 1000);
    const sessionAgeSeconds = nowSeconds - session.iat;
    if (sessionAgeSeconds > maxAgeSeconds) {
      return {
        response: NextResponse.json(
          { error: "Re-authentication required" },
          { status: 401 },
        ),
      };
    }

    const membership = await db
      .select({
        role: adminUsers.role,
      })
      .from(adminUsers)
      .where(
        and(eq(adminUsers.email, session.email), eq(adminUsers.isActive, true)),
      )
      .get();

    if (membership) {
      const role = membership.role as AdminRole;
      if (!allowedRoles.includes(role)) {
        return { response: forbidden() };
      }
      return {
        principal: {
          email: session.email,
          role,
          source: "session" as const,
          sessionFresh: true,
        },
      };
    }
  }

  const configuredToken = getMatchAdminToken();
  const providedToken = request.headers.get("x-admin-token");
  if (configuredToken && providedToken && providedToken === configuredToken) {
    return {
      principal: {
        email: "legacy-token",
        role: "admin" as const,
        source: "legacy-token" as const,
        sessionFresh: false,
      },
    };
  }

  if (session) {
    return { response: forbidden() };
  }

  return { response: unauthorized() };
}
