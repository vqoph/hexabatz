import {
  GOOGLE_LINK_RETURN_PATHS,
  sanitizeGoogleLinkReturnPath,
  createGoogleOAuthState,
  parseGoogleOAuthState,
} from './google-oauth-state';

describe('google-oauth-state returnPath', () => {
  const secret = 'test-secret';

  it('allowlists only known return paths', () => {
    expect(sanitizeGoogleLinkReturnPath('/profile/integrations')).toBe('/profile/integrations');
    expect(sanitizeGoogleLinkReturnPath('/integrations/google')).toBe('/integrations/google');
    expect(sanitizeGoogleLinkReturnPath('https://evil.example')).toBeUndefined();
    expect(sanitizeGoogleLinkReturnPath('//evil.example')).toBeUndefined();
    expect(sanitizeGoogleLinkReturnPath('/elsewhere')).toBeUndefined();
  });

  it('allows document editor return paths with a UUID', () => {
    const docPath = '/documents/550e8400-e29b-41d4-a716-446655440000';
    expect(sanitizeGoogleLinkReturnPath(docPath)).toBe(docPath);
    expect(sanitizeGoogleLinkReturnPath('/documents/not-a-uuid')).toBeUndefined();
    expect(
      sanitizeGoogleLinkReturnPath('/documents/550e8400-e29b-41d4-a716-446655440000/extra'),
    ).toBeUndefined();
  });

  it('round-trips returnPath in signed state', () => {
    const state = createGoogleOAuthState('link', 'web', secret, 'user-1', '/profile/integrations');
    const parsed = parseGoogleOAuthState(state, secret);
    expect(parsed).toMatchObject({
      purpose: 'link',
      client: 'web',
      userId: 'user-1',
      returnPath: '/profile/integrations',
    });
    expect(GOOGLE_LINK_RETURN_PATHS).toContain(parsed?.returnPath);
  });

  it('round-trips document editor returnPath in signed state', () => {
    const docPath = '/documents/550e8400-e29b-41d4-a716-446655440000';
    const state = createGoogleOAuthState('link', 'web', secret, 'user-1', docPath);
    const parsed = parseGoogleOAuthState(state, secret);
    expect(parsed?.returnPath).toBe(docPath);
  });

  it('drops invalid returnPath from signed state', () => {
    const state = createGoogleOAuthState('link', 'web', secret, 'user-1', '/not-allowed');
    const parsed = parseGoogleOAuthState(state, secret);
    expect(parsed?.returnPath).toBeUndefined();
  });

  it('round-trips invitationToken in signed login state', () => {
    const state = createGoogleOAuthState(
      'login',
      'web',
      secret,
      undefined,
      undefined,
      'invite-raw-token',
    );
    const parsed = parseGoogleOAuthState(state, secret);
    expect(parsed).toMatchObject({
      purpose: 'login',
      client: 'web',
      invitationToken: 'invite-raw-token',
    });
  });

  it('omits empty invitationToken from signed state', () => {
    const state = createGoogleOAuthState('login', 'web', secret, undefined, undefined, '');
    const parsed = parseGoogleOAuthState(state, secret);
    expect(parsed?.invitationToken).toBeUndefined();
  });
});
