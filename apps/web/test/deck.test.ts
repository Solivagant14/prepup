import type { TopicView } from "@prepup/contracts";
import { describe, expect, it } from "vitest";
import {
  ALL_DECKS,
  cardFlags,
  cardLook,
  deckLevel,
  deckShade,
  eventLabel,
  explanationNote,
  freshnessText,
  inDeck,
  matches,
  levelFill,
  mix,
  onHero,
  prefersLightText,
  prerequisiteOptions,
  RAMP,
  shortLevel,
  shownIn,
  startSteps,
  summarize,
  TABS,
  UNTESTED_COLOR,
} from "../src/lib/deck.js";

const topic = (over: Partial<TopicView>): TopicView => ({
  id: "t",
  term: "RAG",
  deck: { id: "d1", name: "My deck" },
  sourceUrl: null,
  importance: "medium",
  explanation: "",
  explanationBy: null,
  explanationUpdatedAt: null,
  score: 1,
  level: "Shaky",
  createdAt: "2026-11-01T00:00:00Z",
  lastTestedAt: null,
  daysUntilDrop: null,
  fadingSoon: false,
  fadingThisWeek: false,
  priority: 0,
  buildsOn: [],
  neededFor: [],
  needsLinks: false,
  ...over,
});

describe("cardLook", () => {
  it("uses the level's colour when freshly tested", () => {
    expect(cardLook(topic({ score: 4, daysUntilDrop: 14 })).background).toBe(RAMP[3]);
  });

  it("keeps the level's colour until the last 3 days", () => {
    expect(cardLook(topic({ score: 4, daysUntilDrop: 12 })).background).toBe(RAMP[3]);
    expect(cardLook(topic({ score: 4, daysUntilDrop: 4 })).background).toBe(RAMP[3]);
  });

  it("pales toward the level below in the last 3 days", () => {
    const at = (d: number) => cardLook(topic({ score: 4, daysUntilDrop: d, fadingSoon: true })).background;
    expect(at(3)).toBe(mix(RAMP[3], RAMP[2], (1 / 3) * 0.8));
    expect(at(2)).toBe(mix(RAMP[3], RAMP[2], (2 / 3) * 0.8));
    expect(at(1)).toBe(mix(RAMP[3], RAMP[2], 0.8));
  });

  it("never pales a 1, which can't drop", () => {
    expect(cardLook(topic({ score: 1, daysUntilDrop: null })).background).toBe(RAMP[0]);
  });

  it("shows the countdown only in the last 3 days", () => {
    expect(cardLook(topic({ score: 3, daysUntilDrop: 5 })).countdown).toBeNull();
    expect(cardLook(topic({ score: 3, daysUntilDrop: 3, fadingSoon: true })).countdown).toBe(1);
    expect(cardLook(topic({ score: 3, daysUntilDrop: 1, fadingSoon: true })).countdown).toBeCloseTo(1 / 3);
  });

  it("switches to white text on dark cards", () => {
    expect(cardLook(topic({ score: 1 })).ink).toBe("#18181B");
    expect(cardLook(topic({ score: 0, level: "Not tested yet" }))).toMatchObject({ background: "#F4F4F5", ink: "#18181B", countdown: null });
    expect(cardLook(topic({ score: 5, daysUntilDrop: 14 })).ink).toBe("#FFFFFF");
    expect(prefersLightText("#312E81")).toBe(true);
  });
});

describe("filters and summary", () => {
  const deck = [
    topic({ id: "n", importance: "medium", score: 0, level: "Not tested yet" }),
    topic({ id: "a", importance: "high", score: 1 }),
    topic({ id: "d", importance: "low", score: 2 }),
    topic({ id: "b", importance: "high", score: 4, daysUntilDrop: 5, fadingThisWeek: true }),
    topic({ id: "c", importance: "low", score: 5, daysUntilDrop: 12 }),
  ];

  it("matches the four tabs", () => {
    expect(deck.filter((t) => matches("prep", t)).map((t) => t.id)).toEqual(["n", "a", "d"]);
    expect(deck.filter((t) => matches("fading_week", t)).map((t) => t.id)).toEqual(["b"]);
    expect(deck.filter((t) => matches("confident", t)).map((t) => t.id)).toEqual(["b", "c"]);
  });

  it("summarizes progress", () => {
    const s = summarize(deck);
    expect(s).toMatchObject({ total: 5, confident: 2, confidentPct: 40, prep: 3, fadingWeek: 1 });
    expect(s.byLevel.map((l) => l.count)).toEqual([1, 1, 1, 0, 1, 1]);
    expect(s.byLevel[0]!.name).toBe("Not tested yet");
    expect(summarize([]).confidentPct).toBe(0);
  });

  it("words freshness", () => {
    expect(freshnessText(topic({ score: 4, daysUntilDrop: 10 }))).toBe("Fresh for 10 more days");
    expect(freshnessText(topic({ score: 4, daysUntilDrop: 1, fadingSoon: true }))).toBe("Drops to Getting there in 1 day");
    expect(freshnessText(topic({ score: 1 }))).toBeNull();
    expect(freshnessText(topic({ score: 0, level: "Not tested yet" }))).toBeNull();
  });
});

describe("explanation authorship", () => {
  const now = Date.parse("2026-11-10T12:00:00Z");
  it("says who wrote the explanation", () => {
    expect(explanationNote({ explanationBy: "claude", explanationUpdatedAt: "2026-11-08T09:00:00Z" }, now)).toBe(
      "Drafted by your assistant from your test · 2 days ago",
    );
    expect(explanationNote({ explanationBy: "you", explanationUpdatedAt: "2026-11-10T09:00:00Z" }, now)).toBe(
      "Edited by you · today",
    );
    expect(explanationNote({ explanationBy: null, explanationUpdatedAt: null }, now)).toBeNull();
  });

  it("labels history entries by source", () => {
    expect(eventLabel({ kind: "explanation", source: "mcp" })).toBe("Explanation drafted by your assistant");
    expect(eventLabel({ kind: "explanation", source: "web" })).toBe("Explanation edited");
    expect(eventLabel({ kind: "claude_test", source: "mcp" })).toBe("Test");
  });
});

describe("links in the deck", () => {
  const ref = (t: TopicView) => ({ id: t.id, term: t.term });
  // Server order (priority): Agents, RAG, Embeddings, Evals. Agents builds on RAG builds on Embeddings.
  const embeddings = topic({ id: "e", term: "Embeddings" });
  const rag = topic({ id: "r", term: "RAG", buildsOn: [ref(embeddings)] });
  const agents = topic({ id: "a", term: "Agents", buildsOn: [ref(rag)] });
  const evals = topic({ id: "v", term: "Evals", score: 4 });
  const deck = [agents, rag, embeddings, evals];

  it("puts prerequisites first in Prep now and nowhere else", () => {
    expect(shownIn("prep", deck).map((t) => t.term)).toEqual(["Embeddings", "RAG", "Agents"]);
    expect(shownIn("all", deck).map((t) => t.term)).toEqual(["Agents", "RAG", "Embeddings", "Evals"]);
    expect(shownIn("confident", deck).map((t) => t.term)).toEqual(["Evals"]);
  });

  it("offers other topics as prerequisites, blocking the ones that would make a loop", () => {
    // RAG already builds on Embeddings (left out), and Agents builds on RAG (blocked).
    expect(prerequisiteOptions(rag, deck, "").options).toEqual([
      { id: "v", term: "Evals", blocked: null },
      { id: "a", term: "Agents", blocked: "builds on RAG" },
    ]);
    // Embeddings sits under both, so neither can become its prerequisite.
    expect(prerequisiteOptions(embeddings, deck, "").options.map((o) => [o.term, o.blocked !== null])).toEqual([
      ["Evals", false],
      ["Agents", true],
      ["RAG", true],
    ]);
    expect(prerequisiteOptions(agents, deck, "EMB").options).toEqual([{ id: "e", term: "Embeddings", blocked: null }]);
    expect(prerequisiteOptions(agents, deck, "zzz")).toEqual({ options: [], more: 0 });
  });

  it("shows a few options and counts the rest", () => {
    const many = Array.from({ length: 10 }, (_, i) => topic({ id: `t${i}`, term: `Topic ${i}` }));
    const found = prerequisiteOptions(agents, [...deck, ...many], "topic");
    expect(found.options).toHaveLength(6);
    expect(found.more).toBe(4);
  });
});

describe("first visit", () => {
  it("starts with nothing done on an empty deck", () => {
    expect(startSteps([])).toEqual([
      { id: "add", done: false },
      { id: "connect", done: false },
      { id: "test", done: false },
    ]);
  });

  it("ticks the first step once a term is in the deck", () => {
    expect(startSteps([topic({})])!.map((s) => s.done)).toEqual([true, false, false]);
  });

  it("goes away once an assistant has tested anything, however long ago", () => {
    expect(startSteps([topic({}), topic({ id: "u", lastTestedAt: "2026-01-01T00:00:00Z" })])).toBeNull();
  });

  it("a manual score doesn't count as a test", () => {
    expect(startSteps([topic({ score: 4, level: "Confident" })])).not.toBeNull();
  });
});

describe("what a card says", () => {
  it("says nothing about the default importance or a card that isn't about to fade", () => {
    expect(cardFlags(topic({}))).toEqual({ importance: null, fade: null });
  });

  it("flags high and low importance", () => {
    expect(cardFlags(topic({ importance: "high" })).importance).toBe("High importance");
    expect(cardFlags(topic({ importance: "low" })).importance).toBe("Low importance");
  });

  it("flags a card in its last days before a drop", () => {
    expect(cardFlags(topic({ score: 3, fadingSoon: true, daysUntilDrop: 2 })).fade).toBe("Fades in 2 days");
    expect(cardFlags(topic({ score: 3, fadingSoon: true, daysUntilDrop: 1 })).fade).toBe("Fades in 1 day");
    expect(cardFlags(topic({ score: 3, fadingSoon: false, daysUntilDrop: 9 })).fade).toBeNull();
  });
});

describe("filters", () => {
  it("has a short label only where the full one is long", () => {
    expect(TABS.filter((t) => t.short).map((t) => [t.label, t.short])).toEqual([["Fading this week", "Fading"]]);
  });
});

describe("decks", () => {
  it("shows one deck, or every deck", () => {
    const dsa = { id: "dsa", name: "DSA" };
    const sys = { id: "sys", name: "System Design" };
    const deck = [topic({ id: "a", deck: dsa }), topic({ id: "b", deck: sys }), topic({ id: "c", deck: dsa })];
    expect(inDeck("dsa", deck).map((t) => t.id)).toEqual(["a", "c"]);
    expect(inDeck(ALL_DECKS, deck)).toHaveLength(3);
    expect(inDeck("gone", deck)).toEqual([]);
  });
});

describe("deck colours", () => {
  it("shades a deck by its average score, like its cards", () => {
    expect(deckShade([])).toBe("transparent");
    expect(deckShade([topic({ score: 0 }), topic({ score: 0 })])).toBe("#F4F4F5");
    expect(deckShade([topic({ score: 4 }), topic({ score: 5 })])).toBe(RAMP[4]);
    expect(deckShade([topic({ score: 1 }), topic({ score: 2 })])).toBe(RAMP[1]);
    expect(deckLevel([])).toBe("empty");
    expect(deckLevel([topic({ score: 3 })])).toBe("mostly Getting there");
  });
});

describe("the progress panel", () => {
  it("swaps the two ramp ends that vanish on the dark panel, and keeps the rest", () => {
    expect(onHero(UNTESTED_COLOR)).toBe("#6E6C8E");
    expect(onHero(RAMP[4])).toBe("#8B85F0");
    expect(onHero(RAMP[2])).toBe(RAMP[2]);
  });

  it("shortens only the untested level's name", () => {
    expect(shortLevel("Not tested yet")).toBe("Not tested");
    expect(shortLevel("Getting there")).toBe("Getting there");
  });
});

describe("level fills", () => {
  it("colours a score by its level, with ink that reads on it", () => {
    expect(levelFill(0)).toEqual({ background: UNTESTED_COLOR, color: "#18181B" });
    expect(levelFill(3)).toEqual({ background: RAMP[2], color: "#18181B" });
    expect(levelFill(4)).toEqual({ background: RAMP[3], color: "#FFFFFF" });
    expect(levelFill(5)).toEqual({ background: RAMP[4], color: "#FFFFFF" });
  });
});
