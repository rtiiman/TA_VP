const mysql = require('mysql2/promise');
const validator = require('validator');
const argon2 = require('argon2');
const dateET = require('../src/dateAndTimeFormattedET.js');
const {textInput, intInput, formData} = require('../src/formHelpers.js');

//andmebaasiühenduse seaded tulevad .env failist
const dbConfig = {
	host: process.env.DB_HOST,
	user: process.env.DB_USER,
	password: process.env.DB_PASS,
	database: process.env.DB_NAME
};

//vormi väljad, mille sisestus vea korral tagasi saadetakse (paroole tagasi ei saadeta)
const signupFields = ['firstNameInput', 'lastNameInput', 'birthDateInput', 'genderInput', 'emailInput'];

//parooli nõuded: vähemalt 8 märki, väike täht, suur täht ja number
const passwordOptions = {minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 0};

//@desc page for creating a user account
//@route GET /signup
//@access public

const signup = (req, res) => {
	res.render('signup', formData('Ootan andmeid!', signupFields));
};

//@desc page for creating a user account
//@route POST /signup
//@access public

const signupPost = async (req, res) => {
	//req.body sisu logisse ei kirjuta, sest seal on parool
	const body = req.body || {};
	const firstName = textInput(body.firstNameInput);
	const lastName = textInput(body.lastNameInput);
	const now = new Date(); //fikseerib praeguse hetke
	const birthDate = dateET.fromInput(body.birthDateInput);
	const gender = intInput(body.genderInput);
	const email = textInput(body.emailInput);
	//parooli ei kärbi, tühikud võivad olla parooli osa
	const password = typeof body.passwordInput === 'string' ? body.passwordInput : '';
	const confirmPassword = typeof body.confirmPasswordInput === 'string' ? body.confirmPasswordInput : '';
	//kontrollime iga sisendit eraldi ja kogume veateated
	let errors = [];
	if(!firstName){
		errors.push('Eesnimi on puudu!');
	} else if(firstName.length > 140){
		errors.push('Eesnimi on liiga pikk (kuni 140 märki)!');
	}
	if(!lastName){
		errors.push('Perekonnanimi on puudu!');
	} else if(lastName.length > 100){
		errors.push('Perekonnanimi on liiga pikk (kuni 100 märki)!');
	}
	if(isNaN(birthDate.getTime())){
		errors.push('Sünnikuupäev on puudu või vigane!');
	} else if(birthDate > now){
		errors.push('Sünnikuupäev ei saa olla tulevikus!');
	} else if(birthDate.getFullYear() < 1900){
		//andmebaas ei toeta väga vanu aastaid (alla 1000), seega lubame alates aastast 1900
		errors.push('Sünnikuupäev ei saa olla enne 1900. aastat!');
	}
	//sugu: 1 - mees, 2 - naine
	if(gender !== 1 && gender !== 2){
		errors.push('Sugu on valimata!');
	}
	if(!email){
		errors.push('E-posti aadress on puudu!');
	} else if(email.length > 250){
		errors.push('E-posti aadress on liiga pikk (kuni 250 märki)!');
	} else if(!validator.isEmail(email)){
		errors.push('E-posti aadress pole korrektne!');
	}
	if(!password){
		errors.push('Salasõna on puudu!');
	} else if(!validator.isStrongPassword(password, passwordOptions)){
		errors.push('Salasõna peab olema vähemalt 8 märki pikk ning sisaldama väikest tähte, suurt tähte ja numbrit!');
	}
	if(password && password !== confirmPassword){
		errors.push('Salasõnad ei kattu!');
	}
	if(errors.length > 0){
		console.log('Andmed pole korrektsed: ' + errors.join(' '));
		return res.render('signup', formData(errors.join(' '), signupFields, body));
	}
	let conn;
	try {
		conn = await mysql.createConnection(dbConfig);
		//sama e-posti aadressiga kasutajat ei tohi olla
		let sqlReq = 'SELECT id FROM users WHERE email = ?';
		const [sqlRes] = await conn.execute(sqlReq, [email]);
		if(sqlRes.length > 0){
			console.log('Selle e-posti aadressiga kasutaja on juba olemas');
			return res.render('signup', formData('Selle e-posti aadressiga kasutaja on juba olemas!', signupFields, body));
		}
		//salvestan ainult parooli räsi, parooli ennast mitte
		const passwordHash = await argon2.hash(password);
		sqlReq = 'INSERT INTO users (firstname, lastname, birthdate, gender, email, password) VALUES (?,?,?,?,?,?)';
		//nimed salvestan nii, nagu need sisestati; vaates teeb <%= %> need ohutuks
		//kuupäeva salvestan algsel tekstikujul (AAAA-KK-PP)
		await conn.execute(sqlReq, [firstName, lastName, body.birthDateInput, gender, email, passwordHash]);
		console.log('Loodi uus kasutajakonto');
		res.render('signup', formData('Kasutajakonto loodi! Nüüd saad sisse logida.', signupFields));
	}
	catch (err) {
		console.log('Viga andmebaasiga suhtlemisel: ' + err);
		res.render('signup', formData('Tekkis viga, kasutajakontot ei loodud!', signupFields, body));
	}
	finally {
		if(conn){
			await conn.end();
		}
	}
};

module.exports = {
	signup,
	signupPost
}
