/**
 * KI-Prüfung einzelner Momente mit Claude (offizielles Anthropic-SDK, direkt aus dem Browser).
 * Der API-Schlüssel des Nutzers bleibt in diesem Browser (localStorage) und wird nur an
 * api.anthropic.com gesendet.
 */
import Anthropic from '@anthropic-ai/sdk';
import { MISTAKES } from '../../data/mistakes';
import { CLAUDE_MODEL } from './apiKey';

export { CLAUDE_MODEL, loadApiKey, saveApiKey } from './apiKey';

/** US-$ pro 1 Mio. Token (Eingabe / Ausgabe) für Claude Opus 5.5 */
const PRICE_IN = 4;
const PRICE_OUT = 20;


export interface MomentContext {
  myChar: string;
  oppChar: string;
  stage: string;
  mySide: 'P1' | 'P2';
  heuristicTitle: string;
  heuristicDetail: string;
  suggestedMistakeId: string;
  /** Zeitpunkte der Bilder im Video (Sekunden) */
  frameTimes: number[];
  /** Prozentverlauf rund um den Moment, z. B. "0:41 Ich 35% / Gegner 80%" */
  percentLog: string[];
}

export interface ClaudeVerdict {
  confirmed: boolean;
  mistakeId: string;
  explanation: string;
  tip: string;
  confidence: number;
}

export interface ClaudeResult {
  verdict: ClaudeVerdict | null;
  refused: boolean;
  costUsd: number;
  servedBy: string;
  fellBack: boolean;
}

const MISTAKE_IDS = [...MISTAKES.map((m) => m.id), 'none'];

const SCHEMA = {
  type: 'object',
  properties: {
    confirmed: { type: 'boolean', description: 'true, wenn auf den Bildern ein Fehler des Spielers erkennbar ist' },
    mistakeId: { type: 'string', enum: MISTAKE_IDS, description: 'passendster Fehler aus dem Katalog, sonst "none"' },
    explanation: { type: 'string', description: 'was auf den Bildern passiert, 2–4 Sätze, Deutsch' },
    tip: { type: 'string', description: 'konkreter Verbesserungstipp, 1–2 Sätze, Deutsch' },
    confidence: { type: 'number', description: '0 bis 1' },
  },
  required: ['confirmed', 'mistakeId', 'explanation', 'tip', 'confidence'],
  additionalProperties: false,
} as const;

const SYSTEM = `Du bist ein erfahrener Coach für Super Smash Bros. Ultimate und prüfst Standbilder aus einem Match.
Du bekommst eine automatische Vermutung (aus der Prozentanzeige abgeleitet) und mehrere Bilder in zeitlicher Reihenfolge.
Beurteile nur, was auf den Bildern und im Prozentverlauf erkennbar ist. Wenn die Bilder nicht reichen, sag das und gib eine niedrige confidence.
"Der Spieler" ist immer die Seite, die als "Ich" markiert ist. Antworte auf Deutsch.
Fehlerkatalog (id: Bezeichnung):
${MISTAKES.map((m) => `${m.id}: ${m.label}`).join('\n')}`;

/** Grobe Kostenschätzung vor dem Senden (Bilder ≈ Breite×Höhe/750 Token) */
export function estimateCostUsd(frames: number, width = 768, height = 432): number {
  const imageTokens = Math.ceil((width * height) / 750) * frames;
  const input = imageTokens + 1500;
  const output = 2500; // inkl. Denkschritte
  return (input * PRICE_IN + output * PRICE_OUT) / 1e6;
}

export function describeError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return 'API-Schlüssel ungültig.';
  if (e instanceof Anthropic.PermissionDeniedError) return 'Der Schlüssel hat keinen Zugriff auf dieses Modell.';
  if (e instanceof Anthropic.RateLimitError) return 'Zu viele Anfragen – kurz warten und erneut versuchen.';
  if (e instanceof Anthropic.BadRequestError) return `Anfrage abgelehnt: ${e.message}`;
  if (e instanceof Anthropic.APIConnectionError) return 'Keine Verbindung zur Claude-API.';
  if (e instanceof Anthropic.APIError) return `API-Fehler ${e.status ?? ''}: ${e.message}`;
  return e instanceof Error ? e.message : String(e);
}

export async function reviewMoment(apiKey: string, ctx: MomentContext, framesJpeg: string[], signal?: AbortSignal): Promise<ClaudeResult> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 });

  const content: Anthropic.Beta.Messages.BetaContentBlockParam[] = [];
  framesJpeg.forEach((data, i) => {
    content.push({ type: 'text', text: `Bild ${i + 1} (Video ${ctx.frameTimes[i]?.toFixed(1) ?? '?'} s):` });
    content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } });
  });
  content.push({
    type: 'text',
    text: [
      `Ich (${ctx.mySide}) spiele ${ctx.myChar} gegen ${ctx.oppChar}${ctx.stage ? ` auf ${ctx.stage}` : ''}.`,
      `Automatische Vermutung: ${ctx.heuristicTitle} – ${ctx.heuristicDetail}`,
      `Vorgeschlagener Fehler: ${ctx.suggestedMistakeId}`,
      ctx.percentLog.length ? `Prozentverlauf:\n${ctx.percentLog.join('\n')}` : '',
      'Prüfe die Vermutung anhand der Bilder. Bestätige oder verwirf sie, wähle den passendsten Fehler und gib einen konkreten Tipp.',
    ]
      .filter(Boolean)
      .join('\n'),
  });

  const response = await client.beta.messages.create(
    {
      model: CLAUDE_MODEL,
      max_tokens: 8000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: 'user', content }],
    },
    { signal },
  );

  const u = response.usage;
  const costUsd = ((u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0)) * PRICE_IN + u.output_tokens * PRICE_OUT) / 1e6;
  const fellBack = (u.iterations ?? []).some((it) => it.type === 'fallback_message');
  const base = { costUsd, servedBy: response.model, fellBack };

  if (response.stop_reason === 'refusal') return { verdict: null, refused: true, ...base };

  const text = response.content
    .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');
  let verdict: ClaudeVerdict | null = null;
  try {
    const v = JSON.parse(text) as ClaudeVerdict;
    verdict = { ...v, confidence: Math.max(0, Math.min(1, Number(v.confidence) || 0)) };
  } catch {
    verdict = null;
  }
  return { verdict, refused: false, ...base };
}
