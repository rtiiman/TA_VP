const mysql = require('mysql2/promise');
const fs = require('fs').promises;
const sharp = require('sharp');
const path = require('path');
const crypto = require('crypto');
const {textInput, intInput, formData} = require('../src/formHelpers.js');
const galleryHelpers = require('../src/galleryHelpers.js');

//andmebaasiühenduse seaded tulevad .env failist
const dbConfig = {
	host: process.env.DB_HOST,
	user: process.env.DB_USER,
	password: process.env.DB_PASS,
	database: process.env.DB_NAME
};

//vesimärgi fail, see lisatakse ainult tavasuuruses pildile (paremasse alumisse nurka)
const watermarkFile = 'public/media/vp_logo_small.png';

//lubatud pildivormingud (sharp'i tuvastatud vorming) ja neile vastavad faililaiendid
//laiend tuleb alati faili sisust, mitte üleslaaditud faili nimest
const allowedFormats = {
	jpeg: '.jpg',
	png: '.png',
	webp: '.webp',
	gif: '.gif',
	tiff: '.tif'
};
const allowedFormatsText = 'JPEG, PNG, WebP, GIF, TIFF, AVIF';

//faililaiend pildi andmete järgi; kui vorming pole lubatud, siis null
//AVIF pildi vorming on sharp'i jaoks heif ja pakkimisviis av1 (muud heif pildid, nt iPhone'i HEIC, sharp lugeda ei oska)
function photoExtOf(photoInfo){
	if(photoInfo.format === 'heif' && photoInfo.compression === 'av1'){
		return '.avif';
	}
	return Object.hasOwn(allowedFormats, photoInfo.format) ? allowedFormats[photoInfo.format] : null;
}

//kas vesimärgi saab lisada: logo fail peab olemas olema ja pilt ei tohi olla logost väiksem
async function canAddWatermark(width, height){
	try {
		const logoInfo = await sharp(watermarkFile).metadata();
		return width >= logoInfo.width && height >= logoInfo.height;
	}
	catch (err){
		console.log('Vesimärgi faili ei saanud lugeda, vesimärki ei lisata: ' + err);
		return false;
	}
}

//kustutab selle üleslaadimise käigus tekkinud failid; kui faili polegi, pole see viga
async function removeFiles(fileList){
	for(const fileName of fileList){
		try {
			await fs.unlink(fileName);
		}
		catch (err){
			if(err.code !== 'ENOENT'){
				console.log('Faili kustutamine ebaõnnestus: ' + err);
			}
		}
	}
}

//vormi andmed vaatele: teade, alt tekst ja privaatsus
//eduka üleslaadimise järel saadetakse body asemel null, siis on väljad tühjad
function uploadData(notice, body){
	return formData(notice, ['altInput', 'privacyInput'], body);
}

//@desc home page for gallery photo uploading
//@route GET /galleryUpload
//@access private

const galleryPhotoUpload = (req, res) => {
	res.render('galleryPhotoUpload', uploadData('', null));
}

//@desc gallery photo upload form submission
//@route POST /galleryUpload
//@access private

const galleryUploadUploadPost = async (req, res) => {
	const body = req.body || {};
	//kõik selle üleslaadimise käigus tekkinud failid, et vea korral need kustutada
	let createdFiles = [];
	if(req.file){
		createdFiles.push(req.file.path);
	}
	let conn;
	try {
		//kontrollime iga sisendit eraldi enne pildi töötlemist ja kogume veateated
		const altText = textInput(body.altInput);
		const privacy = intInput(body.privacyInput);
		let errors = [];
		if(!req.file){
			errors.push('Foto on valimata!');
		}
		//privaatsus: 0 - privaatne, 1 - sisseloginud kasutajatele, 2 - avalik
		if(privacy !== 0 && privacy !== 1 && privacy !== 2){
			errors.push('Privaatsus on valimata või vigane!');
		}
		//alt tekst peab olema üks tekst (korduv väli tuleb massiivina); puuduv väli tähendab tühja alt teksti
		if(body.altInput !== undefined && typeof body.altInput !== 'string'){
			errors.push('Alt tekst on vigane!');
		} else if(altText.length > 100){
			errors.push('Alt tekst on liiga pikk (kuni 100 märki)!');
		}
		if(errors.length > 0){
			console.log('Andmed pole korrektsed: ' + errors.join(' '));
			await removeFiles(createdFiles);
			return res.render('galleryPhotoUpload', uploadData(errors.join(' '), body));
		}
		//loen faili mällu ja sharp töötab edasi ainult mälus oleva koopiaga
		//kui sharp avaks faili ise, jääks fail (nt WebP) Windowsis lukku ja seda ei saaks ümber nimetada ega kustutada
		const photoData = await fs.readFile(req.file.path);
		//kontrollime faili sisu: sharp peab selle pildina lugeda suutma ja vorming peab olema lubatud
		let photoExt = null;
		try {
			const photoInfo = await sharp(photoData).metadata();
			photoExt = photoExtOf(photoInfo);
		}
		catch (err){
			console.log('Fail pole loetav pilt: ' + err);
		}
		if(!photoExt){
			console.log('Fail pole lubatud pilt: ' + req.file.originalname);
			await removeFiles(createdFiles);
			return res.render('galleryPhotoUpload', uploadData('Fail pole sobiv pilt (lubatud on ' + allowedFormatsText + ')!', body));
		}
		//failinimi: aeg ja juhuslik osa, et kaks samal millisekundil üleslaaditud fotot ei saaks sama nime
		const baseName = 'vp' + Date.now() + '_' + crypto.randomBytes(4).toString('hex');
		const originalFileName = baseName + photoExt;
		const normalFileName = baseName + '.jpg';
		const originalFile = path.join(galleryHelpers.originalPath, originalFileName);
		const normalFile = path.join(galleryHelpers.resizedPath, normalFileName);
		const thumbFile = path.join(galleryHelpers.thumbnailPath, normalFileName);
		await fs.rename(req.file.path, originalFile);
		//ajutine fail sai uue nime
		createdFiles = [originalFile];
		//originaalfail jääb muutmata, pööramine EXIF orientatsiooni järgi tehakse ainult tavasuuruses pildile ja pisipildile
		// suuruse muutmine (kuni 800x600), tulemus jääb esialgu mällu, et teada saada pildi mõõdud
		//autoOrient pöörab telefoniga tehtud pildi EXIF andmete järgi õiget pidi enne suuruse muutmist, seega on mõõdud juba pööratud pildi omad
		await fs.mkdir(galleryHelpers.resizedPath, { recursive: true });
		const resized = await sharp(photoData).autoOrient().resize(800, 600, {fit: 'inside', withoutEnlargement: true}).png().toBuffer({resolveWithObject: true});
		let normalImage = sharp(resized.data);
		//vesimärk lisatakse ainult siis, kui logo fail on olemas ja pilt on logost suurem
		if(await canAddWatermark(resized.info.width, resized.info.height)){
			normalImage = normalImage.composite([{input: watermarkFile, gravity: 'southeast'}]);
		}
		createdFiles.push(normalFile);
		await normalImage.jpeg({quality:90}).toFile(normalFile);
		// teeme pisipildi (100x100) thumbnails kausta
		await fs.mkdir(galleryHelpers.thumbnailPath, { recursive: true });
		createdFiles.push(thumbFile);
		await sharp(photoData).autoOrient().resize(100, 100, {fit: 'cover'}).jpeg({quality:90}).toFile(thumbFile);
		// db input
		const sqlReq = 'INSERT INTO galleryphoto (filename, origname, alttext, privacy, userid) VALUES (?, ?, ?, ?, ?)';
		conn = await mysql.createConnection(dbConfig);
		//foto omanik on sisseloginud kasutaja, id tuleb sessioonist
		//origname veerg on kuni 100 märki, pikem failinimi lühendatakse; tühi alt tekst salvestub NULL väärtusena
		const [sqlRes] = await conn.execute(sqlReq, [normalFileName, req.file.originalname.slice(0, 100), altText || null, privacy, req.session.userId]);
		//foto on salvestatud, faile enam ei kustutata
		createdFiles = [];
		console.log('Foto salvestati, id: ' + sqlRes.insertId);
		res.render('galleryPhotoUpload', uploadData('Foto laaditi üles!', null));
	}
	catch (err){
		console.log('Viga foto üleslaadimisel: ' + err);
		//kui midagi läks valesti, kustutame selle üleslaadimise failid, et kettale ei jääks andmebaasita faile
		await removeFiles(createdFiles);
		res.render('galleryPhotoUpload', uploadData('Tekkis viga, fotot ei salvestatud!', body));
	}
	finally {
		if (conn){
			await conn.end();
		}
	}
};

//@desc errors from receiving the uploaded file (wrong field name, too many files, file too large)
//@route POST /galleryUpload
//@access private

const galleryUploadError = (err, req, res, next) => {
	console.log('Viga faili vastuvõtmisel: ' + err);
	let notice = 'Tekkis viga, fotot ei salvestatud!';
	if(err.code === 'LIMIT_FILE_SIZE'){
		notice = 'Fail on liiga suur (kuni ' + galleryHelpers.maxFileSizeMB + ' MB)!';
	} else if(err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT'){
		notice = 'Korraga saab üles laadida ainult ühe foto, see tuleb valida foto väljal!';
	}
	res.render('galleryPhotoUpload', uploadData(notice, req.body));
};

module.exports = {
	galleryPhotoUpload,
	galleryUploadUploadPost,
	galleryUploadError
}