// Works out the mobile network from the first digits of a Nigerian number.
const P = {
  mtn: ['0703', '0704', '0706', '0803', '0806', '0810', '0813', '0814', '0816', '0903', '0906', '0913', '0916', '07025', '07026'],
  airtel: ['0701', '0708', '0802', '0808', '0812', '0901', '0902', '0904', '0907', '0912'],
  glo: ['0705', '0805', '0807', '0811', '0815', '0905', '0915'],
  '9mobile': ['0809', '0817', '0818', '0908', '0909'],
};

export function normalizePhone(v) {
  let s = String(v || '').replace(/[^0-9+]/g, '');
  if (s.indexOf('+234') === 0) s = '0' + s.slice(4);
  else if (s.indexOf('234') === 0 && s.length >= 12) s = '0' + s.slice(3);
  else if (s.length >= 3 && s[0] !== '0' && s[0] !== '+') s = '0' + s;
  return s;
}

export function detectNetwork(v) {
  const s = normalizePhone(v);
  if (s.length < 4) return null;
  const keys = Object.keys(P);
  for (let i = 0; i < keys.length; i++) {
    const list = P[keys[i]];
    for (let j = 0; j < list.length; j++) if (s.indexOf(list[j]) === 0) return keys[i];
  }
  return null;
}
