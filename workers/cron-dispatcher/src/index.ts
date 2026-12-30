export interface Env {
  GITHUB_DISPATCH_TOKEN: string;
  GITHUB_REPO?: string;
}

export default {
  async scheduled(
    _event: ScheduledEvent,
    env: Env,
    _ctx: ExecutionContext
  ): Promise<void> {
    const repo = env.GITHUB_REPO || 'agflem/wild-game-platform';
    const url = `https://api.github.com/repos/${repo}/actions/workflows/weekly-recipe.yml/dispatches`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github.v3+json',
        Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`,
        'User-Agent': 'Cloudflare-Worker-Cron-mywildgame',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ref: 'main',
        inputs: {
          trigger_source: 'cloudflare-worker-cron',
        },
      }),
    });

    if (!response.ok) {
      throw new Error(
        `GitHub workflow_dispatch failed: ${response.status} ${await response.text()}`
      );
    }
  },
};
