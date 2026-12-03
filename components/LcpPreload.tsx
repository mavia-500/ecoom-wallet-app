/** Starts the page LCP image(s) before other assets. No visual change. */
export default function LcpPreload({
  href,
  hrefs,
}: {
  href?: string | null;
  /** Extra LCP candidates (e.g. 2-col mobile first row). */
  hrefs?: Array<string | null | undefined>;
}) {
  const list = [href, ...(hrefs ?? [])].filter(
    (v, i, arr): v is string => Boolean(v) && arr.indexOf(v) === i,
  );

  if (!list.length) return null;

  return (
    <>
      {list.map((src) => (
        <link
          key={src}
          rel="preload"
          as="image"
          href={src}
          type="image/jpeg"
          fetchPriority="high"
        />
      ))}
    </>
  );
}
