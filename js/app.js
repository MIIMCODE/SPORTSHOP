// SPORTSHOP - منطق فروشگاه
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const fa = n => Number(n).toLocaleString('fa-IR');
const money = n => fa(n) + ' تومان';
const catName = k => (CATEGORIES.find(c => c.key === k) || {}).name || k;
// تصاویر محلی هوش مصنوعی + فالبک به تصویر آنلاین
const SEED_IDS = new Set(SEED_PRODUCTS.map(s => s.id));
const pSrc = p => SEED_IDS.has(p.id) ? `img/products/p${p.id}.jpg` : (p.img || '');
const catSrc = c => `img/categories/${c.key}.jpg`;
const imgErr = (id, url, seed, cls = '') =>
  `onerror="this.onerror=null;this.src='${url}'${cls ? `;this.classList.add('${cls}')` : ''}"`;

// --- وضعیت ---
let products = [...SEED_PRODUCTS];
let cart = JSON.parse(localStorage.getItem('ss_cart') || '[]');
let wishlist = JSON.parse(localStorage.getItem('ss_wish') || '[]');
let orders = JSON.parse(localStorage.getItem('ss_orders') || '[]');
let customProducts = JSON.parse(localStorage.getItem('ss_custom') || '[]');
let filters = { cat: '', brand: '', price: '', sort: 'popular', search: '', discount: false, available: false };
let currentProduct = null;
let promoApplied = false;
let settings = JSON.parse(localStorage.getItem('ss_settings') || '{"shipping":85000,"freeFrom":2000000,"promo":"SPORT10","promoPct":10}');
let adminTab = 'products', adminSearch = '', editingId = null;

function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function save() {
  localStorage.setItem('ss_cart', JSON.stringify(cart));
  localStorage.setItem('ss_wish', JSON.stringify(wishlist));
  localStorage.setItem('ss_orders', JSON.stringify(orders));
  localStorage.setItem('ss_custom', JSON.stringify(customProducts));
  localStorage.setItem('ss_settings', JSON.stringify(settings));
}
function allProducts() {
  const deleted = new Set(customProducts.filter(c => c._deleted).map(c => c.id));
  return [...customProducts.filter(c => !c._deleted), ...SEED_PRODUCTS.filter(p => !deleted.has(p.id) && !customProducts.find(c => c.id === p.id))];
}
function findProduct(id) { return allProducts().find(p => p.id === id); }

// --- توست ---
function toast(msg, type = 'ok') {
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.innerHTML = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3200);
}

// --- رندر دسته‌ها ---
function renderCategories() {
  $('#catGrid').innerHTML = CATEGORIES.map(c => `
    <button class="cat-card" onclick="filterByCat('${c.key}')">
      <img src="${catSrc(c)}" alt="${c.name}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${c.img}'">
      <div class="cat-overlay"><span class="cat-icon"><span class="material-symbols-rounded fill">${c.icon}</span></span><h3>${c.name}</h3><p>${c.desc}</p><span class="cat-link">مشاهده محصولات <span class="material-symbols-rounded">arrow_back</span></span></div>
    </button>`).join('');
  $('#catPills').innerHTML = `<button class="pill ${!filters.cat ? 'active' : ''}" onclick="setCat('')">همه</button>` +
    CATEGORIES.map(c => `<button class="pill ${filters.cat === c.key ? 'active' : ''}" onclick="setCat('${c.key}')"><span class="material-symbols-rounded fill">${c.icon}</span> ${c.name}</button>`).join('');
  $('#marqueeTrack').innerHTML = (BRANDS.concat(BRANDS)).map(b => `<span><span class="material-symbols-rounded fill">bolt</span> ${b}</span>`).join('');
}
function filterByCat(k) { setCat(k); document.getElementById('shop').scrollIntoView({ behavior: 'smooth' }); }
function setCat(k) { filters.cat = k; renderCategories(); renderProducts(); }

// --- رندر محصولات ---
function getFiltered() {
  let list = allProducts().slice();
  if (filters.cat) list = list.filter(p => p.cat === filters.cat);
  if (filters.brand) list = list.filter(p => p.brand === filters.brand);
  if (filters.price) { const [a, b] = filters.price.split('-').map(Number); list = list.filter(p => p.price >= a && p.price <= b); }
  if (filters.discount) list = list.filter(p => p.old > p.price);
  if (filters.available) list = list.filter(p => p.stock > 0);
  if (filters.search) { const q = filters.search.trim(); list = list.filter(p => p.name.includes(q) || p.brand.includes(q) || catName(p.cat).includes(q)); }
  const s = filters.sort;
  if (s === 'cheap') list.sort((a, b) => a.price - b.price);
  else if (s === 'expensive') list.sort((a, b) => b.price - a.price);
  else if (s === 'rating') list.sort((a, b) => b.rating - a.rating);
  else if (s === 'newest') list.sort((a, b) => b.id - a.id);
  else list.sort((a, b) => b.reviews - a.reviews);
  return list;
}

function stars(r) { const n = Math.round(r); let s = ''; for (let i = 0; i < 5; i++) s += i < n ? '<span class="material-symbols-rounded fill">star</span>' : '<span class="material-symbols-rounded">star</span>'; return s + ` <small>(${fa(r)})</small>`; }

let _skeletonTimer = null;
function renderProducts(withSkeleton = false) {
  const grid = $('#productsGrid');
  if (withSkeleton) {
    grid.innerHTML = '<div class="skeleton"></div>'.repeat(6);
    clearTimeout(_skeletonTimer);
    _skeletonTimer = setTimeout(() => renderProducts(false), 280);
    return;
  }
  const list = getFiltered();
  $('#resultCount').textContent = `${fa(list.length)} محصول`;
  $('#emptyState').hidden = list.length > 0;
  grid.innerHTML = list.map((p, idx) => {
    const off = p.old > p.price ? Math.round((1 - p.price / p.old) * 100) : 0;
    const wished = wishlist.includes(p.id);
    const low = p.stock > 0 && p.stock <= 5;
    return `
    <article class="product-card" style="animation-delay:${Math.min(idx * 40, 320)}ms">
      <div class="p-img" onclick="openProduct(${p.id})">
        <img src="${pSrc(p)}" alt="${esc(p.name)}" loading="lazy" decoding="async" onload="this.classList.add('loaded')" onerror="this.onerror=null;this.src='${p.img}';this.classList.add('loaded')">
        ${p.badge ? `<span class="p-badge">${esc(p.badge)}</span>` : ''}
        ${off ? `<span class="p-off">-${fa(off)}٪</span>` : ''}
        ${p.stock === 0 ? '<span class="p-out">ناموجود</span>' : ''}
      </div>
      <button class="p-wish ${wished ? 'on' : ''}" onclick="toggleWish(${p.id})" aria-label="علاقه‌مندی">${wished ? '<span class="material-symbols-rounded fill">favorite</span>' : '<span class="material-symbols-rounded">favorite</span>'}</button>
      <div class="p-body">
        <div class="p-meta"><span>${catName(p.cat)}</span><span>${esc(p.brand)}</span></div>
        <h3 onclick="openProduct(${p.id})">${esc(p.name)}</h3>
        <div class="p-rate">${stars(p.rating)} <small>(${fa(p.reviews)} نظر)</small></div>
        ${low ? `<span class="low-stock"><span class="material-symbols-rounded">warning</span> فقط ${fa(p.stock)} عدد مونده</span>` : ''}
        <div class="p-price">
          ${p.old > p.price ? `<del>${money(p.old)}</del>` : ''}
          <b>${money(p.price)}</b>
        </div>
        <div class="p-actions">
          <button class="btn btn-primary" ${p.stock === 0 ? 'disabled' : ''} onclick="addToCart(${p.id})"><span class="material-symbols-rounded">shopping_cart</span> افزودن به سبد</button>
          <button class="btn btn-ghost" onclick="openProduct(${p.id})">جزئیات</button>
        </div>
      </div>
    </article>`;
  }).join('');
}

// --- فروش ویژه ---
function renderFlash() {
  const list = allProducts().filter(p => p.old > p.price).slice(0, 3);
  $('#flashProducts').innerHTML = list.map(p => `
    <div class="flash-card" onclick="openProduct(${p.id})">
      <img src="${pSrc(p)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${p.img}'">
      <div><b>${p.name}</b><span>${money(p.price)} <del>${money(p.old)}</del></span></div>
    </div>`).join('');
}

// --- نظرات ---
function renderReviews() {
  $('#reviewsGrid').innerHTML = REVIEWS.map(r => `
    <div class="review-card">
      <div class="review-stars">${Array.from({length:5},(_,i)=>i<r.stars?'<span class="material-symbols-rounded fill">star</span>':'<span class="material-symbols-rounded">star</span>').join('')}</div>
      <p>«${r.text}»</p>
      <div class="review-user"><span class="avatar">${r.name[0]}</span><div><b>${r.name}</b><small>${r.role}</small></div></div>
    </div>`).join('');
}

// --- سبد خرید ---
function addToCart(id, qty = 1) {
  const p = findProduct(id);
  if (!p || p.stock === 0) return toast('این محصول موجود نیست', 'err');
  const item = cart.find(i => i.id === id);
  if (item) item.qty += qty; else cart.push({ id, qty });
  save(); renderCart(); toast('<span class="material-symbols-rounded">check_circle</span> به سبد خرید اضافه شد');
  openCart();
}
function changeQty(id, d) {
  const item = cart.find(i => i.id === id);
  if (!item) return;
  item.qty += d;
  if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
  save(); renderCart();
}
function removeFromCart(id) { cart = cart.filter(i => i.id !== id); save(); renderCart(); }

function cartTotals() {
  const sub = cart.reduce((s, i) => { const p = findProduct(i.id); return s + (p ? p.price * i.qty : 0); }, 0);
  const discount = promoApplied ? Math.round(sub * (settings.promoPct || 10) / 100) : 0;
  const shipping = sub === 0 ? 0 : (sub - discount >= (settings.freeFrom || 2000000) ? 0 : (settings.shipping || 85000));
  return { sub, discount, shipping, total: sub - discount + shipping, count: cart.reduce((s, i) => s + i.qty, 0) };
}

function renderCart() {
  const t = cartTotals();
  $('#cartCount').textContent = fa(t.count);
  $('#drawerCount').textContent = t.count ? `(${fa(t.count)} کالا)` : '';
  const fab = $('#fabCart');
  if (fab) { fab.hidden = t.count === 0; $('#fabCount').textContent = fa(t.count); }
  if (!cart.length) {
    $('#cartBody').innerHTML = `<div class="empty"><div class="empty-icon"><span class="material-symbols-rounded">shopping_cart</span></div><h3>سبد خرید خالیه</h3><p>هنوز چیزی انتخاب نکردی. برو فروشگاه و یه چیزی بردار! <span class="material-symbols-rounded">fitness_center</span></p><button class="btn btn-primary" onclick="closeAll();document.getElementById('shop').scrollIntoView({behavior:'smooth'})">رفتن به فروشگاه</button></div>`;
    $('#cartFoot').innerHTML = '';
    return;
  }
  $('#cartBody').innerHTML = cart.map(i => {
    const p = findProduct(i.id);
    if (!p) return '';
    return `<div class="cart-item">
      <img src="${pSrc(p)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${p.img}'">
      <div class="ci-info"><b>${p.name}</b><span>${money(p.price)}</span>
        <div class="qty"><button onclick="changeQty(${p.id},-1)">−</button><span>${fa(i.qty)}</span><button onclick="changeQty(${p.id},1)">+</button></div>
      </div>
      <div class="ci-side"><b>${money(p.price * i.qty)}</b><button class="del" onclick="removeFromCart(${p.id})"><span class="material-symbols-rounded">delete</span></button></div>
    </div>`;
  }).join('');
  $('#cartFoot').innerHTML = `
    <div class="promo"><input id="promoInput" placeholder="کد تخفیف (SPORT10)"><button class="btn btn-ghost" onclick="applyPromo()">اعمال</button></div>
    <div class="totals">
      <div><span>جمع کالاها</span><b>${money(t.sub)}</b></div>
      ${t.discount ? `<div class="green"><span>تخفیف SPORT10</span><b>− ${money(t.discount)}</b></div>` : ''}
      <div><span>هزینه ارسال</span><b>${t.shipping === 0 ? 'رایگان <span class="material-symbols-rounded">celebration</span>' : money(t.shipping)}</b></div>
      <div class="grand"><span>قابل پرداخت</span><b>${money(t.total)}</b></div>
    </div>
    <button class="btn btn-primary btn-lg w-full" onclick="openCheckout()">ادامه و تسویه حساب <span class="material-symbols-rounded">arrow_back</span></button>`;
}
function applyPromo() {
  const v = $('#promoInput').value.trim().toUpperCase();
  if (v && v === (settings.promo || 'SPORT10')) { promoApplied = true; renderCart(); toast(`<span class="material-symbols-rounded">celebration</span> کد تخفیف اعمال شد: ${fa(settings.promoPct || 10)}٪ تخفیف`); }
  else toast('کد تخفیف معتبر نیست', 'err');
}

// --- علاقه‌مندی ---
function toggleWish(id) {
  if (wishlist.includes(id)) { wishlist = wishlist.filter(w => w !== id); toast('از علاقه‌مندی‌ها حذف شد'); }
  else { wishlist.push(id); toast('<span class="material-symbols-rounded fill">favorite</span> به علاقه‌مندی‌ها اضافه شد'); }
  save(); renderWish(); renderProducts();
}
function renderWish() {
  $('#wishCount').textContent = fa(wishlist.length);
  if (!wishlist.length) { $('#wishBody').innerHTML = `<div class="empty"><div class="empty-icon"><span class="material-symbols-rounded">favorite</span></div><h3>هنوز چیزی رو دوست نداری</h3><p>روی قلب محصولات کلیک کن تا ذخیره بشن.</p></div>`; return; }
  $('#wishBody').innerHTML = wishlist.map(id => {
    const p = findProduct(id); if (!p) return '';
    return `<div class="cart-item"><img src="${pSrc(p)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${p.img}'">
      <div class="ci-info"><b>${p.name}</b><span>${money(p.price)}</span></div>
      <div class="ci-side"><button class="btn btn-primary btn-sm" onclick="addToCart(${p.id})">افزودن</button><button class="del" onclick="toggleWish(${p.id})"><span class="material-symbols-rounded">delete</span></button></div></div>`;
  }).join('');
}

// --- جزئیات محصول ---
function openProduct(id) {
  const p = findProduct(id); if (!p) return;
  currentProduct = p;
  const off = p.old > p.price ? Math.round((1 - p.price / p.old) * 100) : 0;
  $('#pmTitle').textContent = p.name;
  $('#productBody').innerHTML = `
    <div class="pd">
      <div class="pd-img"><img src="${pSrc(p)}" decoding="async" onerror="this.onerror=null;this.src='${p.img}'">${off ? `<span class="p-off">-${fa(off)}٪ تخفیف</span>` : ''}</div>
      <div class="pd-info">
        <div class="p-meta"><span>${catName(p.cat)}</span><span>برند: ${p.brand}</span></div>
        <div class="p-rate">${stars(p.rating)} <small>(${fa(p.reviews)} نظر)</small></div>
        <p class="pd-desc">${p.desc}</p>
        <ul class="pd-feats"><li><span class="material-symbols-rounded">check_circle</span> ضمانت اصالت کالا</li><li><span class="material-symbols-rounded">check_circle</span> ۷ روز مهلت بازگشت</li><li><span class="material-symbols-rounded">check_circle</span> ارسال سریع سراسری</li></ul>
        <div class="pd-price">${p.old > p.price ? `<del>${money(p.old)}</del>` : ''}<b>${money(p.price)}</b></div>
        <div class="pd-stock">${p.stock > 0 ? `<span class="material-symbols-rounded">check_circle</span> موجود (${fa(p.stock)} عدد در انبار)` : '<span class="material-symbols-rounded">cancel</span> ناموجود'}</div>
        <div class="pd-actions">
          <div class="qty"><button onclick="pdQty(-1)">−</button><span id="pdQtyVal">۱</span><button onclick="pdQty(1)">+</button></div>
          <button class="btn btn-primary btn-lg" ${p.stock === 0 ? 'disabled' : ''} onclick="addToCart(${p.id}, +document.getElementById('pdQtyVal').textContent.replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))"><span class="material-symbols-rounded">shopping_cart</span> افزودن به سبد</button>
          <button class="btn btn-ghost btn-lg" onclick="toggleWish(${p.id})"><span class="material-symbols-rounded fill">favorite</span></button>
        </div>
      </div>
    </div>`;
  showModal('#productModal');
}
let _pdq = 1;
function pdQty(d) { _pdq = Math.max(1, _pdq + d); $('#pdQtyVal').textContent = fa(_pdq); }

// --- تسویه حساب ---
function openCheckout() {
  if (!cart.length) return toast('سبد خرید خالیه', 'err');
  closeAll();
  const t = cartTotals();
  $('#checkoutBody').innerHTML = `
    <form id="coForm" class="co-form">
      <div class="co-grid">
        <label>نام و نام خانوادگی<input required id="coName" placeholder="مثلاً: علی رضایی"></label>
        <label>شماره موبایل<input required id="coPhone" inputmode="tel" placeholder="۰۹۱۲۳۴۵۶۷۸۹"></label>
        <label class="full">آدرس کامل<input required id="coAddr" placeholder="استان، شهر، خیابان، پلاک"></label>
        <label>روش پرداخت
          <select id="coPay"><option value="online">پرداخت آنلاین (درگاه بانکی)</option><option value="cod">پرداخت در محل</option></select>
        </label>
        <label>کد تخفیف<input id="coPromo" placeholder="SPORT10"></label>
      </div>
      <div class="co-summary">
        <div><span>جمع کالاها</span><b>${money(t.sub)}</b></div>
        <div><span>هزینه ارسال</span><b>${t.shipping === 0 ? 'رایگان' : money(t.shipping)}</b></div>
        <div class="grand"><span>مبلغ نهایی</span><b>${money(t.total)}</b></div>
      </div>
      <button class="btn btn-primary btn-lg w-full" type="submit">ثبت سفارش و پرداخت <span class="material-symbols-rounded">credit_card</span></button>
      <p class="co-note"><span class="material-symbols-rounded">lock</span> پرداخت شما از طریق درگاه امن بانکی انجام می‌شود.</p>
    </form>`;
  showModal('#checkoutModal');
  $('#coForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#coName').value.trim(), phone = $('#coPhone').value.trim(), addr = $('#coAddr').value.trim(), pay = $('#coPay').value;
    if (!name || !phone || !addr) return toast('همه فیلدها رو پر کن', 'err');
    const promo = $('#coPromo').value.trim().toUpperCase();
    if (promo && promo === (settings.promo || 'SPORT10')) promoApplied = true;
    const tt = cartTotals();
    const order = {
      id: 'SP-' + Math.floor(100000 + Math.random() * 900000),
      date: new Date().toLocaleString('fa-IR'),
      name, phone, addr, pay,
      items: cart.map(i => { const p = findProduct(i.id); return { name: p.name, qty: i.qty, price: p.price }; }),
      total: tt.total, status: pay === 'cod' ? 'در انتظار پرداخت در محل' : 'در حال پردازش'
    };
    // پرداخت شبیه‌سازی‌شده
    $('#checkoutBody').innerHTML = `<div class="paying"><div class="spinner"></div><h3>در حال اتصال به درگاه پرداخت...</h3><p>لطفاً صبر کنید</p></div>`;
    setTimeout(() => {
      orders.unshift(order);
      // کم کردن موجودی
      order.items.forEach(() => {});
      cart.forEach(ci => {
        const p = findProduct(ci.id);
        if (p) {
          const seed = SEED_PRODUCTS.find(s => s.id === ci.id);
          const updated = { ...(seed || p), stock: Math.max(0, (p.stock || 0) - ci.qty) };
          customProducts = customProducts.filter(x => x.id !== ci.id && !(x.id === ci.id && x._deleted));
          customProducts.unshift(updated);
        }
      });
      save();
      cart = []; promoApplied = false; save(); renderCart(); renderProducts();
      $('#checkoutBody').innerHTML = `
        <div class="success">
          <div class="success-icon"><span class="material-symbols-rounded">celebration</span></div>
          <h3>سفارش شما با موفقیت ثبت شد!</h3>
          <p>شماره سفارش: <b>${order.id}</b></p>
          <p>مبلغ: <b>${money(order.total)}</b> — ${pay === 'cod' ? 'پرداخت در محل' : 'پرداخت آنلاین انجام شد <span class="material-symbols-rounded">check_circle</span>'}</p>
          <p class="muted">کد رهگیری برای ${name} پیامک می‌شود. ممنون از خریدتون! <span class="material-symbols-rounded">fitness_center</span></p>
          <div class="pd-actions"><button class="btn btn-primary" onclick="closeAll();openOrders()">مشاهده سفارش‌ها</button><button class="btn btn-ghost" onclick="closeAll()">ادامه خرید</button></div>
        </div>`;
      toast('<span class="material-symbols-rounded">celebration</span> سفارش ثبت شد: ' + order.id);
    }, 1800);
  });
}

// --- سفارش‌ها ---
function openOrders() {
  closeAll();
  if (!orders.length) { $('#ordersBody').innerHTML = `<div class="empty"><div class="empty-icon"><span class="material-symbols-rounded">inventory_2</span></div><h3>هنوز سفارشی نداری</h3><p>اولین سفارشت رو همین الان ثبت کن!</p></div>`; }
  else {
    $('#ordersBody').innerHTML = orders.map(o => `
      <div class="order-card">
        <div class="order-head"><b>${o.id}</b><span class="status">${o.status}</span></div>
        <div class="order-meta"><span><span class="material-symbols-rounded">calendar_month</span> ${o.date}</span><span><span class="material-symbols-rounded">person</span> ${o.name}</span><span><span class="material-symbols-rounded">call</span> ${o.phone}</span></div>
        <div class="order-items">${o.items.map(i => `<div><span>${i.name} × ${fa(i.qty)}</span><b>${money(i.price * i.qty)}</b></div>`).join('')}</div>
        <div class="order-total"><span>جمع سفارش</span><b>${money(o.total)}</b></div>
      </div>`).join('');
  }
  showModal('#ordersModal');
}

// --- مدیریت (آپدیت مرحله ۱) ---
const ORDER_STATUSES = ['در حال پردازش', 'در انتظار پرداخت در محل', 'ارسال شده', 'تحویل داده شده', 'لغو شده'];
function adminStats() {
  const list = allProducts();
  const revenue = orders.reduce((s, o) => s + (o.total || 0), 0);
  const low = list.filter(p => p.stock <= 5).length;
  return { products: list.length, orders: orders.length, revenue, low };
}
function openAdmin() {
  closeAll();
  const st = adminStats();
  const tabs = [['products', '<span class="material-symbols-rounded">receipt_long</span> محصولات'], ['orders', '<span class="material-symbols-rounded">inventory_2</span> سفارش‌ها'], ['settings', '<span class="material-symbols-rounded">tune</span> تنظیمات']];
  let body = `
    <div class="admin-stats">
      <div class="stat-card"><b>${fa(st.products)}</b><span>محصول</span></div>
      <div class="stat-card"><b>${fa(st.orders)}</b><span>سفارش</span></div>
      <div class="stat-card"><b>${money(st.revenue)}</b><span>درآمد کل</span></div>
      <div class="stat-card"><b>${fa(st.low)}</b><span>کم‌موجودی <span class="material-symbols-rounded">warning</span></span></div>
    </div>
    <div class="admin-tabs">${tabs.map(([k, l]) => `<button class="admin-tab ${adminTab === k ? 'active' : ''}" onclick="adminTab='${k}';openAdmin()">${l}</button>`).join('')}</div>`;
  if (adminTab === 'products') body += adminProductsHTML();
  else if (adminTab === 'orders') body += adminOrdersHTML();
  else body += adminSettingsHTML();
  $('#adminBody').innerHTML = body;
  showModal('#adminModal');
  bindAdmin();
}
function adminProductsHTML() {
  const list = allProducts().filter(p => !adminSearch || p.name.includes(adminSearch) || p.brand.includes(adminSearch));
  const ep = editingId ? findProduct(editingId) : null;
  return `
  <div class="admin-grid">
    <form id="addForm" class="admin-form">
      <h4>${ep ? '<span class="material-symbols-rounded">edit</span> ویرایش محصول' : '<span class="material-symbols-rounded">add</span> افزودن محصول جدید'}</h4>
      <label>نام محصول<input required id="aName" value="${ep ? esc(ep.name) : ''}" placeholder="مثلاً: دمبل ۵ کیلویی"></label>
      <label>برند<input required id="aBrand" value="${ep ? esc(ep.brand) : ''}" placeholder="مثلاً: پاور‌فیت"></label>
      <label>دسته‌بندی<select id="aCat">${CATEGORIES.map(c => `<option value="${c.key}" ${ep && ep.cat === c.key ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label>
      <label>قیمت (تومان)<input required id="aPrice" type="number" min="10000" value="${ep ? ep.price : ''}" placeholder="1500000"></label>
      <label>قیمت قبل از تخفیف (اختیاری)<input id="aOld" type="number" min="0" value="${ep && ep.old ? ep.old : ''}" placeholder="0"></label>
      <label>موجودی<input id="aStock" type="number" min="0" value="${ep ? ep.stock : 10}"></label>
      <label>آدرس عکس (اختیاری)<input id="aImg" value="${ep ? esc(ep.img) : ''}" placeholder="https://..."></label>
      <label>توضیحات<textarea id="aDesc" rows="2">${ep ? esc(ep.desc) : ''}</textarea></label>
      <button class="btn btn-primary w-full" type="submit">${ep ? '<span class="material-symbols-rounded">save</span> ذخیره تغییرات' : 'افزودن محصول'}</button>
      ${ep ? '<button class="btn btn-ghost w-full" type="button" onclick="editingId=null;openAdmin()">لغو ویرایش</button>' : ''}
    </form>
    <div class="admin-list">
      <h4><span class="material-symbols-rounded">receipt_long</span> محصولات (${fa(list.length)})</h4>
      <input class="admin-search" id="adminSearchInput" placeholder="جستجو در محصولات..." value="${esc(adminSearch)}">
      <div style="max-height:420px;overflow-y:auto">
      ${list.map(p => `<div class="admin-item"><span>${esc(p.name)} ${p.stock <= 5 ? '<span class="low-stock">کم‌موجودی</span>' : ''}</span><span class="muted">${money(p.price)}</span><button class="edit-btn" onclick="editingId=${p.id};openAdmin()"><span class="material-symbols-rounded">edit</span></button><button class="del" onclick="deleteProduct(${p.id})"><span class="material-symbols-rounded">delete</span></button></div>`).join('') || '<p class="muted">محصولی پیدا نشد.</p>'}
      </div>
    </div>
  </div>`;
}
function adminOrdersHTML() {
  if (!orders.length) return '<div class="empty"><div class="empty-icon"><span class="material-symbols-rounded">inventory_2</span></div><h3>هنوز سفارشی ثبت نشده</h3><p>وقتی مشتری خرید کنه، اینجا می‌بینی.</p></div>';
  return orders.map(o => `
    <div class="order-card">
      <div class="order-head"><b>${o.id}</b>
        <select class="order-status-select" onchange="setOrderStatus('${o.id}',this.value)">${ORDER_STATUSES.map(s => `<option ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      </div>
      <div class="order-meta"><span><span class="material-symbols-rounded">calendar_month</span> ${o.date}</span><span><span class="material-symbols-rounded">person</span> ${esc(o.name)}</span><span><span class="material-symbols-rounded">call</span> ${esc(o.phone)}</span></div>
      <div class="order-items">${o.items.map(i => `<div><span>${esc(i.name)} × ${fa(i.qty)}</span><b>${money(i.price * i.qty)}</b></div>`).join('')}</div>
      <div class="order-total"><span>جمع سفارش</span><b>${money(o.total)}</b></div>
    </div>`).join('');
}
function adminSettingsHTML() {
  return `
  <form id="setForm" class="admin-form" style="max-width:520px">
    <h4><span class="material-symbols-rounded">tune</span> تنظیمات فروشگاه</h4>
    <label>هزینه ارسال (تومان)<input id="sShip" type="number" min="0" value="${settings.shipping}"></label>
    <label>ارسال رایگان از (تومان)<input id="sFree" type="number" min="0" value="${settings.freeFrom}"></label>
    <label>کد تخفیف<input id="sPromo" value="${esc(settings.promo)}"></label>
    <label>درصد تخفیف<input id="sPct" type="number" min="0" max="90" value="${settings.promoPct}"></label>
    <button class="btn btn-primary w-full" type="submit"><span class="material-symbols-rounded">save</span> ذخیره تنظیمات</button>
  </form>
  <div style="margin-top:20px;display:grid;gap:10px;max-width:520px">
    <h4><span class="material-symbols-rounded">save</span> پشتیبان‌گیری</h4>
    <button class="btn btn-ghost w-full" onclick="exportData()"><span class="material-symbols-rounded">download</span> خروجی گرفتن از داده‌ها (JSON)</button>
    <label class="btn btn-ghost w-full" style="cursor:pointer"><span class="material-symbols-rounded">upload</span> وارد کردن داده‌ها<input type="file" id="importFile" accept=".json" hidden></label>
    <button class="btn btn-ghost w-full" onclick="resetShop()"><span class="material-symbols-rounded">restart_alt</span> بازنشانی کامل فروشگاه</button>
  </div>`;
}
function bindAdmin() {
  const f = $('#addForm');
  if (f) f.addEventListener('submit', e => {
    e.preventDefault();
    const data = {
      name: $('#aName').value.trim(), brand: $('#aBrand').value.trim(), cat: $('#aCat').value,
      price: +$('#aPrice').value, old: +$('#aOld').value || 0, stock: +$('#aStock').value || 0,
      img: $('#aImg').value.trim() || `https://picsum.photos/seed/n${Date.now()}/800/600`, desc: $('#aDesc').value.trim() || 'محصول جدید فروشگاه SPORTSHOP.'
    };
    if (editingId) {
      const seed = SEED_PRODUCTS.find(p => p.id === editingId);
      const base = seed ? { ...seed, ...data } : { ...findProduct(editingId), ...data };
      customProducts = customProducts.filter(p => p.id !== editingId && !(p.id === editingId && p._deleted));
      customProducts.unshift(base); editingId = null;
      toast('<span class="material-symbols-rounded">check_circle</span> محصول ویرایش شد');
    } else {
      customProducts.unshift({ id: Date.now(), rating: 4.5, reviews: 0, badge: 'جدید', ...data });
      toast('<span class="material-symbols-rounded">check_circle</span> محصول جدید اضافه شد');
    }
    save(); renderProducts(); renderFlash(); openAdmin();
  });
  const s = $('#adminSearchInput');
  if (s) s.addEventListener('input', debounce(e => { adminSearch = e.target.value; openAdmin(); const el = $('#adminSearchInput'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); }, 350));
  const sf = $('#setForm');
  if (sf) sf.addEventListener('submit', e => {
    e.preventDefault();
    settings = { shipping: +$('#sShip').value || 0, freeFrom: +$('#sFree').value || 0, promo: $('#sPromo').value.trim().toUpperCase() || 'SPORT10', promoPct: +$('#sPct').value || 0 };
    save(); renderCart(); toast('<span class="material-symbols-rounded">check_circle</span> تنظیمات ذخیره شد');
  });
  const imp = $('#importFile');
  if (imp) imp.addEventListener('change', e => {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = () => { try { const d = JSON.parse(r.result); if (d.customProducts) customProducts = d.customProducts; if (d.orders) orders = d.orders; if (d.settings) settings = d.settings; save(); renderProducts(); renderCart(); openAdmin(); toast('<span class="material-symbols-rounded">check_circle</span> داده‌ها وارد شد'); } catch { toast('فایل نامعتبر است', 'err'); } };
    r.readAsText(file);
  });
}
function setOrderStatus(id, status) { const o = orders.find(x => x.id === id); if (o) { o.status = status; save(); toast('وضعیت سفارش به‌روز شد'); } }
function exportData() {
  const blob = new Blob([JSON.stringify({ customProducts, orders, settings }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sportshop-backup.json'; a.click();
  toast('<span class="material-symbols-rounded">download</span> فایل پشتیبان دانلود شد');
}
function deleteProduct(id) {
  if (!confirm('مطمئنی می‌خوای این محصول رو حذف کنی؟')) return;
  customProducts = customProducts.filter(p => p.id !== id);
  if (SEED_PRODUCTS.find(p => p.id === id)) customProducts.push({ id, _deleted: true });
  cart = cart.filter(i => i.id !== id);
  save(); renderProducts(); renderCart(); openAdmin();
  toast('محصول حذف شد');
}
function resetShop() {
  if (!confirm('همه داده‌ها (محصولات، سفارش‌ها، سبد) پاک می‌شه. مطمئنی؟')) return;
  customProducts = []; cart = []; wishlist = []; orders = []; promoApplied = false;
  save(); renderProducts(); renderCart(); renderWish(); openAdmin();
  toast('فروشگاه بازنشانی شد');
}

// --- نمایش/بستن ---
function showModal(sel) { $(sel).classList.add('open'); $('#overlay').classList.add('show'); document.body.style.overflow = 'hidden'; }
function openCart() { $('#cartDrawer').classList.add('open'); $('#overlay').classList.add('show'); document.body.style.overflow = 'hidden'; }
function closeAll() {
  $$('.drawer, .modal').forEach(el => el.classList.remove('open'));
  $('#overlay').classList.remove('show'); document.body.style.overflow = '';
}
$('#overlay').addEventListener('click', closeAll);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });

// --- فیلترها ---
function clearAllFilters() {
  filters = { cat: '', brand: '', price: '', sort: 'popular', search: '', discount: false, available: false };
  $('#searchInput').value = ''; $('#brandSelect').value = ''; $('#priceSelect').value = ''; $('#sortSelect').value = 'popular';
  $('#onlyDiscount').checked = false; $('#onlyAvailable').checked = false;
  renderCategories(); renderProducts();
}
$('#clearFilters').addEventListener('click', clearAllFilters);
const debouncedSearch = debounce(v => { filters.search = v; $('#searchClear').hidden = !v; renderProducts(true); }, 300);
$('#searchInput').addEventListener('input', e => debouncedSearch(e.target.value));
$('#searchClear').addEventListener('click', () => { $('#searchInput').value = ''; debouncedSearch(''); });
$('#brandSelect').addEventListener('change', e => { filters.brand = e.target.value; renderProducts(true); });
$('#priceSelect').addEventListener('change', e => { filters.price = e.target.value; renderProducts(true); });
$('#sortSelect').addEventListener('change', e => { filters.sort = e.target.value; renderProducts(true); });
$('#onlyDiscount').addEventListener('change', e => { filters.discount = e.target.checked; renderProducts(true); });
$('#onlyAvailable').addEventListener('change', e => { filters.available = e.target.checked; renderProducts(true); });
$('#cartBtn').addEventListener('click', openCart);
$('#fabCart').addEventListener('click', openCart);
$('#wishlistBtn').addEventListener('click', () => { $('#wishDrawer').classList.add('open'); $('#overlay').classList.add('show'); });
$('#ordersBtn').addEventListener('click', openOrders);
$('#hamburger').addEventListener('click', () => $('#nav').classList.toggle('open'));
$$('#nav a').forEach(a => a.addEventListener('click', () => $('#nav').classList.remove('open')));
$('#filterToggle').addEventListener('click', () => $('#filtersPanel').classList.toggle('open'));
$('#toTop').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
$('#newsForm').addEventListener('submit', e => { e.preventDefault(); toast('<span class="material-symbols-rounded">celebration</span> عضویتت ثبت شد! کد تخفیف: ' + (settings.promo || 'SPORT10')); $('#newsEmail').value = ''; });

// اسکرول‌اسپای + دکمه بازگشت به بالا
const spySections = ['home', 'shop', 'categories', 'why', 'reviews', 'contact'];
window.addEventListener('scroll', () => {
  $('#toTop').classList.toggle('show', window.scrollY > 600);
  let current = 'home';
  spySections.forEach(id => { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= 140) current = id; });
  $$('#nav a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + current));
}, { passive: true });

// میانبر صفحه‌کلید: / برای جستجو
document.addEventListener('keydown', e => {
  if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) { e.preventDefault(); $('#searchInput').focus(); }
});

// --- شمارش معکوس ---
function tick() {
  const now = new Date(); const end = new Date(); end.setHours(23, 59, 59, 999);
  let d = Math.max(0, Math.floor((end - now) / 1000));
  const h = Math.floor(d / 3600), m = Math.floor((d % 3600) / 60), s = d % 60;
  $('#cdH').textContent = fa(String(h).padStart(2, '0'));
  $('#cdM').textContent = fa(String(m).padStart(2, '0'));
  $('#cdS').textContent = fa(String(s).padStart(2, '0'));
}
setInterval(tick, 1000);

// --- شروع ---
(function init() {
  // برندها
  $('#brandSelect').innerHTML = '<option value="">همه برندها</option>' + BRANDS.map(b => `<option value="${b}">${b}</option>`).join('');
  renderCategories(); renderProducts(); renderFlash(); renderReviews(); renderCart(); renderWish(); tick();
})();
