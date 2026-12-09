import { buildGoogleLinkRedirect, buildGoogleLoginRedirect } from './google-oauth-redirect';

describe('buildGoogleLoginRedirect', () => {
  const tokens = { accessToken: 'access-jwt', refreshToken: 'refresh-opaque' };

  it('web login uses cookies delivery and a front callback without tokens in the URL', () => {
    const redirect = buildGoogleLoginRedirect('web', tokens, 'http://localhost:3000/');
    expect(redirect).toEqual({
      delivery: 'cookies',
      url: 'http://localhost:3000/auth/google/callback',
    });
    expect(redirect.url).not.toContain('accessToken');
    expect(redirect.url).not.toContain('#');
  });

  it('mobile login keeps tokens in the deep-link fragment', () => {
    const redirect = buildGoogleLoginRedirect('mobile', tokens, 'http://localhost:3000');
    expect(redirect.delivery).toBe('fragment');
    expect(redirect.url).toMatch(/^hexabatz:\/\/auth\/google\/callback#accessToken=/);
    expect(redirect.url).toContain('refreshToken=refresh-opaque');
  });
});

describe('buildGoogleLinkRedirect', () => {
  it('web link lands on profile integrations by default', () => {
    expect(
      buildGoogleLinkRedirect('web', true, 'http://localhost:3000', 'hexabatz://auth/google/link'),
    ).toBe('http://localhost:3000/profile/integrations?linked=1');
  });

  it('web link honors an allowlisted returnPath', () => {
    expect(
      buildGoogleLinkRedirect(
        'web',
        false,
        'http://localhost:3000/',
        'hexabatz://auth/google/link',
        '/integrations/google',
      ),
    ).toBe('http://localhost:3000/integrations/google?linked=0');
  });

  it('mobile link uses the configured deep-link base', () => {
    expect(
      buildGoogleLinkRedirect(
        'mobile',
        true,
        'http://localhost:3000',
        'hexabatz://auth/google/link/',
      ),
    ).toBe('hexabatz://auth/google/link?linked=1');
  });
});
