import { describe, expect, it } from "vitest";
import { normalizeVoiceSampleToWav } from "./normalize-voice-sample.js";

function silentWav(durationSec = 0.5, amplitude = 0.2): Buffer {
  const sampleRate = 8000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);
  if (amplitude > 0) {
    const sample = Math.floor(amplitude * 32767);
    for (let i = 0; i < numSamples; i += 1) {
      buffer.writeInt16LE(sample, 44 + i * 2);
    }
  }
  return buffer;
}

describe("normalizeVoiceSampleToWav", () => {
  it("passes through valid WAV without converting when not for training", async () => {
    const wav = silentWav();
    const result = await normalizeVoiceSampleToWav({
      buffer: wav,
      mimeType: "audio/wav",
      originalName: "mine.wav",
      forTraining: false,
    });
    expect(result.converted).toBe(false);
    expect(result.mimeType).toBe("audio/wav");
    expect(result.buffer.equals(wav)).toBe(true);
  });
});
