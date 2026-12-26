// Menampilkan bagian teks skill tree yang belum bisa dibaca.
const { trees, problems } = require('../src/skilltree.js').parse(require('../src/skills-data.js'));
for (const [k, t] of Object.entries(trees)) console.log(`${k}: ${Object.keys(t.byId).length} skill`);
console.log(problems.length ? problems.join('\n') : 'Semua terbaca.');
process.exitCode = problems.length ? 1 : 0;
