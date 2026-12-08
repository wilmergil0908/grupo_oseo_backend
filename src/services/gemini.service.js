const { GoogleGenAI } = require('@google/genai');
require('dotenv').config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Lista de modelos en orden de prioridad (si uno da 503/404, pasa al siguiente)
const MODELOS_FALLBACK = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3-flash'
];

// Motor de contingencia local por si falla la API externa o el internet
const analisisLocalContingencia = ({ paciente, tratamiento, mensaje }) => {
  const texto = mensaje.toLowerCase();

  const palabrasUrgentes = [
    'dolor fuerte', 'fuertísimo', 'fuertisimo', 'vómito', 'vomito', 'vomitar',
    'sangrado', 'alergia', 'hinchazón', 'hinchazon', 'fiebre', 'mareo',
    'estómago', 'estomago', 'desmayo', 'ahogo', 'urgente'
  ];
  const palabrasDelivery = [
    'acaba', 'acabó', 'acabo', 'otra caja', 'enviar', 'delivery',
    'reponer', 'reposición', 'reposicion', 'comprar', 'pedir más', 'pedir mas'
  ];
  const palabrasNoToma = [
    'no me la tomé', 'no me la tome', 'no tomé', 'no tome', 'olvidé', 'olvide',
    'suspendí', 'suspendi', 'dejé de tomar', 'deje de tomar'
  ];
  const palabrasSiToma = [
    'ya me tomé', 'ya me tome', 'me tomé', 'me tome', 'tomé mi', 'tome mi',
    'cumplí', 'cumpli', 'pastilla', 'tableta', 'dosis'
  ];

  const esUrgente = palabrasUrgentes.some((p) => texto.includes(p));
  const solicitaDelivery = palabrasDelivery.some((p) => texto.includes(p));
  const noCumplio = palabrasNoToma.some((p) => texto.includes(p));
  const siCumplio = !noCumplio && palabrasSiToma.some((p) => texto.includes(p));

  let cumplio_toma = null;
  if (siCumplio) cumplio_toma = 1;
  if (noCumplio) cumplio_toma = 0;

  if (esUrgente) {
    return {
      respuesta_bot: `Hola ${paciente.nombre_completo}, gracias por avisarnos de inmediato. Hemos generado una alerta urgente para tu médico tratante por los síntomas que reportas con ${tratamiento.medicamento}. Por favor, mantente atento a su contacto.`,
      cumplio_toma,
      nivel_alerta: 'urgente',
      solicita_delivery: solicitaDelivery
    };
  }

  if (solicitaDelivery) {
    return {
      respuesta_bot: `Hola ${paciente.nombre_completo}, hemos registrado tu solicitud de reposición para ${tratamiento.medicamento}. El equipo de farmacia de Grupo OSEO coordinará tu despacho a la brevedad.`,
      cumplio_toma,
      nivel_alerta: 'normal',
      solicita_delivery: true
    };
  }

  if (noCumplio) {
    return {
      respuesta_bot: `Gracias por informarnos, ${paciente.nombre_completo}. Hemos dejado una nota de seguimiento para tu médico respecto a tu toma de ${tratamiento.medicamento} (recuerda la indicación: ${tratamiento.dosis}).`,
      cumplio_toma: 0,
      nivel_alerta: 'seguimiento',
      solicita_delivery: false
    };
  }

  return {
    respuesta_bot: `¡Excelente, ${paciente.nombre_completo}! Registramos tu reporte de seguimiento con ${tratamiento.medicamento}. Sigue las indicaciones de tu médico (${tratamiento.dosis} cada ${tratamiento.frecuencia_horas} horas) y avísanos ante cualquier novedad.`,
    cumplio_toma,
    nivel_alerta: 'normal',
    solicita_delivery: false
  };
};

const analizarMensajePaciente = async ({ paciente, tratamiento, mensaje }) => {
  const instruccionesSistema = `
Eres el asistente virtual de seguimiento clínico ambulatorio de Grupo OSEO (clínica traumatológica y ortopédica en Caracas).
Tu tarea es responder al paciente con empatía, brevedad y claridad, y clasificar clínicamente su mensaje.

REGLAS CLÍNICAS ESTRICTAS:
- Nunca diagnostiques ni recetes medicamentos nuevos ni cambies dosis; solo recuerda las indicaciones prescritas por su médico.
- Si el paciente reporta efectos secundarios fuertes (dolor agudo, vómitos, sangrado, reacción alérgica, malestar gástrico severo, inflamación grave o fiebre alta), clasifica nivel_alerta como "urgente" e indícale que su médico especialista ha sido notificado.
- Si reporta dudas sobre la dosis, retrasos en la toma o molestias leves, clasifica nivel_alerta como "seguimiento".
- Si confirma que tomó el medicamento sin inconvenientes o hace una consulta general sin riesgo, clasifica nivel_alerta como "normal".
- Si pide reponer, comprar o que le envíen más medicamento, marca solicita_delivery como true.

Devuelve ÚNICAMENTE un objeto JSON válido con esta estructura exacta:
{
  "respuesta_bot": "Mensaje breve, cálido y claro dirigido al paciente",
  "cumplio_toma": 1,
  "nivel_alerta": "normal",
  "solicita_delivery": false
}
`;

  const promptUsuario = `
Datos del paciente:
- Nombre: ${paciente.nombre_completo}
- Edad: ${paciente.edad || 'No especificada'}

Tratamiento activo:
- Medicamento: ${tratamiento.medicamento}
- Dosis: ${tratamiento.dosis}
- Frecuencia: cada ${tratamiento.frecuencia_horas} horas
- Notas médicas: ${tratamiento.notas_medicas || 'Ninguna'}

Mensaje del paciente:
"${mensaje}"
`;

  for (const modelo of MODELOS_FALLBACK) {
    try {
      const response = await ai.models.generateContent({
        model: modelo,
        contents: promptUsuario,
        config: {
          systemInstruction: instruccionesSistema,
          responseMimeType: 'application/json',
          temperature: 0.2
        }
      });

      const textoLimpio = response.text.replace(/```json|```/g, '').trim();
      console.log(`[IA] Análisis completado con éxito usando: ${modelo}`);
      return JSON.parse(textoLimpio);
    } catch (error) {
      console.warn(`[IA] Falló ${modelo}: ${error.message}. Probando respaldo...`);
    }
  }

  console.warn('[IA] Todos los modelos remotos no están disponibles. Usando motor local de contingencia.');
  return analisisLocalContingencia({ paciente, tratamiento, mensaje });
};

module.exports = { analizarMensajePaciente };
