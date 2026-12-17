import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import nextConfig from "../../../../next.config";

describe("retrait des pages « signes à surveiller »", () => {
  it("n'ouvre plus aucune route : le dossier est privé", () => {
    expect(existsSync(path.join(process.cwd(), "src/app/(main)/signes-a-surveiller"))).toBe(false);
  });

  it("redirige les anciennes adresses vers la section de l'accueil", async () => {
    expect(await nextConfig.redirects?.()).toContainEqual({
      source: "/signes-a-surveiller/:chemin*",
      destination: "/#signes-a-surveiller",
      permanent: true,
    });
  });
});
