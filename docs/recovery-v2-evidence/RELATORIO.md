# Kamby Recovery & Stabilisation — revisão 2

## Escopo
Continuação local da versão `Kamby-Recovery-Stabilisation.zip`. Intervenção delimitada à concorrência dos eventos da sessão de conta, sem alterar a interface. Base extraída de novo e preservada. Leitura do AGENTS.md e dos sete volumes product. Não foram alterados serviços remotos nem dados reais.

## Causa e correcção
Os dois controladores merchant incrementavam `accountRequest` incondicionalmente quando recebiam eventos de autenticação diferentes de INITIAL_SESSION. Um TOKEN_REFRESHED ou SIGNED_IN repetido para a mesma identidade podia invalidar a leitura em curso ou o diálogo de aceitação dos termos (que depende de `isCurrent()`), provocando recarregamentos. A possibilidade foi identificada por análise do código; não foi reproduzida num navegador real. O novo módulo `account-session-events.js` diferencia a continuidade da mesma identidade de uma mudança efectiva de conta. Logout e mudança de identidade invalidam pedidos obsoletos e preservam as rotinas de limpeza existentes. Um pedido em curso pode ser reutilizado para eventos redundantes; USER_UPDATED continua a desencadear nova leitura, e a recuperação mantém o processamento próprio. Não se alterou a política de autorização nem o SDK.

| Ficheiro | Mudança |
|---|---|
| frontend/account-session-events.js | Novo classificador de eventos por identidade |
| frontend/merchant-advanced.js | Integração do classificador e reutilização de carregamento |
| frontend/merchant-legacy.js | Mesma integração, sem retirar compatibilidade |
| tests/account-session-events.test.mjs | Quatro testes de regressão do classificador |

## Validação executada
- Referência: 170/170 testes frontend aprovados.
- Revisão 2: 174/174, zero falhas e zero ignorados.
- Build: aprovado (47 recursos essenciais, 519 KiB de pré-cache).
- Suite SQL local: aprovada; caso DELETE da API alojada continua NOT_RUN conforme o próprio ensaio.
- HTML principal, todos os CSS e os 80 ficheiros Supabase comparados byte a byte com a base: iguais. Nenhuma migração, chave ou contrato alterado.
- Chromium: segunda tentativa com interceptação local de rede retornou net::ERR_BLOCKED_BY_ADMINISTRATOR. Não se tentou contornar a política. Sem resultado visual ou E2E real.

## Decisões e limites
Escopo restrito aos eventos de sessão: não foi feita a extracção completa do perfil para fora do módulo merchant, nem modificada a arquitectura CSS ou UI. Os quatro testes novos validam o classificador, não o fluxo integral no navegador. A correcção deve ser ensaiada com sessão real, incluindo renovação de token durante a aceitação dos termos, mudança de identidade, logout, recuperação e Google. Mantêm-se pendentes os gates de publicação do relatório anterior, a matriz de screenshots, QA de PWA física e avaliação de desempenho. Não houve deploy ou alteração de dados reais. A revisão é candidata a validação local, não uma aprovação para produção.

## Reproduzir
`npm ci`, `npm run test:frontend`, `npm test`, `npm run build`. Os logs, hash da base e patch incremental estão em `docs/recovery-v2-evidence/`. Preservar o ZIP anterior para rollback.
