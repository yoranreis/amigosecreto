# Relatório Final de Segurança, Usabilidade, Direção Artística e Desempenho

**Projeto:** O Segredo é a Magia — Atelier de Amigo Secreto  
**Direção Artística Aprovada:** Conceito A — *Christmas Atelier*  
**Infraestrutura:** Next.js 16 (App Router) + Vercel Functions + Upstash Redis + Node.js `crypto`

---

## 1. Auditoria de Segurança e Privacidade

| Requisito | Implementação Verificada | Status |
| :--- | :--- | :---: |
| Acesso exclusivo ao Redis no back-end | `src/lib/server/env.ts` valida `typeof window === "undefined"`; nenhuma chave `NEXT_PUBLIC_` exposta. | Aprovado |
| Atribuições protegidas em repouso | Criptografia autenticada **AES-256-GCM** com IV aleatório de 96 bits e AAD vinculado a `eventId:giverId` (`src/lib/server/crypto.ts`). Transplante entre participantes falha a autenticação GCM. | Aprovado |
| Tokens e códigos secretos protegidos | Tokens de sessão armazenados apenas como HMAC-SHA256 com pepper; códigos secretos de 16 caracteres (~78,5 bits) protegidos por `scrypt` com sal aleatório e verificação `timingSafeEqual`. | Aprovado |
| Cookies seguros | `HttpOnly`, `Secure` (em HTTPS / Vercel), `SameSite=Lax`, `Path=/` + validação de origem `Origin`/`Host` contra CSRF em todas as rotas mutáveis. | Aprovado |
| Zero indicadores de revelação ao organizador | Nenhuma rota `/api/admin/*` acessa `reveal-store.ts`, `assignments` ou `opened`. Nenhum timestamp, ordem ou contador de abertura é armazenado ou retornado. Coberto por auditoria estática + teste de snapshot antes/depois. | Aprovado |
| Isolamento familiar (pais e filhos) | `reveal-store.ts` valida estritamente `target.id === auth.id \|\| (target.isChild && target.guardianId === auth.id)`. Tentativas entre famílias distintas retornam `403 Forbidden`. | Aprovado |
| Atomicidade e concorrência | Registro e liberação do sorteio executados via **Lua Scripts atômicos** + trava `SET NX`. Teste de 8 liberações simultâneas confirma exatamente 1 sucesso e 7 respostas `409 Conflict`; 6 revelações simultâneas são 100% idempotentes. | Aprovado |
| Cache, indexação e vazamento de Referer | `Cache-Control: no-store, private`, `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`, `robots.txt` com `disallow: /`, CSP restritiva e zero resultados em `localStorage`/`sessionStorage`. | Aprovado |
| Rate limiting e expiração | Rate limiting atômico via Redis Lua em login administrativo, cadastro, recuperação por código secreto e revelação. TTL automático de **30 dias** (`2.592.000s`) em todas as chaves do evento. | Aprovado |

### Limitações Documentadas do Modelo de Confiança
O operador da infraestrutura com acesso simultâneo ao painel **Upstash Redis** e às variáveis de ambiente/código na **Vercel** (`ASSIGNMENT_ENCRYPTION_KEY`) poderia tecnicamente descriptografar registros fora da aplicação. Dentro da aplicação (painel administrativo, APIs e navegadores), o isolamento e o sigilo são rigorosamente aplicados.

---

## 2. Qualidade do Motor de Sorteio

- **Validação prévia exata:** Algoritmo de emparelhamento máximo bipartido **Hopcroft-Karp** ($O(E\sqrt{V})$) detecta restrições incompatíveis (inclusive violações do Teorema de Hall) antes de permitir a liberação.
- **Geração CSPRNG garantida:** Embaralhamento Fisher-Yates com `crypto.randomInt` + heurística MRV + verificação incremental de viabilidade garante que o sorteio **nunca** trava no último participante e respeita 100% das restrições cadastradas.
- **Testes automatizados (Vitest):** 23 testes aprovados cobrindo de 2 a 60 participantes, restrições mútuas de casais, grafos de solução única, restrições impossíveis, variedade criptográfica, impersonação, isolamento familiar `403`, rotação de sessão pós-recuperação, concorrência e rotas HTTP.

---

## 3. Auditoria Visual e Duas Rodadas de Refinamento (6 Resoluções)

Todas as telas principais foram capturadas e inspecionadas em Chromium real com renderização WebGL nas 6 resoluções obrigatórias: `360×800`, `390×844`, `430×932`, `768×1024`, `1440×900` e `1920×1080`.

### Rodada 1 — Problemas Identificados e Corrigidos
1. **Enquadramento da câmera 3D no modo retrato mobile (`390×844`):** O FOV vertical fixo aproximava excessivamente a caixa nas laterais. **Correção:** Distância de câmera adaptativa proporcional ao `aspect` no modo retrato (`portraitScale`), devolvendo o respiro editorial ao redor da caixa em todas as larguras móveis.
2. **Performance GPU móvel (`ContactShadows`):** Sombra sendo recalculada a cada quadro. **Correção:** Baking em quadro único (`frames={1}`, `resolution={256}`), detecção de GPUs modestas/software para clamp adaptativo de DPR (`[1, 1.15]`) e carregamento progressivo do WebGL após pintura inicial da UI.
3. **Colisão no cabeçalho mobile durante abertura (`390×844`):** Etiquetas `PULAR` e `SOM: ON` encostavam no título do evento e quebravam linha. **Correção:** `min-w-0 flex-1 truncate` no título e botões `whitespace-nowrap` compactos (`Pular` e `Som`/`Mudo`).
4. **Quebra de texto em CTAs móveis e link coletivo:** Botões de confirmação/liberação quebravam em duas linhas e a URL deixava caractere órfão. **Correção:** Copy enxuta em linha única e contêiner dedicado com rolagem limpa para o link coletivo.

### Rodada 2 — Refinamentos Artísticos e Evolução Familiar
1. **Feixe volumétrico de luz interna sem arestas poligonais:** Substituição de cilindro básico translúcido por **shader GLSL customizado** com atenuação vertical e queda Fresnel suave, eliminando qualquer borda rígida na abertura e na tela final em `1440×900` e `1920×1080`.
2. **Interior oco real da caixa 3D:** Fitas verticais reposicionadas exclusivamente nas 4 faces externas, revelando cavidade interna limpa com revestimento dourado iluminado ao levantar a tampa.
3. **Visibilidade imediata dos balões 3D e confetes:** Calibração da altura inicial de surgimento e velocidade orgânica de descida para que balões vinho, esmeralda, pérola e champanhe (com cordões curvos dourados) emoldurem visivelmente a celebração tanto no mobile quanto no desktop.
4. **Contraste de botões sobre a cena aberta:** Fundo translúcido com `backdrop-filter` no botão `Ocultar nome` e reforço de contraste no controle `Rever abertura do presente`.
5. **Jornada familiar com crianças + padrão `Até R$ 50`:** Inclusão do cadastro opcional de filhos (no convite e na sala de espera), selo de criança no painel do organizador, alternador familiar discreto no topo e pré-preenchimento do valor máximo em **Até R$ 50**.

### Rodadas 3, 4 e 5 — Polimento Editorial, Tipografia Windows, Caixa 3D Alta-Costura e Previews (Auditoria por Agente QA Dedicado)
1. **Tipografia cheia e nítida sem halos escuros (especialmente Windows/ClearType/Opera GX):** Substituição da serifada ultrafina `Cormorant Garamond` (300) por **`Fraunces`** (`400/500/600/700`, normal e itálico) combinada com **`Plus Jakarta Sans`** (`400/500/600/700`). Remoção de `text-rendering: optimizeLegibility`, ruído SVG `feTurbulence` sobreposto às letras e `filter: drop-shadow` em textos; inclusão de `color-scheme: dark` e selects nativos escuros (`.atelier-select`).
2. **Previews visuais, OpenGraph e ícones autorais:** Fotografia editorial de estúdio da caixa de veludo esmeralda gerada e otimizada para **`public/images/atelier-gift-preview.jpg`** (emoldurada na home, prévia do convite no painel do organizador e tela inicial do convidado) e **`public/images/og-preview.jpg`** (`1200×630`, 79 KB, pronta para prévia rica ao colar o link no WhatsApp/iMessage). Biblioteca autoral de ícones duotone (`AtelierIcons.tsx`), `BrandMark` refinado, favicon vetorial (`src/app/icon.svg`) e ícone Apple (`src/app/apple-icon.tsx`).
3. **Caixa de presente 3D redesenhada e coreografia assertiva (~2,35s):** Fitas duplas (veludo vinho + cetim champanhe), medalhão de lacre dourado em relevo rente à face frontal, laço de alta-costura com 6 alças em geometria de fita plana e pontas em "V" (cauda de andorinha), moldura dourada na base, interior totalmente forrado em cetim dourado quente nas 4 paredes + fundo, cartão 3D emergindo da caixa, fonte explosiva de confetes saindo de dentro da caixa e feixe volumétrico GLSL iniciando acima da borda (`y = 1.88`, zero vazamento na parede frontal).
4. **Enquadramento 3D adaptativo por altura de tela (`1440×900` vs `1920×1080` vs mobile):** Ajuste específico para telas landscape compactas (`height < 960`), garantindo respiro editorial livre entre o subtítulo `"Chegou a hora de descobrir seu amigo secreto."`, o laço 3D e o botão dourado principal em todas as 6 resoluções obrigatórias.
5. **Segurança e UX auditadas em casos de borda:** Ocultação automática do nome revelado quando a aba vai para segundo plano (`visibilitychange === 'hidden'`), ocultação ao alternar entre pai/mãe e filhos, atualização de TTL da sessão, polling imediato na entrada da sala de espera e fluxo completo sem data de revelação (`eventDate` opcional).

---

## 4. Desempenho, Mobile-First e Acessibilidade

- **Mobile-first real:** Áreas de toque de 44px–56px, safe areas (`env(safe-area-inset-*)`), viewport `100dvh`, uso confortável com uma mão e tipografia de alto contraste (> 11:1 entre off-white `#F5EFE6` e verde profundo `#0B2921`).
- **Independência gráfica:** A revelação do sorteio nunca depende do WebGL; temporizador de salvaguarda e fallback editorial 2D garantem acesso imediato mesmo em aparelhos sem WebGL ou com `prefers-reduced-motion: reduce`.
- **Economia de bateria e plano gratuito Upstash:** Loop WebGL suspenso automaticamente quando a aba fica em segundo plano (`visibilityState === 'hidden'`), descarte completo de geometrias/materiais/texturas no unmount e polling moderado (10s) que pausa em abas inativas.
