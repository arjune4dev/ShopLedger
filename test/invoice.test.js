var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var config = require('../config');

// These fixtures model the ticket scenarios entirely in memory.
var cases = [
  {
    id: 1001,
    behaviour: 'invoice uses the 5% and 12% HSN slabs when gstRate is absent',
    coupon: '',
    // Without a stored GST rate, pricing can still resolve the HSN slab.
    items: [
      { name: 'Rice', price: 100, qty: 2, hsn: '1006', gstRate: undefined },
      { name: 'Ghee', price: 300, qty: 1, hsn: '0405', gstRate: undefined }
    ],
    invoiceFigures: { subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546 },
    invoiceRows: [
      { gross: 200, gstPercent: 5, tax: 10 },
      { gross: 300, gstPercent: 12, tax: 36 }
    ],
    billedFigures: { subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546 },
    billedRows: [
      { gross: 200, gstPercent: 5, tax: 10 },
      { gross: 300, gstPercent: 12, tax: 36 }
    ]
  },
  {
    id: 1002,
    behaviour: 'invoice applies SAVE10 before GST',
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 300, qty: 2, hsn: '1006', gstRate: 5 },
      { name: 'Ghee', price: 400, qty: 1, hsn: '0405', gstRate: 12 }
    ],
    invoiceFigures: { subtotal: 1000, discount: 100, tax: 70.20, cgst: 35.10, sgst: 35.10, total: 970.20 },
    invoiceRows: [
      { gross: 600, gstPercent: 5, tax: 27 },
      { gross: 400, gstPercent: 12, tax: 43.20 }
    ],
    billedFigures: { subtotal: 1000, discount: 100, tax: 70.20, cgst: 35.10, sgst: 35.10, total: 970.20 },
    billedRows: [
      { gross: 600, gstPercent: 5, tax: 27 },
      { gross: 400, gstPercent: 12, tax: 43.20 }
    ]
  },
  {
    id: 1004,
    behaviour: 'invoice applies the ₹150 SAVE10 cap before GST on ₹2,240',
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 800, qty: 2, hsn: '1006', gstRate: 5 },
      { name: 'Tea', price: 320, qty: 2, hsn: '0902', gstRate: 18 }
    ],
    invoiceFigures: { subtotal: 2240, discount: 150, tax: 182.13, cgst: 91.07, sgst: 91.06, total: 2272.13 },
    invoiceRows: [
      { gross: 1600, gstPercent: 5, tax: 74.64 },
      { gross: 640, gstPercent: 18, tax: 107.49 }
    ],
    billedFigures: { subtotal: 2240, discount: 150, tax: 182.13, cgst: 91.07, sgst: 91.06, total: 2272.13 },
    billedRows: [
      { gross: 1600, gstPercent: 5, tax: 74.64 },
      { gross: 640, gstPercent: 18, tax: 107.49 }
    ]
  },
  {
    id: 1008,
    behaviour: 'invoice matches billing for 18% items without a coupon',
    coupon: '',
    items: [
      { name: 'Tea', price: 125, qty: 2, hsn: '0902', gstRate: 18 },
      { name: 'Coffee', price: 99.50, qty: 1, hsn: '0901', gstRate: 18 }
    ],
    invoiceFigures: { subtotal: 349.50, discount: 0, tax: 62.91, cgst: 31.46, sgst: 31.45, total: 412.41 },
    invoiceRows: [
      { gross: 250, gstPercent: 18, tax: 45 },
      { gross: 99.50, gstPercent: 18, tax: 17.91 }
    ],
    billedFigures: { subtotal: 349.50, discount: 0, tax: 62.91, cgst: 31.46, sgst: 31.45, total: 412.41 },
    billedRows: [
      { gross: 250, gstPercent: 18, tax: 45 },
      { gross: 99.50, gstPercent: 18, tax: 17.91 }
    ]
  }
];

function figures(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total
  };
}

cases.forEach(function (example) {
  test('CURRENT BEHAVIOUR: #' + example.id + ' ' + example.behaviour, function () {
    var order = { id: example.id, items: example.items, coupon: example.coupon };
    var calculated = invoice.computeInvoiceFigures(order);
    var billed = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual(figures(calculated), example.invoiceFigures, 'invoice figures');
    assert.deepStrictEqual(calculated.rows.map(function (row) {
      return { gross: row.line, gstPercent: row.gstPercent, tax: row.lineTax };
    }), example.invoiceRows, 'invoice line GST');

    assert.deepStrictEqual(figures(billed), example.billedFigures, 'billed figures');
    assert.deepStrictEqual(billed.lines.map(function (line) {
      return { gross: line.gross, gstPercent: line.gstPercent, tax: line.tax };
    }), example.billedRows, 'billed line GST');
  });
});

test('invoice matches checkout for a capped coupon and mixed HSN slabs', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 800, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 320, qty: 2, hsn: '0405' }
    ]
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var calculated = invoice.computeInvoiceFigures(order);
  var expected = { subtotal: 2240, discount: 150, tax: 146.30, cgst: 73.15, sgst: 73.15, total: 2236.30 };

  assert.deepStrictEqual(figures(billed), expected, 'checkout figures');
  assert.deepStrictEqual(figures(calculated), expected, 'invoice figures');
  assert.deepStrictEqual(calculated.rows.map(function (row) {
    return { hsn: row.hsn, gstPercent: row.gstPercent, tax: row.lineTax };
  }), [
    { hsn: '1006', gstPercent: 5, tax: 74.64 },
    { hsn: '0405', gstPercent: 12, tax: 71.66 }
  ], 'invoice line GST');

  var savedOrder = Object.assign({}, order, figures(billed));
  var wasActive = config.coupons.SAVE10.active;
  config.coupons.SAVE10.active = false;
  try {
    assert.deepStrictEqual(invoice.computeInvoiceFigures(savedOrder), calculated,
      'reprinting preserves the billed discount and GST after SAVE10 is deactivated');
  } finally {
    config.coupons.SAVE10.active = wasActive;
  }

  var legacyOrder = {
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 260, qty: 1, hsn: '0405' }
    ],
    subtotal: 900, discount: 0, tax: 162, total: 1062
  };
  var legacyInvoice = invoice.computeInvoiceFigures(legacyOrder);
  assert.deepStrictEqual(figures(legacyInvoice),
    { subtotal: 900, discount: 0, tax: 162, cgst: 81, sgst: 81, total: 1062 },
    'reprinting preserves the flat rate billed before the HSN migration');
  assert.deepStrictEqual(legacyInvoice.rows.map(function (row) {
    return { gstPercent: row.gstPercent, tax: row.lineTax };
  }), [
    { gstPercent: 18, tax: 115.20 },
    { gstPercent: 18, tax: 46.80 }
  ]);

  var legacyCouponInvoice = invoice.computeInvoiceFigures({
    items: [{ name: 'Rice', price: 300.10, qty: 1, hsn: '1006' }],
    coupon: 'WELCOME',
    subtotal: 300.10, discount: 15.01, tax: 51.32, total: 336.42
  });
  assert.deepStrictEqual(figures(legacyCouponInvoice),
    { subtotal: 300.10, discount: 15.01, tax: 51.32, cgst: 25.66, sgst: 25.66, total: 336.42 },
    'reprinting preserves legacy GST when a percentage coupon was rounded for storage');
  assert.equal(legacyCouponInvoice.rows[0].gstPercent, 18);
  assert.equal(legacyCouponInvoice.rows[0].lineTax, 51.32);
});
