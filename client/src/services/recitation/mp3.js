// What the first bytes of an MP3 say about it: where its audio starts, its format, and how long it is.

const KBPS_MPEG1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const KBPS_MPEG2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]; // and 2.5
const SAMPLE_RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
const MPEG1 = 3;
const LAYER_3 = 1;
const MONO = 3;
const ID3V1_BYTES = 128;

const textAt = (bytes, at, length) => String.fromCharCode(...bytes.subarray(at, at + length));

// The ID3v2 tag at the front. Its length is written seven bits to the byte, without its 10-byte header and
// footer.
const id3v2Length = (bytes) => {
  if (textAt(bytes, 0, 3) !== 'ID3') return 0;
  const length = (bytes[6] << 21) | (bytes[7] << 14) | (bytes[8] << 7) | bytes[9];
  const hasFooter = bytes[5] & 0x10;
  return 10 + length + (hasFooter ? 10 : 0);
};

// The MPEG audio layer III frame header at `at`, or null: 11 bits of sync, then the version, the layer, and
// indexes into the tables above.
const frameAt = (bytes, at) => {
  if (bytes[at] !== 0xff || (bytes[at + 1] & 0xe0) !== 0xe0) return null;
  const version = (bytes[at + 1] >> 3) & 3;
  const layer = (bytes[at + 1] >> 1) & 3;
  const isMpeg1 = version === MPEG1;
  const kbps = (isMpeg1 ? KBPS_MPEG1 : KBPS_MPEG2)[bytes[at + 2] >> 4];
  const sampleRate = SAMPLE_RATES[version]?.[(bytes[at + 2] >> 2) & 3];
  if (layer !== LAYER_3 || !kbps || !sampleRate) return null;
  const isMono = bytes[at + 3] >> 6 === MONO;
  // Where the encoder's own notes would be inside this frame: after the side information.
  const [stereoOffset, monoOffset] = isMpeg1 ? [36, 21] : [21, 13];
  return {
    audioStart: at,
    notesAt: at + (isMono ? monoOffset : stereoOffset),
    kbps,
    sampleRate,
    samplesPerFrame: isMpeg1 ? 1152 : 576,
  };
};

const firstFrame = (bytes) => {
  for (let at = id3v2Length(bytes); at < bytes.length - 4; at += 1) {
    const frame = frameAt(bytes, at);
    if (frame) return frame;
  }
  return null;
};

// What the encoder noted in the first frame, if it did: the number of audio frames (that one not counted)
// and, from LAME, the samples it padded the start and the end with.
const encoderNotes = (bytes, at) => {
  const none = { frames: null, delay: 0, padding: 0 };
  const hasFrameCount = bytes[at + 7] & 1;
  if (!['Xing', 'Info'].includes(textAt(bytes, at, 4)) || !hasFrameCount) return none;
  const frames = ((bytes[at + 8] << 24) | (bytes[at + 9] << 16) | (bytes[at + 10] << 8) | bytes[at + 11]) >>> 0;
  const lame = at + 120;
  if (textAt(bytes, lame, 4) !== 'LAME') return { ...none, frames };
  const [a, b, c] = bytes.subarray(lame + 21, lame + 24); // 12 bits each
  return { frames, delay: (a << 4) | (b >> 4), padding: ((b & 0x0f) << 8) | c };
};

// A file from its first bytes, or null when there is no audio in them:
//   { audioStart, kbps, sampleRate, samplesPerFrame, frames (null: not noted), delay, padding }
export const readHeader = (bytes) => {
  const frame = firstFrame(bytes);
  if (!frame) return null;
  const { notesAt, ...format } = frame;
  return { ...format, ...encoderNotes(bytes, notesAt) };
};

// How long a player should think the file is. With a frame count that is exact: Chrome trims the encoder's
// delay and padding off a LAME file, so what it plays is the frames less both. Without, it is the
// constant-bitrate estimate a browser makes from the size.
//   lastBytes   the end of the file, where an ID3v1 tag would be
export const durationMs = (header, size, lastBytes) => {
  const { audioStart, kbps, sampleRate, samplesPerFrame, frames, delay, padding } = header;
  if (frames !== null) return ((frames * samplesPerFrame - delay - padding) / sampleRate) * 1000;
  const hasTag = lastBytes.length >= ID3V1_BYTES && textAt(lastBytes, lastBytes.length - ID3V1_BYTES, 3) === 'TAG';
  return ((size - audioStart - (hasTag ? ID3V1_BYTES : 0)) * 8) / kbps;
};
