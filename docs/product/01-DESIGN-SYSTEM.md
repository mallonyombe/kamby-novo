# 01 — Sistema de design

Este volume fixa a identidade visual do Kamby. Deriva de `00-PRINCIPLES.md`, sobretudo P25, P26, P29, P31, P32 e P39. Serve para uma coisa: o mesmo conceito ter **um nome, um valor e um dono**. Se aqui não está escrito, não existe.

Estado deste volume: contrato de tokens. Não descreve ecrãs, componentes, movimento nem texto; os volumes de recuperação agora disponíveis são sínteses de preservação, não especificações visuais novas.

---

## 1. Fonte de verdade

`frontend/design-tokens.css` é o único sítio onde valores visuais são definidos **para efeito de cascade**. Os ficheiros que precisam desses valores usam `var(--ui-*)`.

Os nomes antigos `--bg-*`, `--text-*`, `--border-subtle`, `--nav-background` e `--mw-*` não têm usos em `frontend/`. Foram substituídos por `var(--ui-*)` ficheiro a ficheiro, e os aliases temporários foram removidos de `design-tokens.css`. `--mw-attention-ink` foi promovido a `--ui-attention`; já não existe nenhum `--mw-*`.

Excepção temporária e registada: `frontend/index.html` mantém as **definições literais** inline porque `tests/buyer-polish.test.mjs:13` as exige como contrato de origem. Nenhum estilo volta a usar esses nomes. Os literais inline não são a fonte de verdade; são dívida de teste, não de desenho. Remover as definições exige primeiro actualizar o contrato do teste com acordo do titular — nunca editar o teste só para o fazer passar.

Regra de ouro: se um valor novo é necessário, adiciona-se primeiro um token `--ui-*` claro e escuro, e só depois se usa. Nunca se cria um nome paralelo.

---

## 2. Tokens canónicos

### 2.1 Superfícies e texto

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--ui-page` | `#f6f7f9` | `#111113` | fundo da página |
| `--ui-surface` | `#fff` | `#1d1d20` | superfície de cartão, folha, painel |
| `--ui-input` | `#efeff2` | `#2b2b30` | campo, botão secundário preenchido |
| `--ui-chip` | `#e9ecef` | `#303036` | chip com função |
| `--ui-text` | `#141619` | `#f5f5f7` | texto principal |
| `--ui-secondary` | `#636a75` | `#b1b1ba` | texto secundário |
| `--ui-muted` | `#69717d` | `#a1a1ad` | texto de menor ênfase |
| `--ui-line` | `#00000012` | `#ffffff1a` | fio fino e separador (P31) |
| `--ui-glass-header` | `rgba(255,255,255,.85)` | `rgba(17,17,19,.85)` | cabeçalho translúcido |
| `--ui-glass-navbar` | `rgba(255,255,255,.88)` | `rgba(29,29,32,.9)` | navegação translúcida |

### 2.2 Acção, foco e alvo

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--ui-selection` | `#a84900` | `#ffac66` | selecção |
| `--ui-focus` | `#a84900` | `#ffac66` | contorno de foco (P38) |
| `--ui-target` | `44px` | `44px` | alvo mínimo (P18) |
| `--ui-font` | sistema | sistema | família tipográfica |

### 2.3 Estado e feedback

P29 dá função à cor: verde confirma, vermelho erra, âmbar chama atenção. Estes tokens existem porque o mesmo estado estava escrito com valores diferentes em ficheiros diferentes.

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--ui-success` | `#267353` | `#6cd99b` | texto e ícone de sucesso |
| `--ui-success-surface` | `rgba(38,115,83,.12)` | `rgba(108,217,155,.16)` | fundo de estado confirmado |
| `--ui-danger` | `#c52a40` | `#ff8080` | erro, acção destrutiva, texto de saída |
| `--ui-attention` | `#955700` | `#ffbd71` | tarefa pendente e estado restrito |

Contraste medido (P38): sucesso no próprio fundo `4,86:1` no claro e `6,79:1` no escuro; perigo `5,18:1` sobre a página clara e `6,93:1` sobre a superfície escura. Nenhum destes tokens pode ser alterado sem repetir a medição.

### 2.4 Excepções temporárias

`--kamby-brand-primary` e `--kamby-brand-accent` são cores da marca definidas em `frontend/index.html` e não entram na grelha neutra. `--brand`, `--warning`, `--success` e `--brand-soft` pertencem ao espaço administrativo e são tratadas quando esse ecrã for revisto; quando isso acontecer, convergem para os tokens de estado acima, não criam uma quarta família.

Isto não é autorização para criar mais excepções. É a lista do que existe e ainda não foi movido.

---

## 3. Aliases removidos

Os aliases serviram apenas como ponte durante a migração. A ordem seguida foi sempre: trocar os usos no ecrã, provar que não sobravam usos, só então apagar o nome.

| Nome antigo | Passou a |
|---|---|
| `--bg-page` | `--ui-page` |
| `--bg-surface` | `--ui-surface` |
| `--bg-input` | `--ui-input` |
| `--bg-chip` | `--ui-chip` |
| `--bg-glass-header` | `--ui-glass-header` |
| `--bg-glass-navbar` | `--ui-glass-navbar` |
| `--text-main` | `--ui-text` |
| `--text-secondary` | `--ui-secondary` |
| `--text-muted` | `--ui-muted` |
| `--border-subtle` | `--ui-line` |
| `--nav-background` | `--ui-glass-header` |
| `--mw-ink` | `--ui-text` |
| `--mw-muted` | `--ui-secondary` |
| `--mw-line` | `--ui-line` |

Prova mínima de que a ponte fechou:

```sh
grep -Roh --include='*.css' --include='*.html' --include='*.js' -E 'var\(--(bg-|text-|border-subtle|nav-background|mw-(ink|muted|line))' frontend
```

O resultado tem de ser vazio. As definições literais em `index.html` são a única excepção e não são usadas por nenhum estilo.

---

## 4. Regras de uso

1. **P39 · Um valor por tema, sempre em conjunto.** Nenhum valor visual é definido só para claro ou só para escuro. Se um token muda, muda nos dois blocos de `design-tokens.css`.
2. **P32 · Um nome por conceito.** `#fff` não pode ser `--ui-surface` num ficheiro e `--bg-surface` noutro.
3. **P31 · Fio antes de caixa.** Separa-se com `--ui-line` e espaço; sombra só em camadas flutuantes.
4. **P25 · Hierarquia com três variáveis.** Tamanho, peso e tom. Cor não substitui peso.
5. **P38 · Contraste e foco.** Foco usa `--ui-focus`; nunca se remove o contorno sem alternativa visível.
6. **Nenhum quarto vocabulário.** `--ui-*` é a direcção. `--mw-*`, `--bg-*` e `--text-*` só diminuem.

---

## 5. Testes executáveis

Auditoria de tokens num ecrã:

```sh
grep -Roh --include='*.css' --include='*.html' -E '\-\-(ui|bg|text|mw)-[a-z0-9-]+' frontend | sort | uniq -c | sort -rn
```

O ecrã revisto não introduz nomes fora da secção 2. Se aparecer um nome novo, a revisão falha até ele ter dono aqui.

Prova visual obrigatória antes de qualquer alteração de token: capturas do ecrã em 320, 390 e 1040 px, claro e escuro, com os fixtures de QA. Comparar pixel a pixel ou por propriedades computadas. Alteração de valor sem captura antes e depois não é aceite.

Tema escuro é estados `data-theme="dark"` e `prefers-color-scheme: dark` com `data-theme="auto"`. Testar os dois. O fixture de lojista usa `auto`.

---

## 6. Pendências que este volume não resolve

- Os cinco volumes em falta foram recuperados como sínteses conservadoras em Kamby Recovery & Stabilisation. Não acrescentam requisitos de desenho; consultar as fontes indicadas em cada volume.
- 158 classes CSS são definidas em mais de um ficheiro. Isto é dívida de estrutura, não de tokens, e fica fora deste volume.
- Todos os ficheiros de `frontend/` já usam apenas `var(--ui-*)` ou tokens semânticos com dono. A migração foi feita em lotes: lojista, casca partilhada, comprador, comércio e configuração. Nenhum nome antigo sobrevive.
- Já não existe nenhum `--mw-*` em `frontend/`. `--mw-attention-ink` foi promovido a `--ui-attention`; as quatro definições locais em `merchant-refinements.css` desapareceram.
- O lojista deixou de ter cores de estado escritas à mão. Sucesso, perigo e atenção vêm de `--ui-success`, `--ui-danger` e `--ui-attention`, com os fundos em `--ui-success-surface`.
- `frontend/index.html` tem 5225 linhas e continua a conter estilos inline, incluindo as definições literais exigidas pelo teste citado na secção 1. A extração é tarefa separada e depende de acordo sobre esse contrato.
- `experience.css` deixou de definir `--bg-*`, `--text-*`, `--nav-background` e `--border-subtle`; passou a definir apenas `color-scheme` e sombra. Foi o primeiro consumo real da fonte de verdade.
