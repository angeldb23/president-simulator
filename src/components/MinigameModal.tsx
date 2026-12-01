import React, { useEffect, useState } from 'react';
import { Flame, Landmark, Mic, Timer, Trophy } from 'lucide-react';
import type { CountryConfig, MinigameResult, MinigameType } from '../types/game';

interface MinigameModalProps {
  type: MinigameType;
  country: CountryConfig;
  playerName: string;
  onComplete: (result: MinigameResult) => void;
}

export const MinigameModal: React.FC<MinigameModalProps> = ({
  type,
  country,
  playerName,
  onComplete,
}) => {
  if (type === 'debate') {
    return <DebateMinigame country={country} playerName={playerName} onComplete={onComplete} />;
  }
  if (type === 'congreso') {
    return <CongresoMinigame country={country} onComplete={onComplete} />;
  }
  return <CrisisTvMinigame country={country} playerName={playerName} onComplete={onComplete} />;
};

/* ---------------- 1. DEBATE PRESIDENCIAL ---------------- */
const DEBATE_ROUNDS = [
  {
    attacker: 'Candidato Oficialista',
    attack:
      '“Usted promete bajar impuestos y sostener la obra pública al mismo tiempo. Sus números no cierran: es populismo irresponsable.”',
    options: [
      {
        label: 'Mostrar dato duro de gasto improductivo y reasignación',
        points: 35,
        feedback: 'Preciso y técnico: convenciste al electorado moderado.',
      },
      {
        label: 'Contraatacar recordando el déficit y la inflación de su gestión',
        points: 25,
        feedback: 'Golpe fuerte en redes, aunque el moderador pidió más propuestas.',
      },
      {
        label: 'Evadir el número y apelar a la emoción de la gente',
        points: 10,
        feedback: 'Sonó vacío frente a la pregunta concreta.',
      },
    ],
  },
  {
    attacker: 'Referente Opositor',
    attack:
      `“No tiene estructura ni gobernadores en ${'el interior'}. Si mañana asume, no le votan ni una ley.”`,
    options: [
      {
        label: '“El mandato popular ordena al Congreso; vamos a pactar a cara descubierta”',
        points: 35,
        feedback: 'Firmeza institucional sin sonar autoritario.',
      },
      {
        label: '“Justamente por no ser parte de la vieja rosca la gente nos elige”',
        points: 25,
        feedback: 'Buen clip para redes sociales.',
      },
      {
        label: '“Si no votan las leyes, gobernaré por decreto desde el día uno”',
        points: 10,
        feedback: 'Asustó a los mercados y a votantes independientes.',
      },
    ],
  },
  {
    attacker: 'Moderador del Debate',
    attack: '“Últimos 30 segundos: ¿cuál es su prioridad absoluta en los primeros 100 días?”',
    options: [
      {
        label: 'Estabilizar precios, proteger el empleo y auditar contratos del Estado',
        points: 30,
        feedback: 'Cierre claro, concreto y presidenciable.',
      },
      {
        label: 'Prometer una reforma total imposible en 100 días',
        points: 12,
        feedback: 'Poco creíble para el público atento.',
      },
      {
        label: 'Pedirle a la gente que castigue en las urnas a los mismos de siempre',
        points: 22,
        feedback: 'Movilizó a tu núcleo duro.',
      },
    ],
  },
];

const DebateMinigame: React.FC<{
  country: CountryConfig;
  playerName: string;
  onComplete: (res: MinigameResult) => void;
}> = ({ country, playerName, onComplete }) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(12);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (lastFeedback) return;
    if (timeLeft <= 0) {
      handleAnswer(5, 'Se acabó el tiempo de tu micrófono.');
      return;
    }
    const t = setTimeout(() => setTimeLeft((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [timeLeft, lastFeedback]);

  const handleAnswer = (pts: number, feedback: string) => {
    const nextScore = score + pts;
    setScore(nextScore);
    setLastFeedback(feedback);

    setTimeout(() => {
      setLastFeedback(null);
      if (roundIdx + 1 >= DEBATE_ROUNDS.length) {
        const finalScore = Math.min(100, nextScore);
        const grade: MinigameResult['grade'] =
          finalScore >= 90 ? 'S' : finalScore >= 75 ? 'A' : finalScore >= 55 ? 'B' : finalScore >= 35 ? 'C' : 'F';
        const pollingDelta = finalScore >= 75 ? 6 : finalScore >= 50 ? 3 : -3;
        onComplete({
          score: finalScore,
          grade,
          summary: `Debate en ${country.name}: sacaste nota ${grade} (${finalScore}/100).`,
          metricDeltas: {
            polling: pollingDelta,
            approval: finalScore >= 60 ? 5 : -4,
            rejection: finalScore < 50 ? 5 : -1,
          },
        });
      } else {
        setRoundIdx((r) => r + 1);
        setTimeLeft(12);
      }
    }, 1100);
  };

  const current = DEBATE_ROUNDS[roundIdx];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-400">
            <Mic className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Debate Presidencial · Bloque {roundIdx + 1}/3
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-zinc-800 px-3 py-1 text-xs font-mono text-amber-400">
            <Timer className="h-3.5 w-3.5" />
            {timeLeft}s
          </div>
        </div>

        <div className="mb-4 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
          <p className="mb-1 text-xs font-medium text-zinc-400">{current.attacker} dice:</p>
          <p className="text-sm leading-relaxed text-zinc-100">{current.attack}</p>
        </div>

        {lastFeedback ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center text-sm text-emerald-300">
            {lastFeedback}
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-zinc-400">Tu réplica como {playerName}:</p>
            {current.options.map((opt, idx) => (
              <button
                key={idx}
                onClick={() => handleAnswer(opt.points, opt.feedback)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950/50 p-3.5 text-left text-sm text-zinc-200 transition hover:border-emerald-500/60 hover:bg-zinc-800/80"
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------------- 2. POROTEO EN EL CONGRESO ---------------- */
const CONGRESO_BLOCKS = [
  { id: 'provinciales', name: 'Bloque Gobernadores', seats: 24, bestAction: 'obras' },
  { id: 'dialoguistas', name: 'Centro Dialoguista', seats: 20, bestAction: 'articulo' },
  { id: 'mercado', name: 'Bloque Liberal / Pro-Mercado', seats: 16, bestAction: 'desregulacion' },
];

const CongresoMinigame: React.FC<{
  country: CountryConfig;
  onComplete: (res: MinigameResult) => void;
}> = ({ country, onComplete }) => {
  const [votes, setVotes] = useState(32); // base oficialista
  const [actionsLeft, setActionsLeft] = useState(3);
  const [negotiated, setNegotiated] = useState<Record<string, boolean>>({});
  const [log, setLog] = useState('Necesitás superar el 50% de las bancas para aprobar la ley.');

  const negotiate = (blockId: string, action: string) => {
    if (negotiated[blockId] || actionsLeft <= 0) return;
    const block = CONGRESO_BLOCKS.find((b) => b.id === blockId)!;
    const success = block.bestAction === action;
    const gained = success ? block.seats : Math.round(block.seats * 0.4);
    const nextVotes = Math.min(95, votes + gained);
    const nextActions = actionsLeft - 1;

    setVotes(nextVotes);
    setActionsLeft(nextActions);
    setNegotiated((prev) => ({ ...prev, [blockId]: true }));
    setLog(
      success
        ? `✅ Acuerdo total con ${block.name}: sumaste +${gained}% de bancas.`
        : `⚠️ Acuerdo parcial con ${block.name}: solo cedieron +${gained}% de bancas.`
    );

    if (nextActions === 0 || Object.keys(negotiated).length + 1 >= CONGRESO_BLOCKS.length) {
      setTimeout(() => {
        const passed = nextVotes >= 51;
        const grade: MinigameResult['grade'] = nextVotes >= 68 ? 'S' : passed ? 'A' : nextVotes >= 45 ? 'C' : 'F';
        onComplete({
          score: nextVotes,
          grade,
          summary: passed
            ? `Ley aprobada en ${country.congressName} con el ${nextVotes}% de los votos.`
            : `La ley fue rechazada en ${country.congressName} (alcanzaste ${nextVotes}%).`,
          metricDeltas: passed
            ? { congressSupport: 10, approval: 5, countryRisk: -80, activity: 0.5 }
            : { congressSupport: -8, approval: -6, countryRisk: 70 },
        });
      }, 950);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sky-400">
            <Landmark className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Poroteo en {country.congressName}
            </span>
          </div>
          <span className="rounded-full bg-zinc-800 px-3 py-1 text-xs font-medium text-zinc-300">
            Turnos de rosca: {actionsLeft}
          </span>
        </div>

        <div className="mb-4">
          <div className="mb-1.5 flex justify-between text-xs">
            <span className="text-zinc-400">Votos asegurados</span>
            <span className={`font-bold ${votes >= 51 ? 'text-emerald-400' : 'text-amber-400'}`}>
              {votes}% / 51% necesarios
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className={`h-full transition-all duration-300 ${votes >= 51 ? 'bg-emerald-500' : 'bg-amber-500'}`}
              style={{ width: `${votes}%` }}
            />
          </div>
        </div>

        <p className="mb-4 rounded-lg bg-zinc-950 px-3 py-2 text-xs text-zinc-300">{log}</p>

        <div className="space-y-3">
          {CONGRESO_BLOCKS.map((b) => (
            <div key={b.id} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-zinc-200">{b.name}</span>
                <span className="text-xs text-zinc-400">{b.seats}% bancas</span>
              </div>
              {negotiated[b.id] ? (
                <span className="text-xs text-emerald-400">Negociación cerrada</span>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => negotiate(b.id, 'obras')}
                    className="rounded-lg border border-zinc-700 bg-zinc-800/70 px-2 py-1.5 text-xs text-zinc-200 hover:border-sky-500"
                  >
                    Obras y fondos
                  </button>
                  <button
                    onClick={() => negotiate(b.id, 'articulo')}
                    className="rounded-lg border border-zinc-700 bg-zinc-800/70 px-2 py-1.5 text-xs text-zinc-200 hover:border-sky-500"
                  >
                    Ceder artículo
                  </button>
                  <button
                    onClick={() => negotiate(b.id, 'desregulacion')}
                    className="rounded-lg border border-zinc-700 bg-zinc-800/70 px-2 py-1.5 text-xs text-zinc-200 hover:border-sky-500"
                  >
                    Baja de impuestos
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ---------------- 3. CRISIS EN VIVO / PRENSA ---------------- */
const CrisisTvMinigame: React.FC<{
  country: CountryConfig;
  playerName: string;
  onComplete: (res: MinigameResult) => void;
}> = ({ country, playerName, onComplete }) => {
  const [pos, setPos] = useState(10);
  const [dir, setDir] = useState(1);
  const [round, setRound] = useState(1);
  const [hits, setHits] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (done) return;
    const interval = setInterval(() => {
      setPos((p) => {
        if (p >= 96) {
          setDir(-1);
          return 95;
        }
        if (p <= 4) {
          setDir(1);
          return 5;
        }
        return p + dir * 3.8;
      });
    }, 28);
    return () => clearInterval(interval);
  }, [dir, done]);

  const strike = () => {
    if (done) return;
    const isSweetSpot = pos >= 38 && pos <= 62;
    const nextHits = hits + (isSweetSpot ? 1 : 0);
    setHits(nextHits);

    if (round >= 3) {
      setDone(true);
      const score = Math.round((nextHits / 3) * 100);
      const grade: MinigameResult['grade'] = nextHits === 3 ? 'S' : nextHits === 2 ? 'A' : nextHits === 1 ? 'C' : 'F';
      setTimeout(() => {
        onComplete({
          score,
          grade,
          summary: `Cruce en vivo en ${country.name}: ${nextHits}/3 respuestas con temple (Nota ${grade}).`,
          metricDeltas:
            nextHits >= 2
              ? { approval: 6, polling: 4, mediaRelevance: 8, rejection: -2 }
              : { approval: -4, rejection: 6, mediaRelevance: 4 },
        });
      }, 650);
    } else {
      setRound((r) => r + 1);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center shadow-2xl">
        <div className="mb-3 flex items-center justify-center gap-2 text-rose-400">
          <Flame className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wider">
            Mano a Mano Hostil · Pregunta {round}/3
          </span>
        </div>
        <p className="mb-5 text-sm text-zinc-300">
          El periodista te interrumpe en vivo, {playerName}. Frená la barra justo en la zona verde para responder con temple presidencial.
        </p>

        <div className="relative mb-6 h-8 w-full overflow-hidden rounded-full border border-zinc-700 bg-zinc-950">
          <div
            className="absolute top-0 bottom-0 bg-emerald-500/30 border-x border-emerald-400/60"
            style={{ left: '38%', width: '24%' }}
          />
          <div
            className="absolute top-1 bottom-1 w-2.5 -translate-x-1/2 rounded-full bg-white shadow"
            style={{ left: `${pos}%` }}
          />
        </div>

        <div className="mb-4 flex items-center justify-center gap-2 text-xs text-zinc-400">
          <Trophy className="h-4 w-4 text-amber-400" />
          <span>Aciertos: {hits} / 3</span>
        </div>

        <button
          onClick={strike}
          disabled={done}
          className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
        >
          {done ? 'Cerrando móvil en vivo...' : '¡Responder Ahora!'}
        </button>
      </div>
    </div>
  );
};
