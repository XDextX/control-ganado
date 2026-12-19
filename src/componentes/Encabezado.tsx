import { h } from '../jsx';
import { est, ir, render } from '../estado';
import { LETRA } from '../ajustes';

// Letra más grande: la elige cada persona en su teléfono.
export function letraGrande(): boolean { try { return localStorage.getItem(LETRA) === '1' } catch { return false } }
export function cambiarLetra() {
  const nueva = !letraGrande();
  try { localStorage.setItem(LETRA, nueva ? '1' : '0') } catch { /* sin almacenamiento */ }
  document.documentElement.classList.toggle('letra-grande', nueva); render();
}
document.documentElement.classList.toggle('letra-grande', letraGrande());

export function Encabezado() {
  return (
    <header>
      <h1>🐄 Registro de Ganado</h1>
      {est.vista !== 'ajustes' && <button onClick={() => ir('ajustes')}>⚙️ Configuración</button>}
    </header>
  );
}
