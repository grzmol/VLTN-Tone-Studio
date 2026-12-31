import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { proposePreset } from "@/song/tonematch/proposal";
import { analysisFixture } from "@/song/tonematch/test-signals";
import { ProposalCard } from "./ProposalCard";

afterEach(cleanup);

it.each(["gp5", "gp200"] as const)("shows the proposed %s amp and cab as gear", (device) => {
  const proposal = proposePreset(analysisFixture(), device);
  const { container } = render(<ProposalCard proposal={proposal} />);
  const shown = [...container.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).join("|");
  for (const code of ["AMP", "CAB"]) expect(shown).toContain(proposal.blocks.find((b) => b.code === code)!.title!);
});
