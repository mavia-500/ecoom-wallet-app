import { NextRequest, NextResponse } from "next/server";

/**
 * Always serve Meta feeds from App Router handlers so stale/locked
 * public/*.csv files cannot override the live catalog.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/hilyah-meta-feed.csv") {
    const url = request.nextUrl.clone();
    url.pathname = "/api/feeds/hilyah-meta";
    return NextResponse.rewrite(url);
  }

  if (pathname === "/meta-feed.csv") {
    const url = request.nextUrl.clone();
    url.pathname = "/api/feeds/meta";
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/hilyah-meta-feed.csv", "/meta-feed.csv"],
};
