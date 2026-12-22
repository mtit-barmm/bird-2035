import type { MfsInputs, MfsScenarioRepository, MfsSimulationResult } from "../model/types";

type RpcResponse = {
  data: string | null;
  error: { message?: string } | null;
};

type SupabaseRpcClient = {
  rpc: (
    functionName: string,
    parameters: Record<string, unknown>,
  ) => Promise<RpcResponse>;
};

/**
 * Adapter around the app's existing authenticated Supabase client.
 * The SQL RPC stores the scenario and run snapshot in one transaction.
 */
export function createMfsSupabaseRepository(
  client: unknown,
): MfsScenarioRepository {
  const supabase = client as SupabaseRpcClient;

  return {
    async save(inputs: MfsInputs, result: MfsSimulationResult) {
      const { data, error } = await supabase.rpc("save_bird_mfs_scenario", {
        p_name: inputs.scenarioName.trim() || "Untitled BIRD scenario",
        p_horizon_start: `${inputs.startYear}-01-01`,
        p_horizon_end: `${inputs.endYear}-12-31`,
        p_model_version: result.modelVersion,
        p_input_payload: inputs,
        p_result_payload: result,
        p_evidence_notice: result.assumptionsNotice,
      });

      if (error || !data) {
        throw new Error(
          error?.message || "The scenario and simulation snapshot could not be saved.",
        );
      }

      return { id: data };
    },
  };
}
