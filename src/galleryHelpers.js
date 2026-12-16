//galerii abifunktsioonid ja kaustad, mida kasutavad üleslaadimine, galerii ja avaleht

//fotode kaustad tulevad .env failist (UPLOAD_ORIGINAL_PATH, UPLOAD_RESIZED_PATH, UPLOAD_THUMBNAIL_PATH)
//kui muutujat pole, kasutatakse vaikimisi kausta, et leht töötaks ka enne .env faili muutmist
//veebis on fotod aadressidel /gallery/normal/<failinimi> ja /gallery/thumbnails/<failinimi>, seega peavad kaustad olema public/gallery all
const originalPath = process.env.UPLOAD_ORIGINAL_PATH || 'public/gallery/original/';
const resizedPath = process.env.UPLOAD_RESIZED_PATH || 'public/gallery/normal/';
const thumbnailPath = process.env.UPLOAD_THUMBNAIL_PATH || 'public/gallery/thumbnails/';

//üleslaaditava faili suurim lubatud suurus megabaitides
const maxFileSizeMB = 10;

//pildi alt atribuut, kui fotol alt teksti pole
const defaultAlt = 'Galeriipilt';

//alt atribuudi väärtus: foto alt tekst või vaikimisi tekst, kui alt tekst on NULL või tühi
function altOf(altText){
	return (typeof altText === 'string' && altText.trim()) ? altText : defaultAlt;
}

module.exports = {originalPath, resizedPath, thumbnailPath, maxFileSizeMB, altOf};
