import type { TopicView } from "@prepup/contracts";
import { cardFlags, cardLook } from "../lib/deck.js";

const SEGMENTS = [1, 2, 3, 4, 5] as const;

export function TopicCard({ topic, onOpen, showDeck = false }: { topic: TopicView; onOpen: () => void; showDeck?: boolean }) {
  const look = cardLook(topic);
  const flags = cardFlags(topic);
  const fade = topic.daysUntilDrop === null ? "not fading" : `fades in ${topic.daysUntilDrop} days`;
  // Chips and meter take the card's own ink: dark on the light levels, white on the deep ones.
  const chip = look.lightText ? "rgba(255,255,255,0.16)" : "rgba(49,46,129,0.08)";
  const on = look.lightText ? "#FFFFFF" : "#312E81";
  const off = look.lightText ? "rgba(255,255,255,0.25)" : "rgba(49,46,129,0.15)";
  return (
    <button
      type="button"
      className="card"
      onClick={onOpen}
      aria-label={`${topic.term}${showDeck ? `, in ${topic.deck.name}` : ""}, ${topic.level}, ${topic.score} of 5, ${topic.importance} importance, ${fade}`}
      style={{ background: look.background, borderColor: look.border, color: look.ink }}
    >
      {showDeck && <span className="card-deck">{topic.deck.name}</span>}
      <span className="card-term">{topic.term}</span>
      {/* Only what stands out gets a chip: the default importance and a card that isn't about to fade say nothing. */}
      {(flags.importance || flags.fade) && (
        <span className="card-flags">
          {/* On a phone a card shows one chip, and the fade wins. */}
          {flags.importance && (
            <span className={`card-chip${flags.fade ? " second" : ""}`} style={{ background: chip }}>
              {flags.importance}
            </span>
          )}
          {flags.fade && <span className="card-chip fade">{flags.fade}</span>}
        </span>
      )}
      <span className="card-bottom">
        <span>{topic.level}</span>
        <span className="meter" aria-hidden="true">
          {SEGMENTS.map((n) => (
            <span key={n} style={{ background: n <= topic.score ? on : off }} />
          ))}
        </span>
      </span>
      {look.countdown !== null && (
        <span
          className="card-countdown"
          aria-hidden="true"
          style={{ background: look.lightText ? "rgba(255,255,255,0.18)" : "rgba(24,24,27,0.08)" }}
        >
          <span style={{ width: `${Math.round(look.countdown * 100)}%`, background: look.countdownColor }} />
        </span>
      )}
    </button>
  );
}
