// Menggabungkan semua berkas menjadi satu HTML mandiri: dist/jejak-lentera.html
const fs = require('fs'), path = require('path'), at = f => path.join(__dirname, f), read = f => fs.readFileSync(at(f), 'utf8');
const css = read('style.css').replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(at(f)).toString('base64')})`);
const html = read('index.html').replace(/<link rel="(manifest|icon)"[^>]*>\n/g, '').replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}</style>`).replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${read(f)}</script>`);
if (/(src|href)="(?!data:)[^"]+"/.test(html.replace(/<script>[\s\S]*?<\/script>/g, '')) || /https?:\/\//.test(html)) throw new Error('Masih ada berkas atau alamat luar');
fs.mkdirSync(at('dist'), { recursive: true }); fs.writeFileSync(at('dist/jejak-lentera.html'), html); console.log('dist/jejak-lentera.html', Math.round(html.length / 1024), 'KB');
