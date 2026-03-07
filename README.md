# Fintual challenge

Este repositorio contiene una implementación simple de un módulo de rebalanceo de portafolio escrita en TypeScript.

La idea general es bastante directa: si hoy tu portafolio ya no refleja la distribución que querías originalmente, el algoritmo calcula qué acciones convendría vender y cuáles convendría comprar para acercarte nuevamente a esa meta.

Dicho de otra forma: el mercado se movió, el portafolio se desordenó, y ahora hay que hacer aseo.

## Enunciado del desafío

```
You’re building a portfolio management module, part of a personal investments and trading app.

Construct a simple Portfolio class that has a collection of Stocks. Assume each Stock has a “Current Price” method that receives the last available price.

Also, the Portfolio class has a collection of allocated Stocks that represents the distribution of the Stocks the Portfolio is aiming (i.e. 40% META, 60% AAPL).

Provide a portfolio rebalance method to know which Stocks should be sold and which ones should be bought to have a balanced Portfolio based on the portfolio’s allocation.

Add documentation/comments to understand your thinking process and solution.
```

## Entendiendo el problema

El desafío describe un portafolio compuesto por dos conjuntos principales:
- un conjunto de Stocks, que representa las acciones que actualmente existen en el portafolio
- un conjunto de AllocatedStocks, que representa la distribución objetivo que el portafolio debería tener

Eso significa que el problema no consiste solamente en calcular porcentajes, sino en responder una pregunta bastante concreta:

```
si hoy el portafolio está desbalanceado, ¿qué acciones habría que vender y cuáles habría que comprar para volver a acercarse a la asignación objetivo?
```

Para responder esa pregunta, el algoritmo necesita conocer:
- cuántas shares tiene cada stock
- cuál es el último precio disponible para cada stock
- cuál es el peso objetivo de cada stock dentro del portafolio

Con esa información se puede comparar:
- el valor actual de cada stock
- el valor que debería tener según la asignación objetivo

Y esa diferencia es justamente la que termina convirtiéndose en trades de compra o venta.

## Supuestos

Como el enunciado deja varios detalles abiertos, fue necesario asumir algunas reglas explícitas para mantener la implementación coherente y razonable.

En esta implementación se asume que:
- Los precios de las shares se entregan externamente al momento de ejecutar el rebalanceo.
- Los precios representan el último precio disponible de mercado.
- Las shares se modelan como enteros no negativos.
- Los pesos del portafolio se expresan como proporciones normales `[0, 1]`.
- Los pesos del portafolio deben sumar exactamente 1.
- El portafolio puede contener shares que no estén presentes en la asignación objetivo.
- La asignación objetivo puede contener shares que aún no estén presentes en el portafolio.
- El rebalanceo no introduce fondos externos.
- Las compras se financian usando los fondos generados por las ventas.

## Decisiones de diseño

Para mantener la solución simple, entendible y fácil de discutir, el rebalanceo se implementa como un algoritmo de dos pasos.

### Paso 1 — Leer el estado actual del portafolio

En este paso se calcula:
- el valor actual de cada stock
- el valor total del portafolio

Que permiten saber cuánto pesa realmente cada stock dentro del portafolio.

### Paso 2 — Calcular el estado objetivo y generar trades candidatos

Una vez que ya conocemos el valor total del portafolio, se puede calcular:
- cuánto valor debería tener cada stock según su peso objetivo
- cuánto valor le falta o le sobra a cada stock
- y, a partir de eso, qué trade correspondería generar

En este paso también se aplican algunas restricciones prácticas para que el resultado sea razonable de ejecutar.

## Restricciones prácticas

En un mundo ideal, el rebalanceo podría generar cosas como:
- comprar 3.71 shares de un stock
- vender 1.42 shares de otro
- gastar más de lo que se obtuvo en ventas

Para lidiar con esto, en esta implementación se siguen algunas reglas:
- Las shares se modelan como cantidades enteras
- Un trade de venta no puede vender más shares de las que existen en el portafolio
- Las compras deben financiarse con los fondos generados por las ventas
- Si el valor total de las compras supera los fondos generados por las ventas, todas las compras se reducen usando el mismo factor proporcional
- Se aplica un margen tolerable para dejar de rebalancear stocks que ya están cerca de su peso objetivo
- Se ignoran trades muy pequeñas que pueden ser considerados como irrelevantes

## Playground

El repositorio incluye un playground para revisar manualmente el comportamiento del algoritmo en distintos escenarios.

Puedes ejecutarlo con:

```
npm run dev
```

Los ejemplos incluidos muestran:
- rebalanceo básico
- compra de una acción que aún no existe en el portafolio
- el efecto de usar shares enteras
- el efecto de la tolerancia de rebalanceo

---
© 2026
