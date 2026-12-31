import type { RigBackground } from "@shared/host/app";
import roomUrl from "@/assets/backdrops/rig-room.webp";
import stageUrl from "@/assets/backdrops/rig-stage.webp";
import studioUrl from "@/assets/backdrops/rig-studio.webp";

export const SCENES: Record<RigBackground, { label: string; url: string }> = {
  studio: { label: "Studio", url: studioUrl },
  room: { label: "Room", url: roomUrl },
  stage: { label: "Stage", url: stageUrl },
};
