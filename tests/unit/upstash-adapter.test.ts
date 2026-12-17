import { describe, expect, it } from "vitest";
import { normalizeHGetAllResult } from "@/lib/server/redis";

describe("Upstash Redis hgetall normalization (automaticDeserialization: false)", () => {
  it("converts Upstash flat string arrays into a string key-value record", () => {
    const raw = [
      "id",
      "evt123",
      "slug",
      "amigo-secreto-2026-abcd",
      "name",
      "Amigo Secreto Natal 2026",
      "eventDate",
      "",
      "giftBudget",
      "Até R$ 50",
      "status",
      "OPEN",
      "ttlSeconds",
      "2592000",
    ];

    const normalized = normalizeHGetAllResult(raw);
    expect(normalized).toEqual({
      id: "evt123",
      slug: "amigo-secreto-2026-abcd",
      name: "Amigo Secreto Natal 2026",
      eventDate: "",
      giftBudget: "Até R$ 50",
      status: "OPEN",
      ttlSeconds: "2592000",
    });
  });

  it("preserves raw JSON string values inside hash entries without deserializing", () => {
    const participantJson = JSON.stringify({
      id: "p1",
      name: "Matheus",
      status: "APPROVED",
    });
    const normalized = normalizeHGetAllResult(["p1", participantJson]);
    expect(normalized).toEqual({ p1: participantJson });
  });

  it("returns null for empty array, empty object, null, or undefined", () => {
    expect(normalizeHGetAllResult([])).toBeNull();
    expect(normalizeHGetAllResult({})).toBeNull();
    expect(normalizeHGetAllResult(null)).toBeNull();
    expect(normalizeHGetAllResult(undefined)).toBeNull();
  });

  it("normalizes plain object responses cleanly", () => {
    expect(normalizeHGetAllResult({ id: "abc", ttlSeconds: 2592000 })).toEqual({
      id: "abc",
      ttlSeconds: "2592000",
    });
  });
});
