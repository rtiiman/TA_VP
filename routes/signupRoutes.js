const express = require('express');
const router = express.Router();

//kontrollerid
const{
	signup,
	signupPost} = require('../controllers/signupControllers');

router.route('/').get(signup);

router.route('/').post(signupPost);

module.exports = router;
