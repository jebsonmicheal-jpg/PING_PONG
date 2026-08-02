import { useState, useRef, useEffect, useCallback } from 'react';
import PingPongGame from './components/PingPongGame';
import GameInfo from './components/GameInfo';
import { playCountdown, playGo, playWin, playLose } from './utils/sounds';
import { checkGameOver, isDeuce, isMatchPoint } from './utils/scoring';

function App() {
  const [playerScore, setPlayerScore] = useState(0);
  const [aiScore, setAiScore] = useState(0);
  const [isPaused, setIsPaused] = useState(true);
  const [gameOver, setGameOver] = useState(false);
  const [winner, setWinner] = useState(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [difficulty, setDifficulty] = useState(() => localStorage.getItem('pingPongDifficulty') || 'normal');
  const [winStreak, setWinStreak] = useState(() => parseInt(localStorage.getItem('pingPongWinStreak') || '0'));
  const [pointAnnouncement, setPointAnnouncement] = useState(null);
  const gameContainerRef = useRef(null);

  const deuce = isDeuce(playerScore, aiScore);
  const playerMatchPoint = !deuce && isMatchPoint(playerScore, aiScore);
  const aiMatchPoint = !deuce && isMatchPoint(aiScore, playerScore);

  // Depends on playerScore/aiScore (needed for the win check), which are
  // already in PingPongGame's game-loop effect deps, so this doesn't cause
  // any extra effect churn beyond what those score changes already trigger.
  const handleScoreChange = useCallback((scorer) => {
    if (scorer === 'player') {
      const newScore = playerScore + 1;
      setPlayerScore(newScore);
      setPointAnnouncement({ scorer: 'player', playerScore: newScore, aiScore });
      if (checkGameOver(newScore, aiScore)) {
        setGameOver(true);
        setWinner('player');
        setWinStreak(prev => {
          const next = prev + 1;
          localStorage.setItem('pingPongWinStreak', next);
          return next;
        });
      }
    } else {
      const newScore = aiScore + 1;
      setAiScore(newScore);
      setPointAnnouncement({ scorer: 'ai', playerScore, aiScore: newScore });
      if (checkGameOver(newScore, playerScore)) {
        setGameOver(true);
        setWinner('ai');
        setWinStreak(0);
        localStorage.setItem('pingPongWinStreak', '0');
      }
    }
  }, [playerScore, aiScore]);

  // Briefly show the score on screen and hold play while it's up, then let
  // the game resume for the next serve.
  useEffect(() => {
    if (!pointAnnouncement) return;
    const timer = setTimeout(() => setPointAnnouncement(null), 1200);
    return () => clearTimeout(timer);
  }, [pointAnnouncement]);

  const handlePauseToggle = () => {
    setIsPaused((prev) => !prev);
  };

  const handleReset = () => {
    setPlayerScore(0);
    setAiScore(0);
    setGameOver(false);
    setWinner(null);
    setIsPaused(true);
    setGameStarted(false);
    setCountdown(null);
  };

  useEffect(() => {
    if (countdown === null || countdown === 'GO!') return;
    
    // Play sound when countdown number appears
    if (typeof countdown === 'number') {
      playCountdown();
    }
    
    const countdownInterval = setInterval(() => {
      setCountdown((prev) => {
        if (prev === null || prev === 'GO!') return prev;
        if (typeof prev === 'number' && prev > 1) {
          return prev - 1;
        } else if (prev === 1) {
          return 'GO!';
        }
        return prev;
      });
    }, 1000);

    return () => clearInterval(countdownInterval);
  }, [countdown]);

  useEffect(() => {
    if (countdown === 'GO!') {
      // Play "GO!" sound
      playGo();
      
      const timer = setTimeout(() => {
        setCountdown(null);
        setGameStarted(true);
        setIsPaused(false);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleNewGame = () => {
    handleReset();
    
    // Scroll to game container
    setTimeout(() => {
      if (gameContainerRef.current) {
        gameContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
    
    // Start countdown
    setCountdown(3);
  };

  // Play win/lose sound when game ends
  useEffect(() => {
    if (gameOver && winner) {
      if (winner === 'player') {
        playWin();
      } else {
        playLose();
      }
    }
  }, [gameOver, winner]);

  const handleCloseModal = () => {
    setGameOver(false);
    setIsPaused(true);
    setGameStarted(false);
  };

  return (
    <div className="app">
      <div className="app-header">
        <h1 className="game-title">
          <span className="title-dynamic">Dynamic</span>
          <span className="title-ping-pong">Ping Pong</span>
        </h1>
      </div>
      
      <GameInfo
        playerScore={playerScore}
        aiScore={aiScore}
        isPaused={isPaused}
        onPauseToggle={handlePauseToggle}
        onReset={handleReset}
        onNewGame={handleNewGame}
        difficulty={difficulty}
        onDifficultyChange={(diff) => {
          setDifficulty(diff);
          localStorage.setItem('pingPongDifficulty', diff);
        }}
        gameStarted={gameStarted}
        deuce={gameStarted && deuce}
        playerMatchPoint={gameStarted && playerMatchPoint}
        aiMatchPoint={gameStarted && aiMatchPoint}
        winStreak={winStreak}
      />

      {gameOver && (
        <div className="game-over-modal">
          <div className={`modal-content ${winner === 'player' ? 'modal-win' : 'modal-lose'}`}>
            {winner === 'player' && (
              <div className="confetti" aria-hidden="true">
                {Array.from({ length: 24 }).map((_, i) => (
                  <span key={i} className="confetti-piece" style={{ '--i': i }} />
                ))}
              </div>
            )}
            <div className="winner-badge">{winner === 'player' ? '🏆' : '🤖'}</div>
            <h2>{winner === 'player' ? 'You Win!' : 'AI Wins!'}</h2>
            <p className="final-score">
              {playerScore} - {aiScore}
            </p>
            <div className="modal-buttons">
              <button className="game-button" onClick={handleCloseModal}>
                OK
              </button>
              <button className="game-button primary" onClick={handleNewGame}>
                Play Again
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="game-container" ref={gameContainerRef}>
        {countdown !== null && (
          <div className="countdown-overlay">
            <div className="countdown-text">{countdown}</div>
          </div>
        )}
        {pointAnnouncement && !gameOver && (
          <div className="point-overlay">
            <div className={`point-card point-card-${pointAnnouncement.scorer}`}>
              <div className="point-card-label">
                {pointAnnouncement.scorer === 'player' ? 'Point — You' : 'Point — AI'}
              </div>
              <div className="point-card-score">
                <span
                  className={`point-score point-score-player ${
                    pointAnnouncement.scorer === 'player' ? 'point-score-scored' : ''
                  }`}
                >
                  {pointAnnouncement.playerScore}
                </span>
                <span className="point-score-divider">|</span>
                <span
                  className={`point-score point-score-ai ${
                    pointAnnouncement.scorer === 'ai' ? 'point-score-scored' : ''
                  }`}
                >
                  {pointAnnouncement.aiScore}
                </span>
              </div>
            </div>
          </div>
        )}
        <PingPongGame
          onScoreChange={handleScoreChange}
          isPaused={isPaused || gameOver || !gameStarted || !!pointAnnouncement}
          playerScore={playerScore}
          aiScore={aiScore}
          gameStarted={gameStarted}
          difficulty={difficulty}
        />
      </div>
    </div>
  );
}

export default App;

