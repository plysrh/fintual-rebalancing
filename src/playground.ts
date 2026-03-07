// --------------------------------------------------
// Simple playground to manually verify the rebalance behavior.
// --------------------------------------------------

import { AllocatedStock, Portfolio, Stock } from './portfolio.js';

// --------------------------------------------------
// CASE 1
// Basic rebalance.
//
// AAPL is overweighted and META is underweighted.
// The rebalance should SELL AAPL and BUY META.
// --------------------------------------------------
const stocks1 = [
  new Stock('AAPL', 10),
  new Stock('META', 5),
];

const allocatedStocks1 = [
  new AllocatedStock('AAPL', 0.5),
  new AllocatedStock('META', 0.5),
];

const lastAvailablePrices1 = {
  AAPL: 200,
  META: 100,
};

const portfolio1 = new Portfolio(stocks1, allocatedStocks1);
const result1 = portfolio1.rebalance(lastAvailablePrices1);

console.log('================= CASE 1 =================');
console.log(JSON.stringify(result1, null, 2));


// --------------------------------------------------
// CASE 2
// Missing stock.
//
// AAPL exists in the portfolio but GOOG does not.
// The rebalance should SELL AAPL and BUY GOOG.
// --------------------------------------------------
const stocks2 = [
  new Stock('AAPL', 10),
];

const allocatedStocks2 = [
  new AllocatedStock('AAPL', 0.5),
  new AllocatedStock('GOOG', 0.5),
];

const lastAvailablePrices2 = {
  AAPL: 200,
  GOOG: 50,
};

const portfolio2 = new Portfolio(stocks2, allocatedStocks2);
const result2 = portfolio2.rebalance(lastAvailablePrices2);

console.log('================= CASE 2 =================');
console.log(JSON.stringify(result2, null, 2));


// --------------------------------------------------
// CASE 3
// Integer share constraint.
//
// The ideal rebalance requires fractional shares.
// Since this implementation only supports integer shares,
// trades are projected to executable integer-share amounts.
// --------------------------------------------------
const stocks3 = [
  new Stock('AAPL', 3),
];

const allocatedStocks3 = [
  new AllocatedStock('AAPL', 0.4),
  new AllocatedStock('GOOG', 0.6),
];

const lastAvailablePrices3 = {
  AAPL: 100,
  GOOG: 90,
};

const portfolio3 = new Portfolio(stocks3, allocatedStocks3);
const result3 = portfolio3.rebalance(lastAvailablePrices3);

console.log('================= CASE 3 =================');
console.log(JSON.stringify(result3, null, 2));


// --------------------------------------------------
// CASE 4
// Tolerance band.
//
// The portfolio is already close enough to the target allocation.
// The rebalance algorithm should skip generating trades.
// --------------------------------------------------
const stocks4 = [
  new Stock('AAPL', 10),
  new Stock('META', 10),
];

const allocatedStocks4 = [
  new AllocatedStock('AAPL', 0.5),
  new AllocatedStock('META', 0.5),
];

const lastAvailablePrices4 = {
  AAPL: 100,
  META: 98,
};

const portfolio4 = new Portfolio(stocks4, allocatedStocks4);
const result4 = portfolio4.rebalance(lastAvailablePrices4);

console.log('================= CASE 4 =================');
console.log(JSON.stringify(result4, null, 2));
