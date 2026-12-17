import { describe, expect, it } from "vitest";
import {
  checkDrawFeasibility,
  DrawInfeasibleError,
  generateSecureDraw,
} from "@/lib/draw/solver";
import type { ExclusionRule } from "@/lib/types";

function assertValidDraw(
  ids: string[],
  exclusions: ExclusionRule[],
  draw: Record<string, string>
) {
  expect(Object.keys(draw)).toHaveLength(ids.length);
  const receivers = new Set<string>();
  const blocked = new Set(exclusions.map((e) => `${e.fromId}:${e.toId}`));

  for (const giver of ids) {
    const receiver = draw[giver];
    expect(receiver).toBeDefined();
    expect(receiver).not.toBe(giver);
    expect(ids).toContain(receiver);
    expect(blocked.has(`${giver}:${receiver}`)).toBe(false);
    expect(receivers.has(receiver)).toBe(false);
    receivers.add(receiver);
  }
  expect(receivers.size).toBe(ids.length);
}

describe("Secret Santa Cryptographic Draw Solver", () => {
  it.each([2, 3, 4, 5, 8, 15, 30, 60])(
    "produces valid derangements for %i participants across repeated runs",
    (count) => {
      const ids = Array.from({ length: count }, (_, i) => `p-${i + 1}`);
      for (let run = 0; run < 5; run++) {
        const draw = generateSecureDraw(ids, []);
        assertValidDraw(ids, [], draw);
      }
    }
  );

  it("respects mutual couple restrictions without dead-ending on the last participant", () => {
    const ids = ["a1", "a2", "b1", "b2", "c1", "c2", "d1", "d2"];
    const exclusions: ExclusionRule[] = [
      { fromId: "a1", toId: "a2" },
      { fromId: "a2", toId: "a1" },
      { fromId: "b1", toId: "b2" },
      { fromId: "b2", toId: "b1" },
      { fromId: "c1", toId: "c2" },
      { fromId: "c2", toId: "c1" },
      { fromId: "d1", toId: "d2" },
      { fromId: "d2", toId: "d1" },
    ];

    expect(checkDrawFeasibility(ids, exclusions).valid).toBe(true);

    for (let i = 0; i < 40; i++) {
      const draw = generateSecureDraw(ids, exclusions);
      assertValidDraw(ids, exclusions, draw);
    }
  });

  it("handles tightly constrained unique-solution graphs accurately", () => {
    // 4 participants where only the cyclic permutation p1->p2->p3->p4->p1 is legal
    const ids = ["p1", "p2", "p3", "p4"];
    const exclusions: ExclusionRule[] = [
      { fromId: "p1", toId: "p3" },
      { fromId: "p1", toId: "p4" },
      { fromId: "p2", toId: "p1" },
      { fromId: "p2", toId: "p4" },
      { fromId: "p3", toId: "p1" },
      { fromId: "p3", toId: "p2" },
      { fromId: "p4", toId: "p2" },
      { fromId: "p4", toId: "p3" },
    ];

    expect(checkDrawFeasibility(ids, exclusions).valid).toBe(true);
    const draw = generateSecureDraw(ids, exclusions);
    expect(draw).toEqual({ p1: "p2", p2: "p3", p3: "p4", p4: "p1" });
  });

  it("detects impossible constraints before release", () => {
    // Single participant
    expect(checkDrawFeasibility(["p1"], []).valid).toBe(false);

    // 2 participants with 1 restriction
    expect(
      checkDrawFeasibility(["p1", "p2"], [{ fromId: "p1", toId: "p2" }]).valid
    ).toBe(false);

    // Hall's marriage violation: p1 and p2 can both ONLY draw p3
    const hallIds = ["p1", "p2", "p3", "p4"];
    const hallExcl: ExclusionRule[] = [
      { fromId: "p1", toId: "p2" },
      { fromId: "p1", toId: "p4" },
      { fromId: "p2", toId: "p1" },
      { fromId: "p2", toId: "p4" },
    ];
    const check = checkDrawFeasibility(hallIds, hallExcl);
    expect(check.valid).toBe(false);
    expect(() => generateSecureDraw(hallIds, hallExcl)).toThrow(
      DrawInfeasibleError
    );
  });

  it("produces cryptographically non-deterministic variety across draws", () => {
    const ids = ["p1", "p2", "p3", "p4", "p5", "p6"];
    const distinct = new Set<string>();
    for (let i = 0; i < 60; i++) {
      distinct.add(JSON.stringify(generateSecureDraw(ids, [])));
    }
    expect(distinct.size).toBeGreaterThan(25);
  });
});
