const mysql = require('mysql2/promise');
const argon2 = require('argon2');
const {textInput, formData} = require('../src/formHelpers.js');

//andmebaasiühenduse seaded tulevad .env failist
const dbConfig = {
	host: process.env.DB_HOST,
	user: process.env.DB_USER,
	password: process.env.DB_PASS,
	database: process.env.DB_NAME
};

//vormi väljad, mille sisestus vea korral tagasi saadetakse (parooli tagasi ei saadeta)
const signinFields = ['emailInput'];

//sama teade nii tundmatu e-posti kui vale parooli korral, et ei saaks teada, kas selline kasutaja on olemas
const wrongLoginNotice = 'Vale e-posti aadress või salasõna!';

//@desc page for signing in
//@route GET /signin
//@access public

const signin = (req, res) => {
	res.render('signin', formData('Ootan sisselogimise andmeid!', signinFields));
};

//@desc page for signing in
//@route POST /signin
//@access public

const signinPost = async (req, res) => {
	//req.body sisu logisse ei kirjuta, sest seal on parool
	const body = req.body || {};
	const email = textInput(body.emailInput);
	const password = typeof body.passwordInput === 'string' ? body.passwordInput : '';
	//kontrollime iga sisendit eraldi ja kogume veateated
	let errors = [];
	if(!email){
		errors.push('E-posti aadress on puudu!');
	}
	if(!password){
		errors.push('Salasõna on puudu!');
	}
	if(errors.length > 0){
		console.log('Andmed pole korrektsed: ' + errors.join(' '));
		return res.render('signin', formData(errors.join(' '), signinFields, body));
	}
	let conn;
	try {
		conn = await mysql.createConnection(dbConfig);
		const sqlReq = 'SELECT id, password FROM users WHERE email = ?';
		const [sqlRes] = await conn.execute(sqlReq, [email]);
		if(sqlRes.length === 0){
			console.log('Sisselogimine ebaõnnestus: tundmatu kasutaja');
			return res.render('signin', formData(wrongLoginNotice, signinFields, body));
		}
		//võrdlen sisestatud parooli andmebaasis oleva räsiga
		const match = await argon2.verify(sqlRes[0].password, password);
		if(!match){
			console.log('Sisselogimine ebaõnnestus: vale salasõna');
			return res.render('signin', formData(wrongLoginNotice, signinFields, body));
		}
		//sisselogimisel teen uue sessiooni (uue id-ga), et keegi ei saaks ette antud sessiooni id kaudu sisseloginud kasutaja sessiooni üle võtta
		await new Promise((resolve, reject) => {
			req.session.regenerate((err) => {
				if(err){
					return reject(err);
				}
				resolve();
			});
		});
		//salvestan sessioonimuutujasse kasutaja id
		req.session.userId = sqlRes[0].id;
		//salvestan sessiooni enne edasisuunamist, et /home leht leiaks juba sisseloginud kasutaja
		await new Promise((resolve, reject) => {
			req.session.save((err) => {
				if(err){
					return reject(err);
				}
				resolve();
			});
		});
		console.log('Sisse logis kasutaja: ' + req.session.userId);
		res.redirect('/home');
	}
	catch (err) {
		console.log('Viga sisselogimisel: ' + err);
		res.render('signin', formData('Tekkis viga, sisselogimine ebaõnnestus!', signinFields, body));
	}
	finally {
		if(conn){
			await conn.end();
		}
	}
};

module.exports = {
	signin,
	signinPost
}
