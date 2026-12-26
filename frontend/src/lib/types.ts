export type Ball = {
  seq: number;
  innings: number;
  over: number;
  ball: number;
  runs: number;
  wicket: number;
  striker: string;
  bowler: string;
  commentary: string;
  timestamp: string;
};

export type Match = {
  id: string;
  title: string;
  team_a: string;
  team_b: string;
  status: string;
  score: { runs: number; wickets: number; overs: string; runRate: string };
};
