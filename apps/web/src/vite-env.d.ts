/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_APP_NAME: string;
  /** Optional: align built-in catalog with server OPENAI_TTS_MODEL (default tts-1). */
  readonly VITE_OPENAI_TTS_MODEL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
