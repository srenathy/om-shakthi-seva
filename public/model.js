function today() {
  return new Date(Date.now() + 19800000).toISOString().slice(0, 10);
}
function initial() {
  return {
    version: 0,
    settings: {
      name: "Om Shakthi Temple",
      prefix: "OST",
      address: "",
      phone: "",
      paper: "80mm",
    },
    deities: [
      "Adi Shakthi",
      "Durga",
      "Lakshmi",
      "Saraswathi",
      "Mariamman",
      "Ganesha",
    ].map((name, id) => ({ name, id, image: "d" + id + ".jpg" })),
    services: [
      "Archana",
      "Kumkum Archana",
      "Abhishekam",
      "Deepa Seva",
      "Special Pooja",
      "Vehicle Pooja",
      "Annadanam",
      "Chandi Homam",
      "Pushpanjali",
    ].map((name, id) => ({
      name,
      id,
      price: [50, 100, 500, 51, 1001, 251, 2500, 5001, 101][id],
      deity: "All",
    })),
    records: [],
    people: [],
    bookings: [],
    closings: [],
    audit: [],
  };
}
function check(v, msg = "Check your entries") {
  if (!v) throw Error(msg);
}
function change(
  s,
  { action: a, data: d, version },
  user = "Demo",
  role = "Admin",
) {
  check(s.version === version, "Records changed. Refresh and try again.");
  check(
    role === "Admin" || ["Bill", "Donation", "people", "bookings"].includes(a),
    "Administrator access required",
  );
  let date = today(),
    id = ++s.version + 100,
    stamp = new Date().toISOString(),
    mode = d.mode;
  let amount = (n) => {
    check(
      Number.isSafeInteger(+n) && +n > 0 && +n <= 100000000,
      "Enter a positive whole rupee amount",
    );
    return +n;
  };
  if (["Bill", "Donation", "Expense", "Balance"].includes(a)) {
    check(!s.closings.some((c) => c.date === date), "Day already closed");
    check(["Cash", "UPI", "Card", "Bank"].includes(mode));
    let r = {
      ...d,
      date,
      stamp,
      user,
      id,
      type: a,
      number:
        s.settings.prefix + "-" + String(s.records.length + 1).padStart(5, "0"),
      settings: s.settings,
      reason: "",
      items: [],
    };
    if (a === "Bill") {
      r.items = d.items.map((i) => {
        let p = s.services.find((x) => x.id === i.service),
          g = s.deities.find((x) => x.id === i.deity);
        check(
          p &&
            g &&
            !p.hidden &&
            !g.hidden &&
            (p.deity === "All" || p.deity == g.id) &&
            i.qty <= 999,
        );
        return {
          name: p.name,
          pooja_id: p.id,
          deity_id: g.id,
          deity: g.name,
          price: p.price,
          qty: amount(i.qty),
        };
      });
      r.amount = amount(r.items.reduce((n, i) => n + i.price * i.qty, 0));
    } else if (a === "Balance") {
      let b = s.bookings.find((x) => x.id === d.booking);
      check(b && b.status !== "Cancelled");
      r.amount = amount(b.price - b.paid);
      b.paid = b.price;
      r.name = b.name;
      r.category = b.service;
    } else r.amount = amount(d.amount);
    s.records.unshift(r);
  } else if (a === "cancel") {
    let r = s.records.find((x) => x.id === d.id);
    check(
      r &&
        !r.reason &&
        d.reason.trim() &&
        !s.closings.some((c) => c.date === r.date),
      "Closed days cannot be changed",
    );
    r.reason = d.reason;
    if (r.type === "Balance")
      s.bookings.find((b) => b.id === r.booking).paid -= r.amount;
  } else if (a === "close") {
    check(!s.closings.some((c) => c.date === date), "Already closed");
    let expected = s.records
      .filter((r) => r.date === date && r.mode === "Cash" && !r.reason)
      .reduce((n, r) => n + (r.type === "Expense" ? -1 : 1) * r.amount, 0);
    s.closings.unshift({ date, user, expected, counted: +d.counted });
  } else if (a === "settings") {
    check(d.name && d.prefix);
    s.settings = d;
  } else if (["services", "deities", "bookings", "people"].includes(a)) {
    check(d.name?.trim());
    let old = s[a].find((x) => x.id === d.id);
    if (a === "services") d.price = amount(d.price);
    if (a === "bookings") {
      d.price = amount(d.price);
      d.paid = old?.paid || 0;
      check(
        !d.paid || (d.status !== "Cancelled" && d.price === old.price),
        "Cancel the payment first",
      );
    }
    if (old) Object.assign(old, d);
    else s[a].push({ ...d, id });
  } else throw Error("Unknown operation");
  s.audit.unshift({ stamp, user, action: a, target: d.id ?? id });
  return s;
}
if (typeof module !== "undefined") module.exports = { initial, change, check };
