# Challenge de Rebalanceo de Portafolio

Implementación de rebalanceo de portafolio de stocks.

## Enunciado del desafío

```
You’re building a portfolio management module, part of a personal investments and trading app.

Construct a simple Portfolio class that has a collection of Stocks. Assume each Stock has a “Current Price” method that receives the last available price.

Also, the Portfolio class has a collection of allocated Stocks that represents the distribution of the Stocks the Portfolio is aiming (i.e. 40% META, 60% AAPL).

Provide a portfolio rebalance method to know which Stocks should be sold and which ones should be bought to have a balanced Portfolio based on the portfolio’s allocation.

Add documentation/comments to understand your thinking process and solution.
```

## Entendiendo el problema

Imagina que tienes una canasta de frutas y quieres mantener siempre la siguiente proporción:
- 50% manzanas
- 50% peras

Al principio lo logras. Compras frutas hasta que la mitad del valor de la canasta son manzanas y la otra mitad peras.

Pero luego pasa algo interesante: los precios cambian.

Tal vez las manzanas suben de precio y las peras bajan. Aunque no hayas cambiado la cantidad de frutas, ahora la canasta podría verse así:
- 70% manzanas
- 30% peras

La proporción ya no es la que querías originalmente.

El rebalanceo consiste en ajustar la canasta para volver a una proporción cercana a la deseada. En este ejemplo, eso implicaría:
- vender algunas manzanas
- comprar algunas peras

Y eso hasta volver a una proporción cercana a 50% / 50%.

Un portafolio de inversiones funciona de forma muy similar. En lugar de frutas tenemos stocks, y en lugar de proporciones arbitrarias tenemos una asignación objetivo del portafolio.

El desafío describe un portafolio compuesto por dos conjuntos principales:
- un conjunto de Stocks, que representa las shares presentes en el portafolio
- un conjunto de AllocatedStocks, que representa la composición deseada del portafolio

El problema consiste en comparar:
- cuánto vale hoy cada stock
- cuánto debería valer según la asignación objetivo

La diferencia entre ambos valores determina si corresponde:
- comprar más de un stock
- vender parte de otro
- o simplemente no hacer nada

El objetivo del algoritmo de rebalanceo es calcular qué trades serían necesarios para acercar el portafolio nuevamente a su composición deseada.

## Supuestos

Como el enunciado deja varios detalles abiertos, fue necesario asumir algunas reglas explícitas para mantener la implementación consistente.

En esta versión se asume que:
- Los precios se entregan al momento de ejecutar el rebalanceo.
- Los precios representan el último precio disponible de mercado.
- Las shares se modelan como números no negativos y pueden ser fraccionarias.
- Los pesos del portafolio se expresan como valores normalizados en el rango [0, 1].
- Los pesos del portafolio deben sumar exactamente 1.
- El portafolio puede contener stocks que no estén presentes en la asignación objetivo.
- La asignación objetivo puede contener stocks que aún no estén presentes en el portafolio.
- El rebalanceo no introduce fondos externos al sistema.

## Consideraciones del mundo real

En un mundo ideal, un rebalanceo podría ajustar el portafolio exactamente a su configuración objetivo.

Sin embargo, en el mundo real existen varias limitaciones que obligan a adaptar el resultado para que
los trades generados sean razonables y ejecutables.

Entre esas limitaciones se encuentran:
- Un trade de venta no puede vender más shares de las que existen en el portafolio.
- Las compras deben financiarse utilizando los fondos generados por las ventas.
- Si el valor total de las compras supera los fondos disponibles, las compras se reducen proporcionalmente.
- Se aplica un margen tolerable para evitar rebalancear stocks que ya están muy cerca de su peso objetivo.
- Se ignoran trades muy pequeños que pueden considerarse irrelevantes.

Estas restricciones influyen directamente en el diseño del algoritmo de rebalanceo descrito en la siguiente sección.

## Diseño del algoritmo

Para mantener la solución clara y fácil de razonar, el rebalanceo se implementa como un algoritmo de dos pasos.

### Paso 1 — Analizar el estado actual del portafolio

En este paso se calcula:
- el valor actual de cada stock
- el valor total de mercado del portafolio

Esto permite entender la situación real del portafolio y detectar dónde existen desbalances.

### Paso 2 — Comparar contra la asignación objetivo

Una vez conocido el valor total del portafolio, ya es posible responder a la pregunta: ¿cuánto debería
valer cada stock si el portafolio respetara exactamente su peso objetivo?

Para cada stock se calcula entonces:
- su valor actual dentro del portafolio
- su valor objetivo según su peso objetivo
- la diferencia entre ambos valores

Esa diferencia indica qué tipo de trade sería necesario:
- si el valor actual es mayor al valor objetivo, se necesita un `SELL`
- si el valor actual es menor al valor objetivo, se necesita un `BUY`

A partir de esa diferencia se construyen trades candidatos. Sin embargo, esos trades ideales no siempre son ejecutables
en la práctica.

Por eso es necesario aplicar algunos ajustes y reglas para transformar esos trades candidatos en trades razonables de ejecuta:

1. Conversión de valor a shares.
Los trades se calculan inicialmente en términos de valor (dinero), pero las operaciones reales se ejecutan en shares.
Por lo tanto, el valor requerido se convierte a shares usando el precio actual.

2. Limitación de ventas.
Un trade de venta nunca puede vender más shares de las que existen en el portafolio.
Si el cálculo ideal indica vender más shares de las disponibles, la venta se limita al máximo posible.

3. Financiamiento de compras.
Estas deben financiarse con los fondos obtenidos de las ventas. Si el valor total de las compras supera los fondos disponibles, las compras se reducen proporcionalmente usando un factor de escala. Esto evita generar trades que requieran dinero adicional fuera del portafolio.

4. Ordenamiento de trades.
Los trades generados se ordenan para mantener un resultado consistente: primero se ejecutan los `SELL`, luego los `BUY`, y dentro de cada grupo, los trades de mayor valor se procesan primero. Este orden ayuda a que los fondos generados por ventas estén disponibles antes de ejecutar las compras.

El resultado final es una lista de trades que acercan el portafolio a su configuración objetivo respetando restricciones del mercado.

## Fractional shares

Las primeras versiones de esta solución daban soporte solo a shares como enteros. Eso obligaba a redondear cantidades y generaba pequeñas desviaciones respecto al rebalanceo ideal.

La versión actual soporta shares como fracciones/decimales, lo que simplifica el algoritmo y permite expresar con mayor precisión que valor debería comprarse o venderse para acercarse a la composición objetivo.

Por ejemplo, en lugar de producir operaciones como:
- comprar 3 shares  
- vender 1 share  

Ahora es posible producir operaciones como:
- comprar 3.72 shares  
- vender 1.18 shares  

Esto elimina muchos problemas de redondeo y permite que el rebalanceo sea fiel al valor objetivo del portafolio.

## Estructura del algoritmo

El algoritmo de rebalanceo sigue una estructura simple:

1. Recolección del estado actual: se calcula el valor actual de cada stock usando el último precio disponible.
2. Cálculo del valor objetivo: a partir del valor total del portafolio se determina cuánto debería valer cada stock según su peso objetivo.
3. Generación de trades candidatos: se calculan operaciones de compra o venta según la diferencia entre valor actual y valor objetivo.
4. Aplicación de ajustes y reglas: se ajustan los trades considerando:
  * fondos disponibles provenientes de ventas
  * tolerancia de rebalanceo
  * tamaño mínimo de trade

Este enfoque mantiene el algoritmo fácil de entender y evita introducir complejidad innecesaria.

## Trade-offs del diseño

El objetivo principal de esta implementación fue mantener el algoritmo: simple, predecible y fácil de razonar.

Existen múltiples formas de implementar un rebalanceo de portafolio, algunas más sofisticadas que otras. En esta solución se priorizó un enfoque directo basado en valor de mercado y pesos objetivo.

Algunas decisiones deliberadas del diseño incluyen:
- Simplicidad sobre optimización extrema: el algoritmo evita técnicas más complejas de optimización para mantener el flujo de cálculo claro.
- Determinismo del resultado: los trades se ordenan de forma consistente para que ejecuciones repetidas con los mismos datos produzcan exactamente el mismo resultado.
- Separación conceptual entre estado actual y estado objetivo: el algoritmo primero calcula el estado actual del portafolio y luego determina el estado objetivo. La diferencia entre ambos define los trades.
- Aplicación de restricciones prácticas después del cálculo ideal: primero se calcula el rebalanceo ideal y luego se ajusta para respetar restricciones como fondos disponibles y tamaño mínimo de trade.

Este enfoque mantiene el algoritmo comprensible y suficientemente flexible para extenderlo en el futuro.

## Playground

El repositorio incluye un pequeño playground que permite ejecutar distintos escenarios y observar el resultado del algoritmo.

Para ejecutarlo:

```
npm run dev
```

Los casos incluidos muestran ejemplos como:
- rebalanceo básico entre dos stocks
- incorporación de un stock que aún no existe en el portafolio
- escenarios con fractional shares
- casos donde el portafolio ya está suficientemente balanceado y no se generan trades

El playground no pretende ser una simulación completa de mercado. Su objetivo es simplemente facilitar la exploración del comportamiento del algoritmo.

---
© 2026
