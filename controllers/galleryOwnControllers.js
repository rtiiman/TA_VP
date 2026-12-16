const mysql = require('mysql2/promise');
const {textInput, intInput} = require('../src/formHelpers.js');

//andmebaasiühenduse seaded tulevad .env failist
const dbConfig = {
	host: process.env.DB_HOST,
	user: process.env.DB_USER,
	password: process.env.DB_PASS,
	database: process.env.DB_NAME
};

//pildi alt atribuut, kui fotol alt teksti pole
const defaultAlt = 'Galeriipilt';

//alt atribuudi väärtus: foto alt tekst või vaikimisi tekst, kui alt tekst on NULL või tühi
function altOf(altText){
	return (typeof altText === 'string' && altText.trim()) ? altText : defaultAlt;
}

//muutmise lehe andmed vaatele: foto, vormi väärtused ja teade
function editData(notice, photo, altInput, privacyInput){
	return {
		notice: notice,
		photo: {id: photo.id, filename: photo.filename, alt: altOf(photo.alttext)},
		altInput: altInput,
		privacyInput: privacyInput
	};
}

//loeb sisseloginud kasutaja ühe kustutamata foto; kui sellist pole (või see on kellegi teise oma), tagastab null
//kasutaja id tuleb alati sessioonist, mitte vormist
async function readOwnPhoto(conn, photoId, userId){
	const sqlReq = 'SELECT id, filename, alttext, privacy FROM galleryphoto WHERE id = ? AND userid = ? AND deleteid IS NULL';
	const [sqlRes] = await conn.execute(sqlReq, [photoId, userId]);
	return sqlRes.length > 0 ? sqlRes[0] : null;
}

//@desc page listing the signed-in user's own photos
//@route GET /galleryOwn
//@access private

const galleryOwn = async (req, res) => {
	let conn;
	try {
		conn = await mysql.createConnection(dbConfig);
		//kõik oma fotod igal privaatsustasemel, kustutatuid mitte, uusimad eespool
		const sqlReq = 'SELECT id, filename, alttext FROM galleryphoto WHERE userid = ? AND deleteid IS NULL ORDER BY id DESC';
		const [sqlRes] = await conn.execute(sqlReq, [req.session.userId]);
		const photoList = sqlRes.map((photo) => ({id: photo.id, filename: photo.filename, alt: altOf(photo.alttext)}));
		res.render('galleryOwn', {notice: '', photoList: photoList});
	}
	catch (err){
		console.log('Viga andmebaasist lugemisel: ' + err);
		res.render('galleryOwn', {notice: 'Fotode lugemine ebaõnnestus!', photoList: []});
	}
	finally {
		if(conn){
			await conn.end();
		}
	}
};

//@desc page for changing or deleting one of the signed-in user's own photos
//@route GET /galleryOwn/edit/:id
//@access private

const galleryOwnEdit = async (req, res) => {
	const photoId = intInput(req.params.id);
	//id, mis pole arv, loeme olematuks
	if(isNaN(photoId)){
		return res.redirect('/galleryOwn');
	}
	let conn;
	try {
		conn = await mysql.createConnection(dbConfig);
		const photo = await readOwnPhoto(conn, photoId, req.session.userId);
		//olematu, kustutatud või kellegi teise foto kohta ei näita midagi
		if(!photo){
			return res.redirect('/galleryOwn');
		}
		res.render('galleryOwnEdit', editData('', photo, photo.alttext || '', String(photo.privacy)));
	}
	catch (err){
		console.log('Viga andmebaasist lugemisel: ' + err);
		res.redirect('/galleryOwn');
	}
	finally {
		if(conn){
			await conn.end();
		}
	}
};

//@desc changing or deleting one of the signed-in user's own photos
//@route POST /galleryOwn/edit/:id
//@access private

const galleryOwnEditPost = async (req, res) => {
	const body = req.body || {};
	const photoId = intInput(req.params.id);
	//id, mis pole arv, loeme olematuks
	if(isNaN(photoId)){
		return res.redirect('/galleryOwn');
	}
	//kasutaja id tuleb alati sessioonist, mitte vormist
	const userId = req.session.userId;
	let conn;
	let photo = null;
	try {
		conn = await mysql.createConnection(dbConfig);
		photo = await readOwnPhoto(conn, photoId, userId);
		if(!photo){
			return res.redirect('/galleryOwn');
		}
		//kustutamise nupp: märgin foto kustutatuks, rida ja failid jäävad alles
		if(body.deleteSubmit){
			const sqlReq = 'UPDATE galleryphoto SET deleteid = NOW() WHERE id = ? AND userid = ? AND deleteid IS NULL';
			await conn.execute(sqlReq, [photoId, userId]);
			console.log('Foto märgiti kustutatuks: ' + photoId);
			return res.redirect('/galleryOwn');
		}
		//salvestamise nupp: kontrollime iga sisendit eraldi ja kogume veateated
		const altText = textInput(body.altInput);
		const privacy = intInput(body.privacyInput);
		let errors = [];
		//privaatsus: 0 - privaatne, 1 - sisseloginud kasutajatele, 2 - avalik
		if(privacy !== 0 && privacy !== 1 && privacy !== 2){
			errors.push('Privaatsus on valimata või vigane!');
		}
		if(altText.length > 100){
			errors.push('Alt tekst on liiga pikk (kuni 100 märki)!');
		}
		if(errors.length > 0){
			console.log('Andmed pole korrektsed: ' + errors.join(' '));
			return res.render('galleryOwnEdit', editData(errors.join(' '), photo, typeof body.altInput === 'string' ? body.altInput : '', typeof body.privacyInput === 'string' ? body.privacyInput : ''));
		}
		const sqlReq = 'UPDATE galleryphoto SET alttext = ?, privacy = ? WHERE id = ? AND userid = ? AND deleteid IS NULL';
		//tühi alt tekst salvestub NULL väärtusena
		const [sqlRes] = await conn.execute(sqlReq, [altText || null, privacy, photoId, userId]);
		//kui foto vahepeal kustutati, siis midagi ei muudetud
		if(sqlRes.affectedRows === 0){
			return res.redirect('/galleryOwn');
		}
		photo.alttext = altText || null;
		photo.privacy = privacy;
		res.render('galleryOwnEdit', editData('Muudatused salvestati!', photo, altText, String(privacy)));
	}
	catch (err){
		console.log('Viga andmebaasiga suhtlemisel: ' + err);
		if(!photo){
			return res.redirect('/galleryOwn');
		}
		res.render('galleryOwnEdit', editData('Tekkis viga, muudatusi ei salvestatud!', photo, typeof body.altInput === 'string' ? body.altInput : '', typeof body.privacyInput === 'string' ? body.privacyInput : ''));
	}
	finally {
		if(conn){
			await conn.end();
		}
	}
};

module.exports = {
	galleryOwn,
	galleryOwnEdit,
	galleryOwnEditPost
}
