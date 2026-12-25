// Copies what the site serves, and nothing else, into .site for Firebase Hosting.
import { cpSync, rmSync, mkdirSync } from 'node:fs';
const FILES = ['index.html', 'privacy.html', 'terms.html', 'style.css', 'sw.js', 'manifest.webmanifest', 'robots.txt', 'sitemap.xml', 'googlec8df06542dc37c24.html', 'LICENSE', 'THIRD-PARTY.md', 'src', 'vendor', 'img', 'icons', 'fonts'];
rmSync('.site', { recursive: true, force: true }); mkdirSync('.site');
for (const f of FILES) cpSync(f, `.site/${f}`, { recursive: true });
