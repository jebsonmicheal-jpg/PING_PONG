export default function GameInfo({
  playerScore,
  aiScore,
  isPaused,
  onPauseToggle,
  onReset,
  onNewGame,
  difficulty,
  onDifficultyChange,
  gameStarted,
  deuce,
  playerMatchPoint,
  aiMatchPoint,
  winStreak = 0,
}) {
  const banner = deuce
    ? { text: 'Deuce', className: 'status-banner-deuce' }
    : playerMatchPoint
    ? { text: 'Match Point', className: 'status-banner-player' }
    : aiMatchPoint
    ? { text: 'Match Point — AI', className: 'status-banner-ai' }
    : null;

  return (
    <div className="game-info">
      <div className="score-container">
        <div className="score-box">
          <div className="score-label">Player</div>
          {/* key={playerScore} remounts the element on every score change,
              which restarts the CSS pop animation defined for it */}
          <div className="score-value" key={playerScore}>{playerScore}</div>
        </div>
        <div className="score-separator">-</div>
        <div className="score-box">
          <div className="score-label">AI</div>
          <div className="score-value" key={aiScore}>{aiScore}</div>
        </div>
      </div>

      <div className={`status-banner ${banner ? banner.className : 'status-banner-hidden'}`}>
        {banner ? banner.text : ' '}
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
        <p>Move your paddle with the mouse, touch, or Arrow Up/Down (W/S)</p>
        {winStreak > 0 && <p className="win-streak" style={{color: '#ffd166', marginTop: '10px', fontWeight: 'bold', letterSpacing: '1px'}}>🔥 Win Streak: {winStreak} 🔥</p>}
      </div>
    </div>
  );
}

