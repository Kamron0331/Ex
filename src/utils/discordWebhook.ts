const ALLOWED_DISCORD_HOSTS = new Set([
  'discord.com',
  'discordapp.com',
  'ptb.discord.com',
  'canary.discord.com',
]);

export interface WebhookValidationResult {
  ok: boolean;
  url: string;
  reason: string;
}

/**
 * Strictly validates that a webhook URL targets an official HTTPS Discord webhook endpoint.
 */
export function validateDiscordWebhookUrl(raw: string): WebhookValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {ok: false, url: '', reason: 'Enter a Discord webhook URL first.'};
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {ok: false, url: '', reason: 'Invalid URL format.'};
  }
  if (parsed.protocol !== 'https:') {
    return {ok: false, url: '', reason: 'Webhook URL must start with https://.'};
  }
  if (!ALLOWED_DISCORD_HOSTS.has(parsed.hostname.toLowerCase())) {
    return {ok: false, url: '', reason: 'URL must be an official Discord webhook.'};
  }
  if (!/^\/api\/(v\d+\/)?webhooks\/\d+\/[A-Za-z0-9._-]+/.test(parsed.pathname)) {
    return {ok: false, url: '', reason: 'Missing /api/webhooks/{id}/{token} path.'};
  }
  return {ok: true, url: parsed.toString(), reason: ''};
}

export interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface DiscordEmbedPayload {
  title: string;
  description: string;
  color: number;
  fields?: DiscordEmbedField[];
  footer?: string;
}

export interface WebhookSendResult {
  ok: boolean;
  status: number;
  message: string;
}

export async function sendDiscordWebhook(
  rawUrl: string,
  embed: DiscordEmbedPayload
): Promise<WebhookSendResult> {
  const check = validateDiscordWebhookUrl(rawUrl);
  if (!check.ok) {
    return {ok: false, status: 0, message: check.reason};
  }

  const body = {
    username: 'ExpieTask Watchdog',
    allowed_mentions: {parse: []},
    embeds: [
      {
        title: embed.title.slice(0, 200),
        description: embed.description.slice(0, 1500),
        color: embed.color,
        fields: (embed.fields || []).slice(0, 8).map((f) => ({
          name: f.name.slice(0, 100),
          value: f.value.slice(0, 500),
          inline: Boolean(f.inline),
        })),
        timestamp: new Date().toISOString(),
        footer: {text: embed.footer || 'ExpieTask'},
      },
    ],
  };

  try {
    const res = await fetch(check.url, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(body),
    });

    if (res.ok || res.status === 204) {
      return {ok: true, status: res.status, message: 'Sent to Discord'};
    }
    if (res.status === 429) {
      return {ok: false, status: 429, message: 'Rate limited by Discord (try again shortly)'};
    }
    if (res.status === 401 || res.status === 404) {
      return {ok: false, status: res.status, message: 'Webhook not found or revoked'};
    }
    return {ok: false, status: res.status, message: `Discord returned HTTP ${res.status}`};
  } catch {
    return {ok: false, status: 0, message: 'Network error sending webhook'};
  }
}

export function formatSessionDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
