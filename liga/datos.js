// ============================================================
//  DATOS DE LA LIGA — lo único que se edita cada semana.
//  Agrega la jornada nueva al final de JORNADAS y listo:
//  la tabla, el goleo, las tarjetas y los castigados se calculan solos.
// ============================================================
const LIGA = {
  nombre: "Liga de los Jueves",
  temporada: "Otoño 2026",
  puntos: { victoria: 3, empate: 1, derrota: 0 }
};

const EQUIPOS = {
  MIL: { nombre: "Millonarios LP",         logo: "millonarios.jpg", color: "#c9a25a" },
  LEN: { nombre: "Leñeros",                logo: "leneros.jpg", color: "#3f9a3a" },
  BAC: { nombre: "Bacachondos",            logo: "bacachondos.jpg", color: "#c0502a" },
  LQN: { nombre: "Lo Que Nos Convenga FC", logo: "lqnc.jpg", color: "#f0be1e" },
  REF: { nombre: "Reffinos",               logo: "reffinos.jpg", color: "#d64545" }
};

// Jugadores inventados para el portafolio. Marcadores y equipos, los de la liga.
// goles: [equipo, "#dorsal Nombre", cantidad]
// amarillas / rojas: [equipo, "#dorsal Nombre"]
const JORNADAS = [
  { num: "1", fecha: "2026-10-22", descansa: "BAC", partidos: [
    { cancha: 1, local: "MIL", visita: "REF", gl: 3, gv: 0,
      goles: [], amarillas: [["MIL", "Tadeo Rivas"]], rojas: [] },
    { cancha: 2, local: "LEN", visita: "LQN", gl: 4, gv: 1,
      goles: [],
      amarillas: [["LEN", "Bruno Casillas"], ["LEN", "Iker Solano"], ["LEN", "Mateo Arce"]],
      rojas: [["LEN", "Mateo Arce"]] }
  ]},
  { num: "2", fecha: "2026-10-29", descansa: "LQN", partidos: [
    { cancha: 1, local: "BAC", visita: "MIL", gl: 1, gv: 1,
      goles: [["BAC", "#11 Nicolás Vega", 1], ["MIL", "#2 Emilio Duarte", 1]],
      amarillas: [["BAC", "#7 Gael Montes"], ["BAC", "#99 Leo Barrera"], ["BAC", "#30 Santino Cruz"], ["BAC", "#26 Dante Ochoa"], ["BAC", "#1 Joel Serrano"]],
      rojas: [["BAC", "#22 Ciro Navarro"], ["MIL", "#33 Aarón Luna"]] },
    { cancha: 2, local: "REF", visita: "LEN", gl: 0, gv: 1,
      goles: [["LEN", "#69 Omar Peña", 1]],
      amarillas: [["REF", "#12 Saúl Medina"], ["LEN", "#69 Omar Peña"], ["LEN", "#7 Ian Robles"]], rojas: [] }
  ]},
  // Jornadas 3 y 4: sin imagen. Los marcadores salen de restar las jornadas 1, 2 y 5
  // a la tabla oficial de la J5 (cuadran los 5 equipos). Qué partido fue en qué jornada
  // y quién fue local no se sabe: se acomodaron siguiendo el rol de descansos (sinDetalle).
  { num: "3", fecha: "2026-11-05", descansa: "REF", sinDetalle: true, partidos: [
    { cancha: 1, local: "MIL", visita: "LEN", gl: 3, gv: 1, goles: [], amarillas: [], rojas: [] },
    { cancha: 2, local: "BAC", visita: "LQN", gl: 2, gv: 1, goles: [], amarillas: [], rojas: [] }
  ]},
  { num: "4", fecha: "2026-11-12", descansa: "MIL", sinDetalle: true, partidos: [
    { cancha: 1, local: "LEN", visita: "BAC", gl: 6, gv: 2, goles: [], amarillas: [], rojas: [] },
    { cancha: 2, local: "LQN", visita: "REF", gl: 10, gv: 2, goles: [], amarillas: [], rojas: [] }
  ]},
  { num: "5", fecha: "2026-11-19", descansa: "LEN", partidos: [
    { cancha: 1, local: "BAC", visita: "REF", gl: 2, gv: 0,
      goles: [["BAC", "#11 Nicolás Vega", 1], ["BAC", "#27 Hugo Tapia", 1]],
      amarillas: [["BAC", "#22 Eric Salas"], ["BAC", "#19 Noé Campos"]],
      rojas: [["BAC", "#30 Santino Cruz"]] },
    { cancha: 2, local: "MIL", visita: "LQN", gl: 6, gv: 4,
      goles: [["MIL", "#10 Abril Soto", 1], ["MIL", "#7 Renata Gil", 1], ["MIL", "#8 Teo Márquez", 4],
              ["LQN", "#18 Elías Franco", 1], ["LQN", "#92 Rubén Lara", 2], ["LQN", "#22 Pablo Nieto", 1]],
      amarillas: [], rojas: [] }
  ]}
];
