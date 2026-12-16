//vahevara, mis laseb edasi ainult sisseloginud kasutaja
//kui sessioonis pole kasutaja id-d, suunatakse sisselogimise lehele
function isLogin(req, res, next){
	if(req.session && req.session.userId){
		return next();
	}
	return res.redirect('/signin');
}

module.exports = {isLogin};
