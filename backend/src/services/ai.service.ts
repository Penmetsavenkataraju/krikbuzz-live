type BallData = {
  striker: string;
  bowler: string;
  runs: number;
  wicket: number;
};

export function generateBallCommentary(ball: BallData): string {
  if (ball.wicket) return `Wicket! ${ball.striker} falls to ${ball.bowler}.`;
  if (ball.runs === 6) return `SIX! ${ball.striker} launches ${ball.bowler} over the boundary.`;
  if (ball.runs === 4) return `FOUR! ${ball.striker} finds the gap off ${ball.bowler}.`;
  if (ball.runs === 0) return `Dot ball. ${ball.bowler} beats ${ball.striker} with no run.`;
  return `${ball.runs} run${ball.runs === 1 ? "" : "s"} for ${ball.striker} off ${ball.bowler}.`;
}

export type InningsSummaryData = {
  innings: number;
  runs: number;
  wickets: number;
  topScorer?: { name: string; runs: number } | null;
  boundaries: number;
};

export function generateInningsHighlights(data: InningsSummaryData): string[] {
  return [
    `Innings ${data.innings} total: ${data.runs}/${data.wickets}.`,
    data.topScorer
      ? `Top batter: ${data.topScorer.name} scored ${data.topScorer.runs} runs.`
      : "No batting runs were recorded.",
    `${data.boundaries} boundaries were recorded.`
  ];
}

export async function enrichBallCommentary(ball: BallData & { seq: number }): Promise<string> {
  const fallback = generateBallCommentary(ball);
  if (!process.env.GROQ_API_KEY) return fallback;

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "llama-3.1-8b-instant",
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content: "Write exactly one concise cricket commentary sentence using only the supplied ball fields. Do not invent teams, outcomes, statistics, or future events."
          },
          { role: "user", content: JSON.stringify(ball) }
        ]
      }),
      signal: AbortSignal.timeout(1200)
    });
    if (!response.ok) return fallback;
    const result = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const text = result.choices?.[0]?.message?.content?.trim();
    if (!text || text.length > 300) return fallback;
    const grounded = text.toLowerCase();
    if (!grounded.includes(ball.striker.toLowerCase()) ||
        !grounded.includes(ball.bowler.toLowerCase())) {
      return fallback;
    }
    if (ball.wicket && !grounded.includes("wicket")) return fallback;
    if (!ball.wicket && ball.runs === 6 && !grounded.includes("six")) return fallback;
    if (!ball.wicket && ball.runs === 4 && !grounded.includes("four")) return fallback;
    return text;
  } catch {
    return fallback;
  }
}

export async function moderateChatText(text: string): Promise<{ allowed: boolean; reason?: string }> {
  const blocked = [
    "abuse", "idiot", "hate", "kill", "stupid", "racist",
    "fuck", "shit", "bitch", "bastard", "moron", "dumb",
    "slut", "whore", "nigger", "retard"
  ];
  if (blocked.some((word) => text.toLowerCase().includes(word))) {
    return { allowed: false, reason: "Message blocked by AI moderation" };
  }
  if (!process.env.GROQ_API_KEY) return { allowed: true };

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "llama-3.1-8b-instant",
        temperature: 0,
        messages: [
          {
            role: "system",
            content: "Return exactly true if the fan chat is safe, or exactly false if it contains abuse, harassment, threats, hate, or sexual harassment."
          },
          { role: "user", content: text }
        ]
      }),
      signal: AbortSignal.timeout(1500)
    });
    if (response.ok) {
      const result = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
      if (result.choices?.[0]?.message?.content?.trim().toLowerCase() === "false") {
        return { allowed: false, reason: "Message blocked by AI moderation" };
      }
    }
  } catch {
    // The local moderation guard remains active when the provider is unavailable.
  }
  return { allowed: true };
}
