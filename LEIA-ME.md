# Meu Prato

Controle de calorias para iPhone. Registrar custa uma frase ou um toque, sem internet e sem cadastro.

## Pôr na loja não oficial

Você precisa de uma conta no GitHub. O arquivo do iPhone (.ipa) só pode ser montado num Mac, e o GitHub empresta um de graça para repositórios públicos.

1. Em github.com, crie um repositório **público** e vazio, chamado `meu-prato`.
2. Envie esta pasta para ele. A pasta `pessoal/` fica de fora sozinha (está no `.gitignore`).
3. No repositório, abra **Actions > Montar o app > Run workflow**. No fim aparece uma release com `MeuPrato.ipa` e `fonte.json`.
4. O endereço da sua loja é:
   `https://github.com/SEU-USUARIO/meu-prato/releases/latest/download/fonte.json`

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
npm test
node scripts/experimentar.mjs "café foi 2 ovos e 1 pão"
```

- `src/lib/leitor.js` lê as frases; `src/dados/comuns.js` tem os alimentos do dia a dia e os apelidos.
- `src/dados/taco.js` é gerado de `fontes/taco-alimentos.csv` (`npm run taco`).
- `src/ui/` são as telas; `src/lib/` é a conta, testada em `tests/`.
- A pasta `ios/` não fica guardada: é criada na montagem e ajustada por `scripts/ios.mjs`.
