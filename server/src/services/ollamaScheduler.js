
import { openai, AI_MODEL } from "../config/openai.js";

const OLLAMA_URL = process.env.OLLAMA_URL || "http://127.0.0.1:11434/api/chat";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "llama3.2:3b";

let activeRequest = false;
let pendingAskMatch = null;
let pendingInsight = null;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function executeOpenAI(payload, timeoutMs) {
  if (!openai) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  const messages = payload.messages || [];
  const options = payload.options || {};

  const completion = await openai.chat.completions.create(
    {
      model: AI_MODEL,
      messages,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.num_predict ?? 180,
      ...(payload.format === "json"
        ? { response_format: { type: "json_object" } }
        : {})
    },
    {
      timeout: timeoutMs
    }
  );

  return {
    message: {
      content: completion.choices?.[0]?.message?.content || ""
    }
  };
}

async function executeOllama(payload, timeoutMs) {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: false,
        keep_alive: "30m",
        ...payload
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama returned HTTP ${response.status}.`);
    }

    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function executeAI(payload, timeoutMs) {
  // Prefer OpenAI whenever an API key is configured.
  if (openai) {
    return executeOpenAI(payload, timeoutMs);
  }

  // Keep Ollama available for local development.
  return executeOllama(payload, timeoutMs);
}

async function processQueue() {
  if (activeRequest) return;

  activeRequest = true;

  try {
    while (pendingAskMatch || pendingInsight) {
      let task;

      if (pendingAskMatch) {
        task = pendingAskMatch;
        pendingAskMatch = null;
      } else {
        task = pendingInsight;
        pendingInsight = null;
      }

      try {
        const result = await executeAI(
          task.payload,
          task.timeoutMs
        );

        task.resolve(result);
      } catch (error) {
        task.reject(error);
      }

      await sleep(500);
    }
  } finally {
    activeRequest = false;

    if (pendingAskMatch || pendingInsight) {
      processQueue();
    }
  }
}

function enqueue(task, priority) {
  return new Promise((resolve, reject) => {
    const job = {
      ...task,
      resolve,
      reject
    };

    if (priority === "high") {
      if (pendingAskMatch) {
        pendingAskMatch.reject(
          new Error("A newer Ask the Match request replaced this request.")
        );
      }

      pendingAskMatch = job;
    } else {
      if (pendingInsight) {
        pendingInsight.resolve(null);
      }

      pendingInsight = job;
    }

    processQueue();
  });
}

export function askOllama(payload, timeoutMs = 120000) {
  return enqueue(
    { payload, timeoutMs },
    "high"
  );
}

export function requestOllamaInsight(payload, timeoutMs = 60000) {
  return enqueue(
    { payload, timeoutMs },
    "low"
  );
}
