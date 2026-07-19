/**
 * POST /api/staff (Milestone 2)
 * =====================================
 *
 * Thin HTTP boundary around the Staff Copilot service. Validation,
 * error mapping, and response envelope handling are shared via the API
 * helper layer so this route remains a small, stable wrapper.
 */

import { withApiHandler } from "../_lib/handler";
import { readAndValidateJsonBody } from "../_lib/validation";
import { jsonSuccess } from "../_lib/responses";
import { staffRequestSchema } from "./schema";
import { runStaffCopilot } from "./service";

export const runtime = "nodejs";

export const POST = withApiHandler(async (request, { requestId }) => {
  const body = await readAndValidateJsonBody(request, staffRequestSchema);
  const result = await runStaffCopilot(body);
  return jsonSuccess(result, requestId);
});
