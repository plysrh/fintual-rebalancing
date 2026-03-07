// -----------------------------
// -----------------------------
// -----------------------------
// -----------------------------
// Simple playground to manually verify the rebalance behavior.
// -----------------------------
import { AllocatedStock, Portfolio, Stock } from './portfolio.js';

// Case 1:
//  - AAPL and META are both overweighted and should be partially sold.
//  - AAPL is more overweighted than META, so it should be sold first.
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

console.log(JSON.stringify(result1, null, 2));

// Case 2:
//  - AAPL is overweighted and should be partially sold.
//  - GOOG is underweighted and should be partially bought.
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

console.log(JSON.stringify(result2, null, 2));
