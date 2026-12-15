import { describe, expect, it } from "vitest";

import type { Vault } from "@/lib/vault/types";

import { mergeFetchedVaults } from "./vaultCache";

function vault(id: string, owner = "GOWNER"): Vault {
  return { id, owner } as Vault;
}

describe("mergeFetchedVaults", () => {
  it("preserves an explicitly fetched shared-link vault across an empty owner refresh", () => {
    const shared = vault("12", "GOWNER");
    expect(mergeFetchedVaults([], [shared], new Set(["12"]))).toEqual([shared]);
  });

  it("drops stale vaults that were not explicitly fetched by id", () => {
    const stale = vault("9", "GOTHER");
    expect(mergeFetchedVaults([], [stale], new Set())).toEqual([]);
  });

  it("prefers refreshed list data over the cached copy", () => {
    const cached = vault("12", "GOWNER");
    const fresh = vault("12", "GOWNER");
    expect(mergeFetchedVaults([fresh], [cached], new Set(["12"]))).toEqual([fresh]);
  });
});
