import { describe, expect, it } from "vitest";
import { analyzeVoiceSample } from "./voice-analysis.js";

function silentWav(durationSec = 0.5, amplitude = 0): Buffer {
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

describe("analyzeVoiceSample", () => {
  it("reports measurable WAV metrics and unsupported honesty notes", () => {
    const report = analyzeVoiceSample({
      buffer: silentWav(1, 0.2),
      mimeType: "audio/wav",
    });
    expect(report.engine).toBe("local-signal");
    expect(report.sampleRateHz).toBe(8000);
    expect(report.rmsEnergy).toBeGreaterThan(0);
    expect(report.unsupported.length).toBeGreaterThan(0);
    expect(report.unsupported.some((u) => /Emotion/i.test(u))).toBe(true);
  });

  it("flags quiet short recordings", () => {
    const report = analyzeVoiceSample({
      buffer: silentWav(0.5, 0),
      mimeType: "audio/wav",
    });
    expect(report.qualityFlags).toContain("recording_short");
    expect(report.qualityFlags).toContain("too_quiet");
  });
});
