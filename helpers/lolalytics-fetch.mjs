// Cached, throttled fetching of lolalytics pages, shared by gen-matchup-starts.mjs and
// gen-matchup-data.mjs. Unofficial pages: report-only helpers, never in CI, never at
// runtime in the app. Pages are cached gzipped under .scratch/starts/cache/<window>/
// (Emerald+, the original layout) or .scratch/starts/cache/<window>/<tier>/ (other tiers).
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

export const LANE = { Top: "top", Jungle: "jungle", Mid: "middle", Bot: "bottom", Support: "support" };
const SLUG = { MonkeyKing: "wukong" };
export const slug = (dd) => SLUG[dd] || dd.toLowerCase();
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

export const rolePageUrl = (dd, role, tier, window) =>
  `https://lolalytics.com/lol/${slug(dd)}/build/?lane=${LANE[role]}&tier=${tier}&patch=${window}`;
export const vsPageUrl = (dd, role, foeDd, tier, window) =>
  `https://lolalytics.com/lol/${slug(dd)}/vs/${slug(foeDd)}/build/?lane=${LANE[role]}&vslane=${LANE[role]}&tier=${tier}&patch=${window}`;

/** Where a page is cached. Emerald+ keeps the original layout so old downloads are reused. */
export const cacheFile = (root, window, tier, kind, key) =>
  tier === "emerald_plus"
    ? path.join(root, window, kind, `${key}.html.gz`)
    : path.join(root, window, tier, kind, `${key}.html.gz`);

export const fetchStats = { cached: 0, fetched: 0, failed: 0 };
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const isFresh = (file, maxAgeDays) =>
  fs.existsSync(file) && (Date.now() - fs.statSync(file).mtimeMs) / 864e5 <= maxAgeDays;

/**
 * Can the page's extract (.matchup.json) stand in for it? Its age is the page's download
 * date, not the extract's own: an offline run rewrites extracts from old pages.
 */
export const extractUsable = (gz, ex, { maxAgeDays = 7, offline = false } = {}) =>
  fs.existsSync(ex) && (offline || isFresh(gz, maxAgeDays));

/**
 * The page's raw HTML: from the gzip cache when fresh (or whenever offline), else downloaded
 * with back-off on 429/5xx. validate(html) rejects a page that did not parse (retried).
 */
export async function fetchPage(url, file, { maxAgeDays = 7, offline = false, validate = () => true } = {}) {
  if (isFresh(file, maxAgeDays) || (offline && fs.existsSync(file))) {
    const html = zlib.gunzipSync(fs.readFileSync(file)).toString("utf8");
    if (validate(html)) { fetchStats.cached++; return html; }
  }
  if (offline) { fetchStats.failed++; return null; }
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { headers: { "user-agent": UA } });
      if (res.status === 429 || res.status >= 500) { await sleep(15000 * (attempt + 1)); continue; }
      if (!res.ok) break;
      const html = await res.text();
      if (!validate(html)) { await sleep(2000); continue; }
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, zlib.gzipSync(html));
      fetchStats.fetched++;
      return html;
    } catch { await sleep(3000); }
  }
  fetchStats.failed++;
  return null;
}

/** Runs jobs three at a time with a pause after any round that downloaded something. */
export async function throttled(jobs, fn, label) {
  const out = new Array(jobs.length);
  for (let i = 0; i < jobs.length; i += 3) {
    const before = fetchStats.fetched;
    await Promise.all(jobs.slice(i, i + 3).map(async (j, k) => { out[i + k] = await fn(j); }));
    if (fetchStats.fetched > before) await sleep(600);
    if ((i / 3) % 40 === 0) console.error(`${label} ${Math.min(i + 3, jobs.length)}/${jobs.length}`);
  }
  return out;
}
