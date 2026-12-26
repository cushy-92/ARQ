const enc = new TextEncoder();
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const store = new Promise((resolve, reject) => {
  const request = indexedDB.open('ARQ.profiles', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('profiles');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
async function record(action, id, value) {
  let db = await store;
  return new Promise((ok, fail) => {
    const tx = db.transaction(
        'profiles',
        action === 'get' ? 'readonly' : 'readwrite',
      ),
      os = tx.objectStore('profiles');
    const req = action === 'get' ? os.get(id) : os[action](value, id);
    tx.oncomplete = () => ok(req.result);
    tx.onabort = () => fail(tx.error);
  });
}
let key,
  salt,
  user,
  queue = Promise.resolve(),
  version,
  dirty = 0;
export let account;
export async function unlock(name, email, password, register) {
  user = Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        'SHA-256',
        enc.encode(email.trim().toLowerCase()),
      ),
    ),
  ).join('-');
  const current = await record('get', user);
  if (current && register) throw Error('Профиль уже создан. Выберите «Войти».');
  if (!current && !register) throw Error('В этом браузере нет такого профиля.');
  salt = current?.salt || random(16);
  const raw = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, hash: 'SHA-256', iterations: 600000 },
    raw,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  if (current) {
    try {
      account = JSON.parse(
        new TextDecoder().decode(
          await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: current.iv },
            key,
            current.data,
          ),
        ),
      );
      version = current.version;
    } catch {
      throw Error('Пароль не подошёл или хранилище повреждено.');
    }
  } else {
    account = { email, name, projects: [], feed: [], favorites: [] };
    version = 0;
    await persist(true);
  }
  return account;
}
export function persist(first = false) {
  let snapshot = enc.encode(JSON.stringify(account));
  dirty++;
  queue = queue
    .catch(() => {})
    .then(async () => {
      const iv = random(12),
        data = await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv },
          key,
          snapshot,
        );
      const db = await store;
      await new Promise((ok, fail) => {
        const tx = db.transaction('profiles', 'readwrite'),
          os = tx.objectStore('profiles'),
          req = os.get(user);
        req.onsuccess = () => {
          if (first ? !!req.result : req.result?.version !== version) {
            tx.abort();
            return;
          }
          os.put({ iv, salt, data, version: version + 1 }, user);
        };
        tx.oncomplete = () => {
          version++;
          ok();
        };
        tx.onabort = () =>
          fail(
            Error(
              'Не удалось записать изменения. Проверьте свободное место и другие вкладки.',
            ),
          );
      });
    })
    .finally(() => dirty--);
  return queue;
}
export async function logout() {
  await queue;
  location.reload();
}
window.addEventListener('beforeunload', (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
});
