import { NextResponse, type NextRequest } from "next/server";
import { resolveMarkdownForPath, wantsMarkdownResponse } from "@/lib/seo/site";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (request.method === "GET" && wantsMarkdownResponse(request.headers.get("accept"))) {
    const { status, body } = resolveMarkdownForPath(pathname);
    return new NextResponse(body, {
      status,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        Vary: "Accept",
        "X-Robots-Tag": status === 404 ? "noindex, nofollow" : "index, follow",
      },
    });
  }

  const response = NextResponse.next();
  const existingVary = response.headers.get("Vary");
  if (!existingVary) {
    response.headers.set("Vary", "Accept");
  } else if (!existingVary.toLowerCase().includes("accept")) {
    response.headers.set("Vary", `${existingVary}, Accept`);
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon\\.ico|icon\\.png|opengraph-image|sitemap\\.xml|robots\\.txt|manifest\\.webmanifest|llms\\.txt|llms-full\\.txt|sw\\.js|.*\\.(?:png|jpg|jpeg|webp|svg|ico|css|js|txt|xml|json|woff|woff2|wav|mp3)$).*)",
  ],
};
