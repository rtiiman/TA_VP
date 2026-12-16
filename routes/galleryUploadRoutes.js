const express = require('express');
const router = express.Router();
const multer = require('multer');
const checkLogin = require('../src/checkLogin.js');
const galleryHelpers = require('../src/galleryHelpers.js');

//sisselogimise kontroll enne kõiki marsruute ja enne multerit, et võõraste faile ei salvestataks
router.use(checkLogin.isLogin);

//üleslaaditud fail salvestatakse ajutise nimega originaalide kausta, korraga üks fail ja see ei tohi olla liiga suur
//defParamCharset: failinimi loetakse UTF-8 kodeeringus, et täpitähed (nt õun.jpg) jääksid õigeks
const upload = multer({dest: galleryHelpers.originalPath, defParamCharset: 'utf8', limits: {fileSize: galleryHelpers.maxFileSizeMB * 1024 * 1024, files: 1}});

//kontrollerid
const{
	galleryPhotoUpload,
	galleryUploadUploadPost,
	galleryUploadError} = require('../controllers/galleryPhotoUploadContollers');

router.route('/').get(galleryPhotoUpload);

// post osa suunatakse läbi vahevara, multeri vead (nt liiga suur fail) näidatakse üleslaadimise lehel
router.route('/').post(upload.single('photoInput'), galleryUploadUploadPost, galleryUploadError);

module.exports = router;