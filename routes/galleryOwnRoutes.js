const express = require('express');
const router = express.Router();
const checkLogin = require('../src/checkLogin.js');

//kõik selle marsruudi lehed on ainult sisseloginud kasutajale
router.use(checkLogin.isLogin);

//kontrollerid
const{
	galleryOwn,
	galleryOwnEdit,
	galleryOwnEditPost} = require('../controllers/galleryOwnControllers');

router.route('/').get(galleryOwn);

router.route('/edit/:id').get(galleryOwnEdit);

router.route('/edit/:id').post(galleryOwnEditPost);

module.exports = router;
