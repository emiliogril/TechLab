document.addEventListener("DOMContentLoaded", () => {

  const API_URL = "http://localhost:8080/api";

  // Cache en memoria
  let productosGlobales = [];
  let categoriasGlobales = [];

  let idProductoAEliminar = null;
  let idCategoriaAEliminar = null;

  // =====================================================
  // SISTEMA DE MODALES VANILLA
  // =====================================================
  function abrirModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add("active");
      modal.classList.add("show");
      document.body.style.overflow = "hidden";
    }
  }

  function cerrarModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove("active");
      modal.classList.remove("show");
      if (!document.querySelector(".modal-wrapper.active, .modal-wrapper.show, .cart-sidebar.open")) {
        document.body.style.overflow = "";
      }
    }
  }

  function crearModalWrapper(modalId) {
    return {
      show: () => abrirModal(modalId),
      hide: () => cerrarModal(modalId)
    };
  }

  const productoModal = crearModalWrapper("productoModal");
  const confirmarEliminarModal = crearModalWrapper("confirmarEliminarModal");
  const categoriaModal = crearModalWrapper("categoriaModal");
  const confirmarEliminarCategoriaModal = crearModalWrapper("confirmarEliminarCategoriaModal");
  const historialPedidosModal = crearModalWrapper("historialPedidosModal");
  const compraExitosaModal = crearModalWrapper("compraExitosaModal");
  const stockModal = crearModalWrapper("stockModal");

  // =====================================================
  // NOTIFICACIONES TOAST MODERNAS
  // =====================================================
  function mostrarToast(mensaje, tipo = "info", duracion = 3500) {
    const container = document.getElementById("toast-container");
    if (!container) {
      console.log(`[Toast ${tipo}]: ${mensaje}`);
      return;
    }

    const toast = document.createElement("div");
    toast.className = `toast toast-${tipo}`;

    let icono = "ℹ️";
    if (tipo === "success") icono = "✓";
    else if (tipo === "error" || tipo === "danger") icono = "✕";
    else if (tipo === "warning") icono = "⚠️";

    toast.innerHTML = `
      <span class="toast-icon">${icono}</span>
      <div class="toast-content">
        <p>${mensaje}</p>
      </div>
      <button class="toast-close" aria-label="Cerrar">&times;</button>
    `;

    const closeBtn = toast.querySelector(".toast-close");
    closeBtn.addEventListener("click", () => {
      removerToast(toast);
    });

    container.appendChild(toast);

    const timer = setTimeout(() => {
      removerToast(toast);
    }, duracion);

    toast._timer = timer;
  }

  function removerToast(toast) {
    if (!toast || toast._removing) return;
    toast._removing = true;
    clearTimeout(toast._timer);
    toast.style.animation = "toastSlideOut 0.25s forwards";
    setTimeout(() => {
      if (toast.parentElement) {
        toast.parentElement.removeChild(toast);
      }
    }, 250);
  }

  // =====================================================
  // FORMATEO MONETARIO (es-AR)
  // =====================================================
  function formatearMoneda(valor) {
    const num = Number(valor) || 0;
    return `$ ${new Intl.NumberFormat("es-AR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(num)}`;
  }

  // =====================================================
  // NAVEGACIÓN SPA: TIENDA vs ADMINISTRACIÓN
  // =====================================================
  function navegarVista(vista) {
    const viewTienda = document.getElementById("view-tienda");
    const viewAdmin = document.getElementById("view-admin");

    cerrarCarrito();

    if (vista === "admin") {
      if (viewTienda) viewTienda.classList.remove("active");
      if (viewAdmin) viewAdmin.classList.add("active");
      window.scrollTo({ top: 0, behavior: "smooth" });
      cambiarTabAdmin("dashboard");
    } else {
      if (viewAdmin) viewAdmin.classList.remove("active");
      if (viewTienda) viewTienda.classList.add("active");
      window.scrollTo({ top: 0, behavior: "smooth" });
      cerrarAdminSidebarMobile();
    }
  }

  // =====================================================
  // NAVEGACIÓN SPA DENTRO DEL PANEL ADMIN (UNA PANTALLA A LA VEZ)
  // =====================================================
  const adminHeaders = {
    dashboard: {
      title: "Dashboard General",
      subtitle: "Métricas clave del negocio y actividad reciente"
    },
    productos: {
      title: "Gestión de Productos",
      subtitle: "Alta, edición y eliminación del catálogo"
    },
    categorias: {
      title: "Gestión de Categorías",
      subtitle: "Clasificación y taxonomía de productos"
    },
    stock: {
      title: "Control de Stock",
      subtitle: "Monitoreo de disponibilidad y alertas de stock bajo"
    },
    pedidos: {
      title: "Gestión de Pedidos",
      subtitle: "Ciclo de vida: Pendiente → Confirmado → Enviado → Entregado"
    },
    usuarios: {
      title: "Gestión de Usuarios",
      subtitle: "Clientes registrados e historial de compras"
    }
  };

  function cambiarTabAdmin(tabName) {
    // 1. Ocultar TODAS las secciones de administración
    const sections = document.querySelectorAll(".admin-sec, .admin-section");
    sections.forEach((sec) => sec.classList.remove("active"));

    // 2. Mostrar SOLAMENTE la sección solicitada
    const targetSec = document.getElementById(`admin-sec-${tabName}`);
    if (targetSec) targetSec.classList.add("active");

    // 3. Actualizar la clase active en los botones del sidebar
    const navItems = document.querySelectorAll(".admin-nav-item[data-tab]");
    navItems.forEach((item) => {
      if (item.getAttribute("data-tab") === tabName) {
        item.classList.add("active");
      } else {
        item.classList.remove("active");
      }
    });

    // 4. Actualizar título y subtítulo superior
    const header = adminHeaders[tabName] || {
      title: "Panel de Administración",
      subtitle: "Gestión centralizada del e-commerce"
    };

    const titleEl = document.getElementById("admin-header-title");
    const subtitleEl = document.getElementById("admin-header-subtitle");
    if (titleEl) titleEl.textContent = header.title;
    if (subtitleEl) subtitleEl.textContent = header.subtitle;

    // 5. Resetear scroll interno sin saltos a secciones inferiores
    const mainArea = document.querySelector(".admin-main-area");
    if (mainArea) mainArea.scrollTop = 0;

    cerrarAdminSidebarMobile();

    // 6. Cargar los datos correspondientes EXCLUSIVAMENTE a la pestaña activa
    if (tabName === "dashboard") renderizarDashboard();
    else if (tabName === "productos") renderizarAdminProductos();
    else if (tabName === "categorias") renderizarAdminCategorias();
    else if (tabName === "stock") renderizarAdminStock();
    else if (tabName === "pedidos") renderizarAdminPedidos();
    else if (tabName === "usuarios") renderizarAdminUsuarios();
  }

  function abrirAdminSidebarMobile() {
    const adminSidebar = document.getElementById("admin-sidebar");
    const adminSidebarOverlay = document.getElementById("admin-sidebar-overlay");
    if (adminSidebar) adminSidebar.classList.add("open", "active", "show");
    if (adminSidebarOverlay) adminSidebarOverlay.classList.add("open", "active", "show");
  }

  function cerrarAdminSidebarMobile() {
    const adminSidebar = document.getElementById("admin-sidebar");
    const adminSidebarOverlay = document.getElementById("admin-sidebar-overlay");
    if (adminSidebar) adminSidebar.classList.remove("open", "active", "show");
    if (adminSidebarOverlay) adminSidebarOverlay.classList.remove("open", "active", "show");
  }

  // =====================================================
  // CONTROL DEL CARRITO (DRAWER LATERAL Y OVERLAY)
  // =====================================================
  const openCartBtn = document.getElementById("open-cart");
  const closeCartBtn = document.getElementById("close-cart");
  const cartSidebar = document.getElementById("cart-sidebar");
  const cartOverlay = document.getElementById("cart-overlay");

  function abrirCarrito(e) {
    if (e) e.preventDefault();
    if (cartSidebar) {
      cartSidebar.classList.add("open", "active");
    }
    if (cartOverlay) {
      cartOverlay.classList.add("open", "active");
    }
    document.body.style.overflow = "hidden";
  }

  function cerrarCarrito() {
    if (cartSidebar) {
      cartSidebar.classList.remove("open", "active");
    }
    if (cartOverlay) {
      cartOverlay.classList.remove("open", "active");
    }
    if (!document.querySelector(".modal-wrapper.active, .modal-wrapper.show, .modal-backdrop-custom.show")) {
      document.body.style.overflow = "";
    }
  }

  function obtenerStockDisponible(id, stockFallback = 999) {
    const prod = productosGlobales.find((p) => p.id === id);
    if (prod && prod.stock != null) {
      return prod.stock;
    }
    return stockFallback != null ? stockFallback : 999;
  }

  function addToCart(id, image, title, price, stock, button) {
    let cart = JSON.parse(localStorage.getItem("cart")) || [];

    const existingProduct = cart.find((product) => product.id === id);
    const cantidadActualEnCarrito = existingProduct ? existingProduct.quantity : 0;
    const stockDisponible = obtenerStockDisponible(id, stock);

    if (cantidadActualEnCarrito >= stockDisponible) {
      mostrarToast("No hay más stock disponible para este producto", "warning");
      return;
    }

    if (existingProduct) {
      existingProduct.quantity++;
      existingProduct.image = image;
      existingProduct.stockMax = stockDisponible;
    } else {
      cart.push({
        id,
        image,
        title,
        price,
        stockMax: stockDisponible,
        quantity: 1
      });
    }

    localStorage.setItem("cart", JSON.stringify(cart));
    updateCartUI();

    mostrarToast(`Agregaste "${title}" al carrito`, "success");

    if (button) {
      const originalText = button.textContent;
      button.textContent = "¡Agregado!";
      button.disabled = true;

      setTimeout(() => {
        button.textContent = originalText;
        button.disabled = false;
      }, 1000);
    }
  }

  function incrementarCantidad(id) {
    let cart = JSON.parse(localStorage.getItem("cart")) || [];
    const item = cart.find((product) => product.id === id);
    if (!item) return;

    const stockDisponible = obtenerStockDisponible(id, item.stockMax);

    if (item.quantity >= stockDisponible) {
      mostrarToast("No hay más stock disponible para este producto", "warning");
      return;
    }

    item.quantity++;
    item.stockMax = stockDisponible;
    localStorage.setItem("cart", JSON.stringify(cart));
    updateCartUI();
  }

  function decrementarCantidad(id) {
    let cart = JSON.parse(localStorage.getItem("cart")) || [];
    const itemIndex = cart.findIndex((product) => product.id === id);
    if (itemIndex === -1) return;

    if (cart[itemIndex].quantity > 1) {
      cart[itemIndex].quantity--;
    } else {
      cart.splice(itemIndex, 1);
      mostrarToast("Producto quitado del carrito", "info");
    }

    localStorage.setItem("cart", JSON.stringify(cart));
    updateCartUI();
  }

  function removeFromCart(id) {
    let cart = JSON.parse(localStorage.getItem("cart")) || [];
    cart = cart.filter((item) => item.id !== id);
    localStorage.setItem("cart", JSON.stringify(cart));
    updateCartUI();
    mostrarToast("Producto eliminado del carrito", "info");
  }

  function updateCartUI() {
    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    const carritoItems = document.getElementById("carrito-items");
    if (!carritoItems) return;

    carritoItems.innerHTML = "";
    let total = 0;

    const btnComprar = document.getElementById("realizar-compra");

    if (cart.length === 0) {
      carritoItems.innerHTML = '<li class="cart-empty-message">Tu carrito está vacío</li>';
      if (btnComprar) btnComprar.disabled = true;
    } else {
      if (btnComprar) btnComprar.disabled = false;

      cart.forEach((item) => {
        const stockDisponible = obtenerStockDisponible(item.id, item.stockMax);
        item.stockMax = stockDisponible;

        if (item.quantity > stockDisponible && stockDisponible > 0) {
          item.quantity = stockDisponible;
        }

        const subtotal = item.price * item.quantity;
        const reachedMaxStock = item.quantity >= stockDisponible;

        carritoItems.innerHTML += `
          <li class="cart-item">
            <img
              src="${item.image}"
              alt="${item.title}"
              class="cart-item-img"
              onerror="this.src='https://dummyimage.com/150x150/e2e8f0/0f172a.png&text=TechLab'"
            >

            <div class="cart-item-content">
              <h6 class="cart-item-title">
                ${item.title}
              </h6>

              <div class="cart-stock-info">
                Disponible: <strong>${stockDisponible}</strong>
              </div>

              <div class="cart-qty-wrapper">
                <span class="cart-qty-label">Cantidad:</span>
                <div class="cart-qty-group">
                  <button
                    type="button"
                    class="btn-qty"
                    onclick="decrementarCantidad(${item.id})"
                    title="Disminuir cantidad"
                    aria-label="Disminuir"
                  >-</button>
                  <span class="cart-qty-value">${item.quantity}</span>
                  <button
                    type="button"
                    class="btn-qty"
                    onclick="incrementarCantidad(${item.id})"
                    title="${reachedMaxStock ? 'No hay más stock disponible para este producto' : 'Aumentar cantidad'}"
                    aria-label="Aumentar"
                    ${reachedMaxStock ? "disabled" : ""}
                  >+</button>
                </div>
              </div>

              <p class="cart-item-price">
                Precio unitario: ${formatearMoneda(item.price)}
              </p>

              <p class="cart-item-subtotal">
                Subtotal: <strong>${formatearMoneda(subtotal)}</strong>
              </p>

              <button
                type="button"
                class="btn-cart-remove"
                onclick="removeFromCart(${item.id})"
              >
                Eliminar
              </button>
            </div>
          </li>
        `;

        total += subtotal;
      });

      localStorage.setItem("cart", JSON.stringify(cart));
    }

    const totalEl = document.getElementById("carrito-total");
    if (totalEl) {
      totalEl.textContent = formatearMoneda(total);
    }

    const cantidadTotal = cart.reduce((sum, item) => sum + item.quantity, 0);

    const counterSidebar = document.getElementById("cart-counter");
    if (counterSidebar) counterSidebar.textContent = cantidadTotal;

    const counterNav = document.getElementById("cart-counter-nav");
    if (counterNav) counterNav.textContent = cantidadTotal;
  }

  // =====================================================
  // PRODUCTOS (TIENDA PÚBLICA)
  // =====================================================
  function toggleDescription(button) {
    const card = button.closest(".card") || button.closest(".product-card") || button.parentElement;
    if (!card) return;

    const shortDescription = card.querySelector(".short-description");
    const fullDescription = card.querySelector(".full-description");

    if (!fullDescription || !shortDescription) return;

    if (fullDescription.style.display === "none") {
      fullDescription.style.display = "block";
      shortDescription.style.display = "none";
      button.textContent = "Ocultar detalles ↑";
    } else {
      fullDescription.style.display = "none";
      shortDescription.style.display = "-webkit-box";
      button.textContent = "Ver detalles →";
    }
  }

  async function cargarCategoriasDesdeAPI() {
    try {
      const response = await fetch(`${API_URL}/categorias`);
      if (response.ok) {
        categoriasGlobales = await response.json();
      }
    } catch (error) {
      console.error("Error al obtener categorías:", error);
    }
  }

  async function poblarSelectCategorias(categoriaSeleccionada = "") {
    const select = document.getElementById("prod-categoria");
    if (!select) return;

    select.innerHTML = '<option value="">Cargando categorías...</option>';

    try {
      const response = await fetch(`${API_URL}/categorias`);
      if (response.ok) {
        categoriasGlobales = await response.json();
      }
    } catch (e) {
      console.error("Error al refrescar categorías para el select:", e);
    }

    select.innerHTML = '<option value="">Seleccione una categoría...</option>';

    let categoriaEncontrada = false;

    if (Array.isArray(categoriasGlobales)) {
      categoriasGlobales.forEach((cat) => {
        const isSelected =
          categoriaSeleccionada &&
          cat.nombre.trim().toLowerCase() === categoriaSeleccionada.trim().toLowerCase();

        if (isSelected) categoriaEncontrada = true;

        select.innerHTML += `
          <option value="${cat.nombre}" ${isSelected ? "selected" : ""}>
            ${cat.nombre}
          </option>
        `;
      });
    }

    if (categoriaSeleccionada && !categoriaEncontrada) {
      select.innerHTML += `
        <option value="${categoriaSeleccionada}" selected>
          ${categoriaSeleccionada} (Actual)
        </option>
      `;
    }
  }

  async function cargarProductosDesdeAPI() {
    try {
      const response = await fetch(`${API_URL}/productos`);

      if (!response.ok) {
        throw new Error("API de productos no disponible");
      }

      const productos = await response.json();

      if (!Array.isArray(productos)) {
        throw new Error("Formato inesperado de la API");
      }

      productosGlobales = productos;
      cargarProductos(productos);

    } catch (error) {
      console.error("Error al obtener productos:", error);
    }
  }

  function cargarProductos(productos) {
    const productosContainer = document.getElementById("productos-container");
    if (!productosContainer) return;

    productosContainer.innerHTML = "";

    productos.forEach((producto) => {
      const descripcion = producto.descripcion || "Sin descripción";

      const imagenProducto =
        producto.id === 1 && !producto.imagenUrl
          ? "img/notebook-gamer.jpg"
          : producto.id === 3 && !producto.imagenUrl
            ? "img/mouse-gamer.jpg"
            : producto.imagenUrl || (producto.id === 1 ? "img/notebook-gamer.jpg" : producto.id === 3 ? "img/mouse-gamer.jpg" : "https://dummyimage.com/300x200/e2e8f0/0f172a.png&text=TechLab");

      const nombreEscapado = (producto.nombre || "").replace(/'/g, "\\'");
      const imagenEscapada = (imagenProducto || "").replace(/'/g, "\\'");
      const hayStock = producto.stock != null && producto.stock > 0;

      productosContainer.innerHTML += `
        <div class="card product-card">
          <div class="product-img-box">
            ${producto.categoria ? `<span class="product-cat-tag">${producto.categoria}</span>` : ""}
            ${!hayStock ? `<span class="product-badge-nostock">Sin stock</span>` : ""}
            <img
              src="${imagenProducto}"
              class="card-img-top"
              alt="${producto.nombre}"
              onerror="this.src='https://dummyimage.com/300x200/e2e8f0/0f172a.png&text=TechLab'"
            >
          </div>

          <div class="card-body product-info">
            <h5 class="card-title product-title">
              ${producto.nombre}
            </h5>

            <div class="product-desc-box">
              <p class="card-text product-desc short-description">
                ${descripcion}
              </p>
              <p class="card-text product-desc full-description" style="display:none;">
                ${descripcion}
              </p>
            </div>

            <button
              type="button"
              class="btn-description btn-toggle-desc"
              onclick="toggleDescription(this)"
            >
              Ver detalles &rarr;
            </button>

            <div class="product-bottom">
              <div class="product-price-wrapper">
                <span class="product-price-label">Precio</span>
                <p class="card-price product-price">
                  ${formatearMoneda(producto.precio)}
                </p>
              </div>

              ${hayStock
                ? `
                  <button
                    type="button"
                    class="btn btn-primary btn-add-cart"
                    onclick="addToCart(
                      ${producto.id},
                      '${imagenEscapada}',
                      '${nombreEscapado}',
                      ${producto.precio},
                      ${producto.stock},
                      this
                    )"
                  >
                    Agregar al carrito
                  </button>
                `
                : `
                  <button
                    type="button"
                    class="btn btn-secondary btn-add-cart"
                    disabled
                  >
                    Sin stock
                  </button>
                `
              }
            </div>

          </div>
        </div>
      `;
    });
  }

  // =====================================================
  // ADMIN - DASHBOARD GENERAL (KPIS Y PEDIDOS RECIENTES)
  // =====================================================
  async function renderizarDashboard() {
    try {
      const [resProd, resCat, resPed, resUsu] = await Promise.all([
        fetch(`${API_URL}/productos`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
        fetch(`${API_URL}/categorias`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
        fetch(`${API_URL}/pedidos`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
        fetch(`${API_URL}/usuarios`).then((r) => (r.ok ? r.json() : [])).catch(() => [])
      ]);

      const productos = Array.isArray(resProd) ? resProd : [];
      const categorias = Array.isArray(resCat) ? resCat : [];
      const pedidos = Array.isArray(resPed) ? resPed : [];
      const usuarios = Array.isArray(resUsu) ? resUsu : [];

      productosGlobales = productos;
      categoriasGlobales = categorias;

      const totalProductos = productos.length;
      const stockBajo = productos.filter((p) => {
        const min = p.stockMinimo != null ? Number(p.stockMinimo) : 5;
        const actual = p.stock != null ? Number(p.stock) : 0;
        return actual <= min;
      }).length;

      const pedidosPendientes = pedidos.filter((p) => p.estado === "PENDIENTE").length;
      const totalUsuarios = usuarios.length;

      const kpiProd = document.getElementById("kpi-productos") || document.getElementById("kpi-total-productos");
      if (kpiProd) kpiProd.textContent = totalProductos;

      const kpiStock = document.getElementById("kpi-stock-bajo");
      if (kpiStock) kpiStock.textContent = stockBajo;

      const kpiPed = document.getElementById("kpi-pendientes") || document.getElementById("kpi-pedidos-pendientes");
      if (kpiPed) kpiPed.textContent = pedidosPendientes;

      const kpiUsu = document.getElementById("kpi-usuarios") || document.getElementById("kpi-total-usuarios");
      if (kpiUsu) kpiUsu.textContent = totalUsuarios;

      const tbodyRecent = document.getElementById("dashboard-recent-orders");
      if (tbodyRecent) {
        tbodyRecent.innerHTML = "";

        if (pedidos.length === 0) {
          tbodyRecent.innerHTML = `
            <tr>
              <td colspan="5" class="text-center text-muted py-4">No hay pedidos registrados aún.</td>
            </tr>
          `;
        } else {
          const sorted = [...pedidos].sort((a, b) => (b.id || 0) - (a.id || 0)).slice(0, 5);

          sorted.forEach((p) => {
            const usuario = p.usuario ? p.usuario.nombre : "Sin usuario";
            const fecha = p.fecha ? new Date(p.fecha).toLocaleDateString("es-AR") : "-";

            let badge = "";
            switch (p.estado) {
              case "PENDIENTE": badge = '<span class="badge badge-warning">PENDIENTE</span>'; break;
              case "CONFIRMADO": badge = '<span class="badge badge-primary">CONFIRMADO</span>'; break;
              case "ENVIADO": badge = '<span class="badge badge-info">ENVIADO</span>'; break;
              case "ENTREGADO": badge = '<span class="badge badge-success">ENTREGADO</span>'; break;
              case "CANCELADO": badge = '<span class="badge badge-danger">CANCELADO</span>'; break;
              default: badge = `<span class="badge badge-secondary">${p.estado}</span>`;
            }

            tbodyRecent.innerHTML += `
              <tr>
                <td><strong>#${p.id}</strong></td>
                <td>${fecha}</td>
                <td>${usuario}</td>
                <td><strong>${formatearMoneda(p.total)}</strong></td>
                <td>${badge}</td>
              </tr>
            `;
          });
        }
      }

    } catch (err) {
      console.error("Error al cargar dashboard:", err);
      mostrarToast("No se pudieron cargar las métricas del dashboard", "error");
    }
  }

  // =====================================================
  // ADMIN - PRODUCTOS (CRUD)
  // =====================================================
  async function renderizarAdminProductos() {
    const tbody = document.getElementById("tabla-admin-productos");
    if (!tbody) return;

    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="text-center text-muted py-4">Cargando productos...</td>
      </tr>
    `;

    try {
      const response = await fetch(`${API_URL}/productos`);
      if (!response.ok) throw new Error("No se pudieron obtener los productos");

      const productos = await response.json();
      productosGlobales = productos;

      tbody.innerHTML = "";

      if (productos.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="7" class="text-center text-muted py-4">No hay productos registrados.</td>
          </tr>
        `;
        return;
      }

      productos.forEach((producto) => {
        const stockMin = producto.stockMinimo != null ? producto.stockMinimo : 5;
        const badgeStock = producto.stock === 0
          ? '<span class="badge badge-secondary">0 (Sin stock)</span>'
          : producto.stock <= stockMin
            ? `<span class="badge badge-warning">${producto.stock} (Bajo)</span>`
            : `<span class="badge badge-success">${producto.stock}</span>`;

        const nombreEscapado = (producto.nombre || "").replace(/'/g, "\\'");

        tbody.innerHTML += `
          <tr>
            <td><strong>#${producto.id}</strong></td>
            <td><strong>${producto.nombre}</strong></td>
            <td><span class="badge badge-secondary">${producto.categoria}</span></td>
            <td><strong>${formatearMoneda(producto.precio)}</strong></td>
            <td>${badgeStock}</td>
            <td>${stockMin}</td>
            <td>
              <div class="btn-group">
                <button
                  type="button"
                  class="btn btn-sm btn-outline"
                  onclick="abrirModalEditarProducto(${producto.id})"
                >
                  Editar
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-danger"
                  onclick="abrirModalEliminarProducto(${producto.id}, '${nombreEscapado}')"
                >
                  Eliminar
                </button>
              </div>
            </td>
          </tr>
        `;
      });

    } catch (error) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="text-center text-danger py-4">Error: ${error.message}</td>
        </tr>
      `;
      mostrarToast(error.message, "error");
    }
  }

  async function abrirModalNuevoProducto() {
    const form = document.getElementById("form-producto");
    if (!form) return;
    form.reset();

    document.getElementById("prod-id").value = "";
    document.getElementById("productoModalLabel").textContent = "Nuevo Producto";
    document.getElementById("prod-stock-minimo").value = "5";

    const fileInput = document.getElementById("prod-imagen-file");
    if (fileInput) fileInput.value = "";
    const hiddenUrl = document.getElementById("prod-imagen-url");
    if (hiddenUrl) hiddenUrl.value = "";
    const infoBox = document.getElementById("prod-imagen-info");
    if (infoBox) infoBox.style.display = "none";
    const previewImg = document.getElementById("prod-imagen-preview");
    if (previewImg) previewImg.src = "";
    const nombreSpan = document.getElementById("prod-imagen-nombre");
    if (nombreSpan) nombreSpan.textContent = "";

    const alerta = document.getElementById("modal-producto-alerta");
    if (alerta) alerta.classList.add("d-none");

    await poblarSelectCategorias();
    productoModal.show();
  }

  async function abrirModalEditarProducto(id) {
    try {
      const response = await fetch(`${API_URL}/productos/${id}`);
      if (!response.ok) throw new Error("No se pudo cargar el producto para editar");

      const prod = await response.json();

      document.getElementById("prod-id").value = prod.id;
      document.getElementById("prod-nombre").value = prod.nombre || "";
      document.getElementById("prod-descripcion").value = prod.descripcion || "";
      document.getElementById("prod-precio").value = prod.precio != null ? prod.precio : "";
      document.getElementById("prod-stock").value = prod.stock != null ? prod.stock : 0;
      document.getElementById("prod-stock-minimo").value = prod.stockMinimo != null ? prod.stockMinimo : 5;

      const fileInput = document.getElementById("prod-imagen-file");
      if (fileInput) fileInput.value = "";
      const hiddenUrl = document.getElementById("prod-imagen-url");
      if (hiddenUrl) hiddenUrl.value = prod.imagenUrl || "";
      const infoBox = document.getElementById("prod-imagen-info");
      const previewImg = document.getElementById("prod-imagen-preview");
      const nombreSpan = document.getElementById("prod-imagen-nombre");

      if (prod.imagenUrl) {
        if (infoBox) infoBox.style.display = "flex";
        if (previewImg) {
          previewImg.src = prod.imagenUrl;
          previewImg.onerror = function () {
            this.src = "https://dummyimage.com/300x200/e2e8f0/0f172a.png&text=TechLab";
          };
        }
        if (nombreSpan) {
          const parts = prod.imagenUrl.split("/");
          nombreSpan.textContent = "Imagen actual: " + parts[parts.length - 1];
        }
      } else {
        if (infoBox) infoBox.style.display = "none";
        if (previewImg) previewImg.src = "";
        if (nombreSpan) nombreSpan.textContent = "";
      }

      document.getElementById("productoModalLabel").textContent = `Editar Producto #${prod.id}`;

      const alerta = document.getElementById("modal-producto-alerta");
      if (alerta) alerta.classList.add("d-none");

      await poblarSelectCategorias(prod.categoria);
      productoModal.show();

    } catch (err) {
      mostrarToast(err.message, "error");
    }
  }

  function abrirModalEliminarProducto(id, nombre) {
    idProductoAEliminar = id;
    const nombreEl = document.getElementById("eliminar-producto-nombre");
    if (nombreEl) nombreEl.textContent = `ID #${id}: ${nombre}`;
    confirmarEliminarModal.show();
  }

  // =====================================================
  // ADMIN - CATEGORÍAS (CRUD)
  // =====================================================
  async function renderizarAdminCategorias() {
    const tbody = document.getElementById("tabla-admin-categorias");
    if (!tbody) return;

    tbody.innerHTML = `
      <tr>
        <td colspan="3" class="text-center text-muted py-4">Cargando categorías...</td>
      </tr>
    `;

    try {
      const response = await fetch(`${API_URL}/categorias`);
      if (!response.ok) throw new Error("No se pudieron obtener las categorías");

      const categorias = await response.json();
      categoriasGlobales = categorias;

      tbody.innerHTML = "";

      if (categorias.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="3" class="text-center text-muted py-4">No hay categorías registradas.</td>
          </tr>
        `;
        return;
      }

      categorias.forEach((cat) => {
        const nombreEscapado = (cat.nombre || "").replace(/'/g, "\\'");

        tbody.innerHTML += `
          <tr>
            <td><strong>#${cat.id}</strong></td>
            <td><span class="badge badge-secondary" style="font-size:0.95rem;">${cat.nombre}</span></td>
            <td>
              <div class="btn-group">
                <button
                  type="button"
                  class="btn btn-sm btn-outline"
                  onclick="abrirModalEditarCategoria(${cat.id})"
                >
                  Editar
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-danger"
                  onclick="abrirModalEliminarCategoria(${cat.id}, '${nombreEscapado}')"
                >
                  Eliminar
                </button>
              </div>
            </td>
          </tr>
        `;
      });

    } catch (error) {
      tbody.innerHTML = `
        <tr>
          <td colspan="3" class="text-center text-danger py-4">Error: ${error.message}</td>
        </tr>
      `;
      mostrarToast(error.message, "error");
    }
  }

  function abrirModalNuevoCategoria() {
    const form = document.getElementById("form-categoria");
    if (!form) return;
    form.reset();

    document.getElementById("cat-id").value = "";
    document.getElementById("categoriaModalLabel").textContent = "Nueva Categoría";

    const alerta = document.getElementById("modal-categoria-alerta");
    if (alerta) alerta.classList.add("d-none");

    categoriaModal.show();
  }

  async function abrirModalEditarCategoria(id) {
    try {
      const response = await fetch(`${API_URL}/categorias/${id}`);
      if (!response.ok) throw new Error("No se pudo cargar la categoría para editar");

      const cat = await response.json();

      document.getElementById("cat-id").value = cat.id;
      document.getElementById("cat-nombre").value = cat.nombre || "";
      document.getElementById("categoriaModalLabel").textContent = `Editar Categoría #${cat.id}`;

      const alerta = document.getElementById("modal-categoria-alerta");
      if (alerta) alerta.classList.add("d-none");

      categoriaModal.show();

    } catch (err) {
      mostrarToast(err.message, "error");
    }
  }

  function abrirModalEliminarCategoria(id, nombre) {
    idCategoriaAEliminar = id;
    const nombreEl = document.getElementById("eliminar-categoria-nombre");
    if (nombreEl) nombreEl.textContent = `ID #${id}: ${nombre}`;
    confirmarEliminarCategoriaModal.show();
  }

  // =====================================================
  // ADMIN - CONTROL DE STOCK (MONITOREO Y REPOSICIÓN)
  // =====================================================
  async function renderizarAdminStock() {
    const tbody = document.getElementById("tabla-admin-stock");
    if (!tbody) return;

    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="text-center text-muted py-4">Cargando estado del stock...</td>
      </tr>
    `;

    try {
      const response = await fetch(`${API_URL}/productos`);
      if (!response.ok) throw new Error("No se pudo consultar el stock");

      const productos = await response.json();
      tbody.innerHTML = "";

      if (productos.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" class="text-center text-muted py-4">No hay productos registrados.</td>
          </tr>
        `;
        return;
      }

      productos.forEach((producto) => {
        const stockMinimo = producto.stockMinimo != null ? producto.stockMinimo : 5;
        const stockActual = producto.stock != null ? producto.stock : 0;

        let badgeEstado = "";
        if (stockActual === 0) {
          badgeEstado = '<span class="badge badge-secondary">Sin stock</span>';
        } else if (stockActual <= stockMinimo) {
          badgeEstado = '<span class="badge badge-warning">Stock bajo</span>';
        } else {
          badgeEstado = '<span class="badge badge-success">Disponible</span>';
        }

        tbody.innerHTML += `
          <tr>
            <td><strong>${producto.nombre}</strong></td>
            <td><strong>${stockActual}</strong></td>
            <td>${stockMinimo}</td>
            <td>${badgeEstado}</td>
            <td>
              <button
                type="button"
                class="btn btn-sm btn-outline-primary"
                onclick="abrirModalActualizarStock(${producto.id})"
              >
                Actualizar stock
              </button>
            </td>
          </tr>
        `;
      });

    } catch (error) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="text-center text-danger py-4">Error: ${error.message}</td>
        </tr>
      `;
      mostrarToast(error.message, "error");
    }
  }

  async function abrirModalActualizarStock(id) {
    try {
      const response = await fetch(`${API_URL}/productos/${id}`);
      if (!response.ok) throw new Error("No se pudo cargar el producto para actualizar stock");

      const prod = await response.json();

      document.getElementById("stock-prod-id").value = prod.id;
      document.getElementById("stock-prod-nombre").textContent = prod.nombre || "-";
      document.getElementById("stock-prod-actual").textContent = prod.stock != null ? prod.stock : 0;
      document.getElementById("stock-cantidad-agregar").value = "";

      const alerta = document.getElementById("modal-stock-alerta");
      if (alerta) alerta.classList.add("d-none");

      stockModal.show();
      setTimeout(() => {
        const input = document.getElementById("stock-cantidad-agregar");
        if (input) input.focus();
      }, 100);

    } catch (err) {
      mostrarToast(err.message, "error");
    }
  }

  // =====================================================
  // ADMIN - PEDIDOS (FLUJO COMPLETO DE ESTADOS)
  // =====================================================
  async function renderizarAdminPedidos() {
    const tbody = document.getElementById("tabla-admin-pedidos");
    if (!tbody) return;

    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="text-center text-muted py-4">Cargando pedidos...</td>
      </tr>
    `;

    try {
      const response = await fetch(`${API_URL}/pedidos`);
      if (!response.ok) throw new Error("No se pudieron obtener los pedidos");

      const pedidos = await response.json();
      tbody.innerHTML = "";

      if (pedidos.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" class="text-center text-muted py-4">No se registran pedidos aún.</td>
          </tr>
        `;
        return;
      }

      pedidos.forEach((pedido) => {
        const usuario = pedido.usuario ? pedido.usuario.nombre : "Sin usuario";
        const fecha = pedido.fecha ? new Date(pedido.fecha).toLocaleString("es-AR") : "-";

        let badgeEstado = "";
        switch (pedido.estado) {
          case "PENDIENTE": badgeEstado = '<span class="badge badge-warning">PENDIENTE</span>'; break;
          case "CONFIRMADO": badgeEstado = '<span class="badge badge-primary">CONFIRMADO</span>'; break;
          case "ENVIADO": badgeEstado = '<span class="badge badge-info">ENVIADO</span>'; break;
          case "ENTREGADO": badgeEstado = '<span class="badge badge-success">ENTREGADO</span>'; break;
          case "CANCELADO": badgeEstado = '<span class="badge badge-danger">CANCELADO</span>'; break;
          default: badgeEstado = `<span class="badge badge-secondary">${pedido.estado}</span>`;
        }

        let botonesAccion = "-";
        if (pedido.estado === "PENDIENTE") {
          botonesAccion = `
            <div class="btn-group">
              <button
                type="button"
                class="btn btn-sm btn-primary"
                onclick="cambiarEstadoPedido(${pedido.id}, 'CONFIRMADO')"
              >
                Confirmar
              </button>
              <button
                type="button"
                class="btn btn-sm btn-danger"
                onclick="cambiarEstadoPedido(${pedido.id}, 'CANCELADO')"
              >
                Cancelar
              </button>
            </div>
          `;
        } else if (pedido.estado === "CONFIRMADO") {
          botonesAccion = `
            <div class="btn-group">
              <button
                type="button"
                class="btn btn-sm btn-info"
                onclick="cambiarEstadoPedido(${pedido.id}, 'ENVIADO')"
              >
                Enviar
              </button>
              <button
                type="button"
                class="btn btn-sm btn-danger"
                onclick="cambiarEstadoPedido(${pedido.id}, 'CANCELADO')"
              >
                Cancelar
              </button>
            </div>
          `;
        } else if (pedido.estado === "ENVIADO") {
          botonesAccion = `
            <button
              type="button"
              class="btn btn-sm btn-success"
              onclick="cambiarEstadoPedido(${pedido.id}, 'ENTREGADO')"
            >
              Entregar
            </button>
          `;
        } else if (pedido.estado === "ENTREGADO") {
          botonesAccion = '<span class="text-success small fw-bold">✓ Completado</span>';
        } else if (pedido.estado === "CANCELADO") {
          botonesAccion = '<span class="text-danger small fw-bold">✕ Cancelado</span>';
        }

        tbody.innerHTML += `
          <tr>
            <td><strong>#${pedido.id}</strong></td>
            <td>${fecha}</td>
            <td>${usuario}</td>
            <td><strong>${formatearMoneda(pedido.total)}</strong></td>
            <td>${badgeEstado}</td>
            <td>${botonesAccion}</td>
          </tr>
        `;
      });

    } catch (error) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="text-center text-danger py-4">Error: ${error.message}</td>
        </tr>
      `;
      mostrarToast(error.message, "error");
    }
  }

  async function cambiarEstadoPedido(id, nuevoEstado) {
    try {
      const response = await fetch(`${API_URL}/pedidos/${id}/estado`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nuevoEstado)
      });

      if (!response.ok) {
        let mensaje = "No se pudo actualizar el estado del pedido";
        try {
          const errorBackend = await response.json();
          if (errorBackend.mensaje) mensaje = errorBackend.mensaje;
        } catch (error) {
          console.error(error);
        }
        throw new Error(mensaje);
      }

      mostrarToast(`Pedido #${id} actualizado a "${nuevoEstado}"`, "success");

      renderizarAdminPedidos();
      renderizarAdminStock();
      cargarProductosDesdeAPI();
      renderizarAdminProductos();
      renderizarDashboard();

    } catch (error) {
      console.error("Error al actualizar pedido:", error);
      mostrarToast(error.message, "error");
    }
  }

  function confirmarPedido(id) {
    return cambiarEstadoPedido(id, "CONFIRMADO");
  }

  // =====================================================
  // ADMIN - USUARIOS (CON HISTORIAL)
  // =====================================================
  async function renderizarAdminUsuarios() {
    const tbody = document.getElementById("tabla-admin-usuarios");
    if (!tbody) return;

    tbody.innerHTML = `
      <tr>
        <td colspan="4" class="text-center text-muted py-4">Cargando usuarios...</td>
      </tr>
    `;

    try {
      const response = await fetch(`${API_URL}/usuarios`);
      if (!response.ok) throw new Error("No se pudieron obtener los usuarios");

      const usuarios = await response.json();
      tbody.innerHTML = "";

      if (usuarios.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="4" class="text-center text-muted py-4">No hay usuarios registrados.</td>
          </tr>
        `;
        return;
      }

      usuarios.forEach((usuario) => {
        const nombreEscapado = (usuario.nombre || "").replace(/'/g, "\\'");
        const emailEscapado = (usuario.email || "").replace(/'/g, "\\'");

        tbody.innerHTML += `
          <tr>
            <td><strong>#${usuario.id}</strong></td>
            <td><strong>${usuario.nombre}</strong></td>
            <td>${usuario.email}</td>
            <td>
              <button
                type="button"
                class="btn btn-sm btn-outline"
                onclick="verHistorialUsuario(${usuario.id}, '${nombreEscapado}', '${emailEscapado}')"
              >
                Ver historial
              </button>
            </td>
          </tr>
        `;
      });

    } catch (error) {
      tbody.innerHTML = `
        <tr>
          <td colspan="4" class="text-center text-danger py-4">Error: ${error.message}</td>
        </tr>
      `;
      mostrarToast(error.message, "error");
    }
  }

  async function verHistorialUsuario(id, nombre, email) {
    try {
      const infoEl = document.getElementById("historial-usuario-info");
      const countEl = document.getElementById("historial-pedidos-count");
      const contenidoEl = document.getElementById("historial-pedidos-contenido");

      if (infoEl) infoEl.textContent = `Usuario: ${nombre} (${email})`;
      if (contenidoEl) contenidoEl.innerHTML = '<div class="text-center py-4 text-muted">Cargando historial...</div>';

      historialPedidosModal.show();

      const response = await fetch(`${API_URL}/usuarios/${id}/pedidos`);
      if (!response.ok) throw new Error("No se pudo obtener el historial de pedidos del usuario");

      const pedidos = await response.json();

      if (countEl) countEl.textContent = `${pedidos.length} pedido(s)`;

      if (!pedidos || pedidos.length === 0) {
        contenidoEl.innerHTML = `
          <div class="alert alert-info text-center my-3">
            Este usuario no tiene pedidos registrados hasta el momento.
          </div>
        `;
        return;
      }

      let historialHtml = `
        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Fecha</th>
                <th>Estado</th>
                <th>Total</th>
                <th>Detalles de Productos</th>
              </tr>
            </thead>
            <tbody>
      `;

      pedidos.forEach((p) => {
        const fecha = p.fecha ? new Date(p.fecha).toLocaleString("es-AR") : "-";

        let badge = "";
        switch (p.estado) {
          case "PENDIENTE": badge = '<span class="badge badge-warning">PENDIENTE</span>'; break;
          case "CONFIRMADO": badge = '<span class="badge badge-primary">CONFIRMADO</span>'; break;
          case "ENVIADO": badge = '<span class="badge badge-info">ENVIADO</span>'; break;
          case "ENTREGADO": badge = '<span class="badge badge-success">ENTREGADO</span>'; break;
          case "CANCELADO": badge = '<span class="badge badge-danger">CANCELADO</span>'; break;
          default: badge = `<span class="badge badge-secondary">${p.estado}</span>`;
        }

        let productosList = '<ul style="list-style:none; padding-left:0; margin-bottom:0; font-size:0.875rem;">';
        if (p.detalles && p.detalles.length > 0) {
          p.detalles.forEach((d) => {
            const nomProd = d.producto ? d.producto.nombre : "Producto";
            const unit = d.precioUnitario != null ? formatearMoneda(d.precioUnitario) : "-";
            productosList += `<li style="margin-bottom:0.25rem;">• <strong>${d.cantidad}x</strong> ${nomProd} <span class="text-muted">(${unit} c/u)</span></li>`;
          });
        } else {
          productosList += '<li class="text-muted">Sin detalles</li>';
        }
        productosList += '</ul>';

        historialHtml += `
          <tr>
            <td><strong>#${p.id}</strong></td>
            <td><small>${fecha}</small></td>
            <td>${badge}</td>
            <td><strong>${formatearMoneda(p.total)}</strong></td>
            <td>${productosList}</td>
          </tr>
        `;
      });

      historialHtml += `
            </tbody>
          </table>
        </div>
      `;

      contenidoEl.innerHTML = historialHtml;

    } catch (err) {
      mostrarToast(err.message, "error");
    }
  }

  // =====================================================
  // EXPOSICIÓN GLOBAL EN WINDOW (ACCESO GARANTIZADO)
  // =====================================================
  window.abrirModal = abrirModal;
  window.cerrarModal = cerrarModal;
  window.mostrarToast = mostrarToast;
  window.navegarVista = navegarVista;
  window.cambiarTabAdmin = cambiarTabAdmin;
  window.abrirAdminSidebarMobile = abrirAdminSidebarMobile;
  window.cerrarAdminSidebarMobile = cerrarAdminSidebarMobile;
  window.abrirCarrito = abrirCarrito;
  window.cerrarCarrito = cerrarCarrito;
  window.toggleDescription = toggleDescription;
  window.addToCart = addToCart;
  window.incrementarCantidad = incrementarCantidad;
  window.decrementarCantidad = decrementarCantidad;
  window.removeFromCart = removeFromCart;
  window.abrirModalNuevoProducto = abrirModalNuevoProducto;
  window.abrirModalEditarProducto = abrirModalEditarProducto;
  window.abrirModalEliminarProducto = abrirModalEliminarProducto;
  window.abrirModalNuevoCategoria = abrirModalNuevoCategoria;
  window.abrirModalEditarCategoria = abrirModalEditarCategoria;
  window.abrirModalEliminarCategoria = abrirModalEliminarCategoria;
  window.abrirModalActualizarStock = abrirModalActualizarStock;
  window.cambiarEstadoPedido = cambiarEstadoPedido;
  window.confirmarPedido = confirmarPedido;
  window.verHistorialUsuario = verHistorialUsuario;

  // =====================================================
  // VINCULACIÓN DE EVENT LISTENERS (SIN DUPLICACIÓN)
  // =====================================================

  // Navegación de vistas (Tienda vs Admin)
  const navBtnAdmin = document.getElementById("nav-btn-admin");
  if (navBtnAdmin) navBtnAdmin.addEventListener("click", () => navegarVista("admin"));

  const heroBtnAdmin = document.getElementById("hero-btn-admin");
  if (heroBtnAdmin) heroBtnAdmin.addEventListener("click", () => navegarVista("admin"));

  const btnVolverTienda = document.getElementById("btn-volver-tienda");
  if (btnVolverTienda) btnVolverTienda.addEventListener("click", () => navegarVista("tienda"));

  const topbarBtnTienda = document.getElementById("topbar-btn-tienda");
  if (topbarBtnTienda) topbarBtnTienda.addEventListener("click", () => navegarVista("tienda"));

  const brandLink = document.getElementById("brand-link");
  if (brandLink) brandLink.addEventListener("click", (e) => {
    e.preventDefault();
    navegarVista("tienda");
  });

  const navLinkInicio = document.getElementById("nav-link-inicio");
  if (navLinkInicio) navLinkInicio.addEventListener("click", (e) => {
    e.preventDefault();
    navegarVista("tienda");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  const navLinkProductos = document.getElementById("nav-link-productos");
  if (navLinkProductos) navLinkProductos.addEventListener("click", (e) => {
    e.preventDefault();
    navegarVista("tienda");
    const prodSec = document.getElementById("productos-section");
    if (prodSec) prodSec.scrollIntoView({ behavior: "smooth" });
  });

  const mobileNavToggle = document.getElementById("mobile-nav-toggle");
  const storeNav = document.getElementById("store-nav");
  if (mobileNavToggle && storeNav) {
    mobileNavToggle.addEventListener("click", () => {
      storeNav.classList.toggle("open");
      storeNav.classList.toggle("active");
    });
  }

  // Sidebar admin tabs
  document.querySelectorAll(".admin-nav-item[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.getAttribute("data-tab");
      if (tab) cambiarTabAdmin(tab);
    });
  });

  // Sidebar responsive para móviles
  const btnToggleAdminSidebar = document.getElementById("btn-toggle-admin-sidebar");
  const adminSidebarClose = document.getElementById("admin-sidebar-close");
  const adminSidebarOverlay = document.getElementById("admin-sidebar-overlay");

  if (btnToggleAdminSidebar) btnToggleAdminSidebar.addEventListener("click", abrirAdminSidebarMobile);
  if (adminSidebarClose) adminSidebarClose.addEventListener("click", cerrarAdminSidebarMobile);
  if (adminSidebarOverlay) adminSidebarOverlay.addEventListener("click", cerrarAdminSidebarMobile);

  // Carrito drawer
  if (openCartBtn) openCartBtn.addEventListener("click", abrirCarrito);
  if (closeCartBtn) closeCartBtn.addEventListener("click", cerrarCarrito);
  if (cartOverlay) cartOverlay.addEventListener("click", cerrarCarrito);

  const btnVaciar = document.getElementById("vaciar-carrito");
  if (btnVaciar) {
    btnVaciar.addEventListener("click", () => {
      localStorage.removeItem("cart");
      updateCartUI();
      mostrarToast("Carrito vaciado correctamente", "info");
    });
  }

  // Realizar compra (Checkout)
  const btnRealizarCompra = document.getElementById("realizar-compra");
  if (btnRealizarCompra) {
    btnRealizarCompra.addEventListener("click", async () => {
      const cart = JSON.parse(localStorage.getItem("cart")) || [];

      if (cart.length === 0) {
        mostrarToast("Tu carrito está vacío", "warning");
        return;
      }

      const pedido = {
        usuario: { id: 1 },
        detalles: cart.map((item) => ({
          cantidad: item.quantity,
          producto: { id: item.id }
        }))
      };

      try {
        const response = await fetch(`${API_URL}/pedidos`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pedido)
        });

        if (!response.ok) {
          let mensaje = "No se pudo crear el pedido";
          try {
            const errorBackend = await response.json();
            if (errorBackend.mensaje) mensaje = errorBackend.mensaje;
          } catch (error) {
            console.error(error);
          }
          throw new Error(mensaje);
        }

        const pedidoCreado = await response.json();

        const modalTotal = document.getElementById("modal-total");
        if (modalTotal) {
          modalTotal.textContent = formatearMoneda(pedidoCreado.total);
        }

        compraExitosaModal.show();

        localStorage.removeItem("cart");
        updateCartUI();

        cargarProductosDesdeAPI();
        renderizarAdminPedidos();
        renderizarAdminStock();
        renderizarDashboard();

      } catch (error) {
        console.error("Error al realizar la compra:", error);
        mostrarToast(error.message, "error");
      }
    });
  }

  // Botón "+ Nuevo Producto"
  const btnNuevoProducto = document.getElementById("btn-nuevo-producto");
  if (btnNuevoProducto) {
    btnNuevoProducto.addEventListener("click", abrirModalNuevoProducto);
  }

  // Previsualización y validación al seleccionar imagen del producto
  const prodImagenFile = document.getElementById("prod-imagen-file");
  if (prodImagenFile) {
    prodImagenFile.addEventListener("change", function () {
      const file = this.files && this.files[0];
      const alerta = document.getElementById("modal-producto-alerta");
      const infoBox = document.getElementById("prod-imagen-info");
      const previewImg = document.getElementById("prod-imagen-preview");
      const nombreSpan = document.getElementById("prod-imagen-nombre");

      if (!file) {
        const currentUrl = document.getElementById("prod-imagen-url").value;
        if (currentUrl) {
          if (infoBox) infoBox.style.display = "flex";
          if (previewImg) previewImg.src = currentUrl;
          if (nombreSpan) {
            const parts = currentUrl.split("/");
            nombreSpan.textContent = "Imagen actual: " + parts[parts.length - 1];
          }
        } else {
          if (infoBox) infoBox.style.display = "none";
        }
        return;
      }

      const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
      const allowedExts = [".jpg", ".jpeg", ".png", ".webp"];
      const fileNameLower = file.name.toLowerCase();
      const hasValidExt = allowedExts.some((ext) => fileNameLower.endsWith(ext));

      if (!allowedTypes.includes(file.type) && !hasValidExt) {
        mostrarToast("Formato de imagen inválido. Solo se admiten archivos JPG, PNG y WEBP.", "error");
        if (alerta) {
          alerta.textContent = "Formato de imagen inválido. Solo se admiten archivos JPG, PNG y WEBP.";
          alerta.classList.remove("d-none");
        }
        this.value = "";
        return;
      }

      const maxSize = 5 * 1024 * 1024; // 5 MB
      if (file.size > maxSize) {
        mostrarToast("La imagen supera el límite máximo permitido de 5 MB.", "error");
        if (alerta) {
          alerta.textContent = "La imagen supera el límite máximo permitido de 5 MB.";
          alerta.classList.remove("d-none");
        }
        this.value = "";
        return;
      }

      if (alerta) alerta.classList.add("d-none");

      if (infoBox) infoBox.style.display = "flex";
      const sizeKb = (file.size / 1024).toFixed(1);
      if (nombreSpan) nombreSpan.textContent = `Archivo seleccionado: ${file.name} (${sizeKb} KB)`;
      if (previewImg) previewImg.src = URL.createObjectURL(file);
    });
  }

  // Formulario Producto (Crear / Editar)
  const formProducto = document.getElementById("form-producto");
  if (formProducto) {
    formProducto.addEventListener("submit", async (e) => {
      e.preventDefault();

      const id = document.getElementById("prod-id").value;
      const nombre = document.getElementById("prod-nombre").value.trim();
      const categoria = document.getElementById("prod-categoria").value.trim();
      const descripcion = document.getElementById("prod-descripcion").value.trim();
      const precio = parseFloat(document.getElementById("prod-precio").value);
      const stock = parseInt(document.getElementById("prod-stock").value, 10);
      const stockMinimo = parseInt(document.getElementById("prod-stock-minimo").value, 10);

      const alerta = document.getElementById("modal-producto-alerta");

      if (!nombre || !categoria) {
        if (alerta) {
          alerta.textContent = "El nombre y la categoría son obligatorios.";
          alerta.classList.remove("d-none");
        }
        return;
      }

      if (isNaN(precio) || precio <= 0) {
        if (alerta) {
          alerta.textContent = "El precio debe ser un número mayor a 0.";
          alerta.classList.remove("d-none");
        }
        return;
      }

      if (isNaN(stock) || stock < 0) {
        if (alerta) {
          alerta.textContent = "El stock debe ser mayor o igual a 0.";
          alerta.classList.remove("d-none");
        }
        return;
      }

      if (isNaN(stockMinimo) || stockMinimo < 0) {
        if (alerta) {
          alerta.textContent = "El stock mínimo debe ser mayor o igual a 0.";
          alerta.classList.remove("d-none");
        }
        return;
      }

      // Procesar imagen: si seleccionó un nuevo archivo desde la computadora, subirlo primero
      let imagenUrl = document.getElementById("prod-imagen-url").value.trim();
      const fileInput = document.getElementById("prod-imagen-file");

      if (fileInput && fileInput.files && fileInput.files[0]) {
        const file = fileInput.files[0];

        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
        const allowedExts = [".jpg", ".jpeg", ".png", ".webp"];
        const fileNameLower = file.name.toLowerCase();
        const hasValidExt = allowedExts.some((ext) => fileNameLower.endsWith(ext));

        if (!allowedTypes.includes(file.type) && !hasValidExt) {
          mostrarToast("Formato de imagen inválido. Solo se admiten archivos JPG, PNG y WEBP.", "error");
          if (alerta) {
            alerta.textContent = "Formato de imagen inválido. Solo se admiten archivos JPG, PNG y WEBP.";
            alerta.classList.remove("d-none");
          }
          return;
        }

        if (file.size > 5 * 1024 * 1024) {
          mostrarToast("La imagen supera el límite máximo permitido de 5 MB.", "error");
          if (alerta) {
            alerta.textContent = "La imagen supera el límite máximo permitido de 5 MB.";
            alerta.classList.remove("d-none");
          }
          return;
        }

        const formData = new FormData();
        formData.append("file", file);

        try {
          const uploadResp = await fetch(`${API_URL}/productos/upload`, {
            method: "POST",
            body: formData
          });

          if (!uploadResp.ok) {
            let errorMsg = "Error al subir la imagen del producto";
            try {
              const errData = await uploadResp.json();
              if (errData.error) errorMsg = errData.error;
            } catch (_) {}
            throw new Error(errorMsg);
          }

          const uploadData = await uploadResp.json();
          imagenUrl = uploadData.url;
        } catch (uploadErr) {
          console.error("Error al subir archivo:", uploadErr);
          mostrarToast(uploadErr.message, "error");
          if (alerta) {
            alerta.textContent = uploadErr.message;
            alerta.classList.remove("d-none");
          }
          return;
        }
      }

      if (alerta) alerta.classList.add("d-none");

      const productoPayload = {
        nombre,
        categoria,
        descripcion,
        precio,
        imagenUrl: imagenUrl || null,
        stock,
        stockMinimo
      };

      try {
        const url = id ? `${API_URL}/productos/${id}` : `${API_URL}/productos`;
        const method = id ? "PUT" : "POST";

        const response = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(productoPayload)
        });

        if (!response.ok) {
          let errorMsg = "Error al guardar el producto";
          try {
            const errorJson = await response.json();
            if (errorJson.mensaje) errorMsg = errorJson.mensaje;
          } catch (parseErr) {
            console.error(parseErr);
          }
          throw new Error(errorMsg);
        }

        productoModal.hide();
        mostrarToast(id ? "Producto modificado con éxito." : "Producto creado con éxito.", "success");

        renderizarAdminProductos();
        renderizarAdminStock();
        cargarProductosDesdeAPI();
        renderizarDashboard();

      } catch (err) {
        if (alerta) {
          alerta.textContent = err.message;
          alerta.classList.remove("d-none");
        } else {
          mostrarToast(err.message, "error");
        }
      }
    });
  }

  // Confirmar Eliminación Producto
  const btnConfirmarEliminar = document.getElementById("btn-confirmar-eliminar");
  if (btnConfirmarEliminar) {
    btnConfirmarEliminar.addEventListener("click", async () => {
      if (!idProductoAEliminar) return;

      try {
        const response = await fetch(`${API_URL}/productos/${idProductoAEliminar}`, {
          method: "DELETE"
        });

        if (!response.ok) {
          let errorMsg = "No se pudo eliminar el producto.";
          try {
            const errorJson = await response.json();
            if (errorJson.mensaje) errorMsg = errorJson.mensaje;
          } catch (e) {
            console.error(e);
          }
          throw new Error(errorMsg);
        }

        confirmarEliminarModal.hide();
        idProductoAEliminar = null;

        mostrarToast("Producto eliminado correctamente.", "success");

        renderizarAdminProductos();
        renderizarAdminStock();
        cargarProductosDesdeAPI();
        renderizarDashboard();

      } catch (err) {
        confirmarEliminarModal.hide();
        mostrarToast(err.message, "error");
      }
    });
  }

  // Botón "+ Nueva Categoría"
  const btnNuevaCategoria = document.getElementById("btn-nueva-categoria");
  if (btnNuevaCategoria) {
    btnNuevaCategoria.addEventListener("click", abrirModalNuevoCategoria);
  }

  // Formulario Categoría (Crear / Editar)
  const formCategoria = document.getElementById("form-categoria");
  if (formCategoria) {
    formCategoria.addEventListener("submit", async (e) => {
      e.preventDefault();

      const id = document.getElementById("cat-id").value;
      const nombre = document.getElementById("cat-nombre").value.trim();
      const alerta = document.getElementById("modal-categoria-alerta");

      if (!nombre) {
        if (alerta) {
          alerta.textContent = "El nombre de la categoría es obligatorio.";
          alerta.classList.remove("d-none");
        }
        return;
      }

      if (alerta) alerta.classList.add("d-none");

      try {
        const url = id ? `${API_URL}/categorias/${id}` : `${API_URL}/categorias`;
        const method = id ? "PUT" : "POST";

        const response = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nombre })
        });

        if (!response.ok) {
          let errorMsg = "Error al guardar la categoría";
          try {
            const errorJson = await response.json();
            if (errorJson.mensaje) errorMsg = errorJson.mensaje;
          } catch (e) {
            console.error(e);
          }
          throw new Error(errorMsg);
        }

        categoriaModal.hide();
        mostrarToast(id ? "Categoría modificada con éxito." : "Categoría creada con éxito.", "success");

        renderizarAdminCategorias();
        cargarCategoriasDesdeAPI();
        poblarSelectCategorias();
        cargarProductosDesdeAPI();
        renderizarAdminProductos();
        renderizarDashboard();

      } catch (err) {
        if (alerta) {
          alerta.textContent = err.message;
          alerta.classList.remove("d-none");
        } else {
          mostrarToast(err.message, "error");
        }
      }
    });
  }

  // Confirmar Eliminación Categoría
  const btnConfirmarEliminarCategoria = document.getElementById("btn-confirmar-eliminar-categoria");
  if (btnConfirmarEliminarCategoria) {
    btnConfirmarEliminarCategoria.addEventListener("click", async () => {
      if (!idCategoriaAEliminar) return;

      try {
        const response = await fetch(`${API_URL}/categorias/${idCategoriaAEliminar}`, {
          method: "DELETE"
        });

        if (!response.ok) {
          let errorMsg = "No se pudo eliminar la categoría.";
          try {
            const errorJson = await response.json();
            if (errorJson.mensaje) errorMsg = errorJson.mensaje;
          } catch (e) {
            console.error(e);
          }
          throw new Error(errorMsg);
        }

        confirmarEliminarCategoriaModal.hide();
        idCategoriaAEliminar = null;

        mostrarToast("Categoría eliminada correctamente.", "success");

        renderizarAdminCategorias();
        cargarCategoriasDesdeAPI();
        poblarSelectCategorias();
        renderizarDashboard();

      } catch (err) {
        confirmarEliminarCategoriaModal.hide();
        mostrarToast(err.message, "error");
      }
    });
  }

  // Formulario Stock (Reposición / Agregar unidades)
  const formStock = document.getElementById("form-stock");
  if (formStock) {
    formStock.addEventListener("submit", async (e) => {
      e.preventDefault();

      const id = document.getElementById("stock-prod-id").value;
      const inputVal = document.getElementById("stock-cantidad-agregar").value.trim();
      const alerta = document.getElementById("modal-stock-alerta");

      const cantidadAAgregar = Number(inputVal);

      if (!inputVal || isNaN(cantidadAAgregar) || !Number.isInteger(cantidadAAgregar) || cantidadAAgregar <= 0) {
        if (alerta) {
          alerta.textContent = "La cantidad a agregar debe ser un número entero mayor a 0.";
          alerta.classList.remove("d-none");
        }
        return;
      }

      if (alerta) alerta.classList.add("d-none");

      try {
        const resProd = await fetch(`${API_URL}/productos/${id}`);
        if (!resProd.ok) throw new Error("No se pudo obtener la información actual del producto");

        const prod = await resProd.json();
        const stockActual = prod.stock != null ? Number(prod.stock) : 0;
        const nuevoStock = stockActual + cantidadAAgregar;

        const payload = {
          nombre: prod.nombre,
          categoria: prod.categoria,
          descripcion: prod.descripcion,
          precio: prod.precio,
          imagenUrl: prod.imagenUrl,
          stock: nuevoStock,
          stockMinimo: prod.stockMinimo != null ? prod.stockMinimo : 5
        };

        const updateRes = await fetch(`${API_URL}/productos/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        if (!updateRes.ok) {
          let errorMsg = "Error al actualizar el stock";
          try {
            const errJson = await updateRes.json();
            if (errJson.mensaje) errorMsg = errJson.mensaje;
          } catch (pe) {
            console.error(pe);
          }
          throw new Error(errorMsg);
        }

        stockModal.hide();
        mostrarToast(`Stock actualizado correctamente. Nuevo stock: ${nuevoStock}`, "success");

        renderizarAdminStock();
        renderizarAdminProductos();
        cargarProductosDesdeAPI();
        renderizarDashboard();

      } catch (err) {
        if (alerta) {
          alerta.textContent = err.message;
          alerta.classList.remove("d-none");
        } else {
          mostrarToast(err.message, "error");
        }
      }
    });
  }

  // Delegación de cierre de modales por clic en backdrop o botón close
  document.addEventListener("click", (e) => {
    const dismissBtn = e.target.closest('[data-bs-dismiss="modal"], .modal-close');
    if (dismissBtn) {
      const modal = dismissBtn.closest(".modal-wrapper, .modal-backdrop-custom");
      if (modal) {
        cerrarModal(modal.id);
        return;
      }
    }

    if (e.target.classList.contains("modal-wrapper") && (e.target.classList.contains("active") || e.target.classList.contains("show"))) {
      cerrarModal(e.target.id);
    } else if (e.target.classList.contains("modal-backdrop")) {
      const modal = e.target.closest(".modal-wrapper");
      if (modal) {
        cerrarModal(modal.id);
      }
    }
  });

  // Cierre de modal o carrito con tecla Escape
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      cerrarCarrito();
      const modalAbierto = document.querySelector(".modal-wrapper.active, .modal-wrapper.show, .modal-backdrop-custom.show");
      if (modalAbierto) {
        cerrarModal(modalAbierto.id);
      }
      cerrarAdminSidebarMobile();
    }
  });

  // =====================================================
  // INICIALIZACIÓN DE LA APLICACIÓN
  // =====================================================
  updateCartUI();
  cargarCategoriasDesdeAPI();
  cargarProductosDesdeAPI();

});
