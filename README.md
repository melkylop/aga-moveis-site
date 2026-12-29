# Móveis

[![Esteira DevSecOps](https://github.com/melkylop/aga-moveis-site/actions/workflows/security.yml/badge.svg)](https://github.com/melkylop/aga-moveis-site/actions/workflows/security.yml)

Site de demonstração de uma loja de sofás sob medida. A pessoa escolhe o tecido, vê o sofá ser montado em 3D enquanto rola a página, define a largura com uma fita métrica e envia o pedido pronto pelo WhatsApp.

**No ar:** https://aga-moveis-site.sandesmelky.workers.dev

A loja não existe: é um projeto de portfólio de [Melky Sandes](https://melkylop.github.io/), da Iwakatech. O sofá e todas as imagens foram criados em 3D para este site.

## O que tem na página

- **Troca de tecido:** seis cores. O sofá, o fundo da página e o texto do pedido mudam juntos.
- **Montagem:** a rolagem mostra a madeira, a espuma, o tecido e os pés, nessa ordem.
- **Monte o seu:** de 1,60 m a 3,20 m. O sofá estica na tela e ganha o terceiro assento quando precisa.
- **Pedido pelo WhatsApp:** a mensagem já sai com a largura e a cor escolhidas.
- **Versão parada:** quem prefere menos movimento, ou navega sem JavaScript, recebe o mesmo conteúdo em imagens.

## Como é feito

HTML, CSS e JavaScript, sem framework. O sofá é modelado por código com [three.js](https://threejs.org); a rolagem usa [GSAP](https://gsap.com) e [Lenis](https://lenis.darkroom.engineering).

| Arquivo | Para quê |
|---|---|
| `index.html`, `privacidade.html` | as páginas |
| `boot.js` | decide entre a versão com movimento e a parada |
| `site.js` | tecido, largura, pedido e as cenas da página |
| `sofa.js` | o sofá em 3D, peça por peça |
| `palco.js` | luz, sombra, troca de tecido e posição do sofá |
| `motor.js`, `mecanica.css` | rolagem, menu e estados da página |
| `site.css` | o visual |

## Rodar no computador

```bash
npm run build
python -m http.server 8000 --directory dist
```

Depois, abra <http://localhost:8000>. Não há nada para instalar.

## Publicação e segurança

Cada envio ao `main` publica o site na Cloudflare. A cada envio, e uma vez por semana, a esteira procura falhas nas dependências (npm audit), no código (Semgrep) e senhas esquecidas (Gitleaks). As travas do navegador estão em [`_headers`](_headers), explicadas em [`seguranca/SEGURANCA.md`](seguranca/SEGURANCA.md).

O site não tem cadastro, cookies nem contagem de visitas.
