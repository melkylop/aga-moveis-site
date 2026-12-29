// O palco 3D: o veludo que cobre a tela, o retrato do sofá e o sofá que é montado, medido e mostrado no fim.
import * as M from './motor.js';
import { criaSofa, estudio } from './sofa.js';

const { gsap } = window;
const { q, qs, limita, suave, segue } = M;
const mistura = (a, b, t) => a + (b - a) * t;

export async function monta({ TECIDOS, estado, aoTrocar }) {
    const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.min.js');
    const cru = (hex) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace); // cor sem conversão, para os desenhos de tela
    const pequena = innerWidth < 800;

    // A ordem importa: esta tarefa entra no relógio antes do palco, então tudo é posicionado antes de desenhar
    let atualiza = () => {};
    M.aCadaQuadro((t, dt) => atualiza(t, dt));
    const palco = await M.criaPalco(THREE, q('#palco'), { densidade: pequena ? 1.6 : 1.75 });
    const { renderer, cena, camera } = palco;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

    const secoes = { inicio: q('#inicio'), processo: q('#processo'), monte: q('#monte'), contato: q('#contato') };
    for (const s of Object.values(secoes)) palco.peca(s, new THREE.Group()); // o palco só desenha com uma destas na tela

    // ---------- a mão que passa no veludo deixa o pelo deitado ----------
    const L = pequena ? 96 : 200, A = pequena ? 160 : 120, alvoDe = () => new THREE.WebGLRenderTarget(L, A, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    let antes = alvoDe(), depois = alvoDe();
    const uMao = { uAntes: { value: null }, uDe: { value: new THREE.Vector2() }, uPara: { value: new THREE.Vector2() }, uForca: { value: 0 }, uSome: { value: 1 }, uSobe: { value: 0 }, uProp: { value: 1 } };
    const cenaMao = new THREE.Scene(), folhaMao = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: uMao, depthTest: false, depthWrite: false,
        vertexShader: 'varying vec2 vP; void main(){ vP = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `varying vec2 vP; uniform sampler2D uAntes; uniform vec2 uDe, uPara; uniform float uForca, uSome, uSobe, uProp;
            void main(){ vec2 a = texture2D(uAntes, vP - vec2(0.0, uSobe)).xy * uSome; vec2 e = vec2(uProp, 1.0), p = vP * e, d = uDe * e, t = uPara * e, r = t - d;
                float k = clamp(dot(p - d, r) / max(dot(r, r), 1e-6), 0.0, 1.0), longe = distance(p, d + r * k), pincel = smoothstep(0.105, 0.015, longe) * uForca;
                a = mix(a, normalize(r + 1e-6), pincel); gl_FragColor = vec4(a, 0.0, 1.0); }` }));
    folhaMao.frustumCulled = false; cenaMao.add(folhaMao);
    const mao = { x: 0.5, y: 0.5, ax: 0.5, ay: 0.5, nova: false };
    const poeMao = (x, y) => { mao.x = x; mao.y = y; mao.nova = true; };
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') poeMao(e.clientX / innerWidth, 1 - e.clientY / innerHeight); }, { passive: true });
    addEventListener('touchstart', (e) => { const t = e.touches[0]; mao.x = mao.ax = t.clientX / innerWidth; mao.y = mao.ay = 1 - t.clientY / innerHeight; }, { passive: true });
    addEventListener('touchmove', (e) => { const t = e.touches[0]; poeMao(t.clientX / innerWidth, 1 - t.clientY / innerHeight); }, { passive: true });
    const passaMao = (dt, sobe) => {
        const r = Math.hypot(mao.x - mao.ax, mao.y - mao.ay);
        uMao.uAntes.value = antes.texture; uMao.uDe.value.set(mao.ax, mao.ay); uMao.uPara.value.set(mao.x, mao.y); uMao.uProp.value = innerWidth / innerHeight;
        uMao.uForca.value = mao.nova ? limita(r * 26) : 0; uMao.uSome.value = Math.exp(-dt * 0.5); uMao.uSobe.value = sobe;
        const tom = renderer.toneMapping; renderer.setRenderTarget(depois); renderer.render(cenaMao, camera); renderer.setRenderTarget(null); void tom;
        [antes, depois] = [depois, antes]; mao.ax = mao.x; mao.ay = mao.y; mao.nova = false;
        return antes.texture;
    };

    // ---------- sofá em 3D ----------
    const cede = () => new Promise((ok) => setTimeout(ok, 0));
    const [tFoto, tMascara] = await Promise.all([palco.textura(q('#foto-sofa').currentSrc || 'img/sofa.webp'), palco.textura('img/sofa-mascara.webp')]);
    tFoto.anisotropy = 4;
    const sofa = await criaSofa(THREE, { fino: pequena ? 0.6 : 0.7, cede });
    cena.environment = estudio(THREE, renderer); cena.environmentIntensity = 0.55;
    sofa.grupo.visible = false; cena.add(sofa.grupo);
    const sol = new THREE.DirectionalLight('#fff1e0', 2.6), DE = new THREE.Vector3(-2.2, 3.6, 2.8);
    sol.castShadow = true; sol.shadow.mapSize.setScalar(1024); sol.shadow.radius = pequena ? 5 : 2.5; cena.add(sol, sol.target);
    const u = sofa.u;

    // ---------- veludo de tela cheia ----------
    const uPano = { ...u, uFundoNova: { value: cru(TECIDOS[estado.tecido].fundo) }, uFundoVelha: { value: cru(TECIDOS[estado.tecido].fundo) }, uBlush: { value: cru('#F0D9D5') }, uLinha: { value: 0 } };
    const parede = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: uPano, depthTest: false, depthWrite: false,
        vertexShader: 'void main(){ gl_Position = vec4(position.xy, 1.0, 1.0); }',
        fragmentShader: `uniform sampler2D uRuido, uRastro; uniform vec3 uFundoNova, uFundoVelha, uBlush; uniform vec2 uTela; uniform float uTroca, uVeste, uLinha, uInclina, uTempo, uPx;
            float pelo(vec2 q){ float d = dot(texture2D(uRastro, q).xy, vec2(-0.62, 0.78)); return d < 0.0 ? d * 0.55 : d; }
            void main(){
                vec2 p = gl_FragCoord.xy, uv = p / uTela, s = p / uPx;
                float onda = p.y * uInclina + sin(p.y * 0.006 / uPx + uTempo * 0.9) * 9.0 * uPx;
                vec3 pano = mix(uFundoVelha, uFundoNova, step(p.x, uTroca + onda));
                float prop = uTela.x / uTela.y, luz = 1.0 - smoothstep(0.0, 1.0 + prop * 0.32, distance(uv * vec2(prop, 1.0), vec2(0.34 * prop, 0.72)));
                float mancha = texture2D(uRuido, s / 1100.0).g * 0.6 + texture2D(uRuido, s / 430.0 + 0.3).g * 0.4;
                pano *= (0.8 + 0.27 * luz) * mix(0.94, 1.06, smoothstep(0.32, 0.68, mancha)) * mix(0.96, 1.04, texture2D(uRuido, s / 256.0).r);
                pano *= 1.0 + 0.36 * pelo(uv);
                vec3 oficina = uBlush * (0.95 + 0.07 * luz);
                float dx = p.x - (uVeste + onda), bainha = (1.0 - smoothstep(0.0, 5.0 * uPx, abs(dx + 4.0 * uPx))) * 0.28, sombra = (1.0 - smoothstep(0.0, 60.0 * uPx, dx)) * step(0.0, dx) * 0.22;
                oficina *= 1.0 - sombra;
                vec3 c = mix(pano, mix(oficina, pano + bainha * 0.5, step(dx, 0.0)), step(p.y, uLinha));
                gl_FragColor = vec4(c + (texture2D(uRuido, p / 256.0).r - 0.5) / 170.0, 1.0);
            }` }));
    parede.frustumCulled = false; parede.renderOrder = -100; cena.add(parede);

    // ---------- o retrato da abertura ----------
    const linear = (hex) => new THREE.Color(hex);
    const uFoto = { ...u, uFoto: { value: tFoto }, uMascara: { value: tMascara }, uAlvoNova: { value: linear('#ffffff') }, uAlvoVelha: { value: linear('#ffffff') }, uMudaNova: { value: 0 }, uMudaVelha: { value: 0 }, uLuz: { value: new THREE.Vector2(0.3, 0.8) } };
    const foto = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: uFoto, transparent: true, depthWrite: false, depthTest: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 vUv; uniform sampler2D uFoto, uMascara, uRastro; uniform vec3 uAlvoNova, uAlvoVelha; uniform vec2 uTela, uLuz; uniform float uMudaNova, uMudaVelha, uTroca, uInclina, uTempo, uPx;
            float pelo(vec2 q){ float d = dot(texture2D(uRastro, q).xy, vec2(-0.62, 0.78)); return d < 0.0 ? d * 0.55 : d; }
            vec3 tinge(vec3 c, vec3 alvo, float muda, float L){ vec3 t = alvo * pow(L / 0.0725, 0.92); t /= 1.0 + max(vec3(0.0), t - 0.6); return mix(c, t, muda); }
            void main(){
                vec4 f = texture2D(uFoto, vUv); float m = texture2D(uMascara, vUv).r; vec3 c = pow(f.rgb, vec3(2.2)); float L = dot(c, vec3(0.2126, 0.7152, 0.0722));
                float x = uTroca + gl_FragCoord.y * uInclina + sin(gl_FragCoord.y * 0.006 / uPx + uTempo * 0.9) * 9.0 * uPx, dx = gl_FragCoord.x - x;
                vec3 pano = dx < 0.0 ? tinge(c, uAlvoNova, uMudaNova, L) : tinge(c, uAlvoVelha, uMudaVelha, L);
                pano *= 1.0 + 0.55 * pelo(gl_FragCoord.xy / uTela);
                pano *= 0.86 + 0.42 * smoothstep(0.75, 0.0, distance(vUv, uLuz));
                pano += pano * (1.0 - smoothstep(0.0, 6.0 * uPx, abs(dx + 5.0 * uPx))) * 0.9;
                c = mix(c, pano, m); gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)), f.a);
            }` }));
    foto.renderOrder = 2; foto.frustumCulled = false;
    const pisada = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, vertexShader: foto.material.vertexShader,
        fragmentShader: 'varying vec2 vUv; void main(){ vec2 p = (vUv - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - length(vec2(p.x * 1.02, p.y * 1.3))), 1.1) * 0.75, b = exp(-pow(p.y * 5.2 - 0.35, 2.0)) * smoothstep(0.98, 0.62, abs(p.x)) * 0.55; gl_FragColor = vec4(0.07, 0.01, 0.015, max(a, b)); }' }));
    pisada.renderOrder = 1; pisada.frustumCulled = false; cena.add(pisada, foto);

    // ---------- troca de tecido: a costura corre pela tela ----------
    const costura = { x: 1 }; // 0 = ainda não entrou, 1 = passou inteira
    const brilho = { nova: linear(TECIDOS[estado.tecido].brilho), velha: linear(TECIDOS[estado.tecido].brilho) };
    const veste = (id) => {
        const t = TECIDOS[id];
        uPano.uFundoVelha.value.copy(uPano.uFundoNova.value); u.uCorVelha.value.copy(u.uCorNova.value); uFoto.uAlvoVelha.value.copy(uFoto.uAlvoNova.value); uFoto.uMudaVelha.value = uFoto.uMudaNova.value; brilho.velha.copy(brilho.nova);
        uPano.uFundoNova.value.copy(cru(t.fundo)); u.uCorNova.value.set(t.pano); u.uBrilhoNova.value.set(t.brilho); brilho.nova.set(t.brilho); uFoto.uAlvoNova.value.set(t.foto || '#ffffff'); uFoto.uMudaNova.value = t.foto ? 1 : 0;
    };
    veste(estado.tecido); veste(estado.tecido);
    aoTrocar.add((id) => { veste(id); gsap.killTweensOf(costura); costura.x = 0; gsap.to(costura, { x: 1, duration: 1.15, ease: 'power2.inOut' }); });

    // ---------- giro com a mão ----------
    const giro = { alvo: 0, atual: 0, pega: null };
    { const el = q('.monte-palco');
        el.addEventListener('pointerdown', (e) => { giro.pega = e.clientX; el.setPointerCapture(e.pointerId); });
        el.addEventListener('pointermove', (e) => { if (giro.pega === null) return; giro.alvo += (e.clientX - giro.pega) * 0.0085; giro.pega = e.clientX; });
        for (const f of ['pointerup', 'pointercancel']) el.addEventListener(f, () => { giro.pega = null; }); }

    // ---------- legendas da montagem ----------
    const etapas = qs('.etapas li'), painel = q('#processo'), lugarP = q('#lugar-processo'), lugarM = q('#lugar-monte'), lugarC = q('#lugar-contato'), fita = q('.fita'), imgFoto = q('#foto-sofa');
    const opaca = etapas.map(() => -1);
    const legenda = (i, o, y) => { if (Math.abs(o - opaca[i]) < 0.004) return; opaca[i] = o; etapas[i].style.opacity = o.toFixed(3); etapas[i].style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; etapas[i].style.visibility = o < 0.01 ? 'hidden' : 'visible'; };
    const solta = M.aCadaQuadro(() => { if (!M.viva) { etapas.forEach((e) => e.removeAttribute('style')); solta(); } });

    let largura = estado.largura, metroAntes = 0, yAntes = scrollY, vestidoAntes = null, vestindoAntes = false, larguraFeita = 0, fioAntes = null;
    const titulo = q('#processo h2');
    const pos = new THREE.Vector3();
    atualiza = (tempo, dt) => {
        const { largura: W, altura: H, porPixel } = palco.tamanho(), px = renderer.getPixelRatio();
        const b = {}; let algum = false;
        for (const k in secoes) { b[k] = secoes[k].getBoundingClientRect(); b[k].naTela = b[k].bottom > 0 && b[k].top < H; algum ||= b[k].naTela; }
        const rolou = scrollY - yAntes; yAntes = scrollY;
        if (!algum) { mao.nova = false; mao.ax = mao.x; mao.ay = mao.y; return; }

        const preso = b.processo.top <= 0 && b.processo.bottom >= H;
        u.uRastro.value = passaMao(dt, preso ? 0 : rolou / H);
        u.uTempo.value = tempo; u.uPx.value = px; u.uTela.value.set(W * px, H * px);
        const sobra = H * u.uInclina.value + 40, corre = (t) => (mistura(-sobra - 20, W + 40, t)) * px;
        u.uTroca.value = costura.x >= 1 ? 1e5 : corre(costura.x);
        sofa.tecido.sheenColor.copy(brilho.velha).lerp(brilho.nova, costura.x);
        uPano.uLinha.value = (H - b.processo.top) * px;

        // abertura
        foto.visible = pisada.visible = b.inicio.naTela;
        if (b.inicio.naTela) {
            const l = palco.lugar(imgFoto.getBoundingClientRect()), dx = M.ponteiro.sx * 0.035;
            foto.position.set(l.x - dx, l.y, 0); foto.scale.set(l.w, l.h, 1);
            pisada.position.set(l.x - dx * 0.4, l.y - l.h * 0.475, 0); pisada.scale.set(l.w * 1.1, l.h * 0.36, 1);
            uFoto.uLuz.value.set(0.36 + M.ponteiro.sx * 0.28, 0.72 - M.ponteiro.sy * 0.2);
        }

        // montagem, medida e despedida: é sempre o mesmo sofá
        const p = M.passou(painel), mostra = b.processo.naTela || b.monte.naTela || b.contato.naTela;
        sofa.grupo.visible = sol.visible = mostra;
        const v = limita((p - 0.485) / 0.155);
        u.uVeste.value = b.processo.top > 0 ? -1e5 : v >= 1 ? 1e5 : v <= 0 ? -1e5 : corre(v);
        if (!mostra) return;
        largura = segue(largura, estado.largura, 9, dt); if (Math.abs(largura - estado.largura) < 0.0015) largura = estado.largura;
        const naMontagem = b.processo.naTela, passagem = b.contato.naTela && !naMontagem ? 1 : suave(0.05, 0.95, 1 - b.monte.top / H);
        const LM = mistura(2.2, largura, passagem), lugares = LM > 2.62 ? 3 : 2;
        if (LM !== larguraFeita) { sofa.mede(LM); larguraFeita = LM; }

        const entra = limita(1 - b.processo.top / H), fe = limita((p - 0.25) / 0.2);
        sofa.monta({ madeira: 0.5 * limita((entra - 0.4) / 0.6) + 0.5 * limita(p / 0.15), espuma: fe, vestido: v > 0, pes: limita((p - 0.765) / 0.07), lugares });

        const escala = (l, m, folga) => ({ s: l.w / m, x: l.x, y: l.y - l.h / 2 + (l.w / m) * folga });
        const Pq = pequena || W < 760, a = escala(palco.lugar(lugarP.getBoundingClientRect()), Pq ? 2.75 : 2.8, 0.3), c = escala(palco.lugar(lugarM.getBoundingClientRect()), Pq ? 3.3 : 3.5, 0.21), d = escala(palco.lugar(lugarC.getBoundingClientRect()), 3.7, 0.2);
        giro.alvo = giro.pega === null ? giro.alvo : giro.alvo; giro.atual = segue(giro.atual, giro.alvo, 8, dt);
        const giroP = mistura(-0.62, 0.42, suave(0, 0.5, p)) + suave(0.7, 1, p) * -0.72 + M.ponteiro.sx * 0.05, giroM = -0.3 + giro.atual + Math.sin(tempo * 0.35) * 0.05;
        let onde, g, tomba = 0.2;
        if (b.contato.naTela && !b.monte.naTela) { onde = d; g = mistura(-0.95, -0.2, limita(1 - b.contato.top / H)) + M.ponteiro.sx * 0.08; tomba = 0.16; }
        else { onde = { s: mistura(a.s, c.s, passagem), x: mistura(a.x, c.x, passagem), y: mistura(a.y, c.y, passagem) }; g = mistura(giroP, giroM, passagem); }
        sofa.grupo.position.set(onde.x, onde.y, 0); sofa.grupo.scale.setScalar(onde.s); sofa.grupo.rotation.set(tomba + Math.max(0, Math.atan2(onde.y, 10)) * 0.9, g, 0); // no alto da tela o chão sumiria de vista
        // o sol acompanha o sofá, para a sombra ficar sempre nítida
        const s = onde.s, cs = sol.shadow.camera; pos.set(onde.x, onde.y + 0.35 * s, 0); sol.target.position.copy(pos); sol.position.copy(DE).multiplyScalar(s).add(pos);
        if (Math.abs(cs.right - 2 * s) > 1e-3) { cs.left = -2 * s; cs.right = 2 * s; cs.top = 1.7 * s; cs.bottom = -1.7 * s; cs.near = 1.5 * s; cs.far = 9 * s; cs.updateProjectionMatrix(); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.018 * s; }

        if (b.monte.naTela) { const metro = Math.round((c.s / porPixel) * (10 / (10 - 0.46 * c.s)) * 10) / 10; if (metro !== metroAntes) { metroAntes = metro; fita.style.setProperty('--metro', `${metro}px`); } }

        if (naMontagem) {
            const chega = 0.485 + 0.155 * limita((etapas[2].offsetWidth + 60) / W + 0.12), janelas = [[-1, 0.215], [0.255, 0.46], [chega, 0.745], [0.775, 2]];
            janelas.forEach(([de, ate], i) => { const e = suave(de, de + 0.03, p), f = suave(ate - 0.025, ate, p); legenda(i, Math.min(e, 1 - f) * (i === 3 && Pq ? 1 - suave(0, 0.12, passagem) : 1), (1 - e) * 26 - f * 26); }); // no celular a última sai antes de o sofá descer por cima dela
            const vestido = v > 0.93; if (vestido !== vestidoAntes) { vestidoAntes = vestido; painel.classList.toggle('vestido', vestido); }
            const vestindo = v > 0 && v < 1; if (vestindo !== vestindoAntes) { vestindoAntes = vestindo; painel.classList.toggle('vestindo', vestindo); }
            // o título troca de cor na mesma linha em que o tecido passa por ele
            const r = titulo.getBoundingClientRect(), meioX = v <= 0 ? -1e4 : v >= 1 ? 1e4 : u.uVeste.value / px + (H - r.top - r.height / 2) * u.uInclina.value - r.left - r.width / 2;
            const fio = Math.round(limita(meioX * 0.9874 + (r.width * 0.9874 + r.height * 0.158) / 2, -20, r.width + r.height + 20)); if (fio !== fioAntes) { fioAntes = fio; titulo.style.setProperty('--fio', `${fio}px`); }
        }
    };

    // Ensaio: desenha uma vez cada peça antes de a página aparecer, para a placa já ter tudo quando a pessoa rolar
    renderer.compile(cena, camera);
    await cede();
    { const vis = [], veste0 = u.uVeste.value; cena.traverse((o) => { vis.push([o, o.visible]); o.visible = true; }); u.uVeste.value = innerWidth * renderer.getPixelRatio() / 2; sofa.grupo.position.set(0, 0, 0); sofa.grupo.scale.setScalar(0.4);
        renderer.render(cena, camera); for (const [o, v] of vis) o.visible = v; u.uVeste.value = veste0; }
    await cede();
    await palco.pronto();
    // boas-vindas: uma mão invisível alisa o veludo uma vez, e a pessoa entende que pode passar a dela
    const o = { t: 0 };
    gsap.to(o, { t: 1, delay: 0.7, duration: 1.7, ease: 'sine.inOut', onStart: () => { mao.ax = 0.94; mao.ay = 0.3; }, onUpdate: () => poeMao(0.94 - 0.88 * o.t, 0.3 + 0.2 * o.t + 0.05 * Math.sin(o.t * 6)) });
    window.__palco = { sofa, palco, estado, renderer, THREE };
}
