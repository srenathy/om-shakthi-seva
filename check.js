const assert = require("node:assert/strict"),
  { initial, change } = require("./public/model");
let s = initial();
function act(action, data, role = "Admin") {
  s = change(
    structuredClone(s),
    { version: s.version, action, data },
    "tester",
    role,
  );
}
act(
  "Bill",
  { mode: "Cash", items: [{ deity: 0, service: 0, qty: 2 }] },
  "Cashier",
);
act("services", { name: "Archana", id: 0, price: 75 });
assert.equal(s.records[0].amount, 100);
assert.throws(() => act("cancel", { id: 101, reason: "test" }, "Cashier"));
act("Expense", { mode: "Cash", amount: 25 });
act("Donation", {
  mode: "UPI",
  confirmed: true,
  reference: "TEST01",
  amount: 500,
});
act("cancel", { id: 104, reason: "test" });
act("close", { counted: 75 });
assert.equal(s.closings[0].expected, 75);
assert.throws(() =>
  act("Bill", { mode: "Cash", items: [{ deity: 0, service: 0, qty: 1 }] }),
);
console.log("Ledger checks passed");
let payments = initial();
const take = (data) => {
  let draft = structuredClone(payments);
  change(draft, { action: "Donation", version: draft.version, data });
  payments = draft;
};
const transfer = { mode: "UPI", reference: "TX01", amount: 100 };
assert.throws(() => take(transfer));
take({ ...transfer, confirmed: true });
assert.throws(() => take({ ...transfer, confirmed: true }));
payments.payment = { status: "Disabled" };
assert.throws(() => take({ ...transfer, confirmed: true, reference: "TX02" }));

const payroll = initial();
function postSalary(action, data) {
  const draft = structuredClone(payroll);
  change(draft, { action, data, version: draft.version });
  Object.assign(payroll, draft);
}
const day = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
payroll.salaries = [1, 2, 3].map((id) => ({
  id,
  employee: "E" + id,
  period: "2026-01",
  amount: 300,
  status: "Paid",
  paid_on: day,
}));
postSalary("Expense", { amount: 300, mode: "Cash", category: "Salary" });
postSalary("linkSalary", { id: 1, receipt: 101 });
assert.equal(payroll.records.length, 1);
assert.throws(() => postSalary("postSalary", { id: 1, mode: "Cash" }));
postSalary("postSalary", { id: 2, mode: "Bank" });
assert.equal(payroll.records[0].salary_id, 2);
postSalary("cancel", { id: payroll.records[0].id, reason: "Correction" });
assert.equal(payroll.salaries[1].status, "Approved");
postSalary("paid", { id: 2, mode: "Cash" });
postSalary("close", { counted: 0 });
assert.equal(payroll.closings[0].expected, -600);
assert.throws(() => postSalary("postSalary", { id: 3, mode: "Cash" }));
console.log("Salary expense checks passed");
