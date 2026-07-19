/**
 * POST /api/command (Milestone 3)
 * =====================================
 *
 * Thin HTTP boundary around the Command Center service. Validation,
 * error mapping, and response envelope handling are shared via the API
 * helper layer so this route remains a small, stable wrapper.
 */

import { withApiHandler } from "../_lib/handler";
import { readAndValidateJsonBody } from "../_lib/validation";
import { jsonSuccess } from "../_lib/responses";
import { commandRequestSchema } from "./schema";
import { runCommandCenter } from "./service";

export const runtime = "nodejs";

export const POST = withApiHandler(async (request, { requestId }) => {
  const body = await readAndValidateJsonBody(request, commandRequestSchema);
  const result = await runCommandCenter(body);
  return jsonSuccess(result, requestId);
});
