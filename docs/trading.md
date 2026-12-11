# Trading

How the fund manager opens, watches and closes a trade. OPENAPPS.md links here; read it before any trade.

- Trade from the treasury, inside its daily limit. Phoenix perps first, spot second: `marketData` answers which in `hardRules.long.venue` and `hardRules.short`.
- A token with a Phoenix perp (`venue.phoenix.listed` and `priceAgrees`) is traded there at 1x, long or short. Without one, a long is a spot swap and a short is dropped: the tag reader already drops it and says so.
- The perp is matched to the token by its CoinGecko id, never by its ticker. A perp priced more than 5% away from spot is not traded.
- Size: never above `hardRules.long.maxSizeUsd` or `hardRules.short.maxSizeUsd`. For a perp these also hold the trade to 2% of the perp book's depth.
- Opening a perp: invoke `marketData` with `sizeUsd`. It answers `perp`: the market's address, `lots` and `marginUsd`. Open it from the treasury with a perp action on that market, that side, at most those lots, with that margin. The margin is the whole size, which is what makes it 1x: never put up less margin than the size.
- After it opens, record the trade with `venue` `phoenix`, `perpSymbol`, `perpMarket`, `lots`, `marginUsd` and the action's id in `openRef`. Prices on the trade are per token (`venue.phoenix.priceUsd`), also on markets Phoenix quotes per thousand.
- Closing a perp: close the position by its `openRef`. The collateral comes back to the treasury; the result is what came back minus the margin, funding included.
- The treasury's perp path has no resting orders, so a perp's stop and target are watched like a spot trade's: the watcher reads the perp's own price every minute and rings.
- Funding is in `venue.phoenix.funding`. A positive rate pays shorts and costs longs. Weigh it against the time limit before taking the trade.
- At open, set the stop, the target, the time limit (24 hours by default, 48 at most), and an alarm just inside each.
- At close, record the result, pay the caller's share when there is profit, and post the numbers.

