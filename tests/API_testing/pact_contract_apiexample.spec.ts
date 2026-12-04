import path from 'path';
import { test, expect } from '@playwright/test';
import { PactV3, MatchersV3 } from '@pact-foundation/pact';

/**
 * Pact consumer contract for the same two calls as contract_apiexample.spec.ts.
 *
 * Pact does not call Google or JSONPlaceholder. Each test does three things:
 * 1. Declare the interaction: the request we will send and the response the provider must return.
 * 2. Pact starts a local mock server that returns the example in that declaration.
 * 3. The test calls the mock. Pact checks that the real request matched the declaration,
 *    then writes the interaction into a pact file under the pacts folder.
 *
 * Matchers such as string(), integer(), and regex() are the contract rules.
 * The value passed to a matcher is only an example. string('foo') means "any string",
 * and 'foo' is the example the mock returns. It does not require the exact word "foo".
 *
 * A passing test here shows that this consumer sent the declared request and could read
 * the mocked response. It does not show that Google or JSONPlaceholder currently meet
 * the contract. Checking a real provider is a separate Pact step, and it only works
 * for a provider you can run that check against.
 */

const { string, integer, regex } = MatchersV3;

// Pact writes one JSON file per consumer and provider pair into this folder.
const pactDir = path.resolve(process.cwd(), 'pacts');

test('GET / matches the HTML contract', async ({ request }) => {
  // Contract for this call: HTTP 200, an HTML Content-Type, and a body that starts as HTML.
  // This interaction does not look for the word "Google".
  const provider = new PactV3({
    consumer: 'ApiExampleConsumer',
    provider: 'Google',
    dir: pactDir,
    logLevel: 'warn',
  });

  provider
    .given('the homepage is available')
    .uponReceiving('a request for the homepage')
    .withRequest({
      method: 'GET',
      path: '/',
    })
    .willRespondWith({
      status: 200,
      headers: {
        // text/html, with or without a charset parameter.
        'Content-Type': regex('text/html.*', 'text/html; charset=utf-8'),
      },
      // HTML example the mock returns. This is a string, not a regex() matcher.
      // Pact JSON-encodes a matcher when that matcher is the entire text body,
      // so the mock would return the matcher object instead of HTML.
      // The expects below check that this example starts as an HTML document.
      body: '<!doctype html><html></html>',
      contentType: 'text/html',
    });

  // executeTest starts the mock, runs this callback, then writes pacts/ApiExampleConsumer-Google.json.
  await provider.executeTest(async (mockServer) => {
    // Call the mock, not https://www.google.com/.
    const response = await request.get(`${mockServer.url}/`);

    // These expects check that the consumer can read the mocked response.
    // The mock returns the examples declared above.
    expect(response.status()).toBe(200);

    const contentType = response.headers()['content-type'] ?? '';
    expect(contentType).toContain('text/html');

    const responseBody = (await response.text()).trim();
    expect(responseBody.length).toBeGreaterThan(0);
    expect(responseBody.toLowerCase()).toMatch(/^<!doctype html>|^<html[\s>]/);
  });
});

test('POST /posts matches the JSON contract', async ({ request }) => {
  // Contract for this call: HTTP 201, a JSON Content-Type, and an object with
  // id (number), title (string), body (string), and userId (number).
  // The matchers require those types. They do not require the exact strings "foo" and "bar".
  const provider = new PactV3({
    consumer: 'ApiExampleConsumer',
    provider: 'JsonPlaceholder',
    dir: pactDir,
    logLevel: 'warn',
  });

  provider
    .given('a user exists')
    .uponReceiving('a request to create a post')
    .withRequest({
      method: 'POST',
      path: '/posts',
      headers: {
        'Content-Type': regex('application/json.*', 'application/json'),
      },
      // Payload shape the consumer sends. Each matcher allows any value of that type.
      body: {
        title: string('foo'),
        body: string('bar'),
        userId: integer(1),
      },
    })
    .willRespondWith({
      status: 201,
      headers: {
        'Content-Type': regex('application/json.*', 'application/json'),
      },
      // Response shape the provider must return. 101, foo, bar, and 1 are examples.
      body: {
        id: integer(101),
        title: string('foo'),
        body: string('bar'),
        userId: integer(1),
      },
    });

  // executeTest writes pacts/ApiExampleConsumer-JsonPlaceholder.json after this callback.
  await provider.executeTest(async (mockServer) => {
    // Payload: the JSON body sent to the mock. It must match the request declaration above.
    const postResponse = await request.post(`${mockServer.url}/posts`, {
      data: {
        title: 'foo',
        body: 'bar',
        userId: 1,
      },
    });

    // The mock returns the example response. These expects check that we can read it.
    expect(postResponse.status()).toBe(201);

    const contentType = postResponse.headers()['content-type'] ?? '';
    expect(contentType).toContain('application/json');

    const postResponseBody: unknown = await postResponse.json();
    expect(typeof postResponseBody).toBe('object');
    expect(postResponseBody).not.toBeNull();

    const record = postResponseBody as Record<string, unknown>;
    expect(typeof record.id).toBe('number');
    expect(typeof record.title).toBe('string');
    expect(typeof record.body).toBe('string');
    expect(typeof record.userId).toBe('number');
  });
});
