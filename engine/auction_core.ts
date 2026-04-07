import { ScoredPlayer } from "./normalize";
import { TeamCode, TeamConfig } from "../agent/prompts";
import AgentService from "./agent";
import teamService from "./team";
import { TeamState } from "./state";

type AuctionDependencies = {
  teams: TeamCode[];
  teamConfigs: Record<TeamCode, TeamConfig>;
  teamState: Record<TeamCode, TeamState>;
  bidHistoryByTeam: Record<TeamCode, number[]>;
  agentService: AgentService;
  playerNumber: number;
  totalPlayers: number;
  stopRequested: () => boolean;
};

export type PlayerAuctionResult = {
  sold: boolean;
  winningTeam: TeamCode | null;
  winningBid: number | null;
  maxBidByTeam: Record<TeamCode, number>;
};

class AuctionEngine {
  async runPlayerAuction(
    scoredPlayer: ScoredPlayer,
    deps: AuctionDependencies,
  ): Promise<PlayerAuctionResult> {
    const { teams, teamConfigs, teamState, bidHistoryByTeam, agentService } =
      deps;
    const basePrice = scoredPlayer.basePrice;
    const maxBidByTeam = {} as Record<TeamCode, number>;
    const eligibleTeams = teams.filter((team) =>
      teamService.canOpenBid(teamState[team], basePrice),
    );

    console.log(
      `[AUCTION] ${scoredPlayer.name} (${scoredPlayer.role}) base=${basePrice}`,
    );
    console.log(
      `[AUCTION] Eligible teams: ${eligibleTeams.length > 0 ? eligibleTeams.join(", ") : "none"}`,
    );

    for (const team of teams) {
      maxBidByTeam[team] = 0;
    }

    if (eligibleTeams.length === 0) {
      return {
        sold: false,
        winningTeam: null,
        winningBid: null,
        maxBidByTeam,
      };
    }

    for (const team of eligibleTeams) {
      if (deps.stopRequested()) {
        break;
      }

      const valuationPrompt = agentService.getPrompt(
        teamConfigs[team],
        scoredPlayer,
        basePrice,
        0,
        bidHistoryByTeam[team],
        teamState[team],
        deps.playerNumber,
        deps.totalPlayers,
      ).valuation;

      const valuation = await agentService.getValuation(valuationPrompt);
      const teamLimit = teamService.maxAffordableBid(teamState[team]);
      maxBidByTeam[team] = Math.max(
        0,
        Math.min(Math.round(valuation.maxBid), teamLimit),
      );
      console.log(
        `[VALUATION] ${team} max=${maxBidByTeam[team]} (model=${Math.round(valuation.maxBid)}, affordable=${teamLimit})`,
      );
    }

    const activeTeams = eligibleTeams.filter(
      (team) => maxBidByTeam[team] >= basePrice,
    );
    console.log(
      `[AUCTION] Active teams after valuation: ${activeTeams.length > 0 ? activeTeams.join(", ") : "none"}`,
    );
    if (activeTeams.length === 0) {
      return {
        sold: false,
        winningTeam: null,
        winningBid: null,
        maxBidByTeam,
      };
    }

    let currentBid = basePrice;
    let winningTeam: TeamCode | null = null;
    let round = 1;

    while (activeTeams.length > 0) {
      if (deps.stopRequested()) {
        break;
      }

      if (
        winningTeam !== null &&
        activeTeams.length === 1 &&
        activeTeams[0] === winningTeam
      ) {
        console.log(
          `[ROUND ${round}] Only leader ${winningTeam} remains. Auction closed.`,
        );
        break;
      }

      console.log(
        `[ROUND ${round}] Current bid=${currentBid}, leader=${winningTeam ?? "none"}, active=${activeTeams.join(", ")}`,
      );

      let didReceiveNewBid = false;

      for (let i = activeTeams.length - 1; i >= 0; i--) {
        const team = activeTeams[i];

        // The current leader should not bid again unless someone else outbids.
        if (winningTeam !== null && team === winningTeam) {
          continue;
        }

        const minNextBid = currentBid + 1;
        const maxBid = maxBidByTeam[team];

        if (
          maxBid < minNextBid ||
          maxBid > teamService.maxAffordableBid(teamState[team])
        ) {
          console.log(
            `[DROP] ${team} cannot continue (need>=${minNextBid}, max=${maxBid})`,
          );
          activeTeams.splice(i, 1);
          continue;
        }

        const { bidding } = agentService.getPrompt(
          teamConfigs[team],
          scoredPlayer,
          currentBid,
          maxBid,
          bidHistoryByTeam[team],
          teamState[team],
          deps.playerNumber,
          deps.totalPlayers,
        );

        const bidResult = await agentService.getBid(
          bidding,
          currentBid,
          maxBid,
        );
        if (deps.stopRequested()) {
          break;
        }

        const bid = bidResult.bid;
        if (bid === null || bid <= currentBid) {
          console.log(
            `[PASS] ${team} passes (decision=${bid}, value=${bidResult.playerValue}, need=${bidResult.teamNeed}, pressure=${bidResult.budgetPressure})`,
          );
          continue;
        }

        if (bid > teamService.maxAffordableBid(teamState[team])) {
          console.log(
            `[REJECT] ${team} bid=${bid} exceeds affordable=${teamService.maxAffordableBid(teamState[team])}`,
          );
          continue;
        }

        currentBid = bid;
        winningTeam = team;
        didReceiveNewBid = true;
        bidHistoryByTeam[team].push(bid);
        console.log(
          `[BID] ${team} bids ${bid} (value=${bidResult.playerValue}, need=${bidResult.teamNeed}, pressure=${bidResult.budgetPressure})`,
        );
      }

      if (!didReceiveNewBid) {
        console.log(`[ROUND ${round}] No new bids. Auction round closed.`);
        break;
      }

      round += 1;
    }

    // If no incremental bid was placed, sell at base price to highest valuation team.
    if (winningTeam === null) {
      let fallbackTeam: TeamCode | null = null;
      let bestMax = -1;

      for (const team of activeTeams) {
        if (maxBidByTeam[team] > bestMax) {
          bestMax = maxBidByTeam[team];
          fallbackTeam = team;
        }
      }

      if (fallbackTeam !== null) {
        winningTeam = fallbackTeam;
        currentBid = basePrice;
        console.log(
          `[FALLBACK] Sold at base price to ${fallbackTeam} with highest max=${bestMax}`,
        );
      }
    }

    if (winningTeam === null) {
      console.log("[RESULT] UNSOLD");
      return {
        sold: false,
        winningTeam: null,
        winningBid: null,
        maxBidByTeam,
      };
    }

    teamService.registerPurchase(
      teamState[winningTeam],
      scoredPlayer,
      currentBid,
    );

    console.log(`[RESULT] SOLD to ${winningTeam} for ${currentBid}`);

    return {
      sold: true,
      winningTeam,
      winningBid: currentBid,
      maxBidByTeam,
    };
  }
}

export default new AuctionEngine();
