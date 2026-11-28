import { env } from '../../config/env.js';

// FEATURE: Real DigiLocker OAuth 2.0 + PKCE Requester API provider.
// NOTE: Exact parameter names, scopes, and XML/JSON response signature verification
// must be taken from the official DigiLocker Requester API specification.
// This path is untested until real DigiLocker Requester credentials are provisioned.

function assertRealConfigured() {
  const required = [
    ['DIGILOCKER_AUTH_URL', env.DIGILOCKER_AUTH_URL],
    ['DIGILOCKER_TOKEN_URL', env.DIGILOCKER_TOKEN_URL],
    ['DIGILOCKER_ISSUED_URL', env.DIGILOCKER_ISSUED_URL],
    ['DIGILOCKER_PULL_URL', env.DIGILOCKER_PULL_URL],
    ['DIGILOCKER_CLIENT_ID', env.DIGILOCKER_CLIENT_ID],
    ['DIGILOCKER_CLIENT_SECRET', env.DIGILOCKER_CLIENT_SECRET],
    ['DIGILOCKER_REDIRECT_URI', env.DIGILOCKER_REDIRECT_URI]
  ];
  const missing = required.filter(([, val]) => !val).map(([key]) => key);
  if (missing.length > 0) {
    const err = new Error(`DigiLocker real mode is missing env vars: ${missing.join(', ')}`);
    err.status = 500;
    throw err;
  }
}

export const realProvider = {
  getAuthorizeUrl({ state, codeChallenge }) {
    assertRealConfigured();
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: env.DIGILOCKER_CLIENT_ID,
      redirect_uri: env.DIGILOCKER_REDIRECT_URI,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256'
    });
    return `${env.DIGILOCKER_AUTH_URL}?${params.toString()}`;
  },

  async exchangeCode({ code, codeVerifier }) {
    assertRealConfigured();
    const body = new URLSearchParams({
      code,
      grant_type: 'authorization_code',
      client_id: env.DIGILOCKER_CLIENT_ID,
      client_secret: env.DIGILOCKER_CLIENT_SECRET,
      redirect_uri: env.DIGILOCKER_REDIRECT_URI,
      code_verifier: codeVerifier
    });

    const res = await fetch(env.DIGILOCKER_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
    if (!res.ok) {
      throw new Error(`DigiLocker token exchange failed (${res.status})`);
    }
    const json = await res.json();
    if (!json?.access_token) {
      throw new Error('DigiLocker token response missing access_token');
    }
    return { accessToken: json.access_token };
  },

  async listIssuedDocuments(accessToken) {
    assertRealConfigured();
    const res = await fetch(env.DIGILOCKER_ISSUED_URL, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!res.ok) {
      throw new Error(`DigiLocker issued-documents request failed (${res.status})`);
    }
    const json = await res.json();
    const items = Array.isArray(json?.items) ? json.items : [];
    return items.map((item) => ({
      docId: item.uri || item.id,
      type: item.doctype || 'other',
      title: item.name || item.description || 'Issued Document',
      issuer: item.issuer || 'DigiLocker Issuer',
      issuerId: item.issuerid || 'in.gov.digilocker',
      issuedOn: item.date || null
    }));
  },

  async pullDocument(accessToken, docId) {
    assertRealConfigured();
    const url = `${env.DIGILOCKER_PULL_URL}?uri=${encodeURIComponent(docId)}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!res.ok) {
      throw new Error(`DigiLocker document pull failed (${res.status})`);
    }
    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType = res.headers.get('content-type') || 'application/pdf';

    return {
      docId,
      type: 'other',
      title: 'DigiLocker Document',
      buffer,
      mimeType,
      issuerId: 'in.gov.digilocker',
      metadata: {}
    };
  }
};
