// Vai no <head>, sem defer: decide entre a versão viva e a parada antes da primeira pintura, para nada piscar.
// O HTML nasce com class="parada". Abrir a página com ?parada força a versão parada, para conferir.
(function () {
    var raiz = document.documentElement;
    raiz.classList.add('com-js');
    var pediuParada = /[?&]parada\b/.test(location.search) || matchMedia('(prefers-reduced-motion: reduce)').matches;
    var webgl = false;
    try { webgl = !!document.createElement('canvas').getContext('webgl2'); } catch (e) { webgl = false; }
    if (!pediuParada && webgl) { raiz.classList.remove('parada'); raiz.classList.add('viva'); }
}());
