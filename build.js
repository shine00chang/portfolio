import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

import { marked } from 'marked';

const __dirname = dirname(fileURLToPath(import.meta.url));
const templatePath = join(__dirname, 'src/app.html');
const buildDir = join(__dirname, 'docs');
const srcDir = join(__dirname, 'src');
const pagesDir = join(__dirname, 'src/pages');

console.log('template: ', templatePath);
console.log('build dir: ', buildDir);
console.log('source dir: ', srcDir);

async function build() {
  console.log('\nbuilding...');

  // 1. Ensure build directory exists, then clear ONLY .html files
  try {
    await fs.mkdir(buildDir, { recursive: true });
    
    const existingFiles = await fs.readdir(buildDir);
    for (const file of existingFiles) {
      if (file.endsWith('.html')) {
        await fs.unlink(join(buildDir, file));
      }
    }
    console.log('cleared existing .html files');
  } catch (err) {
    console.error('Error managing build directory:', err);
    return;
  }

  // 2. Get template
  let app;
  try {
    app = await fs.readFile(templatePath, { encoding: 'utf8' });
  } catch (err) {
    console.error(`could not read ${templatePath}: `, err);
    return;
  }

  // 3. Find template location
  const keywords = [...app.matchAll(/<\s*content\s*\/\s*>/g)].length;
  if (keywords !== 1) {
    console.error(keywords === 0 ? 'no <content/> found' : 'found multiple <content/> tags');
    return;
  }

  // 4. Insert page into template at <content/>
  function template(page) {
    return app.replace(/<\s*content\s*\/\s*>/g, page);
  }

  // 5. Get pages and write them
  try {
    const files = await fs.readdir(pagesDir);

    const files_html = files.filter(file => file.endsWith(".html"));
    const files_md   = files.filter(file => file.endsWith(".md"));

    // Handle markdown files
    console.log('detected MD files ', files_md);
    await Promise.all(files_md.map(async path => {
      console.log(`[${path}] reading... `);
      const file = await fs.readFile(join(pagesDir, path), { encoding: 'utf8' })

      console.log(`[${path}] invoking marked.js... `);
      const html = marked.parse(file)

      console.log(`[${path}] templating... `);
      const page = template(html);

      // write file to directory
      console.log(`[${path}] writing... `);
      await fs.writeFile(join(buildDir, path.replace('.md', '.html')), page);
    }))

    // Handle html files
    console.log('detected HTML files ', files_html);
    await Promise.all(files_html.map(async path => {
      console.log(`[${path}] reading... `);
      fs.readFile(join(pagesDir, path), { encoding: 'utf8' })
        .then(async file => {
          
          console.log(`[${path}] templating... `);
          const page = template(file);

          // write file to directory
          console.log(`[${path}] writing... `);
          await fs.writeFile(join(buildDir, path), page);
        })
    }));

    console.log('build done.');
  } catch (err) {
    console.error('Error processing pages:', err);
  }
}

// Run the initial build
await build();

// Watch for changes in the src directory (HMR / Live Rebuild)
console.log(`\nWatching for changes in ${srcDir}...`);
try {
  const watcher = fs.watch(srcDir, { recursive: true });
  for await (const event of watcher) {
    if (event.filename) {
      console.log(`\nDetected ${event.eventType} in ${event.filename}`);
      await build();
    }
  }
} catch (err) {
  console.error('Watch error:', err);
}
