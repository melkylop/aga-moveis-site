# Guia para agentes de IA

Leia antes de alterar o projeto **Móveis**: site de demonstração de uma loja de sofás sob medida, em HTML, CSS e JavaScript, com o sofá em 3D (three.js).

## Regras de ouro

1. **Não crie erros.** Confira no navegador que a página continua sem erro no console.
2. **Ao corrigir um erro, não crie outro.** Se o conserto toca em mais de um lugar, veja todos antes.
3. **Responda sempre em português do Brasil**, e escreva assim também os textos e os comentários.
4. **Seja econômico.** Prefira a edição pequena e certeira.
5. **Não invente** função, arquivo, número, cliente nem depoimento.
6. **Não instale dependências sem autorização.** O projeto não tem nenhuma.
7. **Não use emojis** no código nem no site, a menos que peçam.
8. **Preserve a identidade:** paleta vinho, blush e creme, com a letra Instrument Serif.
9. **O nome do site é "Móveis".** Não use nome, foto, telefone nem endereço de empresa de verdade.

## Onde fica cada coisa

A tabela de arquivos está no [README](README.md). `dist/` é gerada por `npm run build`: não edite à mão. Arquivo novo que vá para o ar precisa entrar na lista de `scripts/build-assets.mjs`.

## Cuidados

- Não renomeie as seções (`#inicio`, `#processo`, `#monte`, `#produtos`, `#empresa`, `#contato`): o menu e o 3D dependem delas.
- Trocou a versão de uma biblioteca? Atualize o `integrity` no `index.html` e o endereço no `_headers`.
- Endereço externo novo precisa entrar na `Content-Security-Policy` do `_headers`.
- A versão parada (menos movimento ou sem JavaScript) tem de continuar completa. Para vê-la, abra a página com `?parada`.
- Não troque o `name` do `wrangler.jsonc` sem trocar também na Cloudflare.

## Antes de entregar

1. `npm run build` e abrir `dist/` num servidor local.
2. Olhar em 320, 390, 768 e 1440 px, com e sem movimento.
3. Trocar o tecido e a largura e conferir a mensagem do WhatsApp.
