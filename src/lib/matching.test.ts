import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  MATCHING_ALGORITHM_VERSION,
  buildParticipantHash,
  pairParticipants,
  toParticipant,
  type IntakeParticipantRow,
  type Participant,
} from "@/lib/matching";
import { SURVEY_QUESTION_IDS, SURVEY_VERSION } from "@/lib/survey-contract";

type Gender = Participant["gender"];
type Goal = Participant["relationshipGoal"];

const ALL = { men: true, women: true, nonBinary: true };
const GENDERS: Gender[] = ["man", "woman", "non-binary"];
const GOALS: Goal[] = ["casual_dating", "serious_relationship", "see_where_it_goes"];

function answers(value: string | number = "A"): Record<string, string | number> {
  return Object.fromEntries(SURVEY_QUESTION_IDS.map((id) => [id, value]));
}

function person(
  email: string,
  overrides: Partial<Omit<Participant, "email">> = {},
): Participant {
  return {
    email,
    gender: "woman",
    interests: ALL,
    relationshipGoal: "casual_dating",
    surveyAnswers: answers(),
    ...overrides,
  };
}

function row(overrides: Partial<IntakeParticipantRow> = {}): IntakeParticipantRow {
  return {
    email: "abc123@scarletmail.rutgers.edu",
    gender: "woman",
    interestMen: true,
    interestWomen: false,
    interestNonBinary: false,
    relationshipGoal: "casual_dating",
    surveyVersion: SURVEY_VERSION,
    surveyAnswers: JSON.stringify(answers()),
    confirmedAt: 1_700_000_000,
    ...overrides,
  };
}

// Small seeded PRNG (mulberry32) so the generated populations are reproducible.
function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function population(seed: number, size: number): Participant[] {
  const next = rng(seed);
  const pick = <T,>(items: readonly T[]) => items[Math.floor(next() * items.length)];
  const people: Participant[] = [];
  for (let i = 0; i < size; i += 1) {
    people.push({
      email: `user${String(i).padStart(3, "0")}@rutgers.edu`,
      gender: pick(GENDERS),
      interests: {
        men: next() < 0.6,
        women: next() < 0.6,
        nonBinary: next() < 0.3,
      },
      relationshipGoal: pick(GOALS),
      surveyAnswers: Object.fromEntries(
        SURVEY_QUESTION_IDS.map((id) => [id, pick(["A", "B", "C", "D"])]),
      ),
    });
  }
  return people;
}

function shuffled<T>(items: readonly T[], seed: number): T[] {
  const next = rng(seed);
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Mirrors the eligibility rule in matching.ts: mutual gender interest and the same goal.
function mutuallyCompatible(a: Participant, b: Participant) {
  const wants = (x: Participant, y: Participant) =>
    (x.interests.women && y.gender === "woman") ||
    (x.interests.men && y.gender === "man") ||
    (x.interests.nonBinary && y.gender === "non-binary");
  return wants(a, b) && wants(b, a) && a.relationshipGoal === b.relationshipGoal;
}

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

describe("pairParticipants: structure", () => {
  it("returns no pairs for an empty list or a single participant", () => {
    expect(pairParticipants([])).toEqual([]);
    expect(pairParticipants([person("a@rutgers.edu")])).toEqual([]);
  });

  it("never pairs a participant with themselves", () => {
    for (const seed of SEEDS) {
      for (const [left, right] of pairParticipants(population(seed, 60))) {
        expect(left).not.toBe(right);
      }
    }
  });

  it("matches each participant at most once", () => {
    for (const seed of SEEDS) {
      const people = population(seed, 60);
      const matched = pairParticipants(people).flat();
      expect(new Set(matched).size).toBe(matched.length);
      expect(matched.length).toBeLessThanOrEqual(people.length);
    }
  });

  it("only returns emails that were in the input", () => {
    for (const seed of SEEDS) {
      const people = population(seed, 60);
      const known = new Set(people.map((p) => p.email));
      for (const email of pairParticipants(people).flat()) {
        expect(known.has(email)).toBe(true);
      }
    }
  });

  it("leaves one participant unmatched when an odd number are all compatible", () => {
    const people = ["a", "b", "c", "d", "e"].map((name) => person(`${name}@rutgers.edu`));
    const pairs = pairParticipants(people);
    expect(pairs).toHaveLength(2);
    expect(new Set(pairs.flat()).size).toBe(4);
  });

  it("is maximal: no two unmatched participants are compatible with each other", () => {
    for (const seed of SEEDS) {
      const people = population(seed, 60);
      const matched = new Set(pairParticipants(people).flat());
      const leftover = people.filter((p) => !matched.has(p.email));
      for (let i = 0; i < leftover.length; i += 1) {
        for (let j = i + 1; j < leftover.length; j += 1) {
          expect(mutuallyCompatible(leftover[i], leftover[j])).toBe(false);
        }
      }
    }
  });
});

describe("pairParticipants: eligibility rules", () => {
  it("every returned pair has mutual gender interest and the same relationship goal", () => {
    for (const seed of SEEDS) {
      const people = population(seed, 60);
      const byEmail = new Map(people.map((p) => [p.email, p]));
      const pairs = pairParticipants(people);
      for (const [left, right] of pairs) {
        expect(mutuallyCompatible(byEmail.get(left)!, byEmail.get(right)!)).toBe(true);
      }
    }
  });

  it("produces at least one pair on the generated populations (the checks above are not vacuous)", () => {
    for (const seed of SEEDS) {
      expect(pairParticipants(population(seed, 60)).length).toBeGreaterThan(0);
    }
  });

  it("pairs two participants who want each other and share a goal", () => {
    const man = person("m@rutgers.edu", {
      gender: "man",
      interests: { men: false, women: true, nonBinary: false },
    });
    const woman = person("w@rutgers.edu", {
      gender: "woman",
      interests: { men: true, women: false, nonBinary: false },
    });
    expect(pairParticipants([man, woman])).toEqual([["m@rutgers.edu", "w@rutgers.edu"]]);
  });

  it("does not pair when interest is one-sided", () => {
    const man = person("m@rutgers.edu", {
      gender: "man",
      interests: { men: false, women: true, nonBinary: false },
    });
    const woman = person("w@rutgers.edu", {
      gender: "woman",
      interests: { men: false, women: true, nonBinary: false },
    });
    expect(pairParticipants([man, woman])).toEqual([]);
  });

  it("does not pair mutually interested participants with different relationship goals", () => {
    const a = person("a@rutgers.edu", { relationshipGoal: "casual_dating" });
    const b = person("b@rutgers.edu", { relationshipGoal: "serious_relationship" });
    expect(pairParticipants([a, b])).toEqual([]);
  });

  it("honors the non-binary interest flag in both directions", () => {
    const nb = person("n@rutgers.edu", {
      gender: "non-binary",
      interests: { men: false, women: true, nonBinary: false },
    });
    const open = person("w@rutgers.edu", {
      gender: "woman",
      interests: { men: false, women: false, nonBinary: true },
    });
    const closed = person("x@rutgers.edu", {
      gender: "woman",
      interests: { men: true, women: false, nonBinary: false },
    });
    expect(pairParticipants([nb, open])).toEqual([["n@rutgers.edu", "w@rutgers.edu"]]);
    expect(pairParticipants([nb, closed])).toEqual([]);
  });

  it("does not pair a participant who has no interests selected", () => {
    const none = person("a@rutgers.edu", {
      interests: { men: false, women: false, nonBinary: false },
    });
    expect(pairParticipants([none, person("b@rutgers.edu")])).toEqual([]);
  });
});

describe("pairParticipants: determinism", () => {
  it("returns the same pairs when called twice on the same input", () => {
    for (const seed of SEEDS) {
      const people = population(seed, 60);
      expect(pairParticipants(people)).toEqual(pairParticipants(people));
    }
  });

  it("returns the same pairs, in the same order, regardless of input order", () => {
    for (const seed of SEEDS) {
      const people = population(seed, 60);
      const expected = pairParticipants(people);
      expect(pairParticipants([...people].reverse())).toEqual(expected);
      for (const shuffleSeed of [11, 22, 33]) {
        expect(pairParticipants(shuffled(people, shuffleSeed))).toEqual(expected);
      }
    }
  });

  it("does not mutate the input array or its participants", () => {
    const people = population(42, 30);
    const before = structuredClone(people);
    pairParticipants(people);
    expect(people).toEqual(before);
  });

  it("processes the participant with the fewest compatible candidates first", () => {
    // z is only compatible with m. a and b are each compatible with m as well.
    // Fewest-candidates-first means z claims m before a or b can.
    const m = person("m@rutgers.edu", {
      gender: "man",
      interests: { men: false, women: true, nonBinary: false },
    });
    const straight = { men: true, women: false, nonBinary: false };
    const z = person("z@rutgers.edu", { interests: straight });
    const a = person("a@rutgers.edu", { interests: { men: true, women: true, nonBinary: false } });
    const b = person("b@rutgers.edu", { interests: { men: true, women: true, nonBinary: false } });
    const pairs = pairParticipants([a, b, m, z]);
    expect(pairs).toEqual([
      ["z@rutgers.edu", "m@rutgers.edu"],
      ["a@rutgers.edu", "b@rutgers.edu"],
    ]);
  });

  it("breaks processing-order ties lexically by email", () => {
    // Two disconnected compatible pairs with equal candidate counts.
    const pairs = pairParticipants([
      person("d@rutgers.edu", { relationshipGoal: "serious_relationship" }),
      person("b@rutgers.edu"),
      person("c@rutgers.edu", { relationshipGoal: "serious_relationship" }),
      person("a@rutgers.edu"),
    ]);
    expect(pairs).toEqual([
      ["a@rutgers.edu", "b@rutgers.edu"],
      ["c@rutgers.edu", "d@rutgers.edu"],
    ]);
  });
});

describe("pairParticipants: partner selection", () => {
  // docs/ARCHITECTURE.md: "Partner selection: highest-ranked by similarity".
  // v2 sorted best-first and then took the last entry, so it picked the LEAST
  // similar candidate. This test failed on v2 and guards the v3 fix.
  it("picks the most similar compatible candidate", () => {
    const a = person("a@rutgers.edu", { surveyAnswers: answers("A") });
    const different = person("b@rutgers.edu", { surveyAnswers: answers("B") });
    const identical = person("c@rutgers.edu", { surveyAnswers: answers("A") });
    expect(pairParticipants([a, different, identical])[0]).toEqual([
      "a@rutgers.edu",
      "c@rutgers.edu",
    ]);
  });

  it("on equal similarity, picks the candidate with fewer options, then the lexically first email", () => {
    const a = person("a@rutgers.edu", { surveyAnswers: answers("A") });
    const b = person("b@rutgers.edu", { surveyAnswers: answers("A") });
    const c = person("c@rutgers.edu", { surveyAnswers: answers("A") });
    expect(pairParticipants([c, b, a])[0]).toEqual(["a@rutgers.edu", "b@rutgers.edu"]);
  });

  it("selection is a pure function of survey answers (same answers in, same partner out)", () => {
    const build = () => [
      person("a@rutgers.edu", { surveyAnswers: answers("A") }),
      person("b@rutgers.edu", { surveyAnswers: answers("B") }),
      person("c@rutgers.edu", { surveyAnswers: answers("A") }),
    ];
    expect(pairParticipants(build())).toEqual(pairParticipants(build().reverse()));
  });
});

describe("toParticipant: eligibility", () => {
  it("converts a confirmed, current-version, complete row", () => {
    expect(toParticipant(row())).toEqual({
      email: "abc123@scarletmail.rutgers.edu",
      gender: "woman",
      interests: { men: true, women: false, nonBinary: false },
      relationshipGoal: "casual_dating",
      surveyAnswers: answers(),
    });
  });

  it("rejects an unconfirmed row", () => {
    expect(toParticipant(row({ confirmedAt: null }))).toBeNull();
  });

  it("rejects a row from another survey version", () => {
    expect(toParticipant(row({ surveyVersion: SURVEY_VERSION + 1 }))).toBeNull();
  });

  it("rejects an unknown gender", () => {
    expect(toParticipant(row({ gender: "other" }))).toBeNull();
    expect(toParticipant(row({ gender: "" }))).toBeNull();
  });

  it("rejects an unknown relationship goal", () => {
    expect(toParticipant(row({ relationshipGoal: "friends" }))).toBeNull();
  });

  it("maps the legacy goal intentional_dating to casual_dating", () => {
    expect(toParticipant(row({ relationshipGoal: "intentional_dating" }))?.relationshipGoal).toBe(
      "casual_dating",
    );
  });

  it("rejects survey answers that are not valid JSON or not an object", () => {
    expect(toParticipant(row({ surveyAnswers: "{not json" }))).toBeNull();
    expect(toParticipant(row({ surveyAnswers: "null" }))).toBeNull();
    expect(toParticipant(row({ surveyAnswers: "42" }))).toBeNull();
  });

  it("rejects survey answers missing a required question", () => {
    const partial = answers();
    delete partial[SURVEY_QUESTION_IDS[0]];
    expect(toParticipant(row({ surveyAnswers: JSON.stringify(partial) }))).toBeNull();
  });

  it("rejects a required answer that is not a string or number", () => {
    const bad: Record<string, unknown> = answers();
    bad[SURVEY_QUESTION_IDS[0]] = { nested: true };
    expect(toParticipant(row({ surveyAnswers: JSON.stringify(bad) }))).toBeNull();
  });

  it("ignores unknown question IDs when all required ones are present", () => {
    const extra = { ...answers(), not_a_question: "A" };
    expect(toParticipant(row({ surveyAnswers: JSON.stringify(extra) }))?.surveyAnswers).toEqual(
      answers(),
    );
  });

  it("accepts answers wrapped in an { answers } envelope", () => {
    const wrapped = JSON.stringify({ answers: answers("B") });
    expect(toParticipant(row({ surveyAnswers: wrapped }))?.surveyAnswers).toEqual(answers("B"));
  });

  it("accepts answers keyed by question index", () => {
    const indexed = Object.fromEntries(SURVEY_QUESTION_IDS.map((_, index) => [String(index), "C"]));
    expect(toParticipant(row({ surveyAnswers: JSON.stringify(indexed) }))?.surveyAnswers).toEqual(
      answers("C"),
    );
  });

  it("coerces interest flags to booleans", () => {
    const sqliteRow = row({
      interestMen: 1 as unknown as boolean,
      interestWomen: 0 as unknown as boolean,
    });
    expect(toParticipant(sqliteRow)?.interests).toEqual({
      men: true,
      women: false,
      nonBinary: false,
    });
  });
});

describe("buildParticipantHash", () => {
  it("is the SHA-256 hex of the sorted emails joined by newlines", () => {
    const expected = createHash("sha256")
      .update("a@rutgers.edu\nb@rutgers.edu\nc@rutgers.edu")
      .digest("hex");
    expect(buildParticipantHash(["c@rutgers.edu", "a@rutgers.edu", "b@rutgers.edu"])).toBe(expected);
    expect(expected).toMatch(/^[0-9a-f]{64}$/);
  });

  it("does not depend on input order", () => {
    const emails = population(7, 40).map((p) => p.email);
    expect(buildParticipantHash(shuffled(emails, 99))).toBe(buildParticipantHash(emails));
  });

  it("changes when the participant set changes", () => {
    const emails = ["a@rutgers.edu", "b@rutgers.edu"];
    expect(buildParticipantHash([...emails, "c@rutgers.edu"])).not.toBe(
      buildParticipantHash(emails),
    );
  });

  it("does not mutate its input", () => {
    const emails = ["b@rutgers.edu", "a@rutgers.edu"];
    buildParticipantHash(emails);
    expect(emails).toEqual(["b@rutgers.edu", "a@rutgers.edu"]);
  });
});

describe("algorithm version", () => {
  it("is pinned, so a behavior change has to bump it deliberately", () => {
    expect(MATCHING_ALGORITHM_VERSION).toBe("v3-greedy-most-similar");
  });
});
