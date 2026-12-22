export { default as ManagementFlightSimulator } from "./components/ManagementFlightSimulator";
export { comparePathways, simulateBIRD } from "./model/simulate";
export {
  DEFAULT_INPUTS,
  getPresetInputs,
  MFS_PATHWAYS,
  MODEL_ASSUMPTIONS,
  MODEL_VERSION,
} from "./model/defaults";
export { BIRD_KPI_REGISTRY } from "./model/kpiRegistry";
export { createMfsSupabaseRepository } from "./services/supabaseRepository";
export type {
  MfsInputs,
  MfsSimulationResult,
  MfsScenarioRepository,
  MfsPathway,
  MfsPathwayId,
  MfsPresetId,
  BeieCluster,
} from "./model/types";
