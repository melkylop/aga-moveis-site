// Mecânica de um site imersivo, sem nenhum visual. Cada função liga uma peça: use só as que a ideia pede.
// Espera GSAP e ScrollTrigger como globais (Lenis é opcional). O three.js entra por parâmetro em criaPalco().
// O boot.js, no <head>, já escolheu entre as classes "viva" e "parada".

const { gsap, ScrollTrigger, Lenis } = window;
const raiz = document.documentElement;

export const q = (s, r = document) => r.querySelector(s);
export const qs = (s, r = document) => Array.from(r.querySelectorAll(s));
export const limita = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const suave = (a, b, v) => { const t = limita((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// Aproxima um valor do alvo no mesmo ritmo em telas de 30, 60 ou 120 quadros por segundo
export const segue = (de, para, forca, dt) => de + (para - de) * (1 - Math.exp(-forca * dt));
export const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

export let viva = raiz.classList.contains('viva') && !!gsap && !!ScrollTrigger;
export function versaoParada(motivo) {
    if (motivo) console.warn('[versão parada]', motivo);
    viva = false;
    raiz.classList.remove('viva', 'pronto');
    raiz.classList.add('parada');
    ScrollTrigger?.refresh();
}
if (!viva) versaoParada();

// ---------- um relógio só para a página inteira ----------
export const ponteiro = { x: 0, y: 0, sx: 0, sy: 0 }; // de -1 a 1, y para baixo; sx e sy são os suavizados
export const rolagem = { y: scrollY, velocidade: 0, lenis: null }; // velocidade em px por quadro de 60 Hz
const tarefas = new Set();
export function aCadaQuadro(fn) { tarefas.add(fn); return () => tarefas.delete(fn); }

export function liga({ maciez = 0.095 } = {}) {
    if (!viva) return;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true }); // a barra do navegador do celular não refaz as contas
    if (Lenis) {
        rolagem.lenis = new Lenis({ lerp: maciez, anchors: true });
        rolagem.lenis.on('scroll', ScrollTrigger.update);
    }
    if (mouse) addEventListener('pointermove', (e) => {
        ponteiro.x = (e.clientX / innerWidth) * 2 - 1;
        ponteiro.y = (e.clientY / innerHeight) * 2 - 1;
    }, { passive: true });
    gsap.ticker.lagSmoothing(0);
    gsap.ticker.add((tempo, ms) => {
        const dt = Math.min(ms / 1000, 0.05);
        rolagem.lenis?.raf(tempo * 1000);
        const agora = scrollY;
        if (dt > 0) rolagem.velocidade = segue(rolagem.velocidade, (agora - rolagem.y) / dt / 60, 12, dt);
        if (Math.abs(rolagem.velocidade) < 0.02) rolagem.velocidade = 0;
        rolagem.y = agora;
        ponteiro.sx = segue(ponteiro.sx, ponteiro.x, 5, dt);
        ponteiro.sy = segue(ponteiro.sy, ponteiro.y, 5, dt);
        for (const fn of tarefas) fn(tempo, dt, ms);
    });
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
}
export const vaPara = (y) => (rolagem.lenis ? rolagem.lenis.scrollTo(y, { duration: 1.2 }) : scrollTo({ top: y }));

// ---------- menu ----------
// Some ao descer, volta ao subir e some de novo se a pessoa parar. Vale também na versão parada.
export function menuQueSome(menu, { espera = 2500 } = {}) {
    let y = scrollY, subida = 0, relogio = 0;
    const guarda = () => {
        clearTimeout(relogio);
        relogio = setTimeout(() => {
            // no toque o navegador deixa o :hover grudado, por isso só vale com mouse
            if (menu.classList.contains('aberto') || (mouse && menu.matches(':hover'))) guarda();
            else if (scrollY > menu.offsetHeight) menu.classList.add('sumido');
        }, espera);
    };
    addEventListener('scroll', () => {
        const agora = limita(scrollY, 0, raiz.scrollHeight - innerHeight); // sem o elástico das pontas
        const passo = agora - y;
        y = agora;
        if (!passo || menu.classList.contains('aberto')) return;
        if (y <= 8) { clearTimeout(relogio); menu.classList.remove('sumido'); }
        else if (passo > 0) { subida = 0; clearTimeout(relogio); menu.classList.add('sumido'); }
        else if ((subida -= passo) > 6) { menu.classList.remove('sumido'); guarda(); }
    }, { passive: true });
}
export function menuDeCelular(menu, botao, rotulos = ['Menu', 'Fechar']) {
    const poe = (abre) => {
        menu.classList.toggle('aberto', abre);
        botao.setAttribute('aria-expanded', String(abre));
        botao.textContent = rotulos[abre ? 1 : 0];
        rolagem.lenis?.[abre ? 'stop' : 'start']();
    };
    botao.addEventListener('click', () => poe(!menu.classList.contains('aberto')));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) poe(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('aberto')) { poe(false); botao.focus(); } });
}

// ---------- texto ----------
export function titulos(seletor = '[data-titulo]') {
    if (!viva) return;
    qs(seletor).forEach((el) => {
        if (el.children.length) return; // só texto puro; com marcação dentro, separe as palavras à mão
        const palavras = el.textContent.trim().split(/\s+/);
        el.textContent = '';
        const dentro = palavras.map((p, i) => {
            const mascara = document.createElement('span'), s = document.createElement('span');
            mascara.className = 'mascara'; s.textContent = p; mascara.append(s);
            el.append(mascara, i < palavras.length - 1 ? ' ' : '');
            return s;
        });
        gsap.from(dentro, { yPercent: 115, duration: 0.9, stagger: 0.045, ease: 'power4.out', scrollTrigger: { trigger: el, start: 'top 84%', once: true } });
    });
}
// O valor final já vem escrito no HTML: sem script, o número certo continua na página
export function numeros(seletor = '[data-conta]') {
    if (!viva) return;
    qs(seletor).forEach((el) => {
        const casas = Number(el.dataset.casas || 0), o = { v: 0 };
        const formato = new Intl.NumberFormat(raiz.lang || 'pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
        const escreve = () => { el.textContent = formato.format(o.v); };
        gsap.to(o, { v: Number(el.dataset.conta), duration: 1.4, ease: 'power3.out', onStart: escreve, onUpdate: escreve, scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
}
// Faixa de palavras: anda sozinha, corre com a rolagem e para com o mouse em cima
export function faixa(seletor = '.faixa-linha', { passo = 46, impulso = 14, inclina = 9 } = {}) {
    if (!viva) return;
    const linhas = qs(seletor).map((el) => ({ el, base: Array.from(el.children), sentido: Number(el.dataset.sentido || -1), x: 0, largura: 1, giro: 0 }));
    const enche = () => linhas.forEach((l) => {
        while (l.el.children.length > l.base.length) l.el.lastChild.remove();
        l.largura = Math.max(1, l.el.scrollWidth);
        for (let i = Math.ceil(innerWidth / l.largura) + 1; i > 0; i--) l.base.forEach((n) => { const c = n.cloneNode(true); c.setAttribute('aria-hidden', 'true'); l.el.append(c); });
    });
    enche();
    document.fonts?.ready.then(enche);
    addEventListener('resize', enche);
    aCadaQuadro((_, dt) => linhas.forEach((l) => {
        if (mouse && l.el.parentElement.matches(':hover')) return;
        l.x += l.sentido * (passo + Math.min(Math.abs(rolagem.velocidade), 90) * impulso) * dt;
        l.x = -((((-l.x) % l.largura) + l.largura) % l.largura);
        l.giro = segue(l.giro, limita(rolagem.velocidade * -0.16, -inclina, inclina), 6, dt);
        l.el.style.transform = `translate3d(${l.x.toFixed(2)}px,0,0) skewX(${l.giro.toFixed(2)}deg)`;
    }));
}

// ---------- parallax no HTML ----------
// data-prof="0.07": a peça anda 7% da altura da tela a mais ou a menos que a página (negativo = para o outro lado)
// data-janela: a imagem desliza dentro da moldura
export function profundidade() {
    if (!viva) return;
    const forca = innerWidth < 900 ? 0.45 : 1; // no celular o mesmo deslocamento parece o dobro
    qs('[data-prof]').forEach((el) => {
        const s = Number(el.dataset.prof) * forca;
        gsap.fromTo(el, { y: () => s * innerHeight }, { y: () => -s * innerHeight, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true } });
    });
    qs('[data-janela]').forEach((el) => {
        gsap.fromTo(el.firstElementChild, { yPercent: -4, scale: 1.1 }, { yPercent: 4, scale: 1.1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
}
// Quanto de uma cena presa (.presa) já passou, de 0 a 1
export const passou = (secao) => { const b = secao.getBoundingClientRect(); return limita(-b.top / Math.max(1, b.height - innerHeight)); };

// Textos que se revezam numa cena presa. A opacidade nasce da posição da rolagem, e não de uma animação disparada:
// rolando rápido ou voltando, nunca ficam dois na tela. Continuam legíveis para leitor de tela.
export function revezam(secao, itens, { passagem = 0.14, sobe = 24 } = {}) {
    if (!viva) return;
    const n = itens.length, anterior = new Array(n).fill(-1), comLink = itens.map((el) => !!el.querySelector('a,button,input,[tabindex]'));
    const desliga = aCadaQuadro(() => {
        if (!viva) { // o 3D caiu no meio da visita: na versão parada todos aparecem
            itens.forEach((el) => { el.style.opacity = el.style.transform = ''; el.inert = false; });
            return desliga();
        }
        const p = passou(secao) * n;
        itens.forEach((el, i) => {
            const entra = i ? suave(i, i + passagem, p) : 1, sai = i < n - 1 ? suave(i + 1 - passagem, i + 1, p) : 0, o = Math.min(entra, 1 - sai);
            if (o === anterior[i]) return;
            anterior[i] = o;
            el.style.opacity = o;
            el.style.transform = `translate3d(0,${((1 - entra) * sobe - sai * sobe).toFixed(1)}px,0)`;
            if (comLink[i]) el.inert = o < 0.5; // link invisível não recebe foco nem clique
        });
    });
}

// ---------- mídia ----------
// Passa por blob: a textura não fica "contaminada" no WebGL e o arquivo é baixado uma vez só
const enderecos = new Map();
export function enderecoLocal(caminho) {
    if (!enderecos.has(caminho)) enderecos.set(caminho, fetch(caminho)
        .then((r) => { if (!r.ok) throw new Error(`${r.status} em ${caminho}`); return r.blob(); })
        .then((b) => URL.createObjectURL(b)));
    return enderecos.get(caminho);
}

// ---------- palco 3D ----------
// Um canvas fixo atrás da página. O CSS decide onde cada peça fica: ela segue um elemento do HTML.
export async function criaPalco(THREE, canvas, { fov = 35, distancia = 10, densidade = 1.75 } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, densidade));
    const cena = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
    camera.position.z = distancia;
    const alturaMundo = 2 * distancia * Math.tan(THREE.MathUtils.degToRad(fov / 2));
    let largura = 1, altura = 1;
    const ajusta = (forca) => {
        if (forca !== true && canvas.clientWidth === largura && canvas.clientHeight === altura) return; // no celular, a barra do navegador dispara resize à toa
        largura = canvas.clientWidth; altura = canvas.clientHeight;
        renderer.setSize(largura, altura, false);
        camera.aspect = largura / altura;
        camera.updateProjectionMatrix();
    };
    ajusta();
    addEventListener('resize', ajusta);

    // Computador fraco: se a lentidão persiste, o 3D é desenhado menor, degrau por degrau; o texto continua nítido.
    // Se nem no menor tamanho melhorar (economia de bateria, por exemplo), a causa é outra: volta à nitidez.
    const cheia = renderer.getPixelRatio(), piso = Math.max(0.75, cheia * 0.55);
    let quadros = [], lentas = 0, inicial = 0, terminou = false;
    const cuidaDoRitmo = (ms) => {
        if (terminou) return;
        if (document.hidden || ms > 120) { quadros = []; return; }
        if (quadros.push(ms) < 60) return;
        const tipico = quadros.sort((a, b) => a - b)[30], atual = renderer.getPixelRatio();
        quadros = [];
        lentas = tipico > 21 ? lentas + 1 : 0;
        if (lentas < 2) return;
        lentas = 0;
        inicial ||= tipico;
        if (atual > piso) renderer.setPixelRatio(Math.max(piso, atual * 0.85));
        else { terminou = true; if (tipico < inicial * 0.93) return; renderer.setPixelRatio(cheia); }
        ajusta(true);
    };

    // Posição do elemento em unidades do mundo (no plano z = 0); p vai de 0, entrando por baixo, a 1, saindo por cima
    const porPixel = () => alturaMundo / altura;
    const lugar = (b) => ({
        x: (b.left + b.width / 2 - largura / 2) * porPixel(), y: -(b.top + b.height / 2 - altura / 2) * porPixel(),
        w: b.width * porPixel(), h: b.height * porPixel(), p: limita((altura - b.top) / (altura + b.height)),
    });
    // A peça só existe enquanto o elemento dela está na tela: nada fica esquecido desenhando ou aparecendo em outra seção
    const pecas = [];
    const peca = (elemento, grupo, anima = () => {}, sai = () => {}) => {
        grupo.visible = false;
        cena.add(grupo);
        pecas.push({ elemento, grupo, anima, sai });
        return grupo;
    };
    let desenhado = false;
    aCadaQuadro((tempo, dt, ms) => {
        cuidaDoRitmo(ms);
        let alguma = false;
        for (const x of pecas) {
            const b = x.elemento.getBoundingClientRect(), naTela = b.width > 0 && b.bottom > 0 && b.top < altura;
            if (!naTela && x.grupo.visible) x.sai();
            x.grupo.visible = naTela;
            if (naTela) { alguma = true; x.anima(lugar(b), tempo, dt, b); }
        }
        if (alguma) { renderer.render(cena, camera); desenhado = true; }
        else if (desenhado) { renderer.clear(); desenhado = false; }
    });

    // Textura. Em MeshStandardMaterial use { cor: true }; em ShaderMaterial próprio deixe como está
    const textura = async (caminho, { cor = false, repete = false } = {}) => {
        const img = new Image();
        img.src = await enderecoLocal(caminho);
        await img.decode();
        const t = new THREE.Texture(img);
        if (cor) t.colorSpace = THREE.SRGBColorSpace;
        if (repete) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.needsUpdate = true;
        renderer.initTexture(t);
        return t;
    };
    // Vídeo como textura: a capa só sai quando o primeiro quadro existe, senão a peça fica preta
    const video = async (caminho, capa) => {
        const u = { value: await textura(capa) };
        const v = document.createElement('video');
        v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
        let querTocar = false;
        const primeiro = new Promise((ok) => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(ok) : v.addEventListener('timeupdate', ok, { once: true })));
        primeiro.then(() => {
            const t = new THREE.VideoTexture(v);
            t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
            renderer.initTexture(t);
            u.value = t;
            if (!querTocar) v.pause();
        });
        // Chame aquece() em um vídeo por vez, antes de a cena aparecer: vários decodificando juntos engasgam a rolagem
        const aquece = async () => {
            v.src = await enderecoLocal(caminho);
            await v.play().catch(() => {});
            await Promise.race([primeiro, new Promise((ok) => setTimeout(ok, 1500))]);
        };
        return { u, aquece, toca: () => { if (!querTocar) { querTocar = true; v.play().catch(() => { querTocar = false; }); } }, para: () => { querTocar = false; v.pause(); } };
    };
    // Desenho em tamanho reduzido: luz difusa, sombra desfocada e fundo não precisam de resolução cheia
    const passe = (fragmentShader, uniforms = {}) => {
        const alvo = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
        const cenaDoPasse = new THREE.Scene();
        const folha = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
            uniforms, fragmentShader, depthTest: false, depthWrite: false,
            vertexShader: 'varying vec2 vP; void main(){ vP = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        }));
        folha.frustumCulled = false;
        cenaDoPasse.add(folha);
        return { textura: alvo.texture, desenha: (w, h) => {
            if (alvo.width !== w || alvo.height !== h) alvo.setSize(w, h);
            renderer.setRenderTarget(alvo);
            renderer.render(cenaDoPasse, camera);
            renderer.setRenderTarget(null);
        } };
    };

    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); versaoParada('a placa de vídeo soltou o WebGL'); });
    return {
        THREE, renderer, cena, camera, peca, lugar, textura, video, passe,
        tamanho: () => ({ largura, altura, porPixel: porPixel() }),
        // Chame quando as primeiras texturas chegarem: o palco aparece depois do primeiro quadro pronto
        pronto: () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => { raiz.classList.add('pronto'); ok(); }))),
    };
}
