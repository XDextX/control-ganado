// Días que usa la app para calcular partos, secados y avisos. Se guardan en cada teléfono (como la letra grande):
// no viajan con la copia ni al pasar animales a otro teléfono.
const CLAVE = 'ganado.v1.ajustes';
export const LETRA = 'ganado.v1.letra'; // letra grande: '1' sí, '0' no

export const AJUSTES = {
  avisos: { nombre: 'Días para los avisos', ayuda: 'Cuántos días antes sale cada parto o secado en la pantalla principal.', inicial: 30, min: 7, max: 120 },
  secado: { nombre: 'Días de secado antes del parto', ayuda: 'Cuántos días antes del parto se deja de ordeñar la vaca (solo ganado de leche).', inicial: 60, min: 30, max: 90 },
  gestacion: { nombre: 'Días de gestación', ayuda: 'De la monta al parto.', inicial: 283, min: 260, max: 300 },
} as const;
export type Ajuste = keyof typeof AJUSTES;
export type Ajustes = Record<Ajuste, number>;

const iniciales = () => Object.fromEntries(Object.entries(AJUSTES).map(([k, a]) => [k, a.inicial])) as Ajustes;
// Un número entero dentro de su límite, o nada.
export const valorValido = (k: Ajuste, v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= AJUSTES[k].min && v <= AJUSTES[k].max ? v : undefined;

export function ajustes(): Ajustes {
  const a = iniciales();
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) ?? '{}');
    for (const k of Object.keys(a) as Ajuste[]) a[k] = valorValido(k, g?.[k]) ?? a[k];
  } catch { /* sin almacenamiento o dañado: los de siempre */ }
  return a;
}
export function guardarAjustes(a: Partial<Ajustes>) {
  try { localStorage.setItem(CLAVE, JSON.stringify({ ...ajustes(), ...a })); return true } catch { return false }
}
export function ajustesDeSiempre() { try { localStorage.removeItem(CLAVE) } catch { /* nada que borrar */ } }
// Todo a como venía: días de siempre y letra normal. Solo estas dos claves; nunca los animales ni la copia.
export function volverTodo() {
  try { localStorage.removeItem(CLAVE); localStorage.setItem(LETRA, '0'); return true } catch { return false }
}
export const deSiempre = () => Object.values(AJUSTES).map(a => a.inicial).join(', ').replace(/, (?=[^,]*$)/, ' y ');
