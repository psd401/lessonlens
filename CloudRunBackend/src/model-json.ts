/**
 * Parses the JSON body of a Gemini analysis reply.
 *
 * The requests set responseMimeType 'application/json', so the reply is
 * normally bare JSON and the first JSON.parse succeeds. A reply wrapped in a
 * ```json ... ``` fence is still accepted as a fallback.
 *
 * The fence is found with indexOf rather than a regex. The earlier pattern,
 * /```json\s*([\s\S]*?)\s*```/, has three overlapping quantifiers that can
 * each match whitespace; on "```json" followed by a long whitespace run and
 * no closing fence it backtracks in cubic time and blocks the event loop.
 * indexOf and trim run in linear time on any input.
 *
 * Returns any and throws, as JSON.parse does, when no usable JSON is found.
 */
export function parseModelJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch (err) {
    const open = text.indexOf('```json');
    if (open === -1) throw err;
    const bodyStart = open + '```json'.length;
    const close = text.indexOf('```', bodyStart);
    if (close === -1) throw err;
    return JSON.parse(text.slice(bodyStart, close).trim());
  }
}
