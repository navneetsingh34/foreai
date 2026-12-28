import { Injectable } from '@nestjs/common';

// The only place that talks to DeepSeek. Settings come from backend/.env; the key never leaves the server.

const TIMEOUT_MS = 5000;

export type ModelReply = { json: unknown; inputTokens: number; outputTokens: number };

export type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } };

export type ChatTurn =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string; tool_calls?: ToolCall[] }
  | { role: 'tool'; content: string; tool_call_id: string };

type Completion = {
  choices?: { message?: { content?: string | null; tool_calls?: ToolCall[] } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};

const tokens = (body: Completion) => ({ inputTokens: body.usage?.prompt_tokens ?? 0, outputTokens: body.usage?.completion_tokens ?? 0 });

@Injectable()
export class DeepseekService {
  isConfigured() {
    return Boolean(process.env.DEEPSEEK_API_KEY?.trim());
  }

  private async request(body: object, signal: AbortSignal): Promise<Completion> {
    const base = (process.env.DEEPSEEK_BASE_URL?.trim() || 'https://api.deepseek.com').replace(/\/$/, '');
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY?.trim()}` },
      body: JSON.stringify({
        model: process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-flash',
        // On by default, and slower and dearer than this needs.
        thinking: { type: 'disabled' },
        ...body,
      }),
      signal,
    });
    // The body of an error can echo the request, so only the status is reported.
    if (!res.ok) throw new Error(`DeepSeek returned ${res.status}`);
    return (await res.json()) as Completion;
  }

  /** One JSON-mode reply. Throws on a timeout, an error status or a reply that isn't JSON. */
  async askModel(system: string, user: string, { maxTokens = 400, timeoutMs = TIMEOUT_MS } = {}): Promise<ModelReply> {
    const body = await this.request(
      {
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        response_format: { type: 'json_object' },
        temperature: 0,
        max_tokens: maxTokens,
      },
      AbortSignal.timeout(timeoutMs),
    );
    // DeepSeek documents that the content can come back blank; JSON.parse then throws.
    return { json: JSON.parse(body.choices?.[0]?.message?.content?.trim() ?? ''), ...tokens(body) };
  }

  /** One chat turn: either a written reply or a request to use tools. */
  async complete(messages: ChatTurn[], options: { tools: object[]; toolChoice: 'auto' | 'none'; signal: AbortSignal }) {
    const body = await this.request(
      { messages, tools: options.tools, tool_choice: options.toolChoice, temperature: 0.2, max_tokens: 700 },
      options.signal,
    );
    const message = body.choices?.[0]?.message;
    return { content: message?.content ?? '', toolCalls: message?.tool_calls ?? [], ...tokens(body) };
  }
}
