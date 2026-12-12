export interface WorkerBatchTtsParams {
  startDay: number;
  endDay: number;
}

/**
 * Call the private Vercel Services "worker" container using the runtime-injected
 * WORKER_URL service binding and shared bearer secret.
 * Must only be called in server functions at runtime (not build time or proxy).
 */
export async function triggerWorkerBatchTts(
  params: WorkerBatchTtsParams
): Promise<{ ok: boolean; status: number; body?: unknown }> {
  const workerBaseUrl = process.env.WORKER_URL;
  const authSecret = process.env.WORKER_AUTH_SECRET;

  if (!workerBaseUrl || !authSecret) {
    throw new Error("WORKER_URL binding and WORKER_AUTH_SECRET must be available at runtime.");
  }

  const endpoint = new URL("/jobs/batch-tts", workerBaseUrl);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authSecret}`,
    },
    body: JSON.stringify(params),
  });

  const body: unknown = await response.json().catch(() => undefined);
  return { ok: response.ok, status: response.status, body };
}
