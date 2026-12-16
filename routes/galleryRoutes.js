const express = require('express');
const router = express.Router();
const checkLogin = require('../src/checkLogin.js');

//galerii on ainult sisseloginud kasutajale
//fotofailid (/gallery/normal/..., /gallery/thumbnails/...) serveerib express.static juba enne seda marsruuti
router.use(checkLogin.isLogin);

//kontrollerid
const{
	galleryHome,
	galleryPage} = require('../controllers/galleryControllers');

router.route('/').get(galleryHome);

//:page on ainult üks aadressi osa, seega /gallery/normal/<fail> siia ei jõua
router.route('/:page').get(galleryPage);

module.exports = router;
