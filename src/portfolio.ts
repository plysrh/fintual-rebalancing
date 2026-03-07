// -----------------------------
// -----------------------------
// -----------------------------
// -----------------------------
// Types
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
  targetWeight: number;
  targetValue: number;
  ticker: string;
};
type RebalanceResult = {
  buys: Trade[];
  sells: Trade[];
  totalMarketValue: number;
  trades: Trade[];
};

// -----------------------------
// -----------------------------
// -----------------------------
// -----------------------------
// Utilities
// -----------------------------
function roundNumber(value: number, decimals: number) {
  const factor = 10 ** decimals;

  return Math.round(value * factor) / factor;
}

// -----------------------------
// -----------------------------
// -----------------------------
// -----------------------------
// Validators
// -----------------------------
// String predicates.
function isEmptyString(value: string) {
  return value.trim().length === 0;
}

// Number predicates.
function isNonFiniteNumber(value: number) {
  return !Number.isFinite(value);
}
function isNonIntegerNumber(value: number) {
  return !Number.isInteger(value);
}
function isNegativeNumber(value: number) {
  return isNonFiniteNumber(value) || isNonIntegerNumber(value) || value < 0;
}
function isNonPositiveNumber(value: number) {
  return isNonFiniteNumber(value) || value <= 0;
}
function isNonWeightNumber(value: number) {
  return isNonFiniteNumber(value) || value < 0 || value > 1;
}

// Data structure predicates.
function hasDuplicateStrings(values: string[]) {
  return new Set(values).size !== values.length;
}
// Minimal implementation for now: only checks whether the object has any keys.
function isEmptyObject<T = unknown>(value: Record<string, T>) {
  return Object.keys(value).length === 0;
}

// -----------------------------
// -----------------------------
// -----------------------------
// -----------------------------
// Domain
// -----------------------------
export class Stock {
  constructor(public readonly ticker: string, public readonly shares: number) {
    if (isEmptyString(ticker)) {
      throw new Error('Stock ticker is required');
    }

    if (isNegativeNumber(shares)) {
      throw new Error('Stock shares must be a finite non-negative number');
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
      allocatedStocks.reduce((total, allocatedStock) => total + (allocatedStock?.weight ?? 0), 0),
      2,
    );

    if (totalWeight !== 1) {
      throw new Error('Portfolio allocation weights must sum to 1');
    }

    this.stocks = new Map(stocks.map(stock => [stock.ticker, stock]));
    this.allocatedStocks = new Map(allocatedStocks.map(allocatedStock => [allocatedStock.ticker, allocatedStock]));
    this.tickers = new Set([
      ...this.stocks.keys(),
      ...this.allocatedStocks.keys(),
    ]);
  }

  /**
   * Rebalancing is implemented as a three-pass algorithm.
   *
   * Pass 1 – Read the current portfolio state.
   * For each stock ticker, compute the stock's current value and accumulate
   * the portfolio's total market value. This establishes the current state
   * of the portfolio before any rebalance decision is made.
   *
   * Pass 2 – Compute the target portfolio state.
   * Once the total market value is known, compute each stock's current weight
   * and target value based on its allocated stock weight.
   *
   * Pass 3 – Generate rebalance trades.
   * Compare each stock's current value against its target value. The difference
   * determines whether that stock should be bought or sold, and by how much.
   *
   * Separating these concerns keeps the algorithm simple and avoids mixing
   * calculations that depend on the total market value with those that depend
   * on individual stocks.
   */
  public rebalance(lastAvailablePrices: Record<string, number>): RebalanceResult {
    if (isEmptyObject<number>(lastAvailablePrices)) {
      throw new Error('Last available prices are required to rebalance the portfolio');
    }

    const states: RebalanceState[] = [];
    let totalMarketValue = 0;

    // First pass: compute each stock's current value and the portfolio's total market value.
    for (const ticker of this.tickers) {
      const stock = this.stocks.get(ticker);
      const lastPrice = lastAvailablePrices[ticker];

      if (lastPrice === undefined) {
        throw new Error(`Missing last available price for ${ticker}`);
      }

      if (isNonPositiveNumber(lastPrice)) {
        throw new Error(`Last available price for ${ticker} must be a finite positive number`);
      }

      // Even if the portfolio does not currently hold this stock, a valid market price is still
      // required to compute a potential BUY trade.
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

    // Second pass: compute each stock's current weight and target value.
    for (const state of states) {
      state.currentWeight = totalMarketValue <= 0 ? 0 : state.currentValue / totalMarketValue;
      state.targetValue = totalMarketValue * state.targetWeight;
    }

    const allBuyTrades: Trade[] = [];
    const allSellTrades: Trade[] = [];

    // Third pass: compare current vs target values and generate BUY/SELL trade candidates.
    for (const state of states) {
      const deltaValue = state.targetValue - state.currentValue;

      if (deltaValue === 0) {
        continue;
      }

      const side: TradeSide = deltaValue > 0 ? 'BUY' : 'SELL';
      const requiredValue = Math.abs(deltaValue);
      // Shares are modeled as non-negative integers in this implementation.
      // The ideal rebalance amount is continuous in value space, but executable
      // trades must use discrete share quantities. Therefore the required number
      // of shares is projected to an integer using floor.
      const requiredShares = Math.floor(requiredValue / state.currentPrice);

      if (requiredShares === 0) {
        continue;
      } 

      // A SELL trade can never exceed the number of shares currently held.
      // This ensures that the rebalance never generates an impossible trade.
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

    // Order trades deterministically. Larger notional first, then ticker.
    allBuyTrades.sort((a, b) => b.notional - a.notional || a.ticker.localeCompare(b.ticker));
    allSellTrades.sort((a, b) => b.notional - a.notional || a.ticker.localeCompare(b.ticker));

    // Rebalancing should not require additional funds.
    // BUY trades are therefore limited by the cash generated from SELL trades.
    const buyTrades: Trade[] = [];
    let totalSellValue = allSellTrades.reduce((total, trade) => total + trade.notional, 0);

    for (const trade of allBuyTrades) {
      // Determine how many shares can be get using the left funds provided by the sell trades.
      // This ensures that the rebalance plan remains self-funded.
      const affordableShares = Math.floor(totalSellValue / trade.price);
      const shares = Math.min(trade.shares, affordableShares);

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

      totalSellValue = roundNumber(totalSellValue - notional, 2);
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
