import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// findBy*/waitFor default to 1 s. Several UI steps deliberately take a few hundred ms
// (the TOTP success wave before navigating, drawer/toast exit animations), which left
// too little headroom on a busy CI runner.
configure({ asyncUtilTimeout: 3000 });

// jsdom has no IntersectionObserver (motion's useInView): report everything as visible.
class VisibleIntersectionObserver {
  constructor(private cb: IntersectionObserverCallback) {}
  observe(target: Element) {
    this.cb(
      [
        {
          isIntersecting: true,
          target,
          intersectionRatio: 1,
        } as IntersectionObserverEntry,
      ],
      this as unknown as IntersectionObserver,
    );
  }
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
vi.stubGlobal("IntersectionObserver", VisibleIntersectionObserver);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.stubGlobal("IntersectionObserver", VisibleIntersectionObserver);
});
