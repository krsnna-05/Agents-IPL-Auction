import { RawPlayer } from "./normalize";

export type TeamState = {
  players_bought: number;
  players_bought_list: never[];
  budget_left: number;
  batters: number;
  batters_list: never[];
  bowlers: number;
  bowlers_list: never[];
  allrounders: number;
  allrounders_list: never[];
  wicketkeepers: number;
  wicketkeepers_list: never[];
};

export const team_state: Record<
  "MI" | "CSK" | "RCB" | "KKR" | "RR",
  TeamState
> = {
  MI: {
    players_bought: 0,
    players_bought_list: [],
    budget_left: 100,
    batters: 0,
    batters_list: [],
    bowlers: 0,
    bowlers_list: [],
    allrounders: 0,
    allrounders_list: [],
    wicketkeepers: 0,
    wicketkeepers_list: [],
  },
  CSK: {
    players_bought: 0,
    players_bought_list: [],
    budget_left: 100,
    batters: 0,
    batters_list: [],
    bowlers: 0,
    bowlers_list: [],
    allrounders: 0,
    allrounders_list: [],
    wicketkeepers: 0,
    wicketkeepers_list: [],
  },
  RCB: {
    players_bought: 0,
    players_bought_list: [],
    budget_left: 100,
    batters: 0,
    batters_list: [],
    bowlers: 0,
    bowlers_list: [],
    allrounders: 0,
    allrounders_list: [],
    wicketkeepers: 0,
    wicketkeepers_list: [],
  },
  KKR: {
    players_bought: 0,
    players_bought_list: [],
    budget_left: 100,
    batters: 0,
    batters_list: [],
    bowlers: 0,
    bowlers_list: [],
    allrounders: 0,
    allrounders_list: [],
    wicketkeepers: 0,
    wicketkeepers_list: [],
  },
  RR: {
    players_bought: 0,
    players_bought_list: [],
    budget_left: 100,
    batters: 0,
    batters_list: [],
    bowlers: 0,
    bowlers_list: [],
    allrounders: 0,
    allrounders_list: [],
    wicketkeepers: 0,
    wicketkeepers_list: [],
  },
};
