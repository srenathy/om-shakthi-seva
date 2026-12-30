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
async function run(action = "read", data = {}) {
  if (busy) return false;
  busy = true;
  try {
    let req = { action, data, version: s?.version };
    if (demo) {
      let current =
        JSON.parse(localStorage.getItem("om-demo") || "null") || initial();
      if (action !== "read") {
        change(current, req);
        localStorage.setItem("om-demo", JSON.stringify(current));
      }
      s = current;
      u = { name: "Demo", role: "Admin" };
      staff = [];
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
    dlg.close();
    if (!u) {
      $("#app").innerHTML = "";
      page = -1;
      cart = [];
      person = {};
      form(
        "Om Shakthi Seva",
        [
          ["name", "Username", "text", 1],
          ["password", "Password", "password", 1],
        ],
        {},
        (d) => run("login", d),
        "Sign in",
      );
      dlg.querySelector("button").remove();
      return false;
    }
    render();
    return true;
  } catch (e) {
    alert(e.message);
    return false;
  } finally {
    busy = false;
  }
}
dlg.oncancel = (e) => {
  if (!u) e.preventDefault();
};
function go(i) {
  page = i;
  window.scrollTo(0, 0);
  render();
}
let slideTimer,
  slideIndex = 0,
  paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
function carousel() {
  const list = s.deities.filter((g) => !g.hidden);
  if (!list.length) {
    page = 0;
    return render();
  }
  slideIndex %= list.length;
  $("#app").innerHTML = `<section class="show" aria-label="Deity slideshow">
 <div class="scene"></div>
 <div class="mast spread"><div class="row">${logo}${esc(s.settings.name)}</div>${btn("Billing & admin", "go(0)", "enter")}</div>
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
  if (page === -1) return carousel();
  if (!s.deities.some((g) => g.id === god && !g.hidden))
    god = s.deities.find((g) => !g.hidden)?.id;
  $("#app").innerHTML =
    '<aside><div class="brand">' +
    logo +
    "<div>Om Shakthi<span>Seva</span></div></div>" +
    btn(icon("images") + "Slideshow", "go(-1)") +
    names
      .map((n, i) =>
        u.role !== "Admin" && i >= 6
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
    (demo ? "" : btn(icon("log-out") + "Sign out", "run('logout')")) +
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
        btn(
          icon(["banknote", "qr-code", "credit-card", "landmark"][i]) + m,
          "mode=modes[" + i + "];basket()",
          mode === m ? "selected" : "",
        ),
      )
      .join("") +
    "</div>" +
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
  if (await run("Bill", { ...person, items: cart, mode })) {
    clearBill();
    receipt(s.records[0].id);
    if (printing) window.print();
  }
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
      '<button class="primary">' +
      save +
      "</button></form>",
  );
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    let d = Object.fromEntries(new FormData(e.target));
    if (d.photo) {
      if (d.photo.size) {
        try {
          let img = await createImageBitmap(d.photo),
            c = document.createElement("canvas");
          const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
          c.width = Math.max(1, Math.round(img.width * scale));
          c.height = Math.max(1, Math.round(img.height * scale));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          d.image = c.toDataURL("image/jpeg", 0.86);
        } catch {
          return alert("Choose a valid image");
        }
      }
      delete d.photo;
    }
    submit({ ...old, ...d });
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
      "</b><b>" +
      money(r.amount) +
      "</b></div>" +
      (r.reason ? "CANCELLED · " + esc(r.reason) : "Paid · " + esc(r.user)) +
      "<p>Om Shakthi</p></div><br>" +
      btn("Print / Save PDF", "window.print()", "primary full") +
      (!r.reason && u.role === "Admin"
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
    11: "staff",
  },
  titles = {
    4: "booking",
    5: "devotee",
    9: "deity",
    10: "pooja",
    11: "staff account",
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
    11: [
      name,
      ["role", "Role", ["Cashier", "Admin"]],
      ["password", "Password (10+ characters)", "password", 1],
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
      pay,
    ],
    {},
    async (d) => {
      if (await run(a, d)) receipt(s.records[0].id);
    },
  );
}
function collect(booking) {
  form("Collect full balance", [pay], { booking }, async (d) => {
    if (await run("Balance", d)) receipt(s.records[0].id);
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
function other() {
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
    if (page === 11 && demo) {
      actions = "<p>Staff logins are available in the server edition.</p>";
    } else
      h = table(
        ["Name", "Details", "Status", ""],
        (group === "staff" ? staff : s[group]).map((x) => [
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
          group === "staff"
            ? ""
            : btn("Edit", "edit(" + x.id + ")") +
              (page === 4 && x.status !== "Cancelled" && !x.paid
                ? btn("Collect", "collect(" + x.id + ")")
                : x.paid
                  ? " Paid"
                  : ""),
        ]),
      );
  } else if (page === 12) {
    actions =
      btn("Edit temple details", "settings()", "primary") +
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
      "</p><br><h2>Activity log</h2>" +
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
            btn("+ New bill", "go(0)", "primary")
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
    h += table(
      ["Receipt", "Date", "Type", "Name", "Payment", "Amount", ""],
      rows.map((r) => [
        esc(r.number),
        r.date,
        r.type,
        esc(r.name || "—"),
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
