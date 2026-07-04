/**
 * Sound effects using Web Audio API
 */

let audioContext = null;

/**
 * Initialize audio context (required for Web Audio API)
 */
function initAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioContext;
}

/**
 * Play a beep sound
 * @param {number} frequency - Frequency in Hz
 * @param {number} duration - Duration in milliseconds
 * @param {string} type - Waveform type ('sine', 'square', 'sawtooth', 'triangle')
 * @param {number} volume - Volume (0-1)
 */
export function playBeep(frequency = 440, duration = 100, type = 'square', volume = 0.3) {
  try {
    const ctx = initAudioContext();
    
    // Resume context if suspended (required for user interaction)
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.type = type;
    oscillator.frequency.value = frequency;

    gainNode.gain.setValueAtTime(volume, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration / 1000);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + duration / 1000);
  } catch (error) {
    // Silently fail if audio is not available
    console.warn('Audio playback failed:', error);
  }
}

/**
 * Play paddle hit sound
 * @param {number} speed - Ball speed (affects pitch)
 */
export function playPaddleHit(speed = 5) {
  // Higher speed = higher pitch
  const baseFreq = 200;
  const speedMultiplier = Math.min(speed / 10, 1.5);
  const frequency = baseFreq + (speed * 30 * speedMultiplier);
  
  // Quick, percussive sound
  playBeep(frequency, 50, 'square', 0.25);
  
  // Add a second, shorter beep for richer sound
  setTimeout(() => {
    playBeep(frequency * 1.5, 30, 'square', 0.15);
  }, 10);
}

/**
 * Play wall hit sound
 */
export function playWallHit() {
  playBeep(150, 40, 'sine', 0.2);
}

/**
 * Play score sound
 */
export function playScore() {
  playBeep(400, 200, 'sine', 0.3);
  setTimeout(() => {
    playBeep(500, 200, 'sine', 0.3);
  }, 100);
}

/**
 * Play countdown sound (for numbers 3, 2, 1)
 */
export function playCountdown() {
  playBeep(400, 150, 'sine', 0.4);
}

/**
 * Play "GO!" sound (countdown complete)
 */
export function playGo() {
  // Ascending tone for excitement
  playBeep(500, 100, 'square', 0.5);
  setTimeout(() => {
    playBeep(600, 100, 'square', 0.5);
  }, 80);
  setTimeout(() => {
    playBeep(700, 150, 'square', 0.5);
  }, 160);
}

/**
 * Play victory sound (player wins)
 */
export function playWin() {
  // Happy ascending melody
  playBeep(523.25, 200, 'sine', 0.4); // C
  setTimeout(() => {
    playBeep(659.25, 200, 'sine', 0.4); // E
  }, 150);
  setTimeout(() => {
    playBeep(783.99, 200, 'sine', 0.4); // G
  }, 300);
  setTimeout(() => {
    playBeep(1046.50, 400, 'sine', 0.5); // High C
  }, 450);
}

/**
 * Play defeat sound (AI wins)
 */
export function playLose() {
  // Sad descending melody
  playBeep(523.25, 300, 'sine', 0.4); // C
  setTimeout(() => {
    playBeep(466.16, 300, 'sine', 0.4); // Bb
  }, 250);
  setTimeout(() => {
    playBeep(392.00, 400, 'sine', 0.4); // G
  }, 500);
}

