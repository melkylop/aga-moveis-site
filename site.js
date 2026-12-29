// Móveis: a página estofa o sofá enquanto a pessoa rola, e se veste com o tecido que ela escolhe.
import * as M from './motor.js';

const { gsap, ScrollTrigger } = window;
const { q, qs, limita, suave, segue } = M;
const raiz = document.documentElement;

// ---------- o que a pessoa escolhe ----------
// fundo: cor da página; foto: cor média do pano na imagem da abertura; pano e brilho: o mesmo tecido no sofá em 3D
const TECIDOS = {
    vinho: { nome: 'vinho', fundo: '#6E1622', foto: null, pano: '#642029', brilho: '#c98088' },
    azul: { nome: 'azul-marinho', fundo: '#123753', foto: '#1d4468', pano: '#123c5e', brilho: '#7fb4d8' },
    verde: { nome: 'verde-militar', fundo: '#34371B', foto: '#5c5829', pano: '#4c4a1d', brilho: '#c2bd86' },
    castor: { nome: 'castor', fundo: '#584A3E', foto: '#8f7f6f', pano: '#7b6a5a', brilho: '#e4d6c8' },
    tabaco: { nome: 'tabaco', fundo: '#352A1B', foto: '#5a4a31', pano: '#453823', brilho: '#b9a680' },
    salmao: { nome: 'salmão', fundo: '#82433A', foto: '#b06e63', pano: '#9c574c', brilho: '#f0b9ac' },
};
const NUMERO = '5597999038833';
const estado = { tecido: 'vinho', largura: 2.2 };
const zap = (texto) => `https://wa.me/${NUMERO}?text=${encodeURIComponent(texto)}`;
const metros = (v) => `${v.toFixed(2).replace('.', ',')} m`;
const aoTrocar = new Set(); // quem precisa saber que o tecido mudou

qs('[data-panos]').forEach((campo) => {
    const lugar = campo.dataset.panos;
    for (const [id, t] of Object.entries(TECIDOS)) {
        const rotulo = document.createElement('label'), radio = document.createElement('input'), pano = document.createElement('span'), nome = document.createElement('span');
        radio.type = 'radio'; radio.name = `tecido-${lugar}`; radio.value = id; radio.id = `${lugar}-${id}`; radio.checked = id === estado.tecido;
        pano.className = 'pano'; pano.style.backgroundImage = `url(img/pano-${id}.webp)`;
        nome.className = 'so-leitor'; nome.textContent = t.nome; rotulo.title = t.nome;
        rotulo.append(radio, pano, nome); campo.append(rotulo);
        radio.addEventListener('change', () => escolhe(id));
    }
    const diz = document.createElement('span'); diz.className = 'panos-nome'; diz.setAttribute('aria-hidden', 'true'); campo.append(diz);
});

function escreve() {
    const t = TECIDOS[estado.tecido], pedido = `Olá! Montei um sofá no site de demonstração: ${metros(estado.largura)} de largura, na cor ${t.nome}.`;
    const ficha = { largura: metros(estado.largura), tecido: `Veludo ${t.nome}`, assentos: estado.largura > 2.62 ? 'Três' : 'Dois' };
    raiz.style.setProperty('--fundo', t.fundo);
    q('meta[name=theme-color]').content = t.fundo;
    qs('.panos-nome').forEach((el) => { el.textContent = t.nome[0].toUpperCase() + t.nome.slice(1); });
    qs('[data-nome-tecido]').forEach((el) => { el.textContent = t.nome; });
    qs('[data-panos] input').forEach((el) => { el.checked = el.value === estado.tecido; });
    q('#largura-valor').textContent = metros(estado.largura);
    q('#largura').setAttribute('aria-valuetext', metros(estado.largura));
    q('#recado').textContent = pedido;
    qs('[data-ficha]').forEach((el) => { el.textContent = ficha[el.dataset.ficha]; });
    q('#largura').value = Math.round(estado.largura * 100);
    q('#resumo').textContent = `${metros(estado.largura)}, ${t.nome}.`;
    q('#enviar').href = q('#enviar-fim').href = zap(pedido);
    q('.fita').style.setProperty('--largura', estado.largura);
}
function escolhe(id) {
    if (id === estado.tecido) return;
    const antes = estado.tecido;
    estado.tecido = id;
    escreve();
    aoTrocar.forEach((fn) => fn(id, antes));
}
q('#largura').addEventListener('input', (e) => { estado.largura = Number(e.target.value) / 100; escreve(); });
qs('[data-monta]').forEach((a) => a.addEventListener('click', () => { estado.largura = Number(a.dataset.largura) / 100; if (a.dataset.monta === estado.tecido) escreve(); else escolhe(a.dataset.monta); }));
q('#pedido').addEventListener('submit', (e) => e.preventDefault());
qs('a[data-zap]').forEach((a) => { if (a.id !== 'enviar-fim') a.href = zap(`Olá! ${a.dataset.zap || 'Vi o site de demonstração dos sofás e quero conversar.'}`); });
for (let cm = 50; cm <= 320; cm += 50) { const n = document.createElement('b'); n.textContent = cm % 100 ? cm : `${cm / 100} m`; n.style.left = `calc(var(--metro) * ${cm / 100})`; q('.fita').append(n); }
escreve();

// ---------- menu e aviso ----------
const menu = q('.menu');
M.liga();
M.menuQueSome(menu);
M.menuDeCelular(menu, q('.menu-botao'));
const soltaMenu = () => menu.classList.toggle('solto', scrollY > 8);
addEventListener('scroll', soltaMenu, { passive: true }); soltaMenu();
{
    const links = qs('.menu nav a'), vigia = new IntersectionObserver((lista) => lista.forEach((x) => {
        if (x.isIntersecting) links.forEach((a) => (a.hash === `#${x.target.id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    }), { rootMargin: '-45% 0px -50% 0px' });
    qs('main > section[id]').forEach((s) => vigia.observe(s));
}
{   // aviso de privacidade: aparece depois das cenas, para não cobrir nada
    const aviso = q('.aviso'), CHAVE = 'aviso_privacidade';
    let visto = false;
    try { visto = /^(accepted|dismissed)$/.test(JSON.parse(localStorage.getItem(CHAVE))?.decision); } catch { visto = false; }
    if (!visto) new IntersectionObserver((l, o) => { if (l[0].isIntersecting) { aviso.hidden = false; o.disconnect(); } }, { rootMargin: '0px 0px -45% 0px' }).observe(q('#produtos'));
    q('button', aviso).addEventListener('click', () => { aviso.hidden = true; try { localStorage.setItem(CHAVE, JSON.stringify({ decision: 'accepted', date: new Date().toISOString() })); } catch { /* navegador sem armazenamento */ } });
}

// ---------- vitrine ----------
{
    const vitrine = q('.vitrine'), pecas = qs('article', vitrine), botoes = qs('[data-passa]');
    let marcado = false;
    const olha = () => {
        marcado = false;
        const meio = vitrine.scrollLeft + vitrine.clientWidth / 2;
        const onde = pecas.map((p) => (p.offsetLeft - vitrine.offsetLeft + p.offsetWidth / 2 - meio) / p.offsetWidth);
        if (M.viva) pecas.forEach((p, i) => p.style.setProperty('--anda', limita(onde[i], -1.5, 1.5).toFixed(3)));
        botoes[0].disabled = vitrine.scrollLeft < 8;
        botoes[1].disabled = vitrine.scrollLeft > vitrine.scrollWidth - vitrine.clientWidth - 8;
        return onde.reduce((m, v, i) => (Math.abs(v) < Math.abs(onde[m]) ? i : m), 0);
    };
    const vai = (d) => { const alvo = pecas[limita(olha() + d, 0, pecas.length - 1)]; vitrine.scrollTo({ left: alvo.offsetLeft - vitrine.offsetLeft - (vitrine.clientWidth - alvo.offsetWidth) / 2, behavior: M.viva ? 'smooth' : 'auto' }); };
    vitrine.addEventListener('scroll', () => { if (!marcado) { marcado = true; requestAnimationFrame(olha); } }, { passive: true });
    botoes.forEach((b) => b.addEventListener('click', () => vai(Number(b.dataset.passa))));
    vitrine.addEventListener('keydown', (e) => { if (e.target === vitrine && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); vai(e.key === 'ArrowRight' ? 1 : -1); } });
    addEventListener('resize', olha); olha();
}

// ---------- entradas ----------
M.titulos();
M.profundidade();
if (M.viva) ScrollTrigger.create({ trigger: '.passos', start: 'top 88%', end: 'top 38%', onUpdate: (s) => q('.passos').style.setProperty('--cose', s.progress.toFixed(3)), onRefresh: (s) => q('.passos').style.setProperty('--cose', s.progress.toFixed(3)) });

// ---------- versão parada: a imagem muda de cor num canvas comum ----------
{
    const foto = q('#foto-sofa'), prontas = {};
    aoTrocar.add(async (id) => {
        for (const el of [q('#foto-monte'), q('#foto-contato')]) el.src = `img/monte-${id}.webp`;
        if (M.viva) return;
        if (!TECIDOS[id].foto) { foto.src = 'img/sofa-980.webp'; foto.srcset = ''; return; }
        prontas[id] ||= (async () => {
            const abre = async (f) => { const i = new Image(); i.src = await M.enderecoLocal(f); await i.decode(); return i; };
            const [a, m] = await Promise.all([abre('img/sofa-980.webp'), abre('img/sofa-mascara.webp')]);
            const c = document.createElement('canvas'), w = c.width = a.naturalWidth, h = c.height = a.naturalHeight, g = c.getContext('2d', { willReadFrequently: true });
            g.drawImage(m, 0, 0, w, h); const mk = g.getImageData(0, 0, w, h).data; g.clearRect(0, 0, w, h); g.drawImage(a, 0, 0);
            const im = g.getImageData(0, 0, w, h), d = im.data, lin = (v) => Math.pow(v / 255, 2.2), alvo = [1, 3, 5].map((i) => lin(parseInt(TECIDOS[id].foto.slice(i, i + 2), 16)));
            for (let i = 0; i < d.length; i += 4) { const k = Math.pow((0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2])) / 0.0725, 0.92), f = mk[i] / 255; for (let j = 0; j < 3; j++) { let v = alvo[j] * k; v /= 1 + Math.max(0, v - 0.6); d[i + j] = d[i + j] * (1 - f) + 255 * Math.pow(v, 1 / 2.2) * f; } }
            g.putImageData(im, 0, 0);
            return new Promise((ok) => c.toBlob((b) => ok(URL.createObjectURL(b)), 'image/webp', 0.88));
        })();
        const pronta = await prontas[id];
        if (estado.tecido === id) { foto.srcset = ''; foto.src = pronta; }
    });
}

if (M.viva) import('./palco.js').then((p) => p.monta({ TECIDOS, estado, aoTrocar })).catch((erro) => { console.error(erro); M.versaoParada(erro.message); });
