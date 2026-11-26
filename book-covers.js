// Local thumbnails correspond to the ISBN of the edition shown.
const BookCovers = (() => {
  const editions = new Map([
    ['the psychology of money', 'assets/covers/9780857197689.jpg'],
    ['psychology of money', 'assets/covers/9780857197689.jpg'],
    ['mindset', 'assets/covers/9780345472328.jpg'],
    ['the hobbit', 'assets/covers/9780547928227.jpg']
  ]);
  const key = title => title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const lookups = new Map();
  let nextLookup = Promise.resolve();
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function resolve(title) {
    const name = key(title);
    if (editions.has(name)) return editions.get(name);
    const storageKey = 'bookwords.cover.v1.' + name;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved && saved.until > Date.now() && (saved.id === null || Number.isSafeInteger(saved.id))) {
        return imageUrl(saved.id);
      }
    } catch { /* A blocked or full cache does not prevent reading. */ }
    if (!lookups.has(name)) {
      const search = nextLookup.then(async () => {
        const url = new URL('https://openlibrary.org/search.json');
        url.search = new URLSearchParams({title, fields:'title,cover_i',limit:'8'}).toString();
        const result = await fetch(url, {signal: AbortSignal.timeout(6000), referrerPolicy:'no-referrer'});
        if (!result.ok) throw Error('Cover catalog unavailable');
        const {docs} = await result.json();
        const match = docs.find(book => Number.isSafeInteger(book.cover_i) && key(book.title) === name);
        const id = match?.cover_i ?? null;
        try { localStorage.setItem(storageKey, JSON.stringify({id,until:Date.now() + (id ? 30 : 1) * 86400000})); } catch {}
        return imageUrl(id);
      });
      nextLookup = search.catch(() => {}).then(() => delay(1100));
      lookups.set(name, search.catch(() => {
        setTimeout(() => lookups.delete(name), 60000);
        return null;
      }));
    }
    return lookups.get(name);
  }
  function imageUrl(id) { return id ? 'https://covers.openlibrary.org/b/id/' + id + '-M.jpg?default=false' : null; }
  let observer;
  function observe(shelf) {
    observer?.disconnect();
    const load = async element => {
      const src = await resolve(element.dataset.coverTitle);
      if (!src || !element.isConnected) return;
      const image = new Image();
      image.alt = '';
      image.referrerPolicy = 'no-referrer';
      image.onload = () => { if (image.naturalWidth > 2) element.replaceChildren(image); };
      image.src = src;
    };
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        observer.unobserve(entry.target);
        load(entry.target);
      }
    });
    shelf.querySelectorAll('[data-cover-title]').forEach(element => observer.observe(element));
  }
  return {observe};
})();
