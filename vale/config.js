// Con url y llave pública de Supabase queda en vivo. Sin ellas y con `pide`, la cita se pide por WhatsApp (así está hoy). Sin `pide`, corre la demostración.
window.CITAS = { negocio: 'vale', url: '', llave: '', pregunta: '¿Qué cita necesitas?',
  consentimiento: 'Lo que te duele se platica en consulta, no aquí.',
  pide: { nombre: 'Valeria', whatsapp: '3324933064', articulo: 'una', servicios: ['Primera cita','Cita de seguimiento'], ratos: ['En la mañana','En la tarde','Después de las 6'], nota: '¿En qué colonia estás? (si no quieres, déjalo vacío)', antesNota: 'Estoy en ' },
  extra: 'Te mando mi dirección por aquí',
  demo: { nombre: 'Valeria', whatsapp: '3324933064', antes: 180, paso: 30, dias: [1,2,3,4,5], bloques: [['09:00','14:00'],['16:00','19:00']],
    servicios: [{nombre:'Primera cita',minutos:60,colchon:30,precio:null},{nombre:'Cita de seguimiento',minutos:60,colchon:30,precio:null}],
    nombres: ['Ana','Roberto','Lupita','Jorge','Mariana','Don Chuy'],
    ocupadas: [[['09:00',1],['16:00',1]],[['11:00',1],['17:30',0]],[['10:30',0],['12:00',1]]] } };
