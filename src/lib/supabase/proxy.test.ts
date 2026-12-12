import { describe, expect, it } from "vitest";
import { isPublicPath } from "./proxy";

describe("isPublicPath", () => {
  it("lets signed-out visitors see sign-in and the privacy policy", () => {
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/auth/callback")).toBe(true);
    expect(isPublicPath("/privacy")).toBe(true);
  });

  it("keeps the app itself behind sign-in", () => {
    expect(isPublicPath("/")).toBe(false);
    expect(isPublicPath("/battles/new")).toBe(false);
    expect(isPublicPath("/battles/sample")).toBe(false);
  });
});
