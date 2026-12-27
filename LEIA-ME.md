# Meu Prato

Controle de calorias para iPhone. Registrar custa uma frase ou um toque, sem internet e sem cadastro.

## Usar pelo Safari, sem loja

1. No iPhone, abra **https://kl1ppel.github.io/meu-prato/** no Safari.
2. Toque em **Compartilhar > Adicionar à Tela de Início** e abra sempre pelo ícone.

É grátis, não vence, não pede conta Apple e funciona sem internet depois da primeira abertura. Só não tem o lembrete diário. Os dados do ícone ficam separados dos da aba do Safari e somem se o ícone for apagado: guarde uma cópia de vez em quando, em **Ajustes**.

Cada envio para a `main` publica a página de novo (`.github/workflows/pagina.yml`). A versão nova aparece na segunda abertura.

## A versão que mora dentro do Claude

`npm run claude` monta em `claude/` o mesmo app para publicar como artifact no claude.ai. Lá, a foto e a comida desconhecida saem da **assinatura** de quem abre, sem chave nem servidor, e os dados ficam no banco da própria página. Capacidades que ela declara: `db` (só o dono lê e escreve), `sample` com imagens e `downloads`. Sem `ui`: ela esconde a barra com o botão de compartilhar, e o dono precisa dele.

## Ligar o Claude no app do Safari (opcional, pago à parte)

Sem isso o app faz tudo no aparelho. Com isso, ele também anota pela **foto do prato** e pergunta ao Claude sobre comida que não conhece. O Claude cobra por uso, na sua conta do [Console da Anthropic](https://platform.claude.com). A chave fica num servidor seu, grátis, na Cloudflare: nunca na página, que é pública.

1. Publique o servidor: `npx wrangler deploy --config servidor/wrangler.toml`
2. Guarde nele a chave e um código inventado, com 12 letras ou mais:
   `npx wrangler secret put ANTHROPIC_API_KEY --config servidor/wrangler.toml`
   `npx wrangler secret put CODIGO --config servidor/wrangler.toml`
3. No app aberto pelo ícone, em **Ajustes > Claude**, cole o endereço do servidor com o código no fim: `https://SEU-SERVIDOR.workers.dev/#CODIGO`

Quem tiver esse endereço completo gasta na sua conta. Para cortar o acesso, troque o `CODIGO`.

## Pôr na loja não oficial

Você precisa de uma conta no GitHub. O arquivo do iPhone (.ipa) só pode ser montado num Mac, e o GitHub empresta um de graça para repositórios públicos.

1. Em github.com, crie um repositório **público** e vazio, chamado `meu-prato`.
2. Envie esta pasta para ele. A pasta `pessoal/` fica de fora sozinha (está no `.gitignore`).
3. No repositório, abra **Actions > Montar o app > Run workflow**. No fim aparece uma release com `MeuPrato.ipa` e `fonte.json`.
4. O endereço da sua loja é:
   `https://github.com/kl1ppel/meu-prato/releases/latest/download/fonte.json`

## Instalar no iPhone

1. Instale a [AltStore Classic](https://faq.altstore.io) ou a [SideStore](https://sidestore.io). A primeira instalação pode pedir um computador.
2. Nela, abra **Sources**, toque em **+** e cole o endereço acima. O Meu Prato aparece para instalar.
3. Com conta Apple gratuita, o app vence a cada 7 dias. A loja renova sozinha ou num toque, e os dados continuam. O limite é de 3 apps por aparelho.
4. Para trazer seus dados, mande o arquivo da cópia para o iPhone (app Arquivos) e toque em **Restaurar cópia** na primeira tela.

A **AltStore PAL** (loja autorizada pela Apple, no Brasil desde junho de 2026) não tem o prazo de 7 dias, mas exige conta paga de desenvolvedor e autenticação da Apple.

## Lançar uma versão nova

1. Mude `version` em `package.json` e o texto de `loja/novidades.txt`.
2. Envie para o GitHub e rode **Montar o app** de novo. Quem já instalou recebe a atualização pela loja.

## Mexer no código

```
npm install
npm run dev     # abre em http://localhost:5190
npm run pagina  # monta a versão do Safari em pagina/
npm test
node scripts/experimentar.mjs "café foi 2 ovos e 1 pão, caminhei 40 min"
```

- `src/lib/exercicio.js` lê os exercícios da frase e estima o gasto.
- `src/lib/leitor.js` lê as frases; `src/dados/comuns.js` tem os alimentos do dia a dia e os apelidos.
- `src/dados/taco.js` é gerado de `fontes/taco-alimentos.csv` (`npm run taco`).
- `src/claude/` é o que muda na versão dentro do Claude: onde guarda (`guarda.js`) e como pergunta (`ligacao.js`). `src/lib/pedido.js` tem as instruções que o Claude recebe nas duas versões.
- `servidor/worker.js` é o servidor que fala com o Claude; `src/lib/claude.js` é a parte do app.
- `src/ui/` são as telas; `src/lib/` é a conta, testada em `tests/`.
- A pasta `ios/` não fica guardada: é criada na montagem e ajustada por `scripts/ios.mjs`.
