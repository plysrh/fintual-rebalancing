// -----------------------------
// Tipos
// -----------------------------
type Trade = {
  notional: number;
  price: number;
  shares: number;
  side: TradeSide;
  ticker: string;
};
type TradeSide = 'BUY' | 'SELL';
type RebalanceState = {
  currentPrice: number;
  currentValue: number;
  currentWeight: number;
  shares: number;
  targetValue: number;
  targetWeight: number;
  ticker: string;
};
type RebalanceResult = {
  buys: Trade[];
  sells: Trade[];
  totalMarketValue: number;
  trades: Trade[];
};

// -----------------------------
// Configuración
// -----------------------------
const REBALANCE_TOLERANCE = 0.02;

// -----------------------------
// Utilidades
// -----------------------------
function roundNumber(value: number, decimals: number) {
  const factor = 10 ** decimals;

  return Math.round(value * factor) / factor;
}

// -----------------------------
// Validators
// -----------------------------
// Predicados de string.
function isEmptyString(value: string) {
  return value.trim().length === 0;
}

// Predicados numéricos.
function isNonFiniteNumber(value: number) {
  return !Number.isFinite(value);
}
function isNonIntegerNumber(value: number) {
  return !Number.isInteger(value);
}
function isNegativeNumber(value: number) {
  return isNonFiniteNumber(value) || value < 0;
}
function isNonPositiveNumber(value: number) {
  return isNonFiniteNumber(value) || value <= 0;
}
function isNonWeightNumber(value: number) {
  return isNonFiniteNumber(value) || value < 0 || value > 1;
}

// Predicados de estructuras de datos.
function hasDuplicateStrings(values: string[]) {
  return new Set(values).size !== values.length;
}
// Implementación mínima por ahora: solo revisa si el objeto tiene llaves.
function isEmptyObject<T = unknown>(value: Record<string, T>) {
  return Object.keys(value).length === 0;
}

// -----------------------------
// Dominio y entidades
// -----------------------------
export class Stock {
  constructor(public readonly ticker: string, public readonly shares: number) {
    if (isEmptyString(ticker)) {
      throw new Error('Stock ticker is required');
    }

    if (isNegativeNumber(shares) || isNonIntegerNumber(shares)) {
      throw new Error('Stock shares must be a finite non-negative integer');
    }
  }

  public currentPrice(lastAvailablePrice: number) {
    if (isNonPositiveNumber(lastAvailablePrice)) {
      throw new Error('Stock current price must be a finite positive number');
    }

    return lastAvailablePrice;
  }
}

export class AllocatedStock {
  constructor(public readonly ticker: string, public readonly weight: number) {
    if (isEmptyString(ticker)) {
      throw new Error('Allocated stock ticker is required');
    }

    if (isNonWeightNumber(weight)) {
      throw new Error('Allocated stock weight must be a fraction between 0 and 1');
    }
  }
}

export class Portfolio {
  private readonly stocks: Map<string, Stock>;
  private readonly allocatedStocks: Map<string, AllocatedStock>;
  private readonly tickers: Set<string>;

  constructor(stocks: Stock[], allocatedStocks: AllocatedStock[]) {
    if (stocks.length === 0) {
      throw new Error('Portfolio must contain at least one stock');
    }

    if (allocatedStocks.length === 0) {
      throw new Error('Portfolio must contain at least one allocated stock');
    }

    if (hasDuplicateStrings(stocks.map(stock => stock.ticker))) {
      throw new Error('Portfolio cannot contain duplicate stocks');
    }

    if (hasDuplicateStrings(allocatedStocks.map(allocatedStock => allocatedStock.ticker))) {
      throw new Error('Portfolio cannot contain duplicate allocated stocks');
    }

    const totalWeight = roundNumber(
      allocatedStocks.reduce((total, allocatedStock) => total + allocatedStock.weight, 0),
      2,
    );

    if (totalWeight !== 1) {
      throw new Error('Portfolio allocation weights must sum to 1');
    }

    this.stocks = new Map(stocks.map(stock => [stock.ticker, stock]));
    this.allocatedStocks = new Map(
      allocatedStocks.map(allocatedStock => [allocatedStock.ticker, allocatedStock]),
    );

    this.tickers = new Set([
      ...this.stocks.keys(),
      ...this.allocatedStocks.keys(),
    ]);
  }

  /**
   * El rebalanceo se implementa como un algoritmo de tres pasadas.
   *
   * Pasada 1 – Leer el estado actual del portafolio.
   * Para cada ticker, calcular el valor actual del stock y acumular
   * el valor total de mercado del portafolio. Esto establece el estado
   * actual del portafolio antes de tomar cualquier decisión de rebalanceo.
   *
   * Pasada 2 – Calcular el estado objetivo del portafolio.
   * Una vez conocido el valor total de mercado, calcular el peso actual
   * y el valor objetivo de cada stock según el peso asignado.
   *
   * Pasada 3 – Generar trades de rebalanceo.
   * Comparar el valor actual de cada stock con su valor objetivo. La diferencia
   * determina si ese stock debe comprarse o venderse, y en qué cantidad.
   *
   * Separar estas responsabilidades mantiene el algoritmo simple y evita mezclar
   * cálculos que dependen del valor total de mercado con aquellos que dependen
   * de stocks individuales.
   */
  public rebalance(lastAvailablePrices: Record<string, number>): RebalanceResult {
    if (isEmptyObject<number>(lastAvailablePrices)) {
      throw new Error('Last available prices are required to rebalance the portfolio');
    }

    const states: RebalanceState[] = [];
    let totalMarketValue = 0;

    // Primera pasada: calcular el valor actual de cada stock y el valor total de mercado del portafolio.
    for (const ticker of this.tickers) {
      const stock = this.stocks.get(ticker);
      const lastPrice = lastAvailablePrices[ticker];

      if (lastPrice === undefined) {
        throw new Error(`Missing last available price for ${ticker}`);
      }

      if (isNonPositiveNumber(lastPrice)) {
        throw new Error(`Last available price for ${ticker} must be a finite positive number`);
      }

      // Aunque el portafolio no mantenga actualmente este stock,
      // se necesita un precio de mercado válido para calcular un posible BUY trade.
      const currentPrice = stock
        ? stock.currentPrice(lastPrice)
        : new Stock(ticker, 0).currentPrice(lastPrice);
      const shares = stock?.shares ?? 0;
      const currentValue = shares * currentPrice;
      const targetWeight = this.allocatedStocks.get(ticker)?.weight ?? 0;

      totalMarketValue += currentValue;

      states.push({
        currentPrice,
        currentValue,
        currentWeight: 0,
        shares,
        targetValue: 0,
        targetWeight,
        ticker,
      });
    }

    totalMarketValue = roundNumber(totalMarketValue, 2);

    // Segunda pasada: calcular el peso actual y el valor objetivo de cada stock.
    for (const state of states) {
      state.currentWeight = totalMarketValue <= 0 ? 0 : state.currentValue / totalMarketValue;
      state.targetValue = totalMarketValue * state.targetWeight;
    }

    const allBuyTrades: Trade[] = [];
    const allSellTrades: Trade[] = [];

    // Tercera pasada: generar instrucciones de trade ejecutables.
    //
    // Además del cálculo ideal de rebalanceo, esta implementación
    // introduce restricciones prácticas de ejecución:
    //
    // - las shares se modelan como enteros
    // - los SELL trades no pueden exceder las shares actualmente mantenidas
    // - los BUY trades se escalan proporcionalmente cuando su valor total excede
    //   los fondos provistos por los SELL trades
    for (const state of states) {
      const weightGap = Math.abs(state.targetWeight - state.currentWeight);

      // Si el stock ya está suficientemente cerca de su asignación objetivo,
      // se omite el rebalanceo en esta iteración.
      if (weightGap <= REBALANCE_TOLERANCE) {
        continue;
      }

      const deltaValue = state.targetValue - state.currentValue;

      if (deltaValue === 0) {
        continue;
      }

      const side: TradeSide = deltaValue > 0 ? 'BUY' : 'SELL';
      const requiredValue = Math.abs(deltaValue);

      // Las shares se modelan como enteros no negativos en esta implementación.
      // El rebalanceo ideal es continuo en espacio de valor, pero los trades
      // ejecutables deben usar cantidades discretas de shares. Por eso, la cantidad
      // requerida de shares se proyecta a un entero usando floor.
      const requiredShares = Math.floor(requiredValue / state.currentPrice);

      if (requiredShares === 0) {
        continue;
      }

      // Un SELL trade nunca puede exceder la cantidad de shares actualmente mantenidas.
      // Esto asegura que el rebalanceo no genere un trade imposible.
      const shares = side === 'SELL' ? Math.min(requiredShares, state.shares) : requiredShares;

      if (shares === 0) {
        continue;
      }

      const notional = roundNumber(shares * state.currentPrice, 2);
      const trade: Trade = {
        notional,
        price: roundNumber(state.currentPrice, 2),
        shares,
        side,
        ticker: state.ticker,
      };

      if (side === 'BUY') {
        allBuyTrades.push(trade);
      }

      if (side === 'SELL') {
        allSellTrades.push(trade);
      }
    }

    // Ordenar trades de forma determinística para que el output sea estable y predecible.
    // Los SELL trades se listan primero porque proveen los fondos usados por los BUY trades.
    allBuyTrades.sort((a, b) => b.notional - a.notional || a.ticker.localeCompare(b.ticker));
    allSellTrades.sort((a, b) => b.notional - a.notional || a.ticker.localeCompare(b.ticker));

    const totalSellValue = allSellTrades.reduce((total, trade) => total + trade.notional, 0);
    const totalBuyValue = allBuyTrades.reduce((total, trade) => total + trade.notional, 0);

    // Si el valor total de compra excede los fondos liberados por los SELL trades,
    // todos los BUY trades se escalan proporcionalmente antes de convertirlos en
    // trades finales ejecutables con shares enteras.
    const buyScaleFactor =
      totalBuyValue === 0
        ? 0
        : Math.min(1, totalSellValue / totalBuyValue);

    const buyTrades: Trade[] = [];

    for (const trade of allBuyTrades) {
      const scaledNotional = trade.notional * buyScaleFactor;
      const shares = Math.floor(scaledNotional / trade.price);

      if (shares === 0) {
        continue;
      }

      const notional = roundNumber(shares * trade.price, 2);

      buyTrades.push({
        notional,
        price: trade.price,
        shares,
        side: trade.side,
        ticker: trade.ticker,
      });
    }

    const allTrades = [...allSellTrades, ...buyTrades];

    return {
      buys: buyTrades,
      sells: allSellTrades,
      totalMarketValue,
      trades: allTrades,
    };
  }
}
