// --------------------------------------------------
// Playground simple para probar el rebalanceo.
// --------------------------------------------------

import { AllocatedStock, Portfolio, Stock } from './portfolio.js';

// --------------------------------------------------
// CASO 1
// Rebalanceo básico.
//
// Aquí el portafolio está desbalanceado:
// AAPL pesa demasiado y META pesa muy poco.
//
// La expectativa es simple:
// vender parte de AAPL y usar esos fondos para comprar META.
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
// En este caso el portafolio tiene AAPL, pero la asignación objetivo
// también tiene a GOOG.
//
// Eso obliga al algoritmo a detectar que no solo hay que vender,
// sino también incorporar un stock que todavía no existe en el portafolio.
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
// El rebalanceo ideal podría pedir algo como:
//
// comprar 1.37 shares de GOOG
//
// Matemáticamente eso tiene sentido.
// Operativamente, en esta implementación, no.
//
// Como aquí trabajamos con shares enteras, el algoritmo aproxima
// ese resultado usando cantidades enteras de shares.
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
// Tolerancia.
//
// No todo desajuste merece drama.
// Si el portafolio ya está cerca de su objetivo,
// podemos tolerar pequeñas diferencias.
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
