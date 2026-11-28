/* MOBILE PLANET — frontend demo store
   Demo data, cart, wishlist, customer session and orders use localStorage.
   Do not use this file as a secure production backend. */
(() => {
  "use strict";
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const money = n => "रु. " + Number(n || 0).toLocaleString("en-IN");
  const STORE_PHONE = "9857031754";
  const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=650&q=80`;
  const seedProducts = [
    {id:1,name:"iPhone 15",brand:"Apple",category:"Smartphones",price:112000,oldPrice:119000,stock:8,badge:"POPULAR",image:img("photo-1592899677977-9c10ca588bbd"),desc:"Dynamic Island · 128GB · 5G",specs:["6.1-inch Super Retina display","A16 Bionic chip","128GB storage","48MP main camera"]},
    {id:2,name:"Samsung Galaxy S24",brand:"Samsung",category:"Smartphones",price:104999,oldPrice:114999,stock:6,badge:"DEAL",image:img("photo-1610945265064-0e34e5519bbf"),desc:"Galaxy AI · 256GB · 5G",specs:["Dynamic AMOLED 2X","Galaxy AI features","256GB storage","50MP camera"]},
    {id:3,name:"POCO X6 Pro 5G",brand:"POCO",category:"Smartphones",price:42999,oldPrice:46999,stock:12,badge:"HOT",image:img("photo-1511707171634-5f897ff02aa9"),desc:"Powerful performance · AMOLED",specs:["Dimensity 8300-Ultra","120Hz AMOLED display","67W fast charging","Large battery"]},
    {id:4,name:"Redmi Note 13 Pro",brand:"Xiaomi",category:"Smartphones",price:34999,oldPrice:38999,stock:10,badge:"VALUE",image:img("photo-1598327105666-5b89351aff97"),desc:"200MP camera · 5G · AMOLED",specs:["200MP main camera","AMOLED display","Fast charging","5G connectivity"]},
    {id:5,name:"OnePlus Nord CE",brand:"OnePlus",category:"Smartphones",price:31999,oldPrice:34999,stock:5,badge:"",image:img("photo-1605236453806-6ff36851218e"),desc:"Smooth performance · 5G",specs:["Fluid AMOLED display","Fast charging","5G connectivity","Dual camera system"]},
    {id:6,name:"Realme Buds Air",brand:"Realme",category:"Audio",price:4999,oldPrice:5999,stock:20,badge:"SALE",image:img("photo-1606220945770-b5b6c2c55bf1"),desc:"Wireless earbuds · Clear sound",specs:["Active noise cancellation","Long battery life","Low-latency mode","USB-C charging"]},
    {id:7,name:"Wireless Headphones",brand:"JBL",category:"Audio",price:7999,oldPrice:8999,stock:14,badge:"",image:img("photo-1505740420928-5e560c06d30e"),desc:"Comfort fit · Deep bass",specs:["Over-ear design","Wireless Bluetooth","Built-in microphone","Comfort ear cushions"]},
    {id:8,name:"Smart Watch Pro",brand:"Xiaomi",category:"Wearables",price:6999,oldPrice:7999,stock:15,badge:"NEW",image:img("photo-1523275335684-37898b6baf30"),desc:"Fitness tracking · Smart alerts",specs:["Heart rate tracking","Activity monitoring","Smart notifications","Water resistant design"]},
    {id:9,name:"Fast Charger 33W",brand:"Xiaomi",category:"Accessories",price:1499,oldPrice:1999,stock:30,badge:"",image:img("photo-1583863788434-e58a36330cf0"),desc:"Fast charging · USB adapter",specs:["33W fast charging","USB output","Compact design","Over-current protection"]},
    {id:10,name:"Protective Phone Case",brand:"Universal",category:"Accessories",price:599,oldPrice:799,stock:40,badge:"",image:img("photo-1601593346740-925612772716"),desc:"Everyday protection · Stylish",specs:["Shock absorbing edges","Precise cut-outs","Slim profile","Scratch resistant"]}
  ];
  // Repair a deliberately invalid external image fallback in seed data.
  seedProducts[6].image = img("photo-1505740420928-5e560c06d30e");
  const read = (key, fallback) => { try { const v=localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  let products = read("mp_products", seedProducts);
  if (!Array.isArray(products) || !products.length) products = seedProducts;
  let cart = read("mp_cart", []);
  let wishlist = read("mp_wishlist", []);
  let orders = read("mp_orders", []);
  let customers = read("mp_customers", []);
  let currentUser = read("mp_user", null);
  let activeFilter = "All", searchTerm = "", sortMode = "featured", toastTimer;
  const save = () => { write("mp_products",products); write("mp_cart",cart); write("mp_wishlist",wishlist); write("mp_orders",orders); write("mp_customers",customers); write("mp_user",currentUser); };
  const toast = msg => { const el=$("#toast"); el.textContent=msg; el.classList.add("show"); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove("show"),2400); };
  const productById = id => products.find(p=>p.id===Number(id));
  const openModal = html => { $("#modalContent").innerHTML=html; $("#modalBackdrop").classList.add("open"); $("#modalBackdrop").setAttribute("aria-hidden","false"); };
  const closeModal = () => { $("#modalBackdrop").classList.remove("open"); $("#modalBackdrop").setAttribute("aria-hidden","true"); };
  const escapeHTML = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const updateCounts = () => { $("#cartCount").textContent=cart.reduce((a,x)=>a+x.qty,0); $("#wishlistCount").textContent=wishlist.length; };
  const renderProducts = () => {
    let list=products.filter(p=>(activeFilter==="All"||p.category===activeFilter) && (!searchTerm||`${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(searchTerm)));
    if(sortMode==="low") list.sort((a,b)=>a.price-b.price);
    if(sortMode==="high") list.sort((a,b)=>b.price-a.price);
    if(sortMode==="name") list.sort((a,b)=>a.name.localeCompare(b.name));
    $("#resultCount").textContent=`${list.length} products`;
    $("#productGrid").innerHTML=list.map(p=>`<article class="product-card">
      <div class="product-image-wrap"><img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}" loading="lazy" onerror="this.src='https://placehold.co/500x500/f2f2f2/777?text=Mobile+Planet'">
      ${p.badge?`<span class="product-badge">${escapeHTML(p.badge)}</span>`:""}
      <button class="wish-toggle ${wishlist.includes(p.id)?"active":""}" data-wish="${p.id}" aria-label="Toggle wishlist">${wishlist.includes(p.id)?"♥":"♡"}</button></div>
      <div class="product-info"><span class="product-brand">${escapeHTML(p.brand)}</span><h3>${escapeHTML(p.name)}</h3><p class="product-desc">${escapeHTML(p.desc||"Quality product from MOBILE PLANET")}</p>
      <div class="product-price"><strong>${money(p.price)}</strong>${p.oldPrice>p.price?`<del>${money(p.oldPrice)}</del>`:""}</div>
      <div class="product-actions"><button data-details="${p.id}">Details</button><button data-add="${p.id}">Add to cart</button></div></div></article>`).join("");
    $("#emptyState").classList.toggle("hidden",list.length!==0);
    $("#productGrid").classList.toggle("hidden",list.length===0);
  };
  const setFilter = f => {activeFilter=f; $$("#filterTabs button").forEach(b=>b.classList.toggle("selected",b.dataset.filter===f)); renderProducts();};
  const addToCart = (id,qty=1) => {const p=productById(id);if(!p)return;if(p.stock<1){toast("This product is currently out of stock.");return;}const item=cart.find(x=>x.id===p.id);if(item){if(item.qty+qty>p.stock){toast("Not enough stock available.");return;}item.qty+=qty;}else cart.push({id:p.id,qty});save();updateCounts();toast("Added to your cart.");};
  const toggleWish = id => {id=Number(id);wishlist=wishlist.includes(id)?wishlist.filter(x=>x!==id):[...wishlist,id];save();updateCounts();renderProducts();toast(wishlist.includes(id)?"Added to wishlist":"Removed from wishlist");};
  const showDetails = id => {const p=productById(id);if(!p)return;openModal(`<h2>${escapeHTML(p.name)}</h2><div class="detail-layout"><img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}"><div><span class="product-brand">${escapeHTML(p.brand)}</span><h3>${money(p.price)}</h3><p>${escapeHTML(p.desc||"")}</p><p><b>Availability:</b> ${p.stock>0?`${p.stock} in stock`:"Out of stock"}</p><h3>Specifications</h3><ul class="spec-list">${(p.specs||[]).map(x=>`<li>${escapeHTML(x)}</li>`).join("")}</ul><button class="btn btn-orange" data-add="${p.id}">Add to cart →</button></div></div>`);};
  const cartTotal = () => cart.reduce((s,x)=>s+(productById(x.id)?.price||0)*x.qty,0);
  const showCart = () => {
    const rows=cart.map(x=>{const p=productById(x.id);if(!p)return "";return `<div class="cart-row"><img src="${escapeHTML(p.image)}" alt=""><div><strong>${escapeHTML(p.name)}</strong><small>${money(p.price)} each</small><div class="qty-control"><button data-qty="${p.id}" data-delta="-1">−</button><span>${x.qty}</span><button data-qty="${p.id}" data-delta="1">+</button></div></div><div><strong>${money(p.price*x.qty)}</strong><button class="remove" data-remove="${p.id}">Remove</button></div></div>`;}).join("");
    openModal(`<h2>Your shopping cart</h2>${rows||"<p>Your cart is empty. Explore our products and add something you love.</p>"}${rows?`<div class="cart-total"><span>Subtotal</span><span>${money(cartTotal())}</span></div><p>Delivery charges, if any, will be confirmed during order processing.</p><button class="btn btn-orange" id="checkoutBtn" style="width:100%">Proceed to checkout →</button>`:"<a href='#products' class='btn btn-dark' id='continueShopping'>Continue shopping</a>"}`);
  };
  const showWishlist = () => {const items=wishlist.map(id=>productById(id)).filter(Boolean);openModal(`<h2>Your wishlist</h2>${items.length?items.map(p=>`<div class="cart-row"><img src="${escapeHTML(p.image)}" alt=""><div><strong>${escapeHTML(p.name)}</strong><small>${money(p.price)}</small></div><button class="btn btn-dark" data-add="${p.id}">Add</button></div>`).join(""):"<p>Your wishlist is empty. Tap the heart on a product to save it here.</p>"}`);};
  const showAccount = () => {if(currentUser){openModal(`<h2>Hello, ${escapeHTML(currentUser.name)}</h2><p>Signed in as ${escapeHTML(currentUser.email)}</p><button class="btn btn-dark" id="myOrdersBtn">My orders</button> <button class="btn btn-orange" id="logoutBtn">Log out</button>`);return;}openModal(`<h2 id="modalTitle">Welcome back</h2><p>Sign in to view your orders and account details.</p><form id="loginForm"><div class="field"><label>Email address</label><input name="email" type="email" required></div><div class="field"><label>Password</label><input name="password" type="password" required minlength="4"></div><button class="btn btn-orange" type="submit">Sign in</button></form><div class="modal-switch">New to MOBILE PLANET? <button id="showRegister">Create an account</button></div><p class="muted">Demo only: credentials are stored locally in this browser, not securely.</p>`);};
  const showRegister = () => openModal(`<h2>Create your account</h2><form id="registerForm"><div class="field"><label>Full name</label><input name="name" required></div><div class="field"><label>Email address</label><input name="email" type="email" required></div><div class="field"><label>Phone number</label><input name="phone" required></div><div class="field"><label>Password</label><input name="password" type="password" minlength="4" required></div><button class="btn btn-orange" type="submit">Create account</button></form><div class="modal-switch">Already registered? <button id="showLogin">Sign in</button></div>`);
  const checkout = () => {
    if(!cart.length){toast("Your cart is empty.");return;}
    openModal(`<h2>Checkout</h2><form id="checkoutForm"><div class="form-grid">
      <div class="field"><label>Full name *</label><input name="name" value="${escapeHTML(currentUser?.name||"")}" required></div>
      <div class="field"><label>Phone number *</label><input name="phone" value="${escapeHTML(currentUser?.phone||"")}" required></div>
      <div class="field"><label>Email</label><input name="email" type="email" value="${escapeHTML(currentUser?.email||"")}"></div>
      <div class="field"><label>Province / City *</label><input name="city" placeholder="e.g. Butwal, Rupandehi" required></div>
      <div class="field full"><label>Full delivery address *</label><textarea name="address" required placeholder="Street, ward number, landmark..."></textarea></div>
      <div class="field"><label>Payment method *</label><select name="payment"><option>Cash on Delivery</option><option>eSewa</option><option>Khalti</option><option>Bank Transfer</option></select></div>
      <div class="field"><label>Order note (optional)</label><input name="note" placeholder="Any delivery instructions"></div>
    </div><div class="cart-total"><span>Order total</span><span>${money(cartTotal())}</span></div><p>Payment gateways are demo selections only. No payment will be charged.</p><button class="btn btn-orange" type="submit">Place demo order →</button></form>`);
  };
  const showOrders = () => {const mine=orders.filter(o=>!currentUser||o.email===currentUser.email);openModal(`<h2>Order history & tracking</h2>${mine.length?mine.map(o=>`<div class="cart-row"><div class="category-symbol">▣</div><div><strong>${escapeHTML(o.id)}</strong><small>${new Date(o.date).toLocaleString()} · ${o.items.length} item(s)</small><small>Status: <b>${escapeHTML(o.status)}</b></small></div><strong>${money(o.total)}</strong></div>`).join(""):"<p>No orders found for this account yet.</p>"}<div class="field" style="margin-top:18px"><label>Track an order by order ID</label><input id="trackOrderId" placeholder="e.g. MP123456"></div><button class="btn btn-dark" id="trackOrderBtn">Track order</button><div id="trackingResult"></div>`);};
  const placeOrder = data => {
    const order={id:"MP"+Date.now().toString().slice(-8),date:new Date().toISOString(),name:data.name,phone:data.phone,email:data.email||"",city:data.city,address:data.address,payment:data.payment,note:data.note,items:cart.map(x=>({id:x.id,qty:x.qty,name:productById(x.id)?.name,price:productById(x.id)?.price})),total:cartTotal(),status:"Order received"};
    orders.unshift(order);cart.forEach(x=>{const p=productById(x.id);if(p)p.stock=Math.max(0,p.stock-x.qty);});cart=[];save();updateCounts();openModal(`<div style="text-align:center;padding:20px 0"><div class="category-symbol" style="margin:0 auto 18px">✓</div><h2>Thank you for your order!</h2><p>Your demo order has been created successfully.</p><h3>${order.id}</h3><p>Order total: <b>${money(order.total)}</b><br>Payment: ${escapeHTML(order.payment)}<br>Status: ${order.status}</p><p>Please save your order ID for tracking.</p><button class="btn btn-orange" id="doneOrder">Continue shopping</button></div>`);renderProducts();
  };

  // Admin is intentionally a demo interface. Never deploy client-side admin credentials.
  const adminLogin = () => openModal(`<h2>Admin access</h2><p>Demo dashboard access. Replace this with server-side authentication before launch.</p><form id="adminLoginForm"><div class="field"><label>Username</label><input name="username" required></div><div class="field"><label>Password</label><input name="password" type="password" required></div><button class="btn btn-orange">Open dashboard</button></form><p class="muted">Demo credentials: admin / planet123</p>`);
  const adminDashboard = (tab="overview") => {
    const content = tab==="overview" ? `<div class="admin-stats"><div class="stat-card"><small>Total products</small><strong>${products.length}</strong></div><div class="stat-card"><small>Total orders</small><strong>${orders.length}</strong></div><div class="stat-card"><small>Recorded sales</small><strong>${money(orders.reduce((s,o)=>s+o.total,0))}</strong></div></div><h3>Recent orders</h3>${adminOrderTable()}` :
    tab==="products" ? `<h3>Product management</h3><form id="adminProductForm" class="admin-product-form"><input type="hidden" name="id"><div class="form-grid"><div class="field"><label>Product name</label><input name="name" required></div><div class="field"><label>Brand</label><input name="brand" required></div><div class="field"><label>Category</label><select name="category"><option>Smartphones</option><option>Accessories</option><option>Audio</option><option>Wearables</option></select></div><div class="field"><label>Price (NPR)</label><input name="price" type="number" min="0" required></div><div class="field"><label>Old price</label><input name="oldPrice" type="number" min="0"></div><div class="field"><label>Stock</label><input name="stock" type="number" min="0" required></div><div class="field full"><label>Image URL (or choose local image for this browser)</label><input name="image" placeholder="https://..."></div><div class="field full"><label>Upload image</label><input name="file" type="file" accept="image/*"></div><div class="field full"><label>Short description</label><input name="desc"></div><div class="field full"><label>Specifications (one per line)</label><textarea name="specs"></textarea></div></div><button class="btn btn-orange">Save product</button><button type="reset" class="btn btn-dark" id="resetProductForm">Clear</button></form>${adminProductTable()}` :
    tab==="orders" ? `<h3>Customer orders</h3>${adminOrderTable(true)}` :
    tab==="customers" ? `<h3>Registered customers</h3><div class="admin-table-wrap"><table class="admin-table"><tr><th>Name</th><th>Email</th><th>Phone</th></tr>${customers.map(c=>`<tr><td>${escapeHTML(c.name)}</td><td>${escapeHTML(c.email)}</td><td>${escapeHTML(c.phone||"—")}</td></tr>`).join("")||"<tr><td colspan='3'>No registered customers yet.</td></tr>"}</table></div>` :
    `<h3>Sales report</h3><div class="admin-stats"><div class="stat-card"><small>Gross demo sales</small><strong>${money(orders.reduce((s,o)=>s+o.total,0))}</strong></div><div class="stat-card"><small>Orders</small><strong>${orders.length}</strong></div><div class="stat-card"><small>Average order</small><strong>${money(orders.length?orders.reduce((s,o)=>s+o.total,0)/orders.length:0)}</strong></div></div><p>These figures are based on demo orders stored in this browser only.</p>`;
    openModal(`<h2>MOBILE PLANET Admin</h2><div class="admin-shell"><aside class="admin-side">${["overview","products","orders","customers","reports"].map(t=>`<button data-admin-tab="${t}" class="${tab===t?"active":""}">${t[0].toUpperCase()+t.slice(1)}</button>`).join("")}<button id="adminExit">Close admin</button></aside><div class="admin-main">${content}</div></div>`);
  };
  const adminProductTable = () => `<div class="admin-table-wrap"><table class="admin-table"><tr><th>Product</th><th>Price</th><th>Stock</th><th>Actions</th></tr>${products.map(p=>`<tr><td>${escapeHTML(p.name)}</td><td>${money(p.price)}</td><td>${p.stock}</td><td><button data-edit-product="${p.id}">Edit</button><button data-delete-product="${p.id}">Delete</button></td></tr>`).join("")}</table></div>`;
  const adminOrderTable = (full=false) => `<div class="admin-table-wrap"><table class="admin-table"><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th>${full?"<th>Update</th>":""}</tr>${orders.map(o=>`<tr><td>${escapeHTML(o.id)}</td><td>${escapeHTML(o.name)}</td><td>${money(o.total)}</td><td>${escapeHTML(o.status)}</td>${full?`<td><select data-order-status="${o.id}">${["Order received","Confirmed","Packed","Shipped","Out for delivery","Delivered","Cancelled"].map(s=>`<option ${s===o.status?"selected":""}>${s}</option>`).join("")}</select></td>`:""}</tr>`).join("")||`<tr><td colspan="${full?5:4}">No orders yet.</td></tr>`}</table></div>`;
  const editProduct = id => {const p=productById(id);if(!p)return;const f=$("#adminProductForm");["id","name","brand","category","price","oldPrice","stock","image","desc"].forEach(k=>{if(f.elements[k])f.elements[k].value=p[k]??"";});f.elements.specs.value=(p.specs||[]).join("\n");f.scrollIntoView({behavior:"smooth"});};
  const saveProduct = async form => {const d=new FormData(form);let image=d.get("image")||"";const file=d.get("file");if(file&&file.size){if(file.size>1500000){toast("Image must be under 1.5MB for local demo storage.");return;}image=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});}const id=Number(d.get("id"));const item={id:id||Date.now(),name:d.get("name"),brand:d.get("brand"),category:d.get("category"),price:Number(d.get("price")),oldPrice:Number(d.get("oldPrice"))||0,stock:Number(d.get("stock")),image:image||"https://placehold.co/500x500?text=Mobile+Planet",desc:d.get("desc"),specs:String(d.get("specs")||"").split("\n").filter(Boolean),badge:""};if(id){products=products.map(p=>p.id===id?item:p);}else products.unshift(item);save();renderProducts();adminDashboard("products");toast("Product saved.");};

  // Delegated interactions
  document.addEventListener("click",e=>{
    const t=e.target.closest("button,a");if(!t)return;
    if(t.dataset.filter){setFilter(t.dataset.filter);}
    if(t.dataset.category){setFilter(t.dataset.category);location.hash="#products";}
    if(t.dataset.brand){searchTerm=t.dataset.brand.toLowerCase();$("#searchInput").value=t.dataset.brand;renderProducts();location.hash="#products";}
    if(t.dataset.add){addToCart(t.dataset.add);if($("#modalBackdrop").classList.contains("open")&&$("#modalContent").querySelector(".detail-layout"))closeModal();}
    if(t.dataset.details)showDetails(t.dataset.details);
    if(t.dataset.wish)toggleWish(t.dataset.wish);
    if(t.dataset.qty){const x=cart.find(x=>x.id===Number(t.dataset.qty));if(x){const p=productById(x.id);x.qty+=Number(t.dataset.delta);if(x.qty<1)cart=cart.filter(z=>z.id!==x.id);else if(x.qty>p.stock){x.qty=p.stock;toast("Stock limit reached.");}save();updateCounts();showCart();}}
    if(t.dataset.remove){cart=cart.filter(x=>x.id!==Number(t.dataset.remove));save();updateCounts();showCart();}
    if(t.id==="cartBtn")showCart();
    if(t.id==="wishlistBtn")showWishlist();
    if(t.id==="accountBtn"||t.id==="footerAccount")showAccount();
    if(t.id==="adminOpen")adminLogin();
    if(t.id==="modalClose")closeModal();
    if(t.id==="showRegister")showRegister();
    if(t.id==="showLogin")showAccount();
    if(t.id==="checkoutBtn")checkout();
    if(t.id==="continueShopping")closeModal();
    if(t.id==="myOrdersBtn")showOrders();
    if(t.id==="logoutBtn"){currentUser=null;save();closeModal();toast("You are signed out.");}
    if(t.id==="doneOrder"){closeModal();renderProducts();}
    if(t.id==="footerOrders")showOrders();
    if(t.id==="trackOrderBtn"){const id=$("#trackOrderId").value.trim();const o=orders.find(x=>x.id.toLowerCase()===id.toLowerCase());$("#trackingResult").innerHTML=o?`<p><b>${escapeHTML(o.id)}</b><br>Current status: <b>${escapeHTML(o.status)}</b><br>${escapeHTML(o.city)}</p>`:"<p>No matching order found. Check your order ID.</p>";}
    if(t.dataset.adminTab)adminDashboard(t.dataset.adminTab);
    if(t.id==="adminExit")closeModal();
    if(t.dataset.editProduct)editProduct(t.dataset.editProduct);
    if(t.dataset.deleteProduct){if(confirm("Delete this product?")){products=products.filter(p=>p.id!==Number(t.dataset.deleteProduct));cart=cart.filter(x=>x.id!==Number(t.dataset.deleteProduct));wishlist=wishlist.filter(x=>x!==Number(t.dataset.deleteProduct));save();adminDashboard("products");renderProducts();toast("Product deleted.");}}
  });
  document.addEventListener("change",e=>{
    if(e.target.id==="sortSelect"){sortMode=e.target.value;renderProducts();}
    if(e.target.dataset.orderStatus){const o=orders.find(x=>x.id===e.target.dataset.orderStatus);if(o){o.status=e.target.value;save();toast("Order status updated.");}}
  });
  document.addEventListener("submit",async e=>{
    e.preventDefault();const f=e.target;
    if(f.id==="searchForm"){searchTerm=$("#searchInput").value.trim().toLowerCase();renderProducts();location.hash="#products";}
    if(f.id==="loginForm"){const d=new FormData(f),email=String(d.get("email")).toLowerCase(),c=customers.find(x=>x.email.toLowerCase()===email&&x.password===d.get("password"));if(!c){toast("Incorrect demo email or password.");return;}currentUser={name:c.name,email:c.email,phone:c.phone};save();closeModal();toast("Welcome back!");}
    if(f.id==="registerForm"){const d=new FormData(f),email=String(d.get("email")).toLowerCase();if(customers.some(c=>c.email.toLowerCase()===email)){toast("This email is already registered.");return;}const c={name:d.get("name"),email,phone:d.get("phone"),password:d.get("password")};customers.push(c);currentUser={name:c.name,email:c.email,phone:c.phone};save();closeModal();toast("Account created (demo).");}
    if(f.id==="checkoutForm"){const d=Object.fromEntries(new FormData(f).entries());placeOrder(d);}
    if(f.id==="adminLoginForm"){const d=new FormData(f);if(d.get("username")==="admin"&&d.get("password")==="planet123")adminDashboard();else toast("Invalid demo admin credentials.");}
    if(f.id==="adminProductForm")await saveProduct(f);
    if(f.id==="newsletterForm"){toast("Thanks! Newsletter signup is a frontend demo.");f.reset();}
  });
  $("#modalBackdrop").addEventListener("click",e=>{if(e.target.id==="modalBackdrop")closeModal();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();});
  $("#clearFilters").addEventListener("click",()=>{searchTerm="";$("#searchInput").value="";setFilter("All");});
  $("#menuToggle").addEventListener("click",()=>$("#navInner").parentElement.classList.toggle("open"));
  $("#year").textContent=new Date().getFullYear();
  updateCounts();renderProducts();
})();
