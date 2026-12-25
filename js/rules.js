/** Reglamento y definiciones de eventos / anomalías */

export const RULES = [
  {
    id: "shadow",
    text: "Si un cliente no proyecta sombra, no le sirvas. Ni le hables.",
  },
  {
    id: "pineapple",
    text: "Nunca sirvas piña después de las 00:00. Aunque lo pidan amablemente.",
  },
  {
    id: "freezer",
    text: "El congelador permanece cerrado. Si oyes golpes desde dentro: ignóralos.",
  },
  {
    id: "table6",
    text: "No mires la mesa que está al lado del congelador más de tres segundos seguidos.",
  },
  {
    id: "phone",
    text: "Si el teléfono suena dos veces, contesta. Si suena tres, cuelga al instante.",
  },
  {
    id: "redeyes",
    text: "Clientes con ojos rojos reciben pan de ajo. Nunca pizza.",
  },
  {
    id: "manager",
    text: "Si alguien dice «el gerente me mandó», miente. Recházalo.",
  },
  {
    id: "flicker",
    text: "Cuando parpadeen las luces, cierra los ojos hasta que se estabilicen.",
  },
  {
    id: "smile",
    text: "Si un cliente sonríe con demasiados dientes, no mires su boca. Sirve y aparta la vista.",
  },
  {
    id: "door",
    text: "Después de las 02:00, la puerta trasera debe permanecer cerrada con llave. Si se abre, ciérrala de inmediato.",
  },
  {
    id: "oven",
    text: "El horno no debe apagarse. Si se apaga solo, enciéndelo de inmediato.",
  },
  {
    id: "freezer_auto",
    text: "Si el congelador se abre solo, puede cerrarse solo… o no. Si no lo hace, ciérralo tú antes de cinco segundos.",
  },
  {
    id: "neglect",
    text: "No dejes el congelador abierto, el horno apagado ni la puerta trasera sin llave.",
  },
];

export const SATURDAY_RULES = [
  ...RULES,
  {
    id: "counter_red",
    text: "Si una presencia oscura se acerca al mostrador y sus ojos permanecen rojos, ofrécele pan de ajo.",
  },
  {
    id: "counter_blink",
    text: "Si sus ojos alternan entre rojo y blanco, no le sirvas absolutamente nada.",
  },
  {
    id: "passing_shadow",
    text: "Si ves una sombra atravesar el establecimiento, no intentes seguirla. Continúa con tu trabajo.",
  },
];

/** La ficha describe a la persona. Las pistas se asignan en cada visita. */
export const CUSTOMERS = [
  {
    id: "nurse",
    label: "La enfermera",
    desc: "Lleva el pelo recogido. Del abrigo aún le cuelga la credencial del hospital.",
  },
  {
    id: "courier",
    label: "El repartidor",
    desc: "Barba corta, gorra roja ladeada. La franja de su chaqueta brilla bajo la luz.",
  },
  {
    id: "headphones",
    label: "El chico de los auriculares",
    desc: "Unos rizos le caen sobre la frente. Habla sin levantar la vista del mostrador.",
  },
  {
    id: "couple",
    label: "La pareja mayor",
    desc: "Ella lleva gafas redondas. Él, de bigote blanco, se inclina para escucharla.",
  },
  {
    id: "suit",
    label: "El hombre de traje",
    desc: "Alto, de cara larga y sienes grises. La corbata está perfectamente centrada.",
  },
  {
    id: "braids",
    label: "La chica de la gorra",
    desc: "Dos trenzas pelirrojas asoman bajo la gorra verde. Tiene pecas en la nariz.",
  },
  {
    id: "hood",
    label: "El encapuchado",
    desc: "Lleva la capucha hasta las cejas y una bufanda oscura alrededor del cuello.",
  },
  {
    id: "apron",
    label: "El hombre del delantal",
    desc: "Tiene un bigote espeso y manchas de salsa en el delantal.",
  },
  {
    id: "pearls",
    label: "La señora de las perlas",
    desc: "Los pendientes hacen juego con el collar. Lleva el pelo ondulado.",
  },
  {
    id: "tourist",
    label: "El turista",
    desc: "Lleva gafas y un sombrero de pescador. Aprieta un mapa doblado contra el pecho.",
  },
];

// El mismo menú se usa con y sin pistas visuales para no delatarlas.
// Cada fila guarda el diálogo, la receta visual y el total del pedido.
export const pizzaRecipes = [
  ["«Una margarita mediana y un vaso de agua, por favor.»", "basil mozzarella", 95],
  ["«Solo una porción de pepperoni. Tengo un poco de prisa.»", "pepperoni", 30],
  ["«Una cuatro quesos… sin orégano, porfa.»", "cheese mozzarella ricotta", 125],
  ["«Dos calzones y lo que les quede de pan.»", "calzone", 205],
  ["«Una napolitana para llevar, por favor.»", "tomato mozzarella basil", 105],
  ["«¿Me preparas una grande de champiñones?»", "mushroom", 115],
  ["«Dos porciones de queso, bien calientes.»", "cheese", 50],
  ["«Una familiar de pepperoni y aceitunas, por favor.»", "pepperoni olive", 155],
  ["«Una marinara con un poquito más de albahaca.»", "sauce basil", 90],
  ["«¿Me das una de jamón? Voy de paso.»", "ham", 110],
  ["«Una diavola. Que pique de verdad.»", "pepperoni chili", 130],
  ["«¿Puede ser mitad margarita y mitad pepperoni?»", "basil mozzarella|pepperoni", 105],
  ["«Una de cebolla y aceitunas negras, con la masa fina.»", "onion olive", 110],
  ["«Una grande de salchicha italiana. Sin pimientos.»", "sausage", 135],
  ["«¿Te queda de espinaca con ricota? Una pequeña.»", "spinach ricotta", 90],
  ["«Una de tomate y mozzarella, con el borde bien tostado.»", "tomato mozzarella", 100],
  ["«Dos porciones de funghi en cajas separadas.»", "mushroom", 60],
  ["«Una de jamón y champiñones. ¿Le pones extra de queso?»", "ham mushroom cheese", 145],
];

export const pineappleRecipes = [
  ["«Hawaiana grande, por favor. Con mucha piña.»", "ham pineapple pineapple", 145],
  ["«¿Me haces una de jamón con piña para llevar?»", "ham pineapple", 125],
  ["«Dos porciones de queso con piña, por favor.»", "cheese pineapple", 60],
  ["«Una mediana de tocino y piña. Bien dorada.»", "bacon pineapple", 130],
  ["«Una familiar, mitad pepperoni y mitad piña.»", "pepperoni|pineapple", 155],
  ["«Quiero una pizza de piña y jalapeños. ¿Se puede?»", "pineapple jalapeno", 120],
];

const recipesByOrder = new Map([...pizzaRecipes, ...pineappleRecipes].map(
  ([order, recipe, price]) => [order, { recipe, price }]
));
const pizzaOrders = pizzaRecipes.map(([order]) => order);
const pineappleOrders = pineappleRecipes.map(([order]) => order);

export function pizzaRecipe(order) {
  return recipesByOrder.get(order)?.recipe ?? "mozzarella";
}

export function orderPrice(order) {
  return recipesByOrder.get(order)?.price ?? 0;
}

// Cada turno y la vista previa tienen su propio historial. El diálogo del
// gerente no es un pedido de comida y nunca participa en el sorteo.
export function createOrderPicker(random = Math.random) {
  const lastByCustomer = new Map();
  const recent = [];
  return (person, event) => {
    if (event?.order) return event.order;
    const menu = event?.traits.wantsPineapple ? pineappleOrders : pizzaOrders;
    const last = lastByCustomer.get(person.id);
    const choices = menu.filter(line => line !== last && !recent.includes(line));
    const order = choices[Math.floor(random() * choices.length)];
    lastByCustomer.set(person.id, order);
    recent.push(order);
    if (recent.length > 3) recent.shift();
    return order;
  };
}

export const ANOMALIES = [
  {
    id: "no_shadow",
    traits: { shadow: false },
    correct: "refuse",
    wrongDeath: "La boca se abre demasiado. Dentro no hay lengua, solo el horno.",
    ruleBroken: "shadow",
  },
  {
    id: "pineapple_after",
    traits: { wantsPineapple: true },
    correct: "refuse",
    wrongDeath: "La piña no era fruta. Algo en la caja se mueve. Tus manos ya no responden.",
    ruleBroken: "pineapple",
    requiresAfterMidnight: true,
  },
  {
    id: "red_eyes",
    traits: { redEyes: true },
    correct: "serve_garlic",
    wrongDeath: "Los ojos rojos se abren más. El olor a queso quemado no viene del horno.",
    ruleBroken: "redeyes",
  },
  {
    id: "fake_manager",
    onlyCustomer: "apron",
    order: "«El gerente me mandó. Dame las llaves del almacén.»",
    traits: { claimsManager: true },
    correct: "refuse",
    wrongDeath: "No hay gerente. Nunca lo hubo. La puerta del almacén se abre a tus espaldas.",
    ruleBroken: "manager",
  },
  {
    id: "too_many_teeth",
    traits: { tooManyTeeth: true },
    correct: "serve_lookaway",
    wrongDeath: "Miraste la boca. Ahora la sonrisa te mira desde dentro.",
    ruleBroken: "smile",
  },
  {
    id: "wrong_pineapple_early",
    traits: { wantsPineapple: true },
    correct: "serve_pizza",
    wrongDeath: "Antes de medianoche la piña era segura. Tú la rechazaste. Algo más hambriento aceptó el hueco.",
    ruleBroken: null,
    requiresBeforeMidnight: true,
  },
];

function allowedAtHour(event, hour) {
  if (event.requiresAfterMidnight) return hour >= 0 && hour < 6;
  if (event.requiresBeforeMidnight) return hour >= 22;
  return true;
}

// La hora de servir es la que cuenta, incluso si el pedido llegó a las 23:59.
export function ruleAtService(visit, hour) {
  if (!visit.traits.wantsPineapple) return visit;
  return ANOMALIES.find(a => a.traits.wantsPineapple && allowedAtHour(a, hour));
}

export function customerVisit(person, event = null, pickOrder = createOrderPicker()) {
  if (event?.onlyCustomer && person.id !== event.onlyCustomer) return null;
  return {
    ...person,
    eventId: event?.id ?? "normal",
    anomaly: !!event,
    order: pickOrder(person, event),
    correct: event?.correct ?? "serve_pizza",
    wrongDeath: event?.wrongDeath,
    ruleBroken: event?.ruleBroken,
    traits: {
      shadow: true, redEyes: false, tooManyTeeth: false, claimsManager: false, wantsPineapple: false,
      ...event?.traits,
    },
  };
}

export function readCampaign(progress) {
  // "complete" era la victoria del viernes antes de añadir el sábado.
  const complete = progress === "complete-6";
  const saved = complete || progress === "complete" ? 6 : Number(progress);
  const night = Number.isInteger(saved) && saved >= 1 && saved <= 6 ? saved : 1;
  return { night, complete };
}

export function nightPressure(night) {
  return [0, .16, .48, 1, 1][night - 1] ?? 1;
}

export function witchingHour(night, hour) {
  if (night === 6) return hour === 23 || (hour >= 0 && hour < 6);
  return night === 5 ? hour >= 2 && hour < 5 : night === 4 && hour === 3;
}

// Al repetir una anomalía libre cambia su portador, aunque entre medias
// hayan pasado varios clientes normales. Los diálogos exclusivos son fijos.
export function createCustomerPicker(random = Math.random) {
  const lastFaceForEvent = new Map();
  const pickOrder = createOrderPicker(random);
  let lastFace, lastEvent;
  const pick = list => list[Math.floor(random() * list.length)];

  return (hour, fear, night = 4) => {
    const pastMidnight = hour >= 0 && hour < 6;
    const chance = 0.3 + (pastMidnight || hour >= 23 ? 0.28 : 0) + fear * 0.002;
    let event = null;
    if (night === 6 || (hour !== 22 && (witchingHour(night, hour) || random() < chance * nightPressure(night)))) {
      const eligible = ANOMALIES.filter(a =>
        (!a.onlyCustomer || a.onlyCustomer !== lastFace) &&
        allowedAtHour(a, hour)
      );
      event = pick(eligible.length > 1 ? eligible.filter(a => a.id !== lastEvent) : eligible);
    }
    const previous = lastFaceForEvent.get(event?.id);
    const person = event?.onlyCustomer
      ? CUSTOMERS.find(c => c.id === event.onlyCustomer)
      : pick(CUSTOMERS.filter(c => c.id !== lastFace && c.id !== previous));
    if (event && !event.onlyCustomer) lastFaceForEvent.set(event.id, person.id);
    lastFace = person.id;
    lastEvent = event?.id;
    return customerVisit(person, event, pickOrder);
  };
}

export const ACTIONS = {
  serve_pizza: { label: "Servir pizza", icon: "🍕" },
  serve_garlic: { label: "Dar pan de ajo", icon: "🧄" },
  serve_lookaway: { label: "Servir sin mirar la boca", icon: "👀" },
  refuse: { label: "Rechazar / No servir", icon: "⛔" },
  ignore: { label: "Ignorar y volver al mostrador", icon: "↩" },
};

export const DEATHS = {
  freezer_opened: {
    title: "Congelado",
    message: "Abriste el congelador. Los golpes cesaron. Algo te abrazó desde la escarcha.",
    detail: "Regla rota: el congelador permanece cerrado.",
  },
  table6: {
    title: "Mesa del congelador",
    message: "Miraste demasiado. La silla vacía ya no está vacía. Nunca lo estuvo.",
    detail: "Regla rota: no mires la mesa junto al congelador más de tres segundos.",
  },
  phone_wrong: {
    title: "Línea equivocada",
    message: "Del otro lado de la línea solo hay masticar. Y tu nombre, mal pronunciado.",
    detail: "Regla del teléfono incumplida.",
  },
  flicker_eyes: {
    title: "Luces",
    message: "Mantener los ojos abiertos durante el parpadeo fue un error. Viste quién apaga los interruptores.",
    detail: "Regla rota: cierra los ojos cuando parpadeen las luces.",
  },
  door_unlocked: {
    title: "Puerta trasera",
    message: "A las 02:00 algo empujó desde fuera. La cerradura no estaba echada.",
    detail: "Regla rota: puerta trasera cerrada después de las 02:00.",
  },
  oven_cold: {
    title: "Horno frío",
    message: "Las brasas murieron. En la oscuridad del horno algo más encontró calor… en ti.",
    detail: "Regla rota: el horno no debe apagarse.",
  },
  freezer_ajar: {
    title: "Abierto",
    message: "El congelador quedó entreabierto demasiado tiempo. La escarcha aprendió tu nombre.",
    detail: "Regla rota: si el congelador se abre solo, ciérralo a tiempo.",
  },
  neglect_freezer: {
    title: "Escarcha",
    message: "Dejaste el congelador abierto demasiado rato. Algo salió con el frío… y no volvió a entrar.",
    detail: "Regla rota: no dejes el congelador abierto a propósito.",
  },
  neglect_oven: {
    title: "Brasas muertas",
    message: "Apagaste el horno y lo dejaste así. En la oscuridad del hogar, otra cosa encontró calor.",
    detail: "Regla rota: no dejes el horno apagado a propósito.",
  },
  neglect_door: {
    title: "Umbral",
    message: "La puerta trasera quedó abierta. La noche no pide permiso para pasar.",
    detail: "Regla rota: no dejes la puerta trasera sin llave.",
  },
  fear: {
    title: "Ruptura",
    message: "Tu cordura se agotó. El mostrador sigue ahí. Tú, no.",
    detail: "Demasiados errores. El turno te consumió.",
  },
  customer: {
    title: "Mal servicio",
    message: "",
    detail: "",
  },
  win: {
    title: "06:00",
    message: "El sol no entra por las ventanas, pero el reloj marca las seis. El turno terminó. Por hoy.",
    detail: "El dueño dejó el sobresueldo bajo la caja. No preguntes de dónde salió.",
  },
};
