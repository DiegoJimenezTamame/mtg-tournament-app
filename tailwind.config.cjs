const path = require('node:path');
module.exports = {
  presets: [require('./shared/tailwind.config.cjs')],
  content: ['index.html', 'src/**/*.{js,jsx}', 'shared/components/{ui,play}/*.jsx', 'shared/components/mtg/{BottomSheet,CopyFields,Ouphe,OupheAct,OupheRage,OuphePicture,OupheWear,OupheSkins,LoadingOuphe,ManaSymbol,OracleText,ArtPicker}.jsx', 'shared/components/{AuthLayout,EmailCode,GoogleButton}.jsx', 'shared/pages/{Rules,Play,Table}.jsx'].map((f) => path.join(__dirname, f)),
};
