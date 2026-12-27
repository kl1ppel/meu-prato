# Meu Prato: desenho

Data: 2026-12-25 · Pedido do dono: "faça isso, e melhore o que der; gostaria de ter ele na loja de apps não oficiais"

## Por que existe

O app anterior (Cronograma alimentar, dentro do Claude) foi usado por dois dias. O motivo do abandono: **registrar cansava**. Cada refeição pedia abrir a tela, escrever, esperar, conferir item por item e confirmar. Então a regra que decide tudo aqui é: **registrar tem que custar um toque ou uma frase, e nunca uma conferência**.

## Objetivos

1. Seguiu o cardápio: um toque em "Comi isso" na tela inicial.
2. Saiu do cardápio: uma frase, que pode contar o dia inteiro, e já fica salva. Corrigir é opcional e vem depois.
3. Funciona sem internet, sem conta e sem custo por uso.
4. Pode ser instalado por loja não oficial de iPhone.

## Fora desta versão

Código de barras, fotos do corpo, sincronizar entre aparelhos, conta de usuário.

## O que faria falhar mesmo funcionando

- Pedir confirmação antes de salvar.
- Descartar em silêncio o que não entendeu.
- Dar bronca quando a meta estoura.
- Publicar numa loja dados pessoais do dono (cardápio da nutricionista, peso).

## Caminhos considerados

| Caminho | Ganho | Custo | Decisão |
|---|---|---|---|
| Continuar dentro do Claude | O Claude entende qualquer frase | Não entra em loja nenhuma | Descartado pelo pedido da loja |
| App próprio com IA paga | Entende qualquer frase e foto | Chave paga, precisa de internet | Entrou depois, como complemento opcional (veja "Claude") |
| **App próprio com leitor de frases local** | Grátis, na hora, sem internet, privado | Só entende comida que conhece; o resto ele pergunta e aprende | **Escolhido (decisão do construtor)** |

Empacotado com Capacitor: a mesma página vira app de iPhone. O instalador (.ipa) só pode ser montado em macOS, então sai pelo GitHub Actions.

## Como funciona

- **Hoje:** calorias que restam, proteína, a caixa de frase e as cinco refeições. Cada refeição mostra a opção do cardápio que a pessoa mais come, com "Comi isso", e as outras a um toque.
- **Leitor de frases:** separa por refeição ("almoço marmita de frango, à tarde um pastel"), entende medida caseira, gramas, "meio", "pequeno", "bastante", água ("2 copos de água") e peso ("pesei 93,4"). O que não conhece aparece com um campo de calorias, e o alimento fica aprendido.
- **Aprende porções:** quem corrige "arroz" para 2 escumadeiras passa a ter 2 escumadeiras quando escrever só "arroz".
- **Progresso:** água, exercício, peso e calorias dos últimos 14 dias.
- **Cardápio:** opções de cada refeição, criadas por frase.
- **Ajustes:** perfil, meta, lembrete diário (desligado de fábrica) e cópia dos dados.

## Dados

Tudo no aparelho (Preferences do iOS): `perfil`, `pesos`, `cardapio`, `meus` (alimentos aprendidos), `porcoes`, `lembrete` e um registro por mês (`mes.AAAA-MM`). Em cada dia, `exercicios` é a lista e `exercicioKcal` é sempre a soma dela; dia anterior a 2026-12-27 só tem a soma. Os valores por 100 g ficam gravados no item, então o histórico não muda se a tabela mudar.

Os alimentos vêm da TACO (4ª edição, NEPA/Unicamp). Os que ela não tem (whey, pizza, pastel assado) usam médias aproximadas e aparecem com a marca "aproximado".

Os dados do dono (cardápio, peso, os dois dias registrados) saem do app antigo para um arquivo em `pessoal/`, fora do git, e entram por Ajustes > Restaurar cópia.

## Loja

1. **AltStore Classic ou SideStore:** aceitam qualquer .ipa, sem análise e sem custo. O app vence a cada 7 dias e precisa ser renovado; limite de 3 apps por aparelho.
2. **AltStore PAL (no Brasil desde junho de 2026):** exige conta paga de desenvolvedor da Apple e autenticação (notarização) da Apple. Fica para depois; o app é o mesmo.

## Pelo Safari (desde 2026-12-25)

A mesma página, publicada no GitHub Pages, entra na Tela de Início e abre em tela cheia. Existe porque, em dezembro de 2026, a Apple passou a recusar o login dos instaladores (erro -29004) e a loja ficou fora do alcance.

- `src/sw.js` guarda todos os arquivos na primeira visita; depois o app abre sempre dali. A versão é a soma dos arquivos, então qualquer mudança vira versão nova.
- No iPhone, a aba do Safari e o ícone guardam dados separados. Por isso a aba pede para instalar antes de perguntar qualquer coisa.
- Sem lembrete: avisar com o app fechado exigiria um servidor. A cópia sai pelo Compartilhar do iPhone.

## Claude (desde 2026-12-25)

Pedido do dono: que o app analise com o Claude, como o antigo fazia, sem limite de gasto.

- **O leitor local continua na frente.** O Claude só recebe a foto, ou a frase que tem comida desconhecida. O resto segue grátis, na hora e sem internet.
- **Nada pede conferência.** A resposta entra direto na refeição, marcada como "estimado", com Desfazer. Comida de frase fica aprendida e não é perguntada de novo; "shake", "marmita" e combos não, porque mudam a cada vez.
- **Nada se perde.** O que o app não conhece fica em `duvidas`, nos dados, até alguém responder: o Claude, quando houver internet, ou a pessoa, dizendo as calorias. Só a foto se perde se o app for fechado antes da resposta.
- **A chave fica no servidor** (`servidor/worker.js`, Cloudflare Workers), protegido por um código pessoal. O endereço dele não aparece no código publicado: a pessoa cola em Ajustes. O servidor não guarda nem registra foto ou frase.
- **A foto é reduzida no aparelho** (1.232 px, sem os dados de local). Modelo: Claude Opus 5.6.

## Dentro do Claude (desde 2026-12-25)

Nem toda assinatura do Claude cobre o uso em apps de fora. Dentro do Claude, a página pergunta pela assinatura de quem abre. Por isso esse passou a ser o caminho principal; o do Safari continua de graça, sem foto.

- **É o mesmo código.** O build troca só `src/lib/aparelho.js` por `src/claude/aparelho.js`.
- **Um documento por dia** no banco, para dois aparelhos abertos não apagarem o que o outro anotou. Só vai o que mudou aqui; o que muda fora entra na tela na hora.
- **Nunca abre vazio por engano.** Se o banco não responde, mostra erro em vez da tela de primeiro uso.
- **Avisos** são uma tarefa agendada na conta do Claude, duas vezes por dia, que lê o dia e só fala quando falta anotar. O texto não cita calorias nem comida, porque aparece na tela bloqueada.

## Exercício (desde 2026-12-27)

Pedido do dono: um contador do exercício feito no dia e de quanto ele queimou. Antes só havia um campo de kcal em Progresso, e era preciso saber o número.

- **É a mesma frase da comida.** "caminhei 40 min" entra na hora, sem conferência, com Desfazer. Tocar no exercício corrige o tempo ou as calorias.
- **A conta:** (MET − 1) × peso × horas. O −1 tira o gasto de repouso, como as calorias ativas do relógio. Os MET são do 2024 Adult Compendium of Physical Activities. Sem tempo dito, vale um treino comum daquele exercício.
- **O número do relógio vale mais** que a estimativa: "musculação 1 hora, 320 kcal".
- **Só mostra o gasto** (decisão do dono): meta fixa não muda com exercício. A meta calculada continua somando, porque parte de um dia sem exercício.
- **Citar não é fazer:** "2 ovos pós-treino", "não corri" e "vou caminhar" não contam.
- **Caminhos descartados:** perguntar ao Claude (gasta limite, e não funciona no Safari) e um formulário com lista de exercícios (mais toques do que uma frase).
