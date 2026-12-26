const enc = new TextEncoder();
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
// Open only when an operation is ready. Safari may close idle connections
// while the page is suspended or while the password key is being derived.
function transact(id, write) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ARQ.profiles', 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore('profiles');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      let problem;
      try {
        const tx = db.transaction('profiles', write ? 'readwrite' : 'readonly');
        const os = tx.objectStore('profiles');
        const read = os.get(id);
        if (write)
          read.onsuccess = () => {
            try {
              write(os, read.result);
            } catch (error) {
              problem = error;
              tx.abort();
            }
          };
        tx.oncomplete = () => resolve(read.result);
        tx.onabort = () =>
          reject(
            problem ||
              tx.error ||
              new DOMException('Interrupted', 'AbortError'),
          );
      } catch (error) {
        reject(error);
      } finally {
        // close() allows the active transaction to finish.
        db.close();
      }
    };
  });
}
async function record(id, write) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await transact(id, write);
    } catch (error) {
      if (error.name === 'Error') throw error;
      if (error.name === 'QuotaExceededError')
        throw Error(
          'Недостаточно места в браузере. Экспортируйте проект перед выходом.',
        );
      if (
        attempt >= 2 ||
        ![
          'InvalidStateError',
          'AbortError',
          'UnknownError',
          'TransactionInactiveError',
        ].includes(error.name)
      ) {
        throw Error(
          'Хранилище браузера недоступно. Повторите попытку или откройте сайт напрямую в Safari. Не очищайте данные сайта.',
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
    }
  }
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
  const current = await record(user);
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
    try {
      await persist(true);
    } catch (error) {
      account = undefined;
      throw error;
    }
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
      await record(user, (os, current) => {
        if (first && current)
          throw Error('Профиль уже создан. Выберите «Войти».');
        if (!first && current?.version !== version)
          throw Error(
            'Профиль изменён в другой вкладке. Экспортируйте проект перед перезагрузкой.',
          );
        os.put({ iv, salt, data, version: version + 1 }, user);
      });
      version++;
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
