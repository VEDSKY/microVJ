#!/usr/bin/env node
// Assembles a deployable static build in ./dist for virtual hosting.
// The app is pure vanilla ES modules — there is no bundler or compiler step,
// so the "build" is a curated copy of the runtime files plus an Apache
// .htaccess that makes sure ES modules, fonts and video are served with the
// correct MIME types on shared hosting.
'use strict';

import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');

// Runtime files copied to the build output. Test pages (selftest.html,
// smoke.html), docs (README, DEPLOY) and package.json stay in the repo.
const FILES = ['index.html', 'projector.html', 'styles.css', 'projector.css'];
// js/ is the runtime; docs/ and tech-docs/ ship the HTML documentation.
const DIRS = ['js', 'docs', 'tech-docs'];

// Only the font files actually referenced by styles.css / projector.css
// (plus their licences). The Manrope static/ variants and READMEs are unused.
const FONTS = [
    'fonts/Manrope/Manrope-VariableFont_wght.ttf',
    'fonts/Manrope/OFL.txt',
    'fonts/Julius_Sans_One/JuliusSansOne-Regular.ttf',
    'fonts/Julius_Sans_One/OFL.txt',
    'fonts/Special_Gothic_Expanded_One/SpecialGothicExpandedOne-Regular.ttf',
    'fonts/Special_Gothic_Expanded_One/OFL.txt'
];

// macOS resource forks / metadata that must never reach the server.
const isJunk = (src) => /(^|[\\/])(\._|\.DS_Store$|Thumbs\.db$)/.test(src);

const HTACCESS = `# microVJ — Apache configuration for virtual hosting.
# Every directive is guarded with <IfModule> so the site keeps working even
# when a shared host has a module disabled.

# Serve index.html for directory requests; do not expose the file listing.
DirectoryIndex index.html
Options -Indexes
AddDefaultCharset UTF-8

# Correct MIME types. Some older shared hosts still serve .js as text/plain,
# which breaks native ES modules (browsers refuse them under strict MIME checks).
<IfModule mod_mime.c>
    AddType text/javascript .js .mjs
    AddType text/css .css
    AddType application/json .json .vjproj
    AddType font/ttf .ttf
    AddType font/otf .otf
    AddType font/woff .woff
    AddType font/woff2 .woff2
    AddType image/svg+xml .svg
    AddType video/mp4 .mp4
    AddType video/webm .webm
    AddType video/ogg .ogv
</IfModule>

# gzip compression for text assets.
<IfModule mod_deflate.c>
    AddOutputFilterByType DEFLATE text/html text/css text/javascript application/javascript application/json image/svg+xml
</IfModule>

# Caching: HTML must stay fresh after a redeploy, modules are cached briefly,
# fonts for longer.
<IfModule mod_expires.c>
    ExpiresActive On
    ExpiresByType text/html "access plus 0 seconds"
    ExpiresByType text/css "access plus 1 hours"
    ExpiresByType text/javascript "access plus 1 hours"
    ExpiresByType application/javascript "access plus 1 hours"
    ExpiresByType application/json "access plus 0 seconds"
    ExpiresByType font/ttf "access plus 30 days"
    ExpiresByType image/svg+xml "access plus 30 days"
</IfModule>

<IfModule mod_headers.c>
    <FilesMatch "\\.(html)$">
        Header set Cache-Control "no-cache, must-revalidate"
    </FilesMatch>
    Header set X-Content-Type-Options "nosniff"
    Header set Referrer-Policy "no-referrer-when-downgrade"
</IfModule>

# Uncomment after an SSL certificate is active on the hosting:
# <IfModule mod_rewrite.c>
#     RewriteEngine On
#     RewriteCond %{HTTPS} !=on
#     RewriteRule ^(.*)$ https://%{HTTP_HOST}/$1 [R=301,L]
# </IfModule>
`;

function fail(message) {
    console.error(`[build] ERROR: ${message}`);
    process.exit(1);
}

// 1. Clean output.
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// 2. Copy runtime files.
for (const file of FILES) {
    if (!existsSync(join(root, file))) fail(`missing runtime file: ${file}`);
    copyFileSync(join(root, file), join(dist, file));
}

// 3. Copy JS module tree, skipping macOS junk.
for (const dir of DIRS) {
    if (!existsSync(join(root, dir))) fail(`missing directory: ${dir}`);
    cpSync(join(root, dir), join(dist, dir), { recursive: true, filter: (src) => !isJunk(src) });
}

// 4. Copy only the referenced fonts.
for (const font of FONTS) {
    if (!existsSync(join(root, font))) fail(`missing font file: ${font}`);
    const target = join(dist, font);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(root, font), target);
}

// 5. Apache config for shared hosting.
writeFileSync(join(dist, '.htaccess'), HTACCESS);

console.log(`[build] Done — deployable files are in ${dist}`);
console.log('[build] Upload the contents of dist/ to your hosting public directory.');
