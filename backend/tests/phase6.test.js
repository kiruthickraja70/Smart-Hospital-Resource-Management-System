import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const { server } = await import('../server.js');
const { escapeHtml } = await import('../utils/emailService.js');
const { errorHandler } = await import('../middleware/errorHandler.js');

let baseUrl;

before(async () => {
  if (!server.listening) {
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  } else {
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  }
});

after(async () => {
  if (server.listening) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe('Phase 6 Security Hardening', () => {
  it('sets Helmet security headers on /api/health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(res.headers.get('content-security-policy'));
  });

  it('attaches rate-limit headers on /api/auth/login with X-Forwarded-For behind trust proxy', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.10',
      },
      body: JSON.stringify({ email: 'not-an-email', password: '' }),
    });
    assert.equal(res.status, 400);
    assert.ok(res.headers.get('ratelimit-limit'));
    assert.ok(res.headers.get('ratelimit-remaining'));
  });

  it('escapes HTML special characters in emailService.escapeHtml', () => {
    const escaped = escapeHtml(`<script>alert("xss")</script> & 'test'`);
    assert.equal(escaped, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;');
  });

  it('masks 500 error messages in production mode in errorHandler', () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    let capturedStatus = null;
    let capturedBody = null;
    const mockRes = {
      statusCode: 200,
      status(code) { capturedStatus = code; return this; },
      json(body) { capturedBody = body; return this; },
    };
    errorHandler(new Error('Sensitive DB detail'), {}, mockRes, () => {});
    process.env.NODE_ENV = prevEnv;
    assert.equal(capturedStatus, 500);
    assert.equal(capturedBody.message, 'Internal Server Error');
    assert.equal(capturedBody.stack, undefined);
  });
});
