# O Segredo é a Magia — Atelier de Amigo Secreto

Aplicação web full-stack mobile-first para realização de sorteios privados de Amigo Secreto, construída sob a direção artística **Christmas Atelier** (veludo esmeralda `#0B2921`, papel algodão `#F5EFE6`, champanhe escovado `#D4B477` e vinho `#8C2639`), com abertura tridimensional em **Three.js / React Three Fiber**, coreografia unificada em **GSAP + Framer Motion**, persistência serverless em **Upstash Redis** e preparação nativa para deploy na **Vercel**.

---

## Principais Recursos

### Experiência do Participante (Narrativa Contínua em 8 Estados)
- **Link coletivo único (`/e/[slug]`):** Nenhum participante precisa criar conta, definir senha ou instalar aplicativo.
- **Identidade privada automática:** Ao informar o nome, o servidor cria uma identidade única vinculada a cookie seguro (`HttpOnly`, `Secure`, `SameSite=Lax`) e gera um **código secreto individual de recuperação** (16 caracteres sem ambiguidade, ~78,5 bits de entropia, exibido apenas uma vez e armazenado via hash `scrypt` com sal aleatório).
- **Cadastro opcional de filhos pelos pais:** Responsáveis podem cadastrar opcionalmente até 5 crianças junto ao próprio acesso (no ato da inscrição ou na sala de espera enquanto o evento estiver aberto). Após a liberação, cada integrante aprovado recebe seu próprio alternador discreto no topo e pode abrir sua própria caixa 3D individualmente.
- **Sala de espera eficiente:** Polling moderado (10s) sensível à visibilidade da aba (pausa automaticamente em segundo plano e encerra assim que o sorteio é liberado), respeitando com folga o plano gratuito do Upstash.
- **Abertura 3D cinematográfica:** Caixa de presente procedural com bordas chanfradas, texturas PBR em memória (papel algodão e seda grosgrain), tampa com pivô traseiro, feixe volumétrico suave em shader GLSL, balões 3D acetinados com resistência aérea e confetes metálicos em `InstancedMesh` — com som procedural opcional (Web Audio API, silenciável, sem autoplay), botão de pular, fallback editorial 2D e respeito total a `prefers-reduced-motion`.
- **Cartão digital de resultado privado:** Exibe o nome sorteado, o valor máximo do presente (padrão **Até R$ 50**, configurável pelo organizador), lembrete de sigilo e alternância instantânea **Ocultar nome / Revelar novamente** (sem nunca gravar resultados em `localStorage`, cookies ou cache).

### Área do Organizador (`/organizador`)
- Protegida por autenticação via `ORGANIZER_ACCESS_KEY` (comparação em tempo constante via HMAC + `crypto.timingSafeEqual`, cookie `HttpOnly` e rate limiting).
- Criação de eventos com nome, data opcional e valor máximo sugerido do presente (pré-preenchido em **Até R$ 50**).
- Cópia rápida do **link coletivo** (sem integrações externas de mensageria).
- Conferência, aprovação (`Aprovado` / `Pendente`) e remoção de participantes — com selo visual claro para crianças vinculadas a um responsável.
- Cadastro de restrições de sorteio (mútuas para casais/parentes ou direcionadas) com validação matemática em tempo real (**Hopcroft-Karp**).
- **Encerramento e liberação atômica e irreversível:** Trava novas inscrições, gera uma única distribuição completa criptograficamente segura (sem risco de travar no último participante), criptografa cada atribuição individualmente em **AES-256-GCM** e grava tudo em uma operação atômica via Lua Script no Redis.
- **Sigilo absoluto no painel:** O organizador **não visualiza** atribuições, não vê quem já abriu, não vê contadores coletivos, horários, histórico ou ordem de revelação.

---

## Stack Tecnológica

- **Front-end & Back-end:** Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 4
- **Serverless Runtime:** Vercel Functions (Node.js)
- **Persistência:** Upstash Redis (`@upstash/redis`) com Lua Scripts atômicos e TTL automático de **30 dias**
- **Criptografia & Aleatoriedade:** API nativa `node:crypto` (`randomBytes`, `randomInt`, `scryptSync`, `timingSafeEqual`, `createCipheriv` AES-256-GCM)
- **3D & Motion:** Three.js + React Three Fiber + Drei + GSAP + Framer Motion
- **Testes & QA:** Vitest + Playwright

---

## Configuração Local

### 1. Pré-requisitos
- Node.js 20+ (testado em Node 24)
- Conta gratuita no [Upstash Console](https://console.upstash.com/) para criar um banco Redis REST

### 2. Instalação
```bash
npm install
```

### 3. Variáveis de Ambiente
Copie `.env.example` para `.env.local` e preencha todas as chaves:

```bash
cp .env.example .env.local
```

Gere chaves criptográficas fortes usando o próprio Node.js:
```bash
# ASSIGNMENT_ENCRYPTION_KEY (exatamente 64 caracteres hex = 32 bytes)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# SESSION_PEPPER (pelo menos 32 caracteres)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

| Variável | Obrigatória | Descrição |
| :--- | :---: | :--- |
| `UPSTASH_REDIS_REST_URL` | Sim | URL REST do banco Redis no Upstash (nunca use `NEXT_PUBLIC_`) |
| `UPSTASH_REDIS_REST_TOKEN` | Sim | Token REST do Upstash (uso exclusivo no back-end) |
| `ASSIGNMENT_ENCRYPTION_KEY` | Sim | Chave hexadecimal de 64 chars (256 bits) para criptografar atribuições em AES-256-GCM |
| `SESSION_PEPPER` | Sim | Segredo para HMAC de tokens de sessão, `scrypt` e hashes de IP no rate limiter |
| `ORGANIZER_ACCESS_KEY` | Sim | Frase secreta forte (mín. 12 chars) para autenticar o organizador em `/organizador` |
| `EVENT_TTL_SECONDS` | Não | Expiração automática dos dados do evento no Redis (padrão `2592000` = 30 dias) |
| `APP_BASE_URL` | Não | URL pública opcional (inferida automaticamente na Vercel) |

### 4. Executar em Desenvolvimento
```bash
npm run dev
```
Acesse `http://localhost:3000` (e `/organizador` para criar seu primeiro evento).

---

## Configuração do Upstash Redis & Deploy na Vercel

1. **Crie o banco Upstash Redis (Free Tier):**
   - No [console da Upstash](https://console.upstash.com/) (ou diretamente pelo **Vercel Marketplace → Upstash for Redis**), crie um banco Redis na região mais próxima do seu público (ex.: `sa-east-1` ou `us-east-1`).
   - Copie `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`.
2. **Importe o repositório na Vercel:**
   - Acesse [vercel.com/new](https://vercel.com/new) e importe `https://github.com/yoranreis/amigosecreto`.
   - Framework Preset: **Next.js** (detectado automaticamente).
3. **Configure as Environment Variables na Vercel:**
   - Adicione `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `ASSIGNMENT_ENCRYPTION_KEY`, `SESSION_PEPPER`, `ORGANIZER_ACCESS_KEY` e `EVENT_TTL_SECONDS=2592000` em *Settings → Environment Variables*.
4. **Deploy:**
   - Clique em **Deploy**. O projeto não depende de banco relacional, migrações SQL ou disco local. Todos os dados expiram automaticamente após 30 dias via TTL nativo do Redis.

---

## Modelo de Confiança, Privacidade e Limitações

### Garantias da Aplicação
- **Isolamento criptográfico e de API:** Cada atribuição `giverId -> receiverId` é cifrada individualmente com **AES-256-GCM** e AAD vinculado a `(eventId, giverId)`, impedindo transplante entre registros.
- **Zero rotas administrativas de leitura:** Nenhuma rota `/api/admin/*` ou módulo administrativo importa o módulo isolado `src/lib/server/reveal-store.ts` nem acessa o conjunto `opened` ou o hash `assignments` (auditado por testes automatizados).
- **Sem indicadores ao organizador:** Não há marcação de quem abriu, contadores coletivos, timestamps, logs ou ordem de revelação.
- **Proteção contra impersonação e força bruta:** Cookies `HttpOnly`, `Secure` (HTTPS/Vercel), `SameSite=Lax`, validação de origem (CSRF), tokens armazenados em hash HMAC-SHA256, códigos secretos em `scrypt` + `timingSafeEqual` e rate limiting atômico no Redis.
- **Proteção familiar (pais e filhos):** `POST /api/events/[slug]/reveal` exige prova estrita no servidor de que o alvo é o próprio titular da sessão ou uma criança cujo `guardianId` coincide exatamente com o titular; qualquer outra tentativa retorna `403 Forbidden`.
- **Zero vazamento no navegador e mecanismos de busca:** `Cache-Control: no-store, private`, `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`, `robots.txt` bloqueando indexação, CSP restritiva e zero gravação de resultados em `localStorage` ou `sessionStorage`.

### Limitações Inerentes ao Modelo de Confiança
Como o sorteio completo é gerado no servidor (sem protocolo criptográfico distribuído *mental poker* entre navegadores), **o proprietário da infraestrutura** que detiver simultaneamente acesso privilegiado ao banco **Upstash Redis** e às variáveis de ambiente/código na **Vercel** (`ASSIGNMENT_ENCRYPTION_KEY`) poderia tecnicamente inspecionar ou descriptografar atribuições fora da interface da aplicação. Essa limitação é inerente a qualquer arquitetura cliente-servidor e deve ser considerada em cenários que exijam modelo *zero-trust* contra o próprio operador do servidor.

---

## Testes Automatizados e Auditoria

```bash
# Verificação estrita de TypeScript
npm run typecheck

# Testes unitários do motor de sorteio + auditoria de segurança, sigilo, concorrência e rotas HTTP
npm run test

# Build de produção otimizado
npm run build

# Suíte End-to-End (Playwright) com WebGL, fluxo de crianças, fallback reduced-motion e capturas em 6 resoluções
npm run test:e2e
```

Consulte também o relatório completo em [SECURITY_QA_REPORT.md](./SECURITY_QA_REPORT.md).
