"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { BrandMark, HairlineDivider } from "@/components/atelier/BrandMark";
import {
  CheckIcon,
  ChevronDownIcon,
  ChildStarIcon,
  CopyIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  KeyIcon,
  LogOutIcon,
  PlusIcon,
  RefreshIcon,
  ShieldLockIcon,
  SparklesIcon,
  UserCheckIcon,
} from "@/components/atelier/AtelierIcons";
import type { AdminEventView, EventMeta } from "@/lib/types";

interface OrganizerStudioProps {
  initialAuthenticated: boolean;
}

export function OrganizerStudio({ initialAuthenticated }: OrganizerStudioProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [accessKey, setAccessKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [events, setEvents] = useState<EventMeta[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [eventView, setEventView] = useState<AdminEventView | null>(null);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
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
  const [redrawing, setRedrawing] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const fetchEventDetail = useCallback(async (slug: string) => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/admin/events/${slug}`, { cache: "no-store" });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as AdminEventView;
        setEventView(data);
      }
    } finally {
      setRefreshing(false);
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
      setEvents((prev) => [
        data.event!,
        ...prev.filter((item) => item.slug !== data.event!.slug),
      ]);
      setSelectedSlug(data.event.slug);
      await Promise.all([fetchEventDetail(data.event.slug), fetchEvents()]);
      setFeedback({
        type: "ok",
        text: "Evento criado. Copie e envie o link coletivo abaixo para os convidados.",
      });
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
        setFeedback({
          type: "error",
          text: data.error || "Não foi possível liberar o sorteio.",
        });
        return;
      }
      setConfirmRelease(false);
      await fetchEventDetail(selectedSlug);
      await fetchEvents();
      setFeedback({
        type: "ok",
        text: `Sorteio selado e liberado para ${data.approvedCount} participantes aprovados. Agora basta avisar o grupo para abrir o link novamente.`,
      });
    } finally {
      setReleasing(false);
    }
  };

  const handleRedraw = async () => {
    if (!selectedSlug || refreshing || redrawing || eventView?.meta.slug !== selectedSlug) return;
    if (!window.confirm("Realizar um novo sorteio? Todos os resultados anteriores perderão a validade. Os participantes aprovados, as restrições e os acessos serão preservados. As inscrições continuarão fechadas.")) return;
    setFeedback(null);
    setRedrawing(true);
    try {
      const res = await fetch(`/api/admin/events/${selectedSlug}/redraw`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ drawVersion: eventView.meta.drawVersion }) });
      const data = (await res.json()) as { status?: string; error?: string };
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Não foi possível refazer o sorteio." });
        return;
      }
      setConfirmRelease(false);
      await Promise.all([fetchEventDetail(selectedSlug), fetchEvents()]);
      setFeedback({ type: "ok", text: "Novo sorteio liberado! Os resultados anteriores foram invalidados. Os participantes e acessos foram mantidos. Avise todos para atualizar a página e revelar novamente." });
    } catch {
      setFeedback({ type: "error", text: "Falha de conexão. Atualize a lista para confirmar o estado do evento." });
    } finally {
      setRedrawing(false);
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
            <BrandMark size={30} />
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne-light">
              Atelier Secreto
            </span>
          </Link>
        </header>

        <section className="mx-auto my-auto w-full max-w-sm py-12 text-center">
          <div className="mx-auto mb-5 inline-flex h-12 w-12 items-center justify-center rounded-full border border-champagne/40 bg-champagne/12 text-champagne-light">
            <KeyIcon size={22} />
          </div>

          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-champagne">
            Acesso Protegido
          </p>
          <h1 className="mt-2.5 font-serif text-4xl font-medium text-ivory">
            Ateliê do Organizador
          </h1>
          <HairlineDivider className="my-6" />
          <p className="text-sm leading-relaxed text-ivory/80">
            Informe a chave secreta do organizador para criar o evento, aprovar
            participantes e liberar o sorteio.
          </p>

          <form onSubmit={handleLogin} className="mt-9 space-y-6">
            <div>
              <label
                htmlFor="organizer-key"
                className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-champagne-light"
              >
                Chave do Organizador
              </label>
              <div className="relative mt-2">
                <input
                  id="organizer-key"
                  type={showKey ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={accessKey}
                  onChange={(e) => setAccessKey(e.target.value)}
                  placeholder="Digite sua chave secreta"
                  className="atelier-underline-input w-full py-3 pl-9 pr-11 text-center text-base font-medium tracking-wide"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? "Ocultar chave" : "Mostrar chave"}
                  className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center text-champagne/80 transition hover:text-champagne-light"
                >
                  {showKey ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                </button>
              </div>
            </div>

            {authError && (
              <p role="alert" className="text-sm font-medium text-[#F5BFC9]">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading || accessKey.trim().length === 0}
              className="atelier-cta inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-full text-xs font-bold uppercase tracking-[0.16em]"
            >
              <ShieldLockIcon size={16} />
              <span>{authLoading ? "Validando acesso..." : "Entrar no Ateliê"}</span>
            </button>
          </form>
        </section>

        <footer className="text-center text-xs text-ivory/65">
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
        {/* Crisp Single-Row Top Bar (never wraps awkwardly on mobile) */}
        <header className="flex items-center justify-between gap-2 border-b border-champagne/22 pb-4 pt-2">
          <Link href="/" className="flex min-w-0 items-center gap-2.5 text-champagne">
            <BrandMark size={28} className="shrink-0" />
            <span className="truncate text-[11px] font-semibold uppercase tracking-[0.18em] text-champagne-light sm:text-xs">
              Organizador
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            {events.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCreate((v) => !v)}
                className="atelier-ghost-btn inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[11px] font-semibold uppercase tracking-[0.12em] sm:px-4"
              >
                {!showCreate && <PlusIcon size={14} className="text-champagne" />}
                <span className="sm:hidden">{showCreate ? "Voltar" : "Novo"}</span>
                <span className="hidden sm:inline">
                  {showCreate ? "Voltar ao evento" : "Novo evento"}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 whitespace-nowrap px-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ivory/75 transition hover:text-ivory"
            >
              <LogOutIcon size={15} />
              <span>Sair</span>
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
              className={`mt-6 border-l-2 px-4 py-3.5 text-sm leading-relaxed ${
                feedback.type === "error"
                  ? "border-wine bg-wine/25 text-[#FAD4DC]"
                  : "border-champagne bg-champagne/14 text-ivory"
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
              className="overflow-hidden border-b border-champagne/22 py-8"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-champagne">
                Nova Edição
              </p>
              <h2 className="mt-1.5 font-serif text-3xl font-medium text-ivory sm:text-4xl">
                Criar evento de amigo secreto
              </h2>

              <form onSubmit={handleCreateEvent} className="mt-6 space-y-6">
                <div>
                  <label
                    htmlFor="event-name"
                    className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory/80"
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
                    placeholder="Ex.: Amigo Secreto Natal 2026"
                    className="atelier-underline-input mt-1.5 w-full py-2.5 font-serif text-2xl font-medium text-ivory"
                  />
                </div>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="event-date"
                      className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory/80"
                    >
                      Data da entrega (opcional)
                    </label>
                    <input
                      id="event-date"
                      type="text"
                      maxLength={60}
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                      placeholder="Deixe vazio se preferir"
                      className="atelier-underline-input mt-1.5 w-full py-2.5 text-sm font-medium text-ivory"
                    />
                    <p className="mt-2 text-xs leading-relaxed text-ivory/65">
                      Apenas informativo no convite. Você libera o sorteio
                      manualmente quando todos terminarem o cadastro.
                    </p>
                  </div>
                  <div>
                    <label
                      htmlFor="event-budget"
                      className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory/80"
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
                      className="atelier-underline-input mt-1.5 w-full py-2.5 text-sm font-medium text-ivory"
                    />
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={creating || newName.trim().length < 2}
                    className="atelier-cta inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-8 text-xs font-bold uppercase tracking-[0.16em] sm:w-auto"
                  >
                    <SparklesIcon size={16} />
                    <span>{creating ? "Criando..." : "Criar evento"}</span>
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
                  className={`min-h-[40px] shrink-0 cursor-pointer rounded-full border px-4 text-xs font-medium transition ${
                    active
                      ? "border-champagne bg-champagne/20 text-ivory"
                      : "border-champagne/25 text-ivory/72 hover:border-champagne/55 hover:text-ivory"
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
          <p className="py-16 text-center text-xs font-semibold uppercase tracking-[0.18em] text-ivory/70">
            Carregando eventos...
          </p>
        )}

        {eventView && (
          <div className="mt-8 space-y-11">
            {/* Event Title & Collective Link with Visual Invite Preview */}
            <section className="space-y-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-champagne">
                    <SparklesIcon size={13} />
                    <span>
                      {isOpen
                        ? "Inscrições Abertas"
                        : "Sorteio Selado & Liberado"}
                    </span>
                  </span>
                  <h1 className="mt-1.5 font-serif text-4xl font-medium text-ivory sm:text-5xl">
                    {eventView.meta.name}
                  </h1>
                  {(eventView.meta.eventDate || eventView.meta.giftBudget) && (
                    <p className="mt-2 text-sm font-medium text-champagne-light/90">
                      {[eventView.meta.eventDate, eventView.meta.giftBudget]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => fetchEventDetail(eventView.meta.slug)}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-champagne-light underline decoration-champagne/50 underline-offset-4 hover:text-ivory"
                >
                  <RefreshIcon
                    size={15}
                    className={refreshing ? "animate-spin" : ""}
                  />
                  <span>Atualizar lista</span>
                </button>
              </div>

              {/* Collective Invite Link + Visual Preview Card */}
              <div className="grid grid-cols-1 gap-5 border-y border-champagne/24 py-6 sm:grid-cols-12 sm:items-center">
                <div className="space-y-3 sm:col-span-7">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-champagne">
                    {isOpen
                      ? "Link Coletivo de Inscrição"
                      : "Link do Evento · Acesso à Revelação"}
                  </p>
                  <code className="block overflow-x-auto whitespace-nowrap rounded-lg border border-champagne/28 bg-emerald-dark/65 px-3.5 py-2.5 font-mono text-xs text-ivory">
                    {inviteUrl}
                  </code>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="atelier-cta inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full px-5 text-xs font-bold uppercase tracking-[0.14em]"
                    >
                      {copiedLink ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                      <span>{copiedLink ? "Link copiado" : "Copiar link"}</span>
                    </button>
                    <Link
                      href={`/e/${eventView.meta.slug}`}
                      target="_blank"
                      className="atelier-ghost-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold uppercase tracking-[0.14em]"
                    >
                      <ExternalLinkIcon size={14} />
                      <span>Abrir</span>
                    </Link>
                  </div>
                  <p className="text-xs leading-relaxed text-ivory/75">
                    {isOpen
                      ? "Os convidados veem apenas o convite (nunca este painel). Se você também participa, abra o link e inscreva-se normalmente."
                      : "Envie este mesmo link no grupo para que cada participante entre e clique para revelar seu amigo secreto."}
                  </p>
                </div>

                {/* Live Guest Preview Thumbnail */}
                <div className="sm:col-span-5">
                  <div className="overflow-hidden rounded-xl border border-champagne/30 bg-emerald-dark/70 p-2">
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg">
                      <Image
                        src="/images/og-preview.jpg"
                        alt="Prévia do convite enviado aos participantes"
                        fill
                        sizes="(max-width: 640px) 100vw, 280px"
                        className="object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-emerald-dark/85 via-emerald-dark/15 to-transparent" />
                      <div className="absolute bottom-2.5 left-3 right-3">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-champagne-light">
                          Prévia do Convite
                        </p>
                        <p className="truncate font-serif text-base font-medium text-ivory">
                          {eventView.meta.name}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 1: Participants & Approval */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-champagne">
                    01 · Convidados
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-medium text-ivory sm:text-3xl">
                    Inscrições e Aprovação
                  </h2>
                </div>
                <p className="text-xs font-semibold text-ivory/80">
                  {approvedCount} aprovado{approvedCount === 1 ? "" : "s"}
                  {pendingCount > 0
                    ? ` · ${pendingCount} pendente${pendingCount === 1 ? "" : "s"}`
                    : ""}
                </p>
              </div>

              {eventView.participants.length === 0 ? (
                <div className="rounded-xl border border-dashed border-champagne/30 bg-emerald-dark/30 px-5 py-9 text-center">
                  <p className="font-serif text-xl font-medium text-ivory">
                    Nenhum convidado inscrito ainda.
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-ivory/75">
                    Compartilhe o link coletivo acima e clique em &ldquo;Atualizar
                    lista&rdquo; conforme o pessoal for entrando.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-champagne/18 border-y border-champagne/18">
                  {eventView.participants.map((p) => (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate font-serif text-xl font-medium text-ivory">
                            {p.name}
                          </p>
                          {p.isChild && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-champagne/40 bg-champagne/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-champagne-light">
                              <ChildStarIcon size={12} />
                              <span>
                                Criança
                                {p.guardianId && participantMap.get(p.guardianId)
                                  ? ` · com ${participantMap.get(p.guardianId)?.split(" ")[0]}`
                                  : ""}
                              </span>
                            </span>
                          )}
                        </div>
                        <p
                          className={`mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] ${
                            p.status === "APPROVED"
                              ? "text-champagne-light"
                              : "text-ivory/65"
                          }`}
                        >
                          {p.status === "APPROVED" && <UserCheckIcon size={13} />}
                          <span>
                            {p.status === "APPROVED"
                              ? "Aprovado para o sorteio"
                              : "Aguardando aprovação"}
                          </span>
                        </p>
                      </div>

                      {isOpen && (
                        <div className="flex items-center gap-2">
                          {p.status === "PENDING" ? (
                            <button
                              type="button"
                              onClick={() => handleSetApproval(p.id, "APPROVED")}
                              className="atelier-cta inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-bold uppercase tracking-[0.12em]"
                            >
                              <CheckIcon size={14} />
                              <span>Aprovar</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSetApproval(p.id, "PENDING")}
                              className="atelier-ghost-btn min-h-[44px] cursor-pointer rounded-full px-4 text-xs font-semibold uppercase tracking-[0.12em]"
                            >
                              Pausar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveParticipant(p.id)}
                            aria-label={`Remover ${p.name}`}
                            className="min-h-[44px] cursor-pointer px-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#F2B5C0] transition hover:text-[#FFE0E6]"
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
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-champagne">
                    02 · Regras de Composição
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-medium text-ivory sm:text-3xl">
                    Restrições de Sorteio
                  </h2>
                  <p className="mt-1 text-xs text-ivory/75">
                    Impeça que casais ou pares específicos se sorteiem.
                  </p>
                </div>

                <form
                  onSubmit={handleAddExclusion}
                  className="grid grid-cols-1 gap-4 border-y border-champagne/22 py-5 sm:grid-cols-12 sm:items-end"
                >
                  <div className="sm:col-span-4">
                    <label
                      htmlFor="excl-from"
                      className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-ivory/80"
                    >
                      Participante A
                    </label>
                    <div className="relative mt-1.5">
                      <select
                        id="excl-from"
                        value={exclFrom}
                        onChange={(e) => setExclFrom(e.target.value)}
                        className="atelier-select min-h-[46px] w-full appearance-none rounded-lg border border-champagne/35 px-3.5 pr-9 text-sm font-medium focus:border-champagne focus:outline-none"
                      >
                        <option value="">Selecionar...</option>
                        {eventView.participants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDownIcon
                        size={16}
                        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-champagne"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="excl-to"
                      className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-ivory/80"
                    >
                      Não pode sortear B
                    </label>
                    <div className="relative mt-1.5">
                      <select
                        id="excl-to"
                        value={exclTo}
                        onChange={(e) => setExclTo(e.target.value)}
                        className="atelier-select min-h-[46px] w-full appearance-none rounded-lg border border-champagne/35 px-3.5 pr-9 text-sm font-medium focus:border-champagne focus:outline-none"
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
                      <ChevronDownIcon
                        size={16}
                        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-champagne"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:col-span-4">
                    <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-ivory/90">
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
                      className="atelier-ghost-btn inline-flex min-h-[46px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-semibold uppercase tracking-[0.12em] disabled:opacity-40"
                    >
                      <PlusIcon size={14} />
                      <span>Adicionar</span>
                    </button>
                  </div>
                </form>

                {eventView.exclusions.length > 0 && (
                  <ul className="divide-y divide-champagne/15">
                    {eventView.exclusions.map((rule) => (
                      <li
                        key={`${rule.fromId}:${rule.toId}`}
                        className="flex items-center justify-between py-3 text-sm text-ivory/90"
                      >
                        <span>
                          <strong>{participantMap.get(rule.fromId) ?? "?"}</strong>{" "}
                          não sorteia{" "}
                          <strong>{participantMap.get(rule.toId) ?? "?"}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveExclusion(rule.fromId, rule.toId)}
                          className="min-h-[40px] cursor-pointer px-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#F2B5C0]"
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
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-champagne">
                03 · Selo e Liberação
              </p>

              {isOpen ? (
                <div className="space-y-4">
                  <div
                    className={`border-l-2 px-4 py-3.5 text-sm leading-relaxed ${
                      eventView.feasibility.valid
                        ? "border-champagne bg-champagne/12 text-ivory"
                        : "border-wine bg-wine/25 text-[#FAD4DC]"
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
                      className="atelier-cta inline-flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-8 text-xs font-bold uppercase tracking-[0.15em] sm:w-auto"
                    >
                      <ShieldLockIcon size={16} />
                      <span>Encerrar e liberar sorteio</span>
                    </button>
                  ) : (
                    <div className="space-y-4 rounded-xl border border-champagne/40 bg-emerald-dark/75 p-6">
                      <p className="font-serif text-2xl font-medium text-ivory">
                        Confirmar liberação do sorteio?
                      </p>
                      <p className="text-sm leading-relaxed text-ivory/82">
                        Ao confirmar, novas inscrições serão bloqueadas
                        e o sorteio criptográfico será selado no
                        servidor para os {approvedCount} participantes aprovados e
                        ninguém (nem mesmo você) poderá ver as duplas no painel ou alterar uma atribuição individual.
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          disabled={releasing}
                          onClick={handleReleaseDraw}
                          className="atelier-cta inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full px-6 text-xs font-bold uppercase tracking-[0.14em]"
                        >
                          <SparklesIcon size={15} />
                          <span>
                            {releasing
                              ? "Selando sorteio..."
                              : "Confirmar e liberar agora"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRelease(false)}
                          className="atelier-ghost-btn min-h-[48px] cursor-pointer rounded-full px-6 text-xs font-semibold uppercase tracking-[0.14em]"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 rounded-xl border border-champagne/35 bg-emerald-dark/60 p-6">
                  <div className="flex items-center gap-2.5 text-champagne-light">
                    <ShieldLockIcon size={20} />
                    <p className="font-serif text-2xl font-medium">
                      Sorteio liberado e selado em sigilo
                    </p>
                  </div>
                  <p className="text-sm leading-relaxed text-ivory/82">
                    As inscrições estão encerradas e a distribuição completa foi
                    criptografada para os {approvedCount} participantes aprovados.
                    Por proteção absoluta à privacidade do grupo, este painel não
                    exibe atribuições, nem indicadores, contagens ou horários de
                    revelação.
                  </p>
                  <button
                    type="button"
                    disabled={redrawing || refreshing || eventView.meta.slug !== selectedSlug}
                    onClick={handleRedraw}
                    className="atelier-ghost-btn mt-3 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-xs font-semibold uppercase tracking-[0.12em] sm:w-auto"
                  >
                    <RefreshIcon size={15} className={redrawing ? "animate-spin" : ""} />
                    {redrawing ? "Sorteando novamente..." : "Realizar novo sorteio"}
                  </button>
                  <p className="text-xs leading-relaxed text-ivory/75">
                    A lista permanece fechada. Todos os resultados anteriores serão invalidados, sem exibir quem abriu ou quem sorteou quem.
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
