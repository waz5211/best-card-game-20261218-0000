// Emberfall Duel — hand-in program.
// Copies the static game and its screenshots into the output directory
// and writes the dossier the judge reads, using the kit's library.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handInGame(): void {
  mkdirSync(outputDir, { recursive: true });
  for (const folder of ['game', 'screenshots']) {
    /* Clear any stale copy first so a renamed file can never linger
       in the hand-in and break the dossier comparison. */
    rmSync(join(outputDir, folder), { recursive: true, force: true });
    cpSync(join(repoRoot, folder), join(outputDir, folder), { recursive: true });
  }
  const dossier = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Emberfall Duel handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outputDir}`);
}

handInGame();
