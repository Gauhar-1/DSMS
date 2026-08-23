// ============================================================
// Audio Feedback Utility
// Uses Web Audio API for scanner/action feedback
// ============================================================

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!audioContext) {
    audioContext = new AudioContext();
  }
  return audioContext;
}

/**
 * Play a success beep — single high-pitch tone
 */
export function playSuccessBeep(): void {
  try {
    const ctx = getAudioContext();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(1200, ctx.currentTime); // High pitch
    gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.15);
  } catch {
    // Audio not supported
  }
}

/**
 * Play an error buzz — double low-tone buzz
 */
export function playErrorBuzz(): void {
  try {
    const ctx = getAudioContext();

    // First buzz
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.type = 'square';
    osc1.frequency.setValueAtTime(300, ctx.currentTime);
    gain1.gain.setValueAtTime(0.3, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.12);

    // Second buzz (delayed)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(250, ctx.currentTime + 0.18);
    gain2.gain.setValueAtTime(0.3, ctx.currentTime + 0.18);
    gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.30);
    osc2.start(ctx.currentTime + 0.18);
    osc2.stop(ctx.currentTime + 0.30);
  } catch {
    // Audio not supported
  }
}

/**
 * Trigger vibration feedback
 */
export function vibrateSuccess(): void {
  try {
    navigator?.vibrate?.(100);
  } catch {
    // Vibration not supported
  }
}

export function vibrateError(): void {
  try {
    navigator?.vibrate?.([100, 50, 100]);
  } catch {
    // Vibration not supported
  }
}

/**
 * Combined feedback helpers
 */
export function feedbackSuccess(): void {
  playSuccessBeep();
  vibrateSuccess();
}

export function feedbackError(): void {
  playErrorBuzz();
  vibrateError();
}
