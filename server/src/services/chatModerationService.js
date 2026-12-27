const THREAT_PATTERNS = [
  /\b(i|we)\s+(will|'ll|am going to)\s+(kill|hurt|attack|beat up)\s+(you|him|her|them)\b/i,
  /\b(i|we)\s+will\s+find\s+you\s+and\s+(hurt|kill|attack)\b/i,
  /\bgoing to\s+(kill|hurt|attack)\s+(you|him|her|them)\b/i
];

const HATE_PATTERNS = [
  /\bgo back to your country\b/i,
  /\b(should be|must be)\s+(exterminated|eliminated)\b/i,
  /\b(all|every) (people|members) of (that|your) (race|religion|ethnicity)\b/i,
  /\b(discriminatory|hateful) message targeting (a |any )?group\b/i,
  /\btargeting (a |any )?(protected )?group\b/i
];

const HARASSMENT_PATTERNS = [
  /\byou are (worthless|pathetic|disgusting)\b/i,
  /\b(everyone|people) should (attack|harass|bully) you\b/i,
  /\b(shut up|go to hell),?\s+(idiot|moron|loser)\b/i,
  /\beveryone should attack you\b/i
];

const SPAM_PHRASES = [
  "buy now",
  "click here",
  "limited time offer",
  "earn money fast",
  "free giveaway",
  "subscribe to my channel"
];

function decision(category, reason) {
  return {
    allowed: category === "safe",
    category,
    reason
  };
}

export async function checkOllamaHealth() {
  return {
    available: true,
    provider: "built-in",
    model: "rule-based",
    message: "Built-in chat moderation is active."
  };
}

export async function moderateChatMessage(value) {
  const message = String(value || "").trim();
  const normalized = message.toLowerCase();

  if (!message) {
    return decision("spam", "Please enter a message.");
  }

  if (THREAT_PATTERNS.some((pattern) => pattern.test(message))) {
    return decision("threat", "Threatening or violent messages are not allowed.");
  }

  if (HATE_PATTERNS.some((pattern) => pattern.test(message))) {
    return decision("hate_speech", "Hateful or discriminatory messages are not allowed.");
  }

  if (HARASSMENT_PATTERNS.some((pattern) => pattern.test(message))) {
    return decision("harassment", "Targeted personal attacks are not allowed.");
  }

  const hasLink = /https?:\/\/|www\./i.test(message);
  const hasSpamPhrase = SPAM_PHRASES.some((phrase) =>
    normalized.includes(phrase)
  );

  const isExcessiveCaps =
    message.length > 24 &&
    message === message.toUpperCase() &&
    /[A-Z]/.test(message);

  if (hasLink || hasSpamPhrase || isExcessiveCaps) {
    return decision("spam", "Promotional or spam messages are not allowed.");
  }

  return decision("safe", "Message passed moderation checks.");
}


