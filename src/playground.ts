// --------------------------------------------------
// Playground simple para verificar manualmente el comportamiento del rebalanceo.
// --------------------------------------------------

import { AllocatedStock, Portfolio, Stock } from './portfolio.js';

// --------------------------------------------------
// CASO 1
// Rebalanceo básico.
//
// AAPL está sobreponderado y META está subponderado.
// El rebalanceo debería vender AAPL y comprar META.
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

console.log('================= CASO 1 =================');
console.log(JSON.stringify(result1, null, 2));

// --------------------------------------------------
// CASO 2
// Stock faltante.
//
// AAPL existe en el portafolio, pero GOOG no.
// El rebalanceo debería vender AAPL y comprar GOOG.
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

console.log('================= CASO 2 =================');
console.log(JSON.stringify(result2, null, 2));

// --------------------------------------------------
// CASO 3
// Restricción de shares enteras.
//
// El rebalanceo ideal requiere shares fraccionarias.
// Como esta implementación solo soporta shares enteras,
// los trades se proyectan a cantidades ejecutables de shares enteras.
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

console.log('================= CASO 3 =================');
console.log(JSON.stringify(result3, null, 2));

// --------------------------------------------------
// CASO 4
// Banda de tolerancia.
//
// El portafolio ya está suficientemente cerca de la asignación objetivo.
// El algoritmo debería omitir la generación de trades.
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

console.log('================= CASO 4 =================');
console.log(JSON.stringify(result4, null, 2));
