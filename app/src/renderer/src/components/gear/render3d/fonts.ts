import archivoNarrow from "@fontsource/archivo-narrow/files/archivo-narrow-latin-700-normal.woff2?url";
import racingSansOne from "@fontsource/racing-sans-one/files/racing-sans-one-latin-400-normal.woff2?url";
import russoOne from "@fontsource/russo-one/files/russo-one-latin-400-normal.woff2?url";
import yellowtail from "@fontsource/yellowtail/files/yellowtail-latin-400-normal.woff2?url";
import oswald from "@fontsource/oswald/files/oswald-latin-700-normal.woff2?url";
import playfairDisplay from "@fontsource/playfair-display/files/playfair-display-latin-800-italic.woff2?url";
import lobster from "@fontsource/lobster/files/lobster-latin-400-normal.woff2?url";
import cinzel from "@fontsource/cinzel/files/cinzel-latin-800-normal.woff2?url";
import pacifico from "@fontsource/pacifico/files/pacifico-latin-400-normal.woff2?url";
import josefinSans from "@fontsource/josefin-sans/files/josefin-sans-latin-700-normal.woff2?url";
import cormorantGaramond from "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-700-italic.woff2?url";
import blackOpsOne from "@fontsource/black-ops-one/files/black-ops-one-latin-400-normal.woff2?url";
import bebasNeue from "@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff2?url";
import righteous from "@fontsource/righteous/files/righteous-latin-400-normal.woff2?url";
import orbitron from "@fontsource/orbitron/files/orbitron-latin-700-normal.woff2?url";
import anton from "@fontsource/anton/files/anton-latin-400-normal.woff2?url";
import rye from "@fontsource/rye/files/rye-latin-400-normal.woff2?url";

const FACES: [string, string][] = [
  ["Archivo Narrow", archivoNarrow],
  ["Racing Sans One", racingSansOne],
  ["Russo One", russoOne],
  ["Yellowtail", yellowtail],
  ["Oswald", oswald],
  ["Playfair Display", playfairDisplay],
  ["Lobster", lobster],
  ["Cinzel", cinzel],
  ["Pacifico", pacifico],
  ["Josefin Sans", josefinSans],
  ["Cormorant Garamond", cormorantGaramond],
  ["Black Ops One", blackOpsOne],
  ["Bebas Neue", bebasNeue],
  ["Righteous", righteous],
  ["Orbitron", orbitron],
  ["Anton", anton],
  ["Rye", rye],
];

/** Loads the typefaces printed on the gear into this worker, which does not see the ones the page's stylesheet declares. */
export async function loadGearFonts(fonts: FontFaceSet): Promise<void> {
  await Promise.all(
    FACES.map(async ([family, url]) => {
      const face = new FontFace(family, `url(${url})`, { weight: "100 900" });
      fonts.add(await face.load());
    }),
  );
}
