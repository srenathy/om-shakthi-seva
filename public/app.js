const $ = (q) => document.querySelector(q),
  dlg = $("dialog"),
  demo = location.protocol === "file:" || !!window.art,
  esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;"),
  money = (v) => "₹" + Number(v).toLocaleString("en-IN"),
  icon = (n) => '<i data-lucide="' + n + '"></i>',
  icons = () => lucide.createIcons(),
  btn = (t, f, c = "") =>
    '<button type="button" class="' +
    c +
    '" onclick="' +
    f +
    '">' +
    t +
    "</button>",
  pic = (g) =>
    '<img class="thumb" alt="" src="' +
    esc(window.art?.[g.image] || g.image) +
    '">',
  modes = ["Cash", "UPI", "Card", "Bank"],
  names = [
    "New Bill",
    "Dashboard",
    "Bill History",
    "Donations",
    "Bookings",
    "Devotees",
    "Expenses",
    "Reports",
    "Day Closing",
    "Deities",
    "Poojas",
    "Staff",
    "Settings",
  ],
  symbols =
    "receipt-text layout-dashboard history hand-heart calendar-days users wallet chart-column clipboard-check flower-2 flame user-cog settings".split(
      " ",
    ),
  logo =
    '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2">' +
    [-68, -35, 0, 35, 68]
      .map(
        (r) =>
          '<path transform="rotate(' +
          r +
          ' 32 50)" d="M32 50Q14 32 32 8Q50 32 32 50Z"/>',
      )
      .join("") +
    '<path d="M7 49Q32 62 57 49M21 59H43"/></svg>';
let s,
  u,
  staff,
  page = -1,
  god = 0,
  cart = [],
  person = {},
  mode = "Cash",
  from = today(),
  to = today(),
  busy = false;
function modal(title, body) {
  dlg.classList.remove("login");
  dlg.innerHTML =
    '<div class="spread"><h2>' +
    title +
    "</h2>" +
    btn(icon("x"), "dlg.close()", "link") +
    "</div>" +
    body;
  dlg.showModal();
  icons();
}
// Keep existing local records. Use IndexedDB when browser storage is full.
let demoStore;
async function browserRecord(value) {
  if (!demoStore) {
    const db = await new Promise((resolve, reject) => {
      const open = indexedDB.open("om-shakthi-demo", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("records");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    demoStore = db;
  }
  return new Promise((resolve, reject) => {
    const tx = demoStore.transaction(
      "records",
      value === undefined ? "readonly" : "readwrite",
    );
    const store = tx.objectStore("records");
    const request =
      value === undefined ? store.get("om-demo") : store.put(value, "om-demo");
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
let useDatabase = false;
async function loadDemo() {
  let saved;
  try {
    saved = await browserRecord();
  } catch {
    if (useDatabase)
      throw Error(
        "Stored records are unavailable. Reopen the app in the original browser.",
      );
  }
  if (saved !== undefined) useDatabase = true;
  if (!useDatabase) {
    try {
      saved = localStorage.getItem("om-demo");
    } catch {
      if (!demoStore)
        throw Error(
          "This preview blocks browser storage. Download the HTML and open it in a regular browser tab.",
        );
    }
  }
  return saved ? JSON.parse(saved) : initial();
}
async function saveDemo(current) {
  const value = JSON.stringify(current);
  if (!useDatabase) {
    try {
      localStorage.setItem("om-demo", value);
      if (localStorage.getItem("om-demo") === value) return;
    } catch {}
  }
  try {
    await browserRecord(value);
    useDatabase = true;
    if ((await browserRecord()) === value) return;
  } catch {}
  throw Error(
    "Could not verify the save. Browser storage may be full or blocked. Keep this form open and retry without a photo, or use a regular browser tab.",
  );
}
function formError(message) {
  let error = dlg.querySelector('[role="alert"]');
  if (!error) {
    error = document.createElement("p");
    error.setAttribute("role", "alert");
    dlg.append(error);
  }
  error.textContent = message;
  error.scrollIntoView({ block: "nearest" });
}
function signIn() {
  if (u) return go(0);
  form(
    "Staff login",
    [
      ["name", "Staff ID / Username", "text", 1],
      ["password", "Password", "password", 1],
    ],
    {},
    (d) => run("login", { name: d.name.trim(), password: d.password }),
    "Sign in",
  );
  const f = dlg.querySelector("form");
  dlg.classList.add("login");
  f.elements.name.autocomplete = "username";
  f.elements.password.autocomplete = "current-password";
  f.elements.password.insertAdjacentHTML(
    "afterend",
    '<button type="button" class="eye" aria-label="Show password">' +
      icon("eye") +
      "</button>",
  );
  const eye = f.querySelector(".eye");
  eye.onclick = () => {
    const hide = f.elements.password.type === "text";
    f.elements.password.type = hide ? "password" : "text";
    eye.setAttribute("aria-label", hide ? "Show password" : "Hide password");
    eye.innerHTML = icon(hide ? "eye" : "eye-off");
    icons();
  };
  f.insertAdjacentHTML(
    "afterbegin",
    '<div class="seal">' + logo + "<h1>" + esc(s.settings.name) + "</h1></div>",
  );
  f.insertAdjacentHTML(
    "beforeend",
    demo
      ? '<div class="practice"><b>Practice login</b><p>Use <strong>admin</strong> or a saved staff ID with password <strong>demo</strong>. This browser demo is not secure. Use sample data only.</p>' +
          btn("Fill demo admin", "fillAdmin()", "link") +
          "</div>"
      : "<p>Need access or a password reset? Contact your temple administrator.</p>",
  );
  icons();
  f.elements.name.focus();
}
function fillAdmin() {
  const f = dlg.querySelector("form");
  f.elements.name.value = "admin";
  f.elements.password.value = "demo";
}
function permissionsFor(i) {
  const account = staff[i];
  const selected = grants(account.role, account.profile?.permissions);
  const labels = {
    0: "Create bills",
    1: "Dashboard and transactions",
    2: "Bill history",
    3: "Donations",
    4:
      account.role === "Priest"
        ? "Booking schedule only"
        : "Bookings and collections",
    5: "Devotees",
    6: "Expenses",
    7: "Financial reports",
    9: "Manage deities",
    10: "Manage poojas and prices",
    11: "Review and approve salaries",
    13: "Cancel visible transactions",
  };
  modal(
    "Manage permissions",
    '<p class="work-note">' +
      esc(account.name) +
      " · " +
      esc(account.role) +
      '</p><div class="rights">' +
      optionalPages
        .map(
          (n) =>
            '<label><input type="checkbox" value="' +
            n +
            '" ' +
            (selected.includes(n) ? "checked" : "") +
            ">" +
            labels[n] +
            "</label>",
        )
        .join("") +
      "</div><br>" +
      btn("Role defaults", "resetGrants(" + i + ")", "link") +
      btn("Save permissions", "saveGrants(" + i + ")", "primary full"),
  );
}
function resetGrants(i) {
  const list = grants(staff[i].role);
  dlg
    .querySelectorAll("input")
    .forEach((x) => (x.checked = list.includes(+x.value)));
}
async function saveGrants(i) {
  const x = staff[i];
  const permissions = Array.from(
    dlg.querySelectorAll("input:checked"),
    (el) => +el.value,
  );
  if (!permissions.some((n) => n < 13))
    return formError("Select at least one screen.");
  if (
    await run("staff", {
      ...x.profile,
      name: x.name,
      role: x.role,
      edit: true,
      permissions,
    })
  ) {
    const msg = document.createElement("p");
    msg.className = "work-note";
    msg.textContent =
      "Permissions saved for " +
      x.name +
      ". Sign in again to apply the changes.";
    $(".wrap .toolbar").after(msg);
  }
}
async function run(action = "read", data = {}) {
  if (busy) return false;
  busy = true;
  try {
    let req = { action, data, version: s?.version };
    if (demo) {
      const current = await loadDemo();
      if (action === "login") {
        const row =
          data.name === "admin"
            ? { name: "admin", role: "Admin" }
            : current.staff?.find((x) => x.name === data.name);
        check(
          row && row.profile?.status !== "Inactive" && data.password === "demo",
          "Incorrect practice login or inactive account.",
        );
        u = {
          name: row.name,
          role: row.role,
          permissions: grants(row.role, row.profile?.permissions),
        };
      } else if (action === "logout") u = null;
      else if (action === "staff") {
        check(
          u?.role === "Admin" && data.name !== "admin",
          "Use another staff ID. The practice administrator uses admin.",
        );
        const list = (current.staff ??= []);
        const old = list.find((x) => x.name === data.name);
        check(!!old === !!data.edit, "Check staff ID. It must be unique.");
        if (old) Object.assign(old, profile(data));
        else list.push(profile(data));
        await saveDemo(current);
      } else if (action !== "read") {
        change(current, req, u.name, u.role, u.permissions);
        await saveDemo(current);
      }
      staff = u?.role === "Admin" ? current.staff || [] : [];
      s = u ? restrict(current, u) : publicView(current);
    } else {
      let res = await (
        await fetch("/api", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Temple": "1" },
          body: JSON.stringify(req),
        })
      ).json();
      if (res.error) throw Error(res.error);
      ({ s, u, staff } = res);
    }
    if (action === "staff" && u)
      check(
        staff.some(
          (x) => x.name === data.name && x.profile?.fullname === data.fullname,
        ),
        "Could not verify this profile. Please refresh the directory.",
      );
    dlg.close();
    if (action === "login" || !u) dlg.replaceChildren();
    if (!u) {
      page = -1;
      staff = [];
      cart = [];
      person = {};
      staffTab = 0;
      mode = "Cash";
      god = 0;
      s ??= publicView(initial());
      render();
      if (!["read", "logout"].includes(action)) {
        signIn();
        formError("Session expired. Sign in again.");
      }
      return false;
    }
    if (action === "login") page = names.findIndex((_, i) => allowed(i));
    render();
    return true;
  } catch (e) {
    if (dlg.open) formError(e.message);
    else modal("Could not save", "<p>" + esc(e.message) + "</p>");
    return false;
  } finally {
    busy = false;
  }
}
function go(i) {
  if (!u) return signIn();
  if (i === -1) return run("logout");
  page = allowed(i) ? i : names.findIndex((_, n) => allowed(n));
  window.scrollTo(0, 0);
  render();
}
let slideTimer,
  slideIndex = 0,
  paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
function carousel() {
  const list = s.deities.filter((g) => !g.hidden);
  if (!list.length) {
    list.push(initial().deities[0]);
  }
  slideIndex %= list.length;
  $("#app").innerHTML = `<section class="show" aria-label="Deity slideshow">
 <div class="scene"></div>
 <div class="mast spread"><div class="row">${logo}${esc(s.settings.name)}</div>${btn("Billing & admin", "signIn()", "enter")}</div>
 <div class="caption"><div class="ornament">✦</div><h1></h1></div>
 ${
   list.length > 1
     ? `<button class="prev" aria-label="Previous image">${icon("chevron-left")}</button>
 <button class="next" aria-label="Next image">${icon("chevron-right")}</button>
 <div class="controls row">${list.map((g, i) => `<button aria-label="Show ${esc(g.name)}" data-slide="${i}"></button>`).join("")}<button class="toggle"></button></div>`
     : ""
 }
 </section>`;
  const show = (i) => {
    clearTimeout(slideTimer);
    slideIndex = (i + list.length) % list.length;
    const g = list[slideIndex],
      scene = $(".scene");
    const img = new Image();
    img.alt = g.name;
    img.src = window.art?.[g.image] || g.image;
    scene.replaceChildren(img);
    scene.style.setProperty("--art", 'url("' + img.src + '")');
    $(".caption h1").textContent = g.name;
    if (list.length === 1) return;
    document
      .querySelectorAll("[data-slide]")
      .forEach((b, j) => b.setAttribute("aria-current", j === slideIndex));
    schedule();
  };
  function schedule() {
    clearTimeout(slideTimer);
    const toggle = $(".toggle");
    toggle.innerHTML = icon(paused ? "play" : "pause");
    toggle.setAttribute(
      "aria-label",
      paused ? "Play slideshow" : "Pause slideshow",
    );
    icons();
    if (!paused) slideTimer = setTimeout(() => show(slideIndex + 1), 5000);
  }
  if (list.length > 1) {
    $(".prev").onclick = () => show(slideIndex - 1);
    $(".next").onclick = () => show(slideIndex + 1);
    $(".toggle").onclick = () => {
      paused = !paused;
      schedule();
    };
    document
      .querySelectorAll("[data-slide]")
      .forEach((b, i) => (b.onclick = () => show(i)));
    let start;
    $(".show").ontouchstart = (e) => (start = e.touches[0].clientX);
    $(".show").ontouchend = (e) => {
      const diff = start - e.changedTouches[0].clientX;
      if (Math.abs(diff) > 55) show(slideIndex + Math.sign(diff));
    };
  }
  show(slideIndex);
}
function render() {
  clearTimeout(slideTimer);
  if (!u || page === -1) return carousel();
  if (!s.deities.some((g) => g.id === god && !g.hidden))
    god = s.deities.find((g) => !g.hidden)?.id;
  $("#app").innerHTML =
    '<aside><div class="brand">' +
    logo +
    "<div>Om Shakthi<span>Seva</span></div></div>" +
    btn(icon("log-out") + "Sign out", "run('logout')") +
    names
      .map((n, i) =>
        !allowed(i)
          ? ""
          : ({
              0: "<small>COUNTER</small>",
              6: "<small>ACCOUNTS</small>",
              9: "<small>MANAGEMENT</small>",
            }[i] || "") +
            btn(
              icon(symbols[i]) + n,
              "go(" + i + ")",
              page === i ? "active" : "",
            ),
      )
      .join("") +
    "</aside><main onclick=\"if(!event.target.closest('.mobile'))$('aside').classList.remove('open')\"><header><div class=\"row\">" +
    btn(icon("menu"), "$('aside').classList.toggle('open')", "link mobile") +
    "<h1>" +
    names[page] +
    '</h1></div><div class="row"><div class="date">' +
    icon("calendar-days") +
    " &nbsp; " +
    new Date(today()).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "long",
      year: "numeric",
    }) +
    '</div><span class="avatar">' +
    esc(u.name[0].toUpperCase()) +
    "</span><div><b>" +
    esc(u.name) +
    "</b><br><small>" +
    u.role +
    '</small></div></div></header><div class="wrap"></div></main>';
  if (s.payment?.status === "Disabled" && mode === "UPI") mode = "Cash";
  if (page === 0) billing();
  else other();
  icons();
}
function billing() {
  $(".wrap").innerHTML =
    '<div class="layout"><section><h2><span class="step">1</span>Select deity</h2><select class="choose" aria-label="Select deity" onchange="god=Number(this.value);tiles(document.querySelector(&quot;.search input&quot;).value)">' +
    s.deities
      .filter((g) => !g.hidden)
      .map(
        (g) =>
          '<option value="' +
          g.id +
          '" ' +
          (g.id === god ? "selected" : "") +
          ">" +
          esc(g.name) +
          "</option>",
      )
      .join("") +
    '</select><div class="spread"><h2><span class="step">2</span>Select pooja</h2><div class="search">' +
    icon("search") +
    '<input aria-label="Search poojas" placeholder="Search poojas" oninput="tiles(this.value)"></div></div><div class="grid"></div></section><section class="panel bill"></section></div><div class="jump mobile"></div>';
  tiles();
  basket();
}
function tiles(q = "") {
  $(".grid").innerHTML =
    s.services
      .filter(
        (p) =>
          god != null &&
          !p.hidden &&
          (p.deity === "All" || p.deity == god) &&
          p.name.toLowerCase().includes(q.toLowerCase()),
      )
      .map((p) =>
        btn(
          '<span class="symbol">' +
            icon(
              [
                "flower-2",
                "sparkles",
                "droplets",
                "flame",
                "sun",
                "car-front",
                "utensils",
                "flame-kindling",
                "flower",
              ][p.id] || "flower-2",
            ) +
            "</span><strong>" +
            esc(p.name) +
            "</strong><b>" +
            money(p.price) +
            '</b><span class="plus">' +
            icon("plus") +
            "</span>",
          "add(" + p.id + ")",
          "tile",
        ),
      )
      .join("") || "<p>No matching poojas</p>";
  icons();
}
function add(service) {
  let i = cart.findIndex((x) => x.service === service && x.deity === god);
  if (i >= 0) qty(i, 1);
  else cart.push({ service, deity: god, qty: 1 });
  basket();
}
function qty(i, n) {
  cart[i].qty = Math.min(999, cart[i].qty + n);
  if (!cart[i].qty) cart.splice(i, 1);
  basket();
}
function clearBill() {
  cart = [];
  person = {};
  mode = "Cash";
  basket();
}
function basket() {
  let total = 0,
    items = cart
      .map((x, i) => {
        let p = s.services.find((p) => p.id === x.service),
          g = s.deities.find((g) => g.id === x.deity);
        total += p.price * x.qty;
        return (
          '<div class="item line"><div class="spread"><b>' +
          esc(p.name) +
          "</b><b>" +
          money(p.price * x.qty) +
          "</b></div><small>" +
          esc(g.name) +
          " · " +
          money(p.price) +
          ' each</small><div class="row">' +
          btn("−", "qty(" + i + ",-1)", "tiny") +
          x.qty +
          btn("+", "qty(" + i + ",1)", "tiny") +
          "</div></div>"
        );
      })
      .join("");
  $(".bill").innerHTML =
    '<div class="spread head"><h2>' +
    icon("receipt-text") +
    " &nbsp;Current bill</h2>" +
    btn("Clear", "if(confirm('Clear current bill?'))clearBill()", "link") +
    '</div><div class="line spread"><div class="row">' +
    icon("user-round") +
    "<div><b>" +
    esc(person.name || "Devotee details") +
    "</b><br><small>" +
    esc(person.phone || "Optional") +
    "</small></div></div>" +
    btn(person.name ? "Edit" : "+ Add", "customer()", "link") +
    '</div><div class="items"><div class="spread muted"><span>POOJA (' +
    cart.length +
    ")</span> AMOUNT</div>" +
    (items ||
      '<div class="empty">' +
        icon("shopping-bag") +
        "<strong>No poojas added</strong>Select a pooja to add it here</div>") +
    '</div><div class="total"><div class="spread"><h2>Total amount</h2><b>' +
    money(total) +
    '</b></div><br><h3>Payment method</h3><div class="modes">' +
    modes
      .map((m, i) =>
        m === "UPI" && s.payment?.status === "Disabled"
          ? ""
          : btn(
              icon(["banknote", "qr-code", "credit-card", "landmark"][i]) + m,
              "mode=modes[" + i + "];basket()",
              mode === m ? "selected" : "",
            ),
      )
      .join("") +
    "</div>" +
    (mode === "UPI" ? qr(total) : "") +
    btn(icon("printer") + " Save & print", "checkout(true)", "primary full") +
    '<div style="margin-top:10px">' +
    btn("Save without printing", "checkout(false)", "full") +
    "</div></div>";
  $(".jump").innerHTML = total
    ? btn(
        "View bill · " + money(total),
        "$('.bill').scrollIntoView()",
        "primary full",
      )
    : "";
  icons();
}
async function checkout(printing) {
  if (!cart.length) return alert("Select a pooja first");
  const total = cart.reduce(
    (n, x) => n + s.services.find((p) => p.id === x.service).price * x.qty,
    0,
  );
  verifyPayment({ ...person, items: cart, mode }, total, async (d) => {
    if (await run("Bill", d)) {
      clearBill();
      receipt(s.records[0].id);
      if (printing) window.print();
    }
  });
}
function form(title, fields, old, submit, save = "Save") {
  modal(
    title,
    "<form>" +
      fields
        .map(([key, label, type = "text", required = false]) => {
          let v = old[key] ?? "",
            attr = ' name="' + key + '" ' + (required ? "required" : "");
          return (
            "<label>" +
            label +
            (Array.isArray(type)
              ? "<select" +
                attr +
                ">" +
                type
                  .map((t) => {
                    let [k, l] = Array.isArray(t) ? t : [t, t];
                    return (
                      '<option value="' +
                      esc(k) +
                      '" ' +
                      (k == v ? "selected" : "") +
                      ">" +
                      esc(l) +
                      "</option>"
                    );
                  })
                  .join("") +
                "</select>"
              : "<input " +
                attr +
                ' type="' +
                type +
                '" ' +
                (type === "number" ? 'min="0" step="1"' : "") +
                (type === "file"
                  ? 'accept="image/*"'
                  : 'value="' + esc(v) + '"') +
                ">") +
            "</label>"
          );
        })
        .join("") +
      '<button type="button" class="primary">' +
      save +
      "</button></form>",
  );
  const activeForm = dlg.querySelector("form");
  const saveButton = activeForm.querySelector("button.primary");
  activeForm.onsubmit = (e) => {
    e.preventDefault();
    saveButton.click();
  };
  activeForm.onkeydown = (e) => {
    if (
      e.key === "Enter" &&
      !e.isComposing &&
      e.target.matches("input:not([type=file])")
    ) {
      e.preventDefault();
      saveButton.click();
    }
  };
  saveButton.onclick = async () => {
    if (!activeForm.checkValidity()) {
      const field = activeForm.querySelector(":invalid");
      formError(
        field.closest("label").firstChild.textContent +
          " — " +
          field.validationMessage,
      );
      field.focus();
      return;
    }
    saveButton.disabled = true;
    try {
      let d = Object.fromEntries(new FormData(activeForm));
      if (d.photo) {
        if (d.photo.size) {
          try {
            let img = await createImageBitmap(d.photo),
              c = document.createElement("canvas");
            const scale = Math.min(
              1,
              (title.includes("staff") ? 320 : 1600) /
                Math.max(img.width, img.height),
            );
            c.width = Math.max(1, Math.round(img.width * scale));
            c.height = Math.max(1, Math.round(img.height * scale));
            const ctx = c.getContext("2d");
            ctx.fillStyle = "white";
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(img, 0, 0, c.width, c.height);
            d.image = c.toDataURL("image/jpeg", 0.86);
          } catch {
            return formError("Choose a valid image or clear the photo field.");
          }
        }
        delete d.photo;
      }
      await submit({ ...old, ...d });
    } catch (error) {
      formError(error.message);
    } finally {
      saveButton.disabled = false;
    }
  };
}
const contact = [
    ["name", "Name"],
    ["phone", "Mobile number", "tel"],
    ["gothra", "Gothra"],
    ["star", "Nakshatra"],
    ["rashi", "Rashi"],
  ],
  price = ["price", "Price (₹)", "number", 1],
  pay = ["mode", "Payment method", modes];
function customer() {
  form(
    "Devotee details",
    [...contact, ["dateOfPooja", "Pooja date", "date"]],
    person,
    (d) => {
      person = d;
      dlg.close();
      basket();
    },
    "Apply to bill",
  );
  $("input[name=phone]").oninput = (e) => {
    let p = s.people.find((x) => x.phone && x.phone === e.target.value);
    if (p)
      contact.forEach(
        ([key]) => ($("form").elements[key].value = p[key] || ""),
      );
  };
}
function receipt(id) {
  let r = s.records.find((x) => x.id === id),
    t = r.settings;
  document.documentElement.style.setProperty(
    "--paper",
    t.paper === "A4" ? "190mm" : t.paper,
  );
  modal(
    "",
    '<div class="receipt"><h2>' +
      esc(t.name) +
      "</h2>" +
      esc(t.address) +
      " " +
      esc(t.phone) +
      "<p>" +
      r.type +
      " · " +
      esc(r.number) +
      "</p>" +
      r.date +
      " · " +
      new Date(r.stamp).toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
      }) +
      "<br>" +
      [r.name, r.phone, r.gothra, r.star, r.rashi, r.dateOfPooja, r.category]
        .filter(Boolean)
        .map(esc)
        .join(" · ") +
      r.items
        .map(
          (i) =>
            '<div class="spread"><span>' +
            esc(i.deity) +
            " · " +
            esc(i.name) +
            " × " +
            i.qty +
            "</span>" +
            money(i.price * i.qty) +
            "</div>",
        )
        .join("") +
      '<div class="spread"><b>' +
      esc(r.mode) +
      (r.reference ? " · " + esc(r.reference) : "") +
      "</b><b>" +
      money(r.amount) +
      "</b></div>" +
      (r.reason ? "CANCELLED · " + esc(r.reason) : "Paid · " + esc(r.user)) +
      "<p>Om Shakthi</p></div><br>" +
      btn("Print / Save PDF", "window.print()", "primary full") +
      (!r.reason && allowed(13)
        ? btn("Cancel transaction", "cancelRecord(" + id + ")", "link full")
        : ""),
  );
}
function cancelRecord(id) {
  let reason = prompt("Reason for cancellation");
  if (reason?.trim()) run("cancel", { id, reason });
}
function table(head, rows) {
  return (
    '<div class="table"><table><thead><tr>' +
    head.map((h) => "<th>" + h + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (row) =>
          "<tr>" + row.map((x) => "<td>" + x + "</td>").join("") + "</tr>",
      )
      .join("") +
    "</tbody></table>" +
    (!rows.length ? '<div class="empty">No records yet</div>' : "") +
    "</div>"
  );
}
const groups = {
    4: "bookings",
    5: "people",
    9: "deities",
    10: "services",
  },
  titles = {
    4: "booking",
    5: "devotee",
    9: "deity",
    10: "pooja",
  };
function edit(id) {
  let group = groups[page],
    old = s[group]?.find((x) => x.id === id) || {},
    name = ["name", "Name", "text", 1],
    active = ["visibility", "Visibility", ["Visible", "Hidden"]];
  let fields = {
    4: [
      name,
      contact[1],
      [
        "service",
        "Pooja",
        s.services.filter((p) => !p.hidden).map((p) => p.name),
        1,
      ],
      price,
      ["date", "Booking date", "date", 1],
      ["time", "Time", "time", 1],
      ["status", "Status", ["Confirmed", "Pending", "Completed", "Cancelled"]],
    ],
    5: [name, ...contact.slice(1), ["address", "Address"]],
    9: [name, ["photo", "Replace portrait", "file"], active],
    10: [
      name,
      price,
      [
        "deity",
        "Available for",
        ["All", ...s.deities.map((g) => [g.id, g.name])],
      ],
      active,
    ],
  }[page];
  form((id != null ? "Edit " : "Add ") + titles[page], fields, old, (d) => {
    if (group === "deities" && !d.image)
      return alert("Choose a deity portrait");
    if (d.visibility) d.hidden = d.visibility === "Hidden";
    run(group, d);
  });
  if (page === 4 && !old.id) {
    let f = $("form").elements;
    f.service.onchange = () =>
      (f.price.value =
        s.services.find((p) => p.name === f.service.value)?.price || "");
    f.service.onchange();
    f.date.value = today();
  }
}
function entry() {
  let a = page === 3 ? "Donation" : "Expense";
  form(
    "New " + a.toLowerCase(),
    [
      ["name", page === 3 ? "Donor (leave blank for anonymous)" : "Vendor"],
      contact[1],
      ["category", "Purpose / category", "text", 1],
      ["amount", "Amount (₹)", "number", 1],
      page === 3 ? collectionModes() : pay,
    ],
    {},
    async (d) => {
      const done = async (x) => {
        if (await run(a, x)) receipt(s.records[0].id);
      };
      if (page === 3) verifyPayment(d, d.amount, done);
      else done(d);
    },
  );
}
function collectionModes() {
  return s.payment?.status === "Disabled"
    ? ["mode", "Payment method", modes.filter((x) => x !== "UPI")]
    : pay;
}
function collect(booking) {
  form("Collect full balance", [collectionModes()], { booking }, async (d) => {
    const b = s.bookings.find((x) => x.id === booking);
    verifyPayment(d, b.price - b.paid, async (x) => {
      if (await run("Balance", x)) receipt(s.records[0].id);
    });
  });
}
function range() {
  return s.records.filter(
    (r) =>
      r.date >= (page === 7 ? from : today()) &&
      r.date <= (page === 7 ? to : today()) &&
      !r.reason,
  );
}
function search() {
  return '<input type="search" placeholder="Search records" oninput="document.querySelectorAll(\'tbody tr\').forEach(r=>r.hidden=!r.innerText.toLowerCase().includes(this.value.toLowerCase()))">';
}
function allowed(i) {
  return !!u && u.permissions.includes(i);
}
let staffTab = 0;
function staffPage() {
  const manager = u.role !== "Admin";
  const tab = manager ? 2 : staffTab;
  const labels = ["Staff directory", "Attendance", "Salaries"];
  const tabs = manager
    ? ""
    : labels
        .map((x, i) =>
          btn(x, "staffTab=" + i + ";render()", i === tab ? "selected" : ""),
        )
        .join(" ");
  const action = manager
    ? ""
    : btn(
        "+ " + ["Add staff", "Mark attendance", "Record salary"][tab],
        tab ? "workEntry(" + tab + ")" : "staffForm()",
        "primary",
      );
  let body;
  if (!tab)
    body = table(
      [
        "Staff ID / Username",
        "Full name",
        "Designation",
        "Role",
        "Phone",
        "Status",
        "",
      ],
      staff.map(({ name, role, profile: p }, i) => [
        esc(name),
        '<div class="row">' +
          (p?.image ? pic(p) : "") +
          esc(p?.fullname || name) +
          "</div>",
        esc(p?.designation),
        esc(role),
        esc(p?.phone),
        esc(p?.status || "Active"),
        btn("Edit", "staffForm(" + i + ")") +
          (role === "Admin"
            ? ""
            : btn("Permissions", "permissionsFor(" + i + ")")),
      ]),
    );
  else if (tab === 1)
    body = table(
      ["Staff member", "Date", "Status", ""],
      (s.attendance || []).map((x) => [
        employeeLabel(x.employee),
        esc(x.period),
        esc(x.status),
        btn("Edit", "workEntry(1," + x.id + ")"),
      ]),
    );
  else
    body =
      "<p>Mark paid automatically adds the salary to Expenses. Do not enter it again.</p>" +
      table(
        [
          "Staff member",
          "Month",
          "Amount",
          "Status",
          "Approved by",
          "Paid on",
          "",
        ],
        (s.salaries || []).map((x) => [
          employeeLabel(x.employee),
          esc(x.period),
          money(x.amount),
          esc(x.status),
          esc(x.approver),
          esc(x.paid_on),
          x.status === "Pending"
            ? (manager ? "" : btn("Edit", "workEntry(2," + x.id + ")")) +
              btn("Approve", "salaryStep(" + x.id + ",false)")
            : !manager && x.status === "Approved"
              ? btn("Mark paid", "salaryStep(" + x.id + ",true)")
              : "",
        ]),
      );
  if (tab && !manager && !staff.some((x) => x.profile?.status !== "Inactive"))
    body =
      '<p class="work-note">No active staff. Add a staff member to start recording attendance and salaries.</p>' +
      body;
  $(".wrap").innerHTML =
    '<section class="panel"><div class="spread toolbar"><div>' +
    tabs +
    "</div>" +
    action +
    "</div>" +
    (demo
      ? "<p>Demo records stay in this browser. Use sample details only. Practice password for active staff IDs is demo.</p>"
      : "") +
    body +
    "</section>";
}
function employeeLabel(name) {
  const full = staff.find((x) => x.name === name)?.profile?.fullname;
  return esc(full ? full + " · " + name : name);
}
function salaryStep(id, paid, legacy = false) {
  const row = s.salaries.find((x) => x.id === id);
  const detail =
    '<p class="work-note">' +
    employeeLabel(row.employee) +
    " · " +
    esc(row.period) +
    " · " +
    money(row.amount) +
    "</p>";
  if (!paid)
    return modal(
      "Approve salary",
      detail +
        "<p>Approval locks this salary amount.</p><br>" +
        btn(
          "Confirm approval",
          "run('approve',{id:" + id + "})",
          "primary full",
        ),
    );
  const choices = legacy
    ? s.records.filter(
        (r) =>
          r.type === "Expense" &&
          !r.salary_id &&
          !r.reason &&
          r.amount === row.amount &&
          r.date === row.paid_on,
      )
    : [];
  const closed = s.closings.some(
    (c) => c.date === (legacy ? row.paid_on : today()),
  );
  const fields = [];
  if (choices.length)
    fields.push([
      "receipt",
      "Existing expense",
      [
        ...choices.map((r) => [
          r.id,
          r.number +
            " · " +
            (r.name || "—") +
            " · " +
            r.category +
            " · " +
            r.mode,
        ]),
        ...(!closed ? [["new", "Create a separate expense"]] : []),
      ],
    ]);
  if (!closed) fields.push(["mode", "Payment method", modes, 1]);
  if (!fields.length)
    return modal(
      "Day closed",
      detail +
        "<p>This payment date is closed. No matching expense is available to link. The closed totals have been preserved.</p>",
    );
  form(
    legacy ? "Review salary expense" : "Confirm salary payment",
    fields,
    {},
    async (d) => {
      const link = d.receipt && d.receipt !== "new";
      if (
        await run(
          link ? "linkSalary" : legacy ? "postSalary" : "paid",
          link ? { id, receipt: Number(d.receipt) } : { id, mode: d.mode },
        )
      ) {
        const note = document.createElement("div");
        note.className = "work-note spread";
        note.setAttribute("role", "status");
        note.innerHTML =
          money(row.amount) +
          " salary recorded in Expenses." +
          btn("View expenses", "go(6)", "link");
        $(".wrap .toolbar").after(note);
      }
    },
    legacy ? "Save expense" : "Confirm paid",
  );
  const f = $("form");
  f.insertAdjacentHTML(
    "afterbegin",
    detail +
      "<p>" +
      (legacy
        ? "Link a matching manual entry or create the missing expense on " +
          esc(row.paid_on) +
          "."
        : "Confirm the salary was paid. This adds an expense today and does not transfer funds.") +
      "</p>",
  );
  if (choices.length) {
    const select = f.elements.receipt;
    select.onchange = () => {
      const link = select.value !== "new";
      if (f.elements.mode)
        f.elements.mode.closest("label").style.display = link ? "none" : "grid";
      f.querySelector(".primary").textContent = link
        ? "Link existing expense"
        : "Create expense";
    };
    select.onchange();
  }
}
function staffForm(i, resume) {
  const x = staff[i],
    edit = !!x;
  form(
    edit ? "Edit staff" : "Add staff",
    [
      ["name", "Staff ID / Username", "text", 1],
      ["fullname", "Full name", "text", 1],
      ["photo", "Profile photo", "file"],
      ["phone", "Mobile number", "tel"],
      ["email", "Email", "email"],
      ["address", "Address"],
      ["designation", "Designation"],
      ["joined", "Joining date", "date"],
      ["salary", "Monthly salary (₹)", "number"],
      ["role", "Role", roles],
      ["status", "Account", ["Active", "Inactive"]],
      ...(demo
        ? []
        : [
            [
              "password",
              edit
                ? "New password · leave blank to keep current"
                : "Password · at least 10 characters",
              "password",
              !edit,
            ],
          ]),
    ],
    { ...x?.profile, name: x?.name, role: x?.role, edit },
    async (d) => {
      if (edit && x.role !== d.role) delete d.permissions;
      if (!edit) d.name = d.name.trim();
      d.fullname = d.fullname.trim();
      if (!d.name || !d.fullname)
        return formError("Enter a staff ID and full name.");
      if (!(await run("staff", d))) return;
      if (resume && d.status !== "Inactive")
        workEntry(resume, undefined, d.name);
      else if (resume) {
        staffTab = 0;
        render();
      }
      const message = document.createElement("p");
      message.className = "work-note";
      message.setAttribute("role", "status");
      message.textContent =
        d.fullname +
        " (" +
        d.name +
        ") " +
        (edit ? "updated" : "saved") +
        (demo ? " in this browser." : " on the server.");
      if (dlg.open) dlg.querySelector("form").prepend(message);
      else $(".wrap .toolbar").after(message);
    },
  );
  $("form").elements.name.readOnly = edit;
}
function workEntry(tab, id, employee) {
  const salary = tab === 2,
    key = salary ? "salaries" : "attendance",
    rows = s[key] || [];
  const editing = rows.find((x) => x.id === id);
  const list = staff.filter(
    (x) => x.profile?.status !== "Inactive" || editing?.employee === x.name,
  );
  if (!list.length) {
    modal(
      "Add a staff member",
      '<p class="work-note">You need an active staff member to ' +
        (salary ? "record salary" : "mark attendance") +
        ". Add one here or activate an existing profile in the staff directory.</p>" +
        btn("+ Add staff", "staffForm(undefined," + tab + ")", "primary full") +
        btn("Staff directory", "dlg.close();staffTab=0;render()", "link full"),
    );
    return;
  }
  form(
    salary ? "Record salary" : "Mark attendance",
    [
      [
        "employee",
        "Staff member",
        list.map((x) => [
          x.name,
          x.profile?.fullname ? x.profile.fullname + " · " + x.name : x.name,
        ]),
        1,
      ],
      ["period", salary ? "Month" : "Date", salary ? "month" : "date", 1],
      salary
        ? ["amount", "Salary (₹)", "number", 1]
        : ["status", "Attendance", ["Present", "Absent", "Leave", "Half day"]],
    ],
    {
      employee: editing?.employee || employee || list[0].name,
      period: editing?.period || (salary ? today().slice(0, 7) : today()),
    },
    async (d) => {
      const existing = rows.find(
        (x) => x.employee === d.employee && x.period === d.period,
      );
      if (existing) d.id = existing.id;
      if (await run(key, d)) {
        const message = document.createElement("p");
        message.className = "work-note";
        message.setAttribute("role", "status");
        message.textContent =
          (salary ? "Salary" : "Attendance") +
          (existing ? " updated" : " saved") +
          " · " +
          d.employee +
          " · " +
          d.period;
        $(".wrap .toolbar").after(message);
      }
    },
  );
  const formNode = $("form"),
    f = formNode.elements,
    submit = formNode.querySelector("button.primary");
  const note = document.createElement("p");
  note.className = "work-note";
  note.setAttribute("aria-live", "polite");
  submit.before(note);
  if (editing) {
    f.employee.disabled = true;
    f.period.readOnly = true;
    formNode.addEventListener("formdata", (e) =>
      e.formData.set("employee", editing.employee),
    );
  }
  const drafts = new Map();
  if (salary) {
    f.amount.min = "1";
    f.amount.oninput = () => drafts.set(f.employee.value, f.amount.value);
  }
  function sync() {
    const current = rows.find(
      (x) => x.employee === f.employee.value && x.period === f.period.value,
    );
    const locked = salary && current && current.status !== "Pending";
    submit.disabled = !!locked;
    submit.textContent = locked
      ? "Salary locked"
      : current
        ? salary
          ? "Update salary"
          : "Update attendance"
        : salary
          ? "Save salary"
          : "Save attendance";
    if (salary) {
      const base = list.find((x) => x.name === f.employee.value)?.profile
        ?.salary;
      f.amount.value =
        current?.amount ?? drafts.get(f.employee.value) ?? base ?? "";
      f.amount.readOnly = !!locked;
      note.textContent = locked
        ? "This salary is already " +
          current.status.toLowerCase() +
          ". Choose another month."
        : current
          ? "A pending salary exists. Saving updates that record."
          : base
            ? "Monthly salary on file · " + money(base)
            : "Enter the salary for this month.";
    } else {
      f.status.value = current?.status || "Present";
      note.textContent = current
        ? "Recorded as " + current.status + ". Saving updates this day."
        : "Choose the attendance status for this date.";
    }
  }
  f.employee.onchange = f.period.onchange = sync;
  sync();
}
function paymentSettings() {
  form(
    "Payment settings",
    [
      ["merchant", "Merchant name"],
      ["upi", "UPI ID"],
      ["bank", "Bank name"],
      ["photo", "Upload or replace UPI QR image", "file"],
      ["status", "UPI collections", ["Enabled", "Disabled"]],
    ],
    s.payment || { merchant: s.settings.name },
    (d) => run("payment", d),
  );
  const f = $("form");
  f.elements.photo.insertAdjacentHTML(
    "afterend",
    '<img class="qr" alt="QR preview" hidden>',
  );
  const img = $(".qr");
  if (s.payment?.image) {
    img.src = s.payment.image;
    img.hidden = false;
  }
  f.elements.photo.onchange = (e) => {
    if (e.target.files[0]) {
      img.src = URL.createObjectURL(e.target.files[0]);
      img.hidden = false;
    }
  };
  f.insertAdjacentHTML(
    "afterbegin",
    "<p>Test the QR with your payment app and verify the payee before enabling it. The amount must be entered manually.</p>",
  );
}
function qr(total) {
  const p = s.payment;
  return (
    '<div class="scan">' +
    (p?.image
      ? "<b>" +
        esc(p.merchant) +
        '</b><img class="qr" alt="UPI payment QR code" src="' +
        esc(p.image) +
        '">' +
        esc(p.upi)
      : "No QR uploaded. Use Settings → Payment settings.") +
    '<div class="stat">' +
    money(total) +
    "</div></div>"
  );
}
function verifyPayment(d, total, done) {
  if (d.mode !== "UPI") return done(d);
  if (s.payment?.status === "Disabled") return alert("UPI is disabled");
  form(
    "Verify UPI payment",
    [
      ["reference", "UPI transaction ID / UTR", "text", 1],
      [
        "confirmed",
        "I verified the credit in the temple bank account",
        "checkbox",
        1,
      ],
    ],
    {},
    (x) =>
      done({
        ...d,
        reference: x.reference,
        confirmed: Object.hasOwn(x, "confirmed"),
      }),
    "Payment received · Save",
  );
  $("form").insertAdjacentHTML(
    "afterbegin",
    qr(total) +
      "<p>Check the amount and payee. This app cannot verify a transfer automatically.</p>",
  );
}
function other() {
  if (page === 11) return staffPage();
  if (u.role === "Priest" && page === 4) {
    $(".wrap").innerHTML =
      '<section class="panel">' +
      search() +
      table(
        ["Devotee", "Service", "Date", "Time", "Status"],
        s.bookings.map((x) =>
          [x.name, x.service, x.date, x.time, x.status].map(esc),
        ),
      ) +
      "</section>";
    return;
  }
  let h = "",
    group = groups[page],
    actions = "",
    rows = s.records,
    stats = range(),
    sum = (rs) => rs.reduce((a, r) => a + r.amount, 0),
    income = sum(stats.filter((r) => r.type !== "Expense")),
    expenses = sum(stats.filter((r) => r.type === "Expense"));
  if (group) {
    actions = search() + btn("+ Add " + titles[page], "edit()", "primary");
    h = table(
      ["Name", "Details", "Status", ""],
      s[group].map((x) => [
        esc(x.name),
        page === 9
          ? pic(x)
          : page === 10
            ? money(x.price)
            : page === 4
              ? esc(x.service + " · " + x.date + " " + x.time) +
                " · " +
                money(x.price)
              : esc(x.phone || x.role),
        esc(x.status || x.visibility || ""),
        btn("Edit", "edit(" + x.id + ")") +
          (page === 4 && x.status !== "Cancelled" && !x.paid
            ? btn("Collect " + money(x.price - x.paid), "collect(" + x.id + ")")
            : x.paid
              ? " Paid"
              : ""),
      ]),
    );
  } else if (page === 12) {
    actions =
      btn("Edit temple details", "settings()") +
      btn(
        icon("qr-code") + " Payment settings",
        "paymentSettings()",
        "primary",
      ) +
      btn("Export data", "download(false)");
    h =
      "<h2>" +
      esc(s.settings.name) +
      "</h2><p>" +
      esc(s.settings.address) +
      " " +
      esc(s.settings.phone) +
      "</p><br><p>Receipt prefix · " +
      esc(s.settings.prefix) +
      " &nbsp; Paper · " +
      esc(s.settings.paper) +
      "</p><br><h2>UPI collections</h2><p>" +
      esc(s.payment?.status || "Manual · QR not configured") +
      " · " +
      esc(s.payment?.upi) +
      "</p>" +
      (s.payment?.image
        ? '<img class="qr" alt="Saved QR" src="' + esc(s.payment.image) + '">'
        : "") +
      "<br><h2>Activity log</h2>" +
      table(
        ["Time", "User", "Action", "Reference"],
        s.audit.map((x) => [
          esc(x.stamp),
          esc(x.user),
          esc(x.action),
          esc(x.target),
        ]),
      );
  } else if (page === 8) {
    let expected =
      sum(stats.filter((r) => r.mode === "Cash" && r.type !== "Expense")) -
      sum(stats.filter((r) => r.mode === "Cash" && r.type === "Expense"));
    actions =
      "<h2>Net cash today · " +
      money(expected) +
      "</h2>" +
      (s.closings.some((c) => c.date === today())
        ? "Day closed"
        : btn("Close day", "closeDay()", "primary"));
    h = table(
      ["Date", "Closed by", "Expected", "Counted", "Difference"],
      s.closings.map((c) => [
        c.date,
        esc(c.user),
        money(c.expected),
        money(c.counted),
        money(c.counted - c.expected),
      ]),
    );
  } else {
    if ([1, 7].includes(page)) {
      actions =
        page === 1
          ? "<h2>Today · " +
            today() +
            "</h2>" +
            (allowed(0) ? btn("+ New bill", "go(0)", "primary") : "")
          : 'From <input type=date value="' +
            from +
            '" onchange="from=this.value;render()"> To <input type=date value="' +
            to +
            '" onchange="to=this.value;render()">' +
            btn("Export CSV", "download(true)") +
            btn("Print / PDF", "window.print()");
      h =
        '<div class="grid">' +
        Object.entries({
          Collection: income,
          Expenses: expenses,
          Net: income - expenses,
          Poojas: sum(
            stats.filter((r) => ["Bill", "Balance"].includes(r.type)),
          ),
          Donations: sum(stats.filter((r) => r.type === "Donation")),
          Transactions: stats.length,
        })
          .map(
            ([k, v]) =>
              '<div class="panel">' +
              k +
              '<div class="stat">' +
              (k === "Transactions" ? v : money(v)) +
              "</div></div>",
          )
          .join("") +
        "</div><br>";
      rows = stats;
      if (page === 7)
        h += table(
          ["Method", "Income", "Expenses"],
          modes.map((m) => [
            m,
            money(
              sum(stats.filter((x) => x.mode === m && x.type !== "Expense")),
            ),
            money(
              sum(stats.filter((x) => x.mode === m && x.type === "Expense")),
            ),
          ]),
        );
    } else {
      actions = search();
      if (page !== 2) {
        let type = page === 3 ? "Donation" : "Expense";
        rows = rows.filter((r) => r.type === type);
        actions += btn("+ New " + type.toLowerCase(), "entry()", "primary");
      }
    }
    if (page === 6) {
      const missing = (s.salaries || []).filter(
        (x) =>
          x.status === "Paid" &&
          !rows.some((r) => r.salary_id === x.id && !r.reason),
      );
      h +=
        "<h2>Recorded expenses · " +
        money(sum(rows.filter((r) => !r.reason))) +
        "</h2>";
      if (missing.length)
        h +=
          '<div class="work-note"><h3>Paid salaries awaiting review · ' +
          money(sum(missing)) +
          "</h3><p>These earlier salaries are excluded from the total until you link or create an expense.</p>" +
          table(
            ["Staff", "Month", "Paid on", "Amount", ""],
            missing.map((x) => [
              employeeLabel(x.employee),
              esc(x.period),
              esc(x.paid_on),
              money(x.amount),
              btn("Review", "salaryStep(" + x.id + ",true,true)"),
            ]),
          ) +
          "</div>";
    }
    h += table(
      ["Receipt", "Date", "Type", "Name", "Payment", "Amount", ""],
      rows.map((r) => [
        esc(r.number),
        r.date,
        r.salary_id ? esc(r.category || "Staff salary") : r.type,
        r.salary_id ? employeeLabel(r.name) : esc(r.name || "—"),
        r.reason ? "Cancelled" : esc(r.mode),
        money(r.amount),
        btn("View", "receipt(" + r.id + ")"),
      ]),
    );
  }
  $(".wrap").innerHTML =
    '<div class="panel"><div class="spread toolbar">' +
    actions +
    "</div>" +
    h +
    "</div>";
}
function settings() {
  form(
    "Temple details",
    [
      ["name", "Temple name", "text", 1],
      ["address", "Address"],
      ["phone", "Phone"],
      ["prefix", "Receipt prefix", "text", 1],
      ["paper", "Receipt width", ["80mm", "58mm", "A4"]],
    ],
    s.settings,
    (d) => run("settings", d),
  );
}
function closeDay() {
  form(
    "Close today and lock transactions",
    [["counted", "Counted cash (₹)", "number", 1]],
    {},
    (d) => {
      if (confirm("This locks all transactions for today. Continue?"))
        run("close", d);
    },
  );
}
function download(csv) {
  let a = document.createElement("a");
  let content = csv
    ? "\ufeffReceipt,Date,Type,Name,Category,Method,Amount,Staff\r\n" +
      range()
        .map((r) =>
          [
            r.number,
            r.date,
            r.type,
            r.name,
            r.category,
            r.mode,
            r.amount,
            r.user,
          ]
            .map(
              (x) =>
                '"' +
                String(x ?? "")
                  .replace(/^([\s]*[=+@-])/, "'$1")
                  .replaceAll('"', '""') +
                '"',
            )
            .join(","),
        )
        .join("\r\n")
    : JSON.stringify(s);
  a.href = URL.createObjectURL(new Blob([content]));
  a.download = "temple-" + today() + (csv ? ".csv" : ".json");
  a.click();
}
run();
