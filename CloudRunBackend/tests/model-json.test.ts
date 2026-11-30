import { describe, expect, test } from 'bun:test';
import { parseModelJson } from '../src/model-json';

describe('parseModelJson', () => {
  test('parses bare JSON', () => {
    expect(parseModelJson('{"a":1}')).toEqual({ a: 1 });
  });

  test('parses JSON wrapped in a ```json fence', () => {
    expect(parseModelJson('Here you go:\n```json\n  {"a": 1}  \n```\nThanks')).toEqual({ a: 1 });
  });

  test('bare JSON whose string values contain a fence is parsed as a whole', () => {
    const text = JSON.stringify({ overallSummary: 'see ```json {"x":2} ```' });
    expect(parseModelJson(text)).toEqual({ overallSummary: 'see ```json {"x":2} ```' });
  });

  test('throws on text with no JSON', () => {
    expect(() => parseModelJson('not json')).toThrow();
  });

  test('throws on an unclosed fence', () => {
    expect(() => parseModelJson('```json\n{"a":1}')).toThrow();
  });

  test('a fence followed by a long whitespace run with no closing fence fails fast', () => {
    // The old regex took ~0.4s at 2,000 spaces and grew cubically, so it would
    // need hours here. The bound is loose so a busy CI runner can't flake it.
    const text = '```json' + ' '.repeat(1_000_000) + 'x';
    const start = performance.now();
    expect(() => parseModelJson(text)).toThrow();
    expect(performance.now() - start).toBeLessThan(2_000);
  });
});
