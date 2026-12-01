import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { polishedWorkflows, workflows } from '../src/data/catalog.js';
import { detailViews, homeViews, origin } from './site-views.mjs';

try {
  await rm('dist', { recursive: true, force: true });
} catch (error) {
  if (error?.code !== 'EBUSY') throw error;
  for (const entry of await readdir('dist')) await rm(`dist/${entry}`, { recursive: true, force: true });
}

const paths = ['data', 'lib'];
const clientFiles = ['app.css', 'workflow.js'];
for (const path of paths) {
  for (const file of (await readdir(`src/${path}`)).sort()) clientFiles.push(`${path}/${file}`);
}
const hash = createHash('sha256');
for (const file of clientFiles) hash.update(file).update(await readFile(`src/${file}`));
const assets = `assets/site-${hash.digest('hex').slice(0, 12)}`;
await mkdir(`dist/${assets}`, { recursive: true });
for (const file of ['app.css', 'workflow.js', ...paths]) await cp(`src/${file}`, `dist/${assets}/${file}`, { recursive: true });
await cp('src/assets/evidence', 'dist/assets/evidence', { recursive: true });
await cp('docs/screenshots/n8n', 'dist/evidence/n8n', { recursive: true });

function render(template, views) {
  return template.replaceAll('__SITE_ASSETS__', assets).replace(/<!-- ([a-z-]+) -->/g, (token, key) => {
    if (!(key in views)) throw new Error(`Missing HTML section: ${key}`);
    return views[key];
  });
}

const [homeTemplate, workflowTemplate] = await Promise.all([
  readFile('src/index.html', 'utf8'),
  readFile('src/workflow.html', 'utf8'),
]);
const home = render(homeTemplate, homeViews(workflows, polishedWorkflows));
await writeFile('dist/index.html', home);

for (const workflow of workflows) {
  const route = `dist/lab/${workflow.slug}`;
  await mkdir(route, { recursive: true });
  const html = render(workflowTemplate.replace('__WORKFLOW_SLUG__', workflow.slug), detailViews(workflow));
  await writeFile(`${route}/index.html`, html);
}

const sitemap = [`${origin}/`, ...workflows.map((workflow) => `${origin}/lab/${workflow.slug}/`)]
  .map((url) => `  <url><loc>${url}</loc></url>`).join('\n');
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap}\n</urlset>\n`);
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile('dist/404.html', home.replace('<head>', `<head>\n    <base href="${origin}/">`).replace('index,follow', 'noindex,follow'));
console.log(`Built Industrial Automation Lab with ${workflows.length} direct workflow routes`);
