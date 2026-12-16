export function createAudio(initiallyOn = true, musicOn = false) {
  let context, master, music, enabled = initiallyOn, musicEnabled = musicOn;
  let timer, nextBeat = 0, beat = 0;
  let paper, unlocking, entranceGeneration = 0;
  let collecting = false;
  const entranceSources = new Set();
  const entranceCues = ['tide', 'storm', 'dawn', 'surge', 'phoenix', 'blossom', 'starlight'];
  function own(source) {
    if (!collecting) return;
    entranceSources.add(source);
    source.addEventListener('ended', () => entranceSources.delete(source), { once: true });
  }
  const open = () => {
    if (!enabled && !musicEnabled) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!context) {
      context = new Audio();
      master = context.createGain();
      master.gain.value = enabled ? 0.42 : 0;
      master.connect(context.destination);
      music = context.createGain();
      music.gain.value = musicEnabled ? .25 : 0;
      music.connect(context.destination);
      paper = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = paper.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (context.state !== 'running') {
      unlocking ||= context.resume().then(() => { if (timer == null) updateMusic(); })
        .catch(() => {}).finally(() => { unlocking = undefined; });
    } else if (timer == null) updateMusic();
  };
  function tone(hz, at, length, volume, end = hz, shape = 'sine', bus = master) {
    const source = context.createOscillator(), gain = context.createGain();
    source.type = shape;
    source.frequency.setValueAtTime(hz, at);
    source.frequency.exponentialRampToValueAtTime(end, at + length);
    gain.gain.setValueAtTime(0.001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + Math.min(0.025, length / 4));
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    source.connect(gain).connect(bus);
    source.start(at);
    source.stop(at + length);
    own(source);
  }
  const phrase = [220, 329.63, 392, 440, 329.63, 0, 261.63, 293.66, 329.63, 392, 293.66, 220, 0, 261.63, 293.66, 0];
  function updateMusic() {
    clearInterval(timer);
    timer = undefined;
    if (!musicEnabled || document.hidden || context?.state !== 'running') return;
    nextBeat = context.currentTime + .05;
    const schedule = () => {
      if (nextBeat < context.currentTime) nextBeat = context.currentTime + .02;
      while (nextBeat < context.currentTime + .18) {
        const hz = phrase[beat % phrase.length];
        if (hz) {
          tone(hz, nextBeat, 1.85, .17, hz, 'triangle', music);
          tone(hz * 2.006, nextBeat + .006, .50, .046, hz * 2, 'sine', music);
        }
        if (beat % 4 === 0) tone(beat % 8 === 0 ? 110 : 130.81, nextBeat, 2.8, .10, beat % 8 === 0 ? 110 : 130.81, 'sine', music);
        beat++;
        nextBeat += beat % 4 === 0 ? 1.18 : .56;
      }
    };
    schedule();
    timer = setInterval(schedule, 95);
  }
  const onVisibility = () => {
    if (music && context.state === 'running') {
      music.gain.cancelScheduledValues(context.currentTime);
      music.gain.setTargetAtTime(musicEnabled && !document.hidden ? .25 : 0, context.currentTime, .04);
    }
    updateMusic();
  };
  document.addEventListener('visibilitychange', onVisibility);
  function noise(hz, at, length, volume) {
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    source.buffer = paper;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(hz, at);
    filter.frequency.exponentialRampToValueAtTime(hz * .44, at + length);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    source.connect(filter).connect(gain).connect(master);
    source.start(at, Math.random() * .25);
    source.stop(at + length);
    own(source);
  }
  const cues = {
    launch: t => { tone(410,t,.14,.1,990); noise(2300,t,.12,.08); },
    wave: t => { noise(1250,t,.36,.22); tone(250,t,.31,.15,1050,'triangle'); },
    star: t => [880,1175,1760].forEach((hz,i)=>tone(hz,t+.09*i,.46,.09,hz*.96)),
    hostile: t => tone(290,t,.32,.16,78,'triangle'),
    impact: t => { noise(750,t,.18,.14); tone(143,t,.22,.18,65); },
    land: t => { noise(500, t, .11, .32); tone(128, t, .19, .18, 59); },
    drag: t => noise(2600, t, .055, .10),
    tear: t => { noise(2900, t, .27, .6); noise(3900, t + .09, .19, .17); tone(205, t + .14, .13, .12, 68); },
    lift: t => { noise(1030, t, .36, .20); tone(104, t + .06, .41, .15, 260); },
    fan: t => { for (let i = 0; i < 5; i++) noise(2000 + i * 135, t + i * .054, .09, .15); },
    flip: t => { noise(2200, t, .13, .16); tone(440, t + .05, .18, .07, 330, 'triangle'); },
    shine: t => [440, 660, 880].forEach((hz, i) => tone(hz, t + i * .075, .32, .095, hz, 'triangle')),
    blossom: t => {
      noise(1170, t + .07, .55, .12);
      [440, 587.33, 659.25, 880, 1046.50].forEach((hz, i) => tone(hz, t + .55 + i * .12, .9, .10, hz, 'triangle'));
    },
    starlight: t => {
      tone(146.83, t, 1.14, .12, 196);
      [392, 659.25, 783.99, 1174.66].forEach((hz, i) => tone(hz, t + .61 + i * .14, .91, .11, hz * 1.003));
    },
    obsidian: t => { noise(947, t, .17, .12); tone(139, t + .07, .45, .19, 83); tone(620, t + .15, .26, .09, 580, 'triangle'); },
    ink: t => { tone(170, t, .18, .18, 85); noise(1700, t + .11, .23, .12); tone(493, t + .16, .39, .10, 440, 'triangle'); },
    tide: t => {
      noise(810, t, .57, .19); tone(196, t, .61, .12, 147);
      [293.66, 392, 587.33, 783.99].forEach((hz, i) => tone(hz, t + .46 + .13 * i, .78, .12, hz, 'triangle'));
    },
    storm: t => {
      noise(330, t, .68, .32); tone(60, t, .77, .20, 95, 'triangle');
      noise(970, t + .78, .39, .31); noise(225, t + .98, .66, .38);
      tone(87, t + .86, .73, .28, 43);
      [196, 293.66, 440, 587.33].forEach((hz, i) => tone(hz, t + 1.0 + .11 * i, .95, .12, hz, 'triangle'));
    },
    dawn: t => {
      tone(73.42, t, 1.18, .18, 110); noise(1320, t + .43, .49, .11);
      [293.66, 440, 554.37, 659.25, 880].forEach((hz, i) => {
        tone(hz, t + .66 + i * .115, 1.18, .16, hz, 'triangle');
        tone(hz * 2.005, t + .69 + i * .115, .35, .044);
      });
      tone(73.42, t + .72, 1.3, .21, 52);
    },
    surge: t => {
      noise(580, t, .73, .22); noise(1600, t + .58, .75, .27);
      tone(110, t + .71, .9, .19, 77);
      [261.63, 392, 523.25, 659.25].forEach((hz, i) => tone(hz, t + .89 + i * .12, .84, .13, hz * 1.008));
    },
    phoenix: t => {
      noise(1080, t + .34, .65, .25); tone(98, t + .24, .94, .16, 172);
      [220, 329.63, 440, 554.37, 659.25, 880].forEach((hz, i) => tone(hz, t + .68 + i * .105, 1.05, .13, hz, 'triangle'));
      noise(2200, t + 1.19, .35, .16); tone(70, t + 1.02, 1.2, .22, 47);
    },
    seal: t => { tone(172, t, .17, .25, 72); noise(850, t, .08, .20); tone(660, t + .11, .23, .07); },
  };
  function play(name) {
    if (!enabled || document.hidden || context?.state !== 'running') return;
    const now = context.currentTime;
    collecting = entranceCues.includes(name);
    cues[name]?.(now + .012);
    collecting = false;
    if (musicEnabled && (entranceCues.includes(name) || name === 'tear')) {
      music.gain.cancelScheduledValues(now);
      music.gain.setTargetAtTime(.09, now, .035);
      music.gain.setTargetAtTime(.25, now + (name === 'tear' ? .56 : 1.75), .23);
    }
  }
  return {
    open,
    toggle() {
      enabled = !enabled;
      if (master) master.gain.setTargetAtTime(enabled ? .42 : 0, context.currentTime, .02);
      if (enabled) open();
      return enabled;
    },
    toggleMusic() {
      musicEnabled = !musicEnabled;
      if (music) {
        music.gain.cancelScheduledValues(context.currentTime);
        music.gain.setTargetAtTime(musicEnabled ? .25 : 0, context.currentTime, .06);
      }
      if (musicEnabled) open();
      else updateMusic();
      return musicEnabled;
    },
    play(name) {
      if (entranceCues.includes(name) && unlocking && context?.state !== 'running') {
        const generation = entranceGeneration, started = performance.now();
        void unlocking.then(() => {
          if (generation === entranceGeneration && performance.now() - started < 380) play(name);
        });
      } else play(name);
    },
    stopEntrance() {
      entranceGeneration++;
      for (const source of entranceSources) source.stop();
      entranceSources.clear();
      if (musicEnabled && context?.state === 'running') {
        music.gain.cancelScheduledValues(context.currentTime);
        music.gain.setTargetAtTime(document.hidden ? 0 : .25, context.currentTime, .07);
      }
    },
    close() {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      context?.close().catch(() => {});
    },
  };
}
