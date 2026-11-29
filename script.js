/* MOBILE PLANET — storefront backed by Supabase
   ---------------------------------------------------------------------------
   Static site (GitHub Pages). No build step, no framework, no Node server.

   Security model
   • The browser only holds the Supabase *anon* key, which is public by design.
     Every read and write is authorised by Postgres Row Level Security
     (supabase/schema.sql) — never by this file.
   • Orders are created only through place_order(), which prices the cart from
     the products table, checks stock, decrements it and forces the status.
   • Admin screens are gated by profiles.role = 'admin', enforced in the DB.
   • Cart and wishlist stay in localStorage — they are not sensitive.
   --------------------------------------------------------------------------- */
(() => {
  "use strict";

  /* ------------------------- helpers (unchanged) ------------------------- */
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const money = n => "रु. " + Number(n || 0).toLocaleString("en-IN");
  const STORE_PHONE = "9857031754";
  const img = id => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=650&q=80`;
  const escapeHTML = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* Offline fallback: only used if the products table cannot be reached, so the
     storefront never renders an empty page. The database is the real source. */
  const seedFallback = [
    { id: 1, name: "iPhone 15", brand: "Apple", category: "Smartphones", price: 112000, oldPrice: 119000, stock: 8, badge: "POPULAR", image: img("photo-1592899677977-9c10ca588bbd"), desc: "Dynamic Island · 128GB · 5G", specs: ["6.1-inch Super Retina display", "A16 Bionic chip", "128GB storage", "48MP main camera"] },
    { id: 2, name: "Samsung Galaxy S24", brand: "Samsung", category: "Smartphones", price: 104999, oldPrice: 114999, stock: 6, badge: "DEAL", image: img("photo-1610945265064-0e34e5519bbf"), desc: "Galaxy AI · 256GB · 5G", specs: ["Dynamic AMOLED 2X", "Galaxy AI features", "256GB storage", "50MP camera"] },
    { id: 3, name: "POCO X6 Pro 5G", brand: "POCO", category: "Smartphones", price: 42999, oldPrice: 46999, stock: 12, badge: "HOT", image: img("photo-1511707171634-5f897ff02aa9"), desc: "Powerful performance · AMOLED", specs: ["Dimensity 8300-Ultra", "120Hz AMOLED display", "67W fast charging", "Large battery"] },
    { id: 4, name: "Redmi Note 13 Pro", brand: "Xiaomi", category: "Smartphones", price: 34999, oldPrice: 38999, stock: 10, badge: "VALUE", image: img("photo-1598327105666-5b89351aff97"), desc: "200MP camera · 5G · AMOLED", specs: ["200MP main camera", "AMOLED display", "Fast charging", "5G connectivity"] },
    { id: 5, name: "OnePlus Nord CE", brand: "OnePlus", category: "Smartphones", price: 31999, oldPrice: 34999, stock: 5, badge: "", image: img("photo-1605236453806-6ff36851218e"), desc: "Smooth performance · 5G", specs: ["Fluid AMOLED display", "Fast charging", "5G connectivity", "Dual camera system"] },
    { id: 6, name: "Realme Buds Air", brand: "Realme", category: "Audio", price: 4999, oldPrice: 5999, stock: 20, badge: "SALE", image: img("photo-1606220945770-b5b6c2c55bf1"), desc: "Wireless earbuds · Clear sound", specs: ["Active noise cancellation", "Long battery life", "Low-latency mode", "USB-C charging"] },
    { id: 7, name: "Wireless Headphones", brand: "JBL", category: "Audio", price: 7999, oldPrice: 8999, stock: 14, badge: "", image: img("photo-1505740420928-5e560c06d30e"), desc: "Comfort fit · Deep bass", specs: ["Over-ear design", "Wireless Bluetooth", "Built-in microphone", "Comfort ear cushions"] },
    { id: 8, name: "Smart Watch Pro", brand: "Xiaomi", category: "Wearables", price: 6999, oldPrice: 7999, stock: 15, badge: "NEW", image: img("photo-1523275335684-37898b6baf30"), desc: "Fitness tracking · Smart alerts", specs: ["Heart rate tracking", "Activity monitoring", "Smart notifications", "Water resistant design"] },
    { id: 9, name: "Fast Charger 33W", brand: "Xiaomi", category: "Accessories", price: 1499, oldPrice: 1999, stock: 30, badge: "", image: img("photo-1583863788434-e58a36330cf0"), desc: "Fast charging · USB adapter", specs: ["33W fast charging", "USB output", "Compact design", "Over-current protection"] },
    { id: 10, name: "Protective Phone Case", brand: "Universal", category: "Accessories", price: 599, oldPrice: 799, stock: 40, badge: "", image: img("photo-1601593346740-925612772716"), desc: "Everyday protection · Stylish", specs: ["Shock absorbing edges", "Precise cut-outs", "Slim profile", "Scratch resistant"] }
  ];

  const read = (key, fallback) => { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

  /* --------------------------- Supabase client --------------------------- */
  const cfg = window.MP_SUPABASE || {};
  const db = (window.supabase && cfg.url && cfg.anonKey)
    ? window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true } })
    : null;

  /* -------------------------------- state -------------------------------- */
  let products = [];                       // storefront catalogue (active products)
  let adminProducts = [];                  // admin view (includes hidden products)
  let cart = read("mp_cart", []).filter(x => x && x.id);
  let wishlist = read("mp_wishlist", []).map(Number);
  let orders = [];                         // RLS decides: own orders, or all for admins
  let currentUser = null;
  let isAdmin = false;
  let activeFilter = "All", searchTerm = "", sortMode = "featured", toastTimer;
  let pendingCheckout = false;             // reopen checkout after a login

  const saveCart = () => write("mp_cart", cart);
  const saveWish = () => write("mp_wishlist", wishlist);

  /* ------------------------------- helpers ------------------------------- */
  const toast = msg => { const el = $("#toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2800); };
  const productById = id => products.find(p => p.id === Number(id)) || adminProducts.find(p => p.id === Number(id));
  const openModal = html => { $("#modalContent").innerHTML = html; $("#modalBackdrop").classList.add("open"); $("#modalBackdrop").setAttribute("aria-hidden", "false"); };
  const closeModal = () => { $("#modalBackdrop").classList.remove("open"); $("#modalBackdrop").setAttribute("aria-hidden", "true"); };
  const updateCounts = () => { $("#cartCount").textContent = cart.reduce((a, x) => a + x.qty, 0); $("#wishlistCount").textContent = wishlist.length; };
  const mapProduct = r => ({
    id: Number(r.id), name: r.name, brand: r.brand, category: r.category,
    price: Number(r.price), oldPrice: Number(r.old_price), stock: Number(r.stock),
    badge: r.badge || "", image: r.image || "", desc: r.description || "",
    specs: Array.isArray(r.specs) ? r.specs : [], isActive: r.is_active !== false
  });

  /* Turn Postgres/GoTrue errors into shop language. */
  const friendly = err => {
    const m = String((err && (err.message || err.error_description)) || "Something went wrong. Please try again.");
    if (/AUTH_REQUIRED/.test(m)) return "Please sign in to place your order.";
    if (/EMPTY_CART/.test(m)) return "Your cart is empty.";
    if (/INVALID_DETAILS/.test(m)) return "Please fill in all required delivery fields.";
    if (/INSUFFICIENT_STOCK/.test(m)) return m.replace(/^.*INSUFFICIENT_STOCK:\s*/i, "Not enough stock: ");
    if (/PRODUCT_NOT_FOUND/.test(m)) return "An item in your cart is no longer available.";
    if (/INVALID_ITEM/.test(m)) return "Please review the quantities in your cart.";
    if (/Invalid login credentials/i.test(m)) return "Incorrect email or password.";
    if (/Email not confirmed/i.test(m)) return "Please confirm your email address, then sign in.";
    if (/already registered|already been registered|User already exists/i.test(m)) return "This email is already registered. Please sign in.";
    if (/Password should be at least/i.test(m)) return "Password must be at least 6 characters.";
    if (/ROLE_CHANGE_FORBIDDEN/i.test(m)) return "You are not allowed to change roles.";
    if (/row-level security|permission denied/i.test(m)) return "You do not have permission to do that.";
    if (/duplicate key|unique constraint/i.test(m)) return "That record already exists.";
    if (/Invalid API key|JWT/i.test(m)) return "The Supabase connection is not configured correctly.";
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Cannot reach the server. Check your connection and try again.";
    return m;
  };

  /* ------------------------------ data loads ----------------------------- */
  const loadProducts = async () => {
    if (!db) { products = seedFallback.slice(); return; }
    const { data, error } = await db.from("products").select("*").eq("is_active", true).order("created_at", { ascending: true });
    if (error) { products = seedFallback.slice(); toast("Live catalogue unavailable — showing a temporary list."); return; }
    products = (data || []).map(mapProduct);
  };

  const loadAdminProducts = async () => {
    if (!db) return;
    const { data, error } = await db.from("products").select("*").order("created_at", { ascending: true });
    adminProducts = error ? [] : (data || []).map(mapProduct);
  };

  const loadOrders = async () => {
    if (!db || !currentUser) { orders = []; return; }
    const { data, error } = await db
      .from("orders")
      .select("id, order_number, status, total, created_at, customer_name, city, payment_method, order_items(name, qty, unit_price)")
      .order("created_at", { ascending: false });
    if (error) { orders = []; return; }
    orders = (data || []).map(o => ({
      id: o.order_number, uuid: o.id, date: o.created_at, name: o.customer_name,
      city: o.city, payment: o.payment_method, status: o.status, total: Number(o.total),
      items: (o.order_items || []).map(i => ({ name: i.name, qty: i.qty, price: Number(i.unit_price) }))
    }));
  };

  const loadCustomers = async () => {
    if (!db) return [];
    const { data, error } = await db.from("profiles").select("full_name, email, phone, role, created_at").order("created_at", { ascending: false });
    return error ? [] : (data || []);
  };

  /* -------------------------------- auth --------------------------------- */
  const applySession = async session => {
    if (!db || !session) { currentUser = null; isAdmin = false; return; }
    const { data: prof } = await db.from("profiles").select("id, full_name, email, phone, role").eq("id", session.user.id).maybeSingle();
    isAdmin = !!prof && prof.role === "admin";
    currentUser = {
      id: session.user.id,
      email: session.user.email || (prof ? prof.email : "") || "",
      name: (prof && prof.full_name) || (session.user.user_metadata && session.user.user_metadata.full_name) || "",
      phone: (prof && prof.phone) || (session.user.user_metadata && session.user.user_metadata.phone) || ""
    };
  };

  const refreshSession = async () => {
    if (!db) return;
    const { data } = await db.auth.getSession();
    await applySession(data ? data.session : null);
  };

  const signIn = async (email, password) => {
    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error) { toast(friendly(error)); return false; }
    await applySession(data.session);
    return true;
  };

  const signUp = async (name, email, phone, password) => {
    const { data, error } = await db.auth.signUp({
      email, password,
      options: { data: { full_name: name, phone } }
    });
    if (error) { toast(friendly(error)); return false; }
    if (!data.session) {
      openModal(`<h2>Confirm your email</h2><p>We sent a confirmation link to <b>${escapeHTML(email)}</b>. Open it, then sign in to start ordering.</p><button class="btn btn-orange" id="continueShopping">Got it</button>`);
      return false;
    }
    await applySession(data.session);
    return true;
  };

  const signOut = async () => {
    await db.auth.signOut();
    currentUser = null; isAdmin = false; orders = [];
    closeModal();
    toast("You are signed out.");
    renderProducts();
  };

  /* ------------------------------ rendering ------------------------------ */
  const renderProducts = () => {
    let list = products.filter(p => (activeFilter === "All" || p.category === activeFilter) && (!searchTerm || `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(searchTerm)));
    if (sortMode === "low") list.sort((a, b) => a.price - b.price);
    if (sortMode === "high") list.sort((a, b) => b.price - a.price);
    if (sortMode === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    $("#resultCount").textContent = `${list.length} products`;
    $("#productGrid").innerHTML = list.map(p => `<article class="product-card">
      <div class="product-image-wrap"><img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}" loading="lazy" onerror="this.src='https://placehold.co/500x500/f2f2f2/777?text=Mobile+Planet'">
      ${p.badge ? `<span class="product-badge">${escapeHTML(p.badge)}</span>` : ""}
      <button class="wish-toggle ${wishlist.includes(p.id) ? "active" : ""}" data-wish="${p.id}" aria-label="Toggle wishlist">${wishlist.includes(p.id) ? "♥" : "♡"}</button></div>
      <div class="product-info"><span class="product-brand">${escapeHTML(p.brand)}</span><h3>${escapeHTML(p.name)}</h3><p class="product-desc">${escapeHTML(p.desc || "Quality product from MOBILE PLANET")}</p>
      <div class="product-price"><strong>${money(p.price)}</strong>${p.oldPrice > p.price ? `<del>${money(p.oldPrice)}</del>` : ""}</div>
      <div class="product-actions"><button data-details="${p.id}">Details</button><button data-add="${p.id}">Add to cart</button></div></div></article>`).join("");
    $("#emptyState").classList.toggle("hidden", list.length !== 0);
    $("#productGrid").classList.toggle("hidden", list.length === 0);
  };
  const setFilter = f => { activeFilter = f; $$("#filterTabs button").forEach(b => b.classList.toggle("selected", b.dataset.filter === f)); renderProducts(); };

  /* --------------------------- cart & wishlist --------------------------- */
  const addToCart = (id, qty = 1) => {
    const p = productById(id);
    if (!p) return;
    if (p.stock < 1) { toast("This product is currently out of stock."); return; }
    const item = cart.find(x => x.id === p.id);
    if (item) { if (item.qty + qty > p.stock) { toast("Not enough stock available."); return; } item.qty += qty; }
    else cart.push({ id: p.id, qty });
    saveCart(); updateCounts(); toast("Added to your cart.");
  };
  const toggleWish = id => {
    id = Number(id);
    wishlist = wishlist.includes(id) ? wishlist.filter(x => x !== id) : [...wishlist, id];
    saveWish(); updateCounts(); renderProducts();
    toast(wishlist.includes(id) ? "Added to wishlist" : "Removed from wishlist");
  };
  const cartTotal = () => cart.reduce((s, x) => s + ((productById(x.id) || {}).price || 0) * x.qty, 0);

  const showDetails = id => {
    const p = productById(id); if (!p) return;
    openModal(`<h2>${escapeHTML(p.name)}</h2><div class="detail-layout"><img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}"><div><span class="product-brand">${escapeHTML(p.brand)}</span><h3>${money(p.price)}</h3><p>${escapeHTML(p.desc || "")}</p><p><b>Availability:</b> ${p.stock > 0 ? `${p.stock} in stock` : "Out of stock"}</p><h3>Specifications</h3><ul class="spec-list">${(p.specs || []).map(x => `<li>${escapeHTML(x)}</li>`).join("")}</ul><button class="btn btn-orange" data-add="${p.id}">Add to cart →</button></div></div>`);
  };

  const showCart = () => {
    const rows = cart.map(x => {
      const p = productById(x.id); if (!p) return "";
      return `<div class="cart-row"><img src="${escapeHTML(p.image)}" alt=""><div><strong>${escapeHTML(p.name)}</strong><small>${money(p.price)} each</small><div class="qty-control"><button data-qty="${p.id}" data-delta="-1">−</button><span>${x.qty}</span><button data-qty="${p.id}" data-delta="1">+</button></div></div><div><strong>${money(p.price * x.qty)}</strong><button class="remove" data-remove="${p.id}">Remove</button></div></div>`;
    }).join("");
    openModal(`<h2>Your shopping cart</h2>${rows || "<p>Your cart is empty. Explore our products and add something you love.</p>"}${rows ? `<div class="cart-total"><span>Subtotal</span><span>${money(cartTotal())}</span></div><p>Delivery charges, if any, will be confirmed during order processing.</p><button class="btn btn-orange" id="checkoutBtn" style="width:100%">Proceed to checkout →</button>` : "<a href='#products' class='btn btn-dark' id='continueShopping'>Continue shopping</a>"}`);
  };

  const showWishlist = () => {
    const items = wishlist.map(id => productById(id)).filter(Boolean);
    openModal(`<h2>Your wishlist</h2>${items.length ? items.map(p => `<div class="cart-row"><img src="${escapeHTML(p.image)}" alt=""><div><strong>${escapeHTML(p.name)}</strong><small>${money(p.price)}</small></div><button class="btn btn-dark" data-add="${p.id}">Add</button></div>`).join("") : "<p>Your wishlist is empty. Tap the heart on a product to save it here.</p>"}`);
  };

  /* -------------------------------- account ------------------------------ */
  const loginFormHTML = (notice = "") => `<h2 id="modalTitle">Welcome back</h2>${notice ? `<p class="muted">${escapeHTML(notice)}</p>` : "<p>Sign in to view your orders and account details.</p>"}
    <form id="loginForm"><div class="field"><label>Email address</label><input name="email" type="email" required></div><div class="field"><label>Password</label><input name="password" type="password" required minlength="6"></div><button class="btn btn-orange" type="submit">Sign in</button></form>
    <div class="modal-switch">New to MOBILE PLANET? <button id="showRegister">Create an account</button></div>`;

  const showAccount = () => {
    if (!db) { openModal(`<h2>Account</h2><p>The store backend is not configured yet.</p>`); return; }
    if (!currentUser) { openModal(loginFormHTML()); return; }
    openModal(`<h2>Hello, ${escapeHTML(currentUser.name || "there")}</h2>
      <p>Signed in as ${escapeHTML(currentUser.email)}</p>
      <form id="profileForm"><div class="form-grid">
        <div class="field"><label>Full name</label><input name="name" value="${escapeHTML(currentUser.name)}" required></div>
        <div class="field"><label>Phone number</label><input name="phone" value="${escapeHTML(currentUser.phone)}"></div>
      </div><button class="btn btn-dark" type="submit">Save profile</button></form>
      <div style="margin-top:16px"><button class="btn btn-dark" id="myOrdersBtn">My orders</button> <button class="btn btn-orange" id="logoutBtn">Log out</button>${isAdmin ? ` <button class="btn btn-dark" id="adminFromAccount">Admin panel</button>` : ""}</div>`);
  };

  const showRegister = () => openModal(`<h2>Create your account</h2>
    <form id="registerForm"><div class="field"><label>Full name</label><input name="name" required></div><div class="field"><label>Email address</label><input name="email" type="email" required></div><div class="field"><label>Phone number</label><input name="phone" required></div><div class="field"><label>Password</label><input name="password" type="password" minlength="6" required></div><button class="btn btn-orange" type="submit">Create account</button></form>
    <div class="modal-switch">Already registered? <button id="showLogin">Sign in</button></div>`);

  /* -------------------------------- orders ------------------------------- */
  const showOrders = async () => {
    if (!db) return;
    if (!currentUser) { pendingCheckout = false; openModal(loginFormHTML("Sign in to see your order history.")); return; }
    openModal(`<h2>Order history & tracking</h2><p class="muted">Loading your orders…</p>`);
    await loadOrders();
    const rows = orders.length ? orders.map(o => `<div class="cart-row"><div class="category-symbol">▣</div><div><strong>${escapeHTML(o.id)}</strong><small>${new Date(o.date).toLocaleString()} · ${o.items.reduce((n, i) => n + i.qty, 0)} item(s)</small><small>Status: <b>${escapeHTML(o.status)}</b></small></div><strong>${money(o.total)}</strong></div>`).join("") : "<p>No orders found for this account yet.</p>";
    openModal(`<h2>Order history & tracking</h2>${rows}<div class="field" style="margin-top:18px"><label>Track an order by order ID</label><input id="trackOrderId" placeholder="e.g. MP202611290001"></div><button class="btn btn-dark" id="trackOrderBtn">Track order</button><div id="trackingResult"></div>`);
  };

  const checkout = () => {
    if (!cart.length) { toast("Your cart is empty."); return; }
    if (!db) { toast("The store backend is not configured yet."); return; }
    if (!currentUser) { pendingCheckout = true; openModal(loginFormHTML("Please sign in to place your order.")); return; }
    openModal(`<h2>Checkout</h2><form id="checkoutForm"><div class="form-grid">
      <div class="field"><label>Full name *</label><input name="name" value="${escapeHTML(currentUser.name)}" required></div>
      <div class="field"><label>Phone number *</label><input name="phone" value="${escapeHTML(currentUser.phone)}" required></div>
      <div class="field"><label>Email</label><input name="email" type="email" value="${escapeHTML(currentUser.email)}"></div>
      <div class="field"><label>Province / City *</label><input name="city" placeholder="e.g. Butwal, Rupandehi" required></div>
      <div class="field full"><label>Full delivery address *</label><textarea name="address" required placeholder="Street, ward number, landmark..."></textarea></div>
      <div class="field"><label>Payment method *</label><select name="payment"><option>Cash on Delivery</option><option>eSewa</option><option>Khalti</option><option>Bank Transfer</option></select></div>
      <div class="field"><label>Order note (optional)</label><input name="note" placeholder="Any delivery instructions"></div>
    </div><div class="cart-total"><span>Order total</span><span>${money(cartTotal())}</span></div><p>Prices and stock are confirmed by the server when you place the order.</p><button class="btn btn-orange" type="submit" id="placeOrderBtn">Place order →</button></form>`);
  };

  const placeOrder = async data => {
    const btn = $("#placeOrderBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Placing order…"; }
    const items = cart.map(x => ({ id: x.id, qty: x.qty }));
    const { data: result, error } = await db.rpc("place_order", {
      p_items: items,
      p_customer: { name: data.name, phone: data.phone, email: data.email || "", city: data.city, address: data.address, payment: data.payment, note: data.note || "" }
    });
    if (error) {
      if (btn) { btn.disabled = false; btn.textContent = "Place order →"; }
      toast(friendly(error));
      return;
    }
    const order = { id: result.order_number, total: Number(result.total), payment: data.payment, status: result.status };
    cart = []; saveCart(); updateCounts();
    openModal(`<div style="text-align:center;padding:20px 0"><div class="category-symbol" style="margin:0 auto 18px">✓</div><h2>Thank you for your order!</h2><p>Your order has been placed successfully.</p><h3>${escapeHTML(order.id)}</h3><p>Order total: <b>${money(order.total)}</b><br>Payment: ${escapeHTML(order.payment)}<br>Status: ${escapeHTML(order.status)}</p><p>You can follow this order from <b>My orders</b>.</p><button class="btn btn-orange" id="doneOrder">Continue shopping</button></div>`);
    await loadProducts();
    renderProducts();
  };

  /* --------------------------------- admin -------------------------------- */
  const adminLogin = () => {
    if (!db) { openModal(`<h2>Admin access</h2><p>The store backend is not configured yet.</p>`); return; }
    if (isAdmin) { adminDashboard(); return; }
    if (currentUser) {
      openModal(`<h2>Admin access</h2><p>This account (${escapeHTML(currentUser.email)}) does not have administrator rights.</p><button class="btn btn-dark" id="logoutBtn">Log out</button>`);
      return;
    }
    openModal(`<h2>Admin access</h2><p>Sign in with an administrator account.</p>
      <form id="adminLoginForm"><div class="field"><label>Email address</label><input name="email" type="email" required></div><div class="field"><label>Password</label><input name="password" type="password" required minlength="6"></div><button class="btn btn-orange">Open dashboard</button></form>
      <p class="muted">Admin rights are granted in the database, not from this page.</p>`);
  };

  const adminDashboard = async (tab = "overview") => {
    if (!isAdmin) { adminLogin(); return; }
    openModal(`<h2>MOBILE PLANET Admin</h2><p class="muted">Loading…</p>`);
    await Promise.all([loadAdminProducts(), loadOrders(), loadCustomers().then(c => { adminDashboard.customers = c; })]);
    const customers = adminDashboard.customers || [];
    const sales = orders.reduce((s, o) => s + o.total, 0);

    const content =
      tab === "overview" ? `<div class="admin-stats"><div class="stat-card"><small>Total products</small><strong>${adminProducts.length}</strong></div><div class="stat-card"><small>Total orders</small><strong>${orders.length}</strong></div><div class="stat-card"><small>Recorded sales</small><strong>${money(sales)}</strong></div></div><h3>Recent orders</h3>${adminOrderTable(false)}` :
      tab === "products" ? `<h3>Product management</h3><form id="adminProductForm" class="admin-product-form"><input type="hidden" name="id"><div class="form-grid"><div class="field"><label>Product name</label><input name="name" required></div><div class="field"><label>Brand</label><input name="brand" required></div><div class="field"><label>Category</label><select name="category"><option>Smartphones</option><option>Accessories</option><option>Audio</option><option>Wearables</option></select></div><div class="field"><label>Price (NPR)</label><input name="price" type="number" min="0" required></div><div class="field"><label>Old price</label><input name="oldPrice" type="number" min="0"></div><div class="field"><label>Stock</label><input name="stock" type="number" min="0" required></div><div class="field full"><label>Image URL (or upload an image below)</label><input name="image" placeholder="https://..."></div><div class="field full"><label>Upload image</label><input name="file" type="file" accept="image/*"></div><div class="field full"><label>Short description</label><input name="desc"></div><div class="field full"><label>Specifications (one per line)</label><textarea name="specs"></textarea></div></div><button class="btn btn-orange">Save product</button><button type="reset" class="btn btn-dark" id="resetProductForm">Clear</button></form>${adminProductTable()}` :
      tab === "orders" ? `<h3>Customer orders</h3>${adminOrderTable(true)}` :
      tab === "customers" ? `<h3>Registered customers</h3><div class="admin-table-wrap"><table class="admin-table"><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th></tr>${customers.map(c => `<tr><td>${escapeHTML(c.full_name || "—")}</td><td>${escapeHTML(c.email || "—")}</td><td>${escapeHTML(c.phone || "—")}</td><td>${escapeHTML(c.role)}</td></tr>`).join("") || "<tr><td colspan='4'>No registered customers yet.</td></tr>"}</table></div>` :
      `<h3>Sales report</h3><div class="admin-stats"><div class="stat-card"><small>Gross sales</small><strong>${money(sales)}</strong></div><div class="stat-card"><small>Orders</small><strong>${orders.length}</strong></div><div class="stat-card"><small>Average order</small><strong>${money(orders.length ? sales / orders.length : 0)}</strong></div></div><p>Figures are calculated from the orders table in Supabase.</p>`;

    openModal(`<h2>MOBILE PLANET Admin</h2><div class="admin-shell"><aside class="admin-side">${["overview", "products", "orders", "customers", "reports"].map(t => `<button data-admin-tab="${t}" class="${tab === t ? "active" : ""}">${t[0].toUpperCase() + t.slice(1)}</button>`).join("")}<button id="adminExit">Close admin</button></aside><div class="admin-main">${content}</div></div>`);
  };

  const adminProductTable = () => `<div class="admin-table-wrap"><table class="admin-table"><tr><th>Product</th><th>Price</th><th>Stock</th><th>Visible</th><th>Actions</th></tr>${adminProducts.map(p => `<tr><td>${escapeHTML(p.name)}</td><td>${money(p.price)}</td><td>${p.stock}</td><td>${p.isActive ? "Yes" : "No"}</td><td><button data-edit-product="${p.id}">Edit</button><button data-delete-product="${p.id}">Delete</button></td></tr>`).join("") || "<tr><td colspan='5'>No products yet.</td></tr>"}</table></div>`;

  const adminOrderTable = (full = false) => `<div class="admin-table-wrap"><table class="admin-table"><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th>${full ? "<th>Update</th>" : ""}</tr>${orders.map(o => `<tr><td>${escapeHTML(o.id)}</td><td>${escapeHTML(o.name)}</td><td>${money(o.total)}</td><td>${escapeHTML(o.status)}</td>${full ? `<td><select data-order-status="${o.uuid}">${["Order received", "Confirmed", "Packed", "Shipped", "Out for delivery", "Delivered", "Cancelled"].map(s => `<option ${s === o.status ? "selected" : ""}>${s}</option>`).join("")}</select></td>` : ""}</tr>`).join("") || `<tr><td colspan="${full ? 5 : 4}">No orders yet.</td></tr>`}</table></div>`;

  const editProduct = id => {
    const p = productById(id); if (!p) return;
    const f = $("#adminProductForm"); if (!f) return;
    ["id", "name", "brand", "category", "price", "oldPrice", "stock", "image", "desc"].forEach(k => { if (f.elements[k]) f.elements[k].value = p[k] ?? ""; });
    f.elements.specs.value = (p.specs || []).join("\n");
    f.scrollIntoView({ behavior: "smooth" });
  };

  const saveProduct = async form => {
    if (!isAdmin) { toast("Administrator access required."); return; }
    const d = new FormData(form);
    let image = String(d.get("image") || "").trim();
    const file = d.get("file");
    if (file && file.size) {
      if (file.size > 2 * 1024 * 1024) { toast("Please choose an image under 2 MB."); return; }
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const path = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await db.storage.from("product-images").upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type || "image/jpeg" });
      if (upErr) { toast("Image upload failed: " + friendly(upErr)); return; }
      const { data: pub } = db.storage.from("product-images").getPublicUrl(path);
      image = (pub && pub.publicUrl) || image;
    }
    const payload = {
      name: String(d.get("name") || "").trim(),
      brand: String(d.get("brand") || "").trim(),
      category: d.get("category"),
      price: Number(d.get("price")) || 0,
      old_price: Number(d.get("oldPrice")) || 0,
      stock: Number(d.get("stock")) || 0,
      image: image || "https://placehold.co/500x500?text=Mobile+Planet",
      description: String(d.get("desc") || ""),
      specs: String(d.get("specs") || "").split("\n").map(s => s.trim()).filter(Boolean)
    };
    const id = Number(d.get("id"));
    const { error } = id
      ? await db.from("products").update(payload).eq("id", id)
      : await db.from("products").insert(payload);
    if (error) { toast(friendly(error)); return; }
    toast(id ? "Product updated." : "Product added.");
    await loadProducts();
    await adminDashboard("products");
    renderProducts();
  };

  const deleteProduct = async id => {
    if (!isAdmin) { toast("Administrator access required."); return; }
    if (!confirm("Remove this product from the store?")) return;
    const { error } = await db.from("products").update({ is_active: false }).eq("id", Number(id));
    if (error) { toast(friendly(error)); return; }
    cart = cart.filter(x => x.id !== Number(id));
    wishlist = wishlist.filter(x => x !== Number(id));
    saveCart(); saveWish(); updateCounts();
    toast("Product removed from the store.");
    await loadProducts();
    await adminDashboard("products");
    renderProducts();
  };

  const updateOrderStatus = async (uuid, status) => {
    const { error } = await db.from("orders").update({ status }).eq("id", uuid);
    if (error) { toast(friendly(error)); return; }
    toast("Order status updated.");
  };

  const updateProfile = async form => {
    const d = new FormData(form);
    const { error } = await db.from("profiles").update({ full_name: String(d.get("name") || "").trim(), phone: String(d.get("phone") || "").trim() }).eq("id", currentUser.id);
    if (error) { toast(friendly(error)); return; }
    currentUser.name = String(d.get("name") || "").trim();
    currentUser.phone = String(d.get("phone") || "").trim();
    toast("Profile saved.");
    showAccount();
  };

  /* --------------------------- delegated events --------------------------- */
  document.addEventListener("click", async e => {
    const t = e.target.closest("button,a"); if (!t) return;
    if (t.dataset.filter) setFilter(t.dataset.filter);
    if (t.dataset.category) { setFilter(t.dataset.category); location.hash = "#products"; }
    if (t.dataset.brand) { searchTerm = t.dataset.brand.toLowerCase(); $("#searchInput").value = t.dataset.brand; renderProducts(); location.hash = "#products"; }
    if (t.dataset.add) { addToCart(t.dataset.add); if ($("#modalBackdrop").classList.contains("open") && $("#modalContent").querySelector(".detail-layout")) closeModal(); }
    if (t.dataset.details) showDetails(t.dataset.details);
    if (t.dataset.wish) toggleWish(t.dataset.wish);
    if (t.dataset.qty) {
      const x = cart.find(c => c.id === Number(t.dataset.qty));
      if (x) {
        const p = productById(x.id);
        x.qty += Number(t.dataset.delta);
        if (x.qty < 1) cart = cart.filter(z => z.id !== x.id);
        else if (p && x.qty > p.stock) { x.qty = p.stock; toast("Stock limit reached."); }
        saveCart(); updateCounts(); showCart();
      }
    }
    if (t.dataset.remove) { cart = cart.filter(x => x.id !== Number(t.dataset.remove)); saveCart(); updateCounts(); showCart(); }
    if (t.id === "cartBtn") showCart();
    if (t.id === "wishlistBtn") showWishlist();
    if (t.id === "accountBtn" || t.id === "footerAccount") showAccount();
    if (t.id === "adminOpen") adminLogin();
    if (t.id === "adminFromAccount") adminDashboard();
    if (t.id === "modalClose") closeModal();
    if (t.id === "showRegister") showRegister();
    if (t.id === "showLogin") showAccount();
    if (t.id === "checkoutBtn") checkout();
    if (t.id === "continueShopping") closeModal();
    if (t.id === "myOrdersBtn") await showOrders();
    if (t.id === "logoutBtn") await signOut();
    if (t.id === "doneOrder") { closeModal(); renderProducts(); }
    if (t.id === "footerOrders") await showOrders();
    if (t.id === "trackOrderBtn") {
      const id = ($("#trackOrderId").value || "").trim().toLowerCase();
      const o = orders.find(x => x.id.toLowerCase() === id);
      $("#trackingResult").innerHTML = o ? `<p><b>${escapeHTML(o.id)}</b><br>Current status: <b>${escapeHTML(o.status)}</b><br>${escapeHTML(o.city)}</p>` : "<p>No matching order found in your account.</p>";
    }
    if (t.dataset.adminTab) await adminDashboard(t.dataset.adminTab);
    if (t.id === "adminExit") closeModal();
    if (t.dataset.editProduct) editProduct(t.dataset.editProduct);
    if (t.dataset.deleteProduct) await deleteProduct(t.dataset.deleteProduct);
  });

  document.addEventListener("change", async e => {
    if (e.target.id === "sortSelect") { sortMode = e.target.value; renderProducts(); }
    if (e.target.dataset.orderStatus) await updateOrderStatus(e.target.dataset.orderStatus, e.target.value);
  });

  document.addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target;
    if (f.id === "searchForm") { searchTerm = $("#searchInput").value.trim().toLowerCase(); renderProducts(); location.hash = "#products"; }
    if (f.id === "loginForm") {
      const d = new FormData(f);
      const ok = await signIn(String(d.get("email") || "").trim(), String(d.get("password") || ""));
      if (!ok) return;
      closeModal(); toast("Welcome back!");
      if (pendingCheckout) { pendingCheckout = false; checkout(); }
      else renderProducts();
    }
    if (f.id === "registerForm") {
      const d = new FormData(f);
      const ok = await signUp(String(d.get("name") || "").trim(), String(d.get("email") || "").trim(), String(d.get("phone") || "").trim(), String(d.get("password") || ""));
      if (!ok) return;
      closeModal(); toast("Account created. Welcome!");
      if (pendingCheckout) { pendingCheckout = false; checkout(); }
      else renderProducts();
    }
    if (f.id === "checkoutForm") {
      const d = Object.fromEntries(new FormData(f).entries());
      await placeOrder(d);
    }
    if (f.id === "adminLoginForm") {
      const d = new FormData(f);
      const ok = await signIn(String(d.get("email") || "").trim(), String(d.get("password") || ""));
      if (!ok) return;
      if (isAdmin) { await adminDashboard(); toast("Administrator signed in."); }
      else { openModal(`<h2>Admin access</h2><p>This account does not have administrator rights.</p><button class="btn btn-dark" id="logoutBtn">Log out</button>`); }
    }
    if (f.id === "profileForm") await updateProfile(f);
    if (f.id === "adminProductForm") await saveProduct(f);
    if (f.id === "newsletterForm") { toast("Thanks! Newsletter signup is a frontend demo."); f.reset(); }
  });

  $("#modalBackdrop").addEventListener("click", e => { if (e.target.id === "modalBackdrop") closeModal(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
  $("#clearFilters").addEventListener("click", () => { searchTerm = ""; $("#searchInput").value = ""; setFilter("All"); });
  $("#menuToggle").addEventListener("click", () => $("#navInner").parentElement.classList.toggle("open"));
  $("#year").textContent = new Date().getFullYear();

  /* --------------------------------- boot -------------------------------- */
  const init = async () => {
    updateCounts();
    renderProducts();
    if (!db) { toast("Supabase is not configured — check supabase-config.js."); return; }
    await refreshSession();
    await loadProducts();
    if (currentUser) await loadOrders();
    renderProducts();
    db.auth.onAuthStateChange(async (_event, session) => {
      await applySession(session);
      updateCounts();
    });
  };
  init();
})();
