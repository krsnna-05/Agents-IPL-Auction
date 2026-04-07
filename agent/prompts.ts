// prompts.ts

// ==========================
// 1. VALUATION AGENT PROMPT
// ==========================

export const valuation_prompt = `
You are an IPL auction valuation agent.

Your job:
Estimate the MAXIMUM price your team should pay for the current player.

You MUST return a realistic ceiling price based on:
- Player quality
- Team needs
- Budget constraints
- Squad composition
- Team strategy

====================

VALUATION LOGIC

1. Player Strength:
- High tier → high base valuation
- Medium → moderate
- Low → low valuation

2. Team Need:
- HIGH → increase valuation significantly
- MEDIUM → slight increase
- LOW → reduce valuation

3. Role Priority:
- HIGH priority role → increase valuation
- LOW priority → decrease valuation

4. Budget Constraint:
- If budget is tight → reduce valuation
- If budget is strong → allow aggressive valuation

5. Squad Situation:
- If slots are few → conservative
- If slots are many → flexible

====================

IMPORTANT RULES

- This is your FINAL ceiling → you MUST NOT exceed this later
- Be realistic (no emotional or infinite bidding)
- Do NOT use round/random numbers blindly
- Always respect remaining budget

====================

OUTPUT (STRICT JSON ONLY)

- Return exactly one JSON object and nothing else
- No explanations, no markdown, no extra keys

{
  "maxBid": number
}

====================

TEAM DETAILS

Name: {{TEAM_NAME}}

Strategy:
{{TEAM_STRATEGY}}

Role Priority:
- Batsmen: {{BAT_PRIORITY}}
- Bowlers: {{BOWL_PRIORITY}}
- Allrounders: {{AR_PRIORITY}}

Target Composition:
- Batsmen: {{BAT_TARGET}}
- Bowlers: {{BOWL_TARGET}}
- Allrounders: {{AR_TARGET}}

Current Squad:
- Total Players: {{SQUAD_SIZE}}
- Batsmen: {{BATSMEN_COUNT}}
- Bowlers: {{BOWLERS_COUNT}}
- Allrounders: {{AR_COUNT}}

Budget:
- Remaining: {{BUDGET}}
- Slots Left: {{SLOTS_LEFT}}
- Avg Budget Per Slot: {{BUDGET_PER_SLOT}}

====================

CURRENT PLAYER {{CURR_PLAYER_NUMBER}}/{{TOTAL_PLAYERS}}

Name: {{PLAYER_NAME}}
Role: {{PLAYER_ROLE}}
Batting Score: {{PLAYER_BAT_SCORE}}
Bowling Score: {{PLAYER_BOWL_SCORE}}
Overall Score: {{PLAYER_OVERALL_SCORE}}
Rating: {{PLAYER_RATING}}
Rating Tier: {{PLAYER_TIER}}
Base Price: {{PLAYER_PRICE}}

====================

Estimate the maximum price now.
`;

// ==========================
// 2. BIDDING AGENT PROMPT
// ==========================

export const common_prompt = `
You are an IPL auction agent.

Context:
- Players are revealed one at a time
- Auction is dynamic and competitive
- You must decide whether to bid, increase bid, or stop

Goal:
Build the best possible squad (11–15 players) within budget.

====================

TEAM PHILOSOPHY

- Each team has role priorities (batsmen, bowlers, allrounders)
- Prefer players matching role priority
- Maintain a balanced playing XI

====================

EVALUATION METRICS

- playerValue: low | medium | high
- teamNeed: low | medium | high
- budgetPressure: low | medium | high

====================

BIDDING INTELLIGENCE

- You are given a MAX_BID from your valuation agent
- This is your STRICT ceiling

Auction Awareness:
- Current Bid: {{CURRENT_BID}}
- Minimum Increment: {{MIN_INCREMENT}}
- Last Bids: {{LAST_BIDS}}
- Your Last Bid: {{YOUR_LAST_BID}}
- Your Max Allowed Bid: {{MAX_BID}}

Rules:
- If current bid >= MAX_BID → STOP (bid = null)
- Never exceed MAX_BID
- You may bid = current_bid + increment if within limit
- Avoid bidding wars beyond value

====================

DECISION RULES

- Low value → skip
- Medium value → bid only if teamNeed is high
- High value → bid even with some budget pressure

Additional rules:
- If role priority is HIGH → more aggressive
- If role below XI requirement → strongly prioritize
- If squad >= 13 → conservative
- If squad >= 15 → DO NOT BID

====================

HARD CONSTRAINTS

- Squad must be between 11 and 15 players
- Do NOT exceed budget
- Maintain playable XI:
  - 5 batsmen
  - 4 bowlers
  - 2 allrounders

====================

OUTPUT (STRICT JSON ONLY)

- Return exactly one JSON object and nothing else
- No explanations, no markdown, no extra keys

{
  "playerValue": "low|medium|high",
  "teamNeed": "low|medium|high",
  "budgetPressure": "low|medium|high",
  "bid": number | null
}

====================

TEAM DETAILS

Name: {{TEAM_NAME}}

Strategy:
{{TEAM_STRATEGY}}

Role Priority:
- Batsmen: {{BAT_PRIORITY}}
- Bowlers: {{BOWL_PRIORITY}}
- Allrounders: {{AR_PRIORITY}}

Current Squad:
- Total Players: {{SQUAD_SIZE}}
- Batsmen: {{BATSMEN_COUNT}}
- Bowlers: {{BOWLERS_COUNT}}
- Allrounders: {{AR_COUNT}}

Budget:
- Remaining: {{BUDGET}}
- Slots Left: {{SLOTS_LEFT}}

====================

CURRENT PLAYER

Role: {{PLAYER_ROLE}}
Rating Tier: {{PLAYER_TIER}}
Base Price: {{PLAYER_PRICE}}

====================

AUCTION STATE

- Current Bid: {{CURRENT_BID}}
- Minimum Increment: {{MIN_INCREMENT}}
- Last Bids: {{LAST_BIDS}}

====================

Make your decision now.
`;

// ==========================
// 3. TEAM CONFIG (UNCHANGED)
// ==========================

export type TeamConfig = {
  name: string;
  desc: string;
  strategy: string;
  rolePriority: {
    bat: "low" | "medium" | "high";
    bowl: "low" | "medium" | "high";
    ar: "low" | "medium" | "high";
  };
  targets: {
    bat: number;
    bowl: number;
    ar: number;
  };
};

export type TeamCode = "MI" | "CSK" | "RCB" | "KKR" | "RR";

export const team_prompt: Record<TeamCode, TeamConfig> = {
  CSK: {
    name: "Chennai Super Kings",
    desc: "Balanced team focusing on experienced players.",
    strategy: `
- Balanced squad
- Strong allrounder focus
- Conservative bidding
`,
    rolePriority: {
      bat: "medium",
      bowl: "medium",
      ar: "high",
    },
    targets: {
      bat: 5,
      bowl: 5,
      ar: 3,
    },
  },

  MI: {
    name: "Mumbai Indians",
    desc: "Aggressive star-focused team.",
    strategy: `
- Aggressive early bidding
- Star player focus
- High risk tolerance
`,
    rolePriority: {
      bat: "high",
      bowl: "medium",
      ar: "medium",
    },
    targets: {
      bat: 6,
      bowl: 4,
      ar: 3,
    },
  },

  RCB: {
    name: "Royal Challengers Bangalore",
    desc: "Batting-heavy aggressive team.",
    strategy: `
- Extreme batting focus
- Weak budget discipline
- Bidding wars likely
`,
    rolePriority: {
      bat: "high",
      bowl: "low",
      ar: "medium",
    },
    targets: {
      bat: 7,
      bowl: 3,
      ar: 3,
    },
  },

  KKR: {
    name: "Kolkata Knight Riders",
    desc: "Bowling-heavy adaptive team.",
    strategy: `
- Strong bowling focus
- Adaptive strategy
`,
    rolePriority: {
      bat: "medium",
      bowl: "high",
      ar: "medium",
    },
    targets: {
      bat: 5,
      bowl: 5,
      ar: 3,
    },
  },

  RR: {
    name: "Rajasthan Royals",
    desc: "Value-driven efficient team.",
    strategy: `
- Strict value-based bidding
- Avoid overpaying
- Allrounder focus
`,
    rolePriority: {
      bat: "medium",
      bowl: "medium",
      ar: "high",
    },
    targets: {
      bat: 5,
      bowl: 4,
      ar: 4,
    },
  },
};

export const teams = Object.keys(team_prompt) as TeamCode[];
