import { ScoredPlayer } from "./normalize";
import { common_prompt, valuation_prompt, TeamConfig } from "../agent/prompts";
import { TeamState } from "./state";
import { z } from "zod";
import { generateText, Output } from "ai";
import { ollama } from "ai-sdk-ollama";

class AgentService {
  public prompt!: string;

  private readonly minIncrement = 1;
  // Global in-instance queue so local model calls never overlap.
  private llmQueue: Promise<void> = Promise.resolve();

  private async runSequential<T>(task: () => Promise<T>): Promise<T> {
    const prev = this.llmQueue;
    let release!: () => void;
    this.llmQueue = new Promise<void>((resolve) => {
      release = resolve;
    });

    await prev;
    try {
      return await task();
    } finally {
      release();
    }
  }

  private fillTemplate(template: string, values: Record<string, string>) {
    let out = template;

    for (const [key, value] of Object.entries(values)) {
      out = out.split(`{{${key}}}`).join(value);
    }

    return out;
  }

  getPrompt(
    teamConfig: TeamConfig,
    scoredPlayer: ScoredPlayer,
    currentBid: number,
    maxBid: number,
    yourLastBids: number[],
    teamState: TeamState,
    playerNumber: number,
    totalPlayers: number,
  ): { valuation: string; bidding: string } {
    const slotsLeft = Math.max(0, 15 - teamState.players_bought);
    const budgetPerSlot =
      slotsLeft > 0 ? (teamState.budget_left / slotsLeft).toFixed(2) : "0";
    const lastBidsText =
      yourLastBids.length > 0 ? yourLastBids.join(", ") : "none";
    const yourLastBid =
      yourLastBids.length > 0
        ? String(yourLastBids[yourLastBids.length - 1])
        : "null";

    const baseValues = {
      TEAM_NAME: teamConfig.name,
      TEAM_STRATEGY: teamConfig.strategy.trim(),
      BAT_PRIORITY: teamConfig.rolePriority.bat,
      BOWL_PRIORITY: teamConfig.rolePriority.bowl,
      AR_PRIORITY: teamConfig.rolePriority.ar,
      SQUAD_SIZE: String(teamState.players_bought),
      BATSMEN_COUNT: String(teamState.batters),
      BOWLERS_COUNT: String(teamState.bowlers),
      AR_COUNT: String(teamState.allrounders),
      BUDGET: String(teamState.budget_left),
      SLOTS_LEFT: String(slotsLeft),
      PLAYER_NAME: scoredPlayer.name,
      PLAYER_ROLE: scoredPlayer.role,
      PLAYER_TIER: scoredPlayer.ratingTier,
      PLAYER_PRICE: String(scoredPlayer.basePrice),
      CURRENT_BID: String(currentBid),
      MIN_INCREMENT: "1",
      LAST_BIDS: lastBidsText,
      YOUR_LAST_BID: yourLastBid,
      MAX_BID: String(maxBid),
    };

    const valuation = this.fillTemplate(valuation_prompt, {
      ...baseValues,
      BAT_TARGET: String(teamConfig.targets.bat),
      BOWL_TARGET: String(teamConfig.targets.bowl),
      AR_TARGET: String(teamConfig.targets.ar),
      BUDGET_PER_SLOT: budgetPerSlot,
      CURR_PLAYER_NUMBER: String(playerNumber),
      TOTAL_PLAYERS: String(totalPlayers),
      PLAYER_BAT_SCORE: String(scoredPlayer.battingScore),
      PLAYER_BOWL_SCORE: String(scoredPlayer.bowlingScore),
      PLAYER_OVERALL_SCORE: String(scoredPlayer.overallScore),
      PLAYER_RATING: String(scoredPlayer.rating),
    });

    const bidding = this.fillTemplate(common_prompt, baseValues);

    return { valuation, bidding };
  }

  async getValuation(valuationPrompt: string) {
    const schema = z.object({
      maxBid: z.number().min(0),
    });

    const result = await this.runSequential(() =>
      generateText({
        model: ollama("deepseek-r1:1.5b"),
        prompt: valuationPrompt,
        output: Output.object({
          schema,
        }),
      }),
    );

    if (!result) {
      console.error("LLM Error:", result);
      throw new Error("Failed to get valuation from LLM");
    }

    return result.output;
  }

  async getBid(biddingPrompt: string, currentBid: number, maxBid: number) {
    const schema = z.object({
      playerValue: z.enum(["low", "medium", "high"]),
      teamNeed: z.enum(["low", "medium", "high"]),
      budgetPressure: z.enum(["low", "medium", "high"]),
      bid: z.number().nullable(),
    });

    const result = await this.runSequential(() =>
      generateText({
        model: ollama("deepseek-r1:1.5b"),
        prompt: biddingPrompt,
        output: Output.object({
          schema,
        }),
      }),
    );

    if (!result) {
      console.error("LLM Error:", result);
      throw new Error("Failed to get bidding decision from LLM");
    }

    let bid = result.output.bid;
    if (currentBid >= maxBid) {
      bid = null;
    } else if (bid !== null) {
      const minAllowed = currentBid + this.minIncrement;
      // Use strict single-step increments for stable auction behavior.
      bid = minAllowed;
      if (bid > maxBid) {
        bid = null;
      }
    }

    return {
      ...result.output,
      bid,
    };
  }
}

export default AgentService;
