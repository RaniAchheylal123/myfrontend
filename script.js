// Simple product data and rendering/filter logic

const products = [
  { id:1, title:'Classic Sneakers', desc:'Comfortable everyday sneakers', price:79.99, discount:20, category:'Shoes' },
  { id:2, title:'Running Shorts', desc:'Lightweight breathable shorts', price:29.99, discount:10, category:'Apparel' },
  { id:3, title:'Leather Wallet', desc:'Slim bi-fold wallet', price:49.99, discount:15, category:'Accessories' },
  { id:4, title:'Denim Jacket', desc:'Stylish mid-weight jacket', price:119.99, discount:25, category:'Apparel' },
  { id:5, title:'Trail Boots', desc:'Rugged outdoor boots', price:139.99, discount:30, category:'Shoes' },
  { id:6, title:'Beanie Hat', desc:'Warm knit beanie', price:19.99, discount:5, category:'Accessories' }
];

// create a simple SVG data URL as product banner
function svgData(title, bg='#c7d2fe'){
  const txt = encodeURIComponent(title);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='600' height='300'><rect width='100%' height='100%' fill='${bg}'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' font-family='Arial' font-size='28' fill='#0b1220'>${txt}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + svg;
}

function formatPrice(v){ return '$' + v.toFixed(2); }

const el = {
  categories: document.getElementById('categories'),
  products: document.getElementById('products'),
  resultsInfo: document.getElementById('results-info')
};

function getCategories(){
  const cats = Array.from(new Set(products.map(p=>p.category)));
  return ['All', ...cats];
}

let activeCategory = 'All';

function renderCategories(){
  const cats = getCategories();
  el.categories.innerHTML = cats.map(c=>`<button class="cat-btn ${c===activeCategory? 'active':''}" data-cat="${c}">${c}</button>`).join('');
  el.categories.addEventListener('click', (e)=>{
    const btn = e.target.closest('.cat-btn');
    if(!btn) return;
    activeCategory = btn.dataset.cat;
    Array.from(el.categories.querySelectorAll('.cat-btn')).forEach(b=>b.classList.toggle('active', b===btn));
    renderProducts();
  });
}

function renderProducts(){
  const filtered = activeCategory === 'All' ? products : products.filter(p=>p.category===activeCategory);
  el.resultsInfo.textContent = `${filtered.length} product${filtered.length!==1?'s':''} found`;
  el.products.innerHTML = filtered.map(p=>{
    const discounted = +(p.price * (1 - p.discount/100));
    const img = svgData(p.title);
    return `
      <article class="card" aria-labelledby="p-${p.id}">
        <div class="media"><img src="${img}" alt="${p.title} banner" /></div>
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
          <a class="buy-btn" href="#" aria-label="Buy ${p.title}">Buy</a>
          <div class="info-btn">${p.category}</div>
        </div>
      </article>
    `;
  }).join('');
}

// initial render
renderCategories();
renderProducts();
