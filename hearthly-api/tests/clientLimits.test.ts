import { describe, expect, it } from 'vitest';
import { ipBucket } from '../src/modules/admin/clientLimits.js';

describe('ipBucket', () => {
  it('keeps IPv4 addresses as they are', () => {
    expect(ipBucket('203.0.113.9')).toBe('203.0.113.9');
  });

  it('groups IPv6 by /64, whatever the notation', () => {
    const net = '2001:db8:0:1::/64';
    expect(ipBucket('2001:db8:0:1::1')).toBe(net);
    expect(ipBucket('2001:0DB8:0000:0001:ffff:ffff:ffff:ffff')).toBe(net);
    expect(ipBucket('2001:db8:0:1:a:b:c:d')).toBe(net);
    expect(ipBucket('2001:db8::1')).toBe('2001:db8:0:0::/64');
    expect(ipBucket('::1')).toBe('0:0:0:0::/64');
    expect(ipBucket('fe80::')).toBe('fe80:0:0:0::/64');
  });
});
