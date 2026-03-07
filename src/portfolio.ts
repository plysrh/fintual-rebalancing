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
// Mínimo valor para considerar un trade relevante. Si el valor del trade es menor a este umbral, lo ignoramos.
const MIN_TRADE_NOTIONAL = 10;
// Margen tolerable entre el peso actual y el peso objetivo para considerarlos suficientemente cercanos y no
// generar trades innecesarios.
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

// -----------------------------
// Portfolio
// -----------------------------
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
      10,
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
   * Imagina que quieres mantener una canasta de frutas con 50% manzanas y 50% peras. Si el
   * precio de las manzanas sube más que el de las peras, la proporción se desordena aunque no
   * hayas cambiado la cantidad de frutas.
   *
   * El rebalanceo consiste en vender parte de lo que sobra y comprar lo que falta.
   *
   * Este método aplica exactamente esa idea a un portafolio de stocks.
   *
   * Conceptualmente el algoritmo implementado compara dos estados:
   * 
   * 1. el estado actual del portafolio
   * 2. el estado ideal del portafolio según los pesos objetivo de cada stock
   *
   * La diferencia entre ambos estados determina qué trades de compra o venta serían necesarios para acercar
   * el portafolio nuevamente a su composición deseada.
   *
   * El algoritmo sigue dos pasos principales:
   *
   * Paso 1 — observar el estado actual
   * Se calcula el valor de cada stock y el valor total del portafolio.
   *
   * Paso 2 — calcular el estado objetivo
   * Usando el valor total del portafolio, se determina cuánto debería valer cada stock según su peso objetivo y se
   * generan trades candidatos.
   *
   * Finalmente se aplican algunos ajustes para que los trades resultantes sean razonables de ejecutar.
   */
  public rebalance(lastAvailablePrices: Record<string, number>): RebalanceResult {
    if (isEmptyObject<number>(lastAvailablePrices)) {
      throw new Error('Last available prices are required to rebalance the portfolio');
    }

    const states: RebalanceState[] = [];
    let totalMarketValue = 0;

    // Paso 1:
    // Primero entendemos qué tenemos hoy. Nada de rebalancear a ciegas.
    // Aquí calculamos cuánto vale cada stock y cuánto vale, en total, el portafolio.
    for (const ticker of this.tickers) {
      const stock = this.stocks.get(ticker);
      const lastPrice = lastAvailablePrices[ticker];

      if (lastPrice === undefined) {
        throw new Error(`Missing last available price for ${ticker}`);
      }

      if (isNonPositiveNumber(lastPrice)) {
        throw new Error(`Last available price for ${ticker} must be a finite positive number`);
      }

      // Aunque hoy no tengamos shares de este stock, igual necesitamos su precio.
      // ¿La razón? Podría ser justo el candidato que deberíamos comprar.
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

    // Paso 2:
    // Con el valor total del portafolio ya conocido, ahora sí podemos preguntar:
    // “¿cuánto debería valer cada stock si todo estuviera perfectamente balanceado?”
    // Y desde ahí, comparar contra la realidad.
    for (const state of states) {
      const currentWeight = totalMarketValue <= 0 ? 0 : state.currentValue / totalMarketValue;
      const targetValue = totalMarketValue * state.targetWeight;
      const deltaWeight = Math.abs(state.targetWeight - currentWeight);

      // Si el peso actual ya está suficientemente cerca del objetivo,
      // mejor no inventar trades innecesarios.
      if (deltaWeight <= REBALANCE_TOLERANCE) {
        continue;
      }

      const deltaValue = targetValue - state.currentValue;

      // Si no falta ni sobra valor, no hay nada que hacer.
      if (deltaValue === 0) {
        continue;
      }

      const side: TradeSide = deltaValue > 0 ? 'BUY' : 'SELL';
      const requiredValue = Math.abs(deltaValue);

      // A diferencia de la versión anterior, aquí sí permitimos fractional shares.
      // Eso simplifica bastante las cosas: ya no necesitamos forzar la cantidad de shares a un
      // entero usando floor. Ahora podemos expresar mucho mejor el valor exacto que se necesita
      // comprar o vender.
      const requiredShares = requiredValue / state.currentPrice;

      if (requiredShares === 0) {
        continue;
      }

      // En ventas seguimos teniendo una regla obvia pero importante: no se puede vender más de lo
      // que existe en el portafolio.
      const shares = side === 'SELL' ? Math.min(requiredShares, state.shares) : requiredShares;

      if (shares === 0) {
        continue;
      }

      const notional = roundNumber(shares * state.currentPrice, 2);

      if (notional < MIN_TRADE_NOTIONAL) {
        continue;
      }

      const trade: Trade = {
        ticker: state.ticker,
        side,
        shares: roundNumber(shares, 6),
        price: roundNumber(state.currentPrice, 2),
        notional,
      };

      if (side === 'BUY') {
        buyCandidates.push(trade);
        totalBuyValue += trade.notional;
      } else {
        sellCandidates.push(trade);
        totalSellValue += trade.notional;
      }
    }

    // Orden estable y predecible. Primero los SELLs para liberar fondos y luego los BUYs para usar esos fondos.
    buyCandidates.sort((a, b) => b.notional - a.notional || a.ticker.localeCompare(b.ticker));
    sellCandidates.sort((a, b) => b.notional - a.notional || a.ticker.localeCompare(b.ticker));

    // Si las compras ideales cuestan más que los fondos generados por las ventas, reducimos todas las compras
    // proporcionalmente.
    // La idea no es dejar a unas sí y a otras no, sino bajar el volumen general manteniendo, lo mejor posible,
    // la intención original del rebalanceo.
    const scaledFactor = totalBuyValue === 0 ? 0 : Math.min(1, totalSellValue / totalBuyValue);
    const buyTrades: Trade[] = [];

    for (const trade of buyCandidates) {
      const scaledShares = trade.shares * scaledFactor;

      if (scaledShares === 0) {
        continue;
      }

      const notional = roundNumber(scaledShares * trade.price, 2);

      if (notional < MIN_TRADE_NOTIONAL) {
        continue;
      }

      buyTrades.push({
        notional,
        price: trade.price,
        shares: roundNumber(scaledShares, 6),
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
