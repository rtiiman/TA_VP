const express = require('express');
const fs = require('fs').promises;
//moodul URL'i lahtiharutamiseks et saaks POST osa kätte
const bodyparser = require('body-parser');
//moodul andmebaasiga suhtlemiseks, promises osaga async programmeerimise jaoks
const mysql = require('mysql2/promise');
//moodul .env faili lugemiseks, keskkonnamuutujate parsimiseks
require('dotenv').config();
//moodulid sessioonide jaoks, sessioonide andmeid hoitakse andmebaasis
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);

const dateET = require('./src/dateAndTimeFormattedET.js');
const folkWisdom = require('./src/folkWisdomET.js');
const checkLogin = require('./src/checkLogin.js');
const galleryHelpers = require('./src/galleryHelpers.js');

//andmebaasiühenduse seaded tulevad .env failist
const dbConfig = {
	host: process.env.DB_HOST,
	user: process.env.DB_USER,
	password: process.env.DB_PASS,
	database: process.env.DB_NAME
};

//käivitan express.js funktsiooni ja annan nimeks "app"
const app = express();

//määrame veebilehtede mallide renderdamise mootori
app.set('view engine', 'ejs');

//määran ühe päris kataloogi kättesaadavaks
//redirect: false - kaustade aadressidele (nt /gallery) ei lisata lõppu kaldkriipsu, nii jõuab /gallery galerii marsruudini
app.use(express.static('public', {redirect: false}));

//määran, et POST päringus saadetud andmed on kättesaadavad req.body kaudu
app.use(bodyparser.urlencoded({ extended: false }));

//sessioonide hoidla andmebaasis, tabeli sessions loob moodul ise
//kui .env failis on SES_CREATE_TABLE=false, siis moodul tabelit ei loo (tabel tehakse käsitsi failist SQL_template/sessions.txt)
const sessionStore = new MySQLStore({
	host: process.env.DB_HOST,
	user: process.env.DB_USER,
	password: process.env.DB_PASS,
	database: process.env.DB_NAME,
	createDatabaseTable: process.env.SES_CREATE_TABLE !== 'false'
});
//moodul kustutab aegunud sessioone iga 15 minuti järel, aga ei püüa selle vigu kinni
//kui andmebaas pole sel hetkel kättesaadav, jääks viga käsitlemata ja Node.js lõpetaks kogu serveri töö, seega püüan vea siin kinni
const clearExpiredSessions = sessionStore.clearExpiredSessions.bind(sessionStore);
sessionStore.clearExpiredSessions = () => clearExpiredSessions().catch((err) => {
	console.log('Aegunud sessioonide kustutamine ebaõnnestus: ' + err);
});
//võtan kasutusele sessioonid, küpsise nimi on vaikimisi connect.sid
app.use(session({
	secret: process.env.SES_SECRET,
	store: sessionStore,
	saveUninitialized: false,
	resave: false,
	cookie: {
		maxAge: 1000 * 60 * 60, //sessiooniküpsise aegumisaeg: üks tund
		sameSite: 'lax' //teiselt saidilt tulevate POST päringutega küpsist kaasa ei saadeta
	}
}));

//marsruudid
app.get('/', async (req, res)=>{
	//res.send('Express.js läks käima ja serveerib meile veebi');
	const dayNow = dateET.weekDay();
	const dateNow = dateET.fullDate();
	const timeNow = dateET.fullTime();
	//uusim avalik foto; kui fotot pole või andmebaas ei vasta, avaneb leht ilma fotota
	let latestPhoto = null;
	let conn;
	try {
		conn = await mysql.createConnection(dbConfig);
		//avalik (2) ja kustutamata foto, uusim id järgi
		const sqlReq = 'SELECT filename, alttext FROM galleryphoto WHERE privacy = ? AND deleteid IS NULL ORDER BY id DESC LIMIT 1';
		const [sqlRes] = await conn.execute(sqlReq, [2]);
		if(sqlRes.length > 0){
			latestPhoto = {filename: sqlRes[0].filename, alt: galleryHelpers.altOf(sqlRes[0].alttext)};
		}
	}
	catch (err){
		console.log('Viga avalehe foto lugemisel: ' + err);
	}
	finally {
		if(conn){
			await conn.end();
		}
	}
	res.render('index', {dayNow: dayNow, dateNow: dateNow, timeNow: timeNow, latestPhoto: latestPhoto});
});

app.get('/vanasona', async (req, res)=>{
	try {
		const randomWisdom = await folkWisdom.randomWisdom();
		res.render('vanasona', {wisdom: randomWisdom})
	} catch (err) {
		console.log(err);
		res.render('vanasona', {wisdom: 'Vanasõna lugemine ebaõnnestus.'})
	}
});

//eelmisest projektist toodud leht
app.get('/temp', (req, res)=>{
	res.render('temp');
});

//sisseloginud kasutaja avaleht
app.get('/home', checkLogin.isLogin, (req, res)=>{
	res.render('home');
});

//väljalogimine: sessioon lõpetatakse, küpsis kustutatakse ja suunatakse avalehele
app.get('/logout', (req, res)=>{
	req.session.destroy((err)=>{
		if(err){
			console.log('Viga sessiooni lõpetamisel: ' + err);
		}
		res.clearCookie('connect.sid');
		res.redirect('/');
	});
});

//kasutajakonto loomise marsruudid
const signupRouter = require('./routes/signupRoutes');
app.use('/signup', signupRouter);

//sisselogimise marsruudid
const signinRouter = require('./routes/signinRoutes');
app.use('/signin', signinRouter);

//Eesti filmi marsruudid
const eestifilmRouter = require('./routes/eestifilmRoutes');
app.use('/eestifilm', eestifilmRouter);

//külastuste marsruudid
const visitsRouter = require('./routes/visitsRoutes');
app.use('/visits', visitsRouter);

//galerii üleslaadimise marsruudid
const galleryUploadRouter = require('./routes/galleryUploadRoutes');
app.use('/galleryUpload', galleryUploadRouter);

//oma fotode marsruudid
const galleryOwnRouter = require('./routes/galleryOwnRoutes');
app.use('/galleryOwn', galleryOwnRouter);

//fotogalerii marsruudid (fotofailid /gallery/normal/ ja /gallery/thumbnails/ all serveerib express.static enne seda)
const galleryRouter = require('./routes/galleryRoutes');
app.use('/gallery', galleryRouter);

app.listen(5129);