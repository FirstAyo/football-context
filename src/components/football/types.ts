import type {
  footballDirectory,
  entityDetail,
} from "@/server/football/entities";
import type { curationDetails } from "@/server/football/curation";
export type DirectoryData = Awaited<ReturnType<typeof footballDirectory>>;
export type DetailData = Awaited<ReturnType<typeof entityDetail>>;
export type CurationData = Awaited<ReturnType<typeof curationDetails>>;
export type { FootballResource } from "@/server/football/entities";
export type { ShellProps } from "../editorial/types";
export const managementPermission = {
  competitions: "competitions.manage",
  teams: "teams.manage",
  seasons: "seasons.manage",
  fixtures: "fixtures.manage",
} as const;
export const resourceTitles = {
  competitions: "Competitions",
  teams: "Teams",
  seasons: "Seasons & editions",
  fixtures: "Fixtures",
} as const;
