# 02 — Movimento e feedback

Documento de recuperação, derivado de `00-PRINCIPLES.md`, `../MOTION.md`, `../LOADING-STATES.md` e `../HEADER-SCROLL.md`. Não é uma nova proposta visual.

- Preservar durações e transições aprovadas; movimento comunica uma mudança real. Uma curva Bézier não é uma simulação física de mola.
- Acções confirmadas pelo servidor só mostram sucesso após confirmação. Carrinho local confirma após persistência.
- Remoção reversível mantém Desfazer; não duplicar feedback quando a alteração já é evidente.
- Foco retorna ao elemento de origem; modais fecham conforme o fluxo existente. Respeitar `prefers-reduced-motion`.
- Loading, estado vazio, erro e retry usam componentes existentes; não apresentar dados fictícios nem substituir erro por zero.

Aceitação: executar testes unitários e navegação real, em tema claro/escuro, com movimento normal/reduzido. Verificar feedback, foco e scroll. A alteração de duração ou estética requer comparação visual.

## R11 — Critérios de feedback e responsividade (pesquisa externa)

Referências: [Apple HIG: Feedback](https://developer.apple.com/design/human-interface-guidelines/feedback), [Motion](https://developer.apple.com/design/human-interface-guidelines/motion), [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [Color](https://developer.apple.com/design/human-interface-guidelines/color). São referências de comportamento, não licença para copiar o aspecto de iOS.

- A confirmação mais discreta suficiente é preferível: mudança contextual, estado inline, aviso breve; interrupção apenas quando a decisão é indispensável.
- Acção primária na zona acessível do polegar, com safe area e teclado respeitados; não deslocar acções aprovadas sem prova visual. Alvos de 44 × 44 CSS px, foco visível e texto legível.
- O feedback utiliza tokens `--ui-feedback-{success,error,info,warning}-{background,ink,accent}`; os valores da R10 são preservados. Texto >= 4,5:1, ícones essenciais >= 3:1; texto e forma complementam a cor.
- Avisos mantêm a duração já aprovada (3,2 s normal, 5 s erro, 5,5 s desfazer, 6,5 s outra acção). Enquanto um controlo do aviso tem foco, não expira. Não bloquear por hover residual do touch. Não acrescentar vibração ou sons automáticos; PWA não garante haptics nativos iOS.
- Movimento discreto, interrompível e com preferência reduzida; manter 160 ms de entrada e 140 ms de saída do aviso existente. Não confundir curva CSS com mola física. Uma operação confirmada não pode ser comunicada como erro de gravação devido a uma actualização posterior.
- Aceitação por superfície: medir alvo e contraste, capturar estados normal/pressionado/foco/desactivado/espera/erro/sucesso, testar teclado, safe areas, tema claro/escuro e movimento reduzido. Nenhuma alteração de posicionamento de CTA, tipografia ou curva global nesta revisão sem comparação real.
