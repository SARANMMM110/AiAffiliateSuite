import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VideoLibraryPage } from "./videos-library-page";

const listVoices = vi.fn();
const listVideos = vi.fn();

vi.mock("@/services/voices", () => ({
  listVoices: (...args: unknown[]) => listVoices(...args),
}));

vi.mock("@/services/videos", () => ({
  listVideos: (...args: unknown[]) => listVideos(...args),
  createVideo: vi.fn(),
  duplicateVideo: vi.fn(),
  deleteVideo: vi.fn(),
}));

function renderLibrary() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return render(<VideoLibraryPage />, { wrapper });
}

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  vi.clearAllMocks();
  listVideos.mockResolvedValue({ items: [] });
});

describe("Video library personal voice gate", () => {
  it("disables Create New Video without a READY personal custom voice", async () => {
    listVoices.mockResolvedValue({
      items: [
        {
          id: "11111111-1111-1111-1111-111111111111",
          name: "OpenAI Nova",
          status: "READY",
          providerKey: "openai",
          providerVoiceId: "nova",
          source: "openai_builtin",
          trainingStatus: null,
          consentAcceptedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastTrainedAt: null,
        },
      ],
    });

    renderLibrary();
    expect(await screen.findByTestId("voice-gate-notice")).toBeInTheDocument();
    expect(screen.getByTestId("create-new-video")).toBeDisabled();
    expect(screen.getByTestId("create-my-voice")).toBeInTheDocument();
  });

  it("enables Create New Video when a READY personal voice exists", async () => {
    listVoices.mockResolvedValue({
      items: [
        {
          id: "22222222-2222-2222-2222-222222222222",
          name: "My Voice",
          status: "READY",
          providerKey: "test",
          providerVoiceId: "mock_custom:me",
          source: "trained",
          trainingStatus: null,
          consentAcceptedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastTrainedAt: new Date().toISOString(),
        },
      ],
    });

    renderLibrary();
    expect(await screen.findByTestId("voice-ready-notice")).toHaveTextContent(
      /My Voice/i,
    );
    expect(screen.getByTestId("create-new-video")).toBeEnabled();
    expect(screen.queryByTestId("voice-gate-notice")).toBeNull();
  });
});
