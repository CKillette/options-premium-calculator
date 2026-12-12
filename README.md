# Options Income Calculator

A small web calculator for two income strategies: **covered calls** and **cash-secured puts**. Enter a trade and it shows the premium collected, break-even price, capital tied up, return on capital, annualized return, and a profit-and-loss chart at expiration.

**Live demo:** https://ckillette.github.io/options-premium-calculator/

No build step, no dependencies, no data leaves your browser.

## What it calculates

| Result | Covered call | Cash-secured put |
|---|---|---|
| Premium collected | premium x 100 x contracts - fees | same |
| Break-even | cost basis - net premium per share | strike - net premium per share |
| Capital tied up | cost basis x 100 x contracts | strike x 100 x contracts |
| Maximum profit | (strike - cost basis) x shares + premium | premium collected |
| Maximum loss | break-even x shares (stock to $0) | break-even x shares (stock to $0) |
| Premium yield | premium / capital | premium / capital |
| Annualized | yield x 365 / days | yield x 365 / days |

Annualized figures are simple, not compounded, and assume the trade could be repeated at the same return, which is not guaranteed. The calculator also warns when an option is in the money, or when a covered call strike sits below your cost basis.

## Project structure

| File | Purpose |
|---|---|
| `calc.js` | Pure calculation functions with no DOM access, so they can be tested in Node |
| `test.js` | Unit tests (Node's built-in test runner) |
| `app.js` | Reads the form, renders results and draws the SVG chart |
| `index.html`, `style.css` | The page, responsive with a dark mode |

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000     # then visit http://localhost:8000
```

## Run the tests

Requires Node 18 or newer.

```bash
node --test
```

The tests check the formulas against hand-computed values, the profit-and-loss curve at key prices (above the strike, at break-even, at zero), the warnings, and input validation.

## Design notes

- **Logic is separate from the interface.** `calc.js` works as a browser script or a Node module, which is what makes it testable.
- **Input validation:** bad or missing numbers show a plain message instead of producing misleading output.
- **Accessible:** every input has a label, results update in an ARIA live region, and the chart has a text description of its key numbers.
- **Responsive:** the chart redraws to fit the screen, so labels stay readable on a phone.

## How this was built

I built this with an AI assistant and checked it by running it: unit tests for the math, and the page loaded in a real browser at desktop and phone sizes to confirm the results and chart. That caught chart axis labels that were hard to read and too small on mobile, which I fixed.

## Disclaimer

An educational tool, not financial advice. It ignores taxes, early assignment, dividends and margin rules, and assumes the option is held to expiration. Options involve risk.

## License

MIT
