# SPORTSHOP

فروشگاه آنلاین لوازم ورزشی — فارسی، راست‌چین، با طراحی ورزشی جسورانه (تیره + نارنجی).

## امکانات
- ۲۴ محصول واقعی در ۶ دسته: بدنسازی، فوتبال، بسکتبال، دویدن، یوگا، کمپینگ
- جستجو، فیلتر دسته/برند/قیمت، مرتب‌سازی و فقط تخفیف‌دارها
- سبد خرید کامل: افزودن/حذف/تغییر تعداد، کد تخفیف `SPORT10` (۱۰٪)، ارسال رایگان بالای ۲ میلیون
- تسویه حساب با فرم آدرس + پرداخت آنلاین (شبیه‌سازی درگاه) یا پرداخت در محل
- سفارش‌های من با شماره سفارش و وضعیت
- علاقه‌مندی‌ها (قلب)
- پنل مدیریت: افزودن/حذف محصول و بازنشانی فروشگاه (از فوتر → مدیریت فروشگاه)
- فروش ویژه با شمارش معکوس تا پایان روز
- ذخیره‌سازی در مرورگر (localStorage) — بدون نیاز به سرور
- آیکون‌ها: **Material Symbols Rounded** گوگل (بدون ایموجی) + فونت Vazirmatn

## انتشار آنلاین (GitHub Pages)
1. یک‌بار در **Settings → Pages** گزینه **Source** را روی **GitHub Actions** بگذارید.
2. از آن به بعد هر push روی `main` سایت را خودکار منتشر می‌کند (`.github/workflows/pages.yml`).
3. آدرس نهایی: https://miimcode.github.io/SPORTSHOP/
4. اجرای دستی: تب **Actions → Deploy SPORTSHOP to GitHub Pages → Run workflow**.

## فونت‌ها (لوکال، بدون CDN)
- `fonts/Vazirmatn-Variable.woff2` — فونت فارسی Vazirmatn (نسخه متغیر، وزن ۱۰۰ تا ۹۰۰ در یک فایل ۱۰۹KB)
- `fonts/material-symbols-rounded-subset.woff2` — آیکون‌های Material Symbols فقط برای ۴۸ آیکون استفاده‌شده (۶۵KB به‌جای ۴.۵MB)
- هر دو با `preload` و `font-display:swap` بارگذاری می‌شوند و باکس آیکون `font-display:block` دارد
- افزودن آیکون جدید: `python3 scripts/subset_icons.py` (نیاز به `pip install fonttools brotli`)

## برند و لوگو
- `img/brand/logo-mark.png` — نشان اصلی (۵۱۲×۵۱۲، شفاف)
- `img/brand/logo.png` — لوگوی افقی (نشان + SPORTSHOP)
- `img/brand/favicon.ico` + `icon-16/32/48/180/192/512.png` + `apple-touch-icon.png` — آیکون‌های مرورگر و موبایل
- `img/brand/og-image.jpg` — تصویر پیش‌نمایش اشتراک‌گذاری (۱۲۰۰×۶۳۰)
- `site.webmanifest` — تنظیمات PWA (نصب روی صفحه اصلی موبایل)

## تصاویر
همه تصاویر با هوش مصنوعی ساخته شده‌اند و داخل ریپو نگهداری می‌شوند:
- `img/hero.jpg` — تصویر هیرو
- `img/categories/*.jpg` — بنر ۶ دسته‌بندی
- `img/products/p{id}.jpg` — عکس محصولات (مطابق `id` در `js/data.js`)

اگر تصویری موجود نباشد، سایت خودکار به تصویر آنلاین ذخیره‌شده در `data.js` برمی‌گردد.

## اجرا
```bash
python3 -m http.server 8000
# باز کردن http://localhost:8000
```
یا با Node: `npx serve .`

## ساختار
```
index.html
css/style.css
js/data.js   ← محصولات، دسته‌ها، نظرات
js/app.js    ← منطق فروشگاه
```
