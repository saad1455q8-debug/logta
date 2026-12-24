// Regenerates the PNG icons and the social sharing image after a logo change: node scripts/brand-images.mjs
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const icon = readFileSync("src/app/icon.svg");
await sharp(icon, { density: 800 }).resize(512).png().toFile("public/icon-512.png");
await sharp(icon, { density: 400 }).resize(180).flatten({ background: "#172A36" }).png().toFile("src/app/apple-icon.png");

const font = readFileSync("node_modules/@fontsource/reem-kufi/files/reem-kufi-arabic-600-normal.woff2").toString("base64");
const mark = readFileSync("src/app/icon.svg", "utf8").replace(/<rect[^>]*>/, "");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>@font-face{font-family:K;src:url(data:font/woff2;base64,${font})}
  body{margin:0;height:630px;background:#172A36;color:#F7F5F0;font-family:K;direction:rtl;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px}
  svg{width:210px}h1{font-size:120px;margin:0;line-height:1.2}p{font-size:44px;margin:0;color:#F4D9A2}</style>${mark}<h1>لُقطة</h1><p>بيعها. لقّطها. استفد منها.</p>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: "src/app/opengraph-image.png" });
await browser.close();
