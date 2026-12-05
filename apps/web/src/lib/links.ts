/** How the footer names the host's support link. */
export function supportLabel(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host === "buymeacoffee.com") return "Buy me a coffee";
    if (host === "github.com") return "Sponsor on GitHub";
    if (host === "ko-fi.com") return "Support on Ko-fi";
  } catch {
    // Not a URL we can read: fall through to the plain label.
  }
  return "Support this host";
}
