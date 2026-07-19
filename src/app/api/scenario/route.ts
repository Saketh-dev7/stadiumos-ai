/**
 * POST /api/scenario (Milestone 4)
 * =====================================
 *
 * Thin HTTP boundary around the Scenario Simulator service. Validation,
 * error mapping, and response envelopes are shared with the existing
 * API infrastructure.
 */

import { withApiHandler } from "../_lib/handler";
import { readAndValidateJsonBody } from "../_lib/validation";
import { jsonSuccess } from "../_lib/responses";
import { scenarioRequestSchema } from "./schema";
import { runScenarioSimulation } from "./service";

export const runtime = "nodejs";

export const POST = withApiHandler(async (request, { requestId }) => {
  const body = await readAndValidateJsonBody(request, scenarioRequestSchema);
  const result = await runScenarioSimulation(body);
  return jsonSuccess(result, requestId);
});
