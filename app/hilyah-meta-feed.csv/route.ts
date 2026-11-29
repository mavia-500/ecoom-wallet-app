import { buildMetaFeedCsv } from "@/lib/metaCatalog";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Live Meta product feed: https://www.hilyah.online/hilyah-meta-feed.csv */
export async function GET() {
  const csv = buildMetaFeedCsv();

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'inline; filename="hilyah-meta-feed.csv"',
      "Cache-Control": "public, max-age=300, s-maxage=300",
    },
  });
}
