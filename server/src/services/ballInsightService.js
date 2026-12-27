import { requestOllamaInsight } from "./ollamaScheduler.js";

export async function generateBallInsight(ball, score) {
  const batter = ball.striker?.name || "The batter";
  const bowler = ball.bowler?.name || "The bowler";

  const batterRuns = ball.batterRuns ?? ball.runs ?? 0;
  const extras = ball.extras || 0;
  const totalRuns = batterRuns + extras;

  const ballData = {
    delivery: ball.seq,
    innings: ball.innings,
    over: ball.over,
    ball: ball.ball,
    batter,
    bowler,
    batterRuns,
    extras,
    totalRuns,
    extraType: ball.extraType,
    isWicket: ball.isWicket,
    dismissalType: ball.dismissalType,
    currentScore: `${score.runs}/${score.wickets}`,
    overs: score.overs,
    runRate: score.runRate
  };

  const prompt = `
You are an expert cricket analyst writing ball-by-ball insights
for a professional live cricket application.

Analyse the supplied delivery and match situation.

Return ONLY JSON:
{
  "insight": "One or two concise sentences explaining the significance of this delivery."
}

Rules:
- Use only the supplied match information.
- Explain the impact on batting, bowling or scoring pressure.
- For a wicket, explain its impact on the batting side.
- For a boundary, explain its scoring significance.
- For a dot ball, explain its possible impact on pressure.
- For extras, accurately explain the additional runs.
- Do not invent partnerships, player statistics or events.
- Do not predict the match winner.
- Do not repeat the factual commentary word for word.
- Do not claim momentum has shifted without evidence.
- Return valid JSON only.
`;

  try {
    const result = await requestOllamaInsight({
      format: "json",
      messages: [
        {
          role: "system",
          content:
            "You are a precise cricket analyst. Never invent match events or statistics."
        },
        {
          role: "user",
          content: `${prompt}\n\nDelivery data:\n${JSON.stringify(ballData)}`
        }
      ],
      options: {
        temperature: 0.2,
        num_ctx: 2048,
        num_predict: 120
      }
    });

    // A null result means a newer delivery replaced this pending insight.
    if (!result) return null;

    const content = result.message?.content;

    if (!content) {
      throw new Error("Ollama returned an empty response.");
    }

    const parsed = JSON.parse(content);

    if (
      typeof parsed.insight !== "string" ||
      !parsed.insight.trim()
    ) {
      throw new Error("Invalid AI insight response.");
    }

    return {
      ballSeq: ball.seq,
      innings: ball.innings,
      insight: parsed.insight.trim(),
      generatedAt: new Date().toISOString()
    };
  } catch (error) {
    console.error(
      `AI insight failed for ball ${ball.seq}:`,
      error.message
    );

    return null;
  }
}