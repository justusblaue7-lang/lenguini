/**
 * PDFs aus dem Schulalltag für die Browser-Tests: Texte, Scans vom Kopierer, gedrehte Seiten, lange
 * Lektüren und geschützte Dateien. Die Bilddaten sind kleine Blätter in den Formaten, die Kopierer
 * liefern (Fax G4, JBIG2, JPEG 2000) – pdf.js braucht dafür die Dateien aus public/pdfjs/wasm.
 */

/** PDF aus Objekten zusammensetzen (1 = Katalog, 2 = Seiten) */
function pdf(objekte) {
  const teile = [Buffer.from("%PDF-1.5\n")];
  let n = teile[0].length;
  const ab = objekte.map((o, i) => {
    const von = n;
    const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), Buffer.isBuffer(o) ? o : Buffer.from(o), Buffer.from("\nendobj\n")]);
    teile.push(b);
    n += b.length;
    return von;
  });
  teile.push(Buffer.from(`xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n${ab.map((v) => `${String(v).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<</Size ${objekte.length + 1}/Root 1 0 R>>\nstartxref\n${n}\n%%EOF\n`));
  return Buffer.concat(teile);
}
const strom = (kopf, daten) => Buffer.concat([Buffer.from(`<<${kopf}/Length ${daten.length}>>\nstream\n`), Buffer.from(daten), Buffer.from("\nendstream")]);
const seiten = (ids) => `<</Type/Pages/Kids[${ids.map((i) => `${i} 0 R`).join(" ")}]/Count ${ids.length}>>`;

/** Text in A4, jede Liste von Zeilen eine Seite; `drehung` in Grad */
export function textPdf(blaetter, drehung = 0) {
  const ids = blaetter.map((_, i) => 4 + i * 2);
  return pdf([
    "<</Type/Catalog/Pages 2 0 R>>",
    seiten(ids),
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
    ...blaetter.flatMap((zeilen, i) => [
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Rotate ${drehung}/Resources<</Font<</F1 3 0 R>>>>/Contents ${ids[i] + 1} 0 R>>`,
      strom("", `BT /F1 16 Tf 60 760 Td 24 TL ${zeilen.map((z) => `(${z.replace(/[()\\]/g, "\\$&")}) Tj T*`).join(" ")} ET`),
    ]),
  ]);
}

const FAX = [
  "JqBoGp/////////////////8gqYQZByGeMINV5c6wum1rxLslhblWgRxyThAzYW5b9oNOLH9P9nCMVF25ieIYJF220th02L0/i7FZBkvEL/hfD5En/k5tZBtf0bv+jdT/wRdBf/C09tbS1/9Zf8Uxx/kn40m8NNMEU//sEU63i",
  "IiIiIiIj//////////////+Q2jkDwzHIaUEFDkFNzv//8jhkCR/0EU/+QjknNhblQUOScjcqzQSwtyoKcqy3O5VkrKfyblWaC3O5UGwiOW5bmzy3Lv20k47qLTTji+LQ0m4tPjT/T9IJ80ujE4LWYmZ0YnBTE+YmjF+YmZ+CRd",
  "tu9F2/Sl2/fp6frenqn6en+t+hfWhf0seRw7Sj7rr///0m+vwvCKHULxwf/+v+//9cf/kpv+afsP3qXEv/6//33/6N26ukbvBHcG/j+6////0XH/+Fxxwv2w/9lvsf9r//a//+rvr+Z/k5piuv2K//Y9v/46qP24/2v/a//YIp",
  "0v/2CKf2CKf7DCxERxERERERHEREREREREREdIgeI6WFj6DCxH//////8geTkNVyI5FchlvkNocg3H///////wgy8CDzwSwh8y788EsLcqMqyWFuTc7lR6fFpp6HFpxxafx4YSMTDCmJoxNGJ6MWYmi7cFMTRifwX0/T09P09O",
  "L1T0/1//x//4X///3/9//NP/f/9f5cMV/9G7/r//////C///7tb+y3te1/XtbW1+2Kv2KYrY/j4pimPJP7X7TWwRT+wRT8uk0wRT/iIiIiIiIiIiIiIj////////kNpyN/+/v4Ip8vC3Ks0EsJv7enFpp/t6LtzEzOjEx/xet6",
  "f28L1x/5p//t6N3+XAzDHY4X//6/2W/vH+xRb+7BFP+14iIiIiPkDwbZE/x//////////////////////yDYbF//mAMwx/////////////////////////////////////////////////////////////////////////////",
  "/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4//H/////////",
  "//////////////+ACACA==",
].join("");
const JBIG2 = [
  "AAAAADAAAQAAABMAAAGkAAACUgAAAAAAAAAAAAAAAAAAASYAAQAAA1sAAAGkAAACUgAAAAAAAAAAAAH////////8lpkEMg0YFPZ8jM4QafD0GnnyjQ+fujZRoem6f29BN0/E2zxm8jscx/X0PtBpxf+ukPZPjRR7c0NIeK9Kw6",
  "bF6f784XIW8Qvpc/P9KHzQXwl7+aYSkq/RcfSKdf7el/BHHC/QWv/oK2tpa+lfrsNUsUxx/IkHoOK2KkRdKDTTBEf/2FWGFxERERERER///////5Kwh2YyJxCZVMv//8qVI/0ER/+T57MGbyPEdHs/kdmI8ZvI8R8js3l8js8y",
  "P+cyOzEby+R4wZpm83mD83m320k47qLTTji+LQ0m4tPjT/T9IJ5Ejo0OC1mhmNGhwU0Pmho0fmhmPgke23ej2/Snt9+np+t6eqfp6f636F9aF/SxyiGlH3XX///pN9fheER0oXjg//6/7//1x/+eFf8wL7D71PS//r//ff/ouN",
  "1dIuPBF8G/H91////o///hcccL9sP+zfsf9r//a//+rvr+Y/ITExXX7Ff/se3/8dVH7cf2v/a//YIj6X/7BEf9giP/YYUREcRERERERxERERERERERGkd00oWPQYUR///532RbNMzyk5K0Qa//////+EGbMIPLx4yQebfl48Zv",
  "I9kdnjN5zL5HunxaaehxaccWn8cMJGhhhTQ0aGjQ9GjNDR7cFNDRofwXp+np6fp6cXqnp/r//H//hf//+//v/5gX/f/6/z61/9Fx/1//////C///3a39m+17X9e1tbX2xV+xTFbH8fFMUx577X7TWwRH/YIj/OOmmCI/8RERER",
  "EREREREREf///5K8//378ER/NmbyOzEeM59vTi00/t6PbmhmNGhj/F63p+3heuP+YF/+3ouP85trscL//6/2b+8f7FG/uwRH/2uIiIiIjnZUGQGV4///////////yUgZhs/zG2v///////////////////////////////////",
  "////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////H/H///////",
  "////+ACACA",
].join("");
const JP2 = [
  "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",
].join("");

/** Drei Seiten vom Kopierer: Fax G4, JBIG2, JPEG 2000 – nur Bilder, kein Text */
export function scanPdf() {
  const bilder = [
    ["/Width 420/Height 594/BitsPerComponent 1/ColorSpace/DeviceGray/Filter/CCITTFaxDecode/DecodeParms<</K -1/Columns 420/Rows 594/BlackIs1 true>>", FAX],
    ["/Width 420/Height 594/BitsPerComponent 1/ColorSpace/DeviceGray/Filter/JBIG2Decode", JBIG2],
    ["/Width 280/Height 396/BitsPerComponent 8/ColorSpace/DeviceRGB/Filter/JPXDecode", JP2],
  ];
  const ids = bilder.map((_, i) => 3 + i * 3);
  return pdf([
    "<</Type/Catalog/Pages 2 0 R>>",
    seiten(ids),
    ...bilder.flatMap(([kopf, daten], i) => [
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</B ${ids[i] + 2} 0 R>>>>/Contents ${ids[i] + 1} 0 R>>`,
      strom("", "q 595 0 0 842 0 0 cm /B Do Q"),
      strom(`/Type/XObject/Subtype/Image${kopf}`, Buffer.from(daten, "base64")),
    ]),
  ]);
}

/** Arbeitsblatt eines Verlags: lesbar, aber gegen Bearbeiten geschützt (AES-256, nur Besitzer-Passwort) */
export const geschuetztPdf = () => Buffer.from([
  "JVBERi0xLjcKJcK1wrYKJSBXcml0dGVuIGJ5IE11UERGIDEuMjguNgoKMSAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMiAwIFIvSW5mbzw8L1Byb2R1Y2VyPEE0NERBQkRDRDg1OTYzNEU2MDFGRUVDMEJFNTY5MjM5Rk",
  "NCNjkyNkU3MUJFNDAyOEM4NTIxNzQzRDc3N0U5MEI+Pj4+PgplbmRvYmoKCjIgMCBvYmoKPDwvVHlwZS9QYWdlcy9Db3VudCAxL0tpZHNbNCAwIFJdPj4KZW5kb2JqCgozIDAgb2JqCjw8L0ZvbnQ8PC9oZWx2IDUgMCBSPj4+",
  "PgplbmRvYmoKCjQgMCBvYmoKPDwvVHlwZS9QYWdlL01lZGlhQm94WzAgMCA1OTUgODQyXS9Sb3RhdGUgMC9SZXNvdXJjZXMgMyAwIFIvUGFyZW50IDIgMCBSL0NvbnRlbnRzWzYgMCBSIDcgMCBSXT4+CmVuZG9iagoKNSAwIG",
  "9iago8PC9UeXBlL0ZvbnQvU3VidHlwZS9UeXBlMS9CYXNlRm9udC9IZWx2ZXRpY2EvRW5jb2RpbmcvV2luQW5zaUVuY29kaW5nPj4KZW5kb2JqCgo2IDAgb2JqCjw8L0xlbmd0aCAxMTIvRmlsdGVyL0ZsYXRlRGVjb2RlPj4K",
  "c3RyZWFtCurZ0Z/AzM8llxCn9DkfvL28yZOVsh+JD+tQ7y85E5mXvLXAaJYT36UyXR64y1YyG9MmjHzsJBRI3NjF3oRIV1310bDxgL+c9R+ukCHtXECnju0IEEGvkiD7ObqJKfbRSJ8vKIneDUYz1JTUppoU3vQKZW5kc3RyZW",
  "FtCmVuZG9iagoKNyAwIG9iago8PC9MZW5ndGggMTQ0L0ZpbHRlci9GbGF0ZURlY29kZT4+CnN0cmVhbQotoU3674zWKWnhDdNCiSwEGCu91vhWEYW5DVZJERxfE2u6HFCX6jIqx3HVWlvU8fZiOoHatGNNXclFIZBexMD6vG4b",
  "oLzq23SsTaJnpfxyOwgA8XimUd5BYzdoGzlOMabldGdQB2FOhdaE9zfeMQI7ppQOfIi2k3/rrtXeIuq5zjwvzJZDEDEhUc/bOGwaLi8KZW5kc3RyZWFtCmVuZG9iagoKeHJlZgowIDgKMDAwMDAwMDAwMCA2NTUzNSBmIAowMD",
  "AwMDAwMDQyIDAwMDAwIG4gCjAwMDAwMDAxNzIgMDAwMDAgbiAKMDAwMDAwMDIyNCAwMDAwMCBuIAowMDAwMDAwMjY1IDAwMDAwIG4gCjAwMDAwMDAzNzggMDAwMDAgbiAKMDAwMDAwMDQ2NyAwMDAwMCBuIAowMDAwMDAwNjQ4",
  "IDAwMDAwIG4gCgp0cmFpbGVyCjw8L1NpemUgOC9Sb290IDEgMCBSL0lEWzxDMkJBNkZDMkJDMkY1MDI3MTU2OTE3NjQyQTM4QzM4OD48NURGRERGQjI0ODA3QjJBMDQ1NjQ4MjE5RDUyRUMzQjc+XS9FbmNyeXB0PDwvRmlsdG",
  "VyL1N0YW5kYXJkL1IgNi9WIDUvTGVuZ3RoIDI1Ni9QIC0zOTAwL0VuY3J5cHRNZXRhZGF0YSB0cnVlL1N0bUYvU3RkQ0YvU3RyRi9TdGRDRi9DRjw8L1N0ZENGPDwvQXV0aEV2ZW50L0RvY09wZW4vQ0ZNL0FFU1YzL0xlbmd0",
  "aCAzMj4+Pj4vTzxFOTJEQ0UwNTc5QkVBNEE4NEUyMDE2RjJDODMwOTcyOTk1OTQzNTc1QzUxMzBBMDAxMEE4Q0IyRjI3RTI3RkM5Q0ZFQjFBMEI0MjExRjE1MjYxQzJCQzRGMDFGOUFCOUY+L1U8NTIzODI5RTFENDlCQ0U0Mz",
  "lFMTY1NEJENDhGODE5NzcxNTNCNzAwQTU3QjQ2ODgxQUJDNTYxREI1RDcxMDg3MDc3MTZEQjY5RDRGNzI0QUIxN0UyNDBGMEQwREZDNDM0Pi9PRTw4NjhFM0Y0MzhEMkQzRTFBODYzMEQ1MDI2NzM2MkU4QUFDN0VFRTU3MkY4",
  "REVCODlGRTIyNEY5MjU1NEI3RUVDPi9VRTwxNEJGNzVDRDA0OUJEOUUzOThDMkIzQzhBMzczNDdENDgwNDExRkU5RDZFNTYzMEVCM0QyQTQ3MURERjIwMTZCPi9QZXJtczw0RTMxMDFGRDMxREE2NkRFMjE4QjE3NjY4MDQ4RE",
  "E5Nj4+Pj4+CnN0YXJ0eHJlZgo4NjEKJSVFT0YK",
].join(""), "base64");

/** Lässt sich nur mit Passwort öffnen */
export const passwortPdf = () => Buffer.from([
  "JVBERi0xLjcKJcK1wrYKJSBXcml0dGVuIGJ5IE11UERGIDEuMjguNgoKMSAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMiAwIFIvSW5mbzw8L1Byb2R1Y2VyPEY3NzE4OEU3OUI0QjVCRjUzQUZGQjhERDE5QjlDQjY4OU",
  "ZGOTBGNUZFN0Y5QUEzNjAxNDJBMjg3QkEwQzg3NDk+Pj4+PgplbmRvYmoKCjIgMCBvYmoKPDwvVHlwZS9QYWdlcy9Db3VudCAxL0tpZHNbNCAwIFJdPj4KZW5kb2JqCgozIDAgb2JqCjw8L0ZvbnQ8PC9oZWx2IDUgMCBSPj4+",
  "PgplbmRvYmoKCjQgMCBvYmoKPDwvVHlwZS9QYWdlL01lZGlhQm94WzAgMCA1OTUgODQyXS9Sb3RhdGUgMC9SZXNvdXJjZXMgMyAwIFIvUGFyZW50IDIgMCBSL0NvbnRlbnRzWzYgMCBSIDcgMCBSXT4+CmVuZG9iagoKNSAwIG",
  "9iago8PC9UeXBlL0ZvbnQvU3VidHlwZS9UeXBlMS9CYXNlRm9udC9IZWx2ZXRpY2EvRW5jb2RpbmcvV2luQW5zaUVuY29kaW5nPj4KZW5kb2JqCgo2IDAgb2JqCjw8L0xlbmd0aCAxMTIvRmlsdGVyL0ZsYXRlRGVjb2RlPj4K",
  "c3RyZWFtCl8XM7oaEELASh5G+loQjhE0PN50g+dnJ9yjU07ql9ZHUWSJA3GWAvIC7i9E3mA47VuZxRROcDPVnoMiyYUW8eEEmgXpIHNaxJ1hDK6/ghKf6mebjzUuIsCOdW6kk0E1LHjbLpOM9mgBj0bSEXw37MYKZW5kc3RyZW",
  "FtCmVuZG9iagoKNyAwIG9iago8PC9MZW5ndGggMTQ0L0ZpbHRlci9GbGF0ZURlY29kZT4+CnN0cmVhbQp5R5N+4pzSEwhEUdWOUTvvnl6qskirNbywDxcLdrie2iYHKWHtLj+fERASphVeAqnw+yTm5TG7hQzuvg1HrijVoR4I",
  "Bao/VFqP9t0N/BeEGFTfow8vkvIZwFItR4VwdAnSbVq3ra7MSSG91e2PvyZ4xadMWCYI8cj4ibapMGLPVl6MUinvOcMJ1f4FNnIajhcKZW5kc3RyZWFtCmVuZG9iagoKeHJlZgowIDgKMDAwMDAwMDAwMCA2NTUzNSBmIAowMD",
  "AwMDAwMDQyIDAwMDAwIG4gCjAwMDAwMDAxNzIgMDAwMDAgbiAKMDAwMDAwMDIyNCAwMDAwMCBuIAowMDAwMDAwMjY1IDAwMDAwIG4gCjAwMDAwMDAzNzggMDAwMDAgbiAKMDAwMDAwMDQ2NyAwMDAwMCBuIAowMDAwMDAwNjQ4",
  "IDAwMDAwIG4gCgp0cmFpbGVyCjw8L1NpemUgOC9Sb290IDEgMCBSL0lEWzw2REMzODhDMkJEQzJCQ0MyQTJDMzlCNEUzRjY2QzNBMT48OTA5NzIzMjY2MkFDOTA4Mjk2MTBDRkZEOEVBQTQ5MjA+XS9FbmNyeXB0PDwvRmlsdG",
  "VyL1N0YW5kYXJkL1IgNi9WIDUvTGVuZ3RoIDI1Ni9QIC0zOTAwL0VuY3J5cHRNZXRhZGF0YSB0cnVlL1N0bUYvU3RkQ0YvU3RyRi9TdGRDRi9DRjw8L1N0ZENGPDwvQXV0aEV2ZW50L0RvY09wZW4vQ0ZNL0FFU1YzL0xlbmd0",
  "aCAzMj4+Pj4vTzxBODIwMkU3NzIwNzk2RUY0MEI3NTlDQTcyQjY5NEVFRUJGN0M0MUIyNzgzODM4OEJCMTRCM0NBRTVCMUMzQUJFQzM4QjY1MzJDQTIxNTA5QkE0M0NDNDY3QTAzRTk2RDU+L1U8REQzODZBRUU2QUE1NDc2ME",
  "E4RTNEMTAyMURBRTY5ODMxQjA3RUM2N0E2MDREOTVGN0UzNTRGMUUyQzk0Q0M0QUFCRTU2MDMwNUY5N0YzQTlBM0FEMUIzM0E0NUFFNTFGPi9PRTw1RDlFM0E3RTQxQUVDNjQxRTRCMzlGNEY5Mjg0QjkxQkI2NDI2NjI5QjBB",
  "MzlGQkEwQTBFNDkyQjYyM0RENEE2Pi9VRTw4Q0QyQkFGNjJDOEJGQ0RGQzRFNTFCMkRDNEU4MjFFMzRCNUYzMkI3QUQyNkJCODdDOTVCRkMzODlDNjk2MEM3Pi9QZXJtczwyMkExNkQwOUY3NTY5Q0FEQzJDNTlBMjA1QkQwME",
  "MzQT4+Pj4+CnN0YXJ0eHJlZgo4NjEKJSVFT0YK",
].join(""), "base64");
