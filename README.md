<div align="center">

<img src="assets/banner.svg" alt="Stock Price Analyzer banner" width="100%">

<br>

### Read a stock's price history. Find its trend, its risk and its worst fall.
Built in **C** first, then rebuilt as a **web app** that draws the chart for you.

<br>

[![C](https://img.shields.io/badge/C-Language-00599C?style=for-the-badge&logo=c&logoColor=white)](main.c)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES6-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](script.js)
[![HTML5](https://img.shields.io/badge/HTML5-Page-E34F26?style=for-the-badge&logo=html5&logoColor=white)](index.html)
[![CSS3](https://img.shields.io/badge/CSS3-Style-1572B6?style=for-the-badge&logo=css3&logoColor=white)](style.css)
[![Chart.js](https://img.shields.io/badge/Chart.js-4.4-FF6384?style=for-the-badge&logo=chartdotjs&logoColor=white)](https://www.chartjs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e?style=for-the-badge)](LICENSE)

[![Live Demo](https://img.shields.io/badge/▶_Live_Demo-Open_it-22c55e?style=for-the-badge)](https://bhavishyasharma2604.github.io/stock-price-analyzer/)
[![Stars](https://img.shields.io/github/stars/bhavishyasharma2604/stock-price-analyzer?style=for-the-badge&logo=github)](https://github.com/bhavishyasharma2604/stock-price-analyzer/stargazers)

**[🌐 Live demo](https://bhavishyasharma2604.github.io/stock-price-analyzer/)** &nbsp;·&nbsp; **[⚡ Quick start](#-quick-start)** &nbsp;·&nbsp; **[🧠 How it works](#-how-it-works)** &nbsp;·&nbsp; **[📐 The math](#-the-math)**

</div>

---

## ✨ What it does

Give it a CSV of daily stock prices. It tells you:

| | Metric | In plain words |
|---|---|---|
| 📈 | **SMA** (simple moving average) | The average of the last *w* closing prices. Shows the **trend**. |
| ⚡ | **EMA** (exponential moving average) | Like SMA, but recent days count more, so it reacts **faster**. |
| 🎢 | **Daily returns and volatility** | How wildly the price swings. This is the **risk**. |
| 🔝 | **Highest and lowest close** | The best and worst closing prices, with their dates. |
| 📉 | **Maximum drawdown** | The biggest fall from a previous peak. This is the **pain**. |

It works on real **NSE India** files and Yahoo Finance files, even though they are messy (see [Supported CSV formats](#-supported-csv-formats)).

## 👀 Preview

<div align="center">

**C version** (terminal)

<img src="assets/terminal-output.png" alt="Terminal output of the C analyzer" width="720">

**Web version** (chart with SMA and EMA)

<img src="assets/chart-preview.png" alt="Chart of close price with SMA and EMA" width="820">

*Both previews use the included sample data, which is random and not a real stock.*

</div>

## ⚡ Quick start

### 🅲 C version

```bash
git clone https://github.com/bhavishyasharma2604/stock-price-analyzer.git
cd stock-price-analyzer

gcc main.c -o analyzer -lm
./analyzer data/sample_prices.csv
```

On Windows, run `analyzer.exe data\sample_prices.csv` instead. Enter a moving average window when asked, for example `20`.

With no argument the program reads `price.csv` from the current folder, so you can drop in your own file.

<details>
<summary><b>What you need to compile it</b></summary>

- **Windows:** MinGW-w64 (install it with MSYS2) or Code::Blocks with MinGW
- **macOS:** run `xcode-select --install`
- **Linux:** `sudo apt install gcc`

The `-lm` flag links the math library.

</details>

### 🌐 Web version

Open **[the live demo](https://bhavishyasharma2604.github.io/stock-price-analyzer/)**, or open `index.html` in your browser (or with the VS Code *Live Server* extension).

1. Click **Choose CSV file** and pick `data/sample_prices.csv` (or your own file)
2. Change the **SMA** and **EMA** windows to see the lines move
3. Click a legend entry to hide or show a line

> 🔒 Your file is read inside your browser. Nothing is uploaded and there is no server.

### 📥 Get real data

Download daily historical data for any stock from the NSE India website or from Yahoo Finance as a CSV file, then save it as `price.csv`. The sample in `data/` is random numbers made to look like an NSE file, so you can try the project right away.

## 🧠 How it works

```mermaid
flowchart LR
    A["📄 CSV file<br/>NSE or Yahoo"] --> B["🧹 Read and clean<br/>quotes · BOM · date order"]
    B --> C["🧮 Calculate<br/>SMA · EMA · returns"]
    C --> D["⚠️ Risk numbers<br/>volatility · drawdown"]
    D --> E["🖥️ Terminal report<br/>(C)"]
    D --> F["📊 Interactive chart<br/>(Web)"]
```

The web version is the same logic rewritten in JavaScript, so both versions give the same numbers.

## 📐 The math

| Metric | Formula |
|---|---|
| **SMA** over a window of $w$ days | $\text{SMA}_t = \dfrac{1}{w}\sum_{i=0}^{w-1} P_{t-i}$ |
| **EMA** | $\text{EMA}_t = \alpha P_t + (1-\alpha)\,\text{EMA}_{t-1}$, where $\alpha = \dfrac{2}{w+1}$ |
| **Daily return** | $r_t = \dfrac{P_t - P_{t-1}}{P_{t-1}}$ |
| **Volatility** | $\sigma = \sqrt{\dfrac{1}{n-1}\sum_t (r_t - \bar r)^2}$, annualized as $\sigma\sqrt{252}$ |
| **Maximum drawdown** | $\max_t \dfrac{\text{peak}_t - P_t}{\text{peak}_t}$ |

Here $P_t$ is the closing price on day $t$, and 252 is the usual number of trading days in a year.

### Example output

```text
Using column 7 ("close") as Close price
Data was newest-first, so it was reversed to oldest-first.
Loaded 250 trading days (08-Dec-2025 to 20-Nov-2026)

===== SUMMARY =====
Highest close : 1450.50 on 05-May-2026
Lowest close  : 1202.36 on 17-Feb-2026
Daily volatility      : 1.2755%
Annualized volatility : 20.25%
Maximum drawdown      : 15.29%
```

## 🧹 Supported CSV formats

Real market files are messy. The program handles all of this for you:

| Problem in the file | How it is handled |
|---|---|
| Numbers with commas inside quotes, like `"1,327.10"` | A quote-aware splitter keeps them whole, and commas are removed before conversion |
| Newest day first (NSE) | Dates become sortable numbers, and the data is reversed to oldest-first |
| Invisible BOM characters at the start of the file | They are detected and skipped |
| Column positions that differ between sources | The **Close** column is found by name from the header, and `PREV. CLOSE` is ignored |
| Dates as `08-Dec-2026` or `2026-12-08` | Both formats are understood |

## 🗂️ Project structure

```text
stock-price-analyzer/
├── main.c                 # the C program
├── index.html             # web version: page
├── style.css              # web version: look and feel
├── script.js              # web version: parsing, maths and chart
├── data/
│   └── sample_prices.csv  # random sample in NSE format
├── assets/                # banner and screenshots used in this README
├── .vscode/tasks.json     # Ctrl+Shift+B builds the C program in VS Code
├── LICENSE
└── README.md
```

## 🎓 What I learned

- **C:** structs, pointers, `malloc` / `realloc` / `free`, file handling, `math.h`
- **Real-world data:** parsing a messy CSV safely and detecting its column layout
- **Finance basics:** moving averages, returns, volatility and drawdown
- **Web:** turning a C program into a browser app with plain HTML, CSS, JavaScript and Chart.js

## 🛣️ Roadmap

- [x] C command-line analyzer
- [x] Web version with an interactive chart
- [ ] Moving average crossover backtester
- [ ] Monte Carlo option pricer

## ⚠️ Disclaimer

This is a learning project. It describes past prices only and is **not financial advice**.

## 👤 Author

Built by **[@bhavishyasharma2604](https://github.com/bhavishyasharma2604)** · [LinkedIn](https://www.linkedin.com/in/bhavishya-sharma-360895414/)

If this helped you, a ⭐ on the repo is very welcome.

Released under the [MIT License](LICENSE).
