export type RenderSceneInput = {
  order: number;
  imageBytes: Buffer;
  audioBytes: Buffer;
  imageMimeType: string;
  audioMimeType: string;
};

export type RenderVideoInput = {
  scenes: RenderSceneInput[];
  width: number;
  height: number;
  title?: string;
  /** Optional signed HTTPS URLs for cloud renderers (Creatomate). */
  sceneAssetUrls?: Array<{ imageUrl: string; audioUrl: string }>;
};

export type RenderVideoResult = {
  mimeType: string;
  bytes: Buffer;
  width: number;
  height: number;
  durationSec: number;
  rendererKey: string;
};

export interface VideoRenderer {
  readonly key: string;
  isConfigured(): boolean;
  render(input: RenderVideoInput): Promise<RenderVideoResult>;
}
