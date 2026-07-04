import { useState, useRef, useEffect } from 'react';
import PingPongGame from './components/PingPongGame';
import GameInfo from './components/GameInfo';
import { playCountdown, playGo, playWin, playLose } from './utils/sounds';

const WINNING_SCORE = 10;

function App() {
  const [playerScore, setPlayerScore] = useState(0);
  const [aiScore, setAiScore] = useState(0);
  const [isPaused, setIsPaused] = useState(true);
  const [gameOver, setGameOver] = useState(false);
  const [winner, setWinner] = useState(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [difficulty, setDifficulty] = useState('normal');
  const gameContainerRef = useRef(null);

  const handleScoreChange = (scorer) => {
    if (scorer === 'player') {
      setPlayerScore((prev) => {
        const newScore = prev + 1;
        if (newScore >= WINNING_SCORE) {
          setGameOver(true);
          setWinner('player');
        }
        return newScore;
      });
    } else {
      setAiScore((prev) => {
        const newScore = prev + 1;
        if (newScore >= WINNING_SCORE) {
          setGameOver(true);
          setWinner('ai');
        }
        return newScore;
      });
    }
  };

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

  const handleGameOver = () => {
    // This can be used for additional game over logic if needed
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
        onDifficultyChange={setDifficulty}
        gameStarted={gameStarted}
      />

      {gameOver && (
        <div className="game-over-modal">
          <div className="modal-content">
            <h2>Game Over!</h2>
            <p className="winner-text">
              {winner === 'player' ? '🎉 You Win!' : '🤖 AI Wins!'}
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
        <PingPongGame
          onScoreChange={handleScoreChange}
          isPaused={isPaused || gameOver || !gameStarted}
          onGameOver={handleGameOver}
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

