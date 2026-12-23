import fs from 'node:fs/promises';
import { join, dirname, parse, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { imageSize } from 'image-size';
import { marked } from 'marked';

const __dirname = dirname(fileURLToPath(import.meta.url));
const templatePath = join(__dirname, 'src/app.html');
const buildDir     = join(__dirname, 'docs');
const srcDir       = join(__dirname, 'src');
const pagesDir     = join(__dirname, 'src/pages');

// Preserve diagram source as text for Mermaid to render in the browser.
function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

marked.use({
  renderer: {
    code(token) {
      if (token.lang?.trim().split(/\s+/)[0] !== 'mermaid') return false;
      return `<pre class="mermaid not-prose">${escapeHtml(token.text)}</pre>\n`;
    }
  }
});

const mermaidScript = `
<script type="module">
  import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral' });
  await mermaid.run({ querySelector: '.mermaid' });
</script>
`;


console.log('template: ', templatePath);
console.log('build dir: ', buildDir);
console.log('source dir: ', srcDir);

/**
 * Generates the HTML body for a PhotoSwipe gallery from a directory of images.
 * @param {string} staticDir - File system path to your /static folder (e.g., './static')
 * @returns {string} HTML string to inject into your page template
 */ 
async function make_gallery(staticDir) {
  const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);
  const files = await fs.readdir(staticDir);

  console.log(files)
  const items = await Promise.all(files
    .filter((file) => IMAGE_EXTENSIONS.has(extname(file).toLowerCase()))
    .sort()
    .map(async file => {
      const filePath = join(staticDir, file);
      const buffer = await fs.readFile(filePath);
      const { width, height } = imageSize(buffer);

      // Ensure forward slashes for web URLs
      const alt = parse(file).name.replace(/[-_]/g, ' ');
      const url = "./" + filePath; // Github pages routing

      return `
        <a
          href="${url}"
          data-pswp-width="${width}"
          data-pswp-height="${height}"
          target="_blank"
          class="block mb-4 break-inside-avoid"
        >
          <img
            src="${url}"
            alt="${alt}"
            width="${width}"
            height="${height}"
            loading="lazy"
            class="w-full h-auto block"
          />
        </a>
      `.trim();
    }));

  const body = items.join('\n');

  return `
    <!-- PhotoSwipe CSS (adjust path if serving from node_modules or /static) -->
    <link rel="stylesheet" href="./photoswipe.css" />

    <!-- 4-column masonry container: equal widths, natural aspect-ratio heights -->
    <div id="pswp-gallery" class="not-prose columns-3 gap-4">
      ${body}
    </div>

    <script type="module">
      import PhotoSwipeLightbox from './photoswipe-lightbox.esm.js';

      const lightbox = new PhotoSwipeLightbox({
        gallery: '#pswp-gallery',
        children: 'a',
        pswpModule: () => import('./photoswipe.esm.js')
      });
      lightbox.init();
    </script>
  `.trim();
}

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

  // 1a. Copy all images and assets from /static into /docs/static
  await fs.cp('./static', './docs/static', { recursive: true });
  await fs.cp('./gallery', './docs/gallery', { recursive: true });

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
    const result = app.replace(/<\s*content\s*\/\s*>/g, () => page);
    if (!page.includes('<pre class="mermaid not-prose">')) return result;
    return result.replace(/<\/body>/i, () => mermaidScript + '</body>');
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

  // 6. Build Gallery
  try {
    console.log('[gallery] start')
    // Copy PhotoSwipe assets into /static so the browser can load them directly
    await fs.copyFile('./node_modules/photoswipe/dist/photoswipe.css', join(buildDir, 'photoswipe.css'));
    await fs.copyFile('./node_modules/photoswipe/dist/photoswipe-lightbox.esm.js', join(buildDir, 'photoswipe-lightbox.esm.js'));
    await fs.copyFile('./node_modules/photoswipe/dist/photoswipe.esm.js', join(buildDir, 'photoswipe.esm.js'));

    console.log('[gallery] photoswipe source copied')

    const gallery = await make_gallery('./gallery', '');
    const page = template(gallery);

    console.log('[gallery] gallery generated')

    await fs.writeFile('./docs/gallery.html', page);
    console.log('[gallery] done')
  } catch (err) {
    console.error('Error building gallery: ', err);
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
