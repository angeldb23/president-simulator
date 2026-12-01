import type { CountryConfig, ElectoralSystem, Ideology, PoliticalParty } from '../types/game';

export const REAL_COUNTRIES: CountryConfig[] = [
  {
    id: 'argentina',
    name: 'Argentina',
    flag: '🇦🇷',
    currency: 'ARS',
    startYear: 2025,
    electoralSystem: 'ballotage',
    electoralSystemLabel: 'Primarias (PASO) + Ballotage (45% o 40% con +10 pts)',
    congressName: 'Congreso de la Nación',
    presidentialPalace: 'Casa Rosada',
    localTermForBroker: 'punteros y referentes territoriales',
    contextSummary:
      'Economía bimonetaria bajo presión, inflación estructural en disputa, fuerte peso de gobernadores provinciales, sindicatos y movimientos sociales. Congreso atomizado sin mayorías automáticas.',
    initialEconomy: {
      inflation: 48,
      unemployment: 8.2,
      countryRisk: 1150,
      reserves: 34,
      activity: -0.8,
      socialConflict: 58,
    },
    media: [
      { name: 'La Nación+', bias: 'opositor' },
      { name: 'C5N / Página12', bias: 'oficialista' },
      { name: 'Infobae', bias: 'independiente' },
      { name: 'X / Streaming', bias: 'redes' },
    ],
    parties: [
      {
        id: 'lla',
        name: 'La Libertad Avanza',
        shortName: 'LLA',
        ideology: 'libertario',
        color: '#8b5cf6',
        leader: 'Javier Milei',
        seatShare: 18,
        baseSupport: 32,
        internalState: 'tenso',
        openness: 'abierto',
        description:
          'Fuerza oficialista con fuerte tracción en redes y juventud, pero estructura territorial aún en construcción y dependencia del liderazgo central.',
      },
      {
        id: 'uxp',
        name: 'Unión por la Patria',
        shortName: 'UxP',
        ideology: 'centroizquierda',
        color: '#0ea5e9',
        leader: 'Conducción Peronista',
        seatShare: 38,
        baseSupport: 30,
        internalState: 'en_crisis',
        openness: 'selectivo',
        description:
          'Amplia estructura sindical, intendentes del conurbano y gobernadores. Peso histórico enorme, pero atravesado por pujas internas por la renovación.',
      },
      {
        id: 'pro',
        name: 'PRO / Espacio Republicano',
        shortName: 'PRO',
        ideology: 'centroderecha',
        color: '#eab308',
        leader: 'Mauricio Macri',
        seatShare: 16,
        baseSupport: 14,
        internalState: 'tenso',
        openness: 'selectivo',
        description:
          'Fuerte en grandes centros urbanos y sectores medios-altos. Debate interno entre fusionarse con el oficialismo o mantener identidad propia.',
      },
      {
        id: 'ucr',
        name: 'Unión Cívica Radical',
        shortName: 'UCR',
        ideology: 'centro',
        color: '#ef4444',
        leader: 'Comité Nacional',
        seatShare: 14,
        baseSupport: 9,
        internalState: 'tenso',
        openness: 'cerrado',
        description:
          'Partido centenario con presencia universitaria, intendencias del interior y gobernaciones clave, aunque con dificultades para proyectar un candidato nacional único.',
      },
      {
        id: 'fit',
        name: 'Frente de Izquierda',
        shortName: 'FIT-U',
        ideology: 'izquierda',
        color: '#dc2626',
        leader: 'Mesa de Izquierda',
        seatShare: 4,
        baseSupport: 4,
        internalState: 'unido',
        openness: 'cerrado',
        description:
          'Presencia activa en conflictos gremiales y estudiantiles, voto duro estable pero techo electoral bajo para aspirar al Ejecutivo.',
      },
    ],
  },
  {
    id: 'espana',
    name: 'España',
    flag: '🇪🇸',
    currency: 'EUR',
    startYear: 2025,
    electoralSystem: 'parlamentario',
    electoralSystemLabel: 'Sistema Parlamentario (Investidura en el Congreso)',
    congressName: 'Cortes Generales',
    presidentialPalace: 'Palacio de la Moncloa',
    localTermForBroker: 'barones territoriales',
    contextSummary:
      'Economía integrada en la Eurozona, debate intenso sobre vivienda, empleo joven y financiación autonómica. Gobernar exige pactos parlamentarios complejos con partidos regionales.',
    initialEconomy: {
      inflation: 3.1,
      unemployment: 11.4,
      countryRisk: 85,
      reserves: 76,
      activity: 2.3,
      socialConflict: 42,
    },
    media: [
      { name: 'El País', bias: 'oficialista' },
      { name: 'El Mundo / ABC', bias: 'opositor' },
      { name: 'El Confidencial', bias: 'independiente' },
      { name: 'X / Twitch', bias: 'redes' },
    ],
    parties: [
      {
        id: 'pp',
        name: 'Partido Popular',
        shortName: 'PP',
        ideology: 'centroderecha',
        color: '#2563eb',
        leader: 'Alberto Núñez Feijóo',
        seatShare: 39,
        baseSupport: 34,
        internalState: 'unido',
        openness: 'selectivo',
        description:
          'Primera fuerza en escaños y poder autonómico. Su principal desafío es sumar mayoría absoluta sin depender de pactos incómodos.',
      },
      {
        id: 'psoe',
        name: 'PSOE',
        shortName: 'PSOE',
        ideology: 'centroizquierda',
        color: '#e11d48',
        leader: 'Pedro Sánchez',
        seatShare: 35,
        baseSupport: 29,
        internalState: 'tenso',
        openness: 'cerrado',
        description:
          'Maquinaria territorial consolidada y gran capacidad de negociación parlamentaria, aunque desgastado por la polarización y cesiones a socios.',
      },
      {
        id: 'vox',
        name: 'Vox',
        shortName: 'VOX',
        ideology: 'derecha',
        color: '#16a34a',
        leader: 'Santiago Abascal',
        seatShare: 10,
        baseSupport: 12,
        internalState: 'unido',
        openness: 'abierto',
        description:
          'Discurso nacionalista y conservador con fuerte movilización digital y voto joven masculino.',
      },
      {
        id: 'sumar',
        name: 'Sumar / Izquierda Alternativa',
        shortName: 'SUMAR',
        ideology: 'izquierda',
        color: '#d946ef',
        leader: 'Plataforma Progresista',
        seatShare: 9,
        baseSupport: 8,
        internalState: 'en_crisis',
        openness: 'abierto',
        description:
          'Coalición de movimientos ecologistas y laborales que busca recomponer liderazgo tras disputas internas.',
      },
    ],
  },
  {
    id: 'usa',
    name: 'Estados Unidos',
    flag: '🇺🇸',
    currency: 'USD',
    startYear: 2026,
    electoralSystem: 'colegio_electoral',
    electoralSystemLabel: 'Primarias + Colegio Electoral (270 votos)',
    congressName: 'Capitolio (Cámara y Senado)',
    presidentialPalace: 'Casa Blanca',
    localTermForBroker: 'lobbistas y donantes de PACs',
    contextSummary:
      'Sistema bipartidista rígido donde todo se define en 6 o 7 estados bisagra (swing states). Campañas multimillonarias, polarización cultural y peso decisivo del Senado.',
    initialEconomy: {
      inflation: 2.8,
      unemployment: 4.1,
      countryRisk: 40,
      reserves: 92,
      activity: 2.1,
      socialConflict: 52,
    },
    media: [
      { name: 'Fox News', bias: 'opositor' },
      { name: 'MSNBC / NYT', bias: 'oficialista' },
      { name: 'Reuters / AP', bias: 'independiente' },
      { name: 'Podcasts / X', bias: 'redes' },
    ],
    parties: [
      {
        id: 'gop',
        name: 'Partido Republicano',
        shortName: 'GOP',
        ideology: 'derecha',
        color: '#dc2626',
        leader: 'Comité Nacional Republicano',
        seatShare: 50,
        baseSupport: 46,
        internalState: 'tenso',
        openness: 'selectivo',
        description:
          'Dominado por su ala populista-nacionalista en disputa con los conservadores fiscales tradicionales.',
      },
      {
        id: 'dem',
        name: 'Partido Demócrata',
        shortName: 'DEM',
        ideology: 'centroizquierda',
        color: '#2563eb',
        leader: 'Comité Nacional Demócrata',
        seatShare: 48,
        baseSupport: 46,
        internalState: 'tenso',
        openness: 'selectivo',
        description:
          'Coalición entre moderados suburbanos, sindicatos y ala progresista urbana. Enorme maquinaria de recaudación.',
      },
      {
        id: 'ind',
        name: 'Movimiento Independiente',
        shortName: 'IND',
        ideology: 'centro',
        color: '#a855f7',
        leader: 'Sin conducción única',
        seatShare: 2,
        baseSupport: 6,
        internalState: 'unido',
        openness: 'abierto',
        description:
          'Difícil romper el techo del Colegio Electoral, pero capaz de volcar estados clave o forzar acuerdos.',
      },
    ],
  },
  {
    id: 'brasil',
    name: 'Brasil',
    flag: '🇧🇷',
    currency: 'BRL',
    startYear: 2025,
    electoralSystem: 'ballotage',
    electoralSystemLabel: 'Primera Vuelta + Segundo Turno (>50%)',
    congressName: 'Congresso Nacional',
    presidentialPalace: 'Palácio do Planalto',
    localTermForBroker: 'caciques do Centrão',
    contextSummary:
      'Economía continental con agroexportación potente pero déficit fiscal sensible. Ningún presidente gobierna sin negociar enmiendas y ministerios con el Centrão en Brasilia.',
    initialEconomy: {
      inflation: 4.9,
      unemployment: 6.9,
      countryRisk: 210,
      reserves: 74,
      activity: 2.5,
      socialConflict: 45,
    },
    media: [
      { name: 'Globo / Folha', bias: 'independiente' },
      { name: 'Jovem Pan', bias: 'opositor' },
      { name: 'CartaCapital', bias: 'oficialista' },
      { name: 'WhatsApp / TikTok', bias: 'redes' },
    ],
    parties: [
      {
        id: 'pt',
        name: 'Partido dos Trabalhadores',
        shortName: 'PT',
        ideology: 'centroizquierda',
        color: '#dc2626',
        leader: 'Lula da Silva',
        seatShare: 22,
        baseSupport: 34,
        internalState: 'unido',
        openness: 'selectivo',
        description:
          'Fuerte arraigo en el Nordeste y movimientos sociales, buscando construir sucesión generacional.',
      },
      {
        id: 'pl',
        name: 'Partido Liberal',
        shortName: 'PL',
        ideology: 'derecha',
        color: '#1d4ed8',
        leader: 'Valdemar / Bolsonarismo',
        seatShare: 24,
        baseSupport: 31,
        internalState: 'tenso',
        openness: 'abierto',
        description:
          'Mayor bancada en Diputados, base evangélica y del agronegocio en el Sur y Centro-Oeste.',
      },
      {
        id: 'centrao',
        name: 'Bloque Centrão (MDB / PSD / União)',
        shortName: 'CENTRÃO',
        ideology: 'centro',
        color: '#f59e0b',
        leader: 'Caciques Parlamentarios',
        seatShare: 42,
        baseSupport: 18,
        internalState: 'unido',
        openness: 'cerrado',
        description:
          'Controla la llave del Congreso y los presupuestos municipales. Se alía con quien garantice gobernabilidad y recursos.',
      },
    ],
  },
  {
    id: 'mexico',
    name: 'México',
    flag: '🇲🇽',
    currency: 'MXN',
    startYear: 2025,
    electoralSystem: 'mayoria_simple',
    electoralSystemLabel: 'Elección Presidencial a Mayoría Simple (1 sola vuelta)',
    congressName: 'Congreso de la Unión',
    presidentialPalace: 'Palacio Nacional',
    localTermForBroker: 'operadores territoriales y gobernadores',
    contextSummary:
      'Alta concentración de poder en el partido gobernante, fuerte peso de programas sociales, relación comercial estratégica con EE.UU. (T-MEC) y desafío crítico en seguridad pública.',
    initialEconomy: {
      inflation: 4.4,
      unemployment: 2.9,
      countryRisk: 195,
      reserves: 72,
      activity: 1.9,
      socialConflict: 54,
    },
    media: [
      { name: 'La Jornada', bias: 'oficialista' },
      { name: 'Reforma / Latinus', bias: 'opositor' },
      { name: 'El Financiero', bias: 'independiente' },
      { name: 'TikTok / X', bias: 'redes' },
    ],
    parties: [
      {
        id: 'morena',
        name: 'Morena',
        shortName: 'MORENA',
        ideology: 'centroizquierda',
        color: '#991b1b',
        leader: 'Comité Ejecutivo Nacional',
        seatShare: 54,
        baseSupport: 48,
        internalState: 'tenso',
        openness: 'selectivo',
        description:
          'Fuerza hegemónica con mayoría legislativa y amplio respaldo popular, aunque con corrientes internas muy diversas.',
      },
      {
        id: 'pan',
        name: 'Partido Acción Nacional',
        shortName: 'PAN',
        ideology: 'centroderecha',
        color: '#2563eb',
        leader: 'Dirigencia Nacional',
        seatShare: 18,
        baseSupport: 18,
        internalState: 'en_crisis',
        openness: 'selectivo',
        description:
          'Fuerte en sectores urbanos del Bajío y norte del país, buscando reconectar tras derrotas nacionales.',
      },
      {
        id: 'mc',
        name: 'Movimiento Ciudadano',
        shortName: 'MC',
        ideology: 'centro',
        color: '#f97316',
        leader: 'Coordinación Nacional',
        seatShare: 11,
        baseSupport: 13,
        internalState: 'unido',
        openness: 'abierto',
        description:
          'Apuesta joven y digital con gobernaciones clave en Jalisco y Nuevo León, evitando alianzas tradicionales.',
      },
    ],
  },
];

export interface CustomCountryInput {
  name: string;
  flag: string;
  currency: string;
  startYear: number;
  electoralSystem: ElectoralSystem;
  economicPreset: 'crisis' | 'estable' | 'crecimiento';
  partyNames: [string, string, string];
}

export function createCustomCountry(input: CustomCountryInput): CountryConfig {
  const systemLabels: Record<ElectoralSystem, string> = {
    ballotage: 'Primera Vuelta + Ballotage (>50%)',
    mayoria_simple: 'Mayoría Simple (1 sola vuelta)',
    parlamentario: 'Sistema Parlamentario (Investidura)',
    colegio_electoral: 'Colegio Electoral por Regiones',
  };

  const econMap = {
    crisis: {
      inflation: 42,
      unemployment: 12.5,
      countryRisk: 980,
      reserves: 28,
      activity: -1.4,
      socialConflict: 65,
    },
    estable: {
      inflation: 4.5,
      unemployment: 6.5,
      countryRisk: 180,
      reserves: 68,
      activity: 1.8,
      socialConflict: 35,
    },
    crecimiento: {
      inflation: 2.9,
      unemployment: 4.2,
      countryRisk: 90,
      reserves: 85,
      activity: 3.8,
      socialConflict: 25,
    },
  }[input.economicPreset];

  const ideologies: Ideology[] = ['centroderecha', 'centroizquierda', 'centro'];
  const colors = ['#3b82f6', '#ef4444', '#10b981'];

  const parties: PoliticalParty[] = input.partyNames.map((rawName, idx) => {
    const cleanName = rawName.trim() || `Fuerza ${idx + 1}`;
    const shortName = cleanName
      .split(' ')
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 5);
    return {
      id: `custom_p_${idx}`,
      name: cleanName,
      shortName: shortName || `P${idx + 1}`,
      ideology: ideologies[idx],
      color: colors[idx],
      leader: `Líder de ${cleanName}`,
      seatShare: idx === 0 ? 36 : idx === 1 ? 34 : 20,
      baseSupport: idx === 0 ? 33 : idx === 1 ? 31 : 18,
      internalState: idx === 0 ? 'tenso' : 'unido',
      openness: idx === 2 ? 'abierto' : 'selectivo',
      description: `Fuerza política relevante en ${input.name} con presencia nacional.`,
    };
  });

  return {
    id: `custom_${Date.now()}`,
    name: input.name.trim() || 'República de Nueva Esperanza',
    flag: input.flag.trim() || '🏳️',
    currency: input.currency.trim().toUpperCase() || 'NVD',
    startYear: input.startYear || 2026,
    electoralSystem: input.electoralSystem,
    electoralSystemLabel: systemLabels[input.electoralSystem],
    congressName: 'Congreso Nacional',
    presidentialPalace: 'Palacio de Gobierno',
    localTermForBroker: 'referentes territoriales',
    parties,
    media: [
      { name: `Diario Central de ${input.name || 'la Nación'}`, bias: 'independiente' },
      { name: 'Cadena Oficial', bias: 'oficialista' },
      { name: 'La Tribuna Crítica', bias: 'opositor' },
      { name: 'Redes / Streaming', bias: 'redes' },
    ],
    initialEconomy: econMap,
    contextSummary: `Escenario personalizado en ${input.name || 'tu país ficticio'}, con sistema ${systemLabels[input.electoralSystem].toLowerCase()} y economía ${input.economicPreset === 'crisis' ? 'bajo fuerte tensión' : input.economicPreset === 'estable' ? 'en equilibrio moderado' : 'en expansión'}.`,
    isCustom: true,
  };
}
