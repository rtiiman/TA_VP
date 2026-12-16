//abifunktsioonid vormide jaoks, mida kasutavad kasutajakontode ja oma fotode kontrollerid
//(eestifilmControllers.js failis on samad funktsioonid eraldi olemas ja jäävad sinna)

//tekstisisend ilma ümbritsevate tühikuteta; kui sisendit pole või see pole tekst, siis tühi tekst
function textInput(value){
	return typeof value === 'string' ? value.trim() : '';
}

//täisarvu sisend: arv, kui sisend koosneb ainult numbritest, muul juhul NaN
//liiga suur arv (üle Number.MAX_SAFE_INTEGER) poleks täpne, seega ka see annab NaN
function intInput(value){
	const text = textInput(value);
	if(!/^\d+$/.test(text)){
		return NaN;
	}
	const number = Number(text);
	return Number.isSafeInteger(number) ? number : NaN;
}

//vormi andmed vaatele: teade ja kõigi väljade väärtused
//ilma sisestuseta (lehe laadimine, edukas salvestus) saavad väljad väärtuseks null, vea korral saadetakse sisestatu tagasi
//paroolivälju siia nimekirja ei panda, et neid kunagi vormi tagasi ei saadetaks
function formData(notice, fieldNames, body){
	let data = {notice: notice};
	for(const fieldName of fieldNames){
		data[fieldName] = (body && typeof body[fieldName] === 'string') ? body[fieldName] : null;
	}
	return data;
}

module.exports = {textInput, intInput, formData};
