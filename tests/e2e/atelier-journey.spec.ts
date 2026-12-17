import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const ORGANIZER_KEY = "atelier-test-organizer-key-2026";
const SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  process.env.QA_SCREENSHOT_DIR || "qa-screenshots/round-3"
);

const AUDIT_VIEWPORTS = [
  { name: "360x800", width: 360, height: 800 },
  { name: "390x844", width: 390, height: 844 },
  { name: "430x932", width: 430, height: 932 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1920x1080", width: 1920, height: 1080 },
] as const;

test.describe("Atelier Secret Santa — E2E, Family Children, Security & Visual QA", () => {
  test("full organizer + parent/child draw, R$ 50 default, privacy audit, recovery & reduced-motion fallback", async ({
    browser,
    request,
    baseURL,
  }) => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

    // 1. Unauthenticated admin access must be blocked (401) with security headers
    const unauthAdmin = await request.get(`${baseURL}/api/admin/events`);
    expect(unauthAdmin.status()).toBe(401);
    expect(unauthAdmin.headers()["cache-control"]).toContain("no-store");
    expect(unauthAdmin.headers()["x-robots-tag"]).toContain("noindex");

    // 2. Organizer logs in via UI and verifies default "Até R$ 50" gift limit
    const orgContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const orgPage = await orgContext.newPage();

    await orgPage.goto("/organizador");
    await expect(orgPage.getByText("Ateliê do Organizador")).toBeVisible();
    await orgPage.screenshot({
      path: path.join(SCREENSHOT_DIR, "01-organizer-login-390x844.png"),
      fullPage: true,
    });

    await orgPage.getByLabel("Chave do Organizador").fill(ORGANIZER_KEY);
    await orgPage.getByRole("button", { name: "Entrar no Ateliê" }).click();

    await expect(
      orgPage.getByRole("heading", { name: "Criar evento de amigo secreto" })
    ).toBeVisible();
    await expect(
      orgPage.getByLabel("Valor máximo do presente (opcional)")
    ).toHaveValue("Até R$ 50");

    await orgPage.getByLabel("Nome do evento *").fill("Natal da Família 2026");
    // Leave eventDate intentionally empty to verify the no-reveal-date workflow
    await orgPage.getByRole("button", { name: "Criar evento" }).click();

    await expect(
      orgPage.getByRole("heading", { name: "Natal da Família 2026" })
    ).toBeVisible();

    const inviteHref = await orgPage
      .getByRole("link", { name: "Abrir" })
      .getAttribute("href");
    expect(inviteHref).toMatch(/^\/e\/natal-da-familia-2026-/);
    const slug = inviteHref!.replace("/e/", "");

    // 3. Parent (Matheus) registers himself + child (Lucas); Clara & Bruno register individually
    const matheusCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const matheusRegPage = await matheusCtx.newPage();
    await matheusRegPage.goto(inviteHref!);
    await expect(matheusRegPage.getByText("Até R$ 50")).toBeVisible();
    await matheusRegPage.screenshot({
      path: path.join(SCREENSHOT_DIR, "02-participant-invite-390x844.png"),
      fullPage: true,
    });

    await matheusRegPage
      .getByRole("button", { name: "Participar do sorteio" })
      .click();
    await matheusRegPage.getByLabel("Seu nome").fill("Matheus Oliveira");
    await matheusRegPage
      .getByRole("button", { name: "Cadastrar filho(a) junto comigo (opcional)" })
      .click();
    await matheusRegPage.getByLabel("Nome do filho 1").fill("Lucas Oliveira");
    await matheusRegPage.screenshot({
      path: path.join(SCREENSHOT_DIR, "02b-register-with-child-390x844.png"),
      fullPage: true,
    });
    await matheusRegPage
      .getByRole("button", { name: "Confirmar minha presença" })
      .click();

    const matheusCodeEl = matheusRegPage.getByTestId("recovery-code-display");
    await expect(matheusCodeEl).toBeVisible();
    const matheusCode = (await matheusCodeEl.textContent())!.trim();
    expect(matheusCode).toMatch(
      /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/
    );
    await matheusRegPage.screenshot({
      path: path.join(SCREENSHOT_DIR, "03-participant-recovery-code-390x844.png"),
      fullPage: true,
    });

    await matheusRegPage
      .getByRole("button", { name: "Guardei meu código · continuar" })
      .click();
    await expect(
      matheusRegPage.getByText("Aguardando aprovação do organizador")
    ).toBeVisible({ timeout: 10000 });
    await matheusRegPage.waitForTimeout(350);
    await matheusRegPage.screenshot({
      path: path.join(SCREENSHOT_DIR, "03b-participant-waiting-390x844.png"),
    });
    await matheusRegPage.close();

    // Register Clara & Bruno via clean separate contexts
    const otherNames = ["Clara Mendes", "Bruno Costa"];
    const otherCodes: Record<string, string> = {};
    for (const personName of otherNames) {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
      });
      const p = await ctx.newPage();
      await p.goto(inviteHref!);
      await p.getByRole("button", { name: "Participar do sorteio" }).click();
      await p.getByLabel("Seu nome").fill(personName);
      await p.getByRole("button", { name: "Confirmar minha presença" }).click();
      const c = (
        await p.getByTestId("recovery-code-display").textContent()
      )!.trim();
      otherCodes[personName] = c;
      await ctx.close();
    }

    // 4. Organizer sees all 4 participants (with Criança badge on Lucas), approves all, adds restriction & releases
    await orgPage.getByRole("button", { name: "Atualizar lista" }).click();
    const allNames = [
      "Matheus Oliveira",
      "Lucas Oliveira",
      "Clara Mendes",
      "Bruno Costa",
    ];
    for (const name of allNames) {
      await expect(orgPage.getByRole("list").getByText(name)).toBeVisible();
    }
    await expect(orgPage.getByText("Criança · com Matheus")).toBeVisible();

    for (let i = 0; i < 4; i++) {
      await orgPage.getByRole("button", { name: "Aprovar" }).first().click();
      await orgPage.waitForTimeout(150);
    }

    await orgPage
      .getByLabel("Participante A")
      .selectOption({ label: "Matheus Oliveira" });
    await orgPage
      .getByLabel("Não pode sortear B")
      .selectOption({ label: "Clara Mendes" });
    await orgPage.getByRole("button", { name: "Adicionar" }).click();
    await expect(
      orgPage.getByText("Matheus Oliveira não sorteia Clara Mendes")
    ).toBeVisible();

    await orgPage.screenshot({
      path: path.join(SCREENSHOT_DIR, "04-organizer-ready-to-release-390x844.png"),
      fullPage: true,
    });

    await orgPage
      .getByRole("button", { name: "Encerrar e liberar sorteio" })
      .click();
    await orgPage
      .getByRole("button", { name: "Confirmar e liberar agora" })
      .click();
    await expect(
      orgPage.getByText("Sorteio liberado e selado em sigilo")
    ).toBeVisible();

    // 5. Late visitor cannot register after release
    const lateCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const latePage = await lateCtx.newPage();
    await latePage.goto(inviteHref!);
    await expect(
      latePage.getByText("As inscrições foram encerradas")
    ).toBeVisible();
    await expect(
      latePage.getByRole("button", { name: "Participar do sorteio" })
    ).toHaveCount(0);
    await lateCtx.close();

    // 6. Matheus reopens link (HttpOnly cookie persists!) -> sees Family Switcher [Matheus] [Lucas] -> draws for Matheus & Lucas!
    const matheusPage = await matheusCtx.newPage();
    await matheusPage.goto(inviteHref!);
    await expect(matheusPage.getByText("Olá, Matheus!")).toBeVisible({
      timeout: 10000,
    });
    await expect(
      matheusPage.getByRole("button", { name: "Lucas" })
    ).toBeVisible();

    await matheusPage.waitForTimeout(450);
    await matheusPage.screenshot({
      path: path.join(SCREENSHOT_DIR, "05-ready-draw-390x844.png"),
    });

    // Click primary draw CTA, capture assertive pop-open + fountain confetti + balloons, then keepsake card
    await matheusPage.getByTestId("draw-cta-button").click();
    await matheusPage.waitForTimeout(1050);
    await matheusPage.screenshot({
      path: path.join(SCREENSHOT_DIR, "05b-opening-balloons-390x844.png"),
    });

    const revealedNameEl = matheusPage.getByTestId("revealed-recipient-name");
    await expect(revealedNameEl).toBeVisible({ timeout: 10000 });
    const matheusRecipient = (await revealedNameEl.textContent())!.trim();
    expect(allNames).toContain(matheusRecipient);
    expect(matheusRecipient).not.toBe("Matheus Oliveira");
    expect(matheusRecipient).not.toBe("Clara Mendes");
    await expect(matheusPage.getByText("Até R$ 50")).toBeVisible();

    await matheusPage.waitForTimeout(300);
    await matheusPage.screenshot({
      path: path.join(SCREENSHOT_DIR, "06-revealed-result-390x844.png"),
    });

    // Switch to child Lucas on the same device and draw Lucas's secret friend!
    await matheusPage.getByRole("button", { name: "Lucas" }).click();
    await expect(matheusPage.getByText("Olá, Lucas!")).toBeVisible();
    await matheusPage.getByTestId("draw-cta-button").click();
    await expect(
      matheusPage.getByTestId("revealed-recipient-name")
    ).toBeVisible({ timeout: 10000 });
    const lucasRecipient = (
      await matheusPage.getByTestId("revealed-recipient-name").textContent()
    )!.trim();
    expect(allNames).toContain(lucasRecipient);
    expect(lucasRecipient).not.toBe("Lucas Oliveira");
    expect(lucasRecipient).not.toBe(matheusRecipient);

    // 7. Verify ZERO sensitive data in localStorage / sessionStorage
    const storageDump = await matheusPage.evaluate(() => ({
      local: JSON.stringify(window.localStorage),
      session: JSON.stringify(window.sessionStorage),
    }));
    expect(storageDump.local).not.toContain(matheusRecipient);
    expect(storageDump.local).not.toContain(lucasRecipient);
    expect(storageDump.session).not.toContain(matheusRecipient);

    // 8. Reload persistence & privacy shield toggle
    await matheusPage.reload();
    await expect(
      matheusPage.getByTestId("veiled-recipient-placeholder")
    ).toBeVisible();
    await matheusPage.getByTestId("toggle-visibility-button").click();
    await expect(matheusPage.getByTestId("revealed-recipient-name")).toHaveText(
      matheusRecipient
    );
    await matheusCtx.close();

    // 9. Recovery Code in brand-new device context restores BOTH Matheus and Lucas
    const newDeviceCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const newDevicePage = await newDeviceCtx.newPage();
    await newDevicePage.goto(inviteHref!);
    await newDevicePage
      .getByRole("button", { name: "Usar meu código secreto" })
      .click();
    await newDevicePage
      .getByLabel("Código secreto de recuperação")
      .fill(matheusCode);
    await newDevicePage
      .getByRole("button", { name: "Restaurar meu acesso" })
      .click();
    await newDevicePage.getByTestId("toggle-visibility-button").click();
    await expect(
      newDevicePage.getByTestId("revealed-recipient-name")
    ).toHaveText(matheusRecipient);
    await expect(
      newDevicePage.getByRole("button", { name: "Lucas" })
    ).toBeVisible();
    await newDeviceCtx.close();

    // 10. Organizer API still leaks ZERO reveal status or assignments
    const orgApiRes = await orgContext.request.get(
      `${baseURL}/api/admin/events/${slug}`
    );
    expect(orgApiRes.status()).toBe(200);
    const orgPayloadText = await orgApiRes.text();
    expect(orgPayloadText).not.toContain("hasOpened");
    expect(orgPayloadText).not.toContain("revealed");
    expect(orgPayloadText).not.toContain("assignment");
    expect(orgPayloadText).not.toContain("openedAt");
    await orgContext.close();

    // 11. Reduced-motion 2D fallback parity for Clara + Invalid Link check
    const reducedCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    const reducedPage = await reducedCtx.newPage();
    await reducedPage.goto(inviteHref!);
    await reducedPage
      .getByRole("button", { name: "Usar meu código secreto" })
      .click();
    await reducedPage
      .getByLabel("Código secreto de recuperação")
      .fill(otherCodes["Clara Mendes"]);
    await reducedPage
      .getByRole("button", { name: "Restaurar meu acesso" })
      .click();
    await expect(reducedPage.getByText("Olá, Clara!")).toBeVisible({
      timeout: 10000,
    });
    await reducedPage.getByTestId("draw-cta-button").click();
    const claraResult = reducedPage.getByTestId("revealed-recipient-name");
    await expect(claraResult).toBeVisible({ timeout: 5000 });
    const claraRecipient = (await claraResult.textContent())!.trim();
    expect(claraRecipient).not.toBe("Clara Mendes");
    expect(claraRecipient).not.toBe("Matheus Oliveira");
    await reducedPage.screenshot({
      path: path.join(SCREENSHOT_DIR, "07-reduced-motion-fallback-390x844.png"),
    });

    await reducedPage.goto("/e/convite-inexistente-abc123");
    await expect(
      reducedPage.getByText("Este convite não foi encontrado.")
    ).toBeVisible();
    await reducedCtx.close();
  });

  test("multi-viewport visual QA capture across all 6 mandatory resolutions", async ({
    browser,
    request,
    baseURL,
  }) => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

    // Seed a released event rapidly via API so visual captures stay fast and crisp
    const login = await request.post(`${baseURL}/api/admin/auth`, {
      data: { accessKey: ORGANIZER_KEY },
    });
    expect(login.status()).toBe(200);

    const created = await request.post(`${baseURL}/api/admin/events`, {
      data: {
        name: "Natal do Ateliê 2026",
        eventDate: "24 de Dezembro às 21h",
        giftBudget: "Até R$ 50",
      },
    });
    const { event } = (await created.json()) as { event: { slug: string } };
    const slug = event.slug;

    // Register 2 participants via isolated contexts
    const regA = await request.post(`${baseURL}/api/events/${slug}/register`, {
      data: { name: "Matheus Oliveira", childrenNames: ["Lucas Oliveira"] },
    });
    const { recoveryCode } = (await regA.json()) as { recoveryCode: string };

    await request.post(`${baseURL}/api/events/${slug}/register`, {
      data: { name: "Sofia Lima" },
    });

    const detail = await request.get(`${baseURL}/api/admin/events/${slug}`);
    const detailData = (await detail.json()) as {
      participants: Array<{ id: string }>;
    };
    for (const p of detailData.participants) {
      await request.patch(
        `${baseURL}/api/admin/events/${slug}/participants/${p.id}`,
        { data: { status: "APPROVED" } }
      );
    }
    const released = await request.post(
      `${baseURL}/api/admin/events/${slug}/release`
    );
    expect(released.status()).toBe(200);

    // Home captures
    const homeCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
    });
    const homePage = await homeCtx.newPage();
    await homePage.goto("/");
    await homePage.screenshot({
      path: path.join(SCREENSHOT_DIR, "00-home-390x844.png"),
      fullPage: true,
    });
    await homePage.setViewportSize({ width: 1440, height: 900 });
    await homePage.screenshot({
      path: path.join(SCREENSHOT_DIR, "00-home-1440x900.png"),
      fullPage: true,
    });
    await homeCtx.close();

    // Capture Ready-to-Draw and Revealed Result across all 6 mandatory resolutions
    const vpCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
    });
    const vpPage = await vpCtx.newPage();
    await vpPage.goto(`/e/${slug}`);
    await vpPage.getByRole("button", { name: "Usar meu código secreto" }).click();
    await vpPage.getByLabel("Código secreto de recuperação").fill(recoveryCode);
    await vpPage.getByRole("button", { name: "Restaurar meu acesso" }).click();
    await expect(vpPage.getByText("Olá, Matheus!")).toBeVisible({ timeout: 10000 });
    await expect(vpPage.locator("canvas")).toBeVisible({ timeout: 10000 });
    await vpPage.waitForTimeout(700);

    for (const vp of AUDIT_VIEWPORTS) {
      await vpPage.setViewportSize({ width: vp.width, height: vp.height });
      await vpPage.waitForTimeout(300);
      await vpPage.screenshot({
        path: path.join(SCREENSHOT_DIR, `05-ready-draw-${vp.name}.png`),
      });
    }

    await vpPage.setViewportSize({ width: 390, height: 844 });
    await vpPage.getByTestId("draw-cta-button").click();
    await expect(vpPage.getByTestId("revealed-recipient-name")).toBeVisible({
      timeout: 10000,
    });

    for (const vp of AUDIT_VIEWPORTS) {
      await vpPage.setViewportSize({ width: vp.width, height: vp.height });
      await vpPage.waitForTimeout(250);
      await vpPage.screenshot({
        path: path.join(SCREENSHOT_DIR, `06-revealed-result-${vp.name}.png`),
      });
    }

    await vpCtx.close();
  });
});
