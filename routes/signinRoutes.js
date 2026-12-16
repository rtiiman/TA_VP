const express = require('express');
const router = express.Router();

//kontrollerid
const{
	signin,
	signinPost} = require('../controllers/signinControllers');

router.route('/').get(signin);

router.route('/').post(signinPost);

module.exports = router;
