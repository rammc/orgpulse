import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateFixSuggestion } from '../../src/metadata/fixSuggestions/fixSuggester.js';

const finding = { pattern: 'SOQL_IN_LOOP', file: 'A.cls', line: 1, snippet: 'x' };

function mockResponse(body) {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => body });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('Claude fix suggestions', () => {
  it('reads the text block when a thinking block comes first', async () => {
    const fetchMock = mockResponse({
      stop_reason: 'end_turn',
      content: [
        { type: 'thinking', thinking: '', signature: 's' },
        { type: 'text', text: 'fix' },
      ],
    });
    const result = await generateFixSuggestion({ finding, apiKey: 'k', model: 'sonnet' });
    expect(result.text).toBe('fix');
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.output_config).toEqual({ effort: 'low' });
    expect(body.max_tokens).toBe(16000);
  });

  it('sends no effort setting to Haiku', async () => {
    const fetchMock = mockResponse({
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: 'fix' }],
    });
    await generateFixSuggestion({ finding, apiKey: 'k' });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).not.toHaveProperty('output_config');
  });

  it.each(['refusal', 'max_tokens'])('rejects a response stopped by %s', async (stop_reason) => {
    mockResponse({ stop_reason, content: [{ type: 'text', text: 'partial' }] });
    await expect(generateFixSuggestion({ finding, apiKey: 'k' })).rejects.toMatchObject({
      type: stop_reason,
    });
  });
});
