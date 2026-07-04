export default function GameInfo({ playerScore, aiScore, isPaused, onPauseToggle, onReset, onNewGame, difficulty, onDifficultyChange, gameStarted }) {
  return (
    <div className="game-info">
      <div className="score-container">
        <div className="score-box">
          <div className="score-label">Player</div>
          <div className="score-value">{playerScore}</div>
        </div>
        <div className="score-separator">-</div>
        <div className="score-box">
          <div className="score-label">AI</div>
          <div className="score-value">{aiScore}</div>
        </div>
      </div>
      
      <div className="difficulty-selector">
        <div className="difficulty-label">Difficulty:</div>
        <div className="difficulty-buttons">
          <button
            className={`difficulty-button ${difficulty === 'easy' ? 'active' : ''}`}
            onClick={() => onDifficultyChange('easy')}
            disabled={gameStarted}
          >
            Easy
          </button>
          <button
            className={`difficulty-button ${difficulty === 'normal' ? 'active' : ''}`}
            onClick={() => onDifficultyChange('normal')}
            disabled={gameStarted}
          >
            Normal
          </button>
          <button
            className={`difficulty-button ${difficulty === 'hard' ? 'active' : ''}`}
            onClick={() => onDifficultyChange('hard')}
            disabled={gameStarted}
          >
            Hard
          </button>
        </div>
      </div>
      
      <div className="controls-container">
        <button className="game-button" onClick={onPauseToggle} disabled={!gameStarted}>
          {isPaused ? 'Resume' : 'Pause'}
        </button>
        <button className="game-button" onClick={onReset} disabled={!gameStarted}>
          Reset
        </button>
        <button className="game-button" onClick={onNewGame}>
          New Game
        </button>
      </div>
      
      <div className="instructions">
        <p>Use mouse or arrow keys (W/S) to move your paddle</p>
      </div>
    </div>
  );
}

