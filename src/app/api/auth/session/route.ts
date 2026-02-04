import { NextRequest, NextResponse } from "next/server";
import { readSessionCookie } from "@/lib/session";

export async function GET(request: NextRequest) {
  try {
    const session = readSessionCookie(request);
    if (!session) {
      return NextResponse.json({ authenticated: false });
    }
    return NextResponse.json({ authenticated: true, email: session.email });
  } catch (error) {
    console.error("Session read failed:", error);
    return NextResponse.json({ authenticated: false });
  }
}
