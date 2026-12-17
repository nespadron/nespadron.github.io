// DATOS: inventario de DEMOSTRACIÓN
// ------------------------------------------------------------------
// Regla del proyecto: que un lugar esté libre o vendido lo dicen los datos,
// nunca el color con que se pinta. Aquí se simula lo que en un caso real
// contestaría el sistema de boletos del recinto.
//
// TODO lo de este archivo es sintético: precios, vendidos y apartados son
// inventados y siempre salen igual (dependen del ID, no del azar).

export const ESTADOS = {
  disponible: { nombre: 'Disponible', color: '#5cc8ff' },
  apartado: { nombre: 'Apartado', color: '#ffb020' },
  vendido: { nombre: 'Vendido', color: '#7a5cc4' },
};

// Precio de demostración por nivel; las cabeceras (norte y sur) cuestan menos.
const PRECIO = { BAJA: 380, PLATEA: 520, ALTA: 240, PALCO: 9500, VIP: 1450 };
const DESCUENTO_CABECERA = 0.7;

// Convierte un texto en un número entre 0 y 1, siempre el mismo para el mismo texto.
function semilla(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 100000) / 100000;
}

export function consultar(lugar) {
  const cabecera = lugar.zona === 'NORTE' || lugar.zona === 'SUR';
  const precio = Math.round(((lugar.vip ? PRECIO.VIP : PRECIO[lugar.nivel]) * (cabecera && lugar.tipo !== 'palco' ? DESCUENTO_CABECERA : 1)) / 10) * 10;
  // Cada sección tiene su propio nivel de ocupación, para que se vean manchones y no ruido parejo.
  const ocupacion = 0.2 + 0.35 * semilla(`sec-${lugar.nivel}-${lugar.seccion}`);
  const r = semilla(lugar.id);
  const estado = r < ocupacion ? 'vendido' : r < ocupacion + 0.07 ? 'apartado' : 'disponible';
  return { estado, precio, unidad: lugar.tipo === 'palco' ? 'por evento' : 'por lugar' };
}

export const pesos = (n) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n);
