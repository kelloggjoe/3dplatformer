import { defineConfig, type Plugin } from 'vite';

/** Inlines the bundle so the build is one self-contained index.html that runs from anywhere, even file://. */
function singleFile(): Plugin {
  return {
    name: 'single-file',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = bundle['index.html'];
      if (html?.type !== 'asset') return;
      let src = String(html.source);
      for (const [name, item] of Object.entries(bundle)) {
        if (item.type === 'chunk') {
          const code = item.code.replace(/<\/script/g, '<\\/script');
          src = src.replace(/<script type="module"[^>]*src="[^"]*"[^>]*><\/script>/, '');
          src = src.replace('</body>', () => `<script type="module">${code}</script>\n</body>`);
          delete bundle[name];
        } else if (name.endsWith('.css')) {
          src = src.replace(/<link rel="stylesheet"[^>]*href="\.?\/?assets[^>]*>/, () => `<style>${item.source}</style>`);
          delete bundle[name];
        }
      }
      html.source = src;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [singleFile()],
  build: { assetsInlineLimit: 1e8, modulePreload: false, chunkSizeWarningLimit: 2000 },
});
