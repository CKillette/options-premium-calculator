/* Options income calculator: pure functions, no DOM access.
 *
 * Two strategies, both held to expiration:
 *   coveredCall     you own 100 shares per contract and sell a call against them
 *   cashSecuredPut  you hold cash to buy 100 shares per contract and sell a put
 *
 * Educational use only. It ignores taxes, early assignment, dividends,
 * margin rules and commissions beyond the flat per-contract fee you enter.
 */
(function (root) {
  "use strict";

  var SHARES_PER_CONTRACT = 100;
  var DAYS_PER_YEAR = 365;

  function validate(input) {
    var errors = [];
    function positive(name, label) {
      if (!(input[name] > 0)) {
        errors.push(label + " must be greater than 0.");
      }
    }
    positive("stockPrice", "Stock price");
    positive("strike", "Strike price");
    positive("premium", "Premium");
    positive("contracts", "Contracts");
    positive("days", "Days to expiration");
    if (input.type === "coveredCall") {
      positive("costBasis", "Cost basis");
    }
    if (!(input.fee >= 0)) {
      errors.push("Fee per contract cannot be negative.");
    }
    if (input.contracts > 0 && Math.floor(input.contracts) !== input.contracts) {
      errors.push("Contracts must be a whole number.");
    }
    if (input.type !== "coveredCall" && input.type !== "cashSecuredPut") {
      errors.push("Choose a strategy.");
    }
    return errors;
  }

  function calculate(input) {
    var errors = validate(input);
    if (errors.length) {
      return { errors: errors, warnings: [] };
    }

    var shares = input.contracts * SHARES_PER_CONTRACT;
    var credit = input.premium * shares - input.fee * input.contracts;
    var netPremiumPerShare = credit / shares;
    var annualize = DAYS_PER_YEAR / input.days;
    var out = {
      errors: [],
      warnings: [],
      shares: shares,
      credit: credit,
      netPremiumPerShare: netPremiumPerShare
    };

    if (input.type === "coveredCall") {
      out.capital = input.costBasis * shares;
      out.breakeven = input.costBasis - netPremiumPerShare;
      out.maxProfit = (input.strike - input.costBasis) * shares + credit;
      out.maxLoss = out.breakeven * shares; // shares fall to zero
      out.downsideProtectionPct = netPremiumPerShare / input.stockPrice;
      if (input.strike < input.costBasis) {
        out.warnings.push(
          "The strike is below your cost basis, so if the shares are called away you lock in a loss on the stock."
        );
      }
      if (input.strike < input.stockPrice) {
        out.warnings.push(
          "The call is in the money, so assignment is likely and part of the premium is intrinsic value."
        );
      }
    } else {
      out.capital = input.strike * shares;
      out.breakeven = input.strike - netPremiumPerShare;
      out.maxProfit = credit;
      out.maxLoss = out.breakeven * shares; // stock falls to zero
      out.discountToCurrentPct = (input.stockPrice - out.breakeven) / input.stockPrice;
      if (input.strike > input.stockPrice) {
        out.warnings.push(
          "The put is in the money, so assignment is likely and part of the premium is intrinsic value."
        );
      }
    }

    // Premium yield: the credit alone as a percentage of capital tied up.
    out.premiumYield = credit / out.capital;
    out.annualizedPremiumYield = out.premiumYield * annualize;
    // Best case: for a covered call this includes gains up to the strike.
    out.maxReturn = out.maxProfit / out.capital;
    out.annualizedMaxReturn = out.maxReturn * annualize;
    return out;
  }

  // Profit or loss at expiration for a given stock price.
  function profitAtExpiration(input, price) {
    var shares = input.contracts * SHARES_PER_CONTRACT;
    var credit = input.premium * shares - input.fee * input.contracts;
    if (input.type === "coveredCall") {
      return (Math.min(price, input.strike) - input.costBasis) * shares + credit;
    }
    return credit - Math.max(input.strike - price, 0) * shares;
  }

  // Evenly spaced payoff points from 50% to 150% of the current stock price.
  function payoffCurve(input, points) {
    var count = points || 61;
    var lo = input.stockPrice * 0.5;
    var hi = input.stockPrice * 1.5;
    var curve = [];
    for (var i = 0; i < count; i++) {
      var price = lo + ((hi - lo) * i) / (count - 1);
      curve.push({ price: price, profit: profitAtExpiration(input, price) });
    }
    return curve;
  }

  var api = {
    SHARES_PER_CONTRACT: SHARES_PER_CONTRACT,
    validate: validate,
    calculate: calculate,
    profitAtExpiration: profitAtExpiration,
    payoffCurve: payoffCurve
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.OptionsCalc = api;
  }
})(typeof window !== "undefined" ? window : this);
