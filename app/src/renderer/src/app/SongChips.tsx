import { AnalysisChip } from "./AnalysisChip";
import { ConversionChip } from "./ConversionChip";
import { SongRunChip } from "./SongRunChip";

/** Song work in the status bar. Loaded on its own, because it brings the song analysis with it. */
export default function SongChips() {
  return (
    <>
      <SongRunChip />
      <AnalysisChip />
      <ConversionChip />
    </>
  );
}
