// Verifies that every ES module import in dist/js resolves to a real file and
// that the HTML entry points reference existing assets. Build validation only.
'use strict';

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), 'dist');
let problems = 0;

function walk(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]
    );
}

for (const file of walk(join(dist, 'js'))) {
    const source = readFileSync(file, 'utf8');
    // Only real module specifiers: import/export statements (avoids matching
    // prose such as "from \"connecting\"" inside comments or strings).
    for (const match of source.matchAll(/^\s*(?:import|export)\b[^;]*?from\s+['"]([^'"]+)['"]/gm)) {
        const target = resolve(dirname(file), match[1]);
        if (!existsSync(target)) {
            console.error(`MISSING IMPORT: ${file} -> ${match[1]}`);
            problems++;
        }
    }
}

for (const page of ['index.html', 'projector.html']) {
    const html = readFileSync(join(dist, page), 'utf8');
    for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
        const target = resolve(dist, match[1]);
        if (!existsSync(target)) {
            console.error(`MISSING ASSET: ${page} -> ${match[1]}`);
            problems++;
        }
    }
}

if (problems) {
    console.error(`[verify] FAILED: ${problems} problem(s)`);
    process.exit(1);
}
console.log('[verify] OK — all imports and asset references resolve');
