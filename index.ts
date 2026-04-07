import playersData from "./IPL dataset final.json";
import type { RawPlayer } from "./engine/normalize";
import { buildNormalizationStats, scorePlayer } from "./engine/normalize";
import { team_prompt, teams, TeamCode } from "./agent/prompts";
import { team_state } from "./engine/state";
import AgentService from "./engine/agent";
import auctionEngine from "./engine/auction_core";

declare const process: {
  on(event: "SIGINT" | "SIGTERM", listener: () => void): void;
  stdin: {
    isTTY?: boolean;
    setRawMode?: (mode: boolean) => void;
    resume: () => void;
    pause: () => void;
    once: (
      event: "data",
      listener: (chunk: string | Uint8Array) => void,
    ) => void;
  };
  exit(code?: number): never;
};

const players_data: RawPlayer[] = playersData;
const stats = buildNormalizationStats(players_data);
const agentService = new AgentService();
const bidHistoryByTeam = {} as Record<TeamCode, number[]>;
let stopRequested = false;
let sigintCount = 0;
let autoContinue = false;

for (const team of teams) {
  bidHistoryByTeam[team] = [];
}

function requestStop(source: string) {
  sigintCount += 1;

  if (sigintCount === 1) {
    stopRequested = true;
    console.log(
      `\n${source} received. Stopping after current in-flight call...`,
    );
    console.log("Press Ctrl+C again to force stop immediately.");
    return;
  }

  console.log("\nForce stopping now.");
  process.exit(130);
}

process.on("SIGINT", () => {
  requestStop("SIGINT");
});

process.on("SIGTERM", () => {
  stopRequested = true;
  console.log("\nSIGTERM received. Stopping after current in-flight call...");
});

async function waitForNextRoundInput(
  playerNumber: number,
  totalPlayers: number,
): Promise<boolean> {
  if (stopRequested || autoContinue) {
    return true;
  }

  if (!process.stdin.isTTY) {
    return true;
  }

  console.log(
    `\n[PAUSE] Next player ${playerNumber}/${totalPlayers}. Press any key to continue, 'a' for auto-continue, 'q' to stop.`,
  );

  return await new Promise<boolean>((resolve) => {
    process.stdin.setRawMode?.(true);
    process.stdin.resume();

    process.stdin.once("data", (chunk) => {
      process.stdin.setRawMode?.(false);
      process.stdin.pause();

      const input =
        typeof chunk === "string" ? chunk : String.fromCharCode(...chunk);
      const key = input.toLowerCase();

      if (key === "\u0003") {
        requestStop("Ctrl+C");
        resolve(false);
        return;
      }

      if (key === "q") {
        stopRequested = true;
        console.log("[PAUSE] Stop requested by keyboard input.");
        resolve(false);
        return;
      }

      if (key === "a") {
        autoContinue = true;
        console.log("[PAUSE] Auto-continue enabled for remaining players.");
      }

      resolve(true);
    });
  });
}

async function runAuction() {
  for (let i = 0; i < players_data.length; i++) {
    if (stopRequested) {
      break;
    }

    const shouldContinue = await waitForNextRoundInput(
      i + 1,
      players_data.length,
    );
    if (!shouldContinue || stopRequested) {
      break;
    }

    const player = players_data[i];
    const scored = scorePlayer(player, stats);

    console.log("\n" + "#".repeat(80));
    console.log(`[PLAYER ${i + 1}/${players_data.length}] ${player.Player}`);
    console.log("Raw Player:", player);
    console.log("Scored Player:", scored);
    console.log(`Opening Bid: ${scored.basePrice}`);

    const result = await auctionEngine.runPlayerAuction(scored, {
      teams,
      teamConfigs: team_prompt,
      teamState: team_state,
      bidHistoryByTeam,
      agentService,
      playerNumber: i + 1,
      totalPlayers: players_data.length,
      stopRequested: () => stopRequested,
    });

    if (stopRequested) {
      break;
    }

    console.log("Max Bid by Team:", result.maxBidByTeam);
    if (!result.sold) {
      console.log("Result: UNSOLD");
    } else {
      console.log(
        `Result: SOLD to ${result.winningTeam} (${team_prompt[result.winningTeam!].name}) for ${result.winningBid}`,
      );
      console.log("Winner State:", team_state[result.winningTeam!]);
    }
    console.log("#".repeat(80));
  }

  if (stopRequested) {
    console.log("\nAuction stopped by user.");
  }

  console.log("\nFINAL TEAM SUMMARY");
  console.log("=".repeat(80));
  for (const team of teams) {
    const state = team_state[team];
    console.log(`\n${team} (${team_prompt[team].name})`);
    console.log(`Budget Left: ${state.budget_left}`);
    console.log(`Players Bought: ${state.players_bought}`);
    console.log(
      `Role Split: bat=${state.batters}, bowl=${state.bowlers}, ar=${state.allrounders}, wk=${state.wicketkeepers}`,
    );
    console.log(
      "Players:",
      state.players_bought_list.map(
        (p) => `${p.name} (${p.role}) - ${p.price}`,
      ),
    );
  }
}

runAuction().catch((error) => {
  console.error("Auction run failed:", error);
});
