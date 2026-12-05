/** The quiet links at the foot of a screen: the guide, the code, and how to chip in. */
import type { HostLinkTargets } from "../lib/api.js";
import { supportLabel } from "../lib/links.js";
import { PATHS } from "../lib/route.js";
import { Link } from "./Link.js";

export function HostLinks({
  links,
  showGuide = false,
}: {
  links: HostLinkTargets;
  /** For screens with no tab bar to reach the guide from. */
  showGuide?: boolean;
}) {
  return (
    <nav className="host-links" aria-label="About this copy of PrepUp">
      {showGuide && (
        <Link className="link-btn" to={PATHS.guide}>
          How it works
        </Link>
      )}
      <a className="link-btn" href={links.sourceUrl} target="_blank" rel="noreferrer">
        Source
      </a>
      {links.supportUrl && (
        <a className="link-btn" href={links.supportUrl} target="_blank" rel="noreferrer">
          {supportLabel(links.supportUrl)}
        </a>
      )}
    </nav>
  );
}
