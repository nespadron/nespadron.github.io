// Con url y llave pública de Supabase queda en vivo. Sin ellas y con `pide`, la cita se pide por WhatsApp (así está hoy). Sin `pide`, corre la demostración.
// Falta el WhatsApp de Berna (10 números) en pide.whatsapp: mientras esté vacío, WhatsApp pregunta a quién mandarlo.
window.CITAS = { negocio: 'berna', url: '', llave: '', pregunta: '¿Qué te haces?',
  pide: { nombre: 'Berna', whatsapp: '', articulo: 'un', servicios: ['Corte','Corte y barba','Arreglo de barba','Corte de niño'], ratos: ['En la mañana','En la tarde','Después de las 6'] },
  demo: { nombre: 'Berna', whatsapp: '', antes: 60, dias: [1,2,3,4,5,6], bloques: [['10:00','14:00'],['15:00','20:00']],
    servicios: [{nombre:'Corte',minutos:40,precio:200},{nombre:'Corte y barba',minutos:60,precio:300},{nombre:'Barba',minutos:20,precio:130},{nombre:'Corte de niño',minutos:40,precio:150}],
    nombres: ['Karla','Luis','Emiliano','Toño','Ramiro','Diego','Sebas','Óscar'],
    ocupadas: [[['10:00',0],['11:20',1],['12:40',0],['16:00',0],['18:20',2],['19:00',1]],[['10:40',3],['12:00',0],['15:00',1],['17:00',0]],[['10:00',1],['13:00',2],['15:40',0],['16:20',0],['18:00',1]]] } };
