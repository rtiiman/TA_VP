const express = require('express');
const router = express.Router();
const multer = require('multer');
const checkLogin = require('../src/checkLogin.js');

//sisselogimise kontroll enne kõiki marsruute ja enne multerit, et võõraste faile ei salvestataks
router.use(checkLogin.isLogin);

const upload = multer({dest: 'public/gallery/original/'});

//kontrollerid
const{
	galleryPhotoUpload,
	galleryUploadUploadPost} = require('../controllers/galleryPhotoUploadContollers');

router.route('/').get(galleryPhotoUpload);

// post osa suunatakse läbi vahevara
router.route('/').post(upload.single('photoInput'), galleryUploadUploadPost);

module.exports = router;