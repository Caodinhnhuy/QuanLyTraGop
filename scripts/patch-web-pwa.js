const fs = require('fs');
const path = require('path');

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const iconSrc = path.join(rootDir, 'assets', 'icon.png');
const indexPath = path.join(distDir, 'index.html');
const baseUrl = '/QuanLyTraGop';

if (!fs.existsSync(distDir) || !fs.existsSync(indexPath)) {
  console.error('dist/index.html not found. Run expo export -p web first.');
  process.exit(1);
}

// Copy app icon for iOS Home Screen & PWA manifest
if (fs.existsSync(iconSrc)) {
  fs.copyFileSync(iconSrc, path.join(distDir, 'apple-touch-icon.png'));
  fs.copyFileSync(iconSrc, path.join(distDir, 'icon-512.png'));
}

// Write PWA Web App Manifest
const manifest = {
  name: 'Quản Lý Trả Gop - HD SAISON',
  short_name: 'Trả Góp',
  description: 'Quản lý hồ sơ cho vay và trả góp theo kỳ',
  start_url: `${baseUrl}/`,
  scope: `${baseUrl}/`,
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#EEF4FC',
  theme_color: '#093B97',
  icons: [
    {
      src: `${baseUrl}/apple-touch-icon.png`,
      sizes: '1024x1024',
      type: 'image/png',
      purpose: 'any maskable',
    },
    {
      src: `${baseUrl}/icon-512.png`,
      sizes: '512x512',
      type: 'image/png',
    },
  ],
};
manifest.name = 'Quản Lý Trả Góp';

fs.writeFileSync(
  path.join(distDir, 'manifest.webmanifest'),
  JSON.stringify(manifest, null, 2),
  'utf8'
);

// Inject iOS PWA meta tags into dist/index.html
let html = fs.readFileSync(indexPath, 'utf8');
if (html.includes('name="viewport"')) {
  html = html.replace(
    /<meta\s+name="viewport"[^>]*>/i,
    '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />'
  );
}
const pwaHeadTags = `
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="Quản Lý Trả Góp" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="theme-color" content="#093B97" />
    <link rel="apple-touch-icon" href="${baseUrl}/apple-touch-icon.png" />
    <link rel="manifest" href="${baseUrl}/manifest.webmanifest" />
    <style>
      html, body {
        touch-action: manipulation;
        -webkit-text-size-adjust: 100%;
      }
      input, textarea, select {
        font-size: 16px !important;
      }
    </style>
`;

if (!html.includes('apple-mobile-web-app-capable')) {
  html = html.replace('</head>', `${pwaHeadTags}\n  </head>`);
}

fs.writeFileSync(indexPath, html, 'utf8');

// Copy index.html -> 404.html for GitHub Pages SPA fallback & add .nojekyll
fs.copyFileSync(indexPath, path.join(distDir, '404.html'));
fs.writeFileSync(path.join(distDir, '.nojekyll'), '', 'utf8');

console.log('Patched dist/ for iOS Safari PWA & GitHub Pages.');
