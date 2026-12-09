import { isAllowedCorsOrigin, isLocalDevOrigin, loopbackTwinOrigins } from './cors-origins';

describe('loopbackTwinOrigins', () => {
  it('adds 127.0.0.1 and [::1] twins for localhost FRONT_BASE_URL', () => {
    expect(loopbackTwinOrigins('http://localhost:3000').sort()).toEqual([
      'http://127.0.0.1:3000',
      'http://[::1]:3000',
      'http://localhost:3000',
    ]);
  });

  it('adds localhost and [::1] twins for 127.0.0.1 FRONT_BASE_URL', () => {
    expect(loopbackTwinOrigins('http://127.0.0.1:3000').sort()).toEqual([
      'http://127.0.0.1:3000',
      'http://[::1]:3000',
      'http://localhost:3000',
    ]);
  });

  it('does not add loopback twins for a public FRONT_BASE_URL', () => {
    expect(loopbackTwinOrigins('https://hexabatz.example.com')).toEqual([
      'https://hexabatz.example.com',
    ]);
  });

  it('falls back to loopback twins when FRONT_BASE_URL is invalid', () => {
    expect(loopbackTwinOrigins('not a url').sort()).toEqual([
      'http://127.0.0.1:3000',
      'http://[::1]:3000',
      'http://localhost:3000',
    ]);
  });
});

describe('isLocalDevOrigin', () => {
  it('allows loopback, private LAN, .local, and unqualified hostnames', () => {
    expect(isLocalDevOrigin('http://[::1]:3000')).toBe(true);
    expect(isLocalDevOrigin('http://192.168.1.14:3000')).toBe(true);
    expect(isLocalDevOrigin('http://10.0.0.2:3000')).toBe(true);
    expect(isLocalDevOrigin('http://172.16.5.1:3000')).toBe(true);
    expect(isLocalDevOrigin('http://macbook.local:3000')).toBe(true);
    expect(isLocalDevOrigin('http://vincent-s:3000')).toBe(true);
  });

  it('rejects public hosts', () => {
    expect(isLocalDevOrigin('https://evil.example')).toBe(false);
    expect(isLocalDevOrigin('https://hexabatz.example.com')).toBe(false);
  });
});

describe('isAllowedCorsOrigin', () => {
  const localFront = {
    frontBaseUrl: 'http://localhost:3000',
    isProduction: false,
  };

  it('allows missing Origin (non-browser clients)', () => {
    expect(isAllowedCorsOrigin(undefined, localFront)).toBe(true);
  });

  it('allows Firefox IPv6 localhost in development', () => {
    expect(isAllowedCorsOrigin('http://[::1]:3000', localFront)).toBe(true);
  });

  it('allows LAN origins in development', () => {
    expect(isAllowedCorsOrigin('http://192.168.1.14:3000', localFront)).toBe(true);
  });

  it('rejects public origins even in development', () => {
    expect(isAllowedCorsOrigin('https://evil.example', localFront)).toBe(false);
  });

  it('rejects LAN and [::1] in production unless they are the front URL', () => {
    const production = {
      frontBaseUrl: 'https://hexabatz.example.com',
      isProduction: true,
    };
    expect(isAllowedCorsOrigin('http://[::1]:3000', production)).toBe(false);
    expect(isAllowedCorsOrigin('http://192.168.1.14:3000', production)).toBe(false);
    expect(isAllowedCorsOrigin('https://hexabatz.example.com', production)).toBe(true);
  });

  it('still allows [::1] in production when the front is loopback', () => {
    expect(
      isAllowedCorsOrigin('http://[::1]:3000', {
        frontBaseUrl: 'http://localhost:3000',
        isProduction: true,
      }),
    ).toBe(true);
  });
});
