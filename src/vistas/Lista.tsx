import { h, Fragment } from '../jsx';
import { abrirPesaje } from './Pesaje';
import { Animal, alertas, coincide, diasHasta, edad, estaSeca, fincas, haceCuanto, kilos, claseAviso, textoAviso, porArete, prenezAbierta, retiro, textoEvento, totalPesaje, ultimoEvento, ultimoPesaje } from '../datos';
import { abrir, est, ir, render, verEjemplo } from '../estado';
import { AvisoRespaldo, CopiaSeguridad } from '../componentes/CopiaSeguridad';
import { LETRA, ajustes } from '../ajustes';
import { VIO_CONFIG } from './Configuracion';
import { NombreYArete } from '../componentes/Arete';

// Una tarjeta que abre el animal con un toque, o con el teclado (Tab para llegar, Enter o espacio para abrir).
const abrible = (a: Animal) => ({
  role: 'button', tabindex: '0', // sin aria-label: el lector lee la tarjeta entera (nombre, arete y su estado)
  onClick: () => abrir(a.arete),
  onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(a.arete) } },
});


// Quien ya usaba la letra grande arriba (tiene la clave guardada) la encuentra: se muestra hasta que abre Configuración una vez.
function PistaLetra() {
  let visto = true; try { visto = !!localStorage.getItem(VIO_CONFIG) || localStorage.getItem(LETRA) === null } catch { /* sin almacenamiento: no molestar */ }
  return visto ? null : <p class="ayuda">🔍 La letra más grande ahora está en <b>⚙️ Configuración</b>, arriba.</p>;
}

// Un renglón por animal, con todo lo que le toca.
function Alertas() {
  const al = alertas(est.db);
  if (!al.length) return null;
  const porAnimal = new Map<string, typeof al>();
  for (const x of al) porAnimal.set(x.a.arete, [...(porAnimal.get(x.a.arete) ?? []), x]);
  return (
    <div class="card"><h2>⚠️ Próximos {ajustes().avisos} días</h2>
      <p class="ayuda">Toque un animal para anotar lo que pasó.</p>
      <ul>
        {[...porAnimal.values()].map(xs => (
          // Un botón dentro de cada elemento (y no el elemento como botón): el lector sigue diciendo «lista de N elementos».
          <li class="ev">
            <button type="button" class="item" onClick={() => abrir(xs[0].a.arete)}>
              <span><NombreYArete nombre={xs[0].a.nombre} arete={xs[0].a.arete} /><br />
                {/* El dibujo no se lee en voz alta: el texto ya dice parto o secar. */}
                {xs.map((x, i) => { const d = diasHasta(x.f), c = claseAviso(x.que, d); return <>{i ? <span class="solo-lector">, </span> : ''}{i ? ' ' : ''}<span class={c}>
                  {c.includes('parto') ? <span aria-hidden="true">🍼 </span> : c.includes('secar') ? <span class="sin-gota" aria-hidden="true"></span> : null}{textoAviso(x.que, d)}</span></> })}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const POR_PAGINA = 15;

// Botones grandes de Anterior/Siguiente; `cambiar` vuelve a pintar solo la lista.
function Paginas({ total, cambiar }: { total: number; cambiar: () => void }) {
  const paginas = Math.ceil(total / POR_PAGINA);
  if (paginas <= 1) return null;
  const ir = (p: number) => { est.pagina = p; cambiar(); document.getElementById('lista')?.scrollIntoView() };
  return (
    <div class="paginas">
      <button class="grande" disabled={est.pagina === 0} onClick={() => ir(est.pagina - 1)}>← Anterior</button>
      <span><b>Página {est.pagina + 1} de {paginas}</b><br /><span class="mut">{total} animales</span></span>
      <button class="grande" disabled={est.pagina >= paginas - 1} onClick={() => ir(est.pagina + 1)}>Siguiente →</button>
    </div>
  );
}

// Tarjeta de un animal: quién es, en qué estado está y qué fue lo último que le pasó.
function Tarjeta({ a }: { a: Animal }) {
  const r = retiro(a), p = prenezAbierta(a), ult = ultimoEvento(a), pes = ultimoPesaje(a);
  return (
    <div class="card tarjeta" {...abrible(a)}>
      <div class="tarjeta-cabeza">
        <NombreYArete nombre={a.nombre} arete={a.arete} />
        <span class="tags">
          {r && <span class="tag bad">{r.motivo}</span>}
          {!r && p && <span class="tag warn">Preñada · pare {haceCuanto(p.parto)}</span>}
          {!r && estaSeca(a) && <span class="tag">Seca</span>}
        </span>
      </div>
      <div class="mut">{[a.finca, a.categoria, a.sexo === 'M' ? 'Macho' : '', a.raza, a.tipo === 'leche' ? 'Leche' : 'Carne', edad(a.nac)].filter(Boolean).join(' · ')}</div>
      {ult && <div>📌 {textoEvento(ult, a)} · <span class="mut">{haceCuanto(ult.fecha)}</span></div>}
      {pes && <div>🥛 Último pesaje: {kilos(totalPesaje(pes))} · <span class="mut">{haceCuanto(pes.fecha)}</span></div>}
      {!ult && !pes && <div class="mut">Sin eventos anotados.</div>}
    </div>
  );
}

// Resultados de la búsqueda, justo debajo del buscador (incluye vendidos y todas las fincas: se busca un animal concreto).
function Resultados() {
  if (!est.filtro.q.trim()) return null;
  const hallados = Object.values(est.db.animales).filter(a => coincide(a, est.filtro.q)).sort(porArete);
  if (!hallados.length) return <p class="mut">No se encontró ningún animal con “{est.filtro.q.trim()}”. Revise el número.</p>;
  return <>
    {hallados.slice(0, POR_PAGINA).map(a => <Tarjeta a={a} />)}
    {hallados.length > POR_PAGINA && <p class="mut">Hay {hallados.length - POR_PAGINA} más: escriba más números para encontrarlo.</p>}
  </>;
}

// Lista completa por finca, con páginas.
function Tarjetas({ cambiar }: { cambiar: () => void }) {
  const { db, filtro } = est;
  const lista = Object.values(db.animales)
    .filter(a => (filtro.verRet || !retiro(a)) && (!filtro.finca || a.finca === filtro.finca))
    .sort(porArete);
  if (!lista.length) return <p class="mut">{!Object.keys(db.animales).length ? 'Aún no hay animales. Toque “➕ Agregar un animal”.'
    : filtro.finca ? 'No hay animales en esta finca. Elija “Todas las fincas”.'
    : 'No hay animales activos. Los vendidos o muertos se ven con el botón de arriba.'}</p>;
  est.pagina = Math.min(est.pagina, Math.ceil(lista.length / POR_PAGINA) - 1);
  const pagina = lista.slice(est.pagina * POR_PAGINA, (est.pagina + 1) * POR_PAGINA);
  return <>{pagina.map(a => <Tarjeta a={a} />)}<Paginas total={lista.length} cambiar={cambiar} /></>;
}

export function Lista() {
  const { db, filtro } = est, hay = Object.keys(db.animales).length > 0;
  let cont!: HTMLElement, resultados!: HTMLElement;
  const pintar = () => cont.replaceChildren(<Tarjetas cambiar={pintar} />);
  const filtrar = () => { est.pagina = 0; pintar() }; // al cambiar de finca, volver a la primera página
  return (
    <section>
      {!hay && <div class="card">
        <h2>👋 Hola</h2>
        <p>Para empezar, toque <b>“➕ Agregar un animal”</b>.</p>
        <p>Si ya tiene una copia de sus datos, toque <b>“📂 Recuperar una copia”</b>, al final de esta pantalla.</p>
        <button class="grande" onClick={() => verEjemplo(true)}>👀 Ver un ejemplo con animales inventados</button>
      </div>}
      <PistaLetra />
      <button class="pri grande" onClick={() => ir('escaner')}>📷 Escanear código QR</button>
      <button class="pri grande" onClick={() => abrir(null)}>➕ Agregar un animal</button>
      {hay && <>
        <label for="buscar">🔍 Buscar animal (últimos números del arete o nombre)</label>
        <input id="buscar" type="search" placeholder="Ej.: 4521 o Lucera" value={filtro.q}
          onInput={(e: Event) => { filtro.q = (e.target as HTMLInputElement).value; resultados.replaceChildren(<Resultados />) }} />
        <div ref={(el: HTMLElement) => (resultados = el)}><Resultados /></div>
      </>}
      <div class="fila">
        {hay && <button onClick={() => ir('cambios')}>📲 Pasar lo anotado</button>}
        {fincas(db).length > 0 && <button onClick={() => ir('mover')}>🚚 Mover animales</button>}
        {Object.values(db.animales).some(a => a.tipo === 'leche' && !retiro(a)) && <button onClick={abrirPesaje}>🥛 Pesaje de leche</button>}
        <button onClick={() => ir('reportes')}>📋 Reportes</button>
      </div>
      <AvisoRespaldo />
      <Alertas />
      <h2>Mis animales</h2>
      <label for="finca">Finca</label>
      <select id="finca" value={filtro.finca} onChange={(e: Event) => { filtro.finca = (e.target as HTMLSelectElement).value; filtrar() }}>
        <option value="">Todas las fincas</option>
        {fincas(db).map(f => <option>{f}</option>)}
      </select>
      {Object.values(db.animales).some(retiro) && <button class="grande" onClick={() => { filtro.verRet = !filtro.verRet; est.pagina = 0; render() }}>
        {filtro.verRet ? '🙈 Ocultar animales vendidos o muertos' : '👁️ Ver también animales vendidos o muertos'}
      </button>}
      <div id="lista" ref={(el: HTMLElement) => (cont = el)}><Tarjetas cambiar={pintar} /></div>
      <CopiaSeguridad />
    </section>
  );
}
