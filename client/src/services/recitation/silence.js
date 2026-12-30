// How much of a decoded piece of a recording is silence, at its start or at its end.
//
// Silence is room tone: within 15 dB of the quietest the piece gets, and never louder than -40 dBFS, which
// is 15 dB and more under every reciter's speech here. A recording with no quiet edge at all (some run loud
// to the last sample) then measures as no silence, the safe answer. (A cap relative to the piece's own peak
// was tried and dropped: one that is ALL room tone, as Husary's last second often is, has no speech to be
// relative to, and measured as no silence.)
const ABOVE_FLOOR_DB = 15;
const LOUDEST_DB = -40;
const DIGITAL_SILENCE_DB = -150; // under any room tone
const WINDOW_MS = 10; // room tone flickers at 5

export const windowSamples = (buffer) => Math.max(1, Math.round((buffer.sampleRate * WINDOW_MS) / 1000));

// The samples of exact digital zero it opens with: the encoder's delay, not the recording.
export const openingZeros = (buffer) => {
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  let zeros = 0;
  while (zeros < buffer.length && left[zeros] === 0 && right[zeros] === 0) zeros += 1;
  return zeros;
};

// The level (dBFS) of each window of samples from `from` to `to`, the channels mixed.
export const levelsOf = (buffer, from = 0, to = buffer.length) => {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const size = windowSamples(buffer);
  const levels = [];
  for (let start = from; start + size <= to; start += size) {
    let power = 0;
    for (let i = start; i < start + size; i += 1) {
      let sample = 0;
      for (const channel of channels) sample += channel[i];
      sample /= channels.length;
      power += sample * sample;
    }
    levels.push(10 * Math.log10(power / size + 1e-20));
  }
  return levels;
};

const thresholdOf = (levels) => {
  const sounding = levels.filter((level) => level > DIGITAL_SILENCE_DB).sort((a, b) => a - b);
  if (!sounding.length) return -Infinity;
  const floor = sounding[Math.floor(sounding.length * 0.05)];
  return Math.min(floor + ABOVE_FLOOR_DB, LOUDEST_DB);
};

const silentWindows = (levels) => {
  const threshold = thresholdOf(levels);
  const firstLoud = levels.findIndex((level) => level > threshold);
  return firstLoud < 0 ? levels.length : firstLoud;
};

export const silenceAtStart = (levels) => silentWindows(levels) * WINDOW_MS;

// One window is always taken to be sound: a piece with none in it does not say how far the silence goes.
export const silenceAtEnd = (levels) => {
  const silent = silentWindows([...levels].reverse());
  return Math.max(0, Math.min(silent, levels.length - 1)) * WINDOW_MS;
};
