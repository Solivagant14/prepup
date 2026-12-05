import { onHero, shortLevel, type Summary, type Tab } from "../lib/deck.js";

/**
 * Progress at a glance: the share at Confident or better and how the deck
 * splits across levels, then the two counts worth acting on. A count is a
 * button that shows those cards.
 */
export function Tracker({ summary, onPick }: { summary: Summary; onPick: (tab: Tab) => void }) {
  const label = summary.byLevel.map((l) => `${l.name} ${l.count}`).join(", ");
  return (
    <section className="progress" aria-label="Progress">
      <div className="hero">
        <div className="hero-top">
          <span className="hero-big num">{summary.confidentPct}%</span>
          <span className="hero-label">
            confident or better · {summary.confident} of {summary.total}
          </span>
        </div>
        <div className="levels-bar" role="img" aria-label={label}>
          {summary.byLevel
            .filter((l) => l.count > 0)
            .map((l) => (
              <span key={l.name} style={{ flex: `${l.count} 1 0`, background: onHero(l.color) }} />
            ))}
        </div>
        <div className="levels-legend">
          {summary.byLevel.map((l) => (
            <span key={l.name}>
              <span className="swatch" style={{ background: onHero(l.color) }} />
              {shortLevel(l.name)} <span className="num">{l.count}</span>
            </span>
          ))}
        </div>
      </div>
      <button type="button" className="stat" onClick={() => onPick("prep")}>
        <span className="stat-num num">{summary.prep}</span>
        <span className="stat-label">To prep now</span>
        <span className="stat-hint">Weakest and untested topics</span>
      </button>
      <button type="button" className="stat stat-fade" onClick={() => onPick("fading_week")}>
        <span className="stat-num num">{summary.fadingWeek}</span>
        <span className="stat-label">Fade this week</span>
        <span className="stat-hint">Get tested to keep the level</span>
      </button>
    </section>
  );
}
