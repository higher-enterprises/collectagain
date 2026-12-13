import "server-only";

export async function mercurFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const baseUrl = process.env.MERCUR_BACKEND_URL;
  const apiKey = process.env.MERCUR_SECRET_API_KEY;

  if (!baseUrl || !apiKey) {
    throw new Error("Mercur configuration is missing.");
  }

  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error("Invalid Mercur API path.");
  }

  const headers = new Headers(options.headers);

  headers.set("Authorization", `Basic ${apiKey}`);
  headers.set("Content-Type", "application/json");

  const response = await fetch(
    `${baseUrl.replace(/\/$/, "")}${path}`,
    {
      ...options,
      headers,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    }
  );

  if (!response.ok) {
    throw new Error(`Mercur API error: ${response.status}`);
  }

  return response.json() as Promise<T>;
}
