// The tier list (public/tiers.json on frge-gg), read live so a new list needs no release.
// There is none until we have our own numbers: null hides the page, and only a list made
// from Riot's API counts.
const REMOTE = "https://raw.githubusercontent.com/Smiggul/pantheon-guide/frge-gg/public/tiers.json";

export async function loadTiers(fetchImpl = globalThis.fetch) {
  try {
    const res = await fetchImpl(REMOTE, { cache: "no-store" });
    if (!res?.ok) return null;
    const data = await res.json();
    return data?.source === "Riot API" && data.brackets ? data : null;
  } catch {
    return null;
  }
}
