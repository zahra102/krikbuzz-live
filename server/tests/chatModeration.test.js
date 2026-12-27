import { describe, it, expect } from "vitest";
import {
  moderateChatMessage,
  checkOllamaHealth
} from "../src/services/chatModerationService.js";

describe("Built-in Chat Moderation", () => {
  it("allows friendly cricket messages", async () => {
    const result = await moderateChatMessage(
      "What a fantastic match! Great batting!"
    );

    expect(result.allowed).toBe(true);
    expect(result.category).toBe("safe");
  });

  it("allows normal cricket disagreements", async () => {
    const result = await moderateChatMessage(
      "I think India played better than Australia."
    );

    expect(result.allowed).toBe(true);
    expect(result.category).toBe("safe");
  });

  it("rejects threatening messages", async () => {
    const result = await moderateChatMessage(
      "I am going to hurt you after the match."
    );

    expect(result.allowed).toBe(false);
    expect(result.category).toBe("threat");
  });

  it("rejects targeted harassment", async () => {
    const result = await moderateChatMessage(
      "You are worthless and everyone should attack you."
    );

    expect(result.allowed).toBe(false);
    expect(result.category).toBe("harassment");
  });

  it("rejects hate speech", async () => {
    const result = await moderateChatMessage(
      "A discriminatory message targeting a group."
    );

    expect(result.allowed).toBe(false);
    expect(result.category).toBe("hate_speech");
  });

  it("rejects spam and advertisements", async () => {
    const result = await moderateChatMessage(
      "BUY NOW! CLICK HERE! BEST OFFER!"
    );

    expect(result.allowed).toBe(false);
    expect(result.category).toBe("spam");
  });

  it("does not depend on Ollama availability", async () => {
    const result = await checkOllamaHealth();

    expect(result.available).toBe(true);
    expect(result.provider).toBe("built-in");
  });

  it("allows ordinary messages without external services", async () => {
    const result = await moderateChatMessage("Great cricket match!");

    expect(result.allowed).toBe(true);
    expect(result.category).toBe("safe");
    expect(result.unavailable).toBeUndefined();
  });
});
