(() => {
  'use strict';

  // --- DOM Elements ---
  const cardEl = document.getElementById('musicBoxCard');
  const statusBadgeEl = document.getElementById('statusBadge');
  const statusTextEl = document.getElementById('statusText');
  const timerRingWrapperEl = document.getElementById('timerRingWrapper');
  const progressRingBarEl = document.getElementById('progressRingBar');
  const timerDisplayEl = document.getElementById('timerDisplay');
  const timerSubtextEl = document.getElementById('timerSubtext');
  const volumeMeterEl = document.getElementById('volumeMeter');
  const volumeBars = Array.from(volumeMeterEl.querySelectorAll('.volume-bar'));
  const messageBannerEl = document.getElementById('messageBanner');

  const minutesInput = document.getElementById('minutesInput');
  const secondsInput = document.getElementById('secondsInput');
  const commuteInput = document.getElementById('commuteInput');
  const melodySelect = document.getElementById('melodySelect');
  const ledToggle = document.getElementById('ledToggle');

  const startBtn = document.getElementById('startBtn');
  const testBtn = document.getElementById('testBtn');
  const snoozeBtn = document.getElementById('snoozeBtn');
  const packUpBtn = document.getElementById('packUpBtn');
  const resetBtn = document.getElementById('resetBtn');

  // --- Constants ---
  const RING_RADIUS = 102;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
  progressRingBarEl.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
  progressRingBarEl.style.strokeDashoffset = '0';

  // --- Web Audio API Music Box Synthesizer ---
  const MELODIES = {
    lullaby: {
      name: 'Soft Lullaby',
      stepMs: 520,
      timbre: 'lullaby',
      // Gentle F-major rocking lullaby (Hz, beat length multiplier)
      notes: [
        { freq: 349.23, dur: 1.0 }, // F4
        { freq: 440.00, dur: 1.0 }, // A4
        { freq: 523.25, dur: 1.8 }, // C5
        { freq: 587.33, dur: 1.0 }, // D5
        { freq: 523.25, dur: 1.0 }, // C5
        { freq: 440.00, dur: 1.8 }, // A4
        { freq: 392.00, dur: 1.0 }, // G4
        { freq: 466.16, dur: 1.0 }, // Bb4
        { freq: 440.00, dur: 1.4 }, // A4
        { freq: 392.00, dur: 1.0 }, // G4
        { freq: 349.23, dur: 2.2 }, // F4
        { freq: 0, dur: 0.8 },      // gentle breath
      ],
    },
    twilight: {
      name: 'Twilight Chime',
      stepMs: 600,
      timbre: 'chime',
      // Shimmering Cmaj9 / Lydian evening chimes
      notes: [
        { freq: 523.25, dur: 1.2 }, // C5
        { freq: 659.25, dur: 1.1 }, // E5
        { freq: 783.99, dur: 1.3 }, // G5
        { freq: 987.77, dur: 1.6 }, // B5
        { freq: 1174.66, dur: 1.8 }, // D6
        { freq: 987.77, dur: 1.1 }, // B5
        { freq: 783.99, dur: 1.2 }, // G5
        { freq: 739.99, dur: 1.1 }, // F#5
        { freq: 659.25, dur: 1.6 }, // E5
        { freq: 587.33, dur: 1.4 }, // D5
        { freq: 523.25, dur: 2.2 }, // C5
        { freq: 0, dur: 1.0 },
      ],
    },
    'gentle-box': {
      name: 'Gentle Box',
      stepMs: 410,
      timbre: 'musicbox',
      // Classic delicate G-major clockwork music box
      notes: [
        { freq: 783.99, dur: 1.0 }, // G5
        { freq: 987.77, dur: 1.0 }, // B5
        { freq: 1174.66, dur: 1.5 }, // D6
        { freq: 987.77, dur: 0.8 }, // B5
        { freq: 880.00, dur: 1.2 }, // A5
        { freq: 1046.50, dur: 1.2 }, // C6
        { freq: 987.77, dur: 1.0 }, // B5
        { freq: 783.99, dur: 1.0 }, // G5
        { freq: 659.25, dur: 1.0 }, // E5
        { freq: 880.00, dur: 1.2 }, // A5
        { freq: 739.99, dur: 1.2 }, // F#5
        { freq: 783.99, dur: 2.4 }, // G5
        { freq: 0, dur: 0.9 },
      ],
    },
  };

  class MusicBoxSynth {
    constructor(onNoteHit, onVolumeUpdate) {
      this.ctx = null;
      this.masterGain = null;
      this.filter = null;
      this.delayNode = null;
      this.delayFeedback = null;
      this.isPlaying = false;
      this.currentKey = 'lullaby';
      this.noteIndex = 0;
      this.nextNoteTimer = null;
      this.volumeInterval = null;
      this.activeVoices = new Set();
      this.playStartTime = 0;
      this.onNoteHit = onNoteHit;
      this.onVolumeUpdate = onVolumeUpdate;

      this.minGain = 0.08;
      this.maxGain = 0.56;
      this.rampDurationSec = 26;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.0001;

        this.filter = this.ctx.createBiquadFilter();
        this.filter.type = 'lowpass';
        this.filter.frequency.value = 3400;
        this.filter.Q.value = 0.7;

        // Subtle warm echo for music-box shimmer
        this.delayNode = this.ctx.createDelay(1.0);
        this.delayNode.delayTime.value = 0.28;

        this.delayFeedback = this.ctx.createGain();
        this.delayFeedback.gain.value = 0.22;

        const delayWet = this.ctx.createGain();
        delayWet.gain.value = 0.24;

        this.filter.connect(this.masterGain);
        this.filter.connect(this.delayNode);
        this.delayNode.connect(this.delayFeedback);
        this.delayFeedback.connect(this.delayNode);
        this.delayNode.connect(delayWet);
        delayWet.connect(this.masterGain);

        this.masterGain.connect(this.ctx.destination);
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    start(melodyKey) {
      this.ensureContext();
      this.currentKey = MELODIES[melodyKey] ? melodyKey : 'lullaby';

      if (this.isPlaying) {
        this.noteIndex = 0;
        return;
      }

      this.isPlaying = true;
      this.noteIndex = 0;
      this.playStartTime = Date.now();

      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(0.0001, now);
      this.masterGain.gain.linearRampToValueAtTime(this.minGain, now + 0.35);
      this.masterGain.gain.linearRampToValueAtTime(this.maxGain, now + this.rampDurationSec);

      this.startVolumeTracking();
      this.scheduleNextNote();
    }

    setMelody(melodyKey) {
      if (!MELODIES[melodyKey]) return;
      this.currentKey = melodyKey;

      if (this.isPlaying) {
        if (this.nextNoteTimer) {
          clearTimeout(this.nextNoteTimer);
          this.nextNoteTimer = null;
        }
        this.stopActiveVoices(0.03);
        this.noteIndex = 0;
        this.scheduleNextNote();
      }
    }

    stopActiveVoices(fadeSec = 0.03) {
      if (!this.ctx) {
        this.activeVoices.clear();
        return;
      }

      const now = this.ctx.currentTime;
      const stopAt = now + fadeSec + 0.01;

      this.activeVoices.forEach((voice) => {
        const { voiceGain, oscs } = voice;
        voiceGain.gain.cancelScheduledValues(now);
        voiceGain.gain.setValueAtTime(Math.max(voiceGain.gain.value, 0.0001), now);
        voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);

        oscs.forEach((osc) => {
          try {
            osc.stop(stopAt);
          } catch (_) {
            // Oscillator may have already stopped
          }
        });
      });

      this.activeVoices.clear();
    }

    stop(immediate = false) {
      if (!this.isPlaying) return;
      this.isPlaying = false;

      if (this.nextNoteTimer) {
        clearTimeout(this.nextNoteTimer);
        this.nextNoteTimer = null;
      }
      if (this.volumeInterval) {
        clearInterval(this.volumeInterval);
        this.volumeInterval = null;
      }

      const fadeSec = immediate ? 0.03 : 0.35;
      this.stopActiveVoices(fadeSec);

      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
        this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
      }

      if (this.onVolumeUpdate) {
        this.onVolumeUpdate(0);
      }
    }

    startVolumeTracking() {
      if (this.volumeInterval) clearInterval(this.volumeInterval);
      const update = () => {
        if (!this.isPlaying) return;
        const elapsedSec = (Date.now() - this.playStartTime) / 1000;
        const progress = Math.min(1, Math.max(0.08, elapsedSec / this.rampDurationSec));
        if (this.onVolumeUpdate) {
          this.onVolumeUpdate(progress);
        }
      };
      update();
      this.volumeInterval = setInterval(update, 350);
    }

    scheduleNextNote() {
      if (!this.isPlaying) return;

      const melody = MELODIES[this.currentKey];
      const note = melody.notes[this.noteIndex % melody.notes.length];
      this.noteIndex += 1;

      if (note.freq > 0) {
        this.playVoice(note.freq, melody.timbre);
        if (this.onNoteHit) {
          this.onNoteHit();
        }
      }

      const delayMs = Math.round(melody.stepMs * note.dur);
      this.nextNoteTimer = setTimeout(() => this.scheduleNextNote(), delayMs);
    }

    playVoice(freq, timbre) {
      if (!this.ctx || !this.filter) return;
      const now = this.ctx.currentTime;

      const voiceGain = this.ctx.createGain();
      voiceGain.connect(this.filter);

      const registerVoice = (osc1, osc2) => {
        const voice = { voiceGain, oscs: [osc1, osc2] };
        this.activeVoices.add(voice);
        osc1.onended = () => {
          this.activeVoices.delete(voice);
          try {
            voiceGain.disconnect();
          } catch (_) {
            // Already disconnected
          }
        };
      };

      if (timbre === 'lullaby') {
        // Warm mellow fundamental + gentle triangle harmonic
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const overtoneGain = this.ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(freq, now);

        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(freq * 2, now);
        overtoneGain.gain.setValueAtTime(0.12, now);

        voiceGain.gain.setValueAtTime(0.0001, now);
        voiceGain.gain.linearRampToValueAtTime(0.42, now + 0.03);
        voiceGain.gain.exponentialRampToValueAtTime(0.0008, now + 1.65);

        osc1.connect(voiceGain);
        osc2.connect(overtoneGain);
        overtoneGain.connect(voiceGain);

        registerVoice(osc1, osc2);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 1.7);
        osc2.stop(now + 1.7);
      } else if (timbre === 'chime') {
        // Shimmering bell-like wind chime with airy decay
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const overtoneGain = this.ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(freq, now);

        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2.756, now);
        overtoneGain.gain.setValueAtTime(0.09, now);
        overtoneGain.gain.exponentialRampToValueAtTime(0.0005, now + 1.2);

        voiceGain.gain.setValueAtTime(0.0001, now);
        voiceGain.gain.linearRampToValueAtTime(0.34, now + 0.012);
        voiceGain.gain.exponentialRampToValueAtTime(0.0006, now + 2.3);

        osc1.connect(voiceGain);
        osc2.connect(overtoneGain);
        overtoneGain.connect(voiceGain);

        registerVoice(osc1, osc2);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 2.35);
        osc2.stop(now + 2.35);
      } else {
        // Gentle Box: crisp plucked music-box tine
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const overtoneGain = this.ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(freq, now);

        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(freq * 3, now);
        overtoneGain.gain.setValueAtTime(0.11, now);
        overtoneGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.45);

        voiceGain.gain.setValueAtTime(0.0001, now);
        voiceGain.gain.linearRampToValueAtTime(0.36, now + 0.007);
        voiceGain.gain.exponentialRampToValueAtTime(0.0007, now + 1.45);

        osc1.connect(voiceGain);
        osc2.connect(overtoneGain);
        overtoneGain.connect(voiceGain);

        registerVoice(osc1, osc2);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 1.5);
        osc2.stop(now + 1.5);
      }
    }
  }

  // --- App State ---
  let appState = 'idle'; // 'idle' | 'counting' | 'paused' | 'ringing'
  let totalDurationMs = 10000;
  let remainingMs = 10000;
  let endTimestamp = 0;
  let tickInterval = null;
  let notePulseTimeout = null;
  let bannerTimeout = null;

  const synth = new MusicBoxSynth(
    () => triggerNoteGlowPulse(),
    (level) => updateVolumeMeter(level)
  );

  // --- Helpers ---
  function sanitizeInt(inputEl, min, max) {
    const parsed = parseInt(inputEl.value, 10);
    if (Number.isNaN(parsed)) return min;
    return Math.min(max, Math.max(min, parsed));
  }

  function normalizeInputs() {
    minutesInput.value = sanitizeInt(minutesInput, 0, 999);
    secondsInput.value = sanitizeInt(secondsInput, 0, 59);
    commuteInput.value = sanitizeInt(commuteInput, 0, 180);
  }

  function getConfiguredTiming() {
    const mins = sanitizeInt(minutesInput, 0, 999);
    const secs = sanitizeInt(secondsInput, 0, 59);
    const commuteMins = sanitizeInt(commuteInput, 0, 180);

    const rawTotalSec = mins * 60 + secs;
    const commuteSec = commuteMins * 60;
    const effectiveSec = Math.max(0, rawTotalSec - commuteSec);

    return {
      mins,
      secs,
      commuteMins,
      rawTotalSec,
      commuteSec,
      effectiveSec,
    };
  }

  function formatTime(ms) {
    const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  function setStatus(type, text) {
    statusBadgeEl.className = `status-badge status-${type}`;
    statusTextEl.textContent = text;
  }

  function setProgressRing(fractionRemaining) {
    const clamped = Math.min(1, Math.max(0, fractionRemaining));
    const offset = RING_CIRCUMFERENCE * (1 - clamped);
    progressRingBarEl.style.strokeDashoffset = `${offset}`;
  }

  function showBanner(text, isFarewell = false, autoHideMs = 0) {
    if (bannerTimeout) {
      clearTimeout(bannerTimeout);
      bannerTimeout = null;
    }

    if (!text) {
      messageBannerEl.className = 'message-banner';
      messageBannerEl.textContent = '';
      return;
    }

    messageBannerEl.textContent = text;
    messageBannerEl.className = `message-banner visible${isFarewell ? ' farewell' : ''}`;

    if (autoHideMs > 0) {
      bannerTimeout = setTimeout(() => {
        messageBannerEl.classList.remove('visible');
      }, autoHideMs);
    }
  }

  function updateLedVisuals() {
    const shouldGlow = appState === 'ringing' && ledToggle.checked;
    cardEl.classList.toggle('led-active', shouldGlow);
    timerRingWrapperEl.classList.toggle('is-glowing', shouldGlow);
    timerRingWrapperEl.classList.toggle('is-counting', appState === 'counting');
  }

  function triggerNoteGlowPulse() {
    if (!(appState === 'ringing' && ledToggle.checked)) return;

    cardEl.classList.add('note-hit');
    timerRingWrapperEl.classList.add('note-hit');
    if (notePulseTimeout) clearTimeout(notePulseTimeout);
    notePulseTimeout = setTimeout(() => {
      cardEl.classList.remove('note-hit');
      timerRingWrapperEl.classList.remove('note-hit');
    }, 220);
  }

  function updateVolumeMeter(progress) {
    if (progress <= 0) {
      volumeMeterEl.classList.remove('visible');
      volumeBars.forEach((bar) => bar.classList.remove('lit'));
      return;
    }

    volumeMeterEl.classList.add('visible');
    const litCount = Math.max(1, Math.min(volumeBars.length, Math.ceil(progress * volumeBars.length)));
    volumeBars.forEach((bar, idx) => {
      bar.classList.toggle('lit', idx < litCount);
    });
  }

  function syncIdlePreview() {
    const cfg = getConfiguredTiming();
    totalDurationMs = cfg.effectiveSec * 1000;
    remainingMs = totalDurationMs;
    timerDisplayEl.textContent = formatTime(remainingMs);
    setProgressRing(1);

    if (cfg.commuteMins > 0) {
      if (cfg.effectiveSec === 0 && cfg.rawTotalSec > 0) {
        timerSubtextEl.textContent = `${cfg.commuteMins}m commute covers timer`;
      } else {
        timerSubtextEl.textContent = `Includes ${cfg.commuteMins}m commute buffer`;
      }
    } else {
      timerSubtextEl.textContent = 'Ready when you are';
    }
  }

  function stopCountdownInterval() {
    if (tickInterval) {
      clearInterval(tickInterval);
      tickInterval = null;
    }
  }

  function triggerAlarm(subtext = 'Gentle melody playing') {
    stopCountdownInterval();
    appState = 'ringing';
    remainingMs = 0;

    timerDisplayEl.textContent = '00:00';
    timerSubtextEl.textContent = subtext;
    setProgressRing(1);
    setStatus('ringing', 'Time to Go Home!');
    startBtn.textContent = 'Start Timer';
    showBanner('');
    updateLedVisuals();

    synth.start(melodySelect.value);
  }

  function beginCountdown(durationMs, subtext) {
    synth.stop();
    stopCountdownInterval();

    if (durationMs <= 0) {
      triggerAlarm('Time to head out now');
      return;
    }

    appState = 'counting';
    totalDurationMs = durationMs;
    remainingMs = durationMs;
    endTimestamp = Date.now() + remainingMs;

    setStatus('counting', 'Counting Down');
    timerSubtextEl.textContent = subtext;
    startBtn.textContent = 'Pause Timer';
    updateLedVisuals();
    updateCountdownTick();

    tickInterval = setInterval(updateCountdownTick, 100);
  }

  function updateCountdownTick() {
    if (appState !== 'counting') return;

    remainingMs = Math.max(0, endTimestamp - Date.now());
    timerDisplayEl.textContent = formatTime(remainingMs);
    setProgressRing(totalDurationMs > 0 ? remainingMs / totalDurationMs : 0);

    if (remainingMs <= 0) {
      triggerAlarm('Gentle melody playing');
    }
  }

  // --- Event Handlers ---
  startBtn.addEventListener('click', () => {
    showBanner('');

    if (appState === 'counting') {
      // Pause
      stopCountdownInterval();
      remainingMs = Math.max(0, endTimestamp - Date.now());
      appState = 'paused';
      setStatus('idle', 'Idle');
      timerSubtextEl.textContent = 'Timer paused';
      startBtn.textContent = 'Resume Timer';
      updateLedVisuals();
      return;
    }

    if (appState === 'paused') {
      // Resume
      appState = 'counting';
      endTimestamp = Date.now() + remainingMs;
      setStatus('counting', 'Counting Down');
      timerSubtextEl.textContent = 'Counting down gently';
      startBtn.textContent = 'Pause Timer';
      updateLedVisuals();
      tickInterval = setInterval(updateCountdownTick, 100);
      return;
    }

    // Start fresh from inputs
    normalizeInputs();
    const cfg = getConfiguredTiming();
    if (cfg.rawTotalSec <= 0) {
      if (appState === 'ringing') {
        synth.stop();
        stopCountdownInterval();
        appState = 'idle';
        setStatus('idle', 'Idle');
        startBtn.textContent = 'Start Timer';
        updateLedVisuals();
      }
      syncIdlePreview();
      showBanner('Please enter a duration greater than 0 seconds.', false, 4000);
      secondsInput.focus();
      return;
    }

    const subtext =
      cfg.commuteMins > 0
        ? `Includes ${cfg.commuteMins}m commute buffer`
        : 'Counting down gently';
    beginCountdown(cfg.effectiveSec * 1000, subtext);
  });

  testBtn.addEventListener('click', () => {
    const melodyName = MELODIES[melodySelect.value]?.name || 'Melody';
    triggerAlarm(`Playing ${melodyName}`);
  });

  snoozeBtn.addEventListener('click', () => {
    synth.stop();
    const fiveMinMs = 5 * 60 * 1000;
    showBanner('Snoozed for 5 minutes', false, 3500);
    beginCountdown(fiveMinMs, 'Snoozed · 5 min reminder');
  });

  packUpBtn.addEventListener('click', () => {
    synth.stop();
    stopCountdownInterval();
    appState = 'idle';

    setStatus('idle', 'Idle');
    startBtn.textContent = 'Start Timer';
    syncIdlePreview();
    updateLedVisuals();
    showBanner('Safe travels home!', true);
  });

  resetBtn.addEventListener('click', () => {
    synth.stop(true);
    stopCountdownInterval();
    appState = 'idle';

    if (notePulseTimeout) {
      clearTimeout(notePulseTimeout);
      notePulseTimeout = null;
    }
    cardEl.classList.remove('note-hit');
    timerRingWrapperEl.classList.remove('note-hit');

    minutesInput.value = '0';
    secondsInput.value = '10';
    commuteInput.value = '0';

    setStatus('idle', 'Idle');
    startBtn.textContent = 'Start Timer';
    showBanner('');
    syncIdlePreview();
    updateLedVisuals();
  });

  melodySelect.addEventListener('change', () => {
    synth.setMelody(melodySelect.value);
    if (appState === 'ringing') {
      const melodyName = MELODIES[melodySelect.value]?.name || 'Melody';
      timerSubtextEl.textContent = `Playing ${melodyName}`;
    }
  });

  ledToggle.addEventListener('change', () => {
    updateLedVisuals();
  });

  [minutesInput, secondsInput, commuteInput].forEach((inputEl) => {
    inputEl.addEventListener('input', () => {
      if (appState === 'idle') {
        syncIdlePreview();
      }
    });

    inputEl.addEventListener('blur', () => {
      if (inputEl === minutesInput) inputEl.value = sanitizeInt(inputEl, 0, 999);
      if (inputEl === secondsInput) inputEl.value = sanitizeInt(inputEl, 0, 59);
      if (inputEl === commuteInput) inputEl.value = sanitizeInt(inputEl, 0, 180);
      if (appState === 'idle') {
        syncIdlePreview();
      }
    });
  });

  // --- Initial Render ---
  syncIdlePreview();
  updateLedVisuals();
})();
