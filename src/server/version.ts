export function version(env: Record<string, string | undefined>, readGit: () => string): string {
  const host = env.VERCEL_GIT_COMMIT_SHA?.trim();
  if (host && /^[0-9a-f]{40}$/i.test(host)) return host;
  try {
    const sha = readGit().trim();
    return /^[0-9a-f]{40}$/i.test(sha) ? sha : "unknown";
  } catch {
    return "unknown";
  }
}
