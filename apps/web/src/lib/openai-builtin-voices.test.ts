import { describe, expect, it } from "vitest";
import {
  OPENAI_BUILTIN_SPEECH_VOICES,
  OPENAI_TTS1_SPEECH_VOICES,
  voicesForModel,
} from "@aas/shared";
import {
  formatBuiltinVoiceLabel,
  isBuiltinVoiceProfile,
  listBuiltinVoicesForUi,
  voiceListSubtitle,
} from "./openai-builtin-voices";

describe("openai-builtin-voices helpers", () => {
  it("lists model-specific options via shared catalog (default tts-1 = 9)", () => {
    const voices = listBuiltinVoicesForUi("tts-1");
    expect(voices).toEqual([...OPENAI_TTS1_SPEECH_VOICES]);
    expect(voices).toHaveLength(9);
    expect(voices).not.toContain("marin");
  });

  it("lists all 13 voices for gpt-4o-mini-tts", () => {
    expect(listBuiltinVoicesForUi("gpt-4o-mini-tts")).toEqual([
      ...OPENAI_BUILTIN_SPEECH_VOICES,
    ]);
    expect(voicesForModel("gpt-4o-mini-tts")).toHaveLength(13);
  });

  it("formats labels and detects built-in source", () => {
    expect(formatBuiltinVoiceLabel("coral")).toBe("Coral");
    expect(
      isBuiltinVoiceProfile({
        source: "openai_builtin",
        providerKey: "openai",
      }),
    ).toBe(true);
    expect(
      isBuiltinVoiceProfile({
        source: "legacy",
        providerKey: "elevenlabs",
      }),
    ).toBe(false);
  });

  it("builds list subtitles for built-in and legacy profiles", () => {
    expect(
      voiceListSubtitle({
        status: "READY",
        providerKey: "openai",
        source: "openai_builtin",
        providerVoiceId: "nova",
      }),
    ).toMatch(/OpenAI built-in/);
    expect(
      voiceListSubtitle({
        status: "READY",
        providerKey: "elevenlabs",
        source: "legacy",
        providerVoiceId: "el_1",
      }),
    ).toMatch(/Legacy/);
  });
});
