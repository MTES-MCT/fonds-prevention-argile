import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import content from "../content/content.json";
import CollectivitesSection from "./CollectivitesSection";

describe("CollectivitesSection", () => {
  it("mène les collectivités à leur kit de communication", () => {
    render(<CollectivitesSection />);

    expect(
      screen.getByRole("heading", { level: 2, name: /Informez vos habitants sur le risque argile/ })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: content.collectivites_section.cta_label })).toHaveAttribute(
      "href",
      "/kit-de-communication"
    );
  });
});
