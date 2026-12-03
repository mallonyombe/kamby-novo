# Kamby Recovery & Stabilisation — R11

Base: Kamby-Recovery-Stabilisation-R10.zip, SHA-256 13a6d90fc10ce4650d88d5a72fbcaf2065e25b544841875d92841ecb03c19254.
Escopo local, sem GitHub, Vercel ou escrita no Supabase real. Leitura da constituição AGENTS.md e dos sete documentos de produto, incluindo as sete leis de UX. Intervenção de cinco ficheiros de frontend, um documento e um novo ficheiro de testes. Não foram executados agentes independentes.

## 1. Visual, feedback e movimento

- `index.html`: a expiração do toast preserva o foco também no botão de fechar. Mantém durações de 3,2/5/5,5/6,5 s, e animação de entrada/saída de 160/140 ms existente. A escolha do tom exige propriedade própria do mapa de estados, evitando nomes herdados como `constructor`; o tom desconhecido usa info.
- `commerce.css` e `design-tokens.css`: 12 tokens semânticos mantêm os valores da R10. Os controlos de avisos têm min-height e min-width de 44 CSS px usando `--ui-target`, incluindo a largura do botão de fechar.
- Contrastes calculados sobre valores declarados (texto/ícone): sucesso 12,17/7,48; erro 12,35/6,84; informação 11,35/7,08; atenção 10,75/7,81. Não são medições do ecrã renderizado. As superfícies escuras dos avisos em ambos os temas são a opção já existente, não uma mudança de identidade.
- Nenhum novo toast, botão, ecrã, som, vibração, efeito de mola ou fluxo. Sem mudanças de posição global dos CTAs. `docs/product/02-MOTION-FEEDBACK.md` recebe critérios de feedback proporcional, foco, safe areas, contraste e movimento reduzido.

## 2. Cache e memória

- `index.html`: a cache de URLs assinadas elimina entradas expiradas ao consultar outra fotografia, actualiza recência nos hits e limita a 256 entradas **concluídas**, excluindo as pendentes do limite. Continua a deduplicar pedidos em curso e a não guardar respostas vazias. TTL anterior de 50 minutos mantido; a URL é solicitada com validade de 3600 s. O limite de 256 é uma hipótese conservadora de engenharia, não derivada de benchmark. Não limita o número de pedidos de assinatura em curso nem a memória total de imagens decodificadas; estas permanecem investigações distintas. A limpeza é oportunista, não um temporizador contínuo.
- `sw.js`: instalação em lotes de quatro downloads, gravados antes de iniciar o lote seguinte. Todos os recursos obrigatórios continuam a ser exigidos e erros impedem concluir a instalação; não há skipWaiting. Respostas privadas permanecem excluídas. Um lote anterior pode ficar na cache da versão cuja instalação falhou; o worker não activa, mas uma política específica de recolha de caches de instalações falhadas é trabalho futuro. Não foi testado o ciclo de vida em navegador real.
- Teste simulado de 12 recursos: máximo simultâneo anterior 12; novo máximo <=4; todos os 12 guardados. O limite de quatro é escolha conservadora, a validar em redes e aparelhos reais. Não se infere melhoria de tempo de carregamento ou consumo RAM em produção.

## 3. Autenticação

`ensureMerchantReady` inicia o carregamento do SDK em paralelo com estilos e módulo comercial. Não espera que a sondagem de compatibilidade do editor termine para iniciar o SDK. O cache de promessa da importação limpa a rejeição local; não garante que um browser repita uma importação falhada. A renderização da conta ainda depende do controlador comercial e a separação arquitectural completa não foi concluída. Nenhum campo ou estilo de login modificado. O teste de integração usa substituição explícita da importação dinâmica por stub, com CSS pendente; não autentica com o Google nem com Supabase remoto.

## 4. Persistência de formulários

`seller-setup.js`: o rascunho local da configuração de loja existente, já isolado por utilizador, passa a guardar eventos `change` além de `input`. Eventos de um diálogo fechado, sessão obsoleta ou configuração concluída não escrevem. Remove gravação automática dos campos sem edição ao abrir. Teste estrutural de integração; não é E2E. Não implementa IndexedDB de rascunhos do editor de produtos, persistência de blobs ou isolamento novo por loja. A recuperação durável do editor de produto continua pendente; é necessária uma estratégia de validade por identidade, loja, produto, versão e quota, limpeza em logout, tratamento de conflitos e consentimento apropriado.

## Pesquisa e decisões

- Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/feedback ; https://developer.apple.com/design/human-interface-guidelines/motion ; https://developer.apple.com/design/human-interface-guidelines/buttons ; https://developer.apple.com/design/human-interface-guidelines/color . Feedback proporcional e contextual; hierarquia, acessibilidade e movimento funcional. Não copiar efeitos nativos para PWA sem necessidade.
- web.dev: https://web.dev/learn/pwa/serving ; https://web.dev/articles/service-worker-caching-and-http-caching . Cache-first para shell versionado actual, não aplicar stale-while-revalidate indiscriminadamente a preços/stock, sessão ou contratos privados; revalidação comercial permanece obrigatória antes do contacto.
- MDN: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API ; https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria . IndexedDB suporta dados e blobs, mas quota e eviction exigem tratamento; não prometer armazenamento permanente.

## Evidências e critérios

- Baseline 283/283. Testes novos contra R10: 0/10; contra R11: 10/10. Suite final: 293/293, zero falhas/ignorados. O teste de persistência e os dois testes de CSS são estruturais; os restantes exercitam funções reais com dependências simuladas. Não equivalem a dez defeitos independentes.
- `npm run build`: aprovado, 47 recursos essenciais, 529 KiB em pré-cache. `npm test`: 45 linhas PASS na suite SQL local. DELETE API hospedada explicitamente NOT_RUN pelo próprio teste. Sem verificação de RLS em produção.
- Chromium: tentado com o fixture existente e rede externa bloqueada. Falhou no primeiro `page.goto` com ERR_BLOCKED_BY_ADMINISTRATOR. Não há capturas, computed styles, E2E, teste de teclado real, medições de memória ou latência. O fixture temporário foi removido. A auditoria visual integral e a validação real de OAuth permanecem pendentes.
- SHA-256: 16/18 CSS intactos, 80/80 ficheiros Supabase intactos, 62/62 testes e fixtures anteriores intactos, lockfile idêntico, marcação antes do módulo principal igual; restantes diferenças de HTML estão no JavaScript. Nenhum ficheiro fonte eliminado. Consultar `docs/recovery-v11-evidence/` para logs, patch e inventário.

## Próximas quatro frentes — não executadas nesta revisão

1. Arquitetura de autenticação: controlador de conta independente de editor e estilos, com testes de sessão, callback e falha comercial.
2. Persistência durável de rascunhos: IndexedDB e blobs, identidade/loja/produto, versão, limites, logout, conflito, restauração explícita e erros reais de quota.
3. Performance: limitar concorrência de assinaturas e decodificação de fotografias, medir LCP/INP/CLS, memória e revalidação, testar falhas de instalação/cache e rede lenta.
4. UX por superfície: medir hierarquia e zona de alcance das acções, contraste, estados, teclado, densidade, scroll, motion, safe areas e sete leis de UX, com capturas comparativas em 320/390/1040 px claro/escuro e demais larguras do contrato. Não redesenhar sem evidência.

Estado: revisão local com testes aprovados; não Release Candidate. A publicação e a alteração de dados/configurações reais não foram feitas.
