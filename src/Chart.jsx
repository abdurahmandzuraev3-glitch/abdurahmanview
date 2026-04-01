import React, { useEffect, useRef } from "react";
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries
} from "lightweight-charts";

// Функция расчёта скользящей средней
function calculateMA(data, period = 20) {
  const result = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) continue;
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += data[j].close;
    }
    result.push({ time: data[i].time, value: sum / period });
  }
  return result;
}

export default function Chart({ symbol, interval }) {
  const chartContainerRef = useRef(null);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    chartContainerRef.current.innerHTML = "";

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 620,
      layout: { background: { color: "#0b1220" }, textColor: "#cbd5e1" },
      grid: { vertLines: { color: "#1e293b" }, horzLines: { color: "#1e293b" } },
      rightPriceScale: { borderColor: "#334155" },
      timeScale: { borderColor: "#334155", timeVisible: true, secondsVisible: false },
      crosshair: { mode: 1 }
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#22c55e",
      downColor: "#ef4444",
      borderUpColor: "#22c55e",
      borderDownColor: "#ef4444",
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444"
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "volume",
      color: "#334155"
    });

    const maSeries = chart.addSeries(LineSeries, {
      color: "#3b82f6",
      lineWidth: 2,
      priceLineVisible: false
    });

    chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.75, bottom: 0 } });

    let candlesData = [];
    let ws;

    async function loadInitialData() {
      try {
        const response = await fetch(
          `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=200`
        );
        const data = await response.json();
        if (!Array.isArray(data)) return;

        candlesData = data.map((item) => ({
          time: item[0] / 1000,
          open: parseFloat(item[1]),
          high: parseFloat(item[2]),
          low: parseFloat(item[3]),
          close: parseFloat(item[4]),
          volume: parseFloat(item[5])
        }));

        candleSeries.setData(candlesData.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })));
        volumeSeries.setData(candlesData.map((item) => ({
          time: item.time,
          value: item.volume,
          color: item.close >= item.open ? "#22c55e88" : "#ef444488"
        })));
        maSeries.setData(calculateMA(candlesData, 20));

        chart.timeScale().fitContent();
      } catch (error) {
        console.error("Ошибка загрузки свечей:", error);
      }
    }

    function connectWebSocket() {
      try {
        ws = new WebSocket(`wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@kline_${interval}`);
        ws.onmessage = (event) => {
          const message = JSON.parse(event.data);
          const k = message.k;

          const candle = {
            time: k.t / 1000,
            open: parseFloat(k.o),
            high: parseFloat(k.h),
            low: parseFloat(k.l),
            close: parseFloat(k.c),
            volume: parseFloat(k.v)
          };

          const lastIndex = candlesData.length - 1;
          if (lastIndex >= 0 && candlesData[lastIndex].time === candle.time) {
            candlesData[lastIndex] = candle;
          } else {
            candlesData.push(candle);
            if (candlesData.length > 300) candlesData.shift();
          }

          candleSeries.setData(candlesData.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })));
          volumeSeries.setData(candlesData.map((item) => ({
            time: item.time,
            value: item.volume,
            color: item.close >= item.open ? "#22c55e88" : "#ef444488"
          })));
          maSeries.setData(calculateMA(candlesData, 20));
        };

        ws.onerror = (error) => console.error("Ошибка WebSocket:", error);
      } catch (error) {
        console.error("Ошибка подключения WebSocket:", error);
      }
    }

    loadInitialData().then(connectWebSocket);

    const handleResize = () => {
      if (!chartContainerRef.current) return;
      chart.applyOptions({ width: chartContainerRef.current.clientWidth });
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (ws) ws.close();
      chart.remove();
    };
  }, [symbol, interval]);

  return <div ref={chartContainerRef} className="chart-container" />;
}