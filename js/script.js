// unified script used across pages: nav handling + product rendering when relevant

// safe element getters
const q = s => document.querySelector(s);
const qa = s => Array.from(document.querySelectorAll(s));

const el = {
  categories: document.getElementById('categories'),
  products: document.getElementById('products'),
  resultsInfo: document.getElementById('results-info'),
  navList: document.getElementById('nav-list'),
  navToggle: q('.nav-toggle'),
  navLinks: qa('.nav-link'),
  searchInput: document.getElementById('product-search')
};

let products = [];
let activeCategory = 'All';
let searchTerm = '';
let activeTag = null; // new: tag filter from URL (e.g. ?tag=running)

function formatPrice(v){ return '$' + v.toFixed(2); }

function getCategories(){
  if (!products || products.length === 0) return [];
  const cats = Array.from(new Set(products.map(p=>p.category)));
  return ['All', ...cats];
}

function renderCategories(){
  if (!el.categories) return;
  const cats = getCategories();
  el.categories.innerHTML = cats.map(c=>`<button class="cat-btn ${c===activeCategory? 'active':''}" data-cat="${c}">${c}</button>`).join('');
  el.categories.addEventListener('click', (e)=>{
    const btn = e.target.closest('.cat-btn');
    if(!btn) return;
    activeCategory = btn.dataset.cat;
    qa('#categories .cat-btn').forEach(b=>b.classList.toggle('active', b === btn));
    renderProducts();
  });
}

// --- CART: persistent cart utilities & UI updates ---
const CART_KEY = 'mystore_cart';

function loadCart() {
	// try to parse cart from localStorage; return [] if not present
	try {
		const raw = localStorage.getItem(CART_KEY);
		return raw ? JSON.parse(raw) : [];
	} catch (e) {
		return [];
	}
}

function saveCart(cart) {
	try {
		localStorage.setItem(CART_KEY, JSON.stringify(cart));
	} catch (e) {
		// ignore quota errors for demo
	}
	updateCartCountUI();
}

function updateCartCountUI() {
	const cart = loadCart();
	const totalQty = cart.reduce((s, it) => s + (it.qty || 0), 0);
	document.querySelectorAll('.cart-count').forEach(el => el.textContent = totalQty);
}

// Ensure a small toast helper exists (non-blocking feedback)
function showToast(msg) {
	let t = document.getElementById('mystore-toast');
	if (!t) {
		t = document.createElement('div');
		t.id = 'mystore-toast';
		Object.assign(t.style, {
			position: 'fixed', right: '18px', bottom: '18px',
			background: 'linear-gradient(90deg,#111827,#0b1220)', color:'#fff',
			padding:'10px 14px', borderRadius:'10px', zIndex:99999, boxShadow:'0 10px 30px rgba(2,6,23,0.28)', opacity:0, transition:'opacity .18s ease'
		});
		document.body.appendChild(t);
	}
	t.textContent = msg;
	t.style.opacity = '1';
	clearTimeout(t._timer);
	t._timer = setTimeout(()=>{ t.style.opacity = '0'; }, 2000);
}

// Add product to cart (or increment qty). Expects products[] available in script scope.
function addToCart(productId, qty = 1) {
	// find product (fallback to numeric id)
	const p = (typeof products !== 'undefined' && Array.isArray(products))
		? products.find(x => String(x.id) === String(productId))
		: null;

	// If products array not available, attempt to fetch product entry from data file
	// (this keeps add-to-cart resilient on pages that haven't loaded product list)
	const addItem = (prod) => {
		if (!prod) return;
		const cart = loadCart();
		const existing = cart.find(i => String(i.id) === String(prod.id));
		if (existing) {
			existing.qty = (existing.qty || 0) + qty;
		} else {
			cart.push({
				id: prod.id,
				title: prod.title,
				price: prod.price,
				discount: prod.discount || 0,
				image: prod.image || '',
				desc: prod.desc || '',
				qty: qty
			});
		}
		saveCart(cart);
		showToast(`${prod.title} added to cart`);
	};

	if (p) {
		addItem(p);
		return;
	}

	// fallback: try to fetch products.json and find product by id
	(async () => {
		try {
			// try several candidate paths relative to current page
			const candidates = ['../data/products.json','data/products.json','../../data/products.json','/data/products.json'];
			for (const path of candidates) {
				try {
					const res = await fetch(path);
					if (!res.ok) continue;
					const list = await res.json();
					const prod = list.find(x => String(x.id) === String(productId));
					if (prod) { addItem(prod); return; }
				} catch(e){ /* try next */ }
			}
			showToast('Product not found');
		} catch(e){}
	})();
}

// Event delegation for Add to Cart and Buy Now buttons across pages
document.addEventListener('click', (ev) => {
	// Add to Cart buttons
	const addBtn = ev.target.closest && ev.target.closest('.add-cart-btn');
	if (addBtn) {
		ev.preventDefault();
		const id = addBtn.dataset?.id || addBtn.getAttribute('data-id');
		if (id) addToCart(id, 1);
		return;
	}

	// Buy Now: add to cart then redirect to cart page
	const buyBtn = ev.target.closest && ev.target.closest('.buy-now-btn');
	if (buyBtn) {
		ev.preventDefault();
		const id = buyBtn.dataset?.id || buyBtn.getAttribute('data-id');
		if (id) {
			addToCart(id, 1);
			// determine cart path relative to current page:
			// if current URL contains '/html/' path, cart page is 'cart.html' relative
			// else use absolute '/html/cart.html' which works when site served at root.
			let cartPath = 'html/cart.html';
			// If we are already inside /html/ folder (e.g., /html/products/), use relative
			if (location.pathname.includes('/html/')) {
				// compute depth: if path contains '/html/products/', need '../cart.html'
				if (location.pathname.includes('/html/products/')) cartPath = '../cart.html';
				else cartPath = 'cart.html';
			}
			window.location.href = cartPath;
		}
		return;
	}
});

// Attach handler to header Cart buttons to ensure click navigates reliably (follow href or redirect)
function initCartButtonHandlers() {
	document.querySelectorAll('.cart-btn').forEach(el => {
		// if it's an anchor, let it behave normally; add an extra listener to ensure navigation works
		el.addEventListener('click', (e) => {
			// allow normal navigation in most cases; as a fallback, redirect to site /html/cart.html
			// if href is "#" or missing, do explicit redirect
			const href = el.getAttribute('href');
			if (!href || href === '#' || href.trim() === '') {
				e.preventDefault();
				const fallback = location.pathname.includes('/html/') ? 'cart.html' : '/html/cart.html';
				location.href = fallback;
			}
		});
	});
}

// Initialize cart count on load
document.addEventListener('DOMContentLoaded', () => {
	updateCartCountUI();
	initCartButtonHandlers();
	// If the page has global search wiring expecting updateCartCountUI, it's ready.
});

// ---- renderProducts change: include Add to Cart and Buy Now buttons ----
function renderProducts(){
  if (!el.products) return;
  // start with all products
  let filtered = Array.isArray(products) ? products.slice() : [];

  // category filter
  if (activeCategory && activeCategory !== 'All') {
    filtered = filtered.filter(p => p.category === activeCategory);
  }

  // tag filter (from home image links)
  if (activeTag) {
    filtered = filtered.filter(p => Array.isArray(p.tags) && p.tags.map(t => t.toLowerCase()).includes(activeTag));
  }

  // search filter (title or description)
  if (searchTerm) {
    filtered = filtered.filter(p => {
      const t = (p.title || '').toLowerCase();
      const d = (p.desc || '').toLowerCase();
      return t.includes(searchTerm) || d.includes(searchTerm);
    });
  }

  if (el.resultsInfo) el.resultsInfo.textContent = `${filtered.length} product${filtered.length!==1?'s':''} found`;

  el.products.innerHTML = filtered.map(p=>{
    const discounted = +(p.price * (1 - p.discount/100));
    const img = p.image || ('../images/placeholder.svg');
    return `
      <article class="card" aria-labelledby="p-${p.id}">
        <div class="media"><img src="${img}" alt="${p.title} banner" loading="lazy" /></div>
        <div class="body">
          <h3 id="p-${p.id}">${p.title}</h3>
          <p>${p.desc}</p>
          <div class="price-row">
            <div class="price">${formatPrice(discounted)}</div>
            <div class="old">${formatPrice(p.price)}</div>
            <div class="badge">${p.discount}% off</div>
          </div>
        </div>
        <div class="actions">
          <button class="add-cart-btn" data-id="${p.id}" aria-label="Add ${p.title} to cart">Add to Cart</button>
          <button class="buy-now-btn" data-id="${p.id}" aria-label="Buy ${p.title} now">Buy Now</button>
          <div class="info-btn">${p.category}</div>
        </div>
      </article>
    `;
  }).join('');
}

// ---- event delegation for Add to Cart and Buy Now ----
if (el.products) {
  el.products.addEventListener('click', (ev) => {
    const addBtn = ev.target.closest('.add-cart-btn');
    if (addBtn) {
      const id = addBtn.dataset.id;
      addToCart(id, 1);
      return;
    }
    const buyBtn = ev.target.closest('.buy-now-btn');
    if (buyBtn) {
      const id = buyBtn.dataset.id;
      addToCart(id, 1);

      // determine whether we're already inside a "product" or "products" folder
      const path = location.pathname;
      const inProductFolder = path.includes('/product/') || path.includes('/products/');

      // If we're already in the products folder, go to relative 'checkout.html'
      // Otherwise, navigate to the products checkout page
      const checkoutPath = inProductFolder ? 'checkout.html' : 'products/checkout.html';
      window.location.href = checkoutPath;
      return;
    }
  });
}

// add references to header search inputs/buttons (may be absent on some pages)
el.globalSearch = document.getElementById('global-search');
el.globalSearchBtn = document.getElementById('global-search-btn');
el.productSearch = document.getElementById('product-search');
el.productSearchBtn = document.getElementById('product-search-btn');

// helper: navigate to products page with query
function goToProductsWithQuery(q){
  if (!q) { window.location.href = 'products/index.html'; return; }
  const url = 'products/index.html?q=' + encodeURIComponent(q.trim());
  window.location.href = url;
}

// handle input Enter key and button clicks
function handleSearchTrigger(value){
  const q = (value || '').trim();
  const onProductsPage = location.pathname.includes('/products/') || location.pathname.endsWith('/products') || document.getElementById('products');
  if (onProductsPage) {
    // if products are loaded, set searchTerm and re-render
    searchTerm = (q || '').toLowerCase();
    // if there's also a product-search input on the page, update its value
    if (el.productSearch) el.productSearch.value = q;
    renderProducts();
  } else {
    // go to products page with query param
    goToProductsWithQuery(q);
  }
}

// wire global search (home and other pages)
if (el.globalSearch) {
  el.globalSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSearchTrigger(el.globalSearch.value);
    }
  });
}
if (el.globalSearchBtn) {
  el.globalSearchBtn.addEventListener('click', (e) => {
    e.preventDefault();
    handleSearchTrigger(el.globalSearch.value);
  });
}

// wire product page search (in-page filtering)
if (el.productSearch) {
  el.productSearch.addEventListener('input', (e) => {
    searchTerm = (e.target.value || '').trim().toLowerCase();
    renderProducts();
  });
  el.productSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); renderProducts(); }
  });
}
if (el.productSearchBtn) {
  el.productSearchBtn.addEventListener('click', (e) => {
    e.preventDefault();
    searchTerm = (el.productSearch.value || '').trim().toLowerCase();
    renderProducts();
  });
}

// on products page load, read ?q=... and prefill search
(function initQuerySearch(){
  try {
    const params = new URLSearchParams(location.search);
    const q = params.get('q') || params.get('search') || params.get('q') === '' ? params.get('q') : null;
    if (q && document.getElementById('products')) {
      const term = q.trim();
      searchTerm = term.toLowerCase();
      if (el.productSearch) el.productSearch.value = term;
      // if products are already loaded, render; otherwise render after loadData completes
      if (products && products.length) renderProducts();
    }
  } catch(e){}
})();

// mobile nav toggle
if (el.navToggle) {
  el.navToggle.addEventListener('click', () => {
    const expanded = el.navToggle.getAttribute('aria-expanded') === 'true';
    el.navToggle.setAttribute('aria-expanded', String(!expanded));
    if (el.navList) el.navList.classList.toggle('show');
  });
}

// close mobile nav when clicking a nav link
el.navLinks.forEach(link => {
  link.addEventListener('click', (e) => {
    if (el.navList && el.navList.classList.contains('show')) {
      el.navList.classList.remove('show');
      if (el.navToggle) el.navToggle.setAttribute('aria-expanded', 'false');
    }
    el.navLinks.forEach(l => l.classList.toggle('active', l === link));
  });
});

// highlight nav on scroll (basic)
function onScrollHighlight() {
  const ids = ['home','products-section','about','contact'];
  const sections = ids.map(id => document.getElementById(id)).filter(Boolean);
  if (sections.length === 0) return;
  const scrollY = window.scrollY + 120;
  let current = sections[0];
  for (const sec of sections) {
    if (sec.offsetTop <= scrollY) current = sec;
  }
  el.navLinks.forEach(link => {
    const href = link.getAttribute('href').replace('#','').replace(/.*\//,''); // normalize
    const currentId = current && current.id;
    link.classList.toggle('active', href === currentId || link.getAttribute('href').includes(currentId));
  });
}
window.addEventListener('scroll', onScrollHighlight);
window.addEventListener('load', onScrollHighlight);

// fetch product data with multiple fallback paths (works from different page locations)
// tries these relative paths in order
const dataCandidates = [
  'data/products.json',      // pages at project root
  '../data/products.json',   // pages one level deeper
  '../../data/products.json',// pages two levels deep (e.g., html/products/)
  '/data/products.json'      // absolute root when served
];

async function loadProductsJson(){
  for (const path of dataCandidates){
    try {
      const res = await fetch(path);
      if (!res.ok) continue;
      const json = await res.json();
      return json;
    } catch (err) {
      // try next
    }
  }
  // final fallback: empty
  return [];
}

async function loadData(){
  products = await loadProductsJson();

  // pick tag param (if present) and normalize to lowercase
  try {
    const params = new URLSearchParams(location.search);
    const t = params.get('tag');
    activeTag = t ? t.trim().toLowerCase() : null;
  } catch (e) {
    activeTag = null;
  }

  if (el.categories) renderCategories();
  if (el.products) renderProducts();
}

// update header cart count on load
updateCartCountUI();

// --- Authentication utilities (client-side demo) ---
const AUTH_KEY = 'mystore_user';

function getCurrentUser(){
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch(e) { return null; }
}

function logoutUser(){
  try { localStorage.removeItem(AUTH_KEY); } catch(e){}
  updateAuthUI();
  showToast('Logged out');
  // optionally redirect to home after logout
  // location.href = '/home/index.html';
}

function updateAuthUI(){
  // Replace login link with username + logout when logged in
  const user = getCurrentUser();
  // find all login-btn placeholders in header(s)
  document.querySelectorAll('.login-btn').forEach(el => {
    const parent = el.parentElement;
    if (!parent) return;
    if (user) {
      // create display (username) and logout button
      const nameEl = document.createElement('span');
      nameEl.className = 'user-name';
      nameEl.textContent = user.name || user.email;
      nameEl.style.margin = '0 .5rem';
      nameEl.style.fontWeight = '700';
      nameEl.style.color = 'var(--accent-600)';

      const outBtn = document.createElement('button');
      outBtn.className = 'logout-btn';
      outBtn.textContent = 'Logout';
      outBtn.style.marginLeft = '.4rem';
      outBtn.addEventListener('click', (ev)=> {
        ev.preventDefault();
        logoutUser();
      });

      // replace the login link element with name + logout
      // keep a consistent container: wrap in a span
      const wrapper = document.createElement('span');
      wrapper.className = 'auth-inline';
      wrapper.appendChild(nameEl);
      wrapper.appendChild(outBtn);
      parent.replaceChild(wrapper, el);
    } else {
      // ensure login link points to auth page with redirect param
      el.href = (function(){
        const redirect = encodeURIComponent(location.pathname + location.search);
        return `../auth/login.html?redirect=${redirect}`;
      })();
      // if element was previously replaced by auth-inline on another render, restore?
      // nothing else to do — leave the anchor in place
    }
  });

  // Update cart count UI as well (if previously set)
  try { updateCartCountUI(); } catch(e){}
}

// call on load to set correct header state
document.addEventListener('DOMContentLoaded', () => {
  try { updateAuthUI(); } catch(e){}
});

// --- Live search: real-time frontend filtering and dropdown UI ---
(() => {
  const input = document.getElementById('global-search');
  const dropdown = document.getElementById('search-dropdown');
  if (!input || !dropdown) return;

  // Candidate paths to find products.json from different page locations
  const dataCandidates = [
    '../data/products.json',
    'data/products.json',
    '../../data/products.json',
    '/data/products.json'
  ];

  async function loadProductsOnce(){
    if (window.products && Array.isArray(window.products) && window.products.length) return window.products;
    for (const p of dataCandidates){
      try{
        const res = await fetch(p);
        if (!res.ok) continue;
        const json = await res.json();
        if (Array.isArray(json) && json.length) { window.products = json; return window.products; }
      } catch(e){}
    }
    window.products = []; return window.products;
  }

  // debounce helper
  function debounce(fn, wait=220){
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(()=>fn(...args), wait); };
  }

  function normalize(s){ return String(s||'').toLowerCase(); }
  function matches(p, q){
    q = normalize(q);
    if (!q) return false;
    if (normalize(p.title).includes(q)) return true;
    if (normalize(p.desc).includes(q)) return true;
    if (normalize(p.category).includes(q)) return true;
    if (Array.isArray(p.tags) && p.tags.join(' ').toLowerCase().includes(q)) return true;
    return false;
  }

  function formatPrice(v){ return typeof v === 'number' ? ('$' + v.toFixed(2)) : v; }

  function render(items, q){
    if (!q) { dropdown.hidden = true; dropdown.innerHTML = ''; return; }
    if (!items || items.length === 0) {
      dropdown.innerHTML = `<div class="search-empty">No results for “${escapeHtml(q)}”</div>`;
      dropdown.hidden = false;
      positionDropdown();
      return;
    }

    const html = items.slice(0,8).map(it => {
      const img = it.image ? it.image : 'https://source.unsplash.com/300x200/?sports';
      const discounted = +(it.price * (1 - (it.discount||0)/100));
      const href = `../products/index.html?q=${encodeURIComponent(it.title)}`;
      return `
        <a class="search-item" href="${href}">
          <img src="${img}" loading="lazy" alt="${escapeHtml(it.title)}" />
          <div class="search-meta">
            <div class="search-title">${escapeHtml(it.title)}</div>
            <div class="search-desc">${escapeHtml(it.desc || it.category || '')}</div>
          </div>
          <div class="search-price">${formatPrice(discounted)}</div>
        </a>
      `;
    }).join('');
    dropdown.innerHTML = html;
    dropdown.hidden = false;
    positionDropdown();
  }

  function escapeHtml(s){ return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

  // position dropdown under input
  function positionDropdown(){
    const rect = input.getBoundingClientRect();
    dropdown.style.position = 'absolute';
    dropdown.style.left = `${rect.left + window.scrollX}px`;
    dropdown.style.top = `${rect.bottom + window.scrollY + 8}px`;
    dropdown.style.width = `${Math.min(rect.width, 760)}px`;
    dropdown.style.maxHeight = '60vh';
    dropdown.style.overflow = 'auto';
    dropdown.style.zIndex = 9999;
  }

  // perform search
  const doSearch = debounce(async (ev) => {
    const q = ev.target.value.trim();
    if (!q) { render([], ''); return; }
    const list = await loadProductsOnce();
    const hits = list.filter(p => matches(p, q));
    render(hits, q);
  }, 180);

  input.addEventListener('input', doSearch);
  window.addEventListener('resize', () => { if (!dropdown.hidden) positionDropdown(); });
  window.addEventListener('scroll', () => { if (!dropdown.hidden) positionDropdown(); });

  // hide when clicking away
  document.addEventListener('click', (e) => {
    if (!dropdown.contains(e.target) && e.target !== input) dropdown.hidden = true;
  });

  // show dropdown on focus if input has value
  input.addEventListener('focus', async (e) => {
    const q = e.target.value.trim();
    if (!q) return;
    if (!window.products || !window.products.length) await loadProductsOnce();
    const hits = window.products.filter(p => matches(p, q));
    render(hits, q);
  });

})(); 

loadData();
