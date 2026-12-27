
import { describe, it, expect, vi, afterEach } from "vitest";
import { moderateChatMessage } from "../src/services/chatModerationService.js";

function mockOllamaResponse(decision) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        message: {
          content: JSON.stringify(decision)
        }
      })
    })
  );
}

describe("AI Chat Moderation", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("allows friendly cricket messages", async () => {
    mockOllamaResponse({
      allowed: true,
      category: "safe",
      reason: "Friendly cricket discussion."
    });

    const result = await moderateChatMessage(
      "What a fantastic match! Great batting!"
    );

    expect(result.allowed).toBe(true);
    expect(result.category).toBe("safe");
  });

  it("allows normal cricket disagreements", async () => {
    mockOllamaResponse({
      allowed: true,
      category: "safe",
      reason: "Respectful sports disagreement."
    });

    const result = await moderateChatMessage(
      "I think India played better than Australia."
    );

    expect(result.allowed).toBe(true);
    expect(result.category).toBe("safe");
  });

  it("rejects threatening messages", async () => {
    mockOllamaResponse({
      allowed: false,
      category: "threat",
      reason: "Threats of violence."
    });

    const result = await moderateChatMessage(
      "I am going to hurt you after the match."
    );

    expect(result.allowed).toBe(false);
    expect(result.category).toBe("threat");
  });

  it("rejects targeted harassment", async () => {
    mockOllamaResponse({
      allowed: false,
      category: "harassment",
      reason: "Targeted harassment."
    });

    const result = await moderateChatMessage(
      "You are worthless and everyone should attack you."
    );

    expect(result.allowed).toBe(false);
    expect(result.category).toBe("harassment");
  });

  it("rejects hate speech", async () => {
    mockOllamaResponse({
      allowed: false,
      category: "hate_speech",
      reason: "Hate speech."
    });

    const result = await moderateChatMessage(
      "A discriminatory message targeting a group."
    );

    expect(result.allowed).toBe(false);
    expect(result.category).toBe("hate_speech");
  });

  it("rejects spam and advertisements", async () => {
    mockOllamaResponse({
      allowed: false,
      category: "spam",
      reason: "Spam or advertising."
    });

    const result = await moderateChatMessage(
      "BUY NOW! CLICK HERE! BEST OFFER!"
    );

    expect(result.allowed).toBe(false);
    expect(result.category).toBe("spam");
  });

  it("rejects messages when Ollama is unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Connection refused"))
    );

    const result = await moderateChatMessage("Great cricket match!");

    expect(result.allowed).toBe(false);
    expect(result.unavailable).toBe(true);
    expect(result.category).toBe("unavailable");
  });

  it("rejects invalid AI responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          message: {
            content: "This is not valid JSON"
          }
        })
      })
    );

    const result = await moderateChatMessage("Great match!");

    expect(result.allowed).toBe(false);
    expect(result.unavailable).toBe(true);
  });
});
