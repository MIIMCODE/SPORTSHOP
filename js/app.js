// SPORTSHOP - منطق فروشگاه
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const fa = n => Number(n).toLocaleString('fa-IR');
const money = n => fa(n) + ' تومان';
const catName = k => (CATEGORIES.find(c => c.key === k) || {}).name || k;

// --- وضعیت ---
let products = [...SEED_PRODUCTS];
let cart = JSON.parse(localStorage.getItem('ss_cart') || '[]');
let wishlist = JSON.parse(localStorage.getItem('ss_wish') || '[]');
let orders = JSON.parse(localStorage.getItem('ss_orders') || '[]');
let customProducts = JSON.parse(localStorage.getItem('ss_custom') || '[]');
let filters = { cat: '', brand: '', price: '', sort: 'popular', search: '', discount: false, available: false };
let currentProduct = null;
let promoApplied = false;

function save() {
  localStorage.setItem('ss_cart', JSON.stringify(cart));
  localStorage.setItem('ss_wish', JSON.stringify(wishlist));
  localStorage.setItem('ss_orders', JSON.stringify(orders));
  localStorage.setItem('ss_custom', JSON.stringify(customProducts));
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
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3200);
}

// --- رندر دسته‌ها ---
function renderCategories() {
  $('#catGrid').innerHTML = CATEGORIES.map(c => `
    <button class="cat-card" onclick="filterByCat('${c.key}')">
      <img src="${c.img}" alt="${c.name}" onerror="this.src='https://picsum.photos/seed/${c.key}/700/500'">
      <div class="cat-overlay"><span class="cat-icon">${c.icon}</span><h3>${c.name}</h3><p>${c.desc}</p><span class="cat-link">مشاهده محصولات ←</span></div>
    </button>`).join('');
  $('#catPills').innerHTML = `<button class="pill ${!filters.cat ? 'active' : ''}" onclick="setCat('')">همه</button>` +
    CATEGORIES.map(c => `<button class="pill ${filters.cat === c.key ? 'active' : ''}" onclick="setCat('${c.key}')">${c.icon} ${c.name}</button>`).join('');
  $('#marqueeTrack').innerHTML = (BRANDS.concat(BRANDS)).map(b => `<span>⚡ ${b}</span>`).join('');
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

function stars(r) { return '⭐'.repeat(Math.round(r)) + ` <small>(${fa(r)})</small>`; }

function renderProducts() {
  const list = getFiltered();
  $('#resultCount').textContent = `${fa(list.length)} محصول`;
  $('#emptyState').hidden = list.length > 0;
  $('#productsGrid').innerHTML = list.map(p => {
    const off = p.old > p.price ? Math.round((1 - p.price / p.old) * 100) : 0;
    const wished = wishlist.includes(p.id);
    return `
    <article class="product-card">
      <div class="p-img" onclick="openProduct(${p.id})">
        <img src="${p.img}" alt="${p.name}" loading="lazy" onerror="this.src='https://picsum.photos/seed/p${p.id}/800/600'">
        ${p.badge ? `<span class="p-badge">${p.badge}</span>` : ''}
        ${off ? `<span class="p-off">-${fa(off)}٪</span>` : ''}
        ${p.stock === 0 ? '<span class="p-out">ناموجود</span>' : ''}
      </div>
      <button class="p-wish ${wished ? 'on' : ''}" onclick="toggleWish(${p.id})">${wished ? '❤️' : '🤍'}</button>
      <div class="p-body">
        <div class="p-meta"><span>${catName(p.cat)}</span><span>${p.brand}</span></div>
        <h3 onclick="openProduct(${p.id})">${p.name}</h3>
        <div class="p-rate">${stars(p.rating)} <small>(${fa(p.reviews)} نظر)</small></div>
        <div class="p-price">
          ${p.old > p.price ? `<del>${money(p.old)}</del>` : ''}
          <b>${money(p.price)}</b>
        </div>
        <div class="p-actions">
          <button class="btn btn-primary" ${p.stock === 0 ? 'disabled' : ''} onclick="addToCart(${p.id})">🛒 افزودن به سبد</button>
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
      <img src="${p.img}" onerror="this.src='https://picsum.photos/seed/f${p.id}/400/300'">
      <div><b>${p.name}</b><span>${money(p.price)} <del>${money(p.old)}</del></span></div>
    </div>`).join('');
}

// --- نظرات ---
function renderReviews() {
  $('#reviewsGrid').innerHTML = REVIEWS.map(r => `
    <div class="review-card">
      <div class="review-stars">${'⭐'.repeat(r.stars)}</div>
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
  save(); renderCart(); toast('✅ به سبد خرید اضافه شد');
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
  const discount = promoApplied ? Math.round(sub * 0.10) : 0;
  const shipping = sub === 0 ? 0 : (sub - discount >= 2000000 ? 0 : 85000);
  return { sub, discount, shipping, total: sub - discount + shipping, count: cart.reduce((s, i) => s + i.qty, 0) };
}

function renderCart() {
  const t = cartTotals();
  $('#cartCount').textContent = fa(t.count);
  $('#drawerCount').textContent = t.count ? `(${fa(t.count)} کالا)` : '';
  if (!cart.length) {
    $('#cartBody').innerHTML = `<div class="empty"><div class="empty-icon">🛒</div><h3>سبد خرید خالیه</h3><p>هنوز چیزی انتخاب نکردی. برو فروشگاه و یه چیزی بردار! 💪</p><button class="btn btn-primary" onclick="closeAll();document.getElementById('shop').scrollIntoView({behavior:'smooth'})">رفتن به فروشگاه</button></div>`;
    $('#cartFoot').innerHTML = '';
    return;
  }
  $('#cartBody').innerHTML = cart.map(i => {
    const p = findProduct(i.id);
    if (!p) return '';
    return `<div class="cart-item">
      <img src="${p.img}" onerror="this.src='https://picsum.photos/seed/c${p.id}/200/200'">
      <div class="ci-info"><b>${p.name}</b><span>${money(p.price)}</span>
        <div class="qty"><button onclick="changeQty(${p.id},-1)">−</button><span>${fa(i.qty)}</span><button onclick="changeQty(${p.id},1)">+</button></div>
      </div>
      <div class="ci-side"><b>${money(p.price * i.qty)}</b><button class="del" onclick="removeFromCart(${p.id})">🗑️</button></div>
    </div>`;
  }).join('');
  $('#cartFoot').innerHTML = `
    <div class="promo"><input id="promoInput" placeholder="کد تخفیف (SPORT10)"><button class="btn btn-ghost" onclick="applyPromo()">اعمال</button></div>
    <div class="totals">
      <div><span>جمع کالاها</span><b>${money(t.sub)}</b></div>
      ${t.discount ? `<div class="green"><span>تخفیف SPORT10</span><b>− ${money(t.discount)}</b></div>` : ''}
      <div><span>هزینه ارسال</span><b>${t.shipping === 0 ? 'رایگان 🎉' : money(t.shipping)}</b></div>
      <div class="grand"><span>قابل پرداخت</span><b>${money(t.total)}</b></div>
    </div>
    <button class="btn btn-primary btn-lg w-full" onclick="openCheckout()">ادامه و تسویه حساب ←</button>`;
}
function applyPromo() {
  const v = $('#promoInput').value.trim().toUpperCase();
  if (v === 'SPORT10') { promoApplied = true; renderCart(); toast('🎉 کد تخفیف اعمال شد: ۱۰٪ تخفیف'); }
  else toast('کد تخفیف معتبر نیست', 'err');
}

// --- علاقه‌مندی ---
function toggleWish(id) {
  if (wishlist.includes(id)) { wishlist = wishlist.filter(w => w !== id); toast('از علاقه‌مندی‌ها حذف شد'); }
  else { wishlist.push(id); toast('❤️ به علاقه‌مندی‌ها اضافه شد'); }
  save(); renderWish(); renderProducts();
}
function renderWish() {
  $('#wishCount').textContent = fa(wishlist.length);
  if (!wishlist.length) { $('#wishBody').innerHTML = `<div class="empty"><div class="empty-icon">🤍</div><h3>هنوز چیزی رو دوست نداری</h3><p>روی قلب محصولات کلیک کن تا ذخیره بشن.</p></div>`; return; }
  $('#wishBody').innerHTML = wishlist.map(id => {
    const p = findProduct(id); if (!p) return '';
    return `<div class="cart-item"><img src="${p.img}" onerror="this.src='https://picsum.photos/seed/w${p.id}/200/200'">
      <div class="ci-info"><b>${p.name}</b><span>${money(p.price)}</span></div>
      <div class="ci-side"><button class="btn btn-primary btn-sm" onclick="addToCart(${p.id})">افزودن</button><button class="del" onclick="toggleWish(${p.id})">🗑️</button></div></div>`;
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
      <div class="pd-img"><img src="${p.img}" onerror="this.src='https://picsum.photos/seed/pd${p.id}/800/600'">${off ? `<span class="p-off">-${fa(off)}٪ تخفیف</span>` : ''}</div>
      <div class="pd-info">
        <div class="p-meta"><span>${catName(p.cat)}</span><span>برند: ${p.brand}</span></div>
        <div class="p-rate">${stars(p.rating)} <small>(${fa(p.reviews)} نظر)</small></div>
        <p class="pd-desc">${p.desc}</p>
        <ul class="pd-feats"><li>✅ ضمانت اصالت کالا</li><li>✅ ۷ روز مهلت بازگشت</li><li>✅ ارسال سریع سراسری</li></ul>
        <div class="pd-price">${p.old > p.price ? `<del>${money(p.old)}</del>` : ''}<b>${money(p.price)}</b></div>
        <div class="pd-stock">${p.stock > 0 ? `🟢 موجود (${fa(p.stock)} عدد در انبار)` : '🔴 ناموجود'}</div>
        <div class="pd-actions">
          <div class="qty"><button onclick="pdQty(-1)">−</button><span id="pdQtyVal">۱</span><button onclick="pdQty(1)">+</button></div>
          <button class="btn btn-primary btn-lg" ${p.stock === 0 ? 'disabled' : ''} onclick="addToCart(${p.id}, +document.getElementById('pdQtyVal').textContent.replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))">🛒 افزودن به سبد</button>
          <button class="btn btn-ghost btn-lg" onclick="toggleWish(${p.id})">❤️</button>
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
      <button class="btn btn-primary btn-lg w-full" type="submit">ثبت سفارش و پرداخت 💳</button>
      <p class="co-note">🔒 پرداخت شما از طریق درگاه امن بانکی انجام می‌شود.</p>
    </form>`;
  showModal('#checkoutModal');
  $('#coForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#coName').value.trim(), phone = $('#coPhone').value.trim(), addr = $('#coAddr').value.trim(), pay = $('#coPay').value;
    if (!name || !phone || !addr) return toast('همه فیلدها رو پر کن', 'err');
    const promo = $('#coPromo').value.trim().toUpperCase();
    if (promo === 'SPORT10') promoApplied = true;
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
      orders.unshift(order); save();
      cart = []; promoApplied = false; save(); renderCart();
      $('#checkoutBody').innerHTML = `
        <div class="success">
          <div class="success-icon">🎉</div>
          <h3>سفارش شما با موفقیت ثبت شد!</h3>
          <p>شماره سفارش: <b>${order.id}</b></p>
          <p>مبلغ: <b>${money(order.total)}</b> — ${pay === 'cod' ? 'پرداخت در محل' : 'پرداخت آنلاین انجام شد ✅'}</p>
          <p class="muted">کد رهگیری برای ${name} پیامک می‌شود. ممنون از خریدتون! 💪</p>
          <div class="pd-actions"><button class="btn btn-primary" onclick="closeAll();openOrders()">مشاهده سفارش‌ها</button><button class="btn btn-ghost" onclick="closeAll()">ادامه خرید</button></div>
        </div>`;
      toast('🎉 سفارش ثبت شد: ' + order.id);
    }, 1800);
  });
}

// --- سفارش‌ها ---
function openOrders() {
  closeAll();
  if (!orders.length) { $('#ordersBody').innerHTML = `<div class="empty"><div class="empty-icon">📦</div><h3>هنوز سفارشی نداری</h3><p>اولین سفارشت رو همین الان ثبت کن!</p></div>`; }
  else {
    $('#ordersBody').innerHTML = orders.map(o => `
      <div class="order-card">
        <div class="order-head"><b>${o.id}</b><span class="status">${o.status}</span></div>
        <div class="order-meta"><span>📅 ${o.date}</span><span>👤 ${o.name}</span><span>📞 ${o.phone}</span></div>
        <div class="order-items">${o.items.map(i => `<div><span>${i.name} × ${fa(i.qty)}</span><b>${money(i.price * i.qty)}</b></div>`).join('')}</div>
        <div class="order-total"><span>جمع سفارش</span><b>${money(o.total)}</b></div>
      </div>`).join('');
  }
  showModal('#ordersModal');
}

// --- مدیریت ---
function openAdmin() {
  closeAll();
  const list = allProducts();
  $('#adminBody').innerHTML = `
    <div class="admin-grid">
      <form id="addForm" class="admin-form">
        <h4>➕ افزودن محصول جدید</h4>
        <label>نام محصول<input required id="aName" placeholder="مثلاً: دمبل ۵ کیلویی"></label>
        <label>برند<input required id="aBrand" placeholder="مثلاً: پاور‌فیت"></label>
        <label>دسته‌بندی<select id="aCat">${CATEGORIES.map(c => `<option value="${c.key}">${c.name}</option>`).join('')}</select></label>
        <label>قیمت (تومان)<input required id="aPrice" type="number" min="10000" placeholder="1500000"></label>
        <label>موجودی<input id="aStock" type="number" min="0" value="10"></label>
        <label>آدرس عکس (اختیاری)<input id="aImg" placeholder="https://..."></label>
        <label>توضیحات<textarea id="aDesc" rows="2"></textarea></label>
        <button class="btn btn-primary w-full" type="submit">افزودن محصول</button>
        <button class="btn btn-ghost w-full" type="button" onclick="resetShop()">↺ بازنشانی فروشگاه</button>
      </form>
      <div class="admin-list">
        <h4>📋 محصولات فعلی (${fa(list.length)})</h4>
        ${list.map(p => `<div class="admin-item"><span>${p.name}</span><span class="muted">${money(p.price)}</span><button class="del" onclick="deleteProduct(${p.id})">🗑️</button></div>`).join('')}
      </div>
    </div>`;
  showModal('#adminModal');
  $('#addForm').addEventListener('submit', e => {
    e.preventDefault();
    const np = {
      id: Date.now(), name: $('#aName').value.trim(), brand: $('#aBrand').value.trim(), cat: $('#aCat').value,
      price: +$('#aPrice').value, old: 0, rating: 4.5, reviews: 0, stock: +$('#aStock').value || 0,
      badge: 'جدید', img: $('#aImg').value.trim() || `https://picsum.photos/seed/n${Date.now()}/800/600`, desc: $('#aDesc').value.trim() || 'محصول جدید فروشگاه SPORTSHOP.'
    };
    customProducts.unshift(np); save(); renderProducts(); renderFlash(); openAdmin();
    toast('✅ محصول جدید اضافه شد');
  });
}
function deleteProduct(id) {
  customProducts = customProducts.filter(p => p.id !== id);
  if (SEED_PRODUCTS.find(p => p.id === id)) {
    // حذف از نمایش با ذخیره در custom به‌عنوان حذف‌شده: ساده‌ترین راه، فیلتر در allProducts
    customProducts.push({ id, _deleted: true });
  }
  cart = cart.filter(i => i.id !== id);
  save(); renderProducts(); renderCart(); openAdmin();
  toast('محصول حذف شد');
}
function resetShop() {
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
$('#searchInput').addEventListener('input', e => { filters.search = e.target.value; renderProducts(); });
$('#brandSelect').addEventListener('change', e => { filters.brand = e.target.value; renderProducts(); });
$('#priceSelect').addEventListener('change', e => { filters.price = e.target.value; renderProducts(); });
$('#sortSelect').addEventListener('change', e => { filters.sort = e.target.value; renderProducts(); });
$('#onlyDiscount').addEventListener('change', e => { filters.discount = e.target.checked; renderProducts(); });
$('#onlyAvailable').addEventListener('change', e => { filters.available = e.target.checked; renderProducts(); });
$('#cartBtn').addEventListener('click', openCart);
$('#wishlistBtn').addEventListener('click', () => { $('#wishDrawer').classList.add('open'); $('#overlay').classList.add('show'); });
$('#ordersBtn').addEventListener('click', openOrders);
$('#hamburger').addEventListener('click', () => $('#nav').classList.toggle('open'));
$$('#nav a').forEach(a => a.addEventListener('click', () => $('#nav').classList.remove('open')));
$('#newsForm').addEventListener('submit', e => { e.preventDefault(); toast('🎉 عضویتت ثبت شد! کد تخفیف: SPORT10'); $('#newsEmail').value = ''; });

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
