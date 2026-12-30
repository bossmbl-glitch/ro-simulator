import { defineConfig, loadEnv } from 'vite';

// Anonymous usage counting posts only to this one endpoint, and only when the build sets it.
const usageOrigin = (() => {
  try { return process.env.VITE_USAGE_ENDPOINT ? new URL(process.env.VITE_USAGE_ENDPOINT).origin : ''; } catch { return ''; }
})();

export default defineConfig(({mode})=>{
 const clientId=loadEnv(mode,process.cwd(),'VITE_GOOGLE_DRIVE_CLIENT_ID').VITE_GOOGLE_DRIVE_CLIENT_ID?.trim() ?? '';
 const driveEnabled=/^[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(clientId);
 // Owner-only acceptance build, never set on the public Pages workflow.
 // No game assets are bundled; only exact registered original-origin images.
 const privateArtwork=process.env.VITE_JERRY_PRIVATE_SITE==='1'&&process.env.VITE_JERRY_PRIVATE_ARTWORK==='1';
 const contentSecurityPolicy = [
  "default-src 'none'",
  "script-src 'self'"+(driveEnabled?" https://accounts.google.com/gsi/client":""),
  "worker-src 'self' blob:",
  "style-src 'self'"+(driveEnabled?" https://accounts.google.com/gsi/style":""),
  "img-src 'self' data:"+(privateArtwork?" https://ro.hans-webgametw.com/assets/items/ https://ro.hans-webgametw.com/assets/cards/ https://ro.hans-webgametw.com/assets/icons/":""),
  "manifest-src 'self'",
  `connect-src 'self'${usageOrigin ? ' ' + usageOrigin : ''}${driveEnabled?' https://accounts.google.com/gsi/ https://www.googleapis.com':''}`,
  ...(driveEnabled?['frame-src https://accounts.google.com/gsi/']:[]),
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

 return {
  base: './',
  define: {
    // Freeze the release build time; never advance it on a visitor's reload.
    'import.meta.env.VITE_WIKI_UPDATED_AT': JSON.stringify(new Date().toISOString()),
  },
  plugins: [{
    name: 'wiki-browser-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(/<meta charset="UTF-8"\s*\/?>/i, charset =>
          `${charset}<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy}"><meta name="referrer" content="no-referrer">`);
      },
    },
  }],
  build: {
    outDir: 'dist',
    rollupOptions: {input: {wiki: 'index.html'}},
  },
 };
});
