import { test, expect } from '@playwright/test';
import { z } from 'zod';

/**
 * Zod contract checks for the same two calls as contract_apiexample.spec.ts.
 *
 * The filename starts with zog_ so this file is easy to tell apart from the
 * hand-written contract file and the Pact file. The library itself is Zod.
 *
 * Zod is a schema library. Each schema names the fields and types the body must have.
 * These tests still call the live servers. Zod checks the body that comes back.
 * Status and Content-Type stay as Playwright expects, because those are HTTP
 * details and not fields inside the body.
 *
 * schema.parse throws a ZodError when a field is missing or has the wrong type.
 * The error names that field. safeParse is used below so the Playwright report
 * shows the Zod message instead of an uncaught exception.
 */

// GET body contract: a non-empty string that starts as an HTML document.
// This schema does not look for the word "Google".
const htmlDocumentSchema = z
  .string()
  .trim()
  .min(1)
  .regex(/^<!doctype html>|^<html[\s>]/i, 'Body must start as an HTML document');

// POST body contract: these four fields, with these types.
// "foo" and "bar" are only the words sent in the request. They are not required in the response.
const postResponseSchema = z.object({
  id: z.number(),
  title: z.string(),
  body: z.string(),
  userId: z.number(),
});

test('GET https://www.google.com/ matches the HTML contract', async ({ request }) => {
  // Contract for this call: HTTP 200, an HTML Content-Type, and a non-empty HTML document.
  const response = await request.get('https://www.google.com/');

  // The contract requires a successful response.
  expect(response.status()).toBe(200);

  // The contract requires an HTML document, not JSON or plain text.
  const contentType = response.headers()['content-type'] ?? '';
  expect(contentType).toContain('text/html');

  // Zod checks the body against htmlDocumentSchema.
  // failure.message is the Zod explanation when the body does not match.
  const parsed = htmlDocumentSchema.safeParse(await response.text());
  expect(parsed.success, parsed.success ? undefined : parsed.error.message).toBe(true);
});

test('POST /posts matches the JSON contract', async ({ request }) => {
  // Contract for this call: HTTP 201, a JSON Content-Type, and postResponseSchema.
  // Payload: the JSON body sent with the request. The schema describes the response.
  const postResponse = await request.post('https://jsonplaceholder.typicode.com/posts', {
    data: {
      title: 'foo',
      body: 'bar',
      userId: 1,
    },
  });

  // Creating a post must return 201 Created.
  expect(postResponse.status()).toBe(201);

  // The contract requires a JSON body.
  const contentType = postResponse.headers()['content-type'] ?? '';
  expect(contentType).toContain('application/json');

  // Zod checks id, title, body, and userId. A wrong type fails on that field.
  const parsed = postResponseSchema.safeParse(await postResponse.json());
  expect(parsed.success, parsed.success ? undefined : parsed.error.message).toBe(true);
});
