import { NextResponse, type NextRequest } from "next/server";

// Cheap first gate only: it checks that a session cookie exists. Every page and
// server action still validates the session against the database (requireRole).
const PUBLIC_PATHS = ["/login", "/forgot-password"];
const SESSION_COOKIE = "ldp_session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!process.env.DATABASE_URL) {
    return isPublic ? NextResponse.next() : NextResponse.redirect(new URL("/login", request.url));
  }
  if (!isPublic && !request.cookies.get(SESSION_COOKIE)?.value) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Everything except static assets and image optimisation
    "/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|brand/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
