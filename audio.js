// Plays the original TIC-80 cartridge's four-channel score and 60 Hz sound envelopes.
(() => {
  'use strict';

  const sampleRate = 24000;
  const tickSamples = sampleRate / 60;
  const noteNames = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'];

  function signed(value, bits) {
    return value >= 2 ** (bits - 1) ? value - 2 ** bits : value;
  }

  function envelopeStep(position, loop) {
    const start = loop & 15;
    const size = loop >> 4;
    if (size && position >= start) return start + ((position - start) % size);
    return Math.min(29, position);
  }

  function readWaves(bytes) {
    return Array.from({ length: 16 }, (_, index) => {
      const wave = Array.from({ length: 32 }, (_, sample) => {
        const byte = bytes[index * 16 + (sample >> 1)] || 0;
        return (byte >> (4 * (sample % 2))) & 15;
      });
      // The cartridge uses an empty waveform slot as the noise generator.
      return wave.some((value) => value !== 0) ? wave : null;
    });
  }

  function renderNote(output, start, ticks, bytes, waves, id, note, volume) {
    const base = id * 66;
    const settings = bytes[base + 60] || 0;
    const speed = signed((settings >> 4) & 7, 3);
    const reverse = settings & 128 ? -1 : 1;
    const pitchScale = settings & 8 ? 16 : 1;
    const loops = bytes.subarray(base + 62, base + 66);
    let phase = 0;
    let noise = 1;
    for (let tick = 0; tick < ticks; tick++) {
      const pos = speed >= 0 ? tick * (1 + speed) : Math.floor(tick / (1 - speed));
      const wave = waves[bytes[base + 2 * envelopeStep(pos, loops[0])] >> 4];
      const level = 15 - (bytes[base + 2 * envelopeStep(pos, loops[1])] & 15);
      const amplitude = (level * volume) / 225;
      if (!amplitude) continue;
      const arp = (bytes[base + 2 * envelopeStep(pos, loops[2]) + 1] & 15) * reverse;
      const pitch = signed(bytes[base + 2 * envelopeStep(pos, loops[3]) + 1] >> 4, 4);
      const hz = Math.max(1, Math.round(440 * 2 ** ((note + arp - 57) / 12)) + pitch * pitchScale);
      const step = wave ? (hz * 32) / sampleRate : (hz * 16) / sampleRate;
      const begin = start + tick * tickSamples;
      const end = Math.min(output.length, begin + tickSamples);
      for (let sample = begin; sample < end; sample++) {
        if (wave) {
          output[sample] += (wave[Math.floor(phase) % 32] / 7.5 - 1) * amplitude;
          phase = (phase + step) % 32;
        } else {
          phase += step;
          while (phase >= 1) {
            noise = ((noise & 1) * 0x6000) ^ (noise >> 1);
            phase--;
          }
          output[sample] += noise & 1 ? amplitude : -amplitude;
        }
      }
    }
  }

  function renderTrack(context, cart, waves, trackId) {
    const offset = trackId * 51;
    const tempo = 150 + signed(cart.tracks[offset + 48] || 0, 8);
    const speed = 6 + signed(cart.tracks[offset + 50] || 0, 8);
    const rows = 64 - (cart.tracks[offset + 49] || 0);
    const rowTick = (row) => Math.ceil((row * 900 * speed) / (tempo * 6));
    const frameTicks = rowTick(rows);
    const frames = [];
    for (let frame = 0; frame < 16; frame++) {
      const index = offset + frame * 3;
      const packed = cart.tracks[index] | (cart.tracks[index + 1] << 8) | (cart.tracks[index + 2] << 16);
      if (!packed) break;
      frames.push(packed);
    }
    if (!frames.length) return null;
    const buffer = context.createBuffer(1, frames.length * frameTicks * tickSamples, sampleRate);
    const output = buffer.getChannelData(0);
    frames.forEach((packed, frame) => {
      for (let channel = 0; channel < 4; channel++) {
        const pattern = (packed >> (channel * 6)) & 63;
        if (!pattern) continue;
        let voice;
        for (let row = 0; row <= rows; row++) {
          const index = ((pattern - 1) * 64 + row) * 3;
          const first = cart.patterns[index] || 0;
          const key = first & 15;
          if (!key && row < rows) continue;
          const tick = rowTick(row);
          if (voice) {
            const start = (frame * frameTicks + voice.tick) * tickSamples;
            renderNote(output, start, tick - voice.tick, cart.sfx, waves, voice.id, voice.note, voice.volume);
          }
          voice = null;
          if (row < rows && key >= 4) {
            const last = cart.patterns[index + 2];
            voice = {
              tick,
              id: (last & 31) | ((cart.patterns[index + 1] >> 7) << 5),
              note: key - 4 + (last >> 5) * 12,
              volume: 15 - (first >> 4)
            };
          }
        }
      }
    });
    return buffer;
  }

  window.createGameAudio = function () {
    let context, gain, waves, musicSource, effectSource;
    let muted = false;
    let paused = false;
    let track = -1;
    const buffers = new Map();

    function play(key, makeBuffer, loop) {
      let buffer = buffers.get(key);
      if (!buffer) {
        buffer = makeBuffer();
        if (!buffer) return;
        buffers.set(key, buffer);
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = loop;
      source.connect(gain);
      source.onended = () => source.disconnect();
      source.start();
      return source;
    }

    function startMusic() {
      if (context && track >= 0) {
        musicSource = play(
          'track-' + track,
          () => renderTrack(context, window.MadCartridge, waves, track),
          true
        );
      }
    }

    function stop(source) {
      if (source) source.stop();
    }

    return {
      unlock() {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        if (!context) {
          context = new Audio();
          waves = readWaves(window.MadCartridge.waves);
          gain = context.createGain();
          gain.gain.value = muted ? 0 : 0.15;
          gain.connect(context.destination);
          if (paused) context.suspend().catch(() => {});
          startMusic();
        }
        if (!paused && context.state !== 'running') return context.resume().catch(() => {});
      },
      setMuted(value) {
        muted = Boolean(value);
        if (gain) gain.gain.setTargetAtTime(muted ? 0 : 0.15, context.currentTime, 0.008);
      },
      setPaused(value) {
        value = Boolean(value);
        if (paused === value) return;
        paused = value;
        if (context) (paused ? context.suspend() : context.resume()).catch(() => {});
      },
      music(id = -1) {
        if (id === track) return;
        stop(musicSource);
        musicSource = null;
        track = id;
        startMusic();
      },
      sfx(id, note, duration) {
        if (!context || paused || muted || id < 0 || id > 11) return;
        const bytes = window.MadCartridge.sfx;
        const base = id * 66;
        const settings = bytes[base + 60];
        let pitch = (settings & 7) * 12 + (bytes[base + 61] & 15);
        if (typeof note === 'string') {
          const letter = noteNames.indexOf(note.slice(0, 2));
          if (letter >= 0) pitch = (Number(note[2]) - 1) * 12 + letter;
        } else if (Number.isFinite(note)) {
          pitch = note;
        }
        const speed = signed((settings >> 4) & 7, 3);
        const normalLength = speed < 0 ? 30 * (1 - speed) : Math.ceil(30 / (1 + speed));
        const ticks = duration > 0 ? duration : normalLength;
        stop(effectSource);
        effectSource = play(
          'effect-' + [id, pitch, ticks].join('-'),
          () => {
            const buffer = context.createBuffer(1, ticks * tickSamples, sampleRate);
            renderNote(buffer.getChannelData(0), 0, ticks, bytes, waves, id, pitch, 15);
            return buffer;
          },
          false
        );
      }
    };
  };
})();
