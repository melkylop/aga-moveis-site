# Segurança

O site é estático: não tem servidor próprio, banco de dados, login nem formulário que envie dados. O contato acontece no WhatsApp.

## Travas do navegador

Ficam em [`_headers`](../_headers) e a Cloudflare aplica em todas as respostas.

| Trava | O que evita |
|---|---|
| `Content-Security-Policy` | rodar programa, imagem ou letra de endereço que não está na lista |
| `Strict-Transport-Security` | abrir o site sem HTTPS |
| `X-Frame-Options` e `frame-ancestors` | outro site mostrar esta página por dentro para enganar o clique |
| `X-Content-Type-Options` | o navegador adivinhar o tipo de um arquivo |
| `Referrer-Policy` | entregar o endereço completo da página a outros sites |
| `Permissions-Policy` | uso de câmera, microfone, localização, pagamento e USB |

`script-src` não aceita código solto na página nem `eval`. Do jsDelivr, só entram três pacotes, cada um na versão exata. `style-src` aceita estilo na própria página, usado para a cor de cada cartão.

## Programas de fora

GSAP, ScrollTrigger e Lenis são carregados com `integrity`: se o arquivo mudar, o navegador não roda. O three.js é carregado como módulo, com a versão fixa. **Ao trocar uma versão, atualize o `integrity` no `index.html` e o endereço no `_headers`.**

## Dados pessoais (LGPD)

- Nada é coletado: sem cadastro, cookies nem contagem de visitas.
- No navegador da pessoa fica só a informação de que ela já leu o aviso de privacidade.
- Google Fonts e jsDelivr recebem o endereço de internet (IP) de quem abre a página, como diz a [página de privacidade](../privacidade.html).

## Esteira

[`security.yml`](../.github/workflows/security.yml) roda a cada envio e toda segunda-feira: npm audit, Semgrep e Gitleaks.

- As ações do GitHub são travadas pelo código exato, com a versão ao lado. O Dependabot sugere a atualização 7 dias depois do lançamento.
- Um achado do Gitleaks só entra no [`.gitleaksignore`](../.gitleaksignore) depois de conferido, com o motivo escrito. Senha de verdade nunca entra: troque a senha.
