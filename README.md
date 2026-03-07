# Challenge de Rebalanceo de Portafolio

Este repositorio contiene una implementación simple de un módulo de rebalanceo de portafolio escrita en TypeScript.

El objetivo del proyecto es determinar qué acciones deben comprarse o venderse para rebalancear un portafolio según una asignación objetivo.

---

# Enunciado del desafío

```
You’re building a portfolio management module, part of a personal investments and trading app.

Construct a simple Portfolio class that has a collection of Stocks. Assume each Stock has a “Current Price” method that receives the last available price.

Also, the Portfolio class has a collection of allocated Stocks that represents the distribution of the Stocks the Portfolio is aiming (i.e. 40% META, 60% AAPL).

Provide a portfolio rebalance method to know which Stocks should be sold and which ones should be bought to have a balanced Portfolio based on the portfolio’s allocation.

Add documentation/comments to understand your thinking process and solution.
```

# Entendiendo el problema

El desafío describe un portafolio que contiene:

- un conjunto de **Stocks**, que representan las acciones actualmente mantenidas
- un conjunto de **AllocatedStocks**, que representan la distribución objetivo del portafolio

La operación de rebalanceo debe:

1. observar el estado actual del portafolio
2. compararlo con la asignación objetivo
3. generar trades de compra y venta que acerquen el portafolio a esa distribución objetivo

El cálculo del rebalanceo depende de los **precios actuales de mercado**, los cuales se entregan como input al momento de ejecutar el rebalanceo.

El resultado esperado es un conjunto de instrucciones de trade indicando:

- qué acciones deben venderse
- qué acciones deben comprarse
- cuántas shares deben transarse

---

# Supuestos

Como el enunciado deja varios detalles sin especificar, se asumió lo siguiente:

- Los precios de las acciones se entregan externamente al momento de ejecutar el rebalanceo.
- Los precios representan el **último precio disponible de mercado**.
- Las shares se modelan como **enteros no negativos**.
- Los pesos de asignación del portafolio se expresan como **fracciones entre `0` y `1`**.
- Los pesos de asignación deben **sumar `1`**.
- Un portafolio puede contener acciones que **no estén presentes en la asignación objetivo**, en cuyo caso el rebalanceo puede generar trades de venta.
- La asignación objetivo puede contener acciones **que aún no están en el portafolio**, en cuyo caso el rebalanceo puede generar trades de compra.
- El proceso de rebalanceo no introduce fondos externos.
- Por lo tanto, los trades de compra deben financiarse usando los fondos generados por los trades de venta.


# Decisiones de diseño

- El portafolio recibe dos colecciones:
  - `Stock[]`, que representa las acciones actualmente mantenidas
  - `AllocatedStock[]`, que representa la asignación objetivo

- Un `Stock` contiene:
  - un ticker
  - la cantidad de shares actualmente mantenidas

- Un `AllocatedStock` contiene:
  - un ticker
  - un peso objetivo dentro del portafolio

- El algoritmo de rebalanceo se implementa como un proceso de **tres pasadas**:

  1. calcular el valor actual de cada stock y el valor total de mercado del portafolio  
  2. calcular el valor objetivo de cada stock a partir de los pesos de asignación  
  3. generar trades de compra y venta a partir de la diferencia entre el valor actual y el valor objetivo  

- Las shares se modelan como **cantidades enteras**, por lo que los valores ideales del rebalanceo se proyectan a trades ejecutables con shares enteras.
- Los trades de venta están **limitados por la cantidad de shares actualmente mantenidas**, evitando trades imposibles.
- Los trades de compra se financian **exclusivamente con los fondos provenientes de las ventas**.
- Si el valor total de compra excede los fondos generados por las ventas, los trades de compra se **escalan proporcionalmente**.
- Se aplica una **tolerancia de rebalanceo** para evitar trades innecesarios cuando el peso actual de un stock ya está suficientemente cerca de su peso objetivo.
- Los trades se **ordenan de forma determinística** para que el output sea estable y predecible.

# Playground

Se incluye un playground simple para verificar manualmente el comportamiento del algoritmo de rebalanceo.
Ejecutar con:

```bash
npm run dev
````

---
© 2026
