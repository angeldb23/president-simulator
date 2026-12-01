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
    pendingMinigame: null,
    history: [],
    endGameReason: null,
    electionResult: null,
  };

  baseState.currentChoices = generateChoicesForState(baseState);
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

export function generateChoicesForState(state: GameState): TurnChoice[] {
  const { stage, country, player, metrics, difficulty } = state;
  const speedMult = difficulty === 'dinamico' ? 1.7 : 1.0;

  if (stage === 'ascenso') {
    const choices: TurnChoice[] = [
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
    ];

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
    const monthsLeft = difficulty === 'dinamico' ? 4 - (state.turn % 5) : 7 - (state.turn % 8);
    const isElectionTurn = monthsLeft <= 0 || state.metrics.polling >= 48;

    const choices: TurnChoice[] = [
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
    ];

    if (isElectionTurn || state.turn >= 6) {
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
    const choices: TurnChoice[] = [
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
    ];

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

  // Living World / Random Event check (15-25% chance each turn)
  let eventNote = '';
  const roll = Math.random();
  if (state.hidden.pressDossier > 45 && roll < 0.35) {
    state.metrics.approval -= 7;
    state.metrics.rejection += 8;
    state.hidden.judicialRisk = clamp(state.hidden.judicialRisk + 12, 0, 100);
    eventNote = ' ⚠️ FILTRACIÓN: La prensa publicó documentos sobre tus aportes reservados.';
  } else if (state.stage === 'presidencia' && roll < 0.22) {
    state.metrics.countryRisk += 60;
    state.metrics.reserves -= 4;
    eventNote = ' 🌍 SHOCK EXTERNO: Suba de tasas internacionales golpeó a los mercados emergentes.';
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
  state.currentChoices = nextStage === 'finalizado' ? [] : generateChoicesForState(state);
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
