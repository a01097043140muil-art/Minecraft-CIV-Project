import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {execFileSync} from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'serve-project-zip',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use('/asgard-site.zip', (_req, res, next) => {
            try {
              const zipPath = path.join(os.tmpdir(), 'asgard-site.zip');
              const pyScript = `
import os, zipfile
root = os.getcwd()
exclude_dirs = {'node_modules', 'dist', '.git', '.aistudio', '__pycache__'}
exclude_files = {'bun.lock', 'security_spec.md'}
with zipfile.ZipFile(r"${zipPath}", 'w', zipfile.ZIP_DEFLATED) as zf:
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in exclude_dirs]
        for f in filenames:
            if f in exclude_files or (f.startswith('.env') and f != '.env.example'):
                continue
            full = os.path.join(dirpath, f)
            rel = os.path.relpath(full, root)
            zf.write(full, os.path.join('asgard-site', rel))
`;
              execFileSync('python3', ['-c', pyScript], {cwd: __dirname});
              const stat = fs.statSync(zipPath);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/zip');
              res.setHeader('Content-Length', String(stat.size));
              res.setHeader('Content-Disposition', 'attachment; filename="asgard-site.zip"');
              fs.createReadStream(zipPath).pipe(res);
            } catch {
              next();
            }
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
