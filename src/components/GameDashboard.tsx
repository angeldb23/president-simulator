import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Clock,
  FastForward,
  Flame,
  Gamepad2,
  Handshake,
  History,
  Map,
  Newspaper,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { formatTurnDate } from '../engine/gameEngine';
import type { GameState, Headline, MinigameResult, TurnChoice } from '../types/game';
import { MinigameModal } from './MinigameModal';

interface GameDashboardProps {
  state: GameState;
  onSelectChoice: (choice: TurnChoice, minigameResult?: MinigameResult) => void;
  onFreeAction: (text: string) => void;
  onMakePact: (partnerName: string, pactType: 'electoral' | 'gobernabilidad' | 'secreto') => void;
  onSkipTurn: () => void;
  onResetGame: () => void;
}

const STAGE_LABELS: Record<GameState['stage'], { label: string; color: string }> = {
  ascenso: { label: 'Etapa 1 · El Ascenso', color: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
  campana: { label: 'Etapa 2 · Campaña Presidencial', color: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  presidencia: { label: 'Etapa 3 · Presidencia', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  finalizado: { label: 'Carrera Finalizada', color: 'bg-zinc-800 text-zinc-300 border-zinc-700' },
};

const BIAS_STYLES: Record<Headline['bias'], string> = {
  oficialista: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  opositor: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  independiente: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  redes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
};

export const GameDashboard: React.FC<GameDashboardProps> = ({
  state,
  onSelectChoice,
  onFreeAction,
  onMakePact,
  onSkipTurn,
  onResetGame,
}) => {
  const [modal, setModal] = useState<'estado' | 'mapa' | 'pactos' | null>(null);
  const [leftTab, setLeftTab] = useState<'briefing' | 'historial'>('briefing');
  const [activeMinigameChoice, setActiveMinigameChoice] = useState<TurnChoice | null>(null);
  const [freeText, setFreeText] = useState('');
  const [pactPartner, setPactPartner] = useState('');
  const [pactType, setPactType] = useState<'electoral' | 'gobernabilidad' | 'secreto'>('electoral');

  const dateLabel = formatTurnDate(state.country.startYear, state.monthsElapsed);
  const stageBadge = STAGE_LABELS[state.stage];

  const handleCardClick = (choice: TurnChoice) => {
    if (choice.triggersMinigame) {
      setActiveMinigameChoice(choice);
    } else {
      onSelectChoice(choice);
    }
  };

  const renderMetricTile = (
    label: string,
    value: number,
    prevValue: number,
    suffix = '%',
    invertGood = false
  ) => {
    const diff = Math.round((value - prevValue) * 10) / 10;
    const isPositive = diff > 0;
    const goodColor = invertGood
      ? isPositive
        ? 'text-rose-400'
        : 'text-emerald-400'
      : isPositive
      ? 'text-emerald-400'
      : 'text-rose-400';

    return (
      <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/75 px-3 py-2.5 shadow-sm">
        <div className="text-[11px] font-medium text-zinc-400">{label}</div>
        <div className="mt-0.5 flex items-baseline justify-between gap-1">
          <span className="text-base font-bold tracking-tight text-white sm:text-lg">
            {value}
            {suffix}
          </span>
          {diff !== 0 && (
            <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${goodColor}`}>
              {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {isPositive ? `+${diff}` : diff}
            </span>
          )}
        </div>
      </div>
    );
  };

  // Legacy score for endgame
  const computeLegacy = () => {
    const base =
      state.stage === 'finalizado' && state.endGameReason === 'mandato_completado_exito'
        ? 88
        : state.endGameReason === 'mandato_completado_gris'
        ? 64
        : state.endGameReason === 'derrota_electoral'
        ? 45
        : 22;
    const score = Math.min(100, Math.max(5, Math.round(base + (state.metrics.approval - state.metrics.rejection) * 0.2)));
    const title =
      score >= 85
        ? 'Estadista Histórico'
        : score >= 65
        ? 'Presidente Superviviente'
        : score >= 45
        ? 'Competidor de Peso'
        : 'Crisis y Desgaste';
    return { score, title };
  };

  const getHintStyle = (hint: string) => {
    if (hint.startsWith('⚠️') || hint.includes('Riesgo') || hint.includes('Dossier') || hint.includes('Deuda')) {
      return 'border-amber-500/30 bg-amber-500/10 text-amber-300';
    }
    if (hint.startsWith('Minijuego')) {
      return 'border-purple-500/30 bg-purple-500/10 text-purple-300';
    }
    if (hint.startsWith('-Fondos') || hint.startsWith('-Reservas')) {
      return 'border-rose-500/25 bg-rose-500/10 text-rose-300';
    }
    return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300';
  };

  return (
    <div className="mx-auto min-h-screen max-w-6xl px-4 py-5">
      {/* Top Bar */}
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/85 px-4 py-3 shadow-lg backdrop-blur">
        <div className="flex items-center gap-3">
          <span className="text-2xl">{state.country.flag}</span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-white">{state.player.name}</span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${stageBadge.color}`}>
                {stageBadge.label}
              </span>
              {state.regime !== 'democracia' && (
                <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300">
                  {state.regime === 'regimen_comunista' ? 'Régimen Comunista' : 'Régimen Autoritario'}
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1 text-zinc-300">
                <Clock className="h-3 w-3 text-emerald-400" />
                {dateLabel}
              </span>
              <span>·</span>
              <span>Turno {state.turn}</span>
              <span>·</span>
              <span className="text-zinc-200">{state.player.currentRole}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setModal('estado')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-600 hover:text-white"
          >
            <User className="h-3.5 w-3.5" />
            Estado
          </button>
          <button
            onClick={() => setModal('mapa')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-600 hover:text-white"
          >
            <Map className="h-3.5 w-3.5" />
            Mapa
          </button>
          {state.stage !== 'finalizado' && (
            <button
              onClick={() => setModal('pactos')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
            >
              <Handshake className="h-3.5 w-3.5" />
              Pactos
            </button>
          )}
          {state.stage !== 'finalizado' && (
            <button
              onClick={onSkipTurn}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-600 hover:text-white"
            >
              <FastForward className="h-3.5 w-3.5" />
              Pasar Turno
            </button>
          )}
          <button
            onClick={onResetGame}
            title="Nueva partida"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:border-rose-500/50 hover:text-rose-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Metrics Dashboard */}
      <section className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {state.stage !== 'presidencia' ? (
          <>
            {renderMetricTile('Conocimiento', state.metrics.awareness, state.previousMetrics.awareness)}
            {renderMetricTile('Imagen Positiva', state.metrics.approval, state.previousMetrics.approval)}
            {renderMetricTile('Rechazo', state.metrics.rejection, state.previousMetrics.rejection, '%', true)}
            {renderMetricTile('Capital Político', state.metrics.politicalCapital, state.previousMetrics.politicalCapital, '')}
            {renderMetricTile('Fondos', state.metrics.funds, state.previousMetrics.funds, 'k')}
            {state.stage === 'campana'
              ? renderMetricTile('Intención Voto', state.metrics.polling, state.previousMetrics.polling)
              : renderMetricTile('Peso Interno', state.metrics.partyInfluence, state.previousMetrics.partyInfluence)}
          </>
        ) : (
          <>
            {renderMetricTile('Aprobación', state.metrics.approval, state.previousMetrics.approval)}
            {renderMetricTile('Inflación', state.metrics.inflation, state.previousMetrics.inflation, '%', true)}
            {renderMetricTile('Riesgo País', state.metrics.countryRisk, state.previousMetrics.countryRisk, ' pts', true)}
            {renderMetricTile('Reservas', state.metrics.reserves, state.previousMetrics.reserves, '')}
            {renderMetricTile('Apoyo Congreso', state.metrics.congressSupport, state.previousMetrics.congressSupport)}
            {renderMetricTile('Conflictividad', state.metrics.socialConflict, state.previousMetrics.socialConflict, '%', true)}
          </>
        )}
      </section>

      {/* Main 2-Column Interactive Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN (Sticky on Desktop): Crónica & Noticias siempre visibles */}
        <aside className="lg:col-span-5 lg:sticky lg:top-4 lg:self-start">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 shadow-xl backdrop-blur">
            {/* Tabs */}
            <div className="mb-4 flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setLeftTab('briefing')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    leftTab === 'briefing'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Newspaper className="h-3.5 w-3.5" />
                  Prensa y Situación
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab('historial')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    leftTab === 'historial'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <History className="h-3.5 w-3.5" />
                  Historial ({state.history.length})
                </button>
              </div>
              <span className="text-[11px] text-zinc-500">{state.player.city}</span>
            </div>

            {leftTab === 'briefing' ? (
              <div className="space-y-4">
                {/* Narrative / Situation */}
                <div className="rounded-xl border-l-4 border-emerald-500 bg-zinc-950/80 p-3.5">
                  <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    <Sparkles className="h-3 w-3" />
                    Parte de Situación
                  </div>
                  <p className="text-[13px] leading-relaxed text-zinc-100">{state.lastNarrative}</p>
                </div>

                {/* Press / Social Headlines */}
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <Flame className="h-3.5 w-3.5 text-amber-400" />
                    Titulares del Turno
                  </div>
                  <div className="space-y-2">
                    {state.headlines.map((h, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3 transition hover:border-zinc-700"
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-zinc-200">{h.outlet}</span>
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium uppercase ${
                              BIAS_STYLES[h.bias]
                            }`}
                          >
                            {h.bias}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-zinc-300">{h.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="max-h-[60vh] space-y-2.5 overflow-y-auto pr-1">
                {state.history.length === 0 ? (
                  <p className="py-6 text-center text-xs text-zinc-500">
                    Todavía no tomaste ninguna decisión. Elegí una tarjeta para comenzar.
                  </p>
                ) : (
                  state.history.map((item) => (
                    <div
                      key={item.turn}
                      className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-xs"
                    >
                      <div className="mb-1 flex items-center justify-between text-[11px] text-zinc-400">
                        <span className="font-semibold text-emerald-400">Turno {item.turn} · {item.dateLabel}</span>
                        <span className="uppercase text-zinc-500">{item.stage}</span>
                      </div>
                      <div className="mb-1 font-semibold text-zinc-200">{item.actionLabel}</div>
                      <p className="leading-relaxed text-zinc-400">{item.narrative}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT COLUMN: Decisiones / Endgame */}
        <main className="lg:col-span-7">
          {state.stage === 'finalizado' ? (
            <section className="rounded-2xl border border-emerald-500/30 bg-zinc-900/90 p-6 text-center shadow-xl">
              <Award className="mx-auto mb-3 h-10 w-10 text-amber-400" />
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Resumen de Legado
              </div>
              <h2 className="mt-1 text-2xl font-bold text-white">{computeLegacy().title}</h2>
              <p className="mt-2 text-sm text-zinc-400">
                Puntaje de Carrera: <strong className="text-white">{computeLegacy().score} / 100</strong> · Turnos jugados: {state.turn - 1}
              </p>

              {state.electionResult && (
                <div className="mx-auto mt-4 max-w-md rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-xs text-zinc-300">
                  {state.electionResult.marginNote}
                </div>
              )}

              <button
                onClick={onResetGame}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
              >
                <RotateCcw className="h-4 w-4" />
                Jugar Otra Carrera
              </button>
            </section>
          ) : (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Mesa de Decisiones · Elegí tu jugada
                </h3>
                <span className="text-[11px] text-zinc-500">
                  Fondos disponibles: <strong className="text-zinc-200">${state.metrics.funds}k</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {state.currentChoices.map((choice) => {
                  const disabled =
                    choice.requiresMinFunds !== undefined && state.metrics.funds < choice.requiresMinFunds;
                  const isMilestone =
                    choice.id === 'lanzar_candidatura' ||
                    choice.id === 'ir_a_elecciones' ||
                    choice.id === 'cerrar_mandato';

                  return (
                    <button
                      key={choice.id}
                      disabled={disabled}
                      onClick={() => handleCardClick(choice)}
                      className={`group flex flex-col justify-between rounded-2xl border p-4 text-left shadow-md transition ${
                        isMilestone ? 'sm:col-span-2 border-emerald-500/50 bg-emerald-950/25' : ''
                      } ${
                        disabled
                          ? 'cursor-not-allowed border-zinc-800/50 bg-zinc-900/30 opacity-50'
                          : isMilestone
                          ? 'hover:border-emerald-400 hover:bg-emerald-950/40'
                          : 'border-zinc-800 bg-zinc-900/80 hover:-translate-y-0.5 hover:border-emerald-500/60 hover:bg-zinc-900'
                      }`}
                    >
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-200">
                            {choice.triggersMinigame && <Gamepad2 className="h-3 w-3 text-purple-400" />}
                            {choice.tag}
                          </span>
                          <span
                            className={`text-[10px] font-semibold uppercase ${
                              choice.riskLevel === 'alto'
                                ? 'text-rose-400'
                                : choice.riskLevel === 'medio'
                                ? 'text-amber-400'
                                : 'text-emerald-400'
                            }`}
                          >
                            Riesgo {choice.riskLevel}
                          </span>
                        </div>
                        <div className="text-sm font-semibold leading-snug text-white group-hover:text-emerald-300">
                          {choice.label}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{choice.description}</p>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 pt-1">
                        {choice.impactHints && choice.impactHints.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {choice.impactHints.map((hint, idx) => (
                              <span
                                key={idx}
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${getHintStyle(hint)}`}
                              >
                                {hint}
                              </span>
                            ))}
                          </div>
                        )}
                        {choice.requiresMinFunds !== undefined && (
                          <div
                            className={`text-[11px] font-medium ${
                              disabled ? 'text-rose-400' : 'text-zinc-500'
                            }`}
                          >
                            Requiere ${choice.requiresMinFunds}k
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Libertad Total / Jugada Libre */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!freeText.trim()) return;
                  onFreeAction(freeText);
                  setFreeText('');
                }}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 shadow-md"
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    ⚡ Jugada Libre (improvisá lo que quieras)
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    value={freeText}
                    onChange={(e) => setFreeText(e.target.value)}
                    placeholder='Ej: "Alianza con gobernadores", "Dolarizar", "Cerrar el Congreso"...'
                    className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!freeText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Ejecutar
                  </button>
                </div>
              </form>
            </section>
          )}
        </main>
      </div>

      {/* Minigame Modal */}
      {activeMinigameChoice && activeMinigameChoice.triggersMinigame && (
        <MinigameModal
          type={activeMinigameChoice.triggersMinigame}
          country={state.country}
          playerName={state.player.name}
          onComplete={(res) => {
            const c = activeMinigameChoice;
            setActiveMinigameChoice(null);
            onSelectChoice(c, res);
          }}
        />
      )}

      {/* /estado & /mapa Modals */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-white">
                {modal === 'estado'
                  ? 'Ficha de Situación (/estado)'
                  : modal === 'pactos'
                  ? 'Alianzas y Pactos (/pactos)'
                  : `Mapa Político de ${state.country.name} (/mapa)`}
              </h3>
              <button onClick={() => setModal(null)} className="text-zinc-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {modal === 'estado' ? (
              <div className="space-y-4 text-xs text-zinc-300">
                <div className="rounded-xl bg-zinc-950 p-3.5">
                  <div><strong>Nombre:</strong> {state.player.name} ({state.player.age} años)</div>
                  <div><strong>Origen:</strong> {state.player.city} · {state.player.profession}</div>
                  <div><strong>Espacio:</strong> {state.player.partyName} ({state.player.ideology})</div>
                  <div><strong>Cargo actual:</strong> {state.player.currentRole}</div>
                </div>

                <div>
                  <div className="mb-1.5 font-semibold text-zinc-400 uppercase">Aliados</div>
                  {state.allies.length ? (
                    <ul className="list-disc pl-4 space-y-1">{state.allies.map((a, i) => <li key={i}>{a}</li>)}</ul>
                  ) : (
                    <p className="text-zinc-500">Todavía no consolidaste aliados clave.</p>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 font-semibold text-zinc-400 uppercase">Deudas Políticas</div>
                  {state.politicalDebts.length ? (
                    <ul className="list-disc pl-4 space-y-1 text-amber-300">
                      {state.politicalDebts.map((d, i) => <li key={i}>{d}</li>)}
                    </ul>
                  ) : (
                    <p className="text-zinc-500">Sin deudas comprometidas por ahora.</p>
                  )}
                </div>

                {state.hidden.pressDossier > 30 && (
                  <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Rumores en redacciones: periodistas están siguiendo el rastro de tus aportes.</span>
                  </div>
                )}

                {state.hidden.judicialRisk > 40 && (
                  <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-rose-300">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span>Alerta judicial: hay un fiscal mirando expedientes vinculados a tu entorno.</span>
                  </div>
                )}
              </div>
            ) : modal === 'pactos' ? (
              <div className="space-y-4 text-xs">
                <p className="text-zinc-400">
                  Sellá una alianza con un partido del mapa o escribí el nombre de cualquier figura o sector (ej. Mamdani, Sindicato, Gobernadores).
                </p>

                <div>
                  <label className="mb-1.5 block font-semibold text-zinc-300">Atajos rápidos del país</label>
                  <div className="flex flex-wrap gap-1.5">
                    {state.country.parties.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPactPartner(p.name)}
                        className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-emerald-500"
                      >
                        {p.shortName}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-zinc-400">Con quién pactás</label>
                  <input
                    value={pactPartner}
                    onChange={(e) => setPactPartner(e.target.value)}
                    placeholder="Ej: Mamdani, Sindicato Docente, Frente..."
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-zinc-400">Tipo de Pacto</label>
                  <select
                    value={pactType}
                    onChange={(e) => setPactType(e.target.value as 'electoral' | 'gobernabilidad' | 'secreto')}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="electoral">Alianza Electoral (suma votos y estructura)</option>
                    <option value="gobernabilidad">Pacto de Gobernabilidad (suma Congreso)</option>
                    <option value="secreto">Pacto Secreto (suma caja y operadores, alto riesgo)</option>
                  </select>
                </div>

                <button
                  type="button"
                  disabled={!pactPartner.trim()}
                  onClick={() => {
                    onMakePact(pactPartner, pactType);
                    setPactPartner('');
                    setModal(null);
                  }}
                  className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-40"
                >
                  Firmar Pacto
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <p className="text-zinc-400">{state.country.contextSummary}</p>
                {state.country.parties.map((p) => (
                  <div key={p.id} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                    <div className="flex items-center justify-between font-semibold text-white">
                      <span>{p.name}</span>
                      <span className="text-zinc-400">{p.seatShare}% bancas</span>
                    </div>
                    <p className="mt-1 text-zinc-400">{p.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
