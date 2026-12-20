let dict = {}, fallback = {};
export async function loadLocale(code) {
  const get = async (c) => (await fetch('data/locale/' + c + '.json?v=20261220e', { cache: 'no-store' })).json();
  fallback = await get('cs');
  dict = code === 'cs' ? fallback : await get(code).catch(() => fallback);
}
function look(obj, key) { return key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }
export function has(key) { return look(dict, key) !== undefined || look(fallback, key) !== undefined; }
export function t(key, vars) {
  let v = look(dict, key);
  if (v === undefined) v = look(fallback, key);
  if (v === undefined) return key;
  if (Array.isArray(v)) v = v[Math.floor(Math.random() * v.length)];
  if (typeof v !== 'string') return key;
  if (vars) for (const k in vars) v = v.split('{' + k + '}').join(String(vars[k]));
  return v;
}
