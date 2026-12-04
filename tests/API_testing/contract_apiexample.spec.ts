import { test, expect } from '@playwright/test';

/**
 * Hand-written contract checks for the same two calls as apiexample.spec.ts.
 *
 * A contract test checks what a response must look like: the status code,
 * the Content-Type header, and the shape and types of the body.
 * apiexample.spec.ts checks example values instead, such as the word "Google"
 * or the exact strings "foo" and "bar".
 *
 * The same two calls are also written with libraries:
 * - pact_contract_apiexample.spec.ts declares the contract with Pact and calls a local mock.
 * - zog_contract_apiexample.spec.ts checks the live response body with Zod.
 * This file calls the live servers and checks the contract with Playwright expects.
 */

test('GET https://www.google.com/ matches the HTML contract', async ({ request }) => {
  // Contract for this call: HTTP 200, an HTML Content-Type, and a non-empty HTML document.
  // This test does not look for the word "Google".
  const response = await request.get('https://www.google.com/');

  // The contract requires a successful response.
  expect(response.status()).toBe(200);

  // The contract requires an HTML document, not JSON or plain text.
  const contentType = response.headers()['content-type'] ?? '';
  expect(contentType).toContain('text/html');

  // Structural check only: the body must be present and start as an HTML document.
  const responseBody = (await response.text()).trim();
  expect(responseBody.length).toBeGreaterThan(0);
  expect(responseBody.toLowerCase()).toMatch(/^<!doctype html>|^<html[\s>]/);
});

test('POST /posts matches the JSON contract', async ({ request }) => {
  // Contract for this call: HTTP 201, a JSON Content-Type, and an object with
  // id (number), title (string), body (string), and userId (number).
  // The contract requires those types. It does not require the exact strings "foo" and "bar".

  // Payload: the JSON body sent with the request. The contract describes the response.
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

  // Confirm every required field is present and has the type the contract names.
  const postResponseBody: unknown = await postResponse.json();
  expectPostsContract(postResponseBody);
});

/**
 * Asserts the posts response contract.
 * The value must be an object with id (number), title (string), body (string), and userId (number).
 * A missing field or a wrong type fails the test at that field.
 */
function expectPostsContract(value: unknown): void {
  expect(typeof value).toBe('object');
  expect(value).not.toBeNull();

  const record = value as Record<string, unknown>;
  expect(typeof record.id).toBe('number');
  expect(typeof record.title).toBe('string');
  expect(typeof record.body).toBe('string');
  expect(typeof record.userId).toBe('number');
}
