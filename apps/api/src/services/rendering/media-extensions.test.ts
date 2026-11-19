import { describe, expect, it } from "vitest";
import { extensionForMime } from "./media-extensions.js";

describe("extensionForMime", () => {
  it("maps provider image MIME types", () => {
    expect(extensionForMime("image/png", "image")).toBe("png");
    expect(extensionForMime("image/jpeg", "image")).toBe("jpg");
    expect(extensionForMime("image/webp", "image")).toBe("webp");
  });

  it("maps live TTS MIME types used by OpenAI/ElevenLabs", () => {
    expect(extensionForMime("audio/mpeg", "audio")).toBe("mp3");
    expect(extensionForMime("audio/mp3", "audio")).toBe("mp3");
    expect(extensionForMime("audio/wav", "audio")).toBe("wav");
  });
});
