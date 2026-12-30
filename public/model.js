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
    role === "Admin" ||
      (role === "Cashier" &&
        ["Bill", "Donation", "Balance", "people", "bookings"].includes(a)) ||
      (role === "Accountant" && a === "Expense") ||
      (role === "Manager" && a === "approve"),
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

  s.attendance ??= [];
  s.salaries ??= [];
  if (a === "payment") {
    check(["Enabled", "Disabled"].includes(d.status));
    check(!d.image || /^data:image\/(png|jpeg);base64,/.test(d.image));
    check(
      d.status === "Disabled" ||
        (d.merchant?.trim() && d.upi?.includes("@") && d.image),
      "Enter merchant name, UPI ID and upload the QR image",
    );
    s.payment = d;
  } else if (a === "attendance" || a === "salaries") {
    check(
      typeof d.employee === "string" &&
        d.employee.trim() &&
        typeof d.period === "string",
    );
    if (a === "salaries")
      check(/^\d{4}-(0[1-9]|1[0-2])$/.test(d.period), "Choose a valid month");
    else
      check(
        /^\d{4}-\d{2}-\d{2}$/.test(d.period) &&
          Number.isFinite(Date.parse(d.period)) &&
          new Date(d.period).toISOString().slice(0, 10) === d.period,
        "Choose a valid date",
      );
    const list = s[a],
      old = list.find(
        (x) => x.employee === d.employee && x.period === d.period,
      );
    check(d.id == null || old?.id === d.id, "Record changed. Reopen the form.");
    if (a === "attendance") {
      check(["Present", "Absent", "Leave", "Half day"].includes(d.status));
      const row = {
        id: old?.id ?? id,
        employee: d.employee,
        period: d.period,
        status: d.status,
      };
      if (old) Object.assign(old, row);
      else list.unshift(row);
    } else {
      if (old) {
        check(
          old.id === d.id && old.status === "Pending",
          "Only pending salaries can be updated",
        );
        old.amount = amount(d.amount);
      } else
        list.unshift({
          id,
          employee: d.employee,
          period: d.period,
          amount: amount(d.amount),
          status: "Pending",
        });
    }
  } else if (a === "approve") {
    const row = s.salaries.find((x) => x.id === d.id);
    check(row?.status === "Pending");
    row.status = "Approved";
    row.approver = user;
  } else if (a === "linkSalary") {
    const row = s.salaries.find((x) => x.id === d.id);
    const receipt = s.records.find((x) => x.id === d.receipt);
    check(
      row?.status === "Paid" &&
        !s.records.some((x) => x.salary_id === row.id && !x.reason),
    );
    check(
      receipt?.type === "Expense" &&
        !receipt.salary_id &&
        !receipt.reason &&
        receipt.amount === row.amount &&
        receipt.date === row.paid_on,
      "Choose an unlinked expense on the payment date for the same amount.",
    );
    receipt.salary_id = row.id;
  } else if (
    ["Bill", "Donation", "Expense", "Balance", "paid", "postSalary"].includes(a)
  ) {
    const payroll = a === "paid" || a === "postSalary";
    const salary = payroll ? s.salaries.find((x) => x.id === d.id) : null;
    if (payroll) {
      check(
        salary?.status === (a === "paid" ? "Approved" : "Paid") &&
          !s.records.some((x) => x.salary_id === salary.id && !x.reason),
        "Salary already posted or not approved.",
      );
      if (a === "postSalary") date = salary.paid_on;
      check(date, "Missing payment date");
      d = {
        id: salary.id,
        mode,
        amount: salary.amount,
        name: salary.employee,
        category: "Staff salary · " + salary.period,
        salary_id: salary.id,
      };
    } else delete d.salary_id;
    if (mode === "UPI" && a !== "Expense" && !payroll) {
      check(s.payment?.status !== "Disabled", "UPI is disabled");
      check(
        d.confirmed === true &&
          typeof d.reference === "string" &&
          d.reference.trim(),
        "Verify receipt and enter the UPI transaction ID",
      );
      d.reference = d.reference.trim().toUpperCase();
      check(
        !s.records.some((r) => !r.reason && r.reference === d.reference),
        "Transaction ID already used",
      );
    } else {
      delete d.reference;
      delete d.confirmed;
    }

    check(!s.closings.some((c) => c.date === date), "Day already closed");
    check(["Cash", "UPI", "Card", "Bank"].includes(mode));
    let r = {
      ...d,
      date,
      stamp,
      user,
      id,
      type: payroll ? "Expense" : a,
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
    if (payroll) {
      salary.status = "Paid";
      salary.paid_on = date;
    }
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
    if (r.salary_id) {
      const salary = s.salaries.find((x) => x.id === r.salary_id);
      check(salary?.status === "Paid");
      salary.status = "Approved";
      salary.paid_on = null;
    }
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
    s.settings = Object.fromEntries(
      ["name", "prefix", "address", "phone", "paper"].map((k) => [k, d[k]]),
    );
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
const roles = ["Cashier", "Accountant", "Priest", "Manager", "Admin"];
function profile(d) {
  check(roles.includes(d.role) && d.name?.trim(), "Enter username and role");
  const info = {};
  for (const key of [
    "fullname",
    "phone",
    "email",
    "address",
    "designation",
    "joined",
    "salary",
    "status",
    "image",
  ])
    if (typeof d[key] === "string") info[key] = d[key];
  return { name: d.name, role: d.role, profile: info };
}
if (typeof module !== "undefined")
  module.exports = { initial, change, check, roles, profile };
