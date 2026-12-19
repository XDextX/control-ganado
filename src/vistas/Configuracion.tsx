import { h } from '../jsx';
import { AJUSTES, Ajuste, ajustes, deSiempre, guardarAjustes, valorValido, volverTodo } from '../ajustes';
import { avisar, avisarError, errorCampo, est, render, salida, volver } from '../estado';
import { cambiarLetra, letraGrande } from '../componentes/Encabezado';
import { Comentarios } from '../componentes/Comentarios';
import { EliminarDatos } from '../componentes/EliminarDatos';

const CLAVES = Object.keys(AJUSTES) as Ajuste[];
export const VIO_CONFIG = 'ganado.v1.vioConfig'; // para dejar de mostrar «la letra grande ahora está en Configuración»
const EN_EJEMPLO = 'En el ejemplo no se cambia la configuración. Salga del ejemplo para cambiarla.';

let form: HTMLFormElement | null = null, pregunta!: HTMLElement;
const campo = (k: Ajuste) => form?.elements.namedItem(k) as HTMLInputElement | null;
// Tras pintar de nuevo, el foco vuelve al botón que se tocó (quien usa teclado o lector no empieza desde arriba).
const enfocar = (id: string) => { render(); document.getElementById(id)?.focus() };

// Lee y valida los tres campos; si uno está mal, lo marca y no devuelve nada.
function leer(): Record<Ajuste, number> | null {
  const nuevos = {} as Record<Ajuste, number>;
  for (const k of CLAVES) {
    const c = campo(k)!, t = c.value.trim();
    const v = /^\d{1,3}$/.test(t) ? valorValido(k, Number(t)) : undefined;
    if (v === undefined) { errorCampo(c, `Escriba un número de ${AJUSTES[k].min} a ${AJUSTES[k].max}.`); return null }
    nuevos[k] = v;
  }
  return nuevos;
}
function guardar() {
  if (est.ejemplo) return false; // en el ejemplo nada se guarda, venga de donde venga
  const nuevos = leer(); if (!nuevos) return false;
  if (!guardarAjustes(nuevos)) { avisarError('No se pudo guardar en este teléfono.'); return false }
  avisar('✅ Días guardados'); return true;
}
const sinGuardar = () => !est.ejemplo && !!form && CLAVES.some(k => campo(k)!.value.trim() !== String(ajustes()[k]));
// «← Volver» o el «atrás» del teléfono: si hay días escritos sin guardar, pregunta en vez de salir.
const preguntar = () => {
  if (!sinGuardar()) return false;
  pregunta.classList.remove('hide'); pregunta.querySelector('button')!.focus(); return true;
};
const cerrarPregunta = () => { pregunta.classList.add('hide'); document.getElementById('aj-volver')?.focus() };

function Dias() {
  const actuales = ajustes(), ej = est.ejemplo;
  return (
    <form class="card" ref={(el: HTMLFormElement) => (form = el)} onSubmit={(e: Event) => { e.preventDefault(); if (guardar()) enfocar('aj-guardar') }}>
      <h2>📅 Fechas de partos y secados</h2>
      {ej ? <p class="warn" id="aj-ejemplo"><b>🔒 {EN_EJEMPLO}</b></p> : <p class="ayuda">Solo cambian en este teléfono.</p>}
      {CLAVES.map(k => <div>
        <label for={'aj-' + k}>{ej ? '🔒 ' : ''}{AJUSTES[k].nombre} (de siempre: {AJUSTES[k].inicial})</label>
        <input id={'aj-' + k} name={k} inputmode="numeric" maxlength="4" value={String(actuales[k])}
          class={ej ? 'bloqueado' : ''} readonly={ej} aria-describedby={(ej ? 'aj-ejemplo ' : '') + 'aj-' + k + '-ayuda'} />
        <p class="ayuda" id={'aj-' + k + '-ayuda'}>{AJUSTES[k].ayuda} Entre {AJUSTES[k].min} y {AJUSTES[k].max}.</p>
      </div>)}
      {!ej && <button class="pri grande" id="aj-guardar">💾 Guardar los días</button>}
    </form>
  );
}

export function Configuracion() {
  try { localStorage.setItem(VIO_CONFIG, '1') } catch { /* sin almacenamiento */ }
  salida.frenar = preguntar;
  const ej = est.ejemplo;
  const todoDeSiempre = () => {
    if (ej) return avisarError(EN_EJEMPLO);
    if (!volverTodo()) return avisarError('No se pudo guardar en este teléfono.');
    document.documentElement.classList.remove('letra-grande');
    avisar('✅ Todo volvió a como venía'); enfocar('aj-todo');
  };
  const letra = () => { if (ej) return avisarError(EN_EJEMPLO); cambiarLetra(); document.getElementById('aj-letra')?.focus() };
  return (
    <section>
      <button id="aj-volver" onClick={() => { if (!preguntar()) volver() }}>← Volver</button>
      <div class="card hide" role="alertdialog" aria-labelledby="aj-pregunta" ref={(el: HTMLElement) => (pregunta = el)}
        onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Escape') cerrarPregunta() }}>
        <p id="aj-pregunta" class="warn"><b>No guardó los días que escribió.</b></p>
        <button class="pri grande" onClick={() => { if (guardar()) volver() }}>💾 Guardar y volver</button>
        <button class="grande" onClick={volver}>Salir sin guardar</button>
      </div>
      <h2>⚙️ Configuración</h2>
      <button class={'grande' + (ej ? ' bloqueado' : '')} id="aj-letra" aria-describedby={ej ? 'aj-ejemplo' : undefined} onClick={letra}>
        {ej ? '🔒 ' : ''}{letraGrande() ? '🔍 Letra normal' : '🔍 Letra más grande'}</button>
      <Dias />
      <button class={'grande' + (ej ? ' bloqueado' : '')} id="aj-todo" aria-describedby="aj-todo-ayuda" onClick={todoDeSiempre}>↩️ Volver todo a como venía</button>
      <p class="ayuda" id="aj-todo-ayuda">Deja la letra normal y los días de siempre ({deSiempre()}). No toca sus animales.</p>
      <Comentarios />
      {Object.keys(est.db.animales).length > 0 && <div class="zona-peligro">
        <h3 class="bad">Cuidado: borrar</h3>
        <EliminarDatos />
      </div>}
    </section>
  );
}
