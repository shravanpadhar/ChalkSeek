import "server-only";

export type FailureKind = "rate" | "server" | "timeout" | "network" | "refused" | "shape" | "no_key";

/** Carries a short code only, so logging it can never leak a key or a question. */
export class ProviderError extends Error {
  constructor(readonly provider: string, readonly kind: FailureKind, readonly status?: number) {
    super(`${provider}: ${kind}${status ? ` (${status})` : ""}`);
  }
}

export async function postJson(
  provider: string, url: string, headers: Record<string, string>, body: unknown, timeoutMs: number, signal?: AbortSignal,
): Promise<unknown> {
  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: combined,
      cache: "no-store",
    });
    if (!response.ok) {
      const kind = response.status === 429 ? "rate" : response.status >= 500 ? "server" : "refused";
      throw new ProviderError(provider, kind, response.status);
    }
    return await response.json();
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if (combined.aborted) throw new ProviderError(provider, "timeout");
    throw new ProviderError(provider, error instanceof SyntaxError ? "shape" : "network");
  }
}
