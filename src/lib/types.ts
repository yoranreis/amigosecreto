export type EventStatus = "OPEN" | "RELEASED";

export type ApprovalStatus = "PENDING" | "APPROVED";

export interface EventMeta {
  id: string;
  slug: string;
  name: string;
  eventDate: string | null;
  giftBudget: string | null;
  status: EventStatus;
  drawVersion: number;
  createdAt: string;
  ttlSeconds: number;
}

/**
 * Participant record visible to the organizer before release.
 * Intentionally omits any session hash, recovery hash, assignment, or reveal indicator.
 */
export interface ParticipantRecord {
  id: string;
  name: string;
  normalizedName: string;
  status: ApprovalStatus;
  createdAt: string;
  isChild?: boolean;
  guardianId?: string | null;
}

/**
 * Private authentication credentials stored in a segregated Redis hash.
 * Never returned by any API endpoint.
 */
export interface ParticipantSecretRecord {
  participantId: string;
  sessionHash: string;
  recoverySalt: string;
  recoveryHash: string;
}

export interface ExclusionRule {
  fromId: string;
  toId: string;
}

export interface DrawFeasibility {
  valid: boolean;
  approvedCount: number;
  reason?: string;
}

/**
 * Organizer view strictly excludes assignments, reveal indicators, counts, and timestamps.
 */
export interface AdminEventView {
  meta: EventMeta;
  participants: ParticipantRecord[];
  exclusions: ExclusionRule[];
  feasibility: DrawFeasibility;
}

export interface PublicEventInfo {
  slug: string;
  name: string;
  eventDate: string | null;
  giftBudget: string | null;
  status: EventStatus;
  drawVersion: number;
}

export interface ManagedMemberView {
  participantId: string;
  participantName: string;
  approvalStatus: ApprovalStatus;
  hasOpened: boolean;
  isChild: boolean;
}

export interface ParticipantSelfView {
  participantId: string;
  participantName: string;
  approvalStatus: ApprovalStatus;
  eventStatus: EventStatus;
  hasOpened: boolean;
  children: ManagedMemberView[];
}
