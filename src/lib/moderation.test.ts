import { expect, it } from "vitest";
import { findAbuse } from "./moderation";

it("stops abusive words, also with look-alike characters and spacing", () => {
  expect(findAbuse("you are a b1tch")).toBe("bitch");
  expect(findAbuse("just KYS already")).toBe("kys");
  expect(findAbuse("kill    yourself")).toBe("kill yourself");
  expect(findAbuse("chutiya hai tu")).toBe("chutiya");
  expect(findAbuse("m0therfucker")).toBe("motherfucker");
  expect(findAbuse("r e t a r d")).toBe("retard");
});

it("lets everyday words through", () => {
  for (const ok of ["Glass skin in 3 steps", "Assessment of my class", "Pakistan travel vlog", "Spice kits are here", "This serum is the best!!!", ""])
    expect(findAbuse(ok)).toBeNull();
});
