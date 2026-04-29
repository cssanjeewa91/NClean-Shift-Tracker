# Project: Shift & Earning Tracker System (ShiftSync)

Me system eka hadala thiyenne daily shifts track karanna, earnings auto-calculate karanna saha reports generate karaganna. Browser eke storage eka widiyata **Dexie.js** use karana nisa data save wela thiyenawa.

---

## 1. Technical Stack
* **Frontend:** HTML5, Tailwind CSS (Styling laba deemata)
* **Database:** Dexie.js (IndexedDB wrapper ekak - local storage sadaha)
* **Logic:** Vanilla JavaScript (ES6+)

---

## 2. Database Schema (Dexie.js)
Database eka `ShiftDatabase` widiyata nam karanna. Ekata `shifts` kiyala table ekak thibiya yuthui.
**Fields:**
* `++id` (Auto-incrementing primary key)
* `date` (Shift eka thibuna dawasa)
* `startTime` (Wada patan gaththa welawa)
* `endTime` (Wada iwara karapu welawa)
* `hourlyRate` (Paya ganatage wana mila)
* `breakTime` (Break eka gaththa winadi gana)
* `totalHours` (Calculated value)
* `totalEarnings` (Calculated value)

---

## 3. UI Requirements (Tailwind CSS)
System eka dashboard ekak widiyata thibiya yuthui:
* **Input Form:** Shift details athulath kireemata (Date, Start/End Time, Rate, Break).
* **Summary Cards:** Current month total hours saha total earnings display kireemata.
* **Shift History Table:** Okkoma data list ekak widiyata display kireemata (Delete option eka samaga).
* **Reports Section:** Maase anuwa data filter karala view kireemata.

---

## 4. Core Logic Functions
Liyana JavaScript eke pahatha functions thibiya yuthui:

1.  **calculateShift(start, end, rate, break):**
    * Start saha End time athara wenasa paya ganata harawa, break time eka adu karanna.
    * Ema agaya `hourlyRate` eken wadi kara total earning eka ganna.
2.  **saveShift():**
    * Form eken data aran Dexie.js database ekata save kireema.
3.  **loadDashboard():**
    * Database eke thiyena data aran Table ekata saha Summary cards walata update kireema.
4.  **generateReport(month):**
    * Select karana maaseta adaala data pamanak filter kara display kireema.

---

## 5. Implementation Steps
1.  **File Setup:** `index.html`, `style.css`, saha `app.js` kiyala files 3k hadaganna.
2.  **Library Integration:** * Tailwind CSS CDN eka saha Dexie.js library eka `<script>` tag walin `index.html` ekata ekathu karanna.
3.  **Database Initialize:** `app.js` eka thula Dexie database eka configure karanna.
4.  **UI Coding:** Tailwind classes use karala form eka saha table eka design karanna.
5.  **Event Listeners:** 'Save' button ekata saha 'Filter' options walata event listeners add karanna.

---

## 6. Features to Include
* **Responsive Design:** Mobile eken shift details danna puluwan widiyata hadanna.
* **Auto-Calculations:** Time eka change wenakotama earning eka preview kireeme hakiyaawa.
* **Data Persistence:** Browser eka refresh kalath data nathi nowana widiyata Dexie use kireema.
* **Export (Optional):** Pahuwakata CSV ekak widiyata data download karaganna option ekak add kireema.