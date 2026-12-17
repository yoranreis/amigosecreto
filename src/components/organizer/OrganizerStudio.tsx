"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { BrandMark, HairlineDivider } from "@/components/atelier/BrandMark";
import type { AdminEventView, EventMeta } from "@/lib/types";

interface OrganizerStudioProps {
  initialAuthenticated: boolean;
}

export function OrganizerStudio({ initialAuthenticated }: OrganizerStudioProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [accessKey, setAccessKey] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [events, setEvents] = useState<EventMeta[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [eventView, setEventView] = useState<AdminEventView | null>(null);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(
    null
  );

  // Create event form state
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newBudget, setNewBudget] = useState("Até R$ 50");
  const [creating, setCreating] = useState(false);

  // Exclusion form state
  const [exclFrom, setExclFrom] = useState("");
  const [exclTo, setExclTo] = useState("");
  const [exclMutual, setExclMutual] = useState(true);

  // Release confirmation state
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const fetchEventDetail = useCallback(async (slug: string) => {
    const res = await fetch(`/api/admin/events/${slug}`, { cache: "no-store" });
    if (res.status === 401) {
      setAuthenticated(false);
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as AdminEventView;
      setEventView(data);
    }
  }, []);

  const fetchEvents = useCallback(async () => {
    setLoadingEvents(true);
    try {
      const res = await fetch("/api/admin/events", { cache: "no-store" });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as { events: EventMeta[] };
        setEvents(data.events);
        if (data.events.length > 0) {
          setSelectedSlug((prev) => prev ?? data.events[0].slug);
        } else {
          setShowCreate(true);
        }
      }
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  useEffect(() => {
    if (authenticated) {
      fetchEvents();
    }
  }, [authenticated, fetchEvents]);

  useEffect(() => {
    if (authenticated && selectedSlug) {
      fetchEventDetail(selectedSlug);
    }
  }, [authenticated, selectedSlug, fetchEventDetail]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessKey }),
      });
      const data = (await res.json()) as { authenticated?: boolean; error?: string };
      if (!res.ok) {
        setAuthError(data.error || "Chave de acesso inválida.");
        return;
      }
      setAccessKey("");
      setAuthenticated(true);
    } catch {
      setAuthError("Não foi possível validar o acesso agora.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
    setEvents([]);
    setEventView(null);
    setSelectedSlug(null);
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setCreating(true);
    try {
      const res = await fetch("/api/admin/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          eventDate: newDate || null,
          giftBudget: newBudget || null,
        }),
      });
      const data = (await res.json()) as { event?: EventMeta; error?: string };
      if (!res.ok || !data.event) {
        setFeedback({ type: "error", text: data.error || "Erro ao criar evento." });
        return;
      }
      setNewName("");
      setNewDate("");
      setNewBudget("Até R$ 50");
      setShowCreate(false);
      await fetchEvents();
      setSelectedSlug(data.event.slug);
      setFeedback({ type: "ok", text: "Evento criado. Compartilhe o link coletivo com o grupo." });
    } finally {
      setCreating(false);
    }
  };

  const handleSetApproval = async (pid: string, status: "APPROVED" | "PENDING") => {
    if (!selectedSlug) return;
    setFeedback(null);
    const res = await fetch(
      `/api/admin/events/${selectedSlug}/participants/${pid}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }
    );
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      setFeedback({ type: "error", text: data.error || "Erro ao atualizar participante." });
      return;
    }
    await fetchEventDetail(selectedSlug);
  };

  const handleRemoveParticipant = async (pid: string) => {
    if (!selectedSlug) return;
    setFeedback(null);
    const res = await fetch(
      `/api/admin/events/${selectedSlug}/participants/${pid}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      const data = (await res.json()) as { error?: string };
      setFeedback({ type: "error", text: data.error || "Erro ao remover participante." });
      return;
    }
    await fetchEventDetail(selectedSlug);
  };

  const handleAddExclusion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlug || !exclFrom || !exclTo) return;
    setFeedback(null);
    const res = await fetch(`/api/admin/events/${selectedSlug}/exclusions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromId: exclFrom, toId: exclTo, mutual: exclMutual }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Erro ao adicionar restrição." });
      return;
    }
    setExclFrom("");
    setExclTo("");
    await fetchEventDetail(selectedSlug);
  };

  const handleRemoveExclusion = async (fromId: string, toId: string) => {
    if (!selectedSlug) return;
    setFeedback(null);
    const res = await fetch(`/api/admin/events/${selectedSlug}/exclusions`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromId, toId, mutual: false }),
    });
    if (res.ok) {
      await fetchEventDetail(selectedSlug);
    }
  };

  const handleReleaseDraw = async () => {
    if (!selectedSlug) return;
    setFeedback(null);
    setReleasing(true);
    try {
      const res = await fetch(`/api/admin/events/${selectedSlug}/release`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        status?: string;
        approvedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Não foi possível liberar o sorteio." });
        return;
      }
      setConfirmRelease(false);
      await fetchEventDetail(selectedSlug);
      await fetchEvents();
      setFeedback({
        type: "ok",
        text: `Sorteio selado e liberado para ${data.approvedCount} participantes aprovados.`,
      });
    } finally {
      setReleasing(false);
    }
  };

  const inviteUrl =
    eventView && typeof window !== "undefined"
      ? `${window.location.origin}/e/${eventView.meta.slug}`
      : eventView
      ? `/e/${eventView.meta.slug}`
      : "";

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      setFeedback({ type: "error", text: "Não foi possível copiar automaticamente." });
    }
  };

  // ================= UNAUTHENTICATED GATE =================
  if (!authenticated) {
    return (
      <main className="flex min-h-dvh flex-col justify-between px-6 safe-top safe-bottom">
        <header className="mx-auto flex w-full max-w-3xl items-center justify-between pt-2">
          <Link href="/" className="flex items-center gap-3 text-champagne">
            <BrandMark size={28} />
            <span className="text-[11px] font-medium uppercase tracking-[0.26em]">
              Atelier Secreto
            </span>
          </Link>
        </header>

        <section className="mx-auto my-auto w-full max-w-sm py-12 text-center">
          <p className="text-[11px] uppercase tracking-[0.28em] text-champagne">
            Acesso Protegido
          </p>
          <h1 className="mt-3 font-serif text-4xl font-light text-ivory">
            Ateliê do Organizador
          </h1>
          <HairlineDivider className="my-6" />
          <p className="text-xs leading-relaxed text-ivory/68">
            Informe a chave secreta configurada no ambiente para criar eventos,
            aprovar inscritos e liberar o sorteio.
          </p>

          <form onSubmit={handleLogin} className="mt-9 space-y-6">
            <div>
              <label
                htmlFor="organizer-key"
                className="block text-[10px] uppercase tracking-[0.22em] text-champagne/85"
              >
                Chave do Organizador
              </label>
              <input
                id="organizer-key"
                type="password"
                autoComplete="current-password"
                required
                value={accessKey}
                onChange={(e) => setAccessKey(e.target.value)}
                placeholder="Digite sua chave secreta"
                className="atelier-underline-input mt-2 w-full py-3 text-center text-base tracking-wide"
              />
            </div>

            {authError && (
              <p role="alert" className="text-xs text-[#F2B8C2]">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading || accessKey.trim().length === 0}
              className="atelier-cta min-h-[50px] w-full cursor-pointer rounded-full text-xs font-semibold uppercase tracking-[0.18em]"
            >
              {authLoading ? "Validando acesso..." : "Entrar no Ateliê"}
            </button>
          </form>
        </section>

        <footer className="text-center text-[11px] text-ivory/45">
          Sessão protegida por cookie HttpOnly e controle de tentativas.
        </footer>
      </main>
    );
  }

  // ================= AUTHENTICATED CURATORIAL STUDIO =================
  const participantMap = new Map(
    (eventView?.participants ?? []).map((p) => [p.id, p.name])
  );
  const isOpen = eventView?.meta.status === "OPEN";
  const approvedCount = (eventView?.participants ?? []).filter(
    (p) => p.status === "APPROVED"
  ).length;
  const pendingCount = (eventView?.participants ?? []).length - approvedCount;

  return (
    <main className="min-h-dvh px-5 safe-top safe-bottom sm:px-8">
      <div className="mx-auto max-w-3xl pb-16">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-champagne/20 pb-5 pt-2">
          <Link href="/" className="flex items-center gap-3 text-champagne">
            <BrandMark size={28} />
            <div>
              <span className="block text-[10px] font-medium uppercase tracking-[0.26em]">
                Ateliê do Organizador
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="atelier-ghost-btn min-h-[44px] cursor-pointer rounded-full px-4 text-[11px] font-medium uppercase tracking-[0.16em]"
            >
              {showCreate ? "Fechar novo evento" : "Novo evento"}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] cursor-pointer px-3 text-[11px] uppercase tracking-[0.16em] text-ivory/60 transition hover:text-ivory"
            >
              Sair
            </button>
          </div>
        </header>

        {/* Feedback Banner */}
        <AnimatePresence>
          {feedback && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              role="status"
              className={`mt-6 border-l-2 px-4 py-3 text-xs leading-relaxed ${
                feedback.type === "error"
                  ? "border-wine bg-wine/20 text-[#F7CDD5]"
                  : "border-champagne bg-champagne/10 text-ivory"
              }`}
            >
              {feedback.text}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Create Event Panel */}
        <AnimatePresence>
          {showCreate && (
            <motion.section
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden border-b border-champagne/20 py-8"
            >
              <p className="text-[10px] uppercase tracking-[0.26em] text-champagne">
                Nova Edição
              </p>
              <h2 className="mt-1 font-serif text-3xl font-light text-ivory">
                Criar evento de amigo secreto
              </h2>

              <form onSubmit={handleCreateEvent} className="mt-6 space-y-5">
                <div>
                  <label
                    htmlFor="event-name"
                    className="block text-[10px] uppercase tracking-[0.22em] text-ivory/65"
                  >
                    Nome do evento *
                  </label>
                  <input
                    id="event-name"
                    type="text"
                    required
                    maxLength={80}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Ex.: Natal da Família Reis 2026"
                    className="atelier-underline-input mt-1.5 w-full py-2.5 font-serif text-2xl"
                  />
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="event-date"
                      className="block text-[10px] uppercase tracking-[0.22em] text-ivory/65"
                    >
                      Data da revelação (opcional)
                    </label>
                    <input
                      id="event-date"
                      type="text"
                      maxLength={60}
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                      placeholder="Ex.: 24 de Dezembro às 21h"
                      className="atelier-underline-input mt-1.5 w-full py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="event-budget"
                      className="block text-[10px] uppercase tracking-[0.22em] text-ivory/65"
                    >
                      Valor máximo do presente (opcional)
                    </label>
                    <input
                      id="event-budget"
                      type="text"
                      maxLength={60}
                      value={newBudget}
                      onChange={(e) => setNewBudget(e.target.value)}
                      placeholder="Ex.: Até R$ 50"
                      className="atelier-underline-input mt-1.5 w-full py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={creating || newName.trim().length < 2}
                    className="atelier-cta min-h-[48px] w-full cursor-pointer rounded-full px-8 text-xs font-semibold uppercase tracking-[0.18em] sm:w-auto"
                  >
                    {creating ? "Criando..." : "Criar evento"}
                  </button>
                </div>
              </form>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Event Switcher (when multiple exist) */}
        {events.length > 1 && (
          <div className="mt-7 flex gap-2 overflow-x-auto pb-2">
            {events.map((ev) => {
              const active = ev.slug === selectedSlug;
              return (
                <button
                  key={ev.slug}
                  type="button"
                  onClick={() => {
                    setSelectedSlug(ev.slug);
                    setConfirmRelease(false);
                  }}
                  className={`min-h-[40px] shrink-0 cursor-pointer rounded-full border px-4 text-xs transition ${
                    active
                      ? "border-champagne bg-champagne/18 text-ivory"
                      : "border-champagne/20 text-ivory/60 hover:border-champagne/45 hover:text-ivory"
                  }`}
                >
                  {ev.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Active Event Workspace */}
        {loadingEvents && !eventView && (
          <p className="py-16 text-center text-xs uppercase tracking-[0.22em] text-ivory/55">
            Carregando eventos...
          </p>
        )}

        {eventView && (
          <div className="mt-8 space-y-11">
            {/* Event Title & Collective Link */}
            <section className="space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.26em] text-champagne">
                    {isOpen ? "Inscrições Abertas" : "Sorteio Selado & Liberado"}
                  </span>
                  <h1 className="mt-1 font-serif text-4xl font-light text-ivory sm:text-5xl">
                    {eventView.meta.name}
                  </h1>
                  {(eventView.meta.eventDate || eventView.meta.giftBudget) && (
                    <p className="mt-2 text-xs tracking-wide text-ivory/68">
                      {[eventView.meta.eventDate, eventView.meta.giftBudget]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => fetchEventDetail(eventView.meta.slug)}
                  className="min-h-[40px] cursor-pointer text-[11px] uppercase tracking-[0.18em] text-champagne/80 underline decoration-champagne/40 underline-offset-4 hover:text-champagne"
                >
                  Atualizar lista
                </button>
              </div>

              {/* Collective Invite Link Strip */}
              <div className="border-y border-champagne/22 py-5">
                <p className="text-[10px] uppercase tracking-[0.24em] text-champagne">
                  Link Coletivo de Inscrição
                </p>
                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <code className="block overflow-x-auto whitespace-nowrap rounded-lg border border-champagne/20 bg-emerald-dark/45 px-3.5 py-2.5 font-mono text-[11px] text-ivory/90">
                    {inviteUrl}
                  </code>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="atelier-cta min-h-[44px] cursor-pointer rounded-full px-5 text-[11px] font-semibold uppercase tracking-[0.16em]"
                    >
                      {copiedLink ? "Link copiado" : "Copiar link"}
                    </button>
                    <Link
                      href={`/e/${eventView.meta.slug}`}
                      target="_blank"
                      className="atelier-ghost-btn inline-flex min-h-[44px] items-center rounded-full px-4 text-[11px] uppercase tracking-[0.15em]"
                    >
                      Abrir
                    </Link>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-ivory/58">
                  Envie este único link para todos os convidados. Caso você também
                  participe, inscreva-se por ele normalmente para receber sua
                  identidade privada e seu código secreto.
                </p>
              </div>
            </section>

            {/* Section 1: Participants & Approval */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.26em] text-champagne">
                    01 · Convidados
                  </p>
                  <h2 className="mt-0.5 font-serif text-2xl font-light text-ivory">
                    Inscrições e Aprovação
                  </h2>
                </div>
                <p className="text-xs text-ivory/65">
                  {approvedCount} aprovado{approvedCount === 1 ? "" : "s"}
                  {pendingCount > 0
                    ? ` · ${pendingCount} pendente${pendingCount === 1 ? "" : "s"}`
                    : ""}
                </p>
              </div>

              {eventView.participants.length === 0 ? (
                <div className="border border-dashed border-champagne/25 px-5 py-8 text-center">
                  <p className="font-serif text-lg text-ivory/80">
                    Nenhum convidado inscrito ainda.
                  </p>
                  <p className="mt-1 text-xs text-ivory/55">
                    Compartilhe o link coletivo acima e atualize esta lista para
                    aprovar os participantes.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-champagne/15 border-y border-champagne/15">
                  {eventView.participants.map((p) => (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <p className="truncate font-serif text-xl text-ivory">
                            {p.name}
                          </p>
                          {p.isChild && (
                            <span className="rounded-full border border-champagne/35 px-2 py-0.5 text-[9px] uppercase tracking-[0.18em] text-champagne-light">
                              Criança
                              {p.guardianId && participantMap.get(p.guardianId)
                                ? ` · com ${participantMap.get(p.guardianId)?.split(" ")[0]}`
                                : ""}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-[10px] uppercase tracking-[0.2em] ${
                            p.status === "APPROVED"
                              ? "text-champagne"
                              : "text-ivory/50"
                          }`}
                        >
                          {p.status === "APPROVED"
                            ? "Aprovado para o sorteio"
                            : "Aguardando aprovação"}
                        </p>
                      </div>

                      {isOpen && (
                        <div className="flex items-center gap-2">
                          {p.status === "PENDING" ? (
                            <button
                              type="button"
                              onClick={() => handleSetApproval(p.id, "APPROVED")}
                              className="atelier-cta min-h-[44px] cursor-pointer rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
                            >
                              Aprovar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSetApproval(p.id, "PENDING")}
                              className="atelier-ghost-btn min-h-[44px] cursor-pointer rounded-full px-4 text-[11px] uppercase tracking-[0.14em]"
                            >
                              Pausar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveParticipant(p.id)}
                            aria-label={`Remover ${p.name}`}
                            className="min-h-[44px] cursor-pointer px-2.5 text-[11px] uppercase tracking-[0.14em] text-[#E8A5B1] transition hover:text-[#F8CFD7]"
                          >
                            Remover
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Section 2: Draw Restrictions */}
            {isOpen && eventView.participants.length >= 2 && (
              <section className="space-y-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.26em] text-champagne">
                    02 · Regras de Composição
                  </p>
                  <h2 className="mt-0.5 font-serif text-2xl font-light text-ivory">
                    Restrições de Sorteio
                  </h2>
                  <p className="mt-1 text-xs text-ivory/60">
                    Impeça que casais ou pares específicos se sorteiem.
                  </p>
                </div>

                <form
                  onSubmit={handleAddExclusion}
                  className="grid grid-cols-1 gap-4 border-y border-champagne/18 py-5 sm:grid-cols-12 sm:items-end"
                >
                  <div className="sm:col-span-4">
                    <label
                      htmlFor="excl-from"
                      className="block text-[10px] uppercase tracking-[0.2em] text-ivory/60"
                    >
                      Participante A
                    </label>
                    <select
                      id="excl-from"
                      value={exclFrom}
                      onChange={(e) => setExclFrom(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full border-b border-champagne/40 bg-emerald-deep py-2 text-sm text-ivory focus:border-champagne focus:outline-none"
                    >
                      <option value="">Selecionar...</option>
                      {eventView.participants.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="excl-to"
                      className="block text-[10px] uppercase tracking-[0.2em] text-ivory/60"
                    >
                      Não pode sortear B
                    </label>
                    <select
                      id="excl-to"
                      value={exclTo}
                      onChange={(e) => setExclTo(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full border-b border-champagne/40 bg-emerald-deep py-2 text-sm text-ivory focus:border-champagne focus:outline-none"
                    >
                      <option value="">Selecionar...</option>
                      {eventView.participants
                        .filter((p) => p.id !== exclFrom)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:col-span-4">
                    <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs text-ivory/80">
                      <input
                        type="checkbox"
                        checked={exclMutual}
                        onChange={(e) => setExclMutual(e.target.checked)}
                        className="h-4 w-4 accent-champagne"
                      />
                      Mútuo
                    </label>
                    <button
                      type="submit"
                      disabled={!exclFrom || !exclTo}
                      className="atelier-ghost-btn min-h-[44px] cursor-pointer rounded-full px-4 text-[11px] uppercase tracking-[0.14em] disabled:opacity-40"
                    >
                      Adicionar
                    </button>
                  </div>
                </form>

                {eventView.exclusions.length > 0 && (
                  <ul className="divide-y divide-champagne/12">
                    {eventView.exclusions.map((rule) => (
                      <li
                        key={`${rule.fromId}:${rule.toId}`}
                        className="flex items-center justify-between py-2.5 text-xs text-ivory/80"
                      >
                        <span>
                          <strong>{participantMap.get(rule.fromId) ?? "?"}</strong>{" "}
                          não sorteia{" "}
                          <strong>{participantMap.get(rule.toId) ?? "?"}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveExclusion(rule.fromId, rule.toId)}
                          className="min-h-[40px] cursor-pointer px-2 text-[11px] uppercase tracking-[0.14em] text-[#E8A5B1]"
                        >
                          Remover
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* Section 3: Feasibility & Irreversible Release */}
            <section className="space-y-4 border-t border-champagne/25 pt-7">
              <p className="text-[10px] uppercase tracking-[0.26em] text-champagne">
                03 · Selo e Liberação
              </p>

              {isOpen ? (
                <div className="space-y-4">
                  <div
                    className={`border-l-2 px-4 py-3 text-xs leading-relaxed ${
                      eventView.feasibility.valid
                        ? "border-champagne bg-champagne/8 text-ivory"
                        : "border-wine bg-wine/18 text-[#F5C6CE]"
                    }`}
                  >
                    {eventView.feasibility.valid
                      ? `Distribuição matematicamente validada para ${eventView.feasibility.approvedCount} participantes aprovados. Nenhuma restrição impede o sorteio.`
                      : eventView.feasibility.reason}
                  </div>

                  {!confirmRelease ? (
                    <button
                      type="button"
                      disabled={!eventView.feasibility.valid}
                      onClick={() => setConfirmRelease(true)}
                      className="atelier-cta min-h-[52px] w-full cursor-pointer rounded-full px-8 text-xs font-semibold uppercase tracking-[0.16em] sm:w-auto"
                    >
                      Encerrar e liberar sorteio
                    </button>
                  ) : (
                    <div className="space-y-4 border border-champagne/35 bg-emerald-dark/65 p-5">
                      <p className="font-serif text-xl text-ivory">
                        Confirmar liberação definitiva?
                      </p>
                      <p className="text-xs leading-relaxed text-ivory/72">
                        Ao confirmar, novas inscrições serão bloqueadas
                        permanentemente, o sorteio criptográfico será selado no
                        servidor para os {approvedCount} participantes aprovados e
                        ninguém (nem mesmo você) poderá ver ou alterar as duplas.
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          disabled={releasing}
                          onClick={handleReleaseDraw}
                          className="atelier-cta min-h-[48px] cursor-pointer rounded-full px-6 text-xs font-semibold uppercase tracking-[0.16em]"
                        >
                          {releasing
                            ? "Selando sorteio..."
                            : "Confirmar e liberar agora"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRelease(false)}
                          className="atelier-ghost-btn min-h-[48px] cursor-pointer rounded-full px-6 text-xs uppercase tracking-[0.16em]"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="border border-champagne/30 bg-emerald-dark/50 p-6 space-y-2.5">
                  <p className="font-serif text-2xl text-champagne-light">
                    Sorteio liberado e selado em sigilo
                  </p>
                  <p className="text-xs leading-relaxed text-ivory/75">
                    As inscrições estão encerradas e a distribuição completa foi
                    criptografada para os {approvedCount} participantes aprovados.
                    Por proteção absoluta à privacidade do grupo, este painel não
                    exibe atribuições, nem indicadores, contagens ou horários de
                    revelação.
                  </p>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
