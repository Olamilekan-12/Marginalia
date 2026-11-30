import { NextResponse, type NextRequest } from "next/server";
import { safeBack } from "@/lib/auth/credentials";
import { serverDb } from "@/lib/db/server";

/** Where the confirmation email lands: trade the one-time code for a session, then go to the desk. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  if (code) {
    const { error } = await (await serverDb()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${safeBack(searchParams.get("back"))}`);
  }
  return NextResponse.redirect(`${origin}/sign-in?link=expired`);
}
