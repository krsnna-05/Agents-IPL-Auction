import playersData from "./IPL dataset final.json";
import type { RawPlayer } from "./engine/normalize";
import { buildNormalizationStats, scorePlayer } from "./engine/normalize";

const players_data: RawPlayer[] = playersData;
const stats = buildNormalizationStats(players_data);

for (const player of players_data) {
  const scored = scorePlayer(player, stats);
}
