"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { BrandMark, HairlineDivider } from "@/components/atelier/BrandMark";
import {
  CheckIcon,
  ChildStarIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  FastForwardIcon,
  GiftBoxIcon,
  KeyIcon,
  PlusIcon,
  ReplayIcon,
  ShieldLockIcon,
  SoundOffIcon,
  SoundOnIcon,
  SparklesIcon,
  KeepsakeCornerFiligree,
} from "@/components/atelier/AtelierIcons";
import { GiftStage } from "@/components/scene/GiftStage";
import type { RevealStage } from "@/components/scene/CelebrationEffects3D";
import { atelierSound } from "@/lib/audio/atelier-sound";
import type {
  ManagedMemberView,
  ParticipantSelfView,
  PublicEventInfo,
} from "@/lib/types";

type JourneyStep =
  | "invite"
  | "register"
  | "recover"
  | "confirm"
  | "waiting"
  | "ready"
  | "opening"
  | "celebrating"
  | "revealed";

interface ParticipantExperienceProps {
  initialEvent: PublicEventInfo;
  initialParticipant: ParticipantSelfView | null;
}

const POLL_INTERVAL_MS = 10_000;
const MAX_CHILDREN = 5;

function formatRecoveryInput(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
  const chunks: string[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    chunks.push(clean.slice(i, i + 4));
  }
  return chunks.join("-");
}

function getManagedMembers(p: ParticipantSelfView | null): ManagedMemberView[] {
  if (!p) return [];
  return [
    {
      participantId: p.participantId,
      participantName: p.participantName,
      approvalStatus: p.approvalStatus,
      hasOpened: p.hasOpened,
      isChild: false,
    },
    ...(p.children ?? []),
  ];
}

function pickInitialMember(
  eventStatus: PublicEventInfo["status"],
  p: ParticipantSelfView | null
): ManagedMemberView | null {
  const all = getManagedMembers(p);
  if (all.length === 0) return null;
  if (eventStatus === "RELEASED") {
    const firstApproved = all.find((m) => m.approvalStatus === "APPROVED");
    if (firstApproved) return firstApproved;
  }
  return all[0];
}

function resolveMemberStep(
  eventStatus: PublicEventInfo["status"],
  member: ManagedMemberView
): JourneyStep {
  if (eventStatus === "OPEN") {
    return "waiting";
  }
  if (member.approvalStatus !== "APPROVED") {
    return "waiting";
  }
  if (member.hasOpened) {
    return "revealed";
  }
  return "ready";
}

export function ParticipantExperience({
  initialEvent,
  initialParticipant,
}: ParticipantExperienceProps) {
  const [event, setEvent] = useState<PublicEventInfo>(initialEvent);
  const [participant, setParticipant] = useState<ParticipantSelfView | null>(
    initialParticipant
  );

  const initialChosen = pickInitialMember(initialEvent.status, initialParticipant);
  const [activeMemberId, setActiveMemberId] = useState<string>(
    initialChosen?.participantId ?? ""
  );

  const members = useMemo(() => getManagedMembers(participant), [participant]);
  const activeMember = useMemo(() => {
    if (members.length === 0) return null;
    return (
      members.find((m) => m.participantId === activeMemberId) ?? members[0]
    );
  }, [members, activeMemberId]);

  const [step, setStep] = useState<JourneyStep>(() => {
    if (!initialChosen) return "invite";
    return resolveMemberStep(initialEvent.status, initialChosen);
  });

  // Registration & optional children state
  const [nameInput, setNameInput] = useState("");
  const [childrenInputs, setChildrenInputs] = useState<string[]>([]);
  const [recoveryInput, setRecoveryInput] = useState("");
  const [oneTimeRecoveryCode, setOneTimeRecoveryCode] = useState<string | null>(
    null
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add child directly from waiting room while event is OPEN
  const [addingChildInWait, setAddingChildInWait] = useState(false);
  const [waitChildName, setWaitChildName] = useState("");

  // Private reveal results strictly held in transient React memory (never LocalStorage/cookie/cache)
  const [revealedByMember, setRevealedByMember] = useState<Record<string, string>>(
    {}
  );
  const [visibleByMember, setVisibleByMember] = useState<Record<string, boolean>>(
    {}
  );
  const [loadingReveal, setLoadingReveal] = useState(false);
  const [skipToken, setSkipToken] = useState(0);
  const [muted, setMuted] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // QA Privacy Hardening: Auto-veil any visible drawn name whenever user locks screen or switches app
  useEffect(() => {
    const onVisibilityPrivacy = () => {
      if (document.visibilityState === "hidden") {
        setVisibleByMember({});
      }
    };
    document.addEventListener("visibilitychange", onVisibilityPrivacy);
    return () => document.removeEventListener("visibilitychange", onVisibilityPrivacy);
  }, []);

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    atelierSound.setMuted(next);
  };

  // Immediate + visibility-aware moderate polling in the waiting room (stops once released)
  useEffect(() => {
    if (step !== "waiting" || !participant) return;
    if (event.status === "RELEASED") return;

    let timer: number | null = null;

    const pollStatus = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch(`/api/events/${event.slug}/me`, {
          cache: "no-store",
        });
        if (!res.ok || !isMountedRef.current) return;
        const data = (await res.json()) as {
          authenticated: boolean;
          event: PublicEventInfo;
          participant?: ParticipantSelfView;
        };
        if (!isMountedRef.current) return;
        setEvent(data.event);
        if (data.authenticated && data.participant) {
          setParticipant(data.participant);
          const nextMembers = getManagedMembers(data.participant);
          let current =
            nextMembers.find((m) => m.participantId === activeMemberId) ??
            nextMembers[0];
          if (
            data.event.status === "RELEASED" &&
            current.approvalStatus !== "APPROVED"
          ) {
            const firstApproved = nextMembers.find(
              (m) => m.approvalStatus === "APPROVED"
            );
            if (firstApproved) {
              current = firstApproved;
              setActiveMemberId(firstApproved.participantId);
            }
          }
          const nextStep = resolveMemberStep(data.event.status, current);
          if (nextStep !== "waiting") {
            setStep(nextStep);
          }
        }
      } catch {
        // Silent transient retry on next interval
      }
    };

    // Poll once immediately on entering waiting room (eliminates 10s delay if released while copying code)
    pollStatus();
    timer = window.setInterval(pollStatus, POLL_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        pollStatus();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      if (timer !== null) window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [step, participant, event.slug, event.status, activeMemberId]);

  // A cancelled draw must never remain visible after the event changes.
  useEffect(() => {
    if (event.status !== "RELEASED") return;
    let disposed = false;
    let checking = false;
    const checkRound = async () => {
      if (disposed || checking || document.visibilityState === "hidden") return;
      checking = true;
      try {
        const res = await fetch(`/api/events/${event.slug}/public`, { cache: "no-store" });
        if (!res.ok || disposed) return;
        const data = (await res.json()) as { event: PublicEventInfo };
        if (!disposed && (data.event.status !== event.status || data.event.drawVersion !== event.drawVersion)) {
          setRevealedByMember({});
          setVisibleByMember({});
          window.location.reload();
        }
      } catch {
        // Retry after connectivity returns.
      } finally {
        checking = false;
      }
    };
    const timer = window.setInterval(checkRound, POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", checkRound);
    window.addEventListener("focus", checkRound);
    void checkRound();
    return () => {
      disposed = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", checkRound);
      window.removeEventListener("focus", checkRound);
    };
  }, [event.slug, event.status, event.drawVersion]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const cleanChildren = childrenInputs
        .map((n) => n.trim())
        .filter((n) => n.length > 0);

      const res = await fetch(`/api/events/${event.slug}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: nameInput,
          childrenNames: cleanChildren,
        }),
      });
      const data = (await res.json()) as {
        participantId?: string;
        participantName?: string;
        approvalStatus?: "PENDING" | "APPROVED";
        children?: ManagedMemberView[];
        recoveryCode?: string;
        error?: string;
      };
      if (
        !res.ok ||
        !data.recoveryCode ||
        !data.participantName ||
        !data.participantId
      ) {
        setErrorMsg(data.error || "Não foi possível concluir sua inscrição.");
        return;
      }

      const nextSelf: ParticipantSelfView = {
        participantId: data.participantId,
        participantName: data.participantName,
        approvalStatus: data.approvalStatus ?? "PENDING",
        eventStatus: event.status,
        hasOpened: false,
        children: data.children ?? [],
      };
      setParticipant(nextSelf);
      setActiveMemberId(data.participantId);
      setOneTimeRecoveryCode(data.recoveryCode);
      setNameInput("");
      setChildrenInputs([]);
      setStep("confirm");
    } catch {
      setErrorMsg("Falha de conexão. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddChildInWaiting = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/events/${event.slug}/children`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: waitChildName }),
      });
      const data = (await res.json()) as {
        child?: ManagedMemberView;
        error?: string;
      };
      if (!res.ok || !data.child) {
        setErrorMsg(data.error || "Não foi possível adicionar a criança.");
        return;
      }
      setParticipant((prev) =>
        prev
          ? {
              ...prev,
              children: [...(prev.children ?? []), data.child!],
            }
          : prev
      );
      setWaitChildName("");
      setAddingChildInWait(false);
    } catch {
      setErrorMsg("Falha de conexão ao cadastrar criança.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/events/${event.slug}/recover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recoveryCode: recoveryInput }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(
          data.error || "Código secreto inválido ou não encontrado neste evento."
        );
        return;
      }

      const meRes = await fetch(`/api/events/${event.slug}/me`, {
        cache: "no-store",
      });
      if (!meRes.ok) {
        setErrorMsg("Não foi possível restaurar sua sessão agora.");
        return;
      }
      const meData = (await meRes.json()) as {
        authenticated: boolean;
        event: PublicEventInfo;
        participant?: ParticipantSelfView;
      };
      if (!meData.authenticated || !meData.participant) {
        setErrorMsg("Não foi possível validar sua sessão restaurada.");
        return;
      }

      setEvent(meData.event);
      setParticipant(meData.participant);
      const chosen = pickInitialMember(meData.event.status, meData.participant)!;
      setActiveMemberId(chosen.participantId);
      setRecoveryInput("");
      setRevealedByMember({});
      setVisibleByMember({});
      setStep(resolveMemberStep(meData.event.status, chosen));
    } catch {
      setErrorMsg("Falha de conexão. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyRecoveryCode = async () => {
    if (!oneTimeRecoveryCode) return;
    try {
      await navigator.clipboard.writeText(oneTimeRecoveryCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2400);
    } catch {
      setErrorMsg("Não foi possível copiar automaticamente. Anote o código acima.");
    }
  };

  const fetchPrivateResult = useCallback(
    async (memberId: string): Promise<string | null> => {
      setErrorMsg(null);
      setLoadingReveal(true);
      try {
        const res = await fetch(`/api/events/${event.slug}/reveal`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({ participantId: memberId }),
        });
        const data = (await res.json()) as {
          recipientName?: string;
          drawVersion?: number;
          error?: string;
        };
        if (!res.ok || !data.recipientName) {
          setErrorMsg(
            data.error || "Não foi possível revelar seu amigo secreto neste momento."
          );
          return null;
        }
        if (data.drawVersion !== event.drawVersion) {
          setRevealedByMember({});
          setVisibleByMember({});
          window.location.reload();
          return null;
        }
        setRevealedByMember((prev) => ({
          ...prev,
          [memberId]: data.recipientName!,
        }));
        setParticipant((prev) => {
          if (!prev) return prev;
          if (prev.participantId === memberId) {
            return { ...prev, hasOpened: true };
          }
          return {
            ...prev,
            children: (prev.children ?? []).map((c) =>
              c.participantId === memberId ? { ...c, hasOpened: true } : c
            ),
          };
        });
        return data.recipientName;
      } catch {
        setErrorMsg("Falha de conexão ao consultar seu resultado.");
        return null;
      } finally {
        setLoadingReveal(false);
      }
    },
    [event.slug, event.drawVersion]
  );

  const handleSelectMember = (member: ManagedMemberView) => {
    if (step === "opening" || step === "celebrating") return;
    setErrorMsg(null);
    setActiveMemberId(member.participantId);
    // Veil ALL visible names whenever switching between family members
    setVisibleByMember({});
    setStep(resolveMemberStep(event.status, member));
  };

  const handleStartReveal = async () => {
    if (!activeMember) return;
    const memberId = activeMember.participantId;
    const name = await fetchPrivateResult(memberId);
    if (!name) return;

    setVisibleByMember({ [memberId]: true });
    setStep("opening");
    atelierSound.playFullRevealSequence();
  };

  const handleToggleRevealOnRevisit = async () => {
    if (!activeMember) return;
    const memberId = activeMember.participantId;
    const currentlyVisible = Boolean(visibleByMember[memberId]);
    if (currentlyVisible) {
      setVisibleByMember({});
      return;
    }
    const fetched = await fetchPrivateResult(memberId);
    if (!fetched) return;
    setVisibleByMember({ [memberId]: true });
  };

  const handleReplayOpening = async () => {
    if (!activeMember) return;
    const memberId = activeMember.participantId;
    const name = await fetchPrivateResult(memberId);
    if (!name) return;
    setVisibleByMember({ [memberId]: true });
    setStep("opening");
    atelierSound.playFullRevealSequence();
  };

  const handleEnterCelebration = useCallback(() => {
    setStep((prev) => (prev === "opening" ? "celebrating" : prev));
  }, []);

  const handleRevealCard = useCallback(() => {
    setStep("revealed");
  }, []);

  const handleSequenceComplete = useCallback(() => {
    setStep("revealed");
  }, []);

  // Graphics-independent safety guarantee synced to snappy 2.35s choreography
  useEffect(() => {
    if (step !== "opening" && step !== "celebrating") return;
    const celebrationFailsafe =
      step === "opening"
        ? window.setTimeout(() => {
            setStep((prev) => (prev === "opening" ? "celebrating" : prev));
          }, 950)
        : null;
    const revealFailsafe = window.setTimeout(
      () => {
        setStep("revealed");
      },
      step === "opening" ? 2850 : 1900
    );

    return () => {
      if (celebrationFailsafe !== null) window.clearTimeout(celebrationFailsafe);
      window.clearTimeout(revealFailsafe);
    };
  }, [step]);

  const sceneStage: RevealStage =
    step === "opening"
      ? "opening"
      : step === "celebrating"
      ? "celebrating"
      : step === "revealed"
      ? "revealed"
      : step === "ready"
      ? "ready"
      : "waiting";

  const showInteractiveStage =
    step === "waiting" ||
    step === "ready" ||
    step === "opening" ||
    step === "celebrating" ||
    step === "revealed";

  const activeFirstName = activeMember?.participantName.split(" ")[0] ?? "";
  const activeRecipientName = activeMember
    ? revealedByMember[activeMember.participantId] ?? null
    : null;
  const activeNameVisible = activeMember
    ? Boolean(visibleByMember[activeMember.participantId])
    : false;
  const approvedMembers = members.filter((m) => m.approvalStatus === "APPROVED");
  const showFamilySwitcher =
    event.status === "RELEASED" &&
    members.length > 1 &&
    approvedMembers.length >= 1 &&
    (step === "ready" || step === "revealed" || step === "waiting");

  return (
    <main className="relative flex min-h-dvh flex-col justify-between overflow-hidden px-5 safe-top safe-bottom sm:px-8">
      {/* Persistent 3D / Fallback 2D Stage */}
      {showInteractiveStage && (
        <GiftStage
          stage={sceneStage}
          skipToken={skipToken}
          onEnterCelebration={handleEnterCelebration}
          onRevealCard={handleRevealCard}
          onSequenceComplete={handleSequenceComplete}
        />
      )}

      {/* Top Subtle Editorial Header */}
      <header className="relative z-20 mx-auto w-full max-w-xl space-y-3 pt-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <BrandMark className="shrink-0 text-champagne" size={26} />
            <span className="truncate text-[11px] font-semibold uppercase tracking-[0.18em] text-champagne-light">
              {event.name}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {(step === "opening" || step === "celebrating") && (
              <button
                type="button"
                onClick={() => setSkipToken((n) => n + 1)}
                className="atelier-ghost-btn inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[11px] font-semibold uppercase tracking-[0.12em]"
              >
                <FastForwardIcon size={13} className="text-champagne" />
                <span>Pular</span>
              </button>
            )}
            {(step === "ready" ||
              step === "opening" ||
              step === "celebrating" ||
              step === "revealed") && (
              <button
                type="button"
                onClick={toggleSound}
                aria-label={muted ? "Ativar som sutil" : "Silenciar som"}
                className="atelier-ghost-btn inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[11px] font-semibold uppercase tracking-[0.12em]"
              >
                {muted ? (
                  <SoundOffIcon size={15} className="text-ivory/75" />
                ) : (
                  <SoundOnIcon size={15} className="text-champagne" />
                )}
                <span>{muted ? "Mudo" : "Som"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Minimal Family Switcher — shown ONLY when parent registered children */}
        {showFamilySwitcher && (
          <nav
            aria-label="Participantes neste aparelho"
            className="flex items-center justify-center gap-2 overflow-x-auto pb-1"
          >
            {approvedMembers.map((m) => {
              const isSelected = m.participantId === activeMember?.participantId;
              const label = m.participantName.split(" ")[0];
              return (
                <button
                  key={m.participantId}
                  type="button"
                  data-testid={`member-tab-${m.participantId}`}
                  onClick={() => handleSelectMember(m)}
                  className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-semibold tracking-wide transition ${
                    isSelected
                      ? "border-champagne bg-champagne/22 text-ivory shadow-[0_6px_18px_rgba(0,0,0,0.28)]"
                      : "border-champagne/30 bg-emerald-dark/70 text-ivory/80 hover:border-champagne/60 hover:text-ivory"
                  }`}
                >
                  {m.isChild ? (
                    <ChildStarIcon size={13} className="text-champagne-light" />
                  ) : (
                    !m.hasOpened && (
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-champagne"
                      />
                    )
                  )}
                  <span>{label}</span>
                  {m.isChild && !m.hasOpened && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-champagne"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Main Narrative Viewport (strictly single-mounted active step — zero ghost stacking) */}
      <div className="relative z-20 mx-auto flex w-full max-w-md flex-1 flex-col justify-between py-4">
          {/* ============ STATE 01: CONVITE WITH VISUAL PREVIEW ============ */}
          {step === "invite" && (
            <motion.section
              key="invite"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              className="my-auto flex flex-col items-center text-center"
            >
              {/* Framed Editorial Gift Preview */}
              <div className="mb-6 w-full max-w-[260px] overflow-hidden rounded-2xl border border-champagne/35 bg-emerald-dark/65 p-1.5 shadow-[0_22px_48px_-14px_rgba(2,12,9,0.78)]">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl">
                  <Image
                    src="/images/atelier-gift-preview.jpg"
                    alt="Caixa de presente do Atelier Secreto"
                    fill
                    priority
                    sizes="260px"
                    className="object-cover"
                  />
                </div>
              </div>

              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-champagne">
                <SparklesIcon size={13} />
                <span>Convite Privado · Amigo Secreto</span>
              </p>

              <h1 className="mt-3 font-serif text-4xl font-medium leading-[1.1] text-ivory sm:text-5xl">
                {event.name}
              </h1>

              {(event.eventDate || event.giftBudget) && (
                <p className="mt-3 text-sm font-medium text-champagne-light">
                  {[event.eventDate, event.giftBudget].filter(Boolean).join(" · ")}
                </p>
              )}

              <HairlineDivider className="my-6" />

              {event.status === "OPEN" ? (
                <>
                  <p className="max-w-xs text-sm leading-relaxed text-ivory/82">
                    Confirme seu nome para entrar no sorteio. Pais também podem
                    cadastrar seus filhos no mesmo acesso, se desejarem.
                  </p>

                  <div className="mt-8 w-full space-y-3.5">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setStep("register");
                      }}
                      className="atelier-cta inline-flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-xs font-bold uppercase tracking-[0.16em]"
                    >
                      <GiftBoxIcon size={17} />
                      <span>Participar do sorteio</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setStep("recover");
                      }}
                      className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 text-xs font-medium text-ivory/80 underline decoration-champagne/45 underline-offset-4 transition hover:text-ivory"
                    >
                      <KeyIcon size={14} className="text-champagne" />
                      <span>Já me inscrevi · usar código secreto</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="max-w-xs text-sm leading-relaxed text-ivory/85">
                    As inscrições foram encerradas e o sorteio está liberado.
                    Informe seu código secreto individual para restaurar seu
                    acesso neste aparelho.
                  </p>

                  <div className="mt-8 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setStep("recover");
                      }}
                      className="atelier-cta inline-flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-xs font-bold uppercase tracking-[0.15em]"
                    >
                      <KeyIcon size={16} />
                      <span>Usar meu código secreto</span>
                    </button>
                  </div>
                </>
              )}
            </motion.section>
          )}

          {/* ============ STATE 02: INSCRIÇÃO (COM FILHOS OPCIONAL) ============ */}
          {step === "register" && (
            <motion.section
              key="register"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className="my-auto flex flex-col items-center text-center"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-champagne">
                Assinatura do Convite
              </p>

              <h1 className="mt-2.5 font-serif text-3xl font-medium leading-tight text-ivory sm:text-4xl">
                Como o grupo reconhece o seu nome?
              </h1>

              <form onSubmit={handleRegister} className="mt-8 w-full space-y-6">
                <div>
                  <label htmlFor="participant-name" className="sr-only">
                    Seu nome
                  </label>
                  <input
                    id="participant-name"
                    type="text"
                    required
                    autoFocus
                    autoComplete="name"
                    maxLength={60}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Ex.: Matheus Oliveira"
                    className="atelier-underline-input w-full py-3 text-center font-serif text-3xl font-medium text-ivory"
                  />
                  <p className="mt-2.5 text-xs leading-relaxed text-ivory/72">
                    Use sobrenome se houver nomes repetidos no grupo.
                  </p>
                </div>

                {/* Optional Children Registration */}
                <div className="space-y-3 border-t border-champagne/22 pt-5">
                  {childrenInputs.length > 0 && (
                    <div className="space-y-3">
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-champagne-light">
                        <ChildStarIcon size={13} />
                        <span>Filhos participantes (no seu mesmo acesso)</span>
                      </p>
                      {childrenInputs.map((childVal, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            required
                            maxLength={60}
                            aria-label={`Nome do filho ${idx + 1}`}
                            value={childVal}
                            onChange={(e) => {
                              const next = [...childrenInputs];
                              next[idx] = e.target.value;
                              setChildrenInputs(next);
                            }}
                            placeholder={`Nome da criança ${idx + 1}`}
                            className="atelier-underline-input flex-1 py-2 text-center font-serif text-xl font-medium text-ivory"
                          />
                          <button
                            type="button"
                            aria-label={`Remover criança ${idx + 1}`}
                            onClick={() =>
                              setChildrenInputs((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="min-h-[40px] cursor-pointer px-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#F2B5C0]"
                          >
                            Remover
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {childrenInputs.length < MAX_CHILDREN && (
                    <button
                      type="button"
                      onClick={() => setChildrenInputs((prev) => [...prev, ""])}
                      className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 text-xs font-semibold text-champagne-light underline decoration-champagne/45 underline-offset-4 transition hover:text-ivory"
                    >
                      <PlusIcon size={14} />
                      <span>
                        {childrenInputs.length === 0
                          ? "Cadastrar filho(a) junto comigo (opcional)"
                          : "Adicionar outro filho(a)"}
                      </span>
                    </button>
                  )}
                </div>

                {errorMsg && (
                  <p role="alert" className="text-sm font-medium text-[#F5BFC9]">
                    {errorMsg}
                  </p>
                )}

                <div className="space-y-3 pt-1">
                  <button
                    type="submit"
                    disabled={submitting || nameInput.trim().length < 2}
                    className="atelier-cta inline-flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-xs font-bold uppercase tracking-[0.16em]"
                  >
                    <CheckIcon size={16} />
                    <span>
                      {submitting
                        ? "Criando acesso privado..."
                        : "Confirmar minha presença"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setStep("invite");
                    }}
                    className="min-h-[44px] w-full cursor-pointer text-xs font-semibold uppercase tracking-[0.14em] text-ivory/72 hover:text-ivory"
                  >
                    Voltar
                  </button>
                </div>
              </form>
            </motion.section>
          )}

          {/* ============ STATE 02B: RECUPERAÇÃO POR CÓDIGO SECRETO ============ */}
          {step === "recover" && (
            <motion.section
              key="recover"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className="my-auto flex flex-col items-center text-center"
            >
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-full border border-champagne/40 bg-champagne/12 text-champagne-light">
                <KeyIcon size={20} />
              </div>

              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-champagne">
                Chave Pessoal
              </p>

              <h1 className="mt-2.5 font-serif text-3xl font-medium leading-tight text-ivory sm:text-4xl">
                Recupere seu acesso privado
              </h1>

              <p className="mt-3 max-w-xs text-sm leading-relaxed text-ivory/78">
                Digite o código secreto de 16 caracteres que você recebeu ao se
                inscrever.
              </p>

              <form onSubmit={handleRecover} className="mt-8 w-full space-y-6">
                <div>
                  <label htmlFor="recovery-code" className="sr-only">
                    Código secreto de recuperação
                  </label>
                  <input
                    id="recovery-code"
                    type="text"
                    required
                    autoFocus
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={19}
                    value={recoveryInput}
                    onChange={(e) =>
                      setRecoveryInput(formatRecoveryInput(e.target.value))
                    }
                    placeholder="XXXX-XXXX-XXXX-XXXX"
                    className="atelier-underline-input w-full py-3 text-center font-mono text-lg font-semibold tracking-[0.16em] text-champagne-light"
                  />
                </div>

                {errorMsg && (
                  <p role="alert" className="text-sm font-medium text-[#F5BFC9]">
                    {errorMsg}
                  </p>
                )}

                <div className="space-y-3 pt-1">
                  <button
                    type="submit"
                    disabled={submitting || recoveryInput.replace(/-/g, "").length < 16}
                    className="atelier-cta inline-flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-xs font-bold uppercase tracking-[0.16em]"
                  >
                    <ShieldLockIcon size={16} />
                    <span>
                      {submitting ? "Verificando código..." : "Restaurar meu acesso"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setStep("invite");
                    }}
                    className="min-h-[44px] w-full cursor-pointer text-xs font-semibold uppercase tracking-[0.14em] text-ivory/72 hover:text-ivory"
                  >
                    Voltar
                  </button>
                </div>
              </form>
            </motion.section>
          )}

          {/* ============ STATE 03: CONFIRMAÇÃO & CÓDIGO SECRETO ============ */}
          {step === "confirm" && oneTimeRecoveryCode && participant && (
            <motion.section
              key="confirm"
              initial={{ opacity: 0, scale: 0.97, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              className="my-auto flex flex-col items-center text-center"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-champagne">
                Inscrição Registrada
              </p>

              <h1 className="mt-2 font-serif text-3xl font-medium text-ivory sm:text-4xl">
                Guarde seu código secreto, {activeFirstName}.
              </h1>

              {/* Tactile Cotton Stationery Card with Gold Filigree Corners */}
              <div className="atelier-paper relative mt-6 w-full rounded-2xl p-3">
                <div className="relative rounded-xl border border-champagne/60 px-5 py-6">
                  <KeepsakeCornerFiligree />

                  <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-deep/75">
                    <KeyIcon size={14} />
                    <span>Código Individual de Recuperação</span>
                  </p>

                  <p
                    data-testid="recovery-code-display"
                    className="mt-4 select-all font-mono text-lg font-semibold tracking-[0.12em] text-emerald-deep sm:text-xl"
                  >
                    {oneTimeRecoveryCode}
                  </p>

                  <button
                    type="button"
                    onClick={handleCopyRecoveryCode}
                    className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border border-emerald-deep/30 bg-emerald-deep/5 px-5 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-deep transition hover:border-emerald-deep/65 hover:bg-emerald-deep/10"
                  >
                    {copiedCode ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                    <span>{copiedCode ? "Código copiado" : "Copiar código"}</span>
                  </button>

                  {participant.children.length > 0 && (
                    <p className="mt-4 text-xs font-semibold text-emerald-deep/90">
                      Cadastrados neste acesso: {participant.participantName}
                      {participant.children
                        .map((c) => `, ${c.participantName}`)
                        .join("")}
                      .
                    </p>
                  )}

                  <p className="mt-4 text-xs leading-relaxed text-emerald-deep/80">
                    Este código é exibido <strong>apenas uma vez</strong>. Ele
                    permite recuperar seu acesso caso troque de celular. Nunca o
                    compartilhe com ninguém.
                  </p>
                </div>
              </div>

              {errorMsg && (
                <p role="alert" className="mt-3 text-sm font-medium text-[#F5BFC9]">
                  {errorMsg}
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  setOneTimeRecoveryCode(null);
                  setStep("waiting");
                }}
                className="atelier-cta mt-6 inline-flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-xs font-bold uppercase tracking-[0.15em]"
              >
                <CheckIcon size={16} />
                <span>Guardei meu código · continuar</span>
              </button>
            </motion.section>
          )}

          {/* ============ STATE 04: ESPERA ============ */}
          {step === "waiting" && participant && activeMember && (
            <motion.section
              key="waiting"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="flex flex-1 flex-col justify-between text-center"
            >
              <div className="pt-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-champagne atelier-text-legible">
                  {event.status === "RELEASED" &&
                  activeMember.approvalStatus !== "APPROVED"
                    ? "Inscrições Encerradas"
                    : activeMember.approvalStatus === "APPROVED"
                    ? "Presença Confirmada"
                    : "Sala de Espera"}
                </p>
                <h1 className="mt-2 font-serif text-4xl font-medium text-ivory atelier-text-legible">
                  Olá, {activeFirstName}.
                </h1>
                {participant.children.length > 0 && (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-champagne-light atelier-text-legible">
                    <ChildStarIcon size={13} />
                    <span>
                      Crianças neste acesso:{" "}
                      {participant.children.map((c) => c.participantName).join(", ")}
                    </span>
                  </p>
                )}
              </div>

              {/* Breathing focal center for the 3D Gift Box */}
              <div className="my-auto h-52 sm:h-60" aria-hidden="true" />

              <div className="space-y-3 pb-2">
                {event.status === "RELEASED" &&
                activeMember.approvalStatus !== "APPROVED" ? (
                  <p className="mx-auto max-w-xs text-sm leading-relaxed text-ivory/85">
                    O sorteio foi liberado sem incluir esta inscrição na lista
                    aprovada. Fale com o organizador caso isso tenha sido um
                    engano.
                  </p>
                ) : activeMember.approvalStatus === "APPROVED" ? (
                  <>
                    <div className="inline-flex items-center gap-2 rounded-full border border-champagne/40 bg-emerald-dark/75 px-4 py-2 text-xs font-semibold text-champagne-light backdrop-blur-md">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-champagne" />
                      Aguardando liberação do sorteio
                    </div>
                    <p className="mx-auto max-w-xs text-xs leading-relaxed text-ivory/80 atelier-text-legible">
                      Sua participação foi confirmada. Quando o organizador
                      liberar o sorteio, abra este link e seu presente estará
                      pronto aqui.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="inline-flex items-center gap-2 rounded-full border border-champagne/35 bg-emerald-dark/75 px-4 py-2 text-xs font-semibold text-ivory backdrop-blur-md">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-champagne" />
                      Aguardando aprovação do organizador
                    </div>
                    <p className="mx-auto max-w-xs text-xs leading-relaxed text-ivory/80 atelier-text-legible">
                      Assim que o organizador conferir seu nome e liberar o
                      sorteio, esta tela será atualizada automaticamente.
                    </p>
                  </>
                )}

                {event.status === "OPEN" &&
                  participant.children.length < MAX_CHILDREN && (
                    <div className="pt-2">
                      {!addingChildInWait ? (
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMsg(null);
                            setAddingChildInWait(true);
                          }}
                          className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 text-xs font-semibold text-champagne-light underline decoration-champagne/45 underline-offset-4 hover:text-ivory"
                        >
                          <PlusIcon size={14} />
                          <span>Cadastrar filho(a) neste acesso</span>
                        </button>
                      ) : (
                        <form
                          onSubmit={handleAddChildInWaiting}
                          className="mx-auto mt-2 max-w-xs space-y-3 rounded-xl border border-champagne/35 bg-emerald-dark/88 p-4 backdrop-blur-md"
                        >
                          <input
                            type="text"
                            required
                            maxLength={60}
                            aria-label="Nome da criança"
                            value={waitChildName}
                            onChange={(e) => setWaitChildName(e.target.value)}
                            placeholder="Nome da criança"
                            className="atelier-underline-input w-full py-1.5 text-center font-serif text-xl font-medium text-ivory"
                          />
                          {errorMsg && (
                            <p role="alert" className="text-xs font-medium text-[#F5BFC9]">
                              {errorMsg}
                            </p>
                          )}
                          <div className="flex justify-center gap-2 pt-1">
                            <button
                              type="submit"
                              disabled={submitting || waitChildName.trim().length < 2}
                              className="atelier-cta min-h-[40px] cursor-pointer rounded-full px-5 text-xs font-bold uppercase tracking-[0.12em]"
                            >
                              {submitting ? "Salvando..." : "Adicionar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAddingChildInWait(false);
                                setWaitChildName("");
                                setErrorMsg(null);
                              }}
                              className="min-h-[40px] cursor-pointer px-3 text-xs font-semibold uppercase tracking-[0.12em] text-ivory/75"
                            >
                              Cancelar
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
              </div>
            </motion.section>
          )}

          {/* ============ STATE 05: SORTEIO DISPONÍVEL ============ */}
          {step === "ready" && activeMember && (
            <motion.section
              key={`ready-${activeMember.participantId}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-1 flex-col justify-between text-center"
            >
              <div className="pt-1">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-champagne atelier-text-legible">
                  <SparklesIcon size={13} />
                  <span>
                    {activeMember.isChild
                      ? "Presente Infantil Pronto"
                      : "Seu Presente Está Pronto"}
                  </span>
                </p>
                <h1 className="mt-2 font-serif text-4xl font-medium leading-[1.1] text-ivory atelier-text-legible sm:text-5xl">
                  Olá, {activeFirstName}!
                </h1>
                <p className="mx-auto mt-2.5 max-w-xs text-sm font-normal leading-relaxed text-ivory/88 atelier-text-legible">
                  Chegou a hora de descobrir seu amigo secreto.
                </p>
              </div>

              {/* Unobstructed focal center for the luxury 3D Gift Box */}
              <div className="my-auto h-56 sm:h-68" aria-hidden="true" />

              <div className="space-y-3 pb-1">
                {errorMsg && (
                  <p role="alert" className="text-sm font-medium text-[#F5BFC9]">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="button"
                  disabled={loadingReveal}
                  onClick={handleStartReveal}
                  data-testid="draw-cta-button"
                  className="atelier-cta inline-flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-xs font-bold uppercase tracking-[0.11em] sm:tracking-[0.15em]"
                >
                  <GiftBoxIcon size={18} />
                  <span>
                    {loadingReveal
                      ? "Preparando abertura..."
                      : "Sortear meu amigo secreto"}
                  </span>
                </button>

                <p className="inline-flex items-start justify-center gap-1.5 text-xs text-ivory/78 atelier-text-legible">
                  <ShieldLockIcon size={14} className="mt-0.5 shrink-0 text-champagne" />
                  <span>
                    Revelação privada · certifique-se de que ninguém está olhando
                  </span>
                </p>
              </div>
            </motion.section>
          )}

          {/* ============ STATES 06 & 07: ANTECIPAÇÃO & CELEBRAÇÃO ============ */}
          {(step === "opening" || step === "celebrating") && (
            <motion.section
              key="cinematic"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="flex flex-1 flex-col items-center justify-end pb-4 text-center"
              aria-live="polite"
            >
              <p className="inline-flex items-center gap-2 rounded-full border border-champagne/35 bg-emerald-dark/70 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-champagne-light backdrop-blur-md">
                <SparklesIcon size={14} />
                <span>
                  {step === "opening"
                    ? "Abrindo seu presente..."
                    : "Revelando seu segredo..."}
                </span>
              </p>
            </motion.section>
          )}

          {/* ============ STATE 08: RESULTADO PRIVADO ============ */}
          {step === "revealed" && activeMember && (
            <motion.section
              key={`revealed-${activeMember.participantId}`}
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
              className="my-auto flex flex-col items-center text-center"
            >
              <p className="inline-flex items-center gap-1.5 rounded-full border border-champagne/35 bg-emerald-dark/75 px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-champagne-light backdrop-blur-md">
                <ShieldLockIcon size={13} />
                <span>Segredo de {activeFirstName}</span>
              </p>

              {/* Heavyweight Cotton Letterpress Keepsake Card with Gold Corner Filigree */}
              <div className="atelier-paper relative mt-4 w-full rounded-2xl p-3">
                <div className="relative rounded-xl border border-champagne/65 px-6 py-8 sm:py-10">
                  <KeepsakeCornerFiligree />

                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-deep/70">
                    {activeNameVisible && activeRecipientName
                      ? `${activeFirstName} vai presentear`
                      : `Olá, ${activeFirstName}`}
                  </p>

                  <div className="my-5 flex min-h-[68px] items-center justify-center">
                    {activeNameVisible && activeRecipientName ? (
                      <motion.p
                        key="visible-name"
                        data-testid="revealed-recipient-name"
                        initial={{ opacity: 0, y: 8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                        className="font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-emerald-deep sm:text-5xl"
                      >
                        {activeRecipientName}
                      </motion.p>
                    ) : (
                      <motion.div
                        key="veiled-name"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.2 }}
                        className="space-y-1.5"
                      >
                        <p
                          data-testid="veiled-recipient-placeholder"
                          className="font-serif text-2xl font-semibold tracking-[0.3em] text-emerald-deep/45"
                        >
                          • • • • • •
                        </p>
                        <p className="text-xs font-medium text-emerald-deep/72">
                          Nome ocultado para sua privacidade
                        </p>
                      </motion.div>
                    )}
                  </div>

                  <HairlineDivider className="my-5" />

                  <p className="mx-auto max-w-xs text-xs font-medium leading-relaxed text-emerald-deep/85">
                    {activeNameVisible && activeRecipientName
                      ? "Que alegria celebrar este momento! Escolha algo com carinho e mantenha o segredo intacto até a entrega."
                      : "Seu sorteio já foi realizado e permanece sempre o mesmo. Toque abaixo quando estiver em um local reservado."}
                  </p>

                  {(event.eventDate || event.giftBudget) && (
                    <p className="mt-4 inline-block rounded-full border border-emerald-deep/20 bg-emerald-deep/6 px-3.5 py-1 text-xs font-semibold text-emerald-deep/85">
                      {[event.eventDate, event.giftBudget]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>
              </div>

              {errorMsg && (
                <p role="alert" className="mt-3 text-sm font-medium text-[#F5BFC9]">
                  {errorMsg}
                </p>
              )}

              {/* Thumb-zone Privacy Controls */}
              <div className="mt-5 w-full space-y-2.5">
                <button
                  type="button"
                  disabled={loadingReveal}
                  onClick={handleToggleRevealOnRevisit}
                  data-testid="toggle-visibility-button"
                  className={
                    activeNameVisible
                      ? "atelier-ghost-btn inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-xs font-semibold uppercase tracking-[0.16em]"
                      : "atelier-cta inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-xs font-bold uppercase tracking-[0.16em]"
                  }
                >
                  {activeNameVisible ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
                  <span>
                    {loadingReveal
                      ? "Consultando..."
                      : activeNameVisible
                      ? "Ocultar nome"
                      : "Revelar novamente"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={loadingReveal}
                  onClick={handleReplayOpening}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-champagne/22 bg-emerald-dark/72 px-5 text-xs font-semibold uppercase tracking-[0.14em] text-ivory/92 backdrop-blur-md transition hover:border-champagne/55 hover:text-champagne-light"
                >
                  <ReplayIcon size={14} className="text-champagne" />
                  <span>Rever abertura do presente</span>
                </button>
              </div>
            </motion.section>
          )}
      </div>

      {/* Subtle Footer Cue with guaranteed contrast over live WebGL */}
      <footer className="relative z-20 mx-auto w-full max-w-md pt-1 text-center">
        <p
          className={`inline-block text-[11px] font-medium tracking-[0.12em] text-ivory/75 ${
            step === "revealed"
              ? "rounded-full bg-emerald-dark/70 px-3.5 py-1 backdrop-blur-sm"
              : "atelier-text-legible"
          }`}
        >
          O segredo é a magia · acesso privado
        </p>
      </footer>
    </main>
  );
}
