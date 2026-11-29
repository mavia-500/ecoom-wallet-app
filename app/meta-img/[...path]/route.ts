import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CACHE = "public, max-age=31536000, immutable";

function safeJoinPublic(...parts: string[]): string | null {
  const publicRoot = path.join(process.cwd(), "public");
  const resolved = path.resolve(publicRoot, ...parts);
  if (!resolved.startsWith(publicRoot + path.sep) && resolved !== publicRoot) {
    return null;
  }
  return resolved;
}

/**
 * Meta catalog requires JPEG/PNG. Serves the matching file from public/.
 *
 * Example: /meta-img/assets/bifold/foo.jpg  →  public/assets/bifold/foo.jpg
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: parts } = await context.params;
  if (!parts?.length) {
    return new NextResponse("Not found", { status: 404 });
  }

  if (parts.some((p) => p === ".." || p === "." || p.includes("\0"))) {
    return new NextResponse("Not found", { status: 404 });
  }

  const rel = parts.join("/");
  const lower = rel.toLowerCase();
  const stem = rel.replace(/\.(jpe?g|png|webp)$/i, "");

  const candidates: { filePath: string | null; type: string }[] = [
    {
      filePath: safeJoinPublic(...`${stem}.jpg`.split("/")),
      type: "image/jpeg",
    },
    {
      filePath: safeJoinPublic(...`${stem}.jpeg`.split("/")),
      type: "image/jpeg",
    },
    {
      filePath: safeJoinPublic(...`${stem}.png`.split("/")),
      type: "image/png",
    },
  ];

  // If request already has an extension, try that path first
  if (/\.(jpe?g|png)$/i.test(lower)) {
    candidates.unshift({
      filePath: safeJoinPublic(...rel.split("/")),
      type: lower.endsWith(".png") ? "image/png" : "image/jpeg",
    });
  }

  try {
    for (const { filePath, type } of candidates) {
      if (filePath && fs.existsSync(filePath)) {
        const buf = fs.readFileSync(filePath);
        return new NextResponse(buf, {
          status: 200,
          headers: {
            "Content-Type": type,
            "Cache-Control": CACHE,
          },
        });
      }
    }

    return new NextResponse("Not found", { status: 404 });
  } catch (err) {
    console.error("[meta-img]", rel, err);
    return new NextResponse("Image error", { status: 500 });
  }
}
