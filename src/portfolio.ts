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
  shares: number;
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
// Mínimo valor para considerar un trade relevante. Si el valor del trade es
// menor a este umbral, lo ignoramos.
const MIN_TRADE_NOTIONAL = 10;
// Diferencia despreciable entre el peso actual y el peso objetivo.
// Si la diferencia es menor a este umbral, la ignoramos.
const REBALANCE_TOLERANCE = 0.02;

// -----------------------------
// Utilidades
// -----------------------------
function roundNumber(value: number, decimals: number) {
  const factor = 10 ** decimals;

  return Math.round(value * factor) / factor;
}

// -----------------------------
// Validadores
// -----------------------------
function isEmptyString(value: string) {
  return value.trim().length === 0;
}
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
function hasDuplicateStrings(values: string[]) {
  return new Set(values).size !== values.length;
}
// Implementación mínima que solo revisa si el objeto tiene llaves.
// No necesito más por ahora...
function isEmptyObject<T = unknown>(value: Record<string, T>) {
  return Object.keys(value).length === 0;
}

// -----------------------------
// Dominio
// -----------------------------
export class Stock {
  constructor(public readonly ticker: string, public readonly shares: number) {
    if (isEmptyString(ticker)) {
      throw new Error('Stock ticker is required');
    }

    if (isNegativeNumber(shares) || isNonIntegerNumber(shares)) {
      throw new Error('Stock shares must be a finite integer');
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
    this.tickers = new Set([...this.stocks.keys(), ...this.allocatedStocks.keys()]);
  }

  /**
   * El rebalanceo se implementa como un algoritmo de dos pasos.
   *
   * Paso 1:
   * mirar el portafolio tal como está hoy y calcular cuánto vale realmente.
   *
   * Paso 2:
   * comparar ese estado actual con la asignación objetivo y, desde ahí,
   * construir los trades que intentarían corregir el desorden.
   *
   * La idea general es simple:
   * primero entendemos qué tenemos,
   * después calculamos qué deberíamos tener,
   * y finalmente decidimos qué habría que vender y qué habría que comprar.
   *
   * Nada demasiado mágico. Solo un portafolio que se desordenó
   * y un algoritmo intentando dejarlo presentable otra vez.
   */
  public rebalance(lastAvailablePrices: Record<string, number>): RebalanceResult {
    if (isEmptyObject<number>(lastAvailablePrices)) {
      throw new Error('Last available prices are required to rebalance the portfolio');
    }

    const states: RebalanceState[] = [];
    let totalMarketValue = 0;

    // Primer paso:
    // recorremos todos los tickers relevantes para responder la pregunta más básica:
    // ¿cuánto vale hoy este portafolio (totalMarketValue)?
    for (const ticker of this.tickers) {
      const stock = this.stocks.get(ticker);
      const lastPrice = lastAvailablePrices[ticker];

      if (lastPrice === undefined) {
        throw new Error(`Missing last available price for ${ticker}`);
      }

      if (isNonPositiveNumber(lastPrice)) {
        throw new Error(`Last available price for ${ticker} must be a finite positive number`);
      }

      // Aunque no tengamos shares de un stock en el portafolio,
      // igual necesitamos su precio. ¿Por qué? Porque perfectamente podría ser
      // un candidato de compra en el rebalanceo.
      const currentPrice = stock ? stock.currentPrice(lastPrice) : new Stock(ticker, 0).currentPrice(lastPrice);
      const shares = stock?.shares ?? 0;
      const currentValue = shares * currentPrice;
      const targetWeight = this.allocatedStocks.get(ticker)?.weight ?? 0;

      totalMarketValue = totalMarketValue + currentValue;

      states.push({
        currentPrice,
        currentValue,
        shares,
        targetWeight,
        ticker,
      });
    }

    totalMarketValue = roundNumber(totalMarketValue, 2);

    const buyCandidates: Trade[] = [];
    const sellCandidates: Trade[] = [];
    let totalBuyValue = 0;
    let totalSellValue = 0;

    // Segundo paso:
    // ahora que ya sabemos cuánto vale el portafolio completo,
    // podemos comparar lo que cada stock vale hoy
    // versus lo que debería valer según su peso objetivo.
    for (const state of states) {
      const currentWeight = totalMarketValue <= 0 ? 0 : state.currentValue / totalMarketValue;
      const targetValue = totalMarketValue * state.targetWeight;
      const deltaWeight = Math.abs(state.targetWeight - currentWeight);

      // Si la diferencia entre el peso actual y el peso objetivo es muy pequeña,
      // lo ignoramos. 
      if (deltaWeight <= REBALANCE_TOLERANCE) {
        continue;
      }

      const deltaValue = targetValue - state.currentValue;

      // Si no falta ni sobra valor, no hay nada que hacer.
      // Portafolio en paz. Seguimos avanzando.
      if (deltaValue === 0) {
        continue;
      }

      const side: TradeSide = deltaValue > 0 ? 'BUY' : 'SELL';
      const requiredValue = Math.abs(deltaValue);

      // Aquí convertimos "valor a mover" en "cantidad de shares".
      //
      // Ejemplo:
      // si el algoritmo detecta que faltan 375 USD de un stock
      // y cada share cuesta 100 USD,
      // el cálculo natural da 3.75 shares.
      //
      // Pero como esta implementación trabaja con shares enteras,
      // nos quedamos con la parte entera usando Math.floor.
      // Eso evita comprar o vender más valor del que corresponde.
      const requiredShares = Math.floor(requiredValue / state.currentPrice);

      if (requiredShares === 0) {
        continue;
      }

      // Si el trade es de venta, no podemos vender más shares
      // de las que realmente existen en el portafolio para ese ticker.
      //
      // Dicho de forma menos elegante pero más sincera:
      // no se puede vender lo que no se tiene.
      const shares = side === 'SELL' ? Math.min(requiredShares, state.shares) : requiredShares;

      if (shares === 0) {
        continue;
      }

      const notional = roundNumber(shares * state.currentPrice, 2);

      if (notional < MIN_TRADE_NOTIONAL) {
        continue;
      }

      const trade: Trade = {
        notional,
        price: roundNumber(state.currentPrice, 2),
        shares,
        side,
        ticker: state.ticker,
      };

      if (side === 'BUY') {
        buyCandidates.push(trade);
        totalBuyValue += trade.notional;
      } else {
        sellCandidates.push(trade);
        totalSellValue += trade.notional;
      }
    }

    // Ordenamos de forma determinística para que el resultado sea estable
    // y no dependa del humor del universo, del engine, ni del orden accidental
    // en que se construyeron los arrays.
    buyCandidates.sort((a, b) => b.notional - a.notional || a.ticker.localeCompare(b.ticker));
    sellCandidates.sort((a, b) => b.notional - a.notional || a.ticker.localeCompare(b.ticker));

    // Si las compras ideales cuestan más de lo que las ventas lograron liberar,
    // hay que bajarlas a la realidad.
    //
    // Para eso escalamos todas las compras proporcionalmente.
    // Así evitamos que una compra se lleve todo y deje al resto mirando.
    const buyScaleFactor = totalBuyValue === 0 ? 0 : Math.min(1, totalSellValue / totalBuyValue);
    const buyTrades: Trade[] = [];

    for (const trade of buyCandidates) {
      const scaledValue = trade.notional * buyScaleFactor;
      const shares = Math.floor(scaledValue / trade.price);

      if (shares === 0) {
        continue;
      }

      const notional = roundNumber(shares * trade.price, 2);

      if (notional < MIN_TRADE_NOTIONAL) {
        continue;
      }

      buyTrades.push({
        notional,
        price: trade.price,
        shares,
        side: trade.side,
        ticker: trade.ticker,
      });
    }

    const allTrades = [...sellCandidates, ...buyTrades];

    return {
      buys: buyTrades,
      sells: sellCandidates,
      totalMarketValue,
      trades: allTrades,
    };
  }
}
