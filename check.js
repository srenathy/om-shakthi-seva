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
