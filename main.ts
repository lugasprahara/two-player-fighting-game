// Stormforge Duel — hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ (open game/index.html in a browser and play; there
// is no build step). This program is what enters it: it copies game/ and screenshots/ from beside
// this file into the output directory and writes dossier.json there with buildDossier from the
// vendored make.fun library, exactly as the bounty asks. The grader runs it twice and expects
// byte-identical output, so nothing here depends on time, randomness or the environment beyond
// MAKEFUN_OUTPUT_DIR, which stands in for /output outside the grader:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Play the game locally instead with:  node serve.ts   (then open http://localhost:8080)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps for this bounty: the dossier text is capped, screenshots are few and small,
// and game/ stays far below the file-count and byte limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`stormforge duel: wrote game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${outputDir}`);
} catch (err) {
  // buildDossier refuses an entry the gate would refuse; surface its reason and fail loudly so a
  // local run catches the problem before the entry is submitted.
  if (err instanceof DossierError) {
    console.error(`stormforge duel: dossier refused: ${err.message}`);
  } else {
    console.error('stormforge duel: unexpected failure while building the dossier');
    throw err;
  }
  process.exitCode = 1;
}
