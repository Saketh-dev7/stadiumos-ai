/**
 * POST /api/fan (Milestone 1, Part B)
 * ======================================
 *
 * Thin HTTP boundary: validate, delegate to `runFanAssistant`, shape the
 * success envelope. All error handling is centralized in
 * `withApiHandler` (see `src/app/api/_lib/handler.ts`) - this file
 * contains no try/catch of its own, and never constructs an error
 * response by hand.
 */

import { withApiHandler } from "../_lib/handler";
import { readAndValidateJsonBody } from "../_lib/validation";
import { jsonSuccess } from "../_lib/responses";
import { fanRequestSchema } from "./schema";
import { runFanAssistant } from "./service";

export const runtime = "nodejs";

export const POST = withApiHandler(async (request, { requestId }) => {
  const body = await readAndValidateJsonBody(request, fanRequestSchema);
  const result = await runFanAssistant(body);
  return jsonSuccess(result, requestId);
});
