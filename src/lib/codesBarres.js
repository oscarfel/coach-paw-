import { BarcodeDetector as ZXingBarcodeDetector, prepareZXingModule } from "barcode-detector/ponyfill";

// Détecteur de codes-barres : ZXing-C++ compilé en WebAssembly (bien plus fiable que le
// décodeur JavaScript d'html5-qrcode, surtout sur iPhone où le détecteur natif n'existe pas).
// Le fichier .wasm est servi par l'app elle-même (public/zxing_reader.wasm).
prepareZXingModule({
  overrides: {
    locateFile: (path, prefix) => (path.endsWith(".wasm") ? "/zxing_reader.wasm" : prefix + path),
  },
});

export const FORMATS_CODES_BARRES = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf"];

// Clé de contrôle EAN/UPC : élimine les lectures erronées d'un chiffre.
export function cleControleOk(code) {
  if (!/^\d+$/.test(code) || ![8, 12, 13, 14].includes(code.length)) return true; // autres formats : pas de clé
  const chiffres = code.split("").map(Number);
  const cle = chiffres.pop();
  const somme = chiffres.reverse().reduce((a, d, i) => a + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (somme % 10)) % 10 === cle;
}

export let detecteurPartage = null;

export async function obtenirDetecteur() {
  if (detecteurPartage) return detecteurPartage;
  // Détecteur natif (Android/Chrome) quand il gère les EAN, sinon ZXing WebAssembly.
  try {
    if (typeof window !== "undefined" && "BarcodeDetector" in window) {
      const natifs = await window.BarcodeDetector.getSupportedFormats();
      if (natifs.includes("ean_13")) {
        detecteurPartage = new window.BarcodeDetector({ formats: FORMATS_CODES_BARRES.filter((f) => natifs.includes(f)) });
        return detecteurPartage;
      }
    }
  } catch { /* on passe à ZXing */ }
  detecteurPartage = new ZXingBarcodeDetector({ formats: FORMATS_CODES_BARRES });
  return detecteurPartage;
}

// Sur iPhone, les caméras « virtuelles » (triple / double grand-angle) basculent toutes
// seules sur l'objectif macro quand on s'approche : c'est ce qui évite le flou de près
// (l'objectif principal des iPhone Pro ne fait pas la mise au point à moins de ~20 cm).
export function classerCamerasArriere(devices) {
  const arriere = devices.filter((d) => d.kind === "videoinput" && !/front|avant|facetime|user/i.test(d.label));
  const score = (l) => {
    l = l.toLowerCase();
    if (/triple/.test(l)) return 0;
    if (/dual wide|double grand/.test(l)) return 1;
    if (/dual|double/.test(l)) return 2;
    if (/ultra/.test(l)) return 5;
    if (/tele|télé/.test(l)) return 6;
    return 3;
  };
  return arriere.sort((a, b) => score(a.label) - score(b.label));
}
