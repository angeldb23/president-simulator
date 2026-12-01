import { useEffect, useState } from 'react';
import { GameDashboard } from './components/GameDashboard';
import { SetupWizard } from './components/SetupWizard';
import {
  applyChoiceToState,
  createInitialGameState,
  executeFreeAction,
  generateChoicesForState,
  makeCustomPact,
  skipTimeInState,
} from './engine/gameEngine';
import type {
  CountryConfig,
  DifficultyMode,
  GameState,
  MinigameResult,
  PlayerProfile,
  ToneMode,
  TurnChoice,
} from './types/game';

const STORAGE_KEY = 'el_candidato_save_v1';

function loadSavedState(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !parsed.country || !parsed.player) return null;
    // Re-attach choice functions after JSON deserialization
    parsed.currentChoices =
      parsed.stage === 'finalizado' ? [] : generateChoicesForState(parsed);
    return parsed;
  } catch {
    return null;
  }
}

export function App() {
  const [gameState, setGameState] = useState<GameState | null>(() => loadSavedState());

  useEffect(() => {
    if (gameState) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [gameState]);

  const handleStartGame = (
    country: CountryConfig,
    difficulty: DifficultyMode,
    tone: ToneMode,
    player: PlayerProfile
  ) => {
    const initial = createInitialGameState(country, difficulty, tone, player);
    setGameState(initial);
  };

  const handleSelectChoice = (choice: TurnChoice, minigameResult?: MinigameResult) => {
    setGameState((prev) => (prev ? applyChoiceToState(prev, choice, minigameResult) : null));
  };

  const handleFreeAction = (text: string) => {
    setGameState((prev) => (prev ? executeFreeAction(prev, text) : null));
  };

  const handleMakePact = (partnerName: string, pactType: 'electoral' | 'gobernabilidad' | 'secreto') => {
    setGameState((prev) => (prev ? makeCustomPact(prev, partnerName, pactType) : null));
  };

  const handleSkipTurn = () => {
    setGameState((prev) => (prev ? skipTimeInState(prev) : null));
  };

  const handleResetGame = () => {
    localStorage.removeItem(STORAGE_KEY);
    setGameState(null);
  };

  if (!gameState) {
    return <SetupWizard onStartGame={handleStartGame} />;
  }

  return (
    <GameDashboard
      state={gameState}
      onSelectChoice={handleSelectChoice}
      onFreeAction={handleFreeAction}
      onMakePact={handleMakePact}
      onSkipTurn={handleSkipTurn}
      onResetGame={handleResetGame}
    />
  );
}

export default App;
