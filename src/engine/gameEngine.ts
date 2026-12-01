import type {
  CountryConfig,
  DifficultyMode,
  GameStage,
  GameState,
  Headline,
  MinigameResult,
  PlayerProfile,
  ToneMode,
  TurnChoice,
  TurnOutcome,
  VisibleMetrics,
} from '../types/game';

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

export function formatTurnDate(startYear: number, monthsElapsed: number): string {
  const monthNames = [
    'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
  ];
  const year = startYear + Math.floor(monthsElapsed / 12);
  const month = monthNames[monthsElapsed % 12];
  return `${month} ${year}`;
}

export function createInitialGameState(
  country: CountryConfig,
  difficulty: DifficultyMode,
  tone: ToneMode,
  player: PlayerProfile
): GameState {
  // Initial metrics depend slightly on profession and strategy (realistic starting point: "don nadie")
  const profBonus: Record<PlayerProfile['profession'], Partial<VisibleMetrics>> = {
    abogado: { politicalCapital: 6, mediaRelevance: 4, funds: 12 },
    economista: { awareness: 4, mediaRelevance: 8, funds: 15 },
    periodista: { awareness: 9, mediaRelevance: 14, funds: 8 },
    sindicalista: { politicalCapital: 12, approval: 18, funds: 6 },
    empresario: { funds: 45, politicalCapital: 4, rejection: 12 },
    militante_barrial: { politicalCapital: 10, approval: 16, funds: 3 },
    influencer: { awareness: 14, mediaRelevance: 16, politicalCapital: 2, rejection: 15 },
  };

  const bonus = profBonus[player.profession] || {};
  const isPartisan = player.strategy === 'partido_existente';

  const initialMetrics: VisibleMetrics = {
    awareness: bonus.awareness ?? 3,
    approval: bonus.approval ?? 14,
    rejection: bonus.rejection ?? 8,
    politicalCapital: bonus.politicalCapital ?? 5,
    partyInfluence: isPartisan ? 8 : 0,
    funds: bonus.funds ?? 10,
    mediaRelevance: bonus.mediaRelevance ?? 4,
    polling: 1,

    inflation: country.initialEconomy.inflation,
    unemployment: country.initialEconomy.unemployment,
    countryRisk: country.initialEconomy.countryRisk,
    reserves: country.initialEconomy.reserves,
    activity: country.initialEconomy.activity,
    socialConflict: country.initialEconomy.socialConflict,
    congressSupport: 15,
    governorsRelation: 40,
    judiciaryRelation: 50,
    regimeControl: 15,
  };

  const initialHeadlines: Headline[] = [
    {
      outlet: country.media[2]?.name || 'Prensa Nacional',
      bias: country.media[2]?.bias || 'independiente',
      text: `Panorama político en ${country.name}: crece el descontento con la dirigencia tradicional de cara al próximo ciclo.`,
    },
    {
      outlet: country.media[1]?.name || 'Oficialismo',
      bias: country.media[1]?.bias || 'oficialista',
      text: `El Gobierno defiende el rumbo económico mientras busca acuerdos en ${country.congressName}.`,
    },
    {
      outlet: country.media[3]?.name || 'Redes',
      bias: country.media[3]?.bias || 'redes',
      text: `"Hace falta alguien nuevo, pero sin aparato no llegás ni a la esquina", debate en redes sobre outsiders.`,
    },
  ];

  const introNarrative =
    tone === 'dramatico'
      ? `Año ${country.startYear}. En ${player.city}, nadie fuera de tu círculo conoce tu nombre. Con apenas $${initialMetrics.funds}k en recursos y un país atravesado por tensiones reales, diste el primer paso como ${player.currentRole}. El tablero está servido y nadie te va a regalar nada.`
      : `Inicio de recorrido en ${country.name} (${country.startYear}). Partís desde ${player.city} como ${player.currentRole} (${player.strategy === 'partido_existente' ? `dentro de ${player.partyName}` : player.partyName}). No contás con estructura nacional ni blindaje mediático.`;

  const baseState: GameState = {
    country,
    difficulty,
    tone,
    stage: 'ascenso',
    regime: 'democracia',
    turn: 1,
    monthsElapsed: 0,
    player,
    metrics: initialMetrics,
    previousMetrics: { ...initialMetrics },
    hidden: {
      pressDossier: 5,
      judicialRisk: 3,
      allyLoyalty: 65,
      dirtyFundsRatio: 0,
      scandalsSurvived: 0,
      brokenPromises: 0,
    },
    allies: [],
    enemies: [],
    politicalDebts: [],
    headlines: initialHeadlines,
    lastNarrative: introNarrative,
    currentChoices: [],
    recentChoiceIds: [],
    pendingMinigame: null,
    history: [],
    endGameReason: null,
    electionResult: null,
  };

  baseState.currentChoices = generateChoicesForState(baseState);
  baseState.recentChoiceIds = baseState.currentChoices.map((c) => c.id);
  return baseState;
}

function pickMedia(country: CountryConfig, idx: number) {
  return country.media[idx % country.media.length] || { name: 'Prensa', bias: 'independiente' as const };
}

function buildHeadlines(
  country: CountryConfig,
  ofi: string,
  opo: string,
  redes: string
): Headline[] {
  const mOfi = country.media.find((m) => m.bias === 'oficialista') || pickMedia(country, 0);
  const mOpo = country.media.find((m) => m.bias === 'opositor') || pickMedia(country, 1);
  const mRedes = country.media.find((m) => m.bias === 'redes') || pickMedia(country, 3);
  return [
    { outlet: mOfi.name, bias: mOfi.bias, text: ofi },
    { outlet: mOpo.name, bias: mOpo.bias, text: opo },
    { outlet: mRedes.name, bias: mRedes.bias, text: redes },
  ];
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const MILESTONE_IDS = new Set(['lanzar_candidatura', 'ir_a_elecciones', 'cerrar_mandato']);

function pickRotatingChoices(
  pool: TurnChoice[],
  recentChoiceIds: string[],
  currentFunds: number,
  count = 4
): TurnChoice[] {
  // Prefer cards not seen in the last several turns; if pool is exhausted, fall back to oldest seen first
  const unseen = shuffleArray(pool.filter((c) => !recentChoiceIds.includes(c.id)));
  const seenOrderedByOldest = pool
    .filter((c) => recentChoiceIds.includes(c.id))
    .sort((a, b) => recentChoiceIds.indexOf(a.id) - recentChoiceIds.indexOf(b.id));
  const ordered = [...unseen, ...seenOrderedByOldest];

  const selected: TurnChoice[] = [];
  // Ensure at least 2 affordable options so the player is never soft-locked
  const affordable = ordered.filter(
    (c) => c.requiresMinFunds === undefined || c.requiresMinFunds <= currentFunds
  );
  for (const c of affordable) {
    if (selected.length >= 2) break;
    selected.push(c);
  }
  for (const c of ordered) {
    if (selected.length >= count) break;
    if (!selected.some((s) => s.id === c.id)) {
      selected.push(c);
    }
  }
  return shuffleArray(selected);
}

export function generateChoicesForState(
  state: GameState,
  prevChoiceIds: string[] = []
): TurnChoice[] {
  const { stage, country, player, metrics, difficulty } = state;
  const speedMult = difficulty === 'dinamico' ? 1.7 : 1.0;

  if (stage === 'ascenso') {
    const pool: TurnChoice[] = [
      {
        id: 'territorio',
        label: `Recorrer barrios y negociar con ${country.localTermForBroker}`,
        tag: 'Territorio',
        description: 'Construye estructura real, fiscales y militancia de base, pero cuesta fondos y tiempo.',
        riskLevel: 'bajo',
        requiresMinFunds: 5,
        effect: (s) => {
          const gainCap = Math.round(7 * speedMult);
          const gainAw = Math.round(4 * speedMult);
          return {
            narrative: `Caminaste distritos clave de ${s.player.city} y cerraste acuerdos locales con ${s.country.localTermForBroker}. Sumaste voluntarios y presencia real, aunque los sectores tradicionales te miran de reojo.`,
            headlines: buildHeadlines(
              s.country,
              `Movimientos locales en ${s.player.city} buscan espacio propio de cara al armado electoral.`,
              `Denuncian reparto de promesas territoriales por parte de figuras emergentes como ${s.player.name}.`,
              `Viralizan foto de ${s.player.name} en acto barrial: "¿Construcción real o puro humo?"`
            ),
            metricDeltas: {
              politicalCapital: gainCap,
              awareness: gainAw,
              approval: Math.round(3 * speedMult),
              partyInfluence: s.player.strategy === 'partido_existente' ? Math.round(6 * speedMult) : 0,
              funds: -6,
            },
          };
        },
      },
      {
        id: 'medios_viral',
        label: 'Salir al cruce en TV y streaming con agenda propia',
        tag: 'Medios / Viral',
        description: 'Sube rápido el conocimiento y la relevancia mediática, pero también aumenta tu rechazo.',
        riskLevel: 'medio',
        triggersMinigame: state.turn % 3 === 0 ? 'crisis_tv' : undefined,
        effect: (s) => {
          const gainAw = Math.round(9 * speedMult);
          const gainMed = Math.round(10 * speedMult);
          return {
            narrative: `Conseguiste minutos en horario central y recortaste clips para redes. Tu nombre empezó a circular en conversaciones políticas, aunque tus rivales ya te anotaron como blanco.`,
            headlines: buildHeadlines(
              s.country,
              `${s.player.name} endurece su discurso mediático y busca posicionarse en la agenda nacional.`,
              `Cruces picantes en TV: acusan a ${s.player.name} de buscar rating fácil sin propuestas técnicas.`,
              `Clip de ${s.player.name} supera las 400k vistas en redes: "Por fin alguien dice lo que nadie se anima".`
            ),
            metricDeltas: {
              awareness: gainAw,
              mediaRelevance: gainMed,
              approval: Math.round(3 * speedMult),
              rejection: Math.round(4 * speedMult),
            },
          };
        },
      },
      {
        id: 'financiamiento_gris',
        label: 'Buscar financiamiento empresario "informal" para acelerar la campaña',
        tag: 'Caja Política',
        description: 'Muchos fondos rápidos para operar, pero deja huella en prensa/justicia y genera deudas políticas.',
        riskLevel: 'alto',
        effect: (s) => {
          const fundsGain = Math.round(35 * speedMult);
          return {
            narrative: `Cerraste aportes reservados con un grupo de contratistas y empresarios locales. La caja de campaña respiró aliviada, pero ahora tenés compromisos silenciosos que podrían cobrarte factura si llegás arriba.`,
            headlines: buildHeadlines(
              s.country,
              `Sectores económicos diversifican apuestas y mantienen reuniones reservadas con nuevos dirigentes.`,
              `Investigan el origen de los fondos detrás del repentino despliegue de ${s.player.name}.`,
              `¿Quién banca la campaña de ${s.player.name}? Sospechas y memes en X.`
            ),
            metricDeltas: {
              funds: fundsGain,
              politicalCapital: Math.round(4 * speedMult),
              rejection: 2,
            },
            hiddenDeltas: {
              pressDossier: 14,
              judicialRisk: 10,
              dirtyFundsRatio: 18,
            },
            addDebt: 'Grupo Empresario Local (aportes reservados)',
          };
        },
      },
      {
        id: 'interna_partido',
        label:
          player.strategy === 'partido_existente'
            ? `Disputar poder interno en ${player.partyName}`
            : 'Formalizar estructura y alianzas de tu espacio',
        tag: 'Estructura',
        description: 'Consolida tu lugar institucional para poder competir por cargos ejecutivos o legislativos.',
        riskLevel: 'medio',
        effect: (s) => {
          const infGain = Math.round(11 * speedMult);
          const roleUpgrade =
            s.metrics.awareness >= 22 && s.metrics.politicalCapital >= 18 && s.player.currentRole === 'Militante / Figura Emergente'
              ? 'Referente Distrital / Precandidato'
              : s.metrics.awareness >= 42 && s.metrics.politicalCapital >= 30
              ? 'Dirigente Nacional / Candidato Presidencial'
              : undefined;

          return {
            narrative: roleUpgrade
              ? `Jugada clave en la mesa chica: lograste imponerte en la rosca interna y consolidar tu liderazgo como ${roleUpgrade}.`
              : `Te sentaste a negociar espacios en las listas y comités. Ganaste respeto entre operadores, aunque cediste lugares a aliados incómodos.`,
            headlines: buildHeadlines(
              s.country,
              `Reacomodamientos en ${s.player.partyName}: ${s.player.name} gana peso en las definiciones.`,
              `Pujas internas y pases de factura en la oposición por el armado de listas.`,
              `La interna está que arde: ${s.player.name} se planta frente a la vieja guardia.`
            ),
            metricDeltas: {
              partyInfluence: infGain,
              politicalCapital: Math.round(6 * speedMult),
              funds: -4,
              polling: Math.round(3 * speedMult),
            },
            newRole: roleUpgrade,
            unlockAlly: s.allies.length < 3 ? `Operador ${s.player.city}` : undefined,
          };
        },
      },
      {
        id: 'acto_universidad',
        label: 'Dar charla y debate abierto en universidad pública',
        tag: 'Juventud / Ideas',
        description: 'Atrae militancia joven y cuadros técnicos sin gastar casi recursos.',
        riskLevel: 'bajo',
        effect: (s) => ({
          narrative: `Llenaste el aula magna en ${s.player.city} respondiendo preguntas sin filtro de estudiantes y docentes. Sumaste voluntarios jóvenes para la campaña.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} expone su agenda ante estudiantes universitarios.`,
            `Cruce ideológico en la facultad tras la visita de ${s.player.name}.`,
            `Hilo viral con las mejores respuestas de ${s.player.name} en la universidad.`
          ),
          metricDeltas: {
            awareness: Math.round(5 * speedMult),
            approval: Math.round(5 * speedMult),
            politicalCapital: Math.round(4 * speedMult),
          },
        }),
      },
      {
        id: 'denuncia_corrupcion',
        label: 'Presentar denuncia pública por sobreprecios del oficialismo local',
        tag: 'Alto Impacto',
        description: 'Dispara tu visibilidad e imagen de firmeza, pero te gana enemigos poderosos.',
        riskLevel: 'alto',
        effect: (s) => ({
          narrative: `Saliste con carpetas en mano a denunciar licitaciones irregulares en ${s.player.city}. Los medios levantaron el tema todo el día, aunque recibiste presiones judiciales en respuesta.`,
          headlines: buildHeadlines(
            s.country,
            `El oficialismo rechaza las acusaciones de ${s.player.name} y habla de "maniobra electoral".`,
            `Escándalo por presuntos sobreprecios: ${s.player.name} presentó documentación ante la prensa.`,
            `¡Se picó! ${s.player.name} expuso contratos millonarios y explotaron las redes.`
          ),
          metricDeltas: {
            awareness: Math.round(10 * speedMult),
            mediaRelevance: Math.round(9 * speedMult),
            approval: Math.round(4 * speedMult),
            rejection: 4,
          },
          hiddenDeltas: { judicialRisk: 7 },
          addEnemy: 'Intendencia / Oficialismo Local',
        }),
      },
      {
        id: 'colecta_digital',
        label: 'Lanzar colecta de microdonaciones transparentes en redes',
        tag: 'Finanzas Limpias',
        description: 'Recauda fondos moderados sin compromisos turbios ni deuda política.',
        riskLevel: 'bajo',
        effect: (s) => ({
          narrative: `Publicaste la rendición de cuentas en tiempo real y pediste aportes chicos a simpatizantes. No juntaste fortunas, pero financiaste la estructura sin deberle favores a nadie.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} apuesta al financiamiento ciudadano para sostener su armado.`,
            `Analistas dudan que las microdonaciones alcancen para competir contra los aparatos.`,
            `Miles de pequeños aportes impulsan a ${s.player.name}: "Ni un peso de contratistas".`
          ),
          metricDeltas: {
            funds: Math.round(14 * speedMult),
            approval: Math.round(3 * speedMult),
            awareness: Math.round(3 * speedMult),
          },
        }),
      },
      {
        id: 'cumbre_pymes',
        label: 'Reunirse con cámaras de PyMEs y comerciantes locales',
        tag: 'Producción',
        description: 'Gana respaldo del sector productivo y aportes moderados.',
        riskLevel: 'bajo',
        requiresMinFunds: 3,
        effect: (s) => ({
          narrative: `Escuchaste los reclamos impositivos y laborales de comerciantes e industriales de ${s.player.city}. Varios referentes se ofrecieron a apoyar tu espacio.`,
          headlines: buildHeadlines(
            s.country,
            `Empresarios PyME dialogan con ${s.player.name} sobre alivio fiscal y crédito.`,
            `Cuestionan la falta de definiciones sindicales tras la cumbre productiva de ${s.player.name}.`,
            `Buena recepción entre comerciantes por las propuestas de ${s.player.name}.`
          ),
          metricDeltas: {
            funds: Math.round(10 * speedMult),
            politicalCapital: Math.round(5 * speedMult),
            approval: Math.round(3 * speedMult),
          },
        }),
      },
      {
        id: 'mesa_tecnica',
        label: 'Armar equipo técnico de economía y seguridad con especialistas',
        tag: 'Gestión',
        description: 'Da seriedad presidenciable y reduce el rechazo entre votantes moderados.',
        riskLevel: 'bajo',
        requiresMinFunds: 6,
        effect: (s) => ({
          narrative: `Presentaste a tus referentes técnicos en economía, salud y seguridad. Dejaste de parecer un improvisado ante el círculo rojo.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} suma economistas y exfuncionarios a sus equipos de gobierno.`,
            `Debate sobre la viabilidad del programa técnico presentado por ${s.player.name}.`,
            `"Ahora sí hay equipo": elogios moderados al giro programático de ${s.player.name}.`
          ),
          metricDeltas: {
            funds: -6,
            approval: Math.round(5 * speedMult),
            rejection: -3,
            politicalCapital: Math.round(5 * speedMult),
          },
        }),
      },
      {
        id: 'jornada_barrial',
        label: 'Organizar jornada solidaria en clubes y centros vecinales',
        tag: 'Cercanía',
        description: 'Mejora fuerte tu imagen positiva y baja el rechazo inicial.',
        riskLevel: 'bajo',
        effect: (s) => ({
          narrative: `Pasaste el fin de semana lejos de los estudios de TV, recorriendo clubes de barrio en ${s.player.city}. La gente valoró la presencia cara a cara.`,
          headlines: buildHeadlines(
            s.country,
            `Actividades comunitarias de ${s.player.name} en barrios de ${s.player.city}.`,
            `Críticos tildan de "asistencialismo electoral" la movida vecinal de ${s.player.name}.`,
            `Fotos sin poses en el club de barrio generan empatía en redes.`
          ),
          metricDeltas: {
            approval: Math.round(6 * speedMult),
            rejection: -3,
            awareness: Math.round(3 * speedMult),
          },
        }),
      },
      {
        id: 'podcast_joven',
        label: 'Ir a un podcast / stream popular sin libreto',
        tag: 'Streaming',
        description: 'Conversación distendida de dos horas que te humaniza ante audiencias jóvenes.',
        riskLevel: 'bajo',
        impactHints: ['+Conocimiento', '+Imagen', '+Redes'],
        effect: (s) => ({
          narrative: `Te sentaste con auriculares a charlar de política, música y economía en uno de los streams más vistos de ${s.country.name}. Muchos te descubrieron por primera vez.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} busca captar el voto joven en plataformas de streaming.`,
            `Críticas por el tono informal de ${s.player.name} frente a temas sensibles.`,
            `Clip del stream de ${s.player.name} supera los 600k likes en pocas horas.`
          ),
          metricDeltas: {
            awareness: Math.round(7 * speedMult),
            mediaRelevance: Math.round(7 * speedMult),
            approval: Math.round(4 * speedMult),
          },
        }),
      },
      {
        id: 'reclamo_vecinal',
        label: 'Encabezar reclamo vecinal por inseguridad y servicios',
        tag: 'Calle / Demanda',
        description: 'Te ponés al frente de una protesta legítima y ganás visibilidad rápida.',
        riskLevel: 'medio',
        impactHints: ['+Capital', '+Imagen', '+Rechazo'],
        effect: (s) => ({
          narrative: `Acompañaste a vecinos de ${s.player.city} en una movilización pacífica frente al municipio. La TV cubrió el reclamo y quedaste como la voz de la protesta.`,
          headlines: buildHeadlines(
            s.country,
            `Autoridades locales acusan a ${s.player.name} de "politizar un reclamo vecinal".`,
            `Vecinos de ${s.player.city} exigen respuestas y respaldan a ${s.player.name}.`,
            `Tensión y cánticos en ${s.player.city}: ${s.player.name} lideró la marcha.`
          ),
          metricDeltas: {
            politicalCapital: Math.round(6 * speedMult),
            awareness: Math.round(5 * speedMult),
            approval: Math.round(4 * speedMult),
            rejection: 2,
          },
        }),
      },
      {
        id: 'libro_propuestas',
        label: 'Publicar libro o manifiesto con tu proyecto de país',
        tag: 'Ideas / Prensa',
        description: 'Posiciona tu perfil intelectual y genera gira de presentaciones en medios.',
        riskLevel: 'bajo',
        requiresMinFunds: 4,
        impactHints: ['-Fondos', '+Relevancia', '-Rechazo'],
        effect: (s) => ({
          narrative: `Lanzaste tu libro programático en la feria local de ${s.player.city}. Te invitaron a columnas y mesas de análisis para debatir tus ideas.`,
          headlines: buildHeadlines(
            s.country,
            `Presentación del manifiesto político de ${s.player.name} reúne a dirigentes y prensa.`,
            `Reseñas críticas cuestionan la falta de autocrítica en el libro de ${s.player.name}.`,
            `¿Alguien leyó el libro de ${s.player.name}? Debate intenso en redes.`
          ),
          metricDeltas: {
            funds: -4,
            mediaRelevance: Math.round(6 * speedMult),
            approval: Math.round(3 * speedMult),
            rejection: -2,
          },
        }),
      },
      {
        id: 'alianza_intendentes',
        label: 'Tejer acuerdos con intendentes y concejales del interior',
        tag: 'Rosca Territorial',
        description: 'Suma estructura territorial y aliados reales en distintos distritos.',
        riskLevel: 'medio',
        requiresMinFunds: 6,
        impactHints: ['-Fondos', '+Capital', '+Aliado'],
        effect: (s) => ({
          narrative: `Viajaste por rutas del interior cerrando cafés y acuerdos de listas con jefes comunales. Tu armado dejó de ser solo de una ciudad.`,
          headlines: buildHeadlines(
            s.country,
            `Intendentes buscan nuevo liderazgo y se reúnen con ${s.player.name}.`,
            `Denuncian viejo clientelismo en los acuerdos territoriales de ${s.player.name}.`,
            `Mapa en movimiento: ${s.player.name} pisa fuerte en el interior.`
          ),
          metricDeltas: {
            funds: -6,
            politicalCapital: Math.round(8 * speedMult),
            partyInfluence: Math.round(5 * speedMult),
          },
          unlockAlly: s.allies.length < 4 ? 'Liga de Intendentes del Interior' : undefined,
        }),
      },
      {
        id: 'cruce_tv_vivo',
        label: 'Aceptar debate picante en panel político nocturno',
        tag: 'Minijuego · TV',
        description: 'Te enfrentás a panelistas hostiles en vivo. Si salís bien, pegás un salto enorme.',
        riskLevel: 'alto',
        triggersMinigame: 'crisis_tv',
        impactHints: ['Minijuego TV', '+Relevancia', '+Conocimiento'],
        effect: (s) => ({
          narrative: `Fuiste al programa político más visto de la noche en ${s.country.name}. Cada respuesta se midió segundo a segundo.`,
          headlines: buildHeadlines(
            s.country,
            `Fuerte repercusión tras el paso de ${s.player.name} por el prime time.`,
            `Cruces al rojo vivo entre panelistas y ${s.player.name} en televisión abierta.`,
            `El rating explotó anoche con ${s.player.name} en el piso.`
          ),
          metricDeltas: {
            awareness: Math.round(6 * speedMult),
            mediaRelevance: Math.round(8 * speedMult),
          },
        }),
      },
      {
        id: 'amparo_judicial',
        label: 'Presentar amparo judicial contra tarifazo o impuesto local',
        tag: 'Justicia / Consumo',
        description: 'Defendés el bolsillo ciudadano en tribunales y ganás simpatía popular.',
        riskLevel: 'bajo',
        impactHints: ['+Imagen', '+Conocimiento', '+Capital'],
        effect: (s) => ({
          narrative: `Presentaste una medida cautelar que frenó un aumento impopular en ${s.player.city}. Comerciantes y vecinos celebraron la jugada.`,
          headlines: buildHeadlines(
            s.country,
            `Fallo judicial frena aumento tras presentación encabezada por ${s.player.name}.`,
            `El gobierno advierte que el amparo de ${s.player.name} desfinancia servicios básicos.`,
            `Victoria en tribunales y aplausos para ${s.player.name} en redes.`
          ),
          metricDeltas: {
            approval: Math.round(6 * speedMult),
            awareness: Math.round(4 * speedMult),
            politicalCapital: Math.round(4 * speedMult),
          },
        }),
      },
      {
        id: 'operativo_infiltracion',
        label: 'Contratar consultora de datos y campaña encubierta en redes',
        tag: 'Guerra Digital',
        description: 'Acelera visibilidad y golpea rivales, pero deja rastro si la prensa investiga.',
        riskLevel: 'alto',
        requiresMinFunds: 8,
        impactHints: ['-Fondos', '+Conocimiento', '⚠️ Dossier'],
        effect: (s) => ({
          narrative: `Usaste microsegmentación agresiva y cuentas satélite para instalar tu agenda y desgastar a los punteros locales.`,
          headlines: buildHeadlines(
            s.country,
            `Crece de golpe la conversación digital alrededor de ${s.player.name}.`,
            `Investigan granjas de cuentas que atacan a rivales de ${s.player.name}.`,
            `¿Orgánico o pautado? Sospechas por la ola viral de ${s.player.name}.`
          ),
          metricDeltas: {
            funds: -8,
            awareness: Math.round(9 * speedMult),
            mediaRelevance: Math.round(8 * speedMult),
            rejection: 3,
          },
          hiddenDeltas: { pressDossier: 12 },
        }),
      },
      {
        id: 'evento_cultural',
        label: 'Impulsar festival cultural y deportivo gratuito en tu distrito',
        tag: 'Comunidad',
        description: 'Evento masivo familiar que baja fuerte tu rechazo y suma simpatía.',
        riskLevel: 'bajo',
        requiresMinFunds: 5,
        impactHints: ['-Fondos', '+Imagen', '-Rechazo'],
        effect: (s) => ({
          narrative: `Organizaste un festival con bandas locales y torneos barriales en ${s.player.city}. Miles de familias pasaron por el predio y te asociaron con buena energía.`,
          headlines: buildHeadlines(
            s.country,
            `Gran convocatoria en festival comunitario impulsado por ${s.player.name}.`,
            `Opositores critican el uso político de eventos culturales en ${s.player.city}.`,
            `Música, fútbol y selfie con ${s.player.name}: postal del domingo.`
          ),
          metricDeltas: {
            funds: -5,
            approval: Math.round(7 * speedMult),
            rejection: -4,
            awareness: Math.round(4 * speedMult),
          },
        }),
      },
    ];

    const choices = pickRotatingChoices(pool, prevChoiceIds, metrics.funds, 4);

    // Special milestone choice to jump into Presidential Campaign when ready
    const readyForCampaign =
      metrics.awareness >= (difficulty === 'dinamico' ? 32 : 48) &&
      metrics.politicalCapital >= (difficulty === 'dinamico' ? 22 : 35);

    if (readyForCampaign) {
      choices.unshift({
        id: 'lanzar_candidatura',
        label: '🚀 Lanzar Candidatura Presidencial',
        tag: 'Hito de Etapa',
        description:
          'Ya tenés conocimiento y estructura mínima. Oficializá tu candidatura y pasá a la Campaña Presidencial.',
        riskLevel: 'medio',
        requiresMinFunds: 15,
        effect: (s) => ({
          narrative: `En un acto multitudinario en ${s.player.city}, oficializaste tu candidatura a la Presidencia de ${s.country.name}. Se acabó el ascenso silencioso: ahora jugás en primera división bajo la lupa de todo el país.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} lanza su candidatura presidencial y promete renovar la política de ${s.country.name}.`,
            `Con estructura justa pero alto impacto, ${s.player.name} entra a la carrera por ${s.country.presidentialPalace}.`,
            `Oficial: ${s.player.name} va por la Presidencia. Encuestas preliminares ya lo miden.`
          ),
          metricDeltas: {
            funds: -15,
            awareness: 10,
            polling: Math.max(8, Math.round((s.metrics.awareness * 0.25 + s.metrics.approval * 0.2) * 0.6)),
          },
          newRole: 'Candidato/a Presidencial',
          advanceStageTo: 'campana',
        }),
      });
    }

    return choices;
  }

  if (stage === 'campana') {
    const campanaTurns = state.history.filter((h) => h.stage === 'campana').length;
    const minCampanaTurns = difficulty === 'dinamico' ? 3 : 5;
    const isElectionTurn = campanaTurns >= minCampanaTurns || state.metrics.polling >= 48;

    const pool: TurnChoice[] = [
      {
        id: 'debate_presidencial',
        label: 'Participar del Debate Presidencial en Prime Time',
        tag: 'Minijuego · Debate',
        description: 'Enfrentás a tus principales rivales en vivo. Un buen desempeño dispara tu intención de voto.',
        riskLevel: 'alto',
        triggersMinigame: 'debate',
        effect: (s) => ({
          narrative: `Te subiste al atril frente a millones de televidentes en ${s.country.name}. Cada respuesta definió la semana electoral.`,
          headlines: buildHeadlines(
            s.country,
            `Análisis post-debate: ${s.player.name} buscó marcar agenda económica frente a sus rivales.`,
            `Cruces filosos en el debate presidencial dejan heridos en ambos bandos.`,
            `Los memes y mejores momentos del debate inundan las redes en ${s.country.name}.`
          ),
          metricDeltas: {
            awareness: 6,
            mediaRelevance: 10,
          },
        }),
      },
      {
        id: 'gira_federal',
        label: 'Gira nacional, actos y blindaje de fiscalización',
        tag: 'Campaña Territorial',
        description: 'Asegura votos en el interior y fiscales para cuidar las urnas el día de la elección.',
        riskLevel: 'bajo',
        requiresMinFunds: 12,
        effect: (s) => ({
          narrative: `Recorriste provincias clave cerrando acuerdos con gobernadores e intendentes. Tu estructura de fiscalización creció fuerte para el día D.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} suma respaldos territoriales en el interior del país.`,
            `Cuestionan el costo de la gira nacional de ${s.player.name} en medio de la tensión económica.`,
            `Caravana y acto en plaza llena de ${s.player.name}: la campaña entra en recta final.`
          ),
          metricDeltas: {
            funds: -12,
            polling: Math.round(4.5 * speedMult),
            politicalCapital: Math.round(6 * speedMult),
            approval: 3,
          },
        }),
      },
      {
        id: 'campana_sucia',
        label: 'Operación mediática contra el rival puntero',
        tag: 'Juego Sucio',
        description: 'Filtra un expediente contra tu principal competidor. Baja su imagen pero arriesga represalias.',
        riskLevel: 'alto',
        requiresMinFunds: 10,
        effect: (s) => ({
          narrative: `Tu equipo filtró audios y contratos comprometedores del candidato oficialista. El golpe pegó en la línea de flotación rival, pero el círculo rojo sabe que fuiste vos.`,
          headlines: buildHeadlines(
            s.country,
            `Escándalo en plena campaña: filtran presuntas irregularidades del entorno oficialista.`,
            `Denuncian "campaña sucia" y operaciones de inteligencia en la recta hacia las urnas.`,
            `Tendencia #1 en redes tras la filtración. El electorado independiente, dividido.`
          ),
          metricDeltas: {
            funds: -10,
            polling: Math.round(5 * speedMult),
            rejection: 5,
          },
          hiddenDeltas: {
            pressDossier: 12,
            allyLoyalty: -5,
          },
          addEnemy: 'Comando de Campaña Rival',
        }),
      },
      {
        id: 'entrevista_dificil',
        label: 'Dar entrevista mano a mano en programa opositor',
        tag: 'Minijuego · TV',
        description: 'Te sometés al periodista más duro del país. Si salís bien parado, ganás voto independiente.',
        riskLevel: 'medio',
        triggersMinigame: 'crisis_tv',
        effect: (s) => ({
          narrative: `Aceptaste ir al estudio más hostil de ${s.country.name}. La audiencia midió tus reflejos bajo presión.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} respondió preguntas sobre economía y gobernabilidad en vivo.`,
            `Tenso cruce al aire entre ${s.player.name} y el conductor por promesas de campaña.`,
            `El mano a mano dividió aguas en redes sociales.`
          ),
          metricDeltas: {
            mediaRelevance: 8,
            awareness: 4,
          },
        }),
      },
      {
        id: 'spot_viral',
        label: 'Lanzar campaña digital agresiva y spots segmentados',
        tag: 'Redes / Marketing',
        description: 'Aumenta intención de voto en indecisos jóvenes y urbanos.',
        riskLevel: 'bajo',
        requiresMinFunds: 8,
        effect: (s) => ({
          narrative: `Inundaste pantallas y teléfonos con piezas cortas y directas sobre empleo e inflación. Tu mensaje llegó a votantes que no miran noticieros.`,
          headlines: buildHeadlines(
            s.country,
            `Fuerte desembarco digital de ${s.player.name} en el tramo decisivo.`,
            `Critican el tono provocador de los nuevos spots de ${s.player.name}.`,
            `El jingle y los clips de ${s.player.name} dominan TikTok e Instagram.`
          ),
          metricDeltas: {
            funds: -8,
            polling: Math.round(3.5 * speedMult),
            awareness: 5,
            mediaRelevance: 6,
          },
        }),
      },
      {
        id: 'plan_100_dias',
        label: 'Presentar Plan Económico de los Primeros 100 Días',
        tag: 'Propuesta',
        description: 'Lleva calma al mercado y suma credibilidad ante el voto moderado.',
        riskLevel: 'bajo',
        effect: (s) => ({
          narrative: `Con gráficos y metas concretas, explicaste qué harías desde el día uno en ${s.country.presidentialPalace}. Los indecisos tomaron nota.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} detalla su hoja de ruta económica ante empresarios y prensa.`,
            `Rivales tildan de "insuficiente" o "impracticable" el plan de 100 días de ${s.player.name}.`,
            `Análisis en redes: ¿convence el programa económico de ${s.player.name}?`
          ),
          metricDeltas: {
            approval: Math.round(4 * speedMult),
            rejection: -3,
            polling: Math.round(3 * speedMult),
          },
        }),
      },
      {
        id: 'acuerdo_sindical',
        label: 'Negociar respaldo con gremios y movimientos sociales',
        tag: 'Alianza Social',
        description: 'Suma base electoral organizada y paz social potencial, con costo en el voto liberal.',
        riskLevel: 'medio',
        effect: (s) => ({
          narrative: `Te sentaste con la cúpula sindical y prometiste cuidar paritarias y empleo. Aseguraste movilización en las calles, aunque algunos sectores empresarios fruncieron el ceño.`,
          headlines: buildHeadlines(
            s.country,
            `Acercamiento entre ${s.player.name} y referentes sindicales de cara a las elecciones.`,
            `Cámaras empresarias miran con recelo las concesiones de ${s.player.name} a los gremios.`,
            `Respaldo gremial mueve el amperímetro de la campaña.`
          ),
          metricDeltas: {
            polling: Math.round(4 * speedMult),
            politicalCapital: Math.round(5 * speedMult),
            rejection: 2,
          },
          unlockAlly: 'Mesa Sindical Nacional',
        }),
      },
      {
        id: 'caminata_masiva',
        label: 'Caravana masiva en los distritos de mayor padrón',
        tag: 'Mística / Calle',
        description: 'Demostración de fuerza callejera sin depender de pauta cara.',
        riskLevel: 'bajo',
        effect: (s) => ({
          narrative: `Encabezaste una caravana de kilómetros en la zona más poblada del país. Las imágenes aéreas mostraron volumen político real.`,
          headlines: buildHeadlines(
            s.country,
            `Multitudinaria caravana de ${s.player.name} calienta la recta final.`,
            `Cruce por la cantidad real de asistentes al acto de ${s.player.name}.`,
            `Imágenes de drone de la caravana se vuelven virales en minutos.`
          ),
          metricDeltas: {
            polling: Math.round(3 * speedMult),
            approval: Math.round(4 * speedMult),
            awareness: 4,
          },
        }),
      },
      {
        id: 'cena_recaudacion',
        label: 'Cena reservada de recaudación con grandes donantes',
        tag: 'Caja Electoral',
        description: 'Recarga la caja de campaña para el sprint final, pero deja compromisos.',
        riskLevel: 'alto',
        effect: (s) => ({
          narrative: `Cubierto alto en un hotel céntrico con empresarios y financistas. Saliste con fondos frescos para bancar boletas, spots y fiscales.`,
          headlines: buildHeadlines(
            s.country,
            `Fuerte respaldo financiero del círculo empresario en el tramo final de ${s.player.name}.`,
            `Oposición exige que ${s.player.name} publique la lista completa de aportantes de su cena.`,
            `¿Cuánto salió el cubierto? Polémica en redes por la gala de campaña.`
          ),
          metricDeltas: {
            funds: Math.round(32 * speedMult),
            rejection: 3,
          },
          hiddenDeltas: { pressDossier: 10 },
          addDebt: 'Donantes de Gala Presidencial',
        }),
      },
      {
        id: 'red_fiscales',
        label: 'Convocar y capacitar red nacional de fiscales voluntarios',
        tag: 'Fiscalización',
        description: 'Protege cada voto el día de la elección y suma capital político.',
        riskLevel: 'bajo',
        requiresMinFunds: 5,
        effect: (s) => ({
          narrative: `Armaste un ejército de fiscales digitales y presenciales para cubrir escuelas en todo ${s.country.name}. Nadie te va a robar boletas.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} asegura tener cubiertas más del 85% de las mesas electorales.`,
            `Tensión previa a los comicios por denuncias cruzadas sobre fiscalización.`,
            `Miles de jóvenes se anotan como fiscales para cuidar el voto de ${s.player.name}.`
          ),
          metricDeltas: {
            funds: -5,
            politicalCapital: Math.round(7 * speedMult),
            polling: 2,
          },
        }),
      },
      {
        id: 'encuesta_fuga',
        label: 'Publicar encuesta propia mostrando crecimiento imparable',
        tag: 'Estrategia / Percepción',
        description: 'Instala clima de victoria para atraer voto útil, aunque genera escepticismo.',
        riskLevel: 'medio',
        requiresMinFunds: 6,
        impactHints: ['-Fondos', '+Votos', '+Relevancia'],
        effect: (s) => ({
          narrative: `Difundiste un estudio de opinión que te ubica peleando el primer lugar. Varios dirigentes indecisos empezaron a llamarte para sumarse.`,
          headlines: buildHeadlines(
            s.country,
            `Nueva encuesta marca fuerte ascenso de ${s.player.name} hacia la recta final.`,
            `Consultoras rivales denuncian "encuestas dibujadas" para manipular el voto útil.`,
            `¿Sorpresa en las urnas? Los números que agitan la campaña.`
          ),
          metricDeltas: {
            funds: -6,
            polling: Math.round(3 * speedMult),
            mediaRelevance: 6,
          },
        }),
      },
      {
        id: 'pacto_tercer_partido',
        label: 'Negociar bajada de un candidato menor a cambio de ministerios',
        tag: 'Acuerdo Electoral',
        description: 'Absorbés votos de un competidor chico, pero sumás deuda política.',
        riskLevel: 'medio',
        impactHints: ['+Votos', '+Capital', '⚠️ Deuda'],
        effect: (s) => ({
          narrative: `En una reunión reservada convenciste a un candidato de 4% de bajar su lista y apoyar la tuya a cambio de lugares clave en un futuro gabinete.`,
          headlines: buildHeadlines(
            s.country,
            `Sorpresa: espacio menor declina su candidatura y se suma al frente de ${s.player.name}.`,
            `Acusan a ${s.player.name} de "repartir cargos antes de ganar la elección".`,
            `Reconfiguración del tablero electoral tras la alianza de último momento.`
          ),
          metricDeltas: {
            polling: Math.round(4.5 * speedMult),
            politicalCapital: Math.round(5 * speedMult),
            rejection: 2,
          },
          addDebt: 'Frente Aliado (promesa de ministerios)',
          unlockAlly: 'Ex-Candidato Aliado',
        }),
      },
      {
        id: 'gira_exterior',
        label: 'Viaje relámpago a cumbre internacional y bancos de inversión',
        tag: 'Perfil Estadista',
        description: 'Da imagen presidencial ante mercados y prensa seria.',
        riskLevel: 'bajo',
        requiresMinFunds: 10,
        impactHints: ['-Fondos', '+Imagen', '-Rechazo'],
        effect: (s) => ({
          narrative: `Te sacaste fotos con mandatarios extranjeros y expusiste ante fondos de inversión. Volviste con aire de estadista frente a tus rivales locales.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} cosecha respaldos internacionales en gira previa a los comicios.`,
            `Críticas por viajar al exterior en medio de las necesidades urgentes de ${s.country.name}.`,
            `Postal diplomática de ${s.player.name}: ¿suma votos o es solo marketing?`
          ),
          metricDeltas: {
            funds: -10,
            approval: Math.round(5 * speedMult),
            rejection: -3,
            polling: Math.round(2.5 * speedMult),
          },
        }),
      },
      {
        id: 'recorrida_mercado',
        label: 'Caminata sin custodia por mercados y transporte público',
        tag: 'Cercanía Real',
        description: 'Escuchás precios y reclamos cara a cara; alto impacto emocional en TV.',
        riskLevel: 'bajo',
        impactHints: ['+Imagen', '+Votos', '-Rechazo'],
        effect: (s) => ({
          narrative: `Subiste al transporte público y charlaste con feriantes sobre el costo de vida. La escena natural contrastó fuerte con los actos armados de tus rivales.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} recorre barrios y mercados escuchando reclamos por la inflación.`,
            `Sectores oficialistas califican la caminata de "puesta en escena populista".`,
            `Video sin edición de ${s.player.name} en el colectivo conmueve en redes.`
          ),
          metricDeltas: {
            approval: Math.round(6 * speedMult),
            polling: Math.round(3 * speedMult),
            rejection: -3,
          },
        }),
      },
      {
        id: 'promesa_vivienda_empleo',
        label: 'Anunciar plan de crédito hipotecario y primer empleo joven',
        tag: 'Propuesta Social',
        description: 'Conecta fuerte con familias jóvenes y clase media trabajadora.',
        riskLevel: 'bajo',
        impactHints: ['+Votos', '+Imagen', '+Conocimiento'],
        effect: (s) => ({
          narrative: `Presentaste un programa concreto de acceso a la vivienda y reducción de cargas para contratar jóvenes. El anuncio dominó la agenda del día.`,
          headlines: buildHeadlines(
            s.country,
            `Fuerte expectativa por el plan de vivienda y empleo anunciado por ${s.player.name}.`,
            `Economistas cuestionan de dónde saldrán los fondos para el plan de ${s.player.name}.`,
            `Tendencia nacional: miles consultan los requisitos de la propuesta de ${s.player.name}.`
          ),
          metricDeltas: {
            polling: Math.round(3.5 * speedMult),
            approval: Math.round(4 * speedMult),
            awareness: 4,
          },
        }),
      },
      {
        id: 'contraataque_fake',
        label: 'Desmontar en vivo una campaña de noticias falsas en tu contra',
        tag: 'Defensa / Prensa',
        description: 'Frena operaciones rivales y te deja bien parado ante votantes independientes.',
        riskLevel: 'medio',
        impactHints: ['-Rechazo', '+Relevancia', '+Imagen'],
        effect: (s) => ({
          narrative: `Mostraste pruebas y peritajes en conferencia de prensa desmintiendo un audio manipulado que circulaba en tu contra. El golpe rival salió por la culata.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} expone maniobra de desinformación en plena campaña.`,
            `Tensión política tras acusaciones cruzadas por noticias falsas.`,
            `Plot twist en campaña: el audio contra ${s.player.name} era falso.`
          ),
          metricDeltas: {
            rejection: -5,
            mediaRelevance: 7,
            approval: Math.round(4 * speedMult),
          },
        }),
      },
      {
        id: 'acto_cierre_simbolico',
        label: 'Acto multitudinario con referente histórico y show popular',
        tag: 'Mística / Cierre',
        description: 'Consolida tu núcleo duro y muestra músculo electoral en todo el país.',
        riskLevel: 'medio',
        requiresMinFunds: 11,
        impactHints: ['-Fondos', '+Votos', '+Capital'],
        effect: (s) => ({
          narrative: `Llenaste un estadio abierto con banderas, música y un discurso encendido. La transmisión en vivo mostró que tenés épica y gente en la calle.`,
          headlines: buildHeadlines(
            s.country,
            `Estadio colmado: ${s.player.name} exhibe poder de movilización.`,
            `Críticas por el despliegue y el gasto del mega-acto de ${s.player.name}.`,
            `Impactantes postales del acto de ${s.player.name} recorren el país.`
          ),
          metricDeltas: {
            funds: -11,
            polling: Math.round(4.5 * speedMult),
            politicalCapital: Math.round(5 * speedMult),
            awareness: 5,
          },
        }),
      },
    ];

    const choices = pickRotatingChoices(pool, prevChoiceIds, metrics.funds, 4);

    if (isElectionTurn) {
      choices.unshift({
        id: 'ir_a_elecciones',
        label: `🗳️ Día de Elecciones (${country.electoralSystemLabel.split('(')[0].trim()})`,
        tag: 'Elección General',
        description: 'Se abren las urnas en todo el país. Tu intención de voto, estructura y fondos definirán el resultado.',
        riskLevel: 'alto',
        effect: (s) => resolveElection(s),
      });
    }

    return choices;
  }

  // STAGE: PRESIDENCIA
  if (stage === 'presidencia') {
    const pool: TurnChoice[] = [
      {
        id: 'ley_reforma',
        label: `Enviar paquete de leyes clave al ${country.congressName}`,
        tag: 'Minijuego · Congreso',
        description: 'Negociá votos banca por banca con aliados y oposición para aprobar tu reforma.',
        riskLevel: 'medio',
        triggersMinigame: 'congreso',
        effect: (s) => ({
          narrative: `Enviaste el proyecto central de tu gestión al ${s.country.congressName}. La rosca legislativa estuvo al rojo vivo hasta la madrugada.`,
          headlines: buildHeadlines(
            s.country,
            `El oficialismo defiende el proyecto en el ${s.country.congressName} como clave para el crecimiento.`,
            `La oposición exige cambios profundos y amenaza con bloquear artículos centrales.`,
            `Minuto a minuto de la sesión en el ${s.country.congressName}: tensión y acuerdos de último momento.`
          ),
          metricDeltas: {
            politicalCapital: 3,
          },
        }),
      },
      {
        id: 'ajuste_estabilizacion',
        label: 'Plan de estabilización fiscal y orden monetario',
        tag: 'Economía',
        description: 'Baja inflación y riesgo país a mediano plazo, pero sube conflictividad social y cae aprobación.',
        riskLevel: 'alto',
        effect: (s) => ({
          narrative: `Anunciaste recorte de gasto político, metas fiscales estrictas y señal al mercado. Los bonos reaccionaron bien, pero los gremios ya convocaron medidas de fuerza.`,
          headlines: buildHeadlines(
            s.country,
            `El Gobierno prioriza el equilibrio fiscal para bajar la inflación y atraer inversiones.`,
            `Sindicatos y sectores medios sienten el impacto del ajuste y salen a la calle.`,
            `Mercados en verde, calles en tensión: debate feroz sobre el costo social del plan.`
          ),
          metricDeltas: {
            inflation: s.metrics.inflation > 10 ? -8 : -0.9,
            countryRisk: -Math.round(s.metrics.countryRisk * 0.18),
            reserves: 9,
            socialConflict: 12,
            approval: -6,
            rejection: 5,
            activity: -0.6,
          },
        }),
      },
      {
        id: 'obra_consumo',
        label: 'Impulsar obra pública, paritarias y alivio al consumo',
        tag: 'Social / Reactivación',
        description: 'Mejora actividad, empleo y tu imagen popular, pero presiona reservas e inflación.',
        riskLevel: 'medio',
        effect: (s) => ({
          narrative: `Lanzaste un paquete de infraestructura con gobernadores y mejoras de ingresos. El consumo mostró alivio rápido, aunque el Banco Central perdió divisas.`,
          headlines: buildHeadlines(
            s.country,
            `Reactivación y acuerdos con gobernadores impulsan la imagen presidencial.`,
            `Economistas advierten por el impacto fiscal y la caída de reservas internacionales.`,
            `Alivio en el bolsillo pero dudas en el dólar: ¿alcanza la plata?`
          ),
          metricDeltas: {
            activity: 1.1,
            unemployment: -0.8,
            socialConflict: -10,
            approval: 7,
            governorsRelation: 10,
            reserves: -9,
            inflation: s.metrics.inflation > 10 ? 6 : 0.8,
            countryRisk: 45,
          },
        }),
      },
      {
        id: 'decreto_presion',
        label: 'Gobernar por Decreto y confrontar con el Poder Judicial / Oposición',
        tag: 'Poder Ejecutivo',
        description: 'Avanzás rápido sin pasar por el Congreso, pero deteriorás instituciones y subís riesgo de juicio político.',
        riskLevel: 'alto',
        effect: (s) => ({
          narrative: `Firmaste un decreto de necesidad ejecutiva salteando al ${s.country.congressName}. Ganaste velocidad de gestión, pero encendiste alarmas institucionales en tribunales y medios.`,
          headlines: buildHeadlines(
            s.country,
            `El Presidente acelera reformas clave por decreto ante el bloqueo legislativo.`,
            `Fuerte rechazo de la oposición y constitucionalistas: hablan de avance sobre el ${s.country.congressName}.`,
            `Polarización total tras el decretazo desde ${s.country.presidentialPalace}.`
          ),
          metricDeltas: {
            congressSupport: -12,
            judiciaryRelation: -14,
            approval: -2,
            rejection: 8,
            politicalCapital: 5,
          },
          hiddenDeltas: {
            judicialRisk: 10,
          },
        }),
      },
      {
        id: 'cumbre_gobernadores',
        label: 'Convocar a Gobernadores para Pacto Federal y de Coparticipación',
        tag: 'Gobernabilidad',
        description: 'Mejora relación con provincias y suma votos clave en el Congreso.',
        riskLevel: 'bajo',
        effect: (s) => ({
          narrative: `Recibiste a los mandatarios provinciales en ${s.country.presidentialPalace}. Cediste fondos puntuales de obra y garantizaste respaldo legislativo para el trimestre.`,
          headlines: buildHeadlines(
            s.country,
            `Foto de unidad federal: ${s.player.name} acuerda agenda común con gobernadores.`,
            `Críticas por el reparto discrecional de recursos a provincias aliadas.`,
            `Tregua política en el interior: bajan las tensiones regionales.`
          ),
          metricDeltas: {
            governorsRelation: 15,
            congressSupport: 9,
            reserves: -4,
            approval: 3,
          },
        }),
      },
      {
        id: 'cadena_nacional',
        label: 'Dar Cadena Nacional y enfrentar preguntas en vivo',
        tag: 'Minijuego · TV',
        description: 'Explicás el rumbo del país a toda la población. Si convencés, recuperás aire político.',
        riskLevel: 'medio',
        triggersMinigame: 'crisis_tv',
        effect: (s) => ({
          narrative: `Hablaste por cadena nacional desde ${s.country.presidentialPalace} y luego te sometiste a preguntas en vivo sobre la economía real.`,
          headlines: buildHeadlines(
            s.country,
            `El Presidente defendió los resultados de su gestión en cadena nacional.`,
            `La oposición replicó los datos oficiales y pidió cambios de rumbo urgentes.`,
            `Repercusión masiva tras el mensaje presidencial.`
          ),
          metricDeltas: {
            mediaRelevance: 8,
            socialConflict: -4,
          },
        }),
      },
      {
        id: 'negociacion_acreedores',
        label: 'Negociar acuerdo con acreedores y organismos internacionales',
        tag: 'Finanzas Externas',
        description: 'Refuerza reservas y baja el riesgo país, a cambio de metas fiscales exigentes.',
        riskLevel: 'medio',
        effect: (s) => ({
          narrative: `Tu ministro de Economía cerró un entendimiento técnico para despejar vencimientos de deuda. Llegaron divisas frescas al Banco Central, con compromisos de disciplina fiscal.`,
          headlines: buildHeadlines(
            s.country,
            `Despejan vencimientos: ingresan divisas y cae el riesgo país de ${s.country.name}.`,
            `Sectores duros denuncian condicionamientos externos sobre la política económica.`,
            `Dólar estable tras el anuncio del acuerdo financiero.`
          ),
          metricDeltas: {
            reserves: 14,
            countryRisk: -Math.round(s.metrics.countryRisk * 0.22),
            socialConflict: 5,
            approval: -2,
          },
        }),
      },
      {
        id: 'operativo_seguridad',
        label: 'Desplegar plan de seguridad y orden en zonas críticas',
        tag: 'Seguridad / Orden',
        description: 'Sube aprobación en sectores urbanos preocupados por el delito, aunque genera roces.',
        riskLevel: 'medio',
        effect: (s) => ({
          narrative: `Reforzaste fuerzas federales y patrullaje en las principales ciudades. La sensación de autoridad subió rápido en las encuestas, con críticas de organismos por excesos.`,
          headlines: buildHeadlines(
            s.country,
            `Fuerte despliegue federal logra baja inicial de delitos en zonas calientes.`,
            `Organismos de derechos humanos piden protocolos claros en los operativos.`,
            `Aprobación en alza por la agenda de seguridad de ${s.player.name}.`
          ),
          metricDeltas: {
            approval: 6,
            rejection: 3,
            socialConflict: 4,
            politicalCapital: 4,
          },
        }),
      },
      {
        id: 'auditoria_estado',
        label: 'Lanzar auditoría y purga anticorrupción en organismos públicos',
        tag: 'Transparencia',
        description: 'Mejora relación con la Justicia y la opinión pública, pero molesta a aliados internos.',
        riskLevel: 'bajo',
        effect: (s) => ({
          narrative: `Ordenaste abrir cajas negras y contratos heredados en ministerios clave. La prensa elogió el gesto, aunque algunos socios de coalición se incomodaron.`,
          headlines: buildHeadlines(
            s.country,
            `El Gobierno detecta irregularidades millonarias y rescinde contratos estatales.`,
            `Tensiones en la coalición oficialista por el alcance de las auditorías internas.`,
            `Aplausos en redes por la limpieza de gastos en el Estado.`
          ),
          metricDeltas: {
            approval: 5,
            judiciaryRelation: 9,
            rejection: -4,
          },
          hiddenDeltas: {
            judicialRisk: -8,
            allyLoyalty: -6,
          },
        }),
      },
      {
        id: 'incentivo_exportador',
        label: 'Bajar impuestos a exportaciones estratégicas para sumar dólares',
        tag: 'Comercio Exterior',
        description: 'Impulsa actividad y reservas, con menor recaudación inmediata.',
        riskLevel: 'bajo',
        effect: (s) => ({
          narrative: `Firmaste incentivos para el agro, la energía y la economía del conocimiento. Liquidaron divisas rápido y creció el nivel de actividad.`,
          headlines: buildHeadlines(
            s.country,
            `Boom exportador: sectores productivos celebran la baja de trabas impositivas.`,
            `Advierten por la caída transitoria de recaudación fiscal tras los beneficios.`,
            `Más dólares en el Central dan oxígeno a la economía de ${s.country.name}.`
          ),
          metricDeltas: {
            reserves: 8,
            activity: 0.9,
            unemployment: -0.6,
            countryRisk: -30,
          },
        }),
      },
      {
        id: 'reforma_laboral_pyme',
        label: 'Impulsar ley de modernización laboral para PyMEs',
        tag: 'Minijuego · Congreso',
        description: 'Negociá en el Congreso incentivos para contratar personal formal.',
        riskLevel: 'medio',
        triggersMinigame: 'congreso',
        impactHints: ['Minijuego Congreso', '+Empleo', '+Actividad'],
        effect: (s) => ({
          narrative: `Enviaste un proyecto de incentivo al empleo formal y reducción de litigiosidad al ${s.country.congressName}. El debate dividió aguas entre cámaras y gremios.`,
          headlines: buildHeadlines(
            s.country,
            `El Ejecutivo busca destrabar la creación de empleo formal en el ${s.country.congressName}.`,
            `Sindicatos rechazan cambios en convenios y evalúan medidas de fuerza.`,
            `Debate caliente: ¿más empleo o pérdida de derechos?`
          ),
          metricDeltas: {
            unemployment: -0.7,
            activity: 0.7,
            socialConflict: 5,
          },
        }),
      },
      {
        id: 'cumbre_diplomatica',
        label: 'Firmar acuerdo comercial y energético con potencia extranjera',
        tag: 'Política Exterior',
        description: 'Atrae inversiones de mediano plazo y baja el riesgo país.',
        riskLevel: 'bajo',
        impactHints: ['-Riesgo País', '+Reservas', '+Imagen'],
        effect: (s) => ({
          narrative: `Recibiste a una delegación de alto nivel en ${s.country.presidentialPalace} y firmaste convenios de inversión en energía y tecnología.`,
          headlines: buildHeadlines(
            s.country,
            `Histórico acuerdo bilateral promete inversiones millonarias para ${s.country.name}.`,
            `Sectores nacionalistas cuestionan concesiones estratégicas del pacto exterior.`,
            `Buen clima en los mercados tras la foto diplomática de ${s.player.name}.`
          ),
          metricDeltas: {
            countryRisk: -45,
            reserves: 6,
            approval: 4,
            activity: 0.5,
          },
        }),
      },
      {
        id: 'bajar_tarifas_emergencia',
        label: 'Congelar tarifas y lanzar canasta básica subsidiada',
        tag: 'Alivio Social',
        description: 'Calma la calle y sube imagen rápido, pero presiona inflación y reservas.',
        riskLevel: 'medio',
        impactHints: ['-Conflictividad', '+Imagen', '-Reservas'],
        effect: (s) => ({
          narrative: `Frenaste aumentos de servicios públicos y acordaste precios de referencia en supermercados. El alivio fue inmediato, aunque el fisco sintió el golpe.`,
          headlines: buildHeadlines(
            s.country,
            `El Gobierno frena subas tarifarias para proteger el ingreso familiar.`,
            `Advierten por desabastecimiento y mayor déficit fiscal tras los congelamientos.`,
            `Respiro en las góndolas: la medida más popular de la semana.`
          ),
          metricDeltas: {
            approval: 7,
            socialConflict: -12,
            reserves: -7,
            countryRisk: 40,
            inflation: s.metrics.inflation > 10 ? 3 : 0.5,
          },
        }),
      },
      {
        id: 'crisis_cambiaria_intervencion',
        label: 'Intervenir en el mercado cambiario para frenar corrida del dólar',
        tag: 'Emergencia Financiera',
        description: 'Contiene la inflación inmediata usando reservas del Banco Central.',
        riskLevel: 'alto',
        impactHints: ['-Reservas', '-Inflación', '-Riesgo País'],
        effect: (s) => ({
          narrative: `Autorizaste al Banco Central a vender divisas fuerte para aplastar la brecha cambiaria. El dólar se calmó, pero las arcas quedaron más flacas.`,
          headlines: buildHeadlines(
            s.country,
            `El Banco Central doma la volatilidad cambiaria con fuerte intervención.`,
            `Alarma entre economistas por la pérdida acelerada de reservas netas.`,
            `Dólar quieto por ahora, pero ¿cuánto poder de fuego queda?`
          ),
          metricDeltas: {
            reserves: -12,
            inflation: s.metrics.inflation > 10 ? -5 : -0.6,
            countryRisk: -25,
          },
        }),
      },
      {
        id: 'cambio_gabinete',
        label: 'Renovar el gabinete y sumar figuras independientes',
        tag: 'Oxigenación Política',
        description: 'Recupera aire en Congreso y opinión pública tras momentos de desgaste.',
        riskLevel: 'bajo',
        impactHints: ['+Congreso', '+Imagen', '-Rechazo'],
        effect: (s) => ({
          narrative: `Pediste la renuncia a ministros desgastados y sumaste técnicos respetados y dirigentes provinciales. El relanzamiento dio nuevo impulso a tu gestión.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} oxigena su gabinete buscando mayor volumen político.`,
            `Internas y pases de factura entre los funcionarios salientes.`,
            `Nuevo equipo en ${s.country.presidentialPalace}: ¿cambio de rumbo o maquillaje?`
          ),
          metricDeltas: {
            congressSupport: 8,
            approval: 5,
            rejection: -5,
            governorsRelation: 6,
          },
        }),
      },
      {
        id: 'dialogo_social_pacto',
        label: 'Convocar mesa de diálogo entre empresarios, sindicatos y oposición',
        tag: 'Consenso',
        description: 'Reduce fuertemente la conflictividad social y mejora la gobernabilidad.',
        riskLevel: 'bajo',
        impactHints: ['-Conflictividad', '+Congreso', '+Imagen'],
        effect: (s) => ({
          narrative: `Sentaste en la misma mesa a cámaras empresarias, centrales obreras y jefes de bloque. Se firmó una tregua de 180 días por la estabilidad.`,
          headlines: buildHeadlines(
            s.country,
            `Histórica foto de consenso en ${s.country.presidentialPalace} baja la tensión social.`,
            `Sectores radicalizados critican la "tibieza" de la mesa de diálogo.`,
            `Un respiro político: bajan los paros y mejora el clima en el ${s.country.congressName}.`
          ),
          metricDeltas: {
            socialConflict: -14,
            congressSupport: 7,
            approval: 4,
            countryRisk: -30,
          },
        }),
      },
      {
        id: 'desregulacion_inversion',
        label: 'Lanzar régimen de desregulación e incentivos a grandes inversiones',
        tag: 'Economía / Mercado',
        description: 'Dispara actividad y baja riesgo país, con resistencia de sectores proteccionistas.',
        riskLevel: 'medio',
        impactHints: ['+Actividad', '-Riesgo País', '+Empleo'],
        effect: (s) => ({
          narrative: `Eliminaste cientos de trabas burocráticas y garantizaste estabilidad tributaria por 20 años para grandes proyectos. Anunciaron inversiones en minería, tech y energía.`,
          headlines: buildHeadlines(
            s.country,
            `Lluvia de anuncios de inversión tras el paquete desregulador de ${s.player.name}.`,
            `Industria local y oposición advierten por competencia desigual sin protección.`,
            `Bolsa en alza y expectativa por nuevos puestos de trabajo.`
          ),
          metricDeltas: {
            activity: 1.2,
            countryRisk: -55,
            unemployment: -0.7,
            socialConflict: 5,
          },
        }),
      },
      {
        id: 'presupuesto_ciencia_educacion',
        label: 'Reforzar presupuesto de universidades, salud y ciencia',
        tag: 'Inversión Social',
        description: 'Gran respaldo ciudadano y caída del rechazo, a costa de presión fiscal.',
        riskLevel: 'bajo',
        impactHints: ['+Imagen', '-Conflictividad', '+Rechazo↓'],
        effect: (s) => ({
          narrative: `Anunciaste recomposición salarial docente, becas científicas y equipamiento hospitalario. Las plazas se llenaron de apoyo y bajó la tensión callejera.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} prioriza educación y salud pública en la redistribución presupuestaria.`,
            `Acreedores miran con cautela el aumento del gasto público.`,
            `Festejo en universidades y hospitales tras el anuncio presidencial.`
          ),
          metricDeltas: {
            approval: 8,
            rejection: -5,
            socialConflict: -10,
            countryRisk: 30,
            reserves: -4,
          },
        }),
      },
    ];

    const choices = pickRotatingChoices(pool, prevChoiceIds, metrics.funds, 4);

    // Check if mandate completed (e.g., after enough turns in presidency)
    const presidencyTurns = state.history.filter((h) => h.stage === 'presidencia').length;
    const minPresidencyTurns = difficulty === 'dinamico' ? 4 : 8;
    if (presidencyTurns >= minPresidencyTurns) {
      choices.unshift({
        id: 'cerrar_mandato',
        label: '🏛️ Balance Final de Mandato / Buscar Reelección',
        tag: 'Cierre de Gestión',
        description: 'Llegaste al final del período constitucional. Evaluá tu legado económico, social e institucional.',
        riskLevel: 'medio',
        effect: (s) => {
          const goodGov =
            s.metrics.approval >= 42 &&
            s.metrics.socialConflict < 65 &&
            s.metrics.inflation <= s.country.initialEconomy.inflation;
          return {
            narrative: goodGov
              ? `Completaste tu mandato en ${s.country.presidentialPalace} con gobernabilidad, economía más ordenada y respaldo ciudadano para proyectar continuidad.`
              : `Llegaste al final del mandato con la banda presidencial puesta, pero entre fuertes tensiones económicas y desgaste político.`,
            headlines: buildHeadlines(
              s.country,
              `Fin de ciclo en ${s.country.presidentialPalace}: balance de la gestión de ${s.player.name}.`,
              `La oposición prepara su regreso tras cuatro años de gestión intensa.`,
              `¿Cómo recordará la historia a ${s.player.name}? El veredicto final de la gente.`
            ),
            metricDeltas: {},
            advanceStageTo: 'finalizado',
            endGameReason: goodGov ? 'mandato_completado_exito' : 'mandato_completado_gris',
          };
        },
      });
    }

    return choices;
  }

  return [];
}

function resolveElection(state: GameState): TurnOutcome {
  // Calculate real vote % based on polling + politicalCapital (fiscalización) + approval - rejection noise
  const fiscalizacionBonus = Math.min(6, state.metrics.politicalCapital * 0.08);
  const momentum = (state.metrics.approval - state.metrics.rejection) * 0.07;
  const rawVote = clamp(
    Math.round((state.metrics.polling + fiscalizacionBonus + momentum + (Math.random() * 6 - 3)) * 10) / 10,
    5,
    68
  );

  const topRival = state.country.parties.find((p) => p.id !== state.player.partyId) || state.country.parties[0];
  const rivalVote = clamp(Math.round((100 - rawVote) * 0.56 * 10) / 10, 15, 55);

  let won = false;
  let marginNote = '';

  if (state.country.electoralSystem === 'ballotage') {
    if (rawVote >= 45 || (rawVote >= 40 && rawVote - rivalVote >= 10)) {
      won = true;
      marginNote = `Ganaste en primera vuelta con ${rawVote}% frente al ${rivalVote}% de ${topRival.shortName}.`;
    } else if (rawVote >= 26) {
      // Simulate ballotage!
      const ballotageBoost = state.metrics.approval > state.metrics.rejection ? 16 : 9;
      const finalRound = clamp(rawVote + ballotageBoost, 30, 62);
      won = finalRound > 50;
      marginNote = won
        ? `Pasaste al Ballotage (${rawVote}%) y diste vuelta la segunda vuelta con el ${finalRound}%!`
        : `Pasaste al Ballotage (${rawVote}%), pero perdiste la segunda vuelta (${finalRound}% vs ${(100 - finalRound).toFixed(1)}%).`;
    } else {
      won = false;
      marginNote = `Quedaste afuera del ballotage con el ${rawVote}% frente al ${rivalVote}% de ${topRival.shortName}.`;
    }
  } else if (state.country.electoralSystem === 'parlamentario') {
    const seatsBonus = state.metrics.politicalCapital * 0.12;
    const effective = rawVote + seatsBonus;
    won = effective >= 38;
    marginNote = won
      ? `Lograste ${rawVote}% y armaste mayoría parlamentaria de investidura en ${state.country.congressName}.`
      : `Obtuviste ${rawVote}%, insuficiente para alcanzar los votos de investidura en ${state.country.congressName}.`;
  } else {
    won = rawVote > rivalVote;
    marginNote = won
      ? `Victoria electoral con el ${rawVote}% frente al ${rivalVote}% de ${topRival.shortName}.`
      : `Derrota en las urnas: sacaste ${rawVote}% contra el ${rivalVote}% de ${topRival.shortName}.`;
  }

  state.electionResult = {
    won,
    playerVotePct: rawVote,
    runnerUpPct: rivalVote,
    runnerUpName: topRival.name,
    marginNote,
  };

  if (won) {
    return {
      narrative: `¡HISTÓRICO! ${marginNote} Asumís la Presidencia de ${state.country.name} en ${state.country.presidentialPalace}. Ahora empieza la parte más difícil: gobernar con la economía y el ${state.country.congressName} reales.`,
      headlines: buildHeadlines(
        state.country,
        `${sOrName(state.player.name)} asume en ${state.country.presidentialPalace} tras una elección histórica.`,
        `La nueva oposición promete control estricto desde el ${state.country.congressName}.`,
        `Festejos en las calles y expectativa total en los mercados por el primer gabinete.`
      ),
      metricDeltas: {
        approval: 12,
        congressSupport: clamp(Math.round(rawVote * 0.85), 20, 62),
        politicalCapital: 10,
      },
      newRole: `Presidente/a de ${state.country.name}`,
      advanceStageTo: 'presidencia',
    };
  }

  return {
    narrative: `Noche amarga en el búnker. ${marginNote} Tu carrera dio un salto enorme desde la nada, pero ${state.country.presidentialPalace} tendrá que esperar.`,
    headlines: buildHeadlines(
      state.country,
      `${topRival.shortName} celebra el triunfo electoral en ${state.country.name}.`,
      `${state.player.name} reconoce la derrota: "Volvemos más fuertes".`,
      `Análisis de la derrota: faltó estructura territorial o falló el tramo final.`
    ),
    metricDeltas: {},
    advanceStageTo: 'finalizado',
    endGameReason: 'derrota_electoral',
  };
}

function sOrName(name: string) {
  return name;
}

export function applyChoiceToState(
  prevState: GameState,
  choice: TurnChoice,
  minigameResult?: MinigameResult
): GameState {
  const state: GameState = JSON.parse(JSON.stringify(prevState));
  state.previousMetrics = { ...state.metrics };

  // Re-attach functions? No, choice was passed directly from currentChoices
  const outcome = choice.effect(state);

  // Combine outcome deltas + optional minigame deltas
  const combinedMetricDeltas: Partial<VisibleMetrics> = { ...outcome.metricDeltas };
  if (minigameResult) {
    for (const [k, v] of Object.entries(minigameResult.metricDeltas)) {
      const key = k as keyof VisibleMetrics;
      combinedMetricDeltas[key] = (combinedMetricDeltas[key] ?? 0) + (v ?? 0);
    }
  }

  // Apply metric deltas with realistic bounds
  for (const [k, v] of Object.entries(combinedMetricDeltas)) {
    const key = k as keyof VisibleMetrics;
    if (typeof v === 'number') {
      state.metrics[key] = Math.round((state.metrics[key] + v) * 10) / 10;
    }
  }

  // Apply hidden deltas
  if (outcome.hiddenDeltas) {
    for (const [k, v] of Object.entries(outcome.hiddenDeltas)) {
      const key = k as keyof typeof state.hidden;
      if (typeof v === 'number') {
        state.hidden[key] = clamp(state.hidden[key] + v, 0, 100);
      }
    }
  }
  if (minigameResult?.hiddenDeltas) {
    for (const [k, v] of Object.entries(minigameResult.hiddenDeltas)) {
      const key = k as keyof typeof state.hidden;
      if (typeof v === 'number') {
        state.hidden[key] = clamp(state.hidden[key] + v, 0, 100);
      }
    }
  }

  // Living World / Random Event check
  let eventNote = '';
  const roll = Math.random();
  if (state.hidden.pressDossier > 45 && roll < 0.30) {
    state.metrics.approval -= 7;
    state.metrics.rejection += 8;
    state.hidden.judicialRisk = clamp(state.hidden.judicialRisk + 12, 0, 100);
    eventNote = ' ⚠️ FILTRACIÓN: La prensa publicó documentos sobre tus aportes reservados.';
  } else if (state.stage === 'presidencia' && roll < 0.18) {
    state.metrics.countryRisk += 55;
    state.metrics.reserves -= 4;
    eventNote = ' 🌍 SHOCK EXTERNO: Suba de tasas internacionales golpeó a los mercados emergentes.';
  } else if (state.stage === 'presidencia' && roll >= 0.18 && roll < 0.28) {
    state.metrics.reserves += 5;
    state.metrics.activity += 0.4;
    eventNote = ' 📈 VIENTO DE COLA: Subieron los precios de exportación y entraron dólares al país.';
  } else if (roll >= 0.28 && roll < 0.37) {
    state.metrics.awareness += 4;
    state.metrics.mediaRelevance += 5;
    eventNote = ' 📱 MOMENTO VIRAL: Un recorte tuyo se volvió tendencia inesperada en redes.';
  } else if (roll >= 0.37 && roll < 0.44 && state.allies.length > 0) {
    state.metrics.politicalCapital -= 3;
    state.metrics.rejection += 3;
    eventNote = ' 🧨 INTERNA CALIENTE: Un dirigente de tu espacio dio declaraciones polémicas en radio.';
  } else if (roll > 0.86) {
    state.metrics.approval += 4;
    state.metrics.polling += 2;
    eventNote = ' ⚡ ERROR RIVAL: Un escándalo en el partido opositor te favoreció en las encuestas.';
  }

  // Clamp visible metrics
  state.metrics.awareness = clamp(state.metrics.awareness, 0, 100);
  state.metrics.approval = clamp(state.metrics.approval, 0, 100);
  state.metrics.rejection = clamp(state.metrics.rejection, 0, 100);
  state.metrics.politicalCapital = clamp(state.metrics.politicalCapital, 0, 100);
  state.metrics.partyInfluence = clamp(state.metrics.partyInfluence, 0, 100);
  state.metrics.funds = Math.max(0, Math.round(state.metrics.funds));
  state.metrics.mediaRelevance = clamp(state.metrics.mediaRelevance, 0, 100);
  state.metrics.polling = clamp(state.metrics.polling, 0, 75);
  state.metrics.inflation = Math.max(0, Math.round(state.metrics.inflation * 10) / 10);
  state.metrics.unemployment = clamp(Math.round(state.metrics.unemployment * 10) / 10, 1, 40);
  state.metrics.countryRisk = Math.max(10, Math.round(state.metrics.countryRisk));
  state.metrics.reserves = clamp(state.metrics.reserves, 0, 100);
  state.metrics.socialConflict = clamp(state.metrics.socialConflict, 0, 100);
  state.metrics.congressSupport = clamp(state.metrics.congressSupport, 0, 100);
  state.metrics.governorsRelation = clamp(state.metrics.governorsRelation, 0, 100);
  state.metrics.judiciaryRelation = clamp(state.metrics.judiciaryRelation, 0, 100);
  state.metrics.regimeControl = clamp(state.metrics.regimeControl, 0, 100);

  if (outcome.newRole) state.player.currentRole = outcome.newRole;
  if (outcome.unlockAlly && !state.allies.includes(outcome.unlockAlly)) state.allies.push(outcome.unlockAlly);
  if (outcome.addEnemy && !state.enemies.includes(outcome.addEnemy)) state.enemies.push(outcome.addEnemy);
  if (outcome.addDebt) state.politicalDebts.push(outcome.addDebt);

  // Advance time
  const monthStep =
    state.stage === 'campana'
      ? state.difficulty === 'dinamico'
        ? 2
        : 1
      : state.difficulty === 'dinamico'
      ? 6
      : 3;

  state.monthsElapsed += monthStep;
  state.turn += 1;

  // Check presidency collapse conditions
  let forcedEnd: GameState['endGameReason'] = outcome.endGameReason ?? null;
  let nextStage: GameStage = outcome.advanceStageTo ?? state.stage;

  if (nextStage === 'presidencia' && !forcedEnd) {
    if (state.hidden.judicialRisk >= 88) {
      forcedEnd = 'causa_judicial';
      nextStage = 'finalizado';
      eventNote += ' 🚨 La Justicia avanzó con un procesamiento firme que forzó tu salida.';
    } else if (state.metrics.congressSupport < 12 && state.metrics.approval < 18) {
      forcedEnd = 'juicio_politico';
      nextStage = 'finalizado';
      eventNote += ` 🚨 Sin apoyo en el ${state.country.congressName} ni respaldo social, se aprobó tu juicio político.`;
    } else if (state.metrics.socialConflict >= 95 && state.metrics.reserves <= 5) {
      forcedEnd = 'renuncia_crisis';
      nextStage = 'finalizado';
      eventNote += ' 🚨 Crisis terminal de reservas y estallido en las calles: tuviste que presentar la renuncia.';
    }
  }

  state.stage = nextStage;
  state.endGameReason = forcedEnd;
  state.headlines = outcome.headlines;
  state.lastNarrative =
    (minigameResult ? `${minigameResult.summary} ` : '') + outcome.narrative + eventNote;

  state.history.unshift({
    turn: prevState.turn,
    dateLabel: formatTurnDate(state.country.startYear, prevState.monthsElapsed),
    stage: prevState.stage,
    actionLabel: choice.label,
    narrative: state.lastNarrative,
    headlines: outcome.headlines,
  });

  state.pendingMinigame = null;
  const shownNonMilestone = prevState.currentChoices
    .map((c) => c.id)
    .filter((id) => !MILESTONE_IDS.has(id));
  const combinedRecent = [
    ...(prevState.recentChoiceIds ?? []),
    ...shownNonMilestone,
  ].slice(-12);

  state.currentChoices =
    nextStage === 'finalizado' ? [] : generateChoicesForState(state, combinedRecent);
  state.recentChoiceIds = [
    ...combinedRecent,
    ...state.currentChoices.map((c) => c.id).filter((id) => !MILESTONE_IDS.has(id)),
  ].slice(-12);
  return state;
}

export function skipTimeInState(prevState: GameState): GameState {
  const skipChoice: TurnChoice = {
    id: 'saltar_turno',
    label: 'Dejar pasar el tiempo y observar el tablero',
    tag: 'Pausa',
    description: 'Avanza el calendario sin grandes movimientos propios.',
    riskLevel: 'bajo',
    effect: (s) => ({
      narrative: `Pasaron los meses sin iniciativas fuertes de tu parte. Tus rivales aprovecharon para mover sus fichas mientras el escenario económico de ${s.country.name} siguió su curso.`,
      headlines: buildHeadlines(
        s.country,
        `El oficialismo marca el ritmo de la agenda ante una oposición expectante.`,
        `Analistas señalan falta de iniciativa en el espacio de ${s.player.name}.`,
        `Silencio en redes de ${s.player.name}: "¿Estrategia o falta de aire?"`
      ),
      metricDeltas: {
        awareness: -1,
        polling: s.stage === 'campana' ? -2 : 0,
        approval: s.stage === 'presidencia' ? -2 : 0,
      },
    }),
  };
  return applyChoiceToState(prevState, skipChoice);
}

function extractTargetName(text: string): string | null {
  const match = text.match(/(?:con|a|hacia|junto a|contra)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)/);
  if (match && match[1]) return match[1].trim();
  const words = text.trim().split(/\s+/);
  const capWord = words.find((w, i) => i > 0 && /^[A-ZÁÉÍÓÚÑ]/.test(w));
  return capWord ? capWord.replace(/[.,!?]/g, '') : null;
}

export function executeFreeAction(prevState: GameState, rawText: string): GameState {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  const isCommunistRegime =
    /(stalin|comunist|soviét|soviet|gulag|purga|revolución|proletar|expropiar todo|partido único)/.test(lower);
  const isAuthRegime =
    /(dictadura|régimen|regimen|cerrar el congreso|cerrar congreso|estado de sitio|golpe|militar|autocracia|censura|perseguir|asesin)/.test(lower);
  const isPact =
    /(alianza|pacto|pactar|acuerdo|unir|frente|coalición|coalicion|negociar)/.test(lower);
  const isEconomy =
    /(dolarizar|impuesto|inflación|inflacion|sueldo|salario|expropiar|banco central|subsidio|ajuste|nacionalizar)/.test(lower);

  const targetName = extractTargetName(text);

  const customChoice: TurnChoice = {
    id: `free_${Date.now()}`,
    label: `⚡ Jugada libre: ${text.slice(0, 60)}${text.length > 60 ? '...' : ''}`,
    tag: 'Libertad Total',
    description: text,
    riskLevel: isCommunistRegime || isAuthRegime ? 'alto' : 'medio',
    effect: (s) => {
      // 1. Communist / Totalitarian / Authoritarian Regime path
      if (isCommunistRegime || isAuthRegime) {
        const nextRegime = isCommunistRegime ? 'regimen_comunista' : 'autocracia_nacionalista';
        if (s.stage !== 'presidencia') {
          return {
            narrative: `Intentaste impulsar una jugada radical ("${text}") antes de tener el control del Estado. Generaste un terremoto político: sectores duros se entusiasmaron, pero la justicia y los medios encendieron todas las alarmas.`,
            headlines: buildHeadlines(
              s.country,
              `Escándalo institucional: ${s.player.name} propone alterar el orden constitucional de ${s.country.name}.`,
              `Analistas advierten sobre deriva autoritaria tras las declaraciones de ${s.player.name}.`,
              `Furia y apoyo extremo en redes por la jugada de ${s.player.name}.`
            ),
            metricDeltas: {
              awareness: 12,
              rejection: 14,
              politicalCapital: 6,
              regimeControl: 15,
            },
            hiddenDeltas: { judicialRisk: 18, pressDossier: 15 },
            addEnemy: 'Fiscalía / Defensa Constitucional',
          };
        }

        // In Presidency: transform the regime!
        s.regime = nextRegime;
        const regimeLabel = isCommunistRegime
          ? 'Régimen Comunista de Partido Único'
          : 'Autocracia Nacionalista';
        return {
          narrative: `Desde ${s.country.presidentialPalace}, ejecutaste una ruptura total: "${text}". Disolviste la resistencia parlamentaria, interviniste los resortes clave del Estado e instauraste un ${regimeLabel} (ficción). Los mercados se desplomaron y estallaron protestas, pero tu aparato de control absorbió el poder.`,
          headlines: buildHeadlines(
            s.country,
            `CADENA NACIONAL: ${s.player.name} asume plenos poderes y decreta el nuevo orden en ${s.country.name}.`,
            `Comunidad internacional condena el quiebre democrático y evalúa sanciones contra ${s.country.name}.`,
            `Tensión máxima en las calles y purgas internas en el aparato estatal.`
          ),
          metricDeltas: {
            regimeControl: 28,
            congressSupport: 25,
            judiciaryRelation: -30,
            countryRisk: 450,
            reserves: -15,
            socialConflict: 22,
            approval: -10,
            rejection: 18,
          },
          hiddenDeltas: { judicialRisk: -15, pressDossier: -10 },
          newRole: isCommunistRegime ? `Secretario General de ${s.country.name}` : `Líder Supremo de ${s.country.name}`,
          addEnemy: 'Resistencia Democrática / Exilio',
        };
      }

      // 2. Alliance / Pact with specific person or group (e.g. "alianza con Mamdani")
      if (isPact) {
        const allyLabel = targetName || 'Sector Aliado Independiente';
        return {
          narrative: `Te sentaste a negociar en reserva y cerraste un pacto político con ${allyLabel} ("${text}"). La jugada reconfiguró el tablero y te dio músculo nuevo para la próxima etapa.`,
          headlines: buildHeadlines(
            s.country,
            `Sorpresa política: ${s.player.name} sella una alianza estratégica con ${allyLabel}.`,
            `Repercusiones por el pacto entre ${s.player.name} y ${allyLabel}: ¿suma votos o resta coherencia?`,
            `"${s.player.name} + ${allyLabel}": tendencia nacional tras la foto del acuerdo.`
          ),
          metricDeltas: {
            politicalCapital: 9,
            awareness: 7,
            approval: 4,
            polling: s.stage === 'campana' ? 6 : 3,
            congressSupport: s.stage === 'presidencia' ? 9 : 0,
            partyInfluence: 5,
          },
          unlockAlly: allyLabel,
          addDebt: `Compromiso de pacto con ${allyLabel}`,
        };
      }

      // 3. Economic decree / shock
      if (isEconomy) {
        return {
          narrative: `Ejecutaste una jugada económica directa: "${text}". Los sectores productivos y los mercados reaccionaron de inmediato ante el cambio de reglas.`,
          headlines: buildHeadlines(
            s.country,
            `${s.player.name} sacude el tablero económico con una medida de alto impacto.`,
            `Fuerte debate entre economistas por las consecuencias fiscales de la propuesta de ${s.player.name}.`,
            `El bolsillo en el centro de la discusión tras los anuncios de ${s.player.name}.`
          ),
          metricDeltas: {
            awareness: 6,
            approval: 3,
            activity: 0.6,
            inflation: s.stage === 'presidencia' ? -1.5 : 0,
            countryRisk: s.stage === 'presidencia' ? 35 : 0,
          },
        };
      }

      // 4. Generic free political move
      return {
        narrative: `Decidiste actuar fuera del libreto: "${text}". La movida sorprendió tanto a tus aliados como a tus rivales y reordenó la conversación pública en ${s.country.name}.`,
        headlines: buildHeadlines(
          s.country,
          `${s.player.name} sorprende con una jugada inesperada en medio de la coyuntura.`,
          `Cuestionamientos y especulaciones sobre el verdadero objetivo de ${s.player.name}.`,
          `Reacciones divididas en redes ante el último movimiento de ${s.player.name}.`
        ),
        metricDeltas: {
          awareness: 6,
          mediaRelevance: 7,
          politicalCapital: 4,
          approval: 2,
          rejection: 2,
        },
      };
    },
  };

  return applyChoiceToState(prevState, customChoice);
}

export function makeCustomPact(
  prevState: GameState,
  partnerName: string,
  pactType: 'electoral' | 'gobernabilidad' | 'secreto'
): GameState {
  const cleanName = partnerName.trim() || 'Referente Independiente';
  const pactChoice: TurnChoice = {
    id: `pact_${Date.now()}`,
    label: `🤝 Pacto (${pactType}) con ${cleanName}`,
    tag: 'Pacto Político',
    description: `Acuerdo de ${pactType} con ${cleanName}.`,
    riskLevel: pactType === 'secreto' ? 'alto' : 'medio',
    effect: (s) => ({
      narrative:
        pactType === 'secreto'
          ? `Cerraste un pacto bajo siete llaves con ${cleanName}. Te garantizó recursos y operadores sin exponerte públicamente, aunque si se filtra el costo será alto.`
          : `Firmaste un acuerdo público de ${pactType} con ${cleanName}. Sumaste estructura y respaldo en un momento clave.`,
      headlines: buildHeadlines(
        s.country,
        pactType === 'secreto'
          ? `Versiones periodísticas hablan de reuniones nocturnas entre el entorno de ${s.player.name} y ${cleanName}.`
          : `Oficializan acuerdo entre ${s.player.name} y ${cleanName} para fortalecer la coalición.`,
        `Rivales critican el pacto con ${cleanName} y hablan de "reparto de cargos".`,
        `¿Qué gana ${cleanName} con este acuerdo? Debate intenso en redes.`
      ),
      metricDeltas: {
        politicalCapital: 8,
        polling: s.stage === 'campana' ? 5 : 2,
        congressSupport: s.stage === 'presidencia' ? 10 : 0,
        funds: pactType === 'secreto' ? 20 : -5,
        approval: pactType === 'secreto' ? 0 : 3,
      },
      hiddenDeltas: {
        pressDossier: pactType === 'secreto' ? 12 : 2,
        allyLoyalty: -4,
      },
      unlockAlly: cleanName,
      addDebt: `Pacto de ${pactType} con ${cleanName}`,
    }),
  };

  return applyChoiceToState(prevState, pactChoice);
}
