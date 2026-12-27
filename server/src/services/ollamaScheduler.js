const OLLAMA_URL = "http://127.0.0.1:11434/api/chat";
const AI_MODEL = "llama3.2:3b";

let activeRequest = false;
let pendingAskMatch = null;
let pendingInsight = null;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
        model: AI_MODEL,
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
        const result = await executeOllama(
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