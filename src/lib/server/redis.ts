import { Redis } from "@upstash/redis";
import { getServerConfig } from "./env";
import { REDIS_KEYS } from "./keys";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface AtomicRegisterEntry {
  participantId: string;
  normalizedName: string;
  participantJson: string;
}

export interface AtomicRegisterInput {
  metaKey: string;
  participantsKey: string;
  secretsKey: string;
  sessionKey: string;
  participantId: string;
  normalizedName: string;
  participantJson: string;
  secretJson: string;
  extraEntries?: AtomicRegisterEntry[];
  ttlSeconds: number;
}

export type AtomicRegisterStatus = "OK" | "NOT_OPEN" | "DUPLICATE_NAME";

export interface AtomicReleaseInput {
  metaKey: string;
  assignmentsKey: string;
  participantsKey: string;
  secretsKey: string;
  exclusionsKey: string;
  assignments: Record<string, string>;
  drawVersion: number;
  ttlSeconds: number;
}

export interface AtelierRedisAdapter {
  get<T = string>(key: string): Promise<T | null>;
  set(key: string, value: string, options?: { ex?: number; nx?: boolean }): Promise<boolean>;
  del(...keys: string[]): Promise<number>;
  expire(key: string, ttlSeconds: number): Promise<void>;
  hget<T = string>(key: string, field: string): Promise<T | null>;
  hset(key: string, values: Record<string, string>): Promise<void>;
  hgetall(key: string): Promise<Record<string, string> | null>;
  hdel(key: string, ...fields: string[]): Promise<number>;
  sadd(key: string, ...members: string[]): Promise<number>;
  srem(key: string, ...members: string[]): Promise<number>;
  smembers(key: string): Promise<string[]>;
  sismember(key: string, member: string): Promise<boolean>;
  atomicRateLimit(
    key: string,
    limit: number,
    windowSeconds: number
  ): Promise<RateLimitResult>;
  atomicRegisterParticipant(input: AtomicRegisterInput): Promise<AtomicRegisterStatus>;
  atomicReleaseEvent(input: AtomicReleaseInput): Promise<"RELEASED" | "ALREADY_RELEASED">;
  atomicRedrawEvent(slug: string, assignments: Record<string, string>, expectedVersion: number, ttlSeconds: number): Promise<boolean>;
  atomicMarkOpened(slug: string, participantId: string, drawVersion: number, ttlSeconds: number): Promise<boolean>;
}

// ============================================================================
// Lua Scripts for true atomic execution on Upstash Redis
// ============================================================================

const LUA_RATE_LIMIT = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("EXPIRE", KEYS[1], tonumber(ARGV[1]))
end
local ttl = redis.call("TTL", KEYS[1])
return { current, ttl }
`;

const LUA_ATOMIC_REGISTER = `
local status = redis.call("HGET", KEYS[1], "status")
if status ~= "OPEN" then
  return "NOT_OPEN"
end
local all = redis.call("HVALS", KEYS[2])
local existing = {}
for _, raw in ipairs(all) do
  local decoded = cjson.decode(raw)
  if decoded and decoded.normalizedName then
    existing[decoded.normalizedName] = true
  end
end
local ttl = tonumber(ARGV[1])
local primaryId = ARGV[2]
local secretJson = ARGV[3]
local count = #ARGV
local batchSeen = {}
for i = 4, count, 3 do
  local norm = ARGV[i + 1]
  if existing[norm] or batchSeen[norm] then
    return "DUPLICATE_NAME"
  end
  batchSeen[norm] = true
end
for i = 4, count, 3 do
  redis.call("HSET", KEYS[2], ARGV[i], ARGV[i + 2])
end
if secretJson ~= "" then
  redis.call("HSET", KEYS[3], primaryId, secretJson)
  redis.call("SET", KEYS[4], primaryId, "EX", ttl)
  redis.call("EXPIRE", KEYS[3], ttl)
end
redis.call("EXPIRE", KEYS[1], ttl)
redis.call("EXPIRE", KEYS[2], ttl)
return "OK"
`;

const LUA_ATOMIC_RELEASE = `
local status = redis.call("HGET", KEYS[1], "status")
if status ~= "OPEN" or (redis.call("HGET", KEYS[1], "drawVersion") or "1") ~= ARGV[2] then
  return "ALREADY_RELEASED"
end
if redis.call("HLEN", KEYS[2]) > 0 then
  return "ALREADY_RELEASED"
end
local ttl = tonumber(ARGV[1])
local count = #ARGV
for i = 3, count, 2 do
  redis.call("HSET", KEYS[2], ARGV[i], ARGV[i + 1])
end
redis.call("HSET", KEYS[1], "status", "RELEASED")
redis.call("EXPIRE", KEYS[1], ttl)
redis.call("EXPIRE", KEYS[2], ttl)
redis.call("EXPIRE", KEYS[3], ttl)
redis.call("EXPIRE", KEYS[4], ttl)
if redis.call("EXISTS", KEYS[5]) == 1 then
  redis.call("EXPIRE", KEYS[5], ttl)
end
return "RELEASED"
`;

// Atomically replace the entire draw without re-opening registration.
const LUA_ATOMIC_REDRAW = `
local status = redis.call("HGET", KEYS[1], "status")
local version = tonumber(redis.call("HGET", KEYS[1], "drawVersion") or "1")
if status ~= "RELEASED" or version ~= tonumber(ARGV[1]) then return 0 end
redis.call("DEL", KEYS[2], KEYS[3])
for i = 3, #ARGV, 2 do
  redis.call("HSET", KEYS[2], ARGV[i], ARGV[i + 1])
end
redis.call("EXPIRE", KEYS[2], tonumber(ARGV[2]))
redis.call("HSET", KEYS[1], "drawVersion", tostring(version + 1))
return 1
`;

// Reject in-flight reveals from a cancelled round without affecting the new round.
const LUA_ATOMIC_MARK_OPENED = `
local status = redis.call("HGET", KEYS[1], "status")
local version = redis.call("HGET", KEYS[1], "drawVersion") or "1"
if status ~= "RELEASED" or version ~= ARGV[1] then return 0 end
redis.call("SADD", KEYS[2], ARGV[2])
redis.call("EXPIRE", KEYS[2], tonumber(ARGV[3]))
return 1
`;

export function normalizeHGetAllResult(res: unknown): Record<string, string> | null {
  if (!res) return null;
  if (Array.isArray(res)) {
    if (res.length === 0) return null;
    const obj: Record<string, string> = {};
    for (let i = 0; i < res.length; i += 2) {
      const field = res[i];
      const value = res[i + 1];
      if (field !== undefined && field !== null) {
        obj[String(field)] = value !== undefined && value !== null ? String(value) : "";
      }
    }
    return Object.keys(obj).length > 0 ? obj : null;
  }
  if (typeof res === "object") {
    const obj: Record<string, string> = {};
    for (const [field, value] of Object.entries(res as Record<string, unknown>)) {
      obj[field] = value !== undefined && value !== null ? String(value) : "";
    }
    return Object.keys(obj).length > 0 ? obj : null;
  }
  return null;
}

class UpstashAdapter implements AtelierRedisAdapter {
  private readonly client: Redis;

  constructor(url: string, token: string) {
    this.client = new Redis({
      url,
      token,
      automaticDeserialization: false,
    });
  }

  async get<T = string>(key: string): Promise<T | null> {
    const val = await this.client.get<T>(key);
    return val === null || val === undefined ? null : val;
  }

  async set(
    key: string,
    value: string,
    options?: { ex?: number; nx?: boolean }
  ): Promise<boolean> {
    let res: string | null;
    if (options?.ex && options?.nx) {
      res = await this.client.set(key, value, { ex: options.ex, nx: true });
    } else if (options?.ex) {
      res = await this.client.set(key, value, { ex: options.ex });
    } else if (options?.nx) {
      res = await this.client.set(key, value, { nx: true });
    } else {
      res = await this.client.set(key, value);
    }
    return res === "OK";
  }

  async del(...keys: string[]): Promise<number> {
    if (keys.length === 0) return 0;
    return Number((await this.client.del(...keys)) ?? 0);
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    await this.client.expire(key, ttlSeconds);
  }

  async hget<T = string>(key: string, field: string): Promise<T | null> {
    const val = await this.client.hget<T>(key, field);
    return val === null || val === undefined ? null : val;
  }

  async hset(key: string, values: Record<string, string>): Promise<void> {
    await this.client.hset(key, values);
  }

  async hgetall(key: string): Promise<Record<string, string> | null> {
    const res: unknown = await this.client.hgetall<Record<string, unknown>>(key);
    return normalizeHGetAllResult(res);
  }

  async hdel(key: string, ...fields: string[]): Promise<number> {
    if (fields.length === 0) return 0;
    return Number((await this.client.hdel(key, ...fields)) ?? 0);
  }

  async sadd(key: string, ...members: string[]): Promise<number> {
    if (members.length === 0) return 0;
    const [first, ...rest] = members;
    return Number((await this.client.sadd(key, first, ...rest)) ?? 0);
  }

  async srem(key: string, ...members: string[]): Promise<number> {
    if (members.length === 0) return 0;
    return Number((await this.client.srem(key, ...members)) ?? 0);
  }

  async smembers(key: string): Promise<string[]> {
    const res: unknown = await this.client.smembers<string[]>(key);
    return Array.isArray(res) ? res.map(String) : [];
  }

  async sismember(key: string, member: string): Promise<boolean> {
    const res = await this.client.sismember(key, member);
    return Number(res) === 1;
  }

  async atomicRateLimit(
    key: string,
    limit: number,
    windowSeconds: number
  ): Promise<RateLimitResult> {
    const res = (await this.client.eval(
      LUA_RATE_LIMIT,
      [key],
      [String(windowSeconds)]
    )) as [number, number];

    const count = Number(res[0] ?? 1);
    const ttl = Math.max(1, Number(res[1] ?? windowSeconds));
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfterSeconds: ttl,
    };
  }

  async atomicRegisterParticipant(
    input: AtomicRegisterInput
  ): Promise<AtomicRegisterStatus> {
    const args: string[] = [
      String(input.ttlSeconds),
      input.participantId,
      input.secretJson,
      input.participantId,
      input.normalizedName,
      input.participantJson,
    ];
    for (const extra of input.extraEntries ?? []) {
      args.push(extra.participantId, extra.normalizedName, extra.participantJson);
    }

    const res = (await this.client.eval(
      LUA_ATOMIC_REGISTER,
      [input.metaKey, input.participantsKey, input.secretsKey, input.sessionKey],
      args
    )) as AtomicRegisterStatus;
    return res;
  }

  async atomicReleaseEvent(
    input: AtomicReleaseInput
  ): Promise<"RELEASED" | "ALREADY_RELEASED"> {
    const args: string[] = [String(input.ttlSeconds), String(input.drawVersion)];
    for (const [giverId, encrypted] of Object.entries(input.assignments)) {
      args.push(giverId, encrypted);
    }

    const res = (await this.client.eval(
      LUA_ATOMIC_RELEASE,
      [
        input.metaKey,
        input.assignmentsKey,
        input.participantsKey,
        input.secretsKey,
        input.exclusionsKey,
      ],
      args
    )) as "RELEASED" | "ALREADY_RELEASED";

    return res;
  }

  async atomicRedrawEvent(slug: string, assignments: Record<string, string>, expectedVersion: number, ttlSeconds: number): Promise<boolean> {
    const args = [String(expectedVersion), String(ttlSeconds)];
    for (const [giverId, encrypted] of Object.entries(assignments)) args.push(giverId, encrypted);
    const result = await this.client.eval(
      LUA_ATOMIC_REDRAW,
      [REDIS_KEYS.eventMeta(slug), REDIS_KEYS.eventAssignments(slug), REDIS_KEYS.eventOpened(slug)],
      args
    );
    return Number(result) === 1;
  }

  async atomicMarkOpened(slug: string, participantId: string, drawVersion: number, ttlSeconds: number): Promise<boolean> {
    const result = await this.client.eval(
      LUA_ATOMIC_MARK_OPENED,
      [REDIS_KEYS.eventMeta(slug), REDIS_KEYS.eventOpened(slug)],
      [String(drawVersion), participantId, String(ttlSeconds)]
    );
    return Number(result) === 1;
  }
}

// ============================================================================
// Strictly test-only in-memory Redis emulator (disabled in production)
// ============================================================================

interface MemoryEntry {
  type: "string" | "hash" | "set";
  value: string | Map<string, string> | Set<string>;
  expiresAt: number | null;
}

class TestOnlyMemoryRedisAdapter implements AtelierRedisAdapter {
  private readonly store = new Map<string, MemoryEntry>();

  private getValid(key: string): MemoryEntry | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && Date.now() >= entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry;
  }

  async get<T = string>(key: string): Promise<T | null> {
    const e = this.getValid(key);
    if (!e || e.type !== "string") return null;
    return e.value as T;
  }

  async set(
    key: string,
    value: string,
    options?: { ex?: number; nx?: boolean }
  ): Promise<boolean> {
    if (options?.nx && this.getValid(key)) {
      return false;
    }
    this.store.set(key, {
      type: "string",
      value,
      expiresAt: options?.ex ? Date.now() + options.ex * 1000 : null,
    });
    return true;
  }

  async del(...keys: string[]): Promise<number> {
    let deleted = 0;
    for (const k of keys) {
      if (this.store.delete(k)) deleted++;
    }
    return deleted;
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    const e = this.getValid(key);
    if (e) {
      e.expiresAt = Date.now() + ttlSeconds * 1000;
    }
  }

  async hget<T = string>(key: string, field: string): Promise<T | null> {
    const e = this.getValid(key);
    if (!e || e.type !== "hash") return null;
    const val = (e.value as Map<string, string>).get(field);
    return (val as T) ?? null;
  }

  async hset(key: string, values: Record<string, string>): Promise<void> {
    let e = this.getValid(key);
    if (!e || e.type !== "hash") {
      e = { type: "hash", value: new Map<string, string>(), expiresAt: null };
      this.store.set(key, e);
    }
    const map = e.value as Map<string, string>;
    for (const [k, v] of Object.entries(values)) {
      map.set(k, v);
    }
  }

  async hgetall(key: string): Promise<Record<string, string> | null> {
    const e = this.getValid(key);
    if (!e || e.type !== "hash") return null;
    const map = e.value as Map<string, string>;
    if (map.size === 0) return null;
    return Object.fromEntries(map.entries());
  }

  async hdel(key: string, ...fields: string[]): Promise<number> {
    const e = this.getValid(key);
    if (!e || e.type !== "hash") return 0;
    const map = e.value as Map<string, string>;
    let removed = 0;
    for (const f of fields) {
      if (map.delete(f)) removed++;
    }
    return removed;
  }

  async sadd(key: string, ...members: string[]): Promise<number> {
    let e = this.getValid(key);
    if (!e || e.type !== "set") {
      e = { type: "set", value: new Set<string>(), expiresAt: null };
      this.store.set(key, e);
    }
    const set = e.value as Set<string>;
    let added = 0;
    for (const m of members) {
      if (!set.has(m)) {
        set.add(m);
        added++;
      }
    }
    return added;
  }

  async srem(key: string, ...members: string[]): Promise<number> {
    const e = this.getValid(key);
    if (!e || e.type !== "set") return 0;
    const set = e.value as Set<string>;
    let removed = 0;
    for (const m of members) {
      if (set.delete(m)) removed++;
    }
    return removed;
  }

  async smembers(key: string): Promise<string[]> {
    const e = this.getValid(key);
    if (!e || e.type !== "set") return [];
    return Array.from(e.value as Set<string>);
  }

  async sismember(key: string, member: string): Promise<boolean> {
    const e = this.getValid(key);
    if (!e || e.type !== "set") return false;
    return (e.value as Set<string>).has(member);
  }

  async atomicRateLimit(
    key: string,
    limit: number,
    windowSeconds: number
  ): Promise<RateLimitResult> {
    const e = this.getValid(key);
    let count = 1;
    let expiresAt = Date.now() + windowSeconds * 1000;
    if (e && e.type === "string") {
      count = Number.parseInt(e.value as string, 10) + 1;
      expiresAt = e.expiresAt ?? expiresAt;
    }
    this.store.set(key, { type: "string", value: String(count), expiresAt });
    const ttl = Math.max(1, Math.ceil((expiresAt - Date.now()) / 1000));
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfterSeconds: ttl,
    };
  }

  async atomicRegisterParticipant(
    input: AtomicRegisterInput
  ): Promise<AtomicRegisterStatus> {
    const status = await this.hget(input.metaKey, "status");
    if (status !== "OPEN") return "NOT_OPEN";

    const existingNames = new Set<string>();
    const existing = await this.hgetall(input.participantsKey);
    if (existing) {
      for (const raw of Object.values(existing)) {
        const parsed = JSON.parse(raw) as { normalizedName?: string };
        if (parsed.normalizedName) existingNames.add(parsed.normalizedName);
      }
    }

    const entries: AtomicRegisterEntry[] = [
      {
        participantId: input.participantId,
        normalizedName: input.normalizedName,
        participantJson: input.participantJson,
      },
      ...(input.extraEntries ?? []),
    ];

    const batchNames = new Set<string>();
    for (const entry of entries) {
      if (
        existingNames.has(entry.normalizedName) ||
        batchNames.has(entry.normalizedName)
      ) {
        return "DUPLICATE_NAME";
      }
      batchNames.add(entry.normalizedName);
    }

    const toSet: Record<string, string> = {};
    for (const entry of entries) {
      toSet[entry.participantId] = entry.participantJson;
    }
    await this.hset(input.participantsKey, toSet);

    if (input.secretJson) {
      await this.hset(input.secretsKey, {
        [input.participantId]: input.secretJson,
      });
      await this.set(input.sessionKey, input.participantId, {
        ex: input.ttlSeconds,
      });
      await this.expire(input.secretsKey, input.ttlSeconds);
    }

    await this.expire(input.metaKey, input.ttlSeconds);
    await this.expire(input.participantsKey, input.ttlSeconds);
    return "OK";
  }

  async atomicReleaseEvent(
    input: AtomicReleaseInput
  ): Promise<"RELEASED" | "ALREADY_RELEASED"> {
    const status = await this.hget(input.metaKey, "status");
    if (status !== "OPEN" || Number(await this.hget(input.metaKey, "drawVersion") ?? "1") !== input.drawVersion) return "ALREADY_RELEASED";
    const existing = await this.hgetall(input.assignmentsKey);
    if (existing && Object.keys(existing).length > 0) {
      return "ALREADY_RELEASED";
    }
    await this.hset(input.assignmentsKey, input.assignments);
    await this.hset(input.metaKey, { status: "RELEASED" });
    await this.expire(input.metaKey, input.ttlSeconds);
    await this.expire(input.assignmentsKey, input.ttlSeconds);
    await this.expire(input.participantsKey, input.ttlSeconds);
    await this.expire(input.secretsKey, input.ttlSeconds);
    await this.expire(input.exclusionsKey, input.ttlSeconds);
    return "RELEASED";
  }

  async atomicRedrawEvent(slug: string, assignments: Record<string, string>, expectedVersion: number, ttlSeconds: number): Promise<boolean> {
    const meta = this.getValid(REDIS_KEYS.eventMeta(slug));
    if (!meta || meta.type !== "hash") return false;
    const values = meta.value as Map<string, string>;
    if (values.get("status") !== "RELEASED" || Number(values.get("drawVersion") ?? "1") !== expectedVersion) return false;
    this.store.delete(REDIS_KEYS.eventOpened(slug));
    this.store.set(REDIS_KEYS.eventAssignments(slug), {
      type: "hash", value: new Map(Object.entries(assignments)), expiresAt: Date.now() + ttlSeconds * 1000,
    });
    values.set("drawVersion", String(expectedVersion + 1));
    return true;
  }

  async atomicMarkOpened(slug: string, participantId: string, drawVersion: number, ttlSeconds: number): Promise<boolean> {
    const meta = this.getValid(REDIS_KEYS.eventMeta(slug));
    if (!meta || meta.type !== "hash") return false;
    const values = meta.value as Map<string, string>;
    if (values.get("status") !== "RELEASED" || Number(values.get("drawVersion") ?? "1") !== drawVersion) return false;
    const key = REDIS_KEYS.eventOpened(slug);
    let opened = this.getValid(key);
    if (!opened || opened.type !== "set") {
      opened = { type: "set", value: new Set<string>(), expiresAt: null };
      this.store.set(key, opened);
    }
    (opened.value as Set<string>).add(participantId);
    opened.expiresAt = Date.now() + ttlSeconds * 1000;
    return true;
  }

  clearAll(): void {
    this.store.clear();
  }
}

const globalRedisHolder = globalThis as unknown as {
  __atelierRedisAdapter?: AtelierRedisAdapter;
};

export function getRedis(): AtelierRedisAdapter {
  if (globalRedisHolder.__atelierRedisAdapter) {
    return globalRedisHolder.__atelierRedisAdapter;
  }
  const config = getServerConfig();
  if (config.useInMemoryMock) {
    globalRedisHolder.__atelierRedisAdapter = new TestOnlyMemoryRedisAdapter();
  } else {
    globalRedisHolder.__atelierRedisAdapter = new UpstashAdapter(
      config.upstashUrl!,
      config.upstashToken!
    );
  }
  return globalRedisHolder.__atelierRedisAdapter;
}

export function resetTestRedisStore(): void {
  const adapter = globalRedisHolder.__atelierRedisAdapter;
  if (adapter instanceof TestOnlyMemoryRedisAdapter) {
    adapter.clearAll();
  }
}
