// @vitest-environment node
import { describe, expect, it } from "vitest";
import { clientIpFrom } from "./clientIp";

const h = (init: Record<string, string>) => new Headers(init);

describe("clientIpFrom (who is the browser behind a /bff request)", () => {
  it("takes the address the trusted proxy appended, not what the client sent", () => {
    // The client sent "1.1.1.1, 2.2.2.2"; the platform proxy appended the real address.
    expect(
      clientIpFrom(h({ "x-forwarded-for": "1.1.1.1, 2.2.2.2, 203.0.113.7" })),
    ).toBe("203.0.113.7");
  });

  it("with two trusted hops (CDN + load balancer) takes the second from the right", () => {
    expect(
      clientIpFrom(
        h({ "x-forwarded-for": "6.6.6.6, 203.0.113.7, 10.0.0.2" }),
        2,
      ),
    ).toBe("203.0.113.7");
  });

  it("never uses X-Real-IP (the client can set it)", () => {
    expect(clientIpFrom(h({ "x-real-ip": "9.9.9.9" }))).toBeNull();
    expect(
      clientIpFrom(
        h({ "x-real-ip": "9.9.9.9", "x-forwarded-for": "203.0.113.7" }),
      ),
    ).toBe("203.0.113.7");
  });

  it("rejects anything that is not an IP address (no made-up buckets, no bad audit rows)", () => {
    for (const bad of ["999.1.1.1", "unknown", "1.2.3", "abc, ", "<script>"]) {
      expect(clientIpFrom(h({ "x-forwarded-for": bad }))).toBeNull();
    }
    expect(clientIpFrom(h({}))).toBeNull();
    // Fewer entries than trusted hops: cannot tell, so no IP.
    expect(clientIpFrom(h({ "x-forwarded-for": "203.0.113.7" }), 2)).toBeNull();
  });

  it("normalises ports and IPv4-mapped IPv6", () => {
    expect(clientIpFrom(h({ "x-forwarded-for": "203.0.113.7:51234" }))).toBe(
      "203.0.113.7",
    );
    expect(clientIpFrom(h({ "x-forwarded-for": "[2001:db8::1]:443" }))).toBe(
      "2001:db8::1",
    );
    expect(clientIpFrom(h({ "x-forwarded-for": "::ffff:203.0.113.7" }))).toBe(
      "203.0.113.7",
    );
    expect(clientIpFrom(h({ "x-forwarded-for": "2001:db8::1" }))).toBe(
      "2001:db8::1",
    );
  });
});
