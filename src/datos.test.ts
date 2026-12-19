import { afterEach, describe, expect, it, vi } from 'vitest';
import { ficha, inventario, partos, pesajes, salidas, traslados } from './reportes';
import { claseAviso, textoAviso, Animal, Db, KEY, alertas, concentrado, juntar, cargar, datosDeEjemplo, esRepeticion, guardar, textoEvento, anotadoEl, limpiarAnimal, cambiosDesde, coincide, exacta, buscar, diceBorrar, problemaAlCargar, edad, esRaro, fusionar, guardarPesajes, leerKilos, pesajeDe, prenezAbierta, sumarDias, totalPesaje, trasladar, vacasDeLeche } from './datos';

const vaca = (tipo: 'leche' | 'carne', eventos: Animal['eventos']): Animal =>
  ({ arete: 'X', nombre: '', tipo, nac: '', finca: '', sexo: 'H', raza: '', categoria: '', notas: '', eventos });

describe('buscar un animal', () => {
  it('por arete o nombre, sin importar mayúsculas ni tildes', () => {
    const a = { arete: 'CR-001-4521', nombre: 'Lucía' } as Animal;
    expect(coincide(a, '4521')).toBe(true);
    expect(coincide(a, ' lucia ')).toBe(true);
    expect(coincide(a, 'LUCÍA')).toBe(true);
    expect(coincide(a, '4533')).toBe(false);
    expect(coincide(a, '  ')).toBe(false);
    expect(coincide({ arete: '999000000001' } as Animal, '0001')).toBe(true);
  });
  it("exacta: final del arete o nombre completo", () => {
    const a = { arete: "CR-001-4521", nombre: "Lucía" } as Animal;
    expect(exacta(a, "4521")).toBe(true);
    expect(exacta(a, "lucia")).toBe(true);
    expect(exacta(a, "452")).toBe(false);
    expect(exacta(a, "luc")).toBe(false);
  });
  it("los exactos salen primero", () => {
    const xs = [{ arete: "CR-001-45210", nombre: "" }, { arete: "CR-001-4521", nombre: "" }] as Animal[];
    expect(buscar(xs, "4521").map(a => a.arete)).toEqual(["CR-001-4521", "CR-001-45210"]);
  });
});

describe('fechas del hato', () => {
  it('parto = monta + 283 días; secado 60 días antes solo en leche', () => {
    expect(sumarDias('2026-01-01', 283)).toBe('2026-10-11');
    expect(prenezAbierta(vaca('leche', [{ id: 'a', tipo: 'monta', fecha: '2026-01-01', nota: '' }]))).toEqual({ parto: '2026-10-11', secado: '2026-08-12' });
    expect(prenezAbierta(vaca('carne', [{ id: 'a', tipo: 'monta', fecha: '2026-01-01', nota: '' }]))!.secado).toBeNull();
  });
  it('los meses de la preñez confirmada mandan sobre la monta', () => {
    const p = { id: 'b', tipo: 'prenez' as const, fecha: '2026-04-02', nota: '', meses: 3 };
    expect(prenezAbierta(vaca('carne', [{ id: 'a', tipo: 'monta', fecha: '2026-02-20', nota: '' }, p]))!.parto).toBe('2026-10-11');
    expect(textoEvento(p, vaca('carne', [p]))).toBe('Preñez confirmada (3 meses)');
    expect(prenezAbierta(vaca('carne', [p]))!.porMeses).toBe(true);
    const media = { ...p, meses: 3.5 };
    expect(textoEvento(media, vaca('carne', [media]))).toBe('Preñez confirmada (3,5 meses)');
    expect(limpiarAnimal({ arete: '999000000001', eventos: [media] })!.animal.eventos[0].meses).toBe(3.5);
    expect(limpiarAnimal({ arete: '999000000001', eventos: [{ ...p, meses: 3.3 }] })!.animal.eventos[0].meses).toBeUndefined();
    expect(limpiarAnimal({ arete: '999000000001', eventos: [{ ...p, meses: 9.5 }] })!.animal.eventos[0].meses).toBeUndefined();
    expect(limpiarAnimal({ arete: '999000000001', eventos: [{ ...p, meses: 9 }] })!.animal.eventos[0].meses).toBe(9);
    // Una segunda preñez sin meses no borra la fecha que dieron los meses.
    expect(prenezAbierta(vaca('carne', [p, { id: 'c', tipo: 'prenez', fecha: '2026-05-01', nota: '' }]))!.parto).toBe('2026-10-11');
    // Tras un parto o un celo, una preñez nueva sin meses ya no cuenta desde los meses viejos.
    for (const cierre of ['parto', 'celo'] as const)
      expect(prenezAbierta(vaca('carne', [p, { id: 'c', tipo: cierre, fecha: '2026-06-01', nota: '' }, { id: 'd', tipo: 'prenez', fecha: '2026-09-01', nota: '' }]))!.porMeses).toBeUndefined();
    // Decisión del dueño: una monta anotada después vuelve a mandar, también el mismo día.
    expect(prenezAbierta(vaca('carne', [p, { id: 'c', tipo: 'monta', fecha: '2026-05-01', nota: '' }]))).toMatchObject({ parto: sumarDias('2026-05-01', 283) });
    expect(prenezAbierta(vaca('carne', [p, { id: 'c', tipo: 'monta', fecha: '2026-04-02', nota: '' }]))!.porMeses).toBeUndefined();
    expect(limpiarAnimal({ arete: '999000000001', eventos: [{ ...p, meses: 12 }] })!.animal.eventos[0].meses).toBeUndefined();
  });
  it('el parto o el aborto cierran la preñez', () => {
    expect(prenezAbierta(vaca('carne', [
      { id: 'a', tipo: 'monta', fecha: '2026-01-01', nota: '' }, { id: 'b', tipo: 'parto', fecha: '2026-10-10', nota: '' }]))).toBeNull();
    expect(prenezAbierta(vaca('carne', [
      { id: 'a', tipo: 'monta', fecha: '2026-01-01', nota: '' }, { id: 'b', tipo: 'aborto', fecha: '2026-03-10', nota: '' }]))).toBeNull();
  });
  it('alerta de secado desaparece al anotar el secado', () => {
    const db: Db = { animales: { X: vaca('leche', [{ id: 'a', tipo: 'monta', fecha: '2026-01-01', nota: '' }]) } };
    expect(alertas(db, '2026-08-01').map(x => x.que)).toEqual(['Secar']);
    db.animales.X.eventos.push({ id: 'b', tipo: 'secado', fecha: '2026-08-12', nota: '' });
    expect(alertas(db, '2026-09-20').map(x => x.que)).toEqual(['Parto probable']);
  });
  it('edad legible', () => {
    expect(edad('2025-10-26', '2026-10-26')).toBe('1 año');
    expect(edad('2020-10-13', '2026-10-26')).toBe('6 años');
    expect(edad('2026-05-13', '2026-10-26')).toBe('5 meses');
  });
});

describe('lo anotado desde una fecha', () => {
  const id = (fecha: string) => new Date(fecha + 'T15:00:00').getTime().toString(36) + 'abcd';
  it('incluye solo eventos registrados desde ese día y animales dados de alta desde ese día', () => {
    const db: Db = { animales: {
      X: vaca('leche', [{ id: id('2026-10-20'), tipo: 'celo', fecha: '2026-10-20', nota: '' }, { id: id('2026-10-26'), tipo: 'monta', fecha: '2026-10-25', nota: '' }]),
      Y: { ...vaca('carne', []), arete: 'Y', creado: '2026-10-26' },
      Z: { ...vaca('carne', [{ id: id('2026-10-01'), tipo: 'celo', fecha: '2026-10-01', nota: '' }]), arete: 'Z' },
    } };
    const d = cambiosDesde(db, '2026-10-26');
    expect(Object.keys(d.animales).sort()).toEqual(['X', 'Y']);
    expect(d.animales.X.eventos.map(e => e.tipo)).toEqual(['monta']);
    expect('nombre' in d.animales.X).toBe(false); // campos vacíos fuera, para que quepa en el QR
    const otro: Db = { animales: {} };
    expect(fusionar(otro, d)).toEqual({ animales: 2, eventos: 1, descartados: 0 });
  });
  it('los ids viejos o raros no rompen nada', () => {
    expect(anotadoEl({ id: 'zz', tipo: 'celo', fecha: '2026-01-01', nota: '' })).toBe('');
  });
});

describe('importar respaldo', () => {
  it('suma animales y eventos sin borrar ni duplicar', () => {
    const db: Db = { animales: { X: { ...vaca('leche', [{ id: '1', tipo: 'celo', fecha: '2026-01-01', nota: '' }]), nombre: 'propio' } } };
    const n = fusionar(db, { animales: {
      X: { ...vaca('leche', [{ id: '1', tipo: 'celo', fecha: '2026-01-01', nota: '' }, { id: '2', tipo: 'monta', fecha: '2026-01-02', nota: '' }]), nombre: 'otro' },
      Y: { ...vaca('carne', []), arete: 'Y' } } });
    expect(n).toEqual({ animales: 1, eventos: 1, descartados: 0 });
    expect(db.animales.X.eventos).toHaveLength(2);
    expect(db.animales.X.nombre).toBe('propio');
  });
  it('rechaza archivos que no son respaldo', () => {
    expect(() => fusionar({ animales: {} }, { hola: 1 })).toThrow();
    expect(() => fusionar({ animales: {} }, { animales: { X: { arete: 'X' } } })).toThrow();
  });
});

describe('traslados', () => {
  it('cambia la finca y deja el traslado en el historial', () => {
    const a = { ...vaca('carne', []), finca: 'La Esperanza' };
    trasladar(a, 'El Roble', '2026-10-27', 'en camión');
    expect(a.finca).toBe('El Roble');
    expect(a.eventos[0]).toMatchObject({ tipo: 'traslado', desde: 'La Esperanza', hacia: 'El Roble', fecha: '2026-10-27' });
  });
  it('un traslado que llega por copia o QR mueve el animal en este teléfono', () => {
    const aqui: Db = { animales: { X: { ...vaca('carne', []), finca: 'La Esperanza' } } };
    const otro = { ...vaca('carne', []), finca: 'La Esperanza' };
    trasladar(otro, 'El Roble', '2026-10-27');
    fusionar(aqui, { animales: { X: otro } });
    expect(aqui.animales.X.finca).toBe('El Roble');
  });
  it('completa los datos vacíos con la copia, sin pisar lo ya escrito', () => {
    const aqui: Db = { animales: { X: { ...vaca('leche', []), nombre: '', raza: 'Jersey' } } };
    fusionar(aqui, { animales: { X: { ...vaca('leche', []), nombre: 'Pinta', raza: 'Holstein' } } });
    expect(aqui.animales.X).toMatchObject({ nombre: 'Pinta', raza: 'Jersey' });
  });
  it('sin traslado nuevo, respeta la finca que se cambió a mano en este teléfono', () => {
    const aqui: Db = { animales: { X: { ...vaca('carne', []), finca: 'La Esperanza' } } };
    trasladar(aqui.animales.X, 'Norte', '2026-10-01');
    aqui.animales.X.finca = 'Sur'; // corregida en "Cambiar datos del animal"
    fusionar(aqui, JSON.parse(JSON.stringify({ animales: { X: { ...aqui.animales.X, eventos: [...aqui.animales.X.eventos, { id: 'zz1', tipo: 'celo', fecha: '2026-10-20', nota: '' }] } } })));
    expect(aqui.animales.X.finca).toBe('Sur');
  });
});

describe('confirmar borrado', () => {
  it('acepta BORRAR aunque el teclado agregue puntos, espacios, minúsculas o tildes', () => {
    for (const t of ['BORRAR', 'borrar', ' Borrar. ', 'Bórrar', 'BORRAR!']) expect(diceBorrar(t)).toBe(true);
    for (const t of ['', 'borra', 'borrar todo', 'no']) expect(diceBorrar(t)).toBe(false);
  });
});

describe('reporte de traslados', () => {
  it('lista los traslados del mes y resume por ruta', () => {
    const db: Db = { animales: { X: { ...vaca('carne', []), finca: 'La Esperanza' }, Y: { ...vaca('carne', []), arete: 'Y', finca: 'La Esperanza' } } };
    trasladar(db.animales.X, 'El Roble', '2026-10-05');
    trasladar(db.animales.Y, 'El Roble', '2026-10-06');
    trasladar(db.animales.Y, 'La Esperanza', '2026-11-01');
    const r = traslados(db, '2026-10');
    expect(r.sub).toBe('2 animales trasladados');
    expect(r.secciones[0].nota).toBe('2 de La Esperanza a El Roble');
    expect(r.secciones[0].filas.map(f => f[1])).toEqual(['X', 'Y']);
  });
});

describe('pesajes de leche', () => {
  it('lee kilos con coma o punto y rechaza lo que no tiene sentido', () => {
    expect(leerKilos('12,5')).toBe(12.5);
    expect(leerKilos(' 9 ')).toBe(9);
    expect(leerKilos('')).toBeUndefined();
    expect(leerKilos('abc')).toBeNaN();
    expect(leerKilos('125')).toBeNaN(); // más de MAX_KILOS por ordeño
  });
  it('solo cuenta vacas de leche activas de la finca y marca las secas', () => {
    const db: Db = { animales: {
      V: { ...vaca('leche', [{ id: '1', tipo: 'parto', fecha: '2026-01-01', nota: '' }]), arete: 'V', finca: 'P', categoria: 'Vaca' },
      S: { ...vaca('leche', [{ id: '1', tipo: 'parto', fecha: '2025-01-01', nota: '' }, { id: '2', tipo: 'secado', fecha: '2026-08-01', nota: '' }]), arete: 'S', finca: 'P' },
      T: { ...vaca('leche', []), arete: 'T', finca: 'P', categoria: 'Ternera' },
      C: { ...vaca('carne', []), arete: 'C', finca: 'P' },
      O: { ...vaca('leche', []), arete: 'O', finca: 'Otra' },
    } };
    expect(vacasDeLeche(db, 'P').map(x => x.a.arete + (x.seca ? '(seca)' : ''))).toEqual(['S(seca)', 'V']);
  });
  it('guarda un pesaje por vaca y día, y al volver a guardar lo reemplaza', () => {
    const db: Db = { animales: { V: { ...vaca('leche', []), arete: 'V' } } };
    expect(guardarPesajes(db, '2026-10-27', [{ arete: 'V', am: 12.5, pm: 10 }])).toBe(1);
    guardarPesajes(db, '2026-10-27', [{ arete: 'V', am: 13, pm: 10 }]);
    expect(db.animales.V.eventos).toHaveLength(1);
    expect(totalPesaje(pesajeDe(db.animales.V, '2026-10-27')!)).toBe(23);
    guardarPesajes(db, '2026-10-27', [{ arete: 'V' }]); // borrar los números = quitar el pesaje
    expect(db.animales.V.eventos).toHaveLength(0);
  });
});

describe('reporte de pesajes', () => {
  it('totales por finca, promedio y cambio contra el pesaje anterior', () => {
    const db: Db = { animales: {
      A: { ...vaca('leche', []), arete: 'A', finca: 'P' },
      B: { ...vaca('leche', []), arete: 'B', finca: 'P' },
    } };
    guardarPesajes(db, '2026-10-20', [{ arete: 'A', am: 10, pm: 8 }]);
    guardarPesajes(db, '2026-10-27', [{ arete: 'A', am: 11, pm: 9 }, { arete: 'B', am: 6, pm: 4 }]);
    const r = pesajes(db, '2026-10-27');
    expect(r.sub).toBe('2 vacas pesadas');
    expect(r.secciones[0].titulo).toBe('P — 30 kg');
    expect(r.secciones[0].nota).toContain('Concentrado del día: 10 kg');
    expect(r.secciones[0].nota).not.toContain('un solo ordeño');
    guardarPesajes(db, '2026-10-28', [{ arete: 'A', am: 12 }]);
    expect(pesajes(db, '2026-10-28').secciones[0].nota).toContain('Donde se pesó un solo ordeño');
    expect(pesajes(db, '2026-10-28').secciones[0].filas[0].slice(2, 6)).toEqual(['12 kg', '—', '12 kg', '4 kg']);
    expect(r.secciones[0].filas[0]).toEqual(['A', '', '11 kg', '9 kg', '20 kg', '6,7 kg', '▲\u00a02 kg']);
    expect(r.secciones[0].filas[1][6]).toBe('—');
  });
});

describe('pesaje: aviso de números raros', () => {
  it('marca lo que da más del doble o menos de la mitad que la vez pasada', () => {
    expect(esRaro(51, 15)).toBe(true);
    expect(esRaro(6, 15)).toBe(true);
    expect(esRaro(17, 15)).toBe(false);
    expect(esRaro(12, undefined)).toBe(false); // primer pesaje: nada con qué comparar
    expect(esRaro(undefined, 15)).toBe(false); // vaca no pesada hoy
  });
});

describe('seguridad: lo que entra por copia o QR', () => {
  it('descarta eventos dañados en vez de dejar la app sin abrir', () => {
    const db: Db = { animales: {} };
    const n = fusionar(db, { animales: { X: { arete: 'X', tipo: 'leche', eventos: [
      { id: '1', tipo: 'monta' }, { id: '2', tipo: 'inventado', fecha: '2026-01-01' }, { id: '3', tipo: 'celo', fecha: '2026-01-05', nota: 'ok' }] } } });
    expect(n.descartados).toBe(2);
    expect(db.animales.X.eventos.map(e => e.id)).toEqual(['3']);
    expect(() => alertas(db)).not.toThrow();
  });
  it('rechaza aretes reservados sin tocar el objeto de datos', () => {
    const db: Db = { animales: {} };
    expect(() => fusionar(db, JSON.parse('{"animales":{"a":{"arete":"__proto__","eventos":[]}}}'))).toThrow('mal formado');
    expect(Object.getPrototypeOf(db.animales)).toBe(Object.prototype);
    expect(Object.keys(db.animales)).toEqual([]);
  });
  it('si un animal está mal, no importa nada (nunca una copia a medias)', () => {
    const db: Db = { animales: {} };
    expect(() => fusionar(db, { animales: { A: { arete: 'A', eventos: [] }, B: { arete: '', eventos: [] } } })).toThrow();
    expect(db.animales).toEqual({});
  });
  it('limpia tipos raros: textos muy largos, kilos imposibles, campos que no son texto', () => {
    const l = limpiarAnimal({ arete: ' 77 ', nombre: { malo: 1 }, tipo: 'cualquiera', notas: 'x'.repeat(5000),
      eventos: [{ id: 'p', tipo: 'pesaje', fecha: '2026-01-01', nota: '', am: 9999, pm: 10 }] })!;
    expect(l.animal.arete).toBe('77');
    expect(l.animal.nombre).toBe('');
    expect(l.animal.tipo).toBe('leche');
    expect(l.animal.notas).toHaveLength(1000);
    expect(l.animal.eventos[0]).toMatchObject({ am: undefined, pm: 10 });
  });
});

describe('revisión 2026-10-30', () => {
  const guardado = (crudo: string) => {
    const m = new Map([[KEY, crudo]]);
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) });
    return { m };
  };
  afterEach(() => vi.unstubAllGlobals());

  it('al cargar, lo que no pasa la validación queda rescatado y se avisa', () => {
    const crudo = JSON.stringify({ animales: {
      A: { arete: 'A', eventos: [{ id: '1', tipo: 'celo', fecha: '2026-01-01' }, { tipo: 'celo' }], notas: 'x'.repeat(1500) },
      B: { arete: 'B' },
    } });
    const { m } = guardado(crudo);
    const db = cargar();
    expect(Object.keys(db.animales)).toEqual(['A']);
    expect([...m.entries()].find(([k]) => k.startsWith(KEY + '.danado-'))?.[1]).toBe(crudo);
    expect(problemaAlCargar).toMatch(/datos? dañados?/);
    // No se repite en cada apertura: lo limpio ya quedó guardado.
    cargar();
    expect(problemaAlCargar).toBe('');
  });
  it('al cargar datos sanos no se rescata ni se avisa nada', () => {
    const { m } = guardado(JSON.stringify({ animales: { A: { ...vaca('leche', [{ id: '1', tipo: 'celo', fecha: '2026-01-01', nota: '' }]), arete: 'A' } } }));
    cargar();
    expect(m.size).toBe(1);
    expect(problemaAlCargar).toBe('');
  });
  it('al cargar datos ilegibles se rescatan y se avisa; el aviso no queda para la próxima carga', () => {
    const { m } = guardado('{esto no es una copia');
    expect(cargar()).toEqual({ animales: {} });
    expect([...m.entries()].find(([k]) => k.startsWith(KEY + '.danado-'))?.[1]).toBe('{esto no es una copia');
    expect(problemaAlCargar).toMatch(/No se pudieron leer los datos/);
    m.set(KEY, JSON.stringify({ animales: {} }));
    cargar();
    expect(problemaAlCargar).toBe('');
  });
  it('guardar dice si de verdad se guardó', () => {
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('lleno') } });
    expect(guardar({ animales: {} })).toBe(false);
  });
  it('un celo después de la monta anula la preñez y queda como repetición', () => {
    const a = vaca('leche', [{ id: '1', tipo: 'monta', fecha: '2026-01-01', nota: '' }, { id: '2', tipo: 'celo', fecha: '2026-01-22', nota: '' }]);
    expect(prenezAbierta(a)).toBeNull();
    expect(esRepeticion(a, a.eventos[1])).toBe(true);
    expect(textoEvento(a.eventos[1], a)).toContain('repetición');
    const b = vaca('leche', [{ id: '1', tipo: 'celo', fecha: '2026-01-01', nota: '' }, { id: '2', tipo: 'monta', fecha: '2026-01-22', nota: '' }]);
    expect(esRepeticion(b, b.eventos[0])).toBe(false);
    expect(prenezAbierta(b)).not.toBeNull();
  });
  it('un macho nunca tiene fecha de parto', () => {
    expect(prenezAbierta({ ...vaca('carne', [{ id: '1', tipo: 'monta', fecha: '2026-01-01', nota: '' }]), sexo: 'M' })).toBeNull();
  });
});

describe('ejemplo y reportes', () => {
  const hoyEj = '2026-06-15', db = datosDeEjemplo(hoyEj);
  it('el ejemplo pasa la validación y muestra avisos', () => {
    for (const a of Object.values(db.animales)) expect(limpiarAnimal(a)?.descartados).toBe(0);
    expect(alertas(db, hoyEj).length).toBeGreaterThan(0);
  });
  it('inventario separa por finca y no cuenta las salidas', () => {
    const d: Db = JSON.parse(JSON.stringify(db));
    d.animales['CR-002-1118'].eventos.push({ id: 'x1', tipo: 'retiro', fecha: hoyEj, nota: '', motivo: 'Venta' });
    const r = inventario(d);
    expect(r.secciones.map(s => s.titulo).join()).toContain('El Roble');
    expect(r.secciones.flatMap(s => s.filas).flat().join()).not.toContain('CR-002-1118');
    expect(salidas(d, hoyEj.slice(0, 7)).secciones.flatMap(s => s.filas).flat().join()).toContain('CR-002-1118');
  });
  it('partos no incluye a la vaca que repitió celo ni a los machos', () => {
    const filas = partos(db).secciones.flatMap(s => s.filas).flat().join();
    expect(filas).toContain('CR-001-4521');
    expect(filas).not.toContain('CR-001-4547');
  });
  it('la ficha muestra el celo como repetición', () => {
    const filas = ficha(db.animales['CR-001-4547']).secciones.flatMap(s => s.filas).flat().join();
    expect(filas).toContain('repetición');
  });
});

describe('juntar un arete provisional con el registrado', () => {
  it('el registrado se queda con el historial y los datos que le faltaban, sin pisar lo suyo', () => {
    const db: Db = { animales: {
      'PEND-Mora': { ...vaca('leche', [{ id: 'p1', tipo: 'pesaje', fecha: '2026-10-01', nota: '', am: 8 }, { id: 'c1', tipo: 'celo', fecha: '2026-09-01', nota: '' }]), arete: 'PEND-Mora', nombre: 'Mora', raza: 'Jersey', finca: 'Norte' },
      '188000000001': { ...vaca('leche', [{ id: 'c1', tipo: 'celo', fecha: '2026-09-01', nota: '' }]), arete: '188000000001', finca: 'Sur', categoria: 'Ternera' },
    } };
    juntar(db, 'PEND-Mora', '188000000001');
    expect(Object.keys(db.animales)).toEqual(['188000000001']);
    expect(db.animales['188000000001']).toMatchObject({ nombre: 'Mora', raza: 'Jersey', finca: 'Sur', categoria: 'Ternera' });
    expect(db.animales['188000000001'].eventos.map(e => e.id).sort()).toEqual(['c1', 'p1']);
  });
});

describe('aretes en los reportes', () => {
  it('muestran los últimos 4 dígitos y el nombre en columnas aparte, o el arete completo si otro termina igual', () => {
    const monta = [{ id: 'm1', tipo: 'monta' as const, fecha: '2026-06-01', nota: '' }];
    const db: Db = { animales: {
      '188002916933': { ...vaca('leche', monta), arete: '188002916933', nombre: 'La 20' },
      '188000000001': { ...vaca('leche', monta), arete: '188000000001' },
      '188999990001': { ...vaca('leche', monta), arete: '188999990001' },
      'PEND-Mora': { ...vaca('leche', monta), arete: 'PEND-Mora', nombre: 'Mora' },
    } };
    const filas = partos(db).secciones.flatMap(s => s.filas).map(f => f.slice(0, 2).join('|'));
    expect(filas).toContain('6933|La 20');
    expect(filas).toContain('188000000001|');
    expect(filas).toContain('188999990001|');
    expect(filas).toContain('sin arete|Mora');
  });
});

describe('concentrado sugerido', () => {
  it('redondea por vaca y el total del día es la suma de lo que se reparte', () => {
    expect(concentrado(10.5)).toBe(3.5);
    expect(concentrado(11)).toBe(3.7);
    const db: Db = { animales: {
      A: { ...vaca('leche', []), arete: 'A', finca: 'P' },
      B: { ...vaca('leche', []), arete: 'B', finca: 'P' },
    } };
    guardarPesajes(db, '2026-10-27', [{ arete: 'A', am: 7, pm: 3.5 }, { arete: 'B', am: 6.5, pm: 4.5 }]); // 3,5 + 3,7 = 7,2 (y no 21,5 ÷ 3 = 7,17)
    expect(pesajes(db, '2026-10-27').secciones[0].nota).toContain('Concentrado del día: 7,2 kg');
  });
  it('el total del día suma lo de cada vaca (no total de leche ÷ 3)', () => {
    const db: Db = { animales: Object.fromEntries(['A', 'B', 'C'].map(k => [k, { ...vaca('leche', []), arete: k, finca: 'P' }])) };
    guardarPesajes(db, '2026-10-27', ['A', 'B', 'C'].map(arete => ({ arete, am: 1 }))); // 0,3 × 3 = 0,9; 3 ÷ 3 daría 1
    expect(pesajes(db, '2026-10-27').secciones[0].nota).toContain('Concentrado del día: 0,9 kg');
  });
  it('una vaca con solo el ordeño de la tarde: «—» en la mañana y aviso de un solo ordeño', () => {
    const db: Db = { animales: { A: { ...vaca('leche', []), arete: 'A', finca: 'P' } } };
    guardarPesajes(db, '2026-09-11', [{ arete: 'A', pm: 6 }]);
    const r = pesajes(db, '2026-09-11').secciones[0];
    expect(r.filas[0].slice(2, 6)).toEqual(['—', '6 kg', '6 kg', '2 kg']);
    expect(r.nota).toContain('un solo ordeño');
  });
});

describe('avisos de 30 días', () => {
  it('cada tipo con su clase; atrasado solo si ya pasó la fecha', () => {
    expect(claseAviso('Secar', 3)).toBe('aviso secar');
    expect(claseAviso('Parto probable', 0)).toBe('aviso parto');
    expect(claseAviso('Parto probable', -1)).toBe('aviso parto atrasado');
    expect(claseAviso('Vacuna', 5)).toBe('aviso'); // un tipo nuevo no se pinta como parto
    expect(textoAviso('Secar', -2)).toBe('secado atrasado 2 días');
    expect(textoAviso('Parto probable', 1)).toBe('parto en 1 día');
    expect(claseAviso('Secar', -1)).toBe('aviso secar atrasado');
    expect(claseAviso('Vacuna', -1)).toBe('aviso atrasado');
    expect(textoAviso('Vacuna', 5)).toBe('vacuna en 5 días'); // un tipo nuevo no dice «parto»
    expect(textoAviso('Vacuna', -1)).toBe('vacuna atrasado 1 día');
  });
});

describe('configuración de días (en cada teléfono)', () => {
  const guardado: Record<string, string> = {};
  const tel = { getItem: (k: string) => guardado[k] ?? null, setItem: (k: string, v: string) => { guardado[k] = v }, removeItem: (k: string) => { delete guardado[k] } };
  afterEach(() => { vi.unstubAllGlobals(); for (const k in guardado) delete guardado[k] });
  it('cambia parto, secado y la ventana de avisos; ignora valores fuera de límite', async () => {
    vi.stubGlobal('localStorage', tel);
    const { ajustes, guardarAjustes, ajustesDeSiempre } = await import('./ajustes');
    const v = vaca('leche', [{ id: 'a', tipo: 'monta', fecha: '2026-01-01', nota: '' }]);
    expect(guardarAjustes({ gestacion: 280, secado: 45, avisos: 10 })).toBe(true);
    expect(prenezAbierta(v)).toEqual({ parto: sumarDias('2026-01-01', 280), secado: sumarDias('2026-01-01', 280 - 45) });
    expect(alertas({ animales: { X: v } }, sumarDias('2026-01-01', 280 - 45 - 11)).length).toBe(0); // a 11 días: fuera de 10
    expect(alertas({ animales: { X: v } }, sumarDias('2026-01-01', 280 - 45 - 10)).length).toBe(1);
    guardado['ganado.v1.ajustes'] = JSON.stringify({ gestacion: 999, secado: 'x', avisos: 15 });
    expect(ajustes()).toEqual({ gestacion: 283, secado: 60, avisos: 15 });
    ajustesDeSiempre();
    expect(ajustes()).toEqual({ avisos: 30, secado: 60, gestacion: 283 });
  });
  it('volver todo a como venía solo toca los días y la letra', async () => {
    vi.stubGlobal('localStorage', tel);
    const { volverTodo, guardarAjustes, deSiempre } = await import('./ajustes');
    guardado[KEY] = '{"animales":{}}'; guardado['ganado.v1.respaldo'] = '2026-12-01'; guardado['ganado.v1.letra'] = '1';
    guardarAjustes({ secado: 45 });
    expect(volverTodo()).toBe(true);
    expect(guardado).toEqual({ [KEY]: '{"animales":{}}', 'ganado.v1.respaldo': '2026-12-01', 'ganado.v1.letra': '0' });
    expect(deSiempre()).toBe('30, 60 y 283');
  });
});
