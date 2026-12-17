import crypto from "node:crypto";
import type { DrawFeasibility, ExclusionRule } from "../types";

export class DrawInfeasibleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DrawInfeasibleError";
  }
}

/**
 * Cryptographically secure Fisher-Yates shuffle using Node's crypto.randomInt.
 */
function secureShuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Builds directed allowed adjacency indices for participants 0..n-1.
 * Enforces no self-draw and respects all exclusion rules.
 */
function buildAdjacency(
  participantIds: readonly string[],
  exclusions: readonly ExclusionRule[]
): number[][] {
  const indexById = new Map<string, number>();
  participantIds.forEach((id, idx) => indexById.set(id, idx));

  const blocked = new Set<string>();
  for (const rule of exclusions) {
    const u = indexById.get(rule.fromId);
    const v = indexById.get(rule.toId);
    if (u !== undefined && v !== undefined) {
      blocked.add(`${u}:${v}`);
    }
  }

  const n = participantIds.length;
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (let u = 0; u < n; u++) {
    for (let v = 0; v < n; v++) {
      if (u === v) continue;
      if (blocked.has(`${u}:${v}`)) continue;
      adj[u].push(v);
    }
  }
  return adj;
}

/**
 * Exact Hopcroft-Karp Maximum Bipartite Matching over active left/right subsets.
 * Complexity: O(E * sqrt(V)).
 */
function hopcroftKarpSize(
  n: number,
  adj: number[][],
  activeLeft: boolean[],
  activeRight: boolean[]
): number {
  const pairU = new Int32Array(n).fill(-1);
  const pairV = new Int32Array(n).fill(-1);
  const dist = new Int32Array(n);
  const INF = 1e9;
  const queue = new Int32Array(n);

  function bfs(): boolean {
    let head = 0;
    let tail = 0;
    let foundAugmenting = false;

    for (let u = 0; u < n; u++) {
      if (activeLeft[u] && pairU[u] === -1) {
        dist[u] = 0;
        queue[tail++] = u;
      } else {
        dist[u] = INF;
      }
    }

    while (head < tail) {
      const u = queue[head++];
      const nextDist = dist[u] + 1;
      for (const v of adj[u]) {
        if (!activeRight[v]) continue;
        const matchedU = pairV[v];
        if (matchedU === -1) {
          foundAugmenting = true;
        } else if (dist[matchedU] === INF) {
          dist[matchedU] = nextDist;
          queue[tail++] = matchedU;
        }
      }
    }

    return foundAugmenting;
  }

  function dfs(u: number): boolean {
    for (const v of adj[u]) {
      if (!activeRight[v]) continue;
      const matchedU = pairV[v];
      if (
        matchedU === -1 ||
        (dist[matchedU] === dist[u] + 1 && dfs(matchedU))
      ) {
        pairU[u] = v;
        pairV[v] = u;
        return true;
      }
    }
    dist[u] = INF;
    return false;
  }

  let matching = 0;
  while (bfs()) {
    for (let u = 0; u < n; u++) {
      if (activeLeft[u] && pairU[u] === -1 && dfs(u)) {
        matching++;
      }
    }
  }
  return matching;
}

export function checkDrawFeasibility(
  participantIds: readonly string[],
  exclusions: readonly ExclusionRule[]
): DrawFeasibility {
  const uniqueIds = Array.from(new Set(participantIds));
  const n = uniqueIds.length;

  if (n < 2) {
    return {
      valid: false,
      approvedCount: n,
      reason: "É necessário ter pelo menos 2 participantes aprovados para iniciar o sorteio.",
    };
  }

  const adj = buildAdjacency(uniqueIds, exclusions);

  for (let u = 0; u < n; u++) {
    if (adj[u].length === 0) {
      return {
        valid: false,
        approvedCount: n,
        reason:
          "As restrições atuais impedem que um ou mais participantes tenham opções válidas de sorteio.",
      };
    }
  }

  const activeLeft = new Array<boolean>(n).fill(true);
  const activeRight = new Array<boolean>(n).fill(true);
  const maxMatching = hopcroftKarpSize(n, adj, activeLeft, activeRight);

  if (maxMatching < n) {
    return {
      valid: false,
      approvedCount: n,
      reason:
        "Não existe uma combinação completa que respeite todas as restrições cadastradas. Remova ou ajuste alguma restrição.",
    };
  }

  return { valid: true, approvedCount: n };
}

/**
 * Generates a complete, cryptographically random, guaranteed-valid Secret Santa assignment.
 *
 * Guarantees:
 * - Zero self-draws
 * - Perfect bijection (every participant draws and is drawn exactly once)
 * - Respects 100% of exclusion rules
 * - Never gets stuck on the final participant (verified at each choice via Hopcroft-Karp)
 * - Driven exclusively by Node.js CSPRNG (crypto.randomInt)
 */
export function generateSecureDraw(
  participantIds: readonly string[],
  exclusions: readonly ExclusionRule[]
): Record<string, string> {
  const uniqueIds = Array.from(new Set(participantIds));
  const feasibility = checkDrawFeasibility(uniqueIds, exclusions);
  if (!feasibility.valid) {
    throw new DrawInfeasibleError(
      feasibility.reason || "Não foi possível gerar um sorteio válido."
    );
  }

  const n = uniqueIds.length;
  const adj = buildAdjacency(uniqueIds, exclusions);
  const activeLeft = new Array<boolean>(n).fill(true);
  const activeRight = new Array<boolean>(n).fill(true);
  const assignmentIdx = new Int32Array(n).fill(-1);

  // Randomize participant order while breaking ties toward MRV (fewest remaining options)
  const shuffledOrder = secureShuffle(Array.from({ length: n }, (_, i) => i));
  let remaining = n;

  while (remaining > 0) {
    // Pick the unassigned giver with the smallest valid candidate degree (MRV)
    // using the CSPRNG shuffledOrder for tie-breaking.
    let chosenU = -1;
    let bestDegree = Infinity;
    for (const u of shuffledOrder) {
      if (!activeLeft[u]) continue;
      let deg = 0;
      for (const v of adj[u]) {
        if (activeRight[v]) deg++;
      }
      if (deg < bestDegree) {
        bestDegree = deg;
        chosenU = u;
        if (deg === 1) break;
      }
    }

    const candidates = secureShuffle(adj[chosenU].filter((v) => activeRight[v]));
    activeLeft[chosenU] = false;
    remaining--;

    let pickedV = -1;
    for (const v of candidates) {
      activeRight[v] = false;
      if (
        remaining === 0 ||
        hopcroftKarpSize(n, adj, activeLeft, activeRight) === remaining
      ) {
        pickedV = v;
        break;
      }
      activeRight[v] = true;
    }

    if (pickedV === -1) {
      throw new DrawInfeasibleError(
        "Falha inesperada na consistência do emparelhamento."
      );
    }

    assignmentIdx[chosenU] = pickedV;
  }

  // Final defensive invariant verification before returning
  const result: Record<string, string> = {};
  const seenReceivers = new Set<string>();
  const exclusionSet = new Set(exclusions.map((e) => `${e.fromId}:${e.toId}`));

  for (let u = 0; u < n; u++) {
    const giverId = uniqueIds[u];
    const receiverId = uniqueIds[assignmentIdx[u]];
    if (!receiverId || giverId === receiverId) {
      throw new DrawInfeasibleError("Violação de invariante: auto-sorteio detectado.");
    }
    if (seenReceivers.has(receiverId)) {
      throw new DrawInfeasibleError("Violação de invariante: destinatário duplicado.");
    }
    if (exclusionSet.has(`${giverId}:${receiverId}`)) {
      throw new DrawInfeasibleError("Violação de invariante: restrição violada.");
    }
    seenReceivers.add(receiverId);
    result[giverId] = receiverId;
  }

  return result;
}
