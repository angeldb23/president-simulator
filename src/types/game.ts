export type DifficultyMode = 'dinamico' | 'realista';
export type ToneMode = 'periodistico' | 'dramatico';
export type GameStage = 'ascenso' | 'campana' | 'presidencia' | 'finalizado';
export type RegimeType =
  | 'democracia'
  | 'hiperpresidencialismo'
  | 'regimen_comunista'
  | 'autocracia_nacionalista'
  | 'partido_unico';

export type ElectoralSystem =
  | 'ballotage'      // Segunda vuelta si nadie llega a 45% o 40%+10pts (o >50%)
  | 'mayoria_simple' // Gana el que saca más votos en una vuelta
  | 'parlamentario'  // Requiere mayoría de bancas/investidura en el Congreso
  | 'colegio_electoral'; // Sistema por estados/colegio

export type Ideology =
  | 'izquierda'
  | 'centroizquierda'
  | 'centro'
  | 'centroderecha'
  | 'derecha'
  | 'libertario'
  | 'populista';

export interface PoliticalParty {
  id: string;
  name: string;
  shortName: string;
  ideology: Ideology;
  color: string;
  leader: string;
  seatShare: number; // % de bancas / peso territorial
  baseSupport: number; // % de intención de voto base
  internalState: 'unido' | 'tenso' | 'en_crisis';
  openness: 'abierto' | 'selectivo' | 'cerrado'; // qué tan fácil es entrar y escalar
  description: string;
}

export interface MediaOutlet {
  name: string;
  bias: 'oficialista' | 'opositor' | 'independiente' | 'redes';
}

export interface CountryConfig {
  id: string;
  name: string;
  flag: string;
  currency: string;
  startYear: number;
  electoralSystem: ElectoralSystem;
  electoralSystemLabel: string;
  congressName: string;
  presidentialPalace: string;
  localTermForBroker: string; // ej. "punteros", "barones", "lobbistas", "caciques"
  parties: PoliticalParty[];
  media: MediaOutlet[];
  initialEconomy: {
    inflation: number;      // % anual
    unemployment: number;   // %
    countryRisk: number;    // puntos básicos
    reserves: number;       // 0-100 índice
    activity: number;       // -5 a +5 % PIB
    socialConflict: number; // 0-100
  };
  contextSummary: string;
  isCustom?: boolean;
}

export type Profession =
  | 'abogado'
  | 'economista'
  | 'periodista'
  | 'sindicalista'
  | 'empresario'
  | 'militante_barrial'
  | 'influencer';

export type StrategyPath =
  | 'partido_existente'
  | 'partido_propio'
  | 'outsider_viral'
  | 'causa_social';

export interface PlayerProfile {
  name: string;
  age: number;
  city: string;
  profession: Profession;
  ideology: Ideology;
  strategy: StrategyPath;
  partyId: string | null; // null if outsider/own party until founded
  partyName: string;
  currentRole: string;
}

export interface VisibleMetrics {
  // Etapa 1 y 2
  awareness: number;      // Conocimiento público 0-100
  approval: number;       // Imagen positiva 0-100
  rejection: number;      // Imagen negativa 0-100
  politicalCapital: number; // Capital político / estructura 0-100
  partyInfluence: number; // Peso interno en partido 0-100
  funds: number;          // Fondos de campaña (en miles de USD eq.)
  mediaRelevance: number; // Relevancia mediática 0-100
  polling: number;        // Intención de voto % 0-100

  // Etapa 3 (Presidencia)
  inflation: number;
  unemployment: number;
  countryRisk: number;
  reserves: number;
  activity: number;
  socialConflict: number;
  congressSupport: number; // % de apoyo en el Congreso 0-100
  governorsRelation: number; // 0-100
  judiciaryRelation: number; // 0-100
  regimeControl: number; // Control estatal/seguridad para regímenes autoritarios 0-100
}

export interface HiddenState {
  pressDossier: number;    // Qué sabe la prensa de cosas turbias 0-100
  judicialRisk: number;    // Riesgo de causa judicial 0-100
  allyLoyalty: number;     // Lealtad real de tu círculo 0-100
  dirtyFundsRatio: number; // % de fondos de origen dudoso 0-100
  scandalsSurvived: number;
  brokenPromises: number;
}

export interface Headline {
  outlet: string;
  bias: MediaOutlet['bias'];
  text: string;
}

export interface TurnChoice {
  id: string;
  label: string;
  tag: string;
  description: string;
  riskLevel: 'bajo' | 'medio' | 'alto';
  impactHints?: string[];
  requiresMinFunds?: number;
  requiresMinCapital?: number;
  triggersMinigame?: MinigameType;
  effect: (state: GameState) => TurnOutcome;
}

export interface TurnOutcome {
  narrative: string;
  headlines: Headline[];
  metricDeltas: Partial<VisibleMetrics>;
  hiddenDeltas?: Partial<HiddenState>;
  newRole?: string;
  advanceStageTo?: GameStage;
  endGameReason?: EndGameReason;
  unlockAlly?: string;
  addEnemy?: string;
  addDebt?: string;
}

export type MinigameType = 'debate' | 'congreso' | 'crisis_tv';

export interface MinigameResult {
  score: number; // 0-100
  grade: 'S' | 'A' | 'B' | 'C' | 'F';
  summary: string;
  metricDeltas: Partial<VisibleMetrics>;
  hiddenDeltas?: Partial<HiddenState>;
}

export type EndGameReason =
  | 'mandato_completado_exito'
  | 'mandato_completado_gris'
  | 'reeleccion_ganada'
  | 'derrota_electoral'
  | 'juicio_politico'
  | 'renuncia_crisis'
  | 'causa_judicial';

export interface TurnLogEntry {
  turn: number;
  dateLabel: string;
  stage: GameStage;
  actionLabel: string;
  narrative: string;
  headlines: Headline[];
}

export interface GameState {
  country: CountryConfig;
  difficulty: DifficultyMode;
  tone: ToneMode;
  stage: GameStage;
  regime: RegimeType;
  turn: number;
  monthsElapsed: number;
  player: PlayerProfile;
  metrics: VisibleMetrics;
  previousMetrics: VisibleMetrics;
  hidden: HiddenState;
  allies: string[];
  enemies: string[];
  politicalDebts: string[];
  headlines: Headline[];
  lastNarrative: string;
  currentChoices: TurnChoice[];
  recentChoiceIds?: string[];
  pendingMinigame: {
    type: MinigameType;
    title: string;
    context: string;
  } | null;
  history: TurnLogEntry[];
  endGameReason: EndGameReason | null;
  electionResult: {
    won: boolean;
    playerVotePct: number;
    runnerUpPct: number;
    runnerUpName: string;
    marginNote: string;
  } | null;
}
