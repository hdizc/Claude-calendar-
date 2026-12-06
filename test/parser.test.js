// Jalankan: node test/parser.test.js
const assert = require('assert');
const P = require('../js/parser.js');

// Ahad, 6 Disember 2026, 10:00 pagi
const NOW = new Date(2026, 11, 6, 10, 0);
let pass = 0, fail = 0;

function check(input, expected) {
  const got = P.parse(input, NOW);
  try {
    assert.strictEqual(got.length, expected.length, `bilangan event: dapat ${got.length}`);
    expected.forEach((exp, i) => {
      for (const k of Object.keys(exp)) {
        assert.deepStrictEqual(got[i][k], exp[k], `event ${i + 1} "${k}": dapat ${JSON.stringify(got[i][k])}, jangka ${JSON.stringify(exp[k])}`);
      }
    });
    pass++;
  } catch (e) {
    fail++;
    console.log(`✗ "${input}"\n   ${e.message}\n   ${JSON.stringify(got)}`);
  }
}

// --- tarikh relatif ---
check('Esok 3 petang meeting dengan Ali, penting', [{ title: 'Meeting dengan Ali', date: '2026-12-07', start: '15:00', end: '16:00', priority: 1, allDay: false }]);
check('lusa beli barang dapur', [{ title: 'Beli barang dapur', date: '2026-12-08', allDay: true, priority: 2 }]);
check('hari ni pukul 8 malam makan malam dengan family', [{ date: '2026-12-06', start: '20:00' }]);
check('malam ni tengok wayang', [{ title: 'Tengok wayang', date: '2026-12-06', start: '20:00', priority: 3 }]);
check('dalam 3 hari hantar laporan', [{ title: 'Hantar laporan', date: '2026-12-09', priority: 1 }]);

// --- hari dalam minggu ---
check('Jumaat hantar assignment', [{ title: 'Hantar assignment', date: '2026-12-11', allDay: true, priority: 1 }]);
check('Isnin ni 9 pagi kelas', [{ title: 'Kelas', date: '2026-12-07', start: '09:00' }]);
check('Ahad gotong royong', [{ date: '2026-12-13' }]);
check('Ahad ni gotong royong', [{ date: '2026-12-06' }]);
// Hari ini Ahad (hujung minggu), jadi "Rabu depan" = Rabu minggu esok
check('Rabu depan jumpa supervisor 2pm', [{ title: 'Jumpa supervisor', date: '2026-12-09', start: '14:00' }]);
check('next friday team lunch 12:30pm', [{ title: 'Team lunch', date: '2026-12-11', start: '12:30' }]);
check('Sabtu pagi futsal kalau sempat', [{ title: 'Futsal', date: '2026-12-12', start: '09:00', priority: 3 }]);

{ // Khamis 10 Dis: "Jumaat ni" = 11 Dis, "Jumaat depan" = 18 Dis
  const thu = new Date(2026, 11, 10, 9, 0);
  try {
    assert.strictEqual(P.parse('Jumaat ni solat jemaah', thu)[0].date, '2026-12-11');
    assert.strictEqual(P.parse('Jumaat depan solat jemaah', thu)[0].date, '2026-12-18');
    assert.strictEqual(P.parse('Khamis meeting', thu)[0].date, '2026-12-17');
    pass++;
  } catch (e) { fail++; console.log('✗ depan/ni dari Khamis: ' + e.message); }
}

// --- tarikh tepat ---
check('25 dis cuti krismas', [{ title: 'Cuti krismas', date: '2026-12-25', allDay: true }]);
check('12/1 bayar bil api', [{ title: 'Bayar bil api', date: '2027-01-12', priority: 1 }]);
check('Jan 5 2027 interview kerja 10am', [{ title: 'Interview kerja', date: '2027-01-05', start: '10:00', priority: 1 }]);
check('15hb mac majlis kahwin sepupu', [{ title: 'Majlis kahwin sepupu', date: '2027-03-15' }]);

// --- masa ---
check('esok 3-5pm study group', [{ title: 'Study group', start: '15:00', end: '17:00' }]);
check('esok dari 10 hingga 12 tengahari bengkel', [{ title: 'Bengkel', start: '10:00', end: '12:00' }]);
check('esok pukul 3 mesyuarat', [{ title: 'Mesyuarat', start: '15:00' }]);
check('esok 15:30 dentist', [{ start: '15:30', end: '16:30' }]);
check('esok 3.30 petang ambil adik', [{ title: 'Ambil adik', start: '15:30' }]);
check('esok jam 2 setengah petang taklimat', [{ title: 'Taklimat', start: '14:30' }]);
check('esok 9am gym selama 2 jam', [{ title: 'Gym', start: '09:00', end: '11:00' }]);
check('esok 8 malam call mak 30 minit', [{ title: 'Call mak', start: '20:00', end: '20:30' }]);
check('esok 11 pagi brunch', [{ start: '11:00' }]);
check('9pm call', [{ date: '2026-12-06', start: '21:00' }]);
check('8am jogging', [{ date: '2026-12-07', start: '08:00' }]); // dah lepas → esok

// --- lokasi ---
check('esok 2 petang meeting di pejabat dengan bos', [{ title: 'Meeting dengan bos', location: 'pejabat' }]);
check('Selasa 7 malam makan kat Restoran Ali Maju', [{ title: 'Makan', location: 'Restoran Ali Maju', date: '2026-12-08' }]);

// --- banyak event dalam satu ayat ---
check('Esok 3 petang meeting dengan Ali, penting. Jumaat hantar assignment. Sabtu pagi futsal kalau sempat.', [
  { title: 'Meeting dengan Ali', date: '2026-12-07', priority: 1 },
  { title: 'Hantar assignment', date: '2026-12-11', priority: 1 },
  { title: 'Futsal', date: '2026-12-12', priority: 3 },
]);
check('esok gym, Rabu bayar sewa rumah', [
  { title: 'Gym', date: '2026-12-07' },
  { title: 'Bayar sewa rumah', date: '2026-12-09' },
]);
check('esok beli roti, susu dan telur', [{ title: 'Beli roti, susu dan telur', date: '2026-12-07' }]);
check('esok kelas pagi lepas tu Khamis exam math penting', [
  { title: 'Kelas', start: '09:00' },
  { title: 'Exam math', date: '2026-12-10', priority: 1 },
]);

// --- tajuk & prioriti ---
check('aku ada temuduga esok 10 pagi', [{ title: 'Temuduga', priority: 1, start: '10:00' }]);
check('jangan lupa esok ambil baju dobi', [{ title: 'Ambil baju dobi' }]);
check('esok urgent!! siapkan slide', [{ title: 'Siapkan slide', priority: 1 }]);
check('esok kemas bilik, tak penting', [{ title: 'Kemas bilik', priority: 3 }]);
check('esok beli 3 buku', [{ title: 'Beli 3 buku', allDay: true }]);

console.log(`\n${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
