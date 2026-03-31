// scorer.ts

// ---------- TYPES ----------

export type RawPlayer = {
  Player: string;
  COUNTRY: string;
  TEAM: string;
  AGE: number;
  "CAPTAINCY EXP": number;
  Paying_Role: string;
  SOLD_PRICE: string;

  Mat: number;
  Inns: number | null;
  Runs: number | null;
  BF: number | null;
  HS: number | null;
  Avg: string;
  SR: number | null;
  NO: number | null;
  "4s": number | null;
  "6s": number | null;

  B_Inns: number | null;
  B_Balls: number | null;
  B_Runs: number | null;
  B_Wkts: number | null;
  B_Avg: number | null;
  B_Econ: number | null;
};

export type ScoredPlayer = {
  name: string;
  role: string;
  battingScore: number; // 0–100
  bowlingScore: number; // 0–100
  overallScore: number; // 0–100
  rating: number; // 50–100
  ratingTier: "low" | "medium" | "high";
  basePrice: number;
};

type NormalizationStats = {
  batMin: number;
  batMax: number;
  bowlMin: number;
  bowlMax: number;
  overallMin: number;
  overallMax: number;
};

// ---------- HELPERS ----------

function normalize(value: number, min: number, max: number) {
  if (max === min) return 0;
  return (value - min) / (max - min);
}

function clamp(num: number, min: number, max: number) {
  return Math.max(min, Math.min(max, num));
}

function safeNumber(val: any) {
  const n = parseFloat(val);
  return isNaN(n) ? 0 : n;
}

function volumeFactor(value: number, scale: number) {
  return Math.log10(value + 1) / Math.log10(scale);
}

// ---------- CORE SCORING ----------

function computeBattingScore(p: RawPlayer) {
  const runs = p.Runs || 0;
  const avg = safeNumber(p.Avg);
  const sr = p.SR || 0;
  const balls = p.BF || 0;
  const fours = p["4s"] || 0;
  const sixes = p["6s"] || 0;

  const base = runs * 0.35 + avg * 0.2 + sr * 0.2 + fours * 0.1 + sixes * 0.15;

  const volumeBoost = volumeFactor(balls, 1000);

  return base * (0.7 + 0.3 * volumeBoost);
}

function computeBowlingScore(p: RawPlayer) {
  const wickets = p.B_Wkts || 0;
  const balls = p.B_Balls || 0;

  const econ = p.B_Econ && p.B_Econ > 0 ? p.B_Econ : 10;
  const avg = p.B_Avg && p.B_Avg > 0 ? p.B_Avg : 50;

  const base = wickets * 0.5 + (1 / econ) * 100 * 0.3 + (1 / avg) * 100 * 0.2;

  const volumeBoost = volumeFactor(balls, 1000);

  return base * (0.7 + 0.3 * volumeBoost);
}

// ---------- ROLE WEIGHTS ----------

function getRoleWeights(role: string) {
  const r = role.toLowerCase();

  if (r.includes("batsman") || r.includes("batting"))
    return { bat: 0.9, bowl: 0.1 };
  if (r.includes("bowler") || r.includes("bowling"))
    return { bat: 0.1, bowl: 0.9 };
  if (r.includes("all")) return { bat: 0.6, bowl: 0.4 };
  if (r.includes("wicket")) return { bat: 0.8, bowl: 0.2 };

  return { bat: 0.5, bowl: 0.5 };
}

// ---------- TIER + PRICE ----------

function getTier(rating: number): "low" | "medium" | "high" {
  if (rating < 65) return "low";
  if (rating < 80) return "medium";
  return "high";
}

function getBasePrice(tier: "low" | "medium" | "high") {
  if (tier === "low") return Math.round(2 + Math.random() * 2);
  if (tier === "medium") return Math.round(5 + Math.random() * 3);
  return Math.round(9 + Math.random() * 6);
}

// ---------- PRECOMPUTE NORMALIZATION ----------

export function buildNormalizationStats(
  players: RawPlayer[],
): NormalizationStats {
  const temp = players.map((p) => {
    const bat = computeBattingScore(p);
    const bowl = computeBowlingScore(p);
    const { bat: wBat, bowl: wBowl } = getRoleWeights(p.Paying_Role);

    const overall = bat * wBat + bowl * wBowl;
    const overallLog = Math.log10(overall + 1);

    return { bat, bowl, overall, overallLog };
  });

  return {
    batMin: Math.min(...temp.map((t) => t.bat)),
    batMax: Math.max(...temp.map((t) => t.bat)),
    bowlMin: Math.min(...temp.map((t) => t.bowl)),
    bowlMax: Math.max(...temp.map((t) => t.bowl)),
    overallMin: Math.min(...temp.map((t) => t.overallLog)),
    overallMax: Math.max(...temp.map((t) => t.overallLog)),
  };
}

// ---------- SINGLE PLAYER SCORING ----------

export function scorePlayer(
  player: RawPlayer,
  stats: NormalizationStats,
): ScoredPlayer {
  const rawBat = computeBattingScore(player);
  const rawBowl = computeBowlingScore(player);
  const { bat, bowl } = getRoleWeights(player.Paying_Role);

  const batNorm = normalize(rawBat, stats.batMin, stats.batMax) * 100;
  const bowlNorm = normalize(rawBowl, stats.bowlMin, stats.bowlMax) * 100;

  const rawOverall = rawBat * bat + rawBowl * bowl;
  const rawOverallLog = Math.log10(rawOverall + 1);
  const overallNorm =
    normalize(rawOverallLog, stats.overallMin, stats.overallMax) * 100;

  const rating = clamp(50 + overallNorm * 0.5, 50, 100);
  const tier = getTier(rating);
  const price = getBasePrice(tier);

  return {
    name: player.Player,
    role: player.Paying_Role.toLowerCase(),

    battingScore: Math.round(batNorm),
    bowlingScore: Math.round(bowlNorm),
    overallScore: Math.round(overallNorm),

    rating: Math.round(rating),
    ratingTier: tier,
    basePrice: price,
  };
}
