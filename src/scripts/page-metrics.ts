/**
 * What this visit actually cost: the bytes of the page's HTML, CSS and JS as they came over the
 * wire, and how long the server took to answer. Read from the browser's own timing entries, so
 * the numbers are this visitor's, not an average.
 */

type NavigationEntry = Pick<
  PerformanceNavigationTiming,
  "encodedBodySize" | "requestStart" | "responseStart" | "fetchStart"
> & { serverTiming?: ReadonlyArray<Pick<PerformanceServerTiming, "name" | "description">> };
type ResourceEntry = Pick<PerformanceResourceTiming, "name" | "initiatorType" | "encodedBodySize">;

export type PageMetrics = {
  /** Compressed bytes, as sent. */
  html: number;
  css: number;
  js: number;
  /** Milliseconds between asking for the page and its first byte. */
  response: number;
  /** Where the edge server that answered is, when the host says so. */
  edge?: string;
};

/**
 * The edge location, which only the server knows. It reads a Server-Timing entry named "edge" from
 * the page's own response, e.g. `Server-Timing: edge;desc="Amsterdam"`. Known as soon as the
 * response headers are in, so before the sizes are.
 */
export function edgeLocation(navigation: NavigationEntry) {
  return navigation.serverTiming?.find((entry) => entry.name === "edge")?.description || undefined;
}

const path = (url: string) => url.split(/[?#]/)[0];
const isStyle = (entry: ResourceEntry) => path(entry.name).endsWith(".css");
const isScript = (entry: ResourceEntry) =>
  entry.initiatorType === "script" || /\.m?js$/.test(path(entry.name));
const sum = (entries: ResourceEntry[]) =>
  entries.reduce((total, entry) => total + entry.encodedBodySize, 0);

/**
 * The edge location from Bunny's own `Server` response header, which has the form
 * `BunnyCDN-{PoP code}-{server id}`. Returns the PoP code, or nothing for any other server.
 */
export function edgeFromServerHeader(server: string | null) {
  return server?.match(/^BunnyCDN-([A-Za-z0-9]+)-/)?.[1]?.toUpperCase();
}

/**
 * Safari reports no size for a stylesheet or script it took from its cache, which would read as
 * 0 kB. For each of those, `contentLength` asks what the server said its length is.
 */
export async function withSizes<Entry extends ResourceEntry>(
  resources: Entry[],
  contentLength: (url: string) => Promise<number>,
): Promise<ResourceEntry[]> {
  return Promise.all(
    resources.map(async (entry) =>
      entry.encodedBodySize > 0 || !(isStyle(entry) || isScript(entry))
        ? entry
        : {
            name: entry.name,
            initiatorType: entry.initiatorType,
            encodedBodySize: await contentLength(entry.name),
          },
    ),
  );
}

export function measurePage(navigation: NavigationEntry, resources: ResourceEntry[]): PageMetrics {
  // A page from the HTTP cache was never requested; the wait then counts from the fetch.
  const asked = navigation.requestStart || navigation.fetchStart;
  return {
    html: navigation.encodedBodySize,
    css: sum(resources.filter(isStyle)),
    js: sum(resources.filter((entry) => !isStyle(entry) && isScript(entry))),
    response: Math.max(0, navigation.responseStart - asked),
    edge: edgeLocation(navigation),
  };
}

/** A byte count in the page's language: kilobytes, or megabytes from a million bytes up. */
export function formatBytes(bytes: number, locale: string) {
  const megabytes = bytes >= 1_000_000;
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: megabytes ? "megabyte" : "kilobyte",
    maximumFractionDigits: 1,
  }).format(bytes / (megabytes ? 1_000_000 : 1000));
}
