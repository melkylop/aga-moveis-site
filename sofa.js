// O sofá em 3D, feito por código: madeira, espuma, tecido e pés são peças separadas, na ordem em que um estofado é montado.
// Medidas em metros, chão em y = 0, frente para +z. A largura muda ao vivo, sem refazer as peças.

const LARGURA_BASE = 2.2, PROF = 0.92, GROSSO = 0.2, CURVA = 0.1;
const limita = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (a, b, v) => { const t = limita((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mistura = (a, b, t) => a + (b - a) * t;

// ---------- ruído (dobras do tecido) ----------
const P = new Uint8Array(512);
{ let s = 7; const base = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [base[i], base[j]] = [base[j], base[i]]; } for (let i = 0; i < 512; i++) P[i] = base[i & 255]; }
const passo = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
function ruido(x, y, z) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255; x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = passo(x), v = passo(y), w = passo(z), A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
    return mistura(mistura(mistura(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u), mistura(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u), v),
        mistura(mistura(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u), mistura(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
}

// ---------- oclusão: quanto cada ponto está escondido pelas peças vizinhas ----------
const caixaRed = (x, y, z, cx, cy, cz, hx, hy, hz, r) => {
    const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r, c = Math.abs(z - cz) - hz + r;
    const A = a > 0 ? a : 0, B = b > 0 ? b : 0, C = c > 0 ? c : 0, M = a > b ? (a > c ? a : c) : (b > c ? b : c);
    return Math.sqrt(A * A + B * B + C * C) + (M < 0 ? M : 0) - r;
};
function distancia(x, y, z) {
    const m = LARGURA_BASE / 2;
    let d = y + 0.02; // chão
    d = Math.min(d, caixaRed(x, y, z, 0, 0.28, 0.06, m * 0.88, 0.165, 0.44, 0.06));             // assento
    d = Math.min(d, caixaRed(x, y, z, 0, 0.42, -PROF / 2 + 0.1, m, 0.29, 0.1, 0.09));           // encosto
    d = Math.min(d, caixaRed(Math.abs(x), y, z, m - 0.1, 0.39, -0.04, 0.1, 0.27, 0.42, 0.09));  // braços
    d = Math.min(d, caixaRed(Math.abs(x), y, z, 0.45, 0.63, -0.2 - (y - 0.63) * 0.24, 0.44, 0.19, 0.09, 0.07)); // almofadas
    return d;
}
function sombra(x, y, z, nx, ny, nz) {
    let falta = 0, peso = 1;
    for (let i = 1; i <= 6; i++) { const h = 0.018 + 0.05 * i; falta += Math.max(0, h - distancia(x + nx * h, y + ny * h, z + nz * h)) * peso; peso *= 0.72; }
    return limita(1 - falta * 1.75, 0.1, 1);
}

export async function criaSofa(THREE, { fino = 1, cede = () => {} } = {}) {
    const grupo = new THREE.Group();

    // Une os vértices repetidos das quinas, para a luz passar sem emenda
    function solda(g) {
        const p = g.attributes.position.array, mapa = new Map(), novo = [], troca = new Uint32Array(p.length / 3);
        for (let i = 0; i < troca.length; i++) {
            const k = (Math.round(p[i * 3] * 2e4) + 32768) * 4294967296 + (Math.round(p[i * 3 + 1] * 2e4) + 32768) * 65536 + Math.round(p[i * 3 + 2] * 2e4) + 32768;
            let j = mapa.get(k); if (j === undefined) { j = novo.length / 3; mapa.set(k, j); novo.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); }
            troca[i] = j;
        }
        const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(novo, 3));
        s.setIndex(Array.from(g.index.array, (i) => troca[i])); return s;
    }
    // Bloco de cantos redondos; relevo(p, n) devolve quanto a superfície estufa ou afunda naquele ponto
    function bloco(w, h, d, r, [sx, sy, sz], relevo) {
        const f = relevo ? fino : fino * 0.5;
        const g = solda(new THREE.BoxGeometry(w, h, d, Math.round(sx * f), Math.round(sy * f), Math.round(sz * f))), a = g.attributes.position.array;
        // mais pontos perto das quinas, onde a curva acontece
        const aperta = (v, m) => { const t = v / m; return m * Math.sign(t) * (1 - Math.pow(Math.max(0, 1 - Math.abs(t)), 1.35)); };
        for (let i = 0; i < a.length; i += 3) {
            const x = aperta(a[i], w / 2), y = aperta(a[i + 1], h / 2), z = aperta(a[i + 2], d / 2);
            const ix = limita(x, -w / 2 + r, w / 2 - r), iy = limita(y, -h / 2 + r, h / 2 - r), iz = limita(z, -d / 2 + r, d / 2 - r);
            let nx = x - ix, ny = y - iy, nz = z - iz; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
            const px = ix + nx * r, py = iy + ny * r, pz = iz + nz * r, e = relevo ? relevo(px, py, pz, nx, ny, nz) : 0;
            a[i] = px + nx * e; a[i + 1] = py + ny * e; a[i + 2] = pz + nz * e;
        }
        return g;
    }

    // ---------- formas ----------
    const vinco = (v, l) => Math.exp(-(v * v) / (l * l));
    const formaAssento = (liso) => {
        const w = LARGURA_BASE * 0.88, h = 0.33, d = 0.88;
        const g = bloco(w, h, d, 0.075, [110, 26, 48], liso ? null : (x, y, z, nx, ny, nz) => {
            const cima = Math.max(0, ny), frente = Math.max(0, nz);
            let e = cima * 0.018 * (1 - Math.pow(Math.abs(x) / (w / 2), 4)) + frente * 0.008;
            e -= 0.006 * vinco(y - 0.112, 0.006) * (frente > 0.2 ? 1 : 0);                     // costura da frente
            e += 0.0035 * ruido(x * 3.1, y * 5, z * 4.2) * (cima + frente * 0.6);
            e += 0.0022 * ruido(x * 11, y * 3 + 4, z * 9);
            return e;
        });
        g.translate(0, 0.115 + h / 2, 0.06); return g;
    };
    // Encosto e braços: uma faixa só, que dá a volta no sofá
    const formaCasco = (liso) => {
        const N = Math.round((liso ? 90 : 150) * fino), M = Math.round((liso ? 28 : 44) * fino), m = LARGURA_BASE / 2 - GROSSO / 2, fundo = -PROF / 2 + GROSSO / 2, frente = 0.385, R = 0.24;
        const caminho = new THREE.CurvePath();
        const v = (x, z) => new THREE.Vector2(x, z);
        const reta = (a, b) => caminho.add(new THREE.LineCurve(a, b));
        reta(v(-m, frente), v(-m, fundo + R));
        caminho.add(new THREE.CubicBezierCurve(v(-m, fundo + R), v(-m, fundo + R * 0.42), v(-m + R * 0.42, fundo), v(-m + R, fundo)));
        reta(v(-m + R, fundo), v(m - R, fundo));
        caminho.add(new THREE.CubicBezierCurve(v(m - R, fundo), v(m - R * 0.42, fundo), v(m, fundo + R * 0.42), v(m, fundo + R)));
        reta(v(m, fundo + R), v(m, frente));
        const total = caminho.getLength(), pos = [], idx = [], ponta = 0.085;
        for (let i = 0; i <= N; i++) {
            // mais fatias nas pontas arredondadas
            const q = i / N, s = q < 0.12 ? ponta * 1.4 * Math.pow(q / 0.12, 1.6) : q > 0.88 ? total - ponta * 1.4 * Math.pow((1 - q) / 0.12, 1.6) : mistura(ponta * 1.4, total - ponta * 1.4, (q - 0.12) / 0.76);
            const t = limita(s / total, 0.0001, 0.9999), c = caminho.getPointAt(t), tg = caminho.getTangentAt(t), nx = tg.y, nz = -tg.x; // normal para fora
            const beira = Math.min(s, total - s), k = beira >= ponta ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow(1 - beira / ponta, 2)));
            const recuo = 1 - k, alto = mistura(0.655, 0.715, suave(0.1, 0.75, beira)) - recuo * 0.075, baixo = 0.135 + recuo * 0.05, meia = (GROSSO / 2) * (0.12 + 0.88 * k);
            for (let j = 0; j < M; j++) {
                const a = (j / M) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), n = 4.2; // superelipse: quase reta dos lados, redonda em cima
                const ex = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / n), ey = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / (sa > 0 ? 2.6 : 4.5));
                const y = mistura(baixo, alto, (ey + 1) / 2), alturaRel = (y - 0.135) / 0.55;
                let fora = ex * meia * (1 + 0.1 * alturaRel) + 0.05 * alturaRel * alturaRel - 0.012;
                if (!liso) { const e = 0.0034 * ruido(c.x * 5 + 9, y * 6, c.y * 5) + 0.0018 * ruido(c.x * 15, y * 12, c.y * 15); fora += Math.sign(ex) * e; }
                pos.push(c.x + nx * fora, y, c.y + nz * fora);
            }
        }
        const F = N + 1;
        for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + ((j + 1) % M), c = a + M, d = b + M; idx.push(a, b, c, b, d, c); }
        for (const fim of [0, N]) { // tampa das pontas
            const c = [0, 0, 0]; for (let j = 0; j < M; j++) for (let e = 0; e < 3; e++) c[e] += pos[(fim * M + j) * 3 + e] / M;
            const k = pos.length / 3; pos.push(...c);
            for (let j = 0; j < M; j++) { const a = fim * M + j, b = fim * M + ((j + 1) % M); fim ? idx.push(a, b, k) : idx.push(a, k, b); }
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); void F; return g;
    };
    const formaAlmofada = (w, cx, semente, liso) => {
        const h = 0.4, d = 0.2, g = bloco(w, h, d, 0.062, [76, 46, 16], liso ? null : (x, y, z, nx, ny, nz) => {
            const u = x / (w / 2), v = y / (h / 2), f = Math.abs(nz);
            // três gomos por dois, com o tecido franzindo perto das costuras
            const cu = Math.min(Math.abs(u - 0.34), Math.abs(u + 0.34)) * w / 2, cv = Math.abs(v - 0.06) * h / 2;
            let e = -0.018 * Math.max(vinco(cu, 0.013), vinco(cv, 0.013));
            const perto = Math.exp(-Math.min(cu, cv) / 0.05), torce = ruido(x * 2.2 + semente, y * 2.2, 3) * 2.4;
            e += 0.0075 * perto * ruido((x + y * 0.35) * 15 + torce, (y - x * 0.35) * 5 + semente, 1.7);
            e += 0.006 * ruido(x * 5 + semente, y * 5, 8) + 0.0035 * ruido(x * 13 + torce, y * 8 + semente, 2);
            return e * f - 0.004 * (1 - f) * Math.abs(ruido(x * 16 + semente, y * 16, z * 6));
        });
        const a = g.attributes.position.array;
        for (let i = 0; i < a.length; i += 3) { // travesseiro: grosso no meio, fino na beira, pontas levemente puxadas
            const u = a[i] / (w / 2), v = a[i + 1] / (h / 2), cheio = Math.pow(Math.max(0, (1 - Math.pow(Math.abs(u), 3.2)) * (1 - Math.pow(Math.abs(v), 2.6))), 0.4);
            a[i + 2] *= 0.42 + 0.72 * cheio;
            const canto = Math.pow(Math.abs(u * v), 3); a[i] *= 1 + 0.018 * canto; a[i + 1] *= 1 + 0.05 * canto - 0.03 * (1 - Math.abs(u)) * Math.abs(v);
        }
        g.rotateX(-0.235); g.translate(cx, 0.637, -0.185); return g;
    };

    // ---------- materiais ----------
    const tamanhoRuido = 256, dados = new Uint8Array(tamanhoRuido * tamanhoRuido * 4);
    { // textura que se repete: r = fio do veludo, g = manchas do pelo, b = poro da espuma
        let s = 11; const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647, T = tamanhoRuido;
        const grade = (n) => { const g = Array.from({ length: n * n }, sorte); return (x, y) => { const X = (x / T) * n, Y = (y / T) * n, i = Math.floor(X), j = Math.floor(Y), u = passo(X - i), v = passo(Y - j), q = (a, b) => g[((b + n) % n) * n + ((a + n) % n)]; return mistura(mistura(q(i, j), q(i + 1, j), u), mistura(q(i, j + 1), q(i + 1, j + 1), u), v); }; };
        const g1 = grade(5), g2 = grade(11), g3 = grade(29), f1 = grade(128), p1 = grade(64), p2 = grade(110);
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
            const i = (y * T + x) * 4, poro = Math.min(1, Math.pow(p1(x, y), 0.6) * 0.7 + p2(x, y) * 0.5);
            dados[i] = 255 * (0.5 * f1(x, y) + 0.5 * sorte()); dados[i + 1] = 255 * (0.5 * g1(x, y) + 0.32 * g2(x, y) + 0.18 * g3(x, y)); dados[i + 2] = 255 * poro; dados[i + 3] = 255;
        }
    }
    const tRuido = new THREE.DataTexture(dados, tamanhoRuido, tamanhoRuido, THREE.RGBAFormat);
    tRuido.wrapS = tRuido.wrapT = THREE.RepeatWrapping; tRuido.magFilter = THREE.LinearFilter; tRuido.minFilter = THREE.LinearMipmapLinearFilter; tRuido.generateMipmaps = true; tRuido.anisotropy = 1; tRuido.needsUpdate = true;

    // A costura corre pela tela: à esquerda dela o tecido novo, à direita o antigo (ou a espuma nua)
    const u = { uRuido: { value: tRuido }, uCorNova: { value: new THREE.Color('#7d2733') }, uBrilhoNova: { value: new THREE.Color('#e08a94') }, uCorVelha: { value: new THREE.Color('#7d2733') },
        uTroca: { value: 1e5 }, uVeste: { value: 1e5 }, uInclina: { value: 0.16 }, uTempo: { value: 0 }, uPx: { value: 1 }, uTela: { value: new THREE.Vector2(1, 1) }, uRastro: { value: null } };
    { const nada = new THREE.DataTexture(new Uint8Array(4), 1, 1); nada.needsUpdate = true; u.uRastro.value = nada; }
    const tecido = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.82, sheen: 1, sheenRoughness: 0.42, sheenColor: 0xffffff, vertexColors: true, envMapIntensity: 1 });
    const espuma = new THREE.MeshStandardMaterial({ color: '#ead7a4', roughness: 0.95, vertexColors: true });
    const beira = 'float beiraEm(float x){ return x + (gl_FragCoord.y * uInclina) + sin(gl_FragCoord.y * 0.006 / uPx + uTempo * 0.9) * 9.0 * uPx; }';
    const tri = 'vec4 tri(float e){ vec3 b = vNObj * vNObj; b *= b; b /= b.x + b.y + b.z; return texture2D(uRuido, vObj.zy * e) * b.x + texture2D(uRuido, vObj.xz * e) * b.y + texture2D(uRuido, vObj.xy * e) * b.z; }';
    const relevoGL = 'vec3 rel(vec3 n, float h, float f){ vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * f; return normalize(abs(det) * n + g); }';
    const prepara = (mat, corpo, normal, corte) => {
        mat.onBeforeCompile = (s) => {
            Object.assign(s.uniforms, u);
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj, vNObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vNObj = normal;');
            s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vObj, vNObj; uniform sampler2D uRuido, uRastro; uniform vec2 uTela; uniform vec3 uCorNova, uCorVelha, uBrilhoNova; uniform float uTroca, uVeste, uInclina, uTempo, uPx; float fioG = 0.0, manchaG = 0.0;\nfloat pelo(vec2 q){ float d = dot(texture2D(uRastro, q).xy, vec2(-0.62, 0.78)); return d < 0.0 ? d * 0.55 : d; }\n${beira}\n${tri}`)
                .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${relevoGL}`)
                .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${corte}`)
                .replace('#include <color_fragment>', `#include <color_fragment>\n${corpo}`)
                .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`);
        };
    };
    prepara(tecido,
        `fioG = tri(8.0).r; manchaG = tri(1.15).g; float mancha = smoothstep(0.32, 0.68, manchaG);
         float troca = step(gl_FragCoord.x, beiraEm(uTroca)); vec3 pano = mix(uCorVelha, uCorNova, troca);
         pano *= mix(0.86, 1.1, mancha) * mix(0.92, 1.08, fioG);
         float barra = 1.0 - smoothstep(0.0, 7.0 * uPx, abs(gl_FragCoord.x - beiraEm(min(uVeste, uTroca)) + 5.0 * uPx)); pano = mix(pano, uBrilhoNova, barra * 0.75);
         pano *= 1.0 + 0.42 * pelo(gl_FragCoord.xy / uTela);
         diffuseColor.rgb *= pano;`,
        'normal = rel(normal, fioG * 0.0016 + manchaG * 0.006, 1.0);',
        'if (gl_FragCoord.x > beiraEm(uVeste)) discard;');
    prepara(espuma,
        'fioG = tri(3.2).b; diffuseColor.rgb *= mix(0.86, 1.06, fioG); float cobre = 1.0 - smoothstep(0.0, 46.0 * uPx, gl_FragCoord.x - beiraEm(uVeste)); diffuseColor.rgb *= mix(1.0, 0.5, cobre * cobre);',
        'normal = rel(normal, fioG * 0.0055, 1.0);', 'if (gl_FragCoord.x < beiraEm(uVeste) - 30.0 * uPx) discard;');

    // Primeiro marca o que está na frente, sem cor; depois a luz do veludo é calculada uma vez só por ponto, e não em cada camada escondida
    const marca = (corte) => {
        const mat = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
        mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uVeste, uInclina, uTempo, uPx;\n${beira}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${corte}`); };
        mat.customProgramCacheKey = () => corte;
        return mat;
    };
    const marcaTecido = marca('if (gl_FragCoord.x > beiraEm(uVeste)) discard;'), marcaEspuma = marca('if (gl_FragCoord.x < beiraEm(uVeste) - 30.0 * uPx) discard;');
    tecido.depthWrite = espuma.depthWrite = false;

    const telaMadeira = document.createElement('canvas'); telaMadeira.width = 1024; telaMadeira.height = 256;
    { const c = telaMadeira.getContext('2d'); c.fillStyle = '#cf9d62'; c.fillRect(0, 0, 1024, 256);
        for (let i = 0; i < 210; i++) { const y = (i / 210) * 270 - 6, forca = Math.abs(ruido(i * 0.37, 2, 5)); c.strokeStyle = `rgba(${108 + forca * 40},${58 + forca * 22},${22},${0.08 + forca * 0.5})`; c.lineWidth = 0.6 + forca * 2.4; c.beginPath(); for (let x = 0; x <= 1024; x += 16) c.lineTo(x, y + 13 * ruido(x * 0.004, i * 0.05, 1) + 3 * ruido(x * 0.02, i * 0.3, 6)); c.stroke(); }
        for (const [x, y] of [[230, 90], [760, 180]]) for (let r = 20; r > 1; r -= 2) { c.strokeStyle = `rgba(92,46,16,${0.5 - r * 0.02})`; c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, y, r * 1.7, r * 0.75, 0.1, 0, 7); c.stroke(); } }
    const tMadeira = new THREE.CanvasTexture(telaMadeira); tMadeira.colorSpace = THREE.SRGBColorSpace; tMadeira.wrapS = tMadeira.wrapT = THREE.RepeatWrapping; tMadeira.anisotropy = 4;
    const madeira = new THREE.MeshStandardMaterial({ map: tMadeira, roughness: 0.62, vertexColors: true });
    const metal = new THREE.MeshStandardMaterial({ color: '#d9d7d4', roughness: 0.24, metalness: 1 });

    // ---------- montagem ----------
    const macias = [], ripas = [];
    const guarda = (g, tipo, extra = {}) => { g.userData = { base: g.attributes.position.array.slice(), tipo, ...extra }; return g; };
    const pinta = (g) => { const p = g.attributes.position.array, n = g.attributes.normal.array, c = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { const o = sombra(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]); c[i] = c[i + 1] = c[i + 2] = o; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); };
    const macia = (forma, nome, extra) => {
        const fora = forma(false); fora.computeVertexNormals(); pinta(fora);
        const dentro = forma(true); dentro.computeVertexNormals(); { const p = dentro.attributes.position.array, n = dentro.attributes.normal.array; for (let i = 0; i < p.length; i++) p[i] -= n[i] * (extra?.almofada ? 0.03 : 0.012); } pinta(dentro);
        const t = new THREE.Mesh(guarda(fora, 'macia', extra), tecido), e = new THREE.Mesh(guarda(dentro, 'macia', extra), espuma);
        for (const o of [t, e]) { o.castShadow = o.receiveShadow = true; grupo.add(o); const frente = new THREE.Mesh(o.geometry, o === t ? marcaTecido : marcaEspuma); frente.renderOrder = -10; o.add(frente); }
        macias.push({ nome, tecido: t, espuma: e, extra }); return macias.at(-1);
    };
    const assento = macia(formaAssento, 'assento'); await cede();
    const casco = macia(formaCasco, 'casco'); await cede();
    const vao = LARGURA_BASE - 2 * GROSSO + 0.05;
    const almofadas = { 2: [], 3: [] };
    for (const n of [2, 3]) for (let i = 0; i < n; i++) { await cede(); const w = vao / n, cx = (i - (n - 1) / 2) * w; almofadas[n].push(macia((liso) => formaAlmofada(w * 0.995, cx, i * 7.3 + n, liso), `almofada${n}-${i}`, { almofada: true })); }

    // Ripas de madeira, já nas medidas do móvel
    const ripa = (x, y, z, w, h, d, de, ordem) => {
        const eixo = w >= h && w >= d ? 0 : h >= d ? 1 : 2, g = new THREE.BoxGeometry(w, h, d, eixo === 0 ? 40 : 1, 1, 1), pos = g.attributes.position.array, uv = g.attributes.uv.array, nn = g.attributes.normal.array, desl = ripas.length * 0.173, c = new Float32Array(pos.length), tom = 0.86 + 0.24 * Math.abs(ruido(ripas.length * 1.7, 3, 1));
        g.translate(x, y, z);
        for (let i = 0; i < pos.length / 3; i++) { const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], n = [Math.abs(nn[i * 3]), Math.abs(nn[i * 3 + 1]), Math.abs(nn[i * 3 + 2])], outro = [0, 1, 2].filter((k) => k !== eixo && n[k] < 0.5)[0] ?? (eixo + 1) % 3; uv[i * 2] = p[eixo] * 0.9 + desl; uv[i * 2 + 1] = p[outro] * 2.2 + desl * 3; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = tom * (n[eixo] > 0.5 ? 0.72 : 1); }
        g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        const o = new THREE.Mesh(guarda(g, 'ripa'), madeira); o.castShadow = o.receiveShadow = true; o.userData = { de: new THREE.Vector3(...de), ordem, giro: (ripas.length % 2 ? 1 : -1) * 0.5 }; grupo.add(o); ripas.push(o);
    };
    const m = LARGURA_BASE / 2, e = 0.03;
    ripa(0, 0.175, 0.43, 1.84, 0.1, e, [0, 0, 1.1], 0); ripa(0, 0.175, -0.36, 1.98, 0.1, e, [0, 0, -1], 0.02);
    for (const s of [-1, 1]) { ripa(s * 0.93, 0.175, 0.035, e, 0.1, 0.76, [s * 1.1, 0, 0], 0.05); ripa(s * 0.31, 0.175, 0.035, e, 0.1, 0.76, [0, -0.7, 0], 0.08); }
    for (let i = 0; i < 9; i++) ripa((i - 4) * 0.215, 0.238, 0.035, 0.085, 0.022, 0.82, [0, 0.9 + (i % 3) * 0.15, 0], 0.22 + i * 0.03);
    for (let i = 0; i < 7; i++) ripa((i - 3) * 0.3, 0.44, -0.385, 0.05, 0.44, e, [0, 1, -0.3], 0.36 + Math.abs(i - 3) * 0.035);
    ripa(0, 0.655, -0.385, 1.94, 0.07, e + 0.004, [0, 0.9, -0.2], 0.55); ripa(0, 0.45, -0.365, 1.94, 0.05, 0.022, [0, 0.9, 0.4], 0.52);
    for (const s of [-1, 1]) { const x = s * (m - 0.1);
        ripa(x, 0.37, 0.31, 0.07, 0.46, e, [s * 0.9, 0.2, 0.3], 0.45); ripa(x, 0.37, -0.03, 0.05, 0.42, e, [s * 0.9, 0.2, 0], 0.5); ripa(x, 0.6, 0, 0.08, 0.035, 0.64, [s * 0.5, 0.9, 0], 0.62); ripa(x, 0.175, 0, e, 0.1, 0.64, [s * 0.9, 0, 0], 0.4); }

    const perfil = [[0.0, 0.125], [0.03, 0.125], [0.03, 0.118], [0.021, 0.112], [0.0175, 0.085], [0.0165, 0.06], [0.0195, 0.054], [0.0265, 0.044], [0.029, 0.032], [0.0265, 0.02], [0.021, 0.014], [0.026, 0.01], [0.026, 0.001], [0, 0]].map(([r, y]) => new THREE.Vector2(r, y));
    const gPe = new THREE.LatheGeometry(perfil, 40), pes = [];
    for (const x of [-0.86, 0, 0.86]) for (const z of [0.4, -0.3]) { const o = new THREE.Mesh(gPe, metal); o.castShadow = true; o.userData = { x, z }; grupo.add(o); pes.push(o); }

    // ---------- largura ao vivo ----------
    const curva = (x, meia) => CURVA * (x / meia) * (x / meia);
    let largura = 0;
    function mede(L) {
        if (Math.abs(L - largura) < 1e-4) return;
        largura = L;
        const extra = (L - LARGURA_BASE) / 2, meia = L / 2, estica = (x) => x + limita(x / 0.72, -1, 1) * extra, vaoNovo = (L - 2 * GROSSO + 0.05) / vao;
        const aplica = (g) => { const b = g.userData.base, a = g.attributes.position.array, almofada = g.userData.almofada; for (let i = 0; i < b.length; i += 3) { const x = almofada ? b[i] * vaoNovo : estica(b[i]); a[i] = x; a[i + 2] = b[i + 2] + curva(x, meia); } g.attributes.position.needsUpdate = true; g.computeBoundingSphere(); };
        for (const p of macias) { aplica(p.tecido.geometry); aplica(p.espuma.geometry); }
        for (const r of ripas) aplica(r.geometry);
        for (const p of pes) { p.userData.px = estica(p.userData.x); p.userData.pz = p.userData.z + curva(p.userData.px, meia); }
        chao.scale.set(L / LARGURA_BASE, 1, 1);
    }

    // Sombra de contato no chão
    const telaChao = document.createElement('canvas'); telaChao.width = 512; telaChao.height = 256;
    { const c = telaChao.getContext('2d'), im = c.createImageData(512, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) { const X = (x / 512 - 0.5) * 3.4, Z = (y / 256 - 0.5) * 2.2, d = Math.hypot(Math.max(Math.abs(X) - 0.9, 0), Math.max(Math.abs(Z) - 0.3, 0)); im.data[(y * 512 + x) * 4 + 3] = 255 * (0.62 * Math.pow(1 - suave(0, 0.32, d), 1.5) + 0.3 * Math.pow(1 - suave(0, 0.72, d), 2)); } c.putImageData(im, 0, 0); }
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(telaChao), transparent: true, depthWrite: false, color: '#160407' }));
    chao.position.set(0, 0.002, 0.03); chao.renderOrder = -1; grupo.add(chao);
    mede(LARGURA_BASE);

    // ---------- a montagem, de 0 a 1 em cada etapa ----------
    const sai = (t) => 1 - Math.pow(1 - limita(t), 3);
    const pousa = (t) => { t = limita(t); return t < 0.72 ? Math.pow(t / 0.72, 2) : 1 - 0.035 * Math.sin(((t - 0.72) / 0.28) * Math.PI); };
    function monta({ madeira: fm = 1, espuma: fe = 1, pes: fp = 1, vestido = true, lugares = 2 }) {
        const espumaVisivel = !vestido || u.uVeste.value < 9e4;
        for (const r of ripas) { const t = sai((fm - r.userData.ordem * 0.75) / 0.42), f = 1 - t; r.visible = fm > 0 && fe < 1 && t > 0.001; r.position.copy(r.userData.de).multiplyScalar(f * 0.9); r.rotation.z = r.userData.giro * f * 0.35; r.rotation.y = r.userData.giro * f * 0.5; }
        const cai = (p, a, b, alto) => { const t = limita((fe - a) / (b - a)), k = pousa(t); p.espuma.visible = t > 0 && espumaVisivel; p.tecido.visible = vestido && fe >= 1; p.espuma.position.y = (1 - k) * alto; };
        cai(casco, 0, 0.5, 1.5); cai(assento, 0.25, 0.72, 1.5);
        for (const n of [2, 3]) almofadas[n].forEach((p, i) => { cai(p, 0.5 + i * 0.1, 0.9 + i * 0.1 * (2 / n), 1.4); if (n !== lugares) p.espuma.visible = p.tecido.visible = false; });
        for (const p of pes) { const t = sai(fp); p.visible = fp > 0; p.position.set(p.userData.px ?? p.userData.x, 0, p.userData.pz ?? p.userData.z); p.scale.set(1, Math.max(0.001, t), 1); p.rotation.y = (1 - t) * 9; }
        const desce = -0.112 * (1 - sai(fp));
        for (const p of macias) { p.espuma.position.y += p.espuma.visible ? desce : 0; p.tecido.position.y = desce; }
        for (const r of ripas) r.position.y += desce;
        chao.material.opacity = 0.25 + 0.75 * limita(fe * 1.2);
    }
    monta({});
    return { grupo, u, mede, monta, tecido, espuma, madeira, metal, chao, triangulos: () => { let n = 0; grupo.traverse((o) => { if (o.isMesh && o.visible && o.geometry.index) n += o.geometry.index.count / 3; }); return n; } };
}

// Luz de estúdio: janela grande à esquerda, faixa fria à direita, rebatedor quente embaixo
export function estudio(THREE, renderer) {
    const cena = new THREE.Scene(), caixa = (cor, forca, w, h, x, y, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(forca), side: THREE.DoubleSide })); o.position.set(x, y, z); o.lookAt(0, 0, 0); cena.add(o); };
    cena.background = new THREE.Color('#3a3231');
    caixa('#fff0dd', 9, 5, 4, -5, 4.5, 3.5); caixa('#dfe6ff', 4, 1.6, 5, 6, 2, 1); caixa('#ffffff', 3.4, 7, 2.5, 0, 7, 0); caixa('#ffd9c0', 0.9, 9, 9, 0, -5, 1); caixa('#ffffff', 1.4, 5, 2, 0, 1.5, 8);
    const pm = new THREE.PMREMGenerator(renderer), alvo = pm.fromScene(cena, 0.035); pm.dispose(); return alvo.texture;
}
