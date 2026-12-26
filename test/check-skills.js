// Menampilkan bagian teks skill tree yang belum bisa dibaca.
const { subs, problems } = require('../src/skilltree.js').parse(require('../src/skills-data.js'));
for (const t of Object.values(subs)) console.log(`${t.cls} > ${t.name}: ${Object.keys(t.byId).length} skill`);
console.log(problems.length ? problems.join('\n') : 'Semua terbaca.');
process.exitCode = problems.length ? 1 : 0;
