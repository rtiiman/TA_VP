//galerii foto suurendamine: pisipildil klõpsates avaneb tavasuuruses foto dialoogiaknas
//tavasuuruses foto aadress tuleb serveri pandud data-normal atribuudist, allkiri pisipildi alt tekstist
//skript laaditakse defer atribuudiga, seega on leht selleks ajaks valmis

const photoDialog = document.querySelector('#photoDialog');
const photoDialogImage = document.querySelector('#photoDialogImage');
const photoDialogCaption = document.querySelector('#photoDialogCaption');
const photoDialogClose = document.querySelector('#photoDialogClose');

//dialoogi avamine pisipildi nupust
function openPhoto(e){
	const thumbButton = e.currentTarget;
	const thumbImage = thumbButton.querySelector('img');
	const altText = thumbImage ? thumbImage.alt : '';
	photoDialogImage.src = thumbButton.dataset.normal;
	photoDialogImage.alt = altText;
	//textContent, et alt tekst jääks tekstiks ka siis, kui selles on nt <b>
	photoDialogCaption.textContent = altText;
	photoDialog.showModal();
}

if(photoDialog){
	for(const thumbButton of document.querySelectorAll('#gallery .thumb')){
		thumbButton.addEventListener('click', openPhoto);
	}

	//sulgemise nupp
	photoDialogClose.addEventListener('click', () => {
		photoDialog.close();
	});

	//klõps dialoogi taustal (väljaspool tumedat kasti) sulgeb ka
	//taustaklõpsu sihtmärk on dialoog ise, aga seda on ka klõps dialoogi äärisel (padding), seega võrdlen klõpsu asukohta kasti piiridega
	//klaviatuuriga "Sulge" vajutamisel on sihtmärk nupp, seega see tingimus seda ei mõjuta
	photoDialog.addEventListener('click', (e) => {
		if(e.target !== photoDialog){
			return;
		}
		const box = photoDialog.getBoundingClientRect();
		const outside = e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
		if(outside){
			photoDialog.close();
		}
	});

	//close sündmus tuleb nii nupu, tausta kui ka Esc klahvi korral: tühjendan pildi ja allkirja
	//sündmus tuleb hiljem, kui vahepeal avati juba uus foto, siis seda ei tühjenda
	photoDialog.addEventListener('close', () => {
		if(photoDialog.open){
			return;
		}
		photoDialogImage.removeAttribute('src');
		photoDialogImage.alt = '';
		photoDialogCaption.textContent = '';
	});
}
