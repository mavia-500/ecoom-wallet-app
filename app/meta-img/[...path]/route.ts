import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import sharp from "sharp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CACHE =
  "public, max-age=31536000, immutable";

function safeJoinPublic(...parts: string[]): string | null {
  const publicRoot = path.join(process.cwd(), "public");
  const resolved = path.resolve(publicRoot, ...parts);
  if (!resolved.startsWith(publicRoot + path.sep) && resolved !== publicRoot) {
    return null;
  }
  return resolved;
}

/**
 * Meta catalog requires JPEG/PNG. Serves JPEG for feed image URLs by converting
 * the matching WebP in public/ on the fly (no duplicated .jpg files on disk).
 *
 * Example: /meta-img/assets/bifold/foo.jpg  →  public/assets/bifold/foo.webp
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: parts } = await context.params;
  if (!parts?.length) {
    return new NextResponse("Not found", { status: 404 });
  }

  // Reject path traversal segments
  if (parts.some((p) => p === ".." || p === "." || p.includes("\0"))) {
    return new NextResponse("Not found", { status: 404 });
  }

  const rel = parts.join("/");
  const jpgRel = rel.replace(/\.webp$/i, ".jpg");
  const webpRel = jpgRel.replace(/\.jpg$/i, ".webp");

  const jpgPath = safeJoinPublic(...jpgRel.split("/"));
  const webpPath = safeJoinPublic(...webpRel.split("/"));
  if (!jpgPath || !webpPath) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    if (fs.existsSync(jpgPath)) {
      const buf = fs.readFileSync(jpgPath);
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": CACHE,
        },
      });
    }

    if (fs.existsSync(webpPath)) {
      const jpeg = await sharp(webpPath)
        .jpeg({ quality: 85, mozjpeg: true })
        .toBuffer();
      return new NextResponse(new Uint8Array(jpeg), {
        status: 200,
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": CACHE,
        },
      });
    }

    // Fallback: any other existing image under the same stem
    const pngPath = safeJoinPublic(
      ...jpgRel.replace(/\.jpg$/i, ".png").split("/"),
    );
    if (pngPath && fs.existsSync(pngPath)) {
      const jpeg = await sharp(pngPath)
        .jpeg({ quality: 85, mozjpeg: true })
        .toBuffer();
      return new NextResponse(new Uint8Array(jpeg), {
        status: 200,
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": CACHE,
        },
      });
    }

    return new NextResponse("Not found", { status: 404 });
  } catch (err) {
    console.error("[meta-img]", rel, err);
    return new NextResponse("Image error", { status: 500 });
  }
}
