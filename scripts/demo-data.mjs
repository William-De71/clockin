// Remplit une base Clockin neuve avec une année de travail fictive, jusqu'à
// aujourd'hui. Sert aux captures du README, à l'essai de démarrage et à découvrir
// l'application.
//
//   DATABASE_PATH=data/demo.db PORT=3010 node server.js   # crée la base, puis Ctrl+C
//   node scripts/demo-data.mjs data/demo.db
//   DATABASE_PATH=data/demo.db PORT=3010 node server.js   # http://localhost:3010
//
// Toutes les données sont inventées. Le script refuse une base déjà remplie.
import Database from 'better-sqlite3';

const file = process.argv[2];
if (!file) {
	console.error('Usage : node scripts/demo-data.mjs <base.db>');
	process.exit(1);
}
const db = new Database(file, { fileMustExist: true });
if (db.prepare('select (select count(*) from places) + (select count(*) from days) n').get().n > 0) {
	console.error('Cette base contient déjà des données : utilise une base neuve.');
	process.exit(1);
}

// Hasard reproductible : les mêmes horaires à chaque fois
let seed = 42;
const rand = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
const around = (minutes, spread) => minutes + Math.round(rand() * spread);

const addPlace = db.prepare('insert into places (name, color, remote, fixed_minutes, km_one_way, stay_on_site, voucher) values (?, ?, ?, ?, ?, ?, ?)');
const addDay = db.prepare('insert into days (date, place_id, status, am_start, am_end, pm_start, pm_end, note) values (?, ?, ?, ?, ?, ?, ?, ?)');

db.transaction(() => {
	const office = addPlace.run('Bureau', '#0f766e', 0, null, 18, 0, 1).lastInsertRowid;
	const home = addPlace.run('Télétravail', '#2563eb', 1, 450, 0, 0, 1).lastInsertRowid;
	const client = addPlace.run('Chez un client', '#7c3aed', 0, null, 140, 1, 0).lastInsertRowid;

	const now = new Date();
	const year = now.getFullYear();
	const today = Date.UTC(year, now.getMonth(), now.getDate());
	// Fériés à date fixe seulement : laissés vides, l'application les reconnaît
	const holidays = ['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'];

	for (let t = Date.UTC(year, 0, 1); t <= today; t += 86_400_000) {
		const date = new Date(t).toISOString().slice(0, 10);
		const day = date.slice(5);
		const weekday = new Date(t).getUTCDay();
		if (weekday === 0 || weekday === 6 || holidays.includes(day)) continue;

		const status = (day >= '08-03' && day <= '08-21') || (day >= '02-16' && day <= '02-20') ? 'conges' : null;
		if (status) {
			addDay.run(date, null, status, null, null, null, null, '');
			continue;
		}
		const trip = Number(day.slice(3)) >= 8 && Number(day.slice(3)) <= 14 && Number(day.slice(0, 2)) % 3 === 0 && (weekday === 2 || weekday === 3);
		if (trip) addDay.run(date, client, null, 450, 720, 780, around(1080, 45), 'Visite de chantier');
		else if (weekday === 2 || weekday === 5) addDay.run(date, home, null, null, null, null, null, '');
		else {
			// Journée du jour en cours : pointée le matin seulement
			const running = t === today;
			addDay.run(date, office, null, around(475, 15), running ? null : 720, running ? null : around(775, 10), running ? null : around(1005, 40), '');
		}
	}
})();
console.log(`Base de démonstration remplie : ${db.prepare('select count(*) n from days').get().n} journées.`);
db.close();
