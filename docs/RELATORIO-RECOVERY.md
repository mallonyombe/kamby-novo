# Kamby Recovery & Stabilisation
## Relatório técnico de manutenção — 1 de Dezembro de 2026

**Resultado:** versão candidata à validação, com correcções de estabilidade e preservação do login original. Não é uma certificação de produção.

**Referência:** `Kamby-login-original.zip` — SHA-256 `e5a68c43a115a6aa983d4e6d68d4620ff2503ed95fab67025830b9ac893d50f6`. Trabalhou-se numa cópia isolada. Nenhum ficheiro de código-fonte existente foi removido. Não houve publicação no GitHub/Vercel nem alteração da base de dados alojada.

## 1. Resumo executivo

O projecto foi auditado por fluxo, preservando a arquitectura HTML/CSS/ES Modules, Supabase, PWA, o design e a lógica comercial. A autenticação original mantém o formulário `profileLoginForm` e o botão `btnGoogleSignIn` com HTML idêntico ao da referência. Os estilos `merchant.css`, `screen-refinements.css`, `design-tokens.css`, o logótipo e `catalogue-config.js` são byte a byte idênticos. A base contém **80 ficheiros Supabase byte a byte idênticos** (incluindo migrações, contratos e testes). O lockfile também não foi alterado.

## 2. Intervenções efectuadas

| Área | Causa e correcção | Ficheiros |
|---|---|---|
| Autenticação | Um controlador comum para telefone/email, palavra-passe e Google. O editor legado deixa de perder o Google. Descoberta de fornecedor volta a tentar quando a ligação regressa. | account-auth.js, merchant-advanced.js, merchant-legacy.js |
| Compatibilidade | Diferencia ausência confirmada da coluna (42703/PGRST204) de falha de rede, 401/403/429/5xx; só a primeira selecciona o legado. Timeout aborta o pedido; falha transitória não fica guardada como incompatibilidade. Por segurança de continuidade, editor actual é o default em estado incerto. | catalogue-contract.js, merchant.js |
| Recuperação | Inicialização de auth quando há callback, subscrição antecipada de PASSWORD_RECOVERY e latch de uso único. Recuperação vinculada ao ID de sessão; marcador URL isolado não concede privilégio. Encerramento da vista limpa o modo de recuperação; sucesso regressa ao perfil. | platform.js, account-recovery.js, settings.js, index.html |
| Navegação | Validação de segmentos codificados, rota desconhecida de definições rejeitada, histórico principal sem duplicar destino, registo/recuperação regressam ao pai quando há histórico, compatibilidade com #entrar e #login-email. | navigation.js, index.html, settings.js |
| Carrinho | Leitura tolerante para apresentação, leitura estrita antes de escrita para não destruir dados inválidos, serialização Web Locks onde disponível, mudança por identificador de linha, actualização scoped por loja, feedback de erro e confirmação só depois de guardar. Limpeza explícita remove também a chave legada. | commerce-domain.js, index.html, merchant-advanced.js, merchant-legacy.js |
| Aparência | Tema aplica-se mesmo se persistência local estiver bloqueada e comunica essa limitação; cor de disponibilidade respeita tema explícito. | theme.js, settings.js, index.html |
| Toque | Alvo de quantidade 44 px em vez de 40 px no estilo comercial; mantém ícones, texto e layout existente. | commerce.css |
| PWA | Elimina skipWaiting forçado para não substituir o worker sob clientes ainda dependentes do build anterior. Novo worker aguarda fecho das janelas controladas; teste browser actualizado para esse ciclo. Fronteiras de cache privadas preservadas. | sw.js, tests/pwa-offline-browser.mjs |
| Segurança web | Cabeçalhos nosniff e strict-origin-when-cross-origin para a superfície pública; protecções administrativas existentes mantidas. Sem CSP bloqueante nem mudança de dados. | vercel.json |
| Governação | Recuperação de cinco volumes em falta, derivados das fontes existentes; reforço de AGENTS.md e contrato do login. | docs/product, AGENTS.md |
| QA | Dez testes adicionais de regressão, fixture Google/legado, script opcional Chromium para 7 larguras × 2 temas. | tests/ |

## 3. Validação e evidências

| Verificação | Resultado |
|---|---|
| Frontend antes | 160/160 PASS |
| Frontend depois | 170/170 PASS, 0 falhas, 0 ignorados |
| SQL local / PGlite + gerador de ensaio alojado | 45 linhas PASS; sem acesso a produção. O caso DELETE da API alojada permanece NOT_RUN conforme saída original. |
| Build | PASS — 47 recursos essenciais, 519 KiB de pré-cache |
| Sintaxe JS | 55 módulos + scripts inline, PASS |
| IDs HTML | 268 IDs únicos, PASS |
| Login original | Formulário e botão Google comparados com a referência, idênticos |
| Dados e contratos Supabase | 80 ficheiros idênticos; nenhuma migração nova |
| Referência multiagentes | Validador de 30 agentes e 10 agentes de marca, PASS |
| Chromium visual/E2E | NOT_RUN — net::ERR_BLOCKED_BY_ADMINISTRATOR ao navegar para servidor local |
| OAuth real, email de recuperação e PWA em dispositivos físicos | NOT_RUN |

Logs, inventário de mudanças e patch encontram-se em `docs/recovery-evidence/`. O relatório é acompanhado do build regenerado, sem fixtures QA incorporados em produção. As simulações unitárias não demonstram a validade de uma sessão externa nem o comportamento do teclado nativo.

## 4. Estado das nove fases

| Fase | Estado |
|---|---|
| 01 Protecção | Base isolada, SHA-256, referência de testes, diff concluídos. Sem branch remota, por decisão de não publicar. |
| 02 Autenticação | Controlador partilhado e ciclo de callback corrigidos; OAuth e recuperação reais pendentes. A conta ainda depende do bootstrap do módulo merchant e dos estilos lazy; separação completa requer trabalho arquitectural e E2E. |
| 03 Navegação | Correcções direccionadas e testes de funções; historial complexo, formulários sujos, scroll e dispositivo real pendentes. |
| 04 Auditoria visual | Revisão estática e pequenas correcções; comparação de screenshots e revisão de todas as telas NOT_RUN. |
| 05 Design System | Verificou-se que os tokens antigos inline são definições sem consumidores, explicitamente mantidas pelo contrato de teste. Não removidos. Tokens canónicos e paleta preservados; consolidação das regras sobrepostas adiada até existir evidência visual. |
| 06 Backend e segurança | Testes SQL locais concluídos e headers públicos reforçados. Auditoria da configuração alojada, teste de headers no Vercel e CSP report-only não executados. Nenhuma escrita remota. |
| 07 Performance/PWA | Cache e activação revistos; build válido. Medição real, teste offline de troca de versões e Lighthouse pendentes. |
| 08 QA | 170 testes, 45 verificações SQL PASS; matriz browser preparada, mas bloqueada. |
| 09 Documentação | Cinco documentos recuperados como sínteses, patch, evidências e regras para agentes. Não são especificações visuais novas. |

## 5. Decisões conservadoras e riscos residuais

- Mantivemos a arquitectura e a composição visual; não removemos CSS duplicado por volume. Algumas sobreposições são intencionais. Não removemos os literais inline antigos porque `01-DESIGN-SYSTEM.md` exige autorização explícita para alterar o contrato de teste.
- A serialização entre abas exige Web Locks e contexto seguro; navegadores que não suportam esta API continuam com fallback, sem garantia de exclusão mútua entre abas. A leitura estrita recusa sobrescrever dados corrompidos; recuperação manual/limpeza explícita pode ser necessária. Um teste real multiaba deve preceder lançamento.
- O ciclo novo de PWA privilegia consistência sobre actualização imediata: fechar todas as janelas antigas pode ser necessário. Não há novo aviso visual de versão para evitar alterar o design.
- O fallback em falha de verificação de esquema usa o editor actual. Se uma instalação realmente legada estiver offline, operações que dependem do esquema actual podem não funcionar até reabrir com ligação e confirmar compatibilidade.
- Google regressa ao perfil por defeito; o retorno universal à intenção de origem após OAuth externo ainda precisa de validação e desenho controlado. A recuperação mantém o redirect existente; não alterámos allowlists ou templates alojados.
- Cabeçalhos novos requerem validação efectiva após eventual deploy. CSP em modo report-only deve ser calibrada com as origens efectivamente usadas e sem endpoint externo não autorizado; não foi aplicada por falta de medições em navegador.
- Não temos uma versão anterior à intervenção da outra AI além do ZIP de referência. O diff prova as mudanças desta recuperação, não atribui a terceiros a autoria de todos os defeitos anteriores.

## 6. Reproduzir localmente

```sh
npm ci
npm run test:frontend
npm test
npm run build
python3 -m http.server 4173 --directory dist
```

Abrir `http://localhost:4173`. Para os testes SQL em ambientes que precisem da instalação separada: `npm ci --prefix supabase/tests`.

Matriz visual opcional, com Playwright Python e Chromium instalados:

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/recovery-browser.py
```

A matriz usa a fixture existente, não envia pedidos de teste ao Supabase real e remove a página QA do `dist` ao terminar. Este script foi verificado sintacticamente, não executado até ao fim. Para PWA: instalar Playwright Node num ambiente QA separado e executar `node tests/pwa-offline-browser.mjs` depois do build. Opcionalmente indicar `KAMBY_QA_CHROMIUM`.

## 7. Gate de publicação

1. Executar a matriz browser e comparar screenshots com o ZIP de referência; testar Android/iOS, teclado, safe areas, scroll e movimento reduzido.
2. Confirmar sessões reais autorizadas: email/telefone, Google OAuth, registo, recuperação de palavra-passe e logout; confirmar conta/permissões e retorno de rota.
3. Verificar carrinho multiaba e mudança de preços/stock, catálogo, WhatsApp, painel lojista e gestor usando fixtures ou contas autorizadas.
4. Validar PWA instalada, offline, transição de versão e cache privado; medir desempenho real e inspeccionar headers de preview.
5. Só publicar após resolver quaisquer regressões e obter aprovação. Preservar o ZIP original para rollback.

## 8. Referências técnicas consultadas

- Supabase JS Auth — onAuthStateChange: https://supabase.com/docs/reference/javascript/auth-onauthstatechange
- Supabase JS Auth — resetPasswordForEmail: https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail
- Supabase PKCE: https://supabase.com/docs/guides/auth/sessions/pkce-flow
- Documentos locais: `AGENTS.md`, `docs/product/00-PRINCIPLES.md`, `docs/product/01-DESIGN-SYSTEM.md`, `docs/REVIEW-END-TO-END.md`, `docs/MOTION.md`, `docs/CONTRACT.md`, `docs/SECURITY-REVIEW.md`.

**Conclusão:** a versão de recuperação está pronta para ensaio local, não para publicação automática. Os resultados comprovam a estabilidade estática, do build e dos testes locais; não substituem a validação de interface, autenticação externa e produção.
