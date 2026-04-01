import React, { useEffect, useMemo, useState } from "react";
import Chart from "./Chart";
import logo from "./logo.png";

const COINS = [
  { label: "BTC/USDT", value: "BTCUSDT", short: "BTC" },
  { label: "ETH/USDT", value: "ETHUSDT", short: "ETH" },
  { label: "BNB/USDT", value: "BNBUSDT", short: "BNB" },
  { label: "SOL/USDT", value: "SOLUSDT", short: "SOL" },
  { label: "XRP/USDT", value: "XRPUSDT", short: "XRP" },
  { label: "ADA/USDT", value: "ADAUSDT", short: "ADA" },
  { label: "DOGE/USDT", value: "DOGEUSDT", short: "DOGE" },
  { label: "TON/USDT", value: "TONUSDT", short: "TON" },
  { label: "TRX/USDT", value: "TRXUSDT", short: "TRX" },
  { label: "AVAX/USDT", value: "AVAXUSDT", short: "AVAX" }
];

const TIMEFRAMES = [
  { label: "1m", value: "1m" },
  { label: "5m", value: "5m" },
  { label: "15m", value: "15m" },
  { label: "1h", value: "1h" },
  { label: "4h", value: "4h" },
  { label: "1d", value: "1d" }
];

export default function App() {
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [interval, setIntervalValue] = useState("1m");
  const [search, setSearch] = useState("");
  const [marketStats, setMarketStats] = useState({
    price: null,
    changePercent: null,
    high: null,
    low: null,
    volume: null
  });

  const filteredCoins = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return COINS;
    return COINS.filter(
      (coin) =>
        coin.label.toLowerCase().includes(q) ||
        coin.short.toLowerCase().includes(q) ||
        coin.value.toLowerCase().includes(q)
    );
  }, [search]);

  useEffect(() => {
    let ws;

    async function loadTicker() {
      try {
        const response = await fetch(
          `https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`
        );
        const data = await response.json();
        if (!data.symbol) return;

        setMarketStats({
          price: parseFloat(data.lastPrice),
          changePercent: parseFloat(data.priceChangePercent),
          high: parseFloat(data.highPrice),
          low: parseFloat(data.lowPrice),
          volume: parseFloat(data.volume)
        });
      } catch (error) {
        console.error("Ошибка загрузки тикера:", error);
      }
    }

    loadTicker();

    try {
      ws = new WebSocket(`wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@ticker`);
      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        setMarketStats({
          price: parseFloat(data.c),
          changePercent: parseFloat(data.P),
          high: parseFloat(data.h),
          low: parseFloat(data.l),
          volume: parseFloat(data.v)
        });
      };
    } catch (error) {
      console.error("Ошибка WebSocket тикера:", error);
    }

    return () => {
      if (ws) ws.close();
    };
  }, [symbol]);

  const priceColor =
    marketStats.changePercent === null
      ? "#ffffff"
      : marketStats.changePercent >= 0
      ? "#22c55e"
      : "#ef4444";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img src={logo} alt="AbduView logo" className="sidebar-logo" />
          <div>
            <h1>AbduView</h1>
            <p>Crypto Terminal</p>
          </div>
        </div>

        <div className="search-box">
          <input
            type="text"
            placeholder="Поиск монеты..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="watchlist">
          <div className="watchlist-title">Watchlist</div>
          {filteredCoins.map((coin) => (
            <button
              key={coin.value}
              className={
                symbol === coin.value ? "watchlist-item active" : "watchlist-item"
              }
              onClick={() => setSymbol(coin.value)}
            >
              <span>{coin.short}</span>
              <span>{coin.value.replace("USDT", "")}</span>
            </button>
          ))}
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div>
            <div className="pair-title">{symbol}</div>
            <div className="pair-subtitle">Binance Spot Market</div>
          </div>

          <div className="timeframes">
            {TIMEFRAMES.map((t) => (
              <button
                key={t.value}
                className={interval === t.value ? "tf-btn active" : "tf-btn"}
                onClick={() => setIntervalValue(t.value)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </header>

        <section className="stats-grid">
          <div className="stat-card stat-price">
            <div className="stat-label">Current Price</div>
            <div className="stat-value" style={{ color: priceColor }}>
              {marketStats.price !== null ? `$${marketStats.price.toLocaleString()}` : "Loading..."}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">24h Change</div>
            <div className="stat-value" style={{ color: priceColor }}>
              {marketStats.changePercent !== null ? `${marketStats.changePercent.toFixed(2)}%` : "Loading..."}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">24h High</div>
            <div className="stat-value small">
              {marketStats.high !== null ? `$${marketStats.high.toLocaleString()}` : "Loading..."}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">24h Low</div>
            <div className="stat-value small">
              {marketStats.low !== null ? `$${marketStats.low.toLocaleString()}` : "Loading..."}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">24h Volume</div>
            <div className="stat-value small">
              {marketStats.volume !== null ? marketStats.volume.toLocaleString() : "Loading..."}
            </div>
          </div>
        </section>

        <section className="chart-card">
          <div className="chart-card-header">
            <div>
              <h2>{symbol}</h2>
              <p>Свечной график + Volume + MA(20)</p>
            </div>
            <div className="live-badge">LIVE</div>
          </div>

          <Chart symbol={symbol} interval={interval} />
        </section>
      </main>
    </div>
  );
}