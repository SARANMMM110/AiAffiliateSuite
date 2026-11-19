import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError } from "@/services/api";
import * as voicesApi from "@/services/voices";
import { VoiceStudioPage } from "./voice-studio-page";

vi.mock("@/services/voices", () => ({
  listVoices: vi.fn(),
  createBuiltInVoice: vi.fn(),
  previewVoice: vi.fn(),
  getVoice: vi.fn(),
  deleteVoice: vi.fn(),
  createVoice: vi.fn(),
  renameVoice: vi.fn(),
  trainVoice: vi.fn(),
  getTrainingStatus: vi.fn(),
  updateVoiceSettings: vi.fn(),
  saveVoiceConfiguration: vi.fn(),
}));

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return render(<VoiceStudioPage />, { wrapper });
}

const personalDraft = {
  id: "33333333-3333-3333-3333-333333333333",
  name: "My Personal Voice",
  status: "DRAFT" as const,
  providerKey: "test",
  providerVoiceId: null,
  source: "trained" as const,
  trainingStatus: null,
  consentAcceptedAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  lastTrainedAt: null,
};

const personalReady = {
  ...personalDraft,
  id: "44444444-4444-4444-4444-444444444444",
  name: "Ready Personal",
  status: "READY" as const,
  providerVoiceId: "mock_custom:ready",
  lastTrainedAt: new Date().toISOString(),
};

const builtinProfile = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "OpenAI Coral",
  status: "READY" as const,
  providerKey: "openai",
  providerVoiceId: "coral",
  source: "openai_builtin" as const,
  trainingStatus: null,
  consentAcceptedAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  lastTrainedAt: null,
};

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  vi.mocked(voicesApi.listVoices).mockReset();
  vi.mocked(voicesApi.previewVoice).mockReset();
  vi.mocked(voicesApi.getVoice).mockReset();
  vi.mocked(voicesApi.deleteVoice).mockReset();
  vi.mocked(voicesApi.createVoice).mockReset();
  vi.mocked(voicesApi.updateVoiceSettings).mockReset();
  vi.mocked(voicesApi.saveVoiceConfiguration).mockReset();

  vi.mocked(voicesApi.listVoices).mockResolvedValue({ items: [] });
  vi.mocked(voicesApi.getVoice).mockResolvedValue({
    voice: { ...personalReady, previewUrl: null },
    trainingJobs: [],
  });
});

describe("VoiceStudioPage — personal voice only", () => {
  it("renders session UI and hides built-in OpenAI catalog", async () => {
    renderPage();

    expect(await screen.findByTestId("voice-studio")).toBeInTheDocument();
    expect(screen.getByTestId("recording-session")).toBeInTheDocument();
    expect(screen.getByTestId("start-recording")).toBeInTheDocument();
    expect(screen.getByTestId("training-script")).toHaveTextContent(
      /personal AI voice/i,
    );
    expect(screen.queryByTestId("builtin-voice-panel")).not.toBeInTheDocument();
    expect(screen.queryByTestId("create-builtin-voice")).not.toBeInTheDocument();
    expect(screen.queryByText(/Built-in OpenAI voices/i)).not.toBeInTheDocument();
    expect(screen.getByTestId("cloning-deferred")).toHaveTextContent(
      /free local OpenVoice engine|speaker embedding|does not fine-tune/i,
    );
  });

  it("hides catalog AI voices from the profile list", async () => {
    vi.mocked(voicesApi.listVoices).mockResolvedValue({
      items: [builtinProfile, personalReady],
    });
    vi.mocked(voicesApi.getVoice).mockResolvedValue({
      voice: { ...personalReady, previewUrl: null },
      trainingJobs: [],
    });

    renderPage();
    expect(
      await screen.findByTestId(`voice-item-${personalReady.id}`),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId(`voice-item-${builtinProfile.id}`),
    ).not.toBeInTheDocument();
  });

  it("requires consent before creating a personal profile", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByTestId("create-personal-profile"));
    expect(await screen.findByTestId("voice-error")).toHaveTextContent(
      /consent/i,
    );
    expect(voicesApi.createVoice).not.toHaveBeenCalled();
  });

  it("creates personal profile with consent", async () => {
    const user = userEvent.setup();
    vi.mocked(voicesApi.createVoice).mockResolvedValue({ voice: personalDraft });
    vi.mocked(voicesApi.listVoices)
      .mockResolvedValueOnce({ items: [] })
      .mockResolvedValue({ items: [personalDraft] });

    renderPage();
    await user.click(screen.getByTestId("voice-consent"));
    await user.click(screen.getByTestId("create-personal-profile"));
    await waitFor(() => expect(voicesApi.createVoice).toHaveBeenCalled());
    expect(voicesApi.createVoice).toHaveBeenCalledWith({
      name: "My Personal Voice",
      consentConfirmed: true,
    });
  });

  it("queues preview for a READY personal voice", async () => {
    const user = userEvent.setup();
    vi.mocked(voicesApi.listVoices).mockResolvedValue({
      items: [personalReady],
    });
    vi.mocked(voicesApi.getVoice).mockResolvedValue({
      voice: { ...personalReady, previewUrl: null },
      trainingJobs: [],
    });
    vi.mocked(voicesApi.previewVoice).mockResolvedValue({
      jobId: "job-1",
      status: "QUEUED",
    });

    renderPage();
    await user.click(
      await screen.findByTestId(`voice-item-${personalReady.id}`),
    );
    await user.click(await screen.findByTestId("generate-preview"));
    await waitFor(() => {
      expect(voicesApi.previewVoice).toHaveBeenCalledWith(
        personalReady.id,
        expect.any(String),
        expect.any(Object),
      );
    });
    expect(screen.getByTestId("voice-success")).toHaveTextContent(
      /Preview job queued/i,
    );
  });

  it("shows preview failure errors", async () => {
    const user = userEvent.setup();
    vi.mocked(voicesApi.listVoices).mockResolvedValue({
      items: [personalReady],
    });
    vi.mocked(voicesApi.getVoice).mockResolvedValue({
      voice: { ...personalReady, previewUrl: null },
      trainingJobs: [],
    });
    vi.mocked(voicesApi.previewVoice).mockRejectedValue(
      new ApiClientError(400, "BAD_REQUEST", "Voice must be READY"),
    );

    renderPage();
    await user.click(
      await screen.findByTestId(`voice-item-${personalReady.id}`),
    );
    await user.click(await screen.findByTestId("generate-preview"));
    expect(await screen.findByTestId("voice-error")).toHaveTextContent(
      /Voice must be READY/i,
    );
  });
});
