const mysql = require('mysql2/promise');
const {altOf} = require('../src/galleryHelpers.js');
const {textInput, intInput} = require('../src/formHelpers.js');

//andmebaasiühenduse seaded tulevad .env failist
const dbConfig = {
	host: process.env.DB_HOST,
	user: process.env.DB_USER,
	password: process.env.DB_PASS,
	database: process.env.DB_NAME
};

//fotode arv ühel galerii lehel
const photosPerPage = 5;

//@desc photo gallery opening page, redirects to the first page
//@route GET /gallery
//@access private

const galleryHome = (req, res) => {
	res.redirect('/gallery/1');
};

//@desc photo gallery page with thumbnails of photos visible to signed-in users, 5 per page, newest first
//@route GET /gallery/:page
//@access private

const galleryPage = async (req, res) => {
	//lehekülje number aadressist; intInput annab NaN, kui see pole täisarv (nt abc, -1, 1.5)
	let page = intInput(req.params.page);
	//ainult numbritest koosnev, aga väga pikk number (intInput annab ka siis NaN) on liiga suur leht, seega näidatakse viimast lehte
	if(isNaN(page) && /^\d+$/.test(textInput(req.params.page))){
		page = Number.MAX_SAFE_INTEGER;
	}
	//vigane number või 0: suunatakse esimesele lehele
	if(isNaN(page) || page < 1){
		return res.redirect('/gallery/1');
	}
	let conn;
	try {
		conn = await mysql.createConnection(dbConfig);
		//mitu sisseloginud kasutajatele nähtavat (1) ja avalikku (2) kustutamata fotot üldse on
		const sqlCount = 'SELECT COUNT(id) AS photoCount FROM galleryphoto WHERE privacy >= ? AND deleteid IS NULL';
		const [countRes] = await conn.execute(sqlCount, [1]);
		const photoCount = Number(countRes[0].photoCount);
		//lehtede arv; tühjas galeriis on üks tühi leht
		const pageCount = Math.max(1, Math.ceil(photoCount / photosPerPage));
		//liiga suure numbri korral näidatakse viimast lehte
		if(page > pageCount){
			page = pageCount;
		}
		//kui aadressis on midagi muud kui näidatava lehe number (nt 999 või 01), suunatakse selle lehe õigele aadressile
		if(req.params.page !== String(page)){
			return res.redirect('/gallery/' + page);
		}
		const skip = (page - 1) * photosPerPage;
		//siin on conn.query, mitte conn.execute: MySQL 8.0.22+ ei luba execute (prepared statement) korral arvulisi LIMIT parameetreid
		//("Incorrect arguments to mysqld_stmt_execute"), MariaDB lubab; query paneb arvud päringusse ise ja töötab mõlemaga
		//skip ja photosPerPage on siin arvutatud täisarvud, mitte kasutaja tekst
		const sqlReq = 'SELECT id, filename, alttext FROM galleryphoto WHERE privacy >= ? AND deleteid IS NULL ORDER BY id DESC LIMIT ?, ?';
		const [sqlRes] = await conn.query(sqlReq, [1, skip, photosPerPage]);
		const photoList = sqlRes.map((photo) => ({id: photo.id, filename: photo.filename, alt: altOf(photo.alttext)}));
		res.render('gallery', {notice: '', photoList: photoList, page: page, pageCount: pageCount});
	}
	catch (err){
		console.log('Viga andmebaasist lugemisel: ' + err);
		//vea korral on mõlemad lehe lingid mitteaktiivsed
		res.render('gallery', {notice: 'Fotode lugemine ebaõnnestus!', photoList: [], page: 1, pageCount: 1});
	}
	finally {
		if(conn){
			await conn.end();
		}
	}
};

module.exports = {
	galleryHome,
	galleryPage
}
