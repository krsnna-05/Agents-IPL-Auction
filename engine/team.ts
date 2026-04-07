import { TeamState } from "./state";
import { ScoredPlayer } from "./normalize";

class TeamService {
  initialize(teamState: TeamState) {}
  slotsLeft(teamState: TeamState) {
    return Math.max(0, 15 - teamState.players_bought);
  }

  isSquadFull(teamState: TeamState) {
    return teamState.players_bought >= 15;
  }

  private roleBucket(
    role: string,
  ): "batters" | "bowlers" | "allrounders" | "wicketkeepers" {
    const lower = role.toLowerCase();

    if (lower.includes("all")) return "allrounders";
    if (lower.includes("bowl")) return "bowlers";
    if (lower.includes("wicket")) return "wicketkeepers";

    return "batters";
  }

  maxAffordableBid(teamState: TeamState) {
    if (this.isSquadFull(teamState)) {
      return 0;
    }

    // Keep at least 1 unit for each remaining slot after this purchase.
    const reserve = Math.max(0, this.slotsLeft(teamState) - 1) * MIN_BID_UNIT;
    return Math.max(0, teamState.budget_left - reserve);
  }

  canOpenBid(teamState: TeamState, openingPrice: number) {
    return (
      !this.isSquadFull(teamState) &&
      this.maxAffordableBid(teamState) >= openingPrice
    );
  }

  registerPurchase(teamState: TeamState, player: ScoredPlayer, price: number) {
    const paid = Math.min(price, teamState.budget_left);
    const purchasedPlayer = {
      name: player.name,
      role: player.role,
      price: paid,
      ratingTier: player.ratingTier,
    };

    teamState.players_bought += 1;
    teamState.budget_left -= paid;
    teamState.players_bought_list.push(purchasedPlayer);

    const bucket = this.roleBucket(player.role);
    if (bucket === "batters") {
      teamState.batters += 1;
      teamState.batters_list.push(purchasedPlayer);
      return;
    }

    if (bucket === "bowlers") {
      teamState.bowlers += 1;
      teamState.bowlers_list.push(purchasedPlayer);
      return;
    }

    if (bucket === "allrounders") {
      teamState.allrounders += 1;
      teamState.allrounders_list.push(purchasedPlayer);
      return;
    }

    teamState.wicketkeepers += 1;
    teamState.wicketkeepers_list.push(purchasedPlayer);
  }
}

const MIN_BID_UNIT = 1;
export default new TeamService();
