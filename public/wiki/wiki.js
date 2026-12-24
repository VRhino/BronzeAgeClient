// El índice, la portada y los enlaces de anterior y siguiente salen de esta lista: una página nueva se apunta aquí. Cada una: fichero, dibujo (`d/`), nombre y una línea.
const TEMAS = [
  ['Primeros pasos', [
    ['acceso', 'puerta', 'Entrar en el juego', 'Tu cuenta y la partida'],
    ['heroe', 'casco', 'Crear tu héroe', 'Su clase y dónde nace'],
    ['campamento', 'mercenarios', 'El campamento', 'Tu primer hogar'],
    ['mapa', 'mapa', 'El mundo', 'Moverte y lo que encuentras'],
    ['plaza', 'ciudad1', 'Tu primera plaza', 'De los bandidos a fundar'],
  ]],
  ['Tu héroe', [
    ['ficha-heroe', 'laurel', 'Nivel y heridas', 'Atributos y experiencia'],
    ['base-personal', 'cofre', 'Tu base y la armería', 'Lo tuyo: objetos y equipo'],
    ['sequito', 'hm-dagas', 'Séquito', 'Mercenarios que van contigo'],
  ]],
  ['El mundo', [
    ['columna', 'columna', 'Columna y ejército', 'Marchar, víveres y carro'],
    ['bandidos', 'bandidos2', 'Bandidos y alijos', 'Tus primeras peleas y su botín'],
    ['batallas', 'batalla', 'Batallas', 'Mandar a tus tropas en el campo'],
    ['cerco', 'cerco', 'El cerco', 'Tomar una ciudad, o salvarla'],
  ]],
  ['Tu plaza', [
    ['plaza-dentro', 'construir', 'La plaza por dentro', 'Construir y crecer'],
    ['orden', 'orden', 'Orden y comida', 'Que tu gente coma y no se alce'],
    ['gobierno', 'gobierno', 'Gobierno y defensa', 'Cargos, muralla y puerta'],
    ['reclutamiento', 't-espadachines_bronce', 'Reclutar', 'Las tropas y qué piden'],
    ['tecnologia', 'aedas', 'Tecnología', 'Qué se investiga y para qué'],
  ]],
  ['Economía', [
    ['pueblos', 'o-aldea', 'Pueblos y avanzadas', 'Lo que alimenta a tu plaza'],
    ['mercado', 'mercado', 'Mercado y caravanas', 'Comprar, vender y llevar'],
  ]],
  ['Los demás', [
    ['faccion', 'corona', 'Facción y diplomacia', 'Tu bandera y sus tratos'],
    ['compania', 'compania', 'Compañía y chat', 'Jugar con otros'],
    ['mercenarios', 'contrato', 'Mercenarios', 'Contratar a otros héroes'],
    ['taberna', 'taberna', 'Taberna', 'Saber qué hacen los demás'],
    ['misiones', 'misiones', 'Misiones y tablón', 'Encargos y recompensas'],
    ['aedas', 'aedaCanta', 'Aedas y Crónica', 'Lo que se canta de ti'],
    ['avisos', 'avisos', 'Avisos e informes', 'Lo que te cuenta el juego'],
  ]],
];
const VERSION = '0.271.119';

const aqui = location.pathname.split('/').pop().replace('.html', '') || 'index', todas = TEMAS.flatMap(([, l]) => l), n = todas.findIndex(([id]) => id === aqui);
const imagen = (id) => `<img src="d/${id}.svg" alt="">`;

const indice = document.querySelector('.indice');
if (indice) {
  const partes = [...document.querySelectorAll('.cuerpo h2[id]')].map((h) => `<li><a href="#${h.id}">${h.textContent}</a></li>`).join('');
  indice.innerHTML = `<details${matchMedia('(min-width: 981px)').matches ? ' open' : ''}><summary>La guía</summary>${TEMAS.map(([grupo, l]) => `<h3>${grupo}</h3><ul>${l.map(([id, dib, nombre]) =>
    `<li><a href="${id}.html"${id === aqui ? ' aria-current="page"' : ''}>${imagen(dib)}${nombre}</a>${id === aqui && partes ? `<ul class="partes">${partes}</ul>` : ''}</li>`).join('')}</ul>`).join('')}</details>`;
  const actual = indice.querySelector('[aria-current]');
  if (actual) indice.scrollTop = actual.offsetTop - 120;
}

const portada = document.querySelector('#temas');
if (portada) document.querySelector('.camino').innerHTML = TEMAS[0][1].map(([id, dib, nombre, linea]) => `<li><a href="${id}.html"><span>${imagen(dib)}</span><b>${nombre}</b><small>${linea}</small></a></li>`).join('');
if (portada) portada.innerHTML = TEMAS.slice(1).map(([grupo, l]) => `<h2 class="cinta">${grupo}</h2><div class="temas">${l.map(([id, dib, nombre, linea]) => `<a class="ficha" href="${id}.html">${imagen(dib)}<b>${nombre}</b>${linea}</a>`).join('')}</div>`).join('');

const sigue = document.querySelector('.sigue');
if (sigue) sigue.innerHTML = [[todas[n - 1], 'Antes'], [todas[n + 1], 'Después']].map(([x, cuando], i) => { const t = x && `<span><small>${cuando}</small>${x[2]}</span>`; return x ? `<a href="${x[0]}.html">${i ? t + imagen(x[1]) : imagen(x[1]) + t}</a>` : '<span></span>'; }).join('');

for (const i of document.querySelectorAll('figure img')) {
  const a = Object.assign(document.createElement('a'), { href: i.src, title: 'Ver en grande' });
  i.replaceWith(a);
  a.append(i);
}

document.querySelector('.pie').textContent = `Guía escrita para la versión ${VERSION} del juego.`;
