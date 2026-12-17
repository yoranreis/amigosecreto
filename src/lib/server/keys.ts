export const REDIS_KEYS = {
  eventsIndex: "atelier:events:index",
  adminSession: (hash: string) => `atelier:admin:session:${hash}`,
  eventMeta: (slug: string) => `atelier:event:${slug}:meta`,
  eventParticipants: (slug: string) => `atelier:event:${slug}:participants`,
  eventSecrets: (slug: string) => `atelier:event:${slug}:secrets`,
  eventSession: (slug: string, hash: string) =>
    `atelier:event:${slug}:session:${hash}`,
  eventExclusions: (slug: string) => `atelier:event:${slug}:exclusions`,
  eventAssignments: (slug: string) => `atelier:event:${slug}:assignments`,
  eventOpened: (slug: string) => `atelier:event:${slug}:opened`,
  eventReleaseLock: (slug: string) => `atelier:event:${slug}:lock:release`,
  rateLimit: (bucket: string, identifierHash: string) =>
    `atelier:rl:${bucket}:${identifierHash}`,
} as const;

export const COOKIE_NAMES = {
  organizerSession: "atelier_org_session",
  participantSession: (slug: string) => `atelier_p_${slug.replace(/[^a-z0-9_-]/gi, "_")}`,
} as const;
