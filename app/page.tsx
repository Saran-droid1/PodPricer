"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import Image from "next/image";

type Platform = "etsy" | "shopify";

interface CalcResult {
  sellingPrice: number;
  profitPerSale: number;
  breakEvenPrice: number;
  actualMargin: number;
  fees: number;
}

function calcResults(
  productCost: number,
  shippingCost: number,
  platform: Platform,
  targetMargin: number,
  customPrice?: number
): CalcResult {
  const totalCost = productCost + shippingCost;

  // Fee logic
  const getFeesForPrice = (price: number): number => {
    if (platform === "etsy") {
      const transaction = price * 0.065;
      const payment = price * 0.03;
      const listing = 0.2;
      return transaction + payment + listing;
    } else {
      // shopify
      const processing = price * 0.029 + 0.3;
      return processing;
    }
  };

  // Recommended selling price via algebraic solve
  // price = (totalCost + listing) / (1 - txnRate - payRate - marginRate)
  let recommendedPrice: number;
  if (platform === "etsy") {
    const denominator = 1 - 0.065 - 0.03 - targetMargin / 100;
    recommendedPrice = (totalCost + 0.2) / denominator;
  } else {
    const denominator = 1 - 0.029 - targetMargin / 100;
    recommendedPrice = (totalCost + 0.3) / denominator;
  }

  // Break-even: margin = 0
  let breakEvenPrice: number;
  if (platform === "etsy") {
    const denominator = 1 - 0.065 - 0.03;
    breakEvenPrice = (totalCost + 0.2) / denominator;
  } else {
    const denominator = 1 - 0.029;
    breakEvenPrice = (totalCost + 0.3) / denominator;
  }

  const activePrice = customPrice !== undefined ? customPrice : recommendedPrice;
  const fees = getFeesForPrice(activePrice);
  const profitPerSale = activePrice - totalCost - fees;
  const actualMargin = activePrice > 0 ? (profitPerSale / activePrice) * 100 : 0;

  return {
    sellingPrice: recommendedPrice,
    profitPerSale,
    breakEvenPrice,
    actualMargin,
    fees,
  };
}

function fmt(n: number) {
  return n.toFixed(2);
}

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

function AnimatedValue({ value, prefix = "$", suffix = "" }: { value: number; prefix?: string; suffix?: string }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    const duration = 300;
    const start = performance.now();

    const animate = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(from + (to - from) * eased);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        prevRef.current = to;
      }
    };

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [value]);

  const isNegative = display < 0;
  return (
    <span className={isNegative ? "text-red-500" : ""}>
      {prefix}{isNegative ? "-" : ""}{suffix}{Math.abs(display).toFixed(2)}
    </span>
  );
}

export default function Home() {
  const [productCost, setProductCost] = useState<string>("8.00");
  const [shippingCost, setShippingCost] = useState<string>("4.50");
  const [platform, setPlatform] = useState<Platform>("etsy");
  const [targetMargin, setTargetMargin] = useState<number>(30);
  const [sliderPrice, setSliderPrice] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const pc = parseFloat(productCost) || 0;
  const sc = parseFloat(shippingCost) || 0;

  const result = calcResults(pc, sc, platform, targetMargin, sliderPrice ?? undefined);
  const sliderResult = sliderPrice !== null
    ? calcResults(pc, sc, platform, targetMargin, sliderPrice)
    : result;

  const recommendedPrice = calcResults(pc, sc, platform, targetMargin).sellingPrice;
  const minSlider = Math.max(0.5, result.breakEvenPrice * 0.8);
  const maxSlider = Math.max(recommendedPrice * 2.5, 100);

  // Sync slider when recommended price changes and no custom price set
  const sliderValue = sliderPrice !== null ? sliderPrice : recommendedPrice;

  const handleSliderChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSliderPrice(parseFloat(e.target.value));
  }, []);

  const resetSlider = useCallback(() => {
    setSliderPrice(null);
  }, []);

  // Recalculate display results based on whether user dragged slider
  const displayPrice = sliderPrice !== null ? sliderPrice : recommendedPrice;
  const displayResult = sliderPrice !== null ? sliderResult : result;

  const sliderFillPct =
    ((clamp(sliderValue, minSlider, maxSlider) - minSlider) / (maxSlider - minSlider)) * 100;

  const copyStrategy = useCallback(() => {
    const lines = [
      `PodPricer — ${platform.charAt(0).toUpperCase() + platform.slice(1)} Pricing Strategy`,
      `─────────────────────────────────`,
      `Product Cost:       $${fmt(pc)}`,
      `Shipping Cost:      $${fmt(sc)}`,
      `Target Margin:      ${targetMargin}%`,
      `Platform Fees:      $${fmt(displayResult.fees)}`,
      ``,
      `Recommended Price:  $${fmt(recommendedPrice)}`,
      `Active Price:       $${fmt(displayPrice)}`,
      `Profit Per Sale:    $${fmt(displayResult.profitPerSale)}`,
      `Break-Even Price:   $${fmt(displayResult.breakEvenPrice)}`,
      `Actual Margin:      ${displayResult.actualMargin.toFixed(1)}%`,
      ``,
      `Generated by PodPricer • podpricer.vercel.app`,
    ].join("\n");
    navigator.clipboard.writeText(lines).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  }, [pc, sc, platform, targetMargin, displayResult, displayPrice, recommendedPrice]);

  const platformFeeLabel =
    platform === "etsy"
      ? "6.5% transaction + 3% payment + $0.20 listing"
      : "2.9% + $0.30 payment processing";

  const marginColor =
    displayResult.actualMargin >= targetMargin
      ? "text-emerald-600"
      : displayResult.actualMargin >= 0
        ? "text-amber-500"
        : "text-red-500";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/30 to-purple-50/20 font-[var(--font-inter)]">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b border-slate-200/60 shadow-sm">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl overflow-hidden shadow-md flex-shrink-0">
              <Image src="/logo.png" alt="PodPricer logo" width={36} height={36} className="w-full h-full object-cover" priority />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              Pod<span className="text-indigo-600">Pricer</span>
            </span>
          </div>
          <span className="text-xs font-medium text-slate-400 bg-slate-100 px-2.5 py-1 rounded-full">
            Free · No Sign-up
          </span>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-5 fade-in">
        {/* Hero */}
        <div className="text-center mb-2">
          <h1 className="text-2xl font-bold text-slate-900 mb-1">
            Price Your POD Products Perfectly
          </h1>
          <p className="text-slate-500 text-sm">
            Enter your costs below — prices update instantly.
          </p>
        </div>

        {/* Inputs Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/50">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Your Costs & Settings</h2>
          </div>
          <div className="p-5 space-y-5">
            {/* Row: product + shipping */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="product-cost" className="block text-sm font-medium text-slate-700">
                  Product Cost
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-medium">$</span>
                  <input
                    id="product-cost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={productCost}
                    onChange={(e) => { setProductCost(e.target.value); setSliderPrice(null); }}
                    className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition"
                    placeholder="0.00"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="shipping-cost" className="block text-sm font-medium text-slate-700">
                  Shipping Cost
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-medium">$</span>
                  <input
                    id="shipping-cost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={shippingCost}
                    onChange={(e) => { setShippingCost(e.target.value); setSliderPrice(null); }}
                    className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition"
                    placeholder="0.00"
                  />
                </div>
              </div>
            </div>

            {/* Platform */}
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Platform</label>
              <div className="grid grid-cols-2 gap-2">
                {(["etsy", "shopify"] as Platform[]).map((p) => (
                  <button
                    key={p}
                    id={`platform-${p}`}
                    onClick={() => { setPlatform(p); setSliderPrice(null); }}
                    className={`py-2.5 px-4 rounded-xl text-sm font-semibold border-2 transition-all duration-200 ${platform === p
                      ? "border-indigo-500 bg-indigo-500 text-white shadow-md shadow-indigo-200"
                      : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50"
                      }`}
                  >
                    {p === "etsy" ? "🛍️ Etsy" : "🏪 Shopify"}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-400 mt-1">{platformFeeLabel}</p>
            </div>

            {/* Target Margin Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="margin-slider" className="text-sm font-medium text-slate-700">
                  Target Profit Margin
                </label>
                <span className="text-sm font-bold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-lg tabular-nums">
                  {targetMargin}%
                </span>
              </div>
              <div className="relative">
                <div
                  className="absolute top-1/2 -translate-y-1/2 left-0 h-1.5 rounded-full bg-gradient-to-r from-indigo-400 to-purple-500 pointer-events-none"
                  style={{ width: `${((targetMargin - 10) / 50) * 100}%` }}
                />
                <input
                  id="margin-slider"
                  type="range"
                  min={10}
                  max={60}
                  step={1}
                  value={targetMargin}
                  onChange={(e) => { setTargetMargin(Number(e.target.value)); setSliderPrice(null); }}
                  className="relative w-full h-6 z-10"
                />
              </div>
              <div className="flex justify-between text-xs text-slate-400">
                <span>10%</span>
                <span>60%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Results Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-indigo-600 to-purple-600">
            <h2 className="text-sm font-semibold text-white uppercase tracking-wide">Pricing Results</h2>
          </div>
          <div className="p-5">
            {/* Main price feature */}
            <div className="text-center py-4 mb-5 rounded-2xl bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100">
              <p className="text-xs font-semibold text-indigo-500 uppercase tracking-wider mb-1">Recommended Selling Price</p>
              <p className="text-5xl font-extrabold text-indigo-700 tabular-nums tracking-tight">
                $<AnimatedValue value={recommendedPrice} prefix="" />
              </p>
              <p className="text-xs text-slate-500 mt-1">based on your {targetMargin}% target margin</p>
            </div>

            {/* Stats grid */}
            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-center">
                <p className="text-xs font-medium text-slate-400 mb-1">Profit / Sale</p>
                <p className={`text-lg font-bold tabular-nums ${displayResult.profitPerSale < 0 ? "text-red-500" : "text-emerald-600"}`}>
                  <AnimatedValue value={displayResult.profitPerSale} />
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-center">
                <p className="text-xs font-medium text-slate-400 mb-1">Break-Even</p>
                <p className="text-lg font-bold text-slate-700 tabular-nums">
                  <AnimatedValue value={displayResult.breakEvenPrice} />
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-center">
                <p className="text-xs font-medium text-slate-400 mb-1">Actual Margin</p>
                <p className={`text-lg font-bold tabular-nums ${marginColor}`}>
                  {displayResult.actualMargin.toFixed(1)}%
                </p>
              </div>
            </div>

            {/* Fee breakdown — itemized */}
            <div className="rounded-xl bg-amber-50 border border-amber-100 px-4 py-3 mb-5 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-amber-500">
                    <circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M7 4.5V7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    <circle cx="7" cy="9.5" r="0.75" fill="currentColor" />
                  </svg>
                  <span className="text-xs font-semibold text-amber-700">Platform Fees at ${fmt(displayPrice)}</span>
                </div>
                <span className="text-sm font-bold text-amber-700">${fmt(displayResult.fees)}</span>
              </div>
              <div className="border-t border-amber-200 pt-1.5 space-y-1">
                {platform === "etsy" ? (
                  <>
                    <div className="flex justify-between text-xs text-amber-600">
                      <span>Transaction fee (6.5%)</span>
                      <span>${fmt(displayPrice * 0.065)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-amber-600">
                      <span>Payment processing (3%)</span>
                      <span>${fmt(displayPrice * 0.03)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-amber-600">
                      <span>Listing fee (flat)</span>
                      <span>$0.20</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between text-xs text-amber-600">
                      <span>Payment processing (2.9%)</span>
                      <span>${fmt(displayPrice * 0.029)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-amber-600">
                      <span>Transaction fee (flat)</span>
                      <span>$0.30</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Interactive price slider */}
            <div className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-slate-50/60">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-700">Price Explorer</p>
                  <p className="text-xs text-slate-400">Drag to see profit at any price</p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-extrabold text-slate-900 tabular-nums">${fmt(sliderValue)}</p>
                  {sliderPrice !== null && (
                    <button
                      onClick={resetSlider}
                      className="text-xs text-indigo-500 hover:text-indigo-700 font-medium transition"
                    >
                      Reset to recommended ↩
                    </button>
                  )}
                </div>
              </div>
              <div className="relative">
                <div
                  className="absolute top-1/2 -translate-y-1/2 left-0 h-1.5 rounded-full bg-gradient-to-r from-purple-400 to-indigo-500 pointer-events-none"
                  style={{ width: `${sliderFillPct}%` }}
                />
                <input
                  id="price-slider"
                  type="range"
                  min={minSlider}
                  max={maxSlider}
                  step={0.01}
                  value={sliderValue}
                  onChange={handleSliderChange}
                  className="relative w-full h-6 z-10"
                />
              </div>
              <div className="flex justify-between text-xs text-slate-400">
                <span>${fmt(minSlider)}</span>
                <span>${fmt(maxSlider)}</span>
              </div>
              {/* Mini live stats when slider is moved */}
              {sliderPrice !== null && (
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 fade-in">
                  <div className="text-center">
                    <p className="text-xs text-slate-400">Profit at this price</p>
                    <p className={`text-base font-bold tabular-nums ${displayResult.profitPerSale < 0 ? "text-red-500" : "text-emerald-600"}`}>
                      ${fmt(displayResult.profitPerSale)}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-slate-400">Margin at this price</p>
                    <p className={`text-base font-bold tabular-nums ${marginColor}`}>
                      {displayResult.actualMargin.toFixed(1)}%
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Copy Button */}
        <button
          id="copy-strategy-btn"
          onClick={copyStrategy}
          className={`w-full py-3.5 rounded-2xl font-semibold text-sm transition-all duration-300 flex items-center justify-center gap-2 shadow-lg ${copied
            ? "bg-emerald-500 text-white shadow-emerald-200"
            : "bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-indigo-200 hover:shadow-indigo-300 hover:scale-[1.01] active:scale-[0.99]"
            }`}
        >
          {copied ? (
            <>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M3 8L6.5 11.5L13 5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Copied to Clipboard!
            </>
          ) : (
            <>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <rect x="5" y="2" width="9" height="11" rx="1.5" stroke="white" strokeWidth="1.5" />
                <path d="M5 4H3.5A1.5 1.5 0 002 5.5v8A1.5 1.5 0 003.5 15h7A1.5 1.5 0 0012 13.5V13" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              Copy Price Strategy
            </>
          )}
        </button>

        {/* Footer */}
        <p className="text-center text-xs text-slate-400 pb-4">
          All calculations run in your browser. No data is stored or sent anywhere.
        </p>
      </main>
    </div>
  );
}
