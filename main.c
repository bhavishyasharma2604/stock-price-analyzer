/*
 * Stock Price Analyzer (C mini project)
 * Reads an NSE historical-data CSV (price.csv) and computes:
 *   SMA, EMA, daily returns, volatility, highest/lowest price, max drawdown
 *
 * Compile:  gcc main.c -o analyzer -lm
 * Run:      ./analyzer [file.csv]   (Windows: analyzer.exe [file.csv])
 *           With no argument it reads price.csv from the current folder.
 */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>
#include <math.h>

#define CSV_FILE   "price.csv"
#define MAX_LINE   1024
#define MAX_FIELDS 20
#define FIELD_LEN  64

typedef struct {
    char   date[16];
    long   key;        /* yyyymmdd, used to detect the order of the data */
    double close;
} Price;

/* ---------- helpers for reading the CSV ---------- */

/* remove spaces at both ends of a string */
void trim(char *s) {
    char *start = s;
    while (*start == ' ' || *start == '\t') start++;
    memmove(s, start, strlen(start) + 1);
    int len = (int)strlen(s);
    while (len > 0 && (s[len - 1] == ' ' || s[len - 1] == '\t')) s[--len] = '\0';
}

/* split one CSV line into fields; handles "1,329.90" and strips quotes */
int split_csv(const char *line, char f[][FIELD_LEN]) {
    int nf = 0, k = 0, inq = 0;
    for (const char *c = line; ; c++) {
        if (*c == '"') { inq = !inq; continue; }
        if ((*c == ',' && !inq) || *c == '\0' || *c == '\n' || *c == '\r') {
            f[nf][k] = '\0';
            nf++; k = 0;
            if (*c != ',' || nf == MAX_FIELDS) break;
            continue;
        }
        if (k < FIELD_LEN - 1) f[nf][k++] = *c;
    }
    return nf;
}

/* "1,329.90" -> 1329.90 */
double parse_num(const char *s) {
    char buf[FIELD_LEN];
    int j = 0;
    for (; *s && j < FIELD_LEN - 1; s++)
        if (*s != ',') buf[j++] = *s;
    buf[j] = '\0';
    return atof(buf);
}

/* converts "08-Dec-2026" or "2026-12-08" into 20261208 */
long date_key(const char *d) {
    int y, m, day;
    char mon[8];
    static const char *months[] = {"jan","feb","mar","apr","may","jun",
                                   "jul","aug","sep","oct","nov","dec"};
    if (sscanf(d, "%d-%d-%d", &y, &m, &day) == 3 && y > 31)
        return y * 10000L + m * 100 + day;
    if (sscanf(d, "%d-%3s-%d", &day, mon, &y) == 3) {
        for (int i = 0; i < 3; i++) mon[i] = (char)tolower((unsigned char)mon[i]);
        mon[3] = '\0';
        for (int i = 0; i < 12; i++)
            if (strcmp(mon, months[i]) == 0) return y * 10000L + (i + 1) * 100 + day;
    }
    return 0;
}

/* ---------- 1. Load CSV into a dynamic array ---------- */
int load_csv(const char *filename, Price **out) {
    FILE *fp = fopen(filename, "r");
    if (!fp) { perror("Cannot open file"); return -1; }

    char line[MAX_LINE];
    char f[MAX_FIELDS][FIELD_LEN];

    /* read header; skip the invisible BOM that Excel adds at the start */
    if (!fgets(line, sizeof line, fp)) { fclose(fp); return -1; }
    if ((unsigned char)line[0] == 0xEF && (unsigned char)line[1] == 0xBB &&
        (unsigned char)line[2] == 0xBF)
        memmove(line, line + 3, strlen(line + 3) + 1);

    /* find the Date and Close columns from the header names */
    int nf = split_csv(line, f);
    int date_col = -1, close_col = -1;
    for (int i = 0; i < nf; i++) {
        trim(f[i]);
        for (char *c = f[i]; *c; c++) *c = (char)tolower((unsigned char)*c);
        if (date_col < 0 && strstr(f[i], "date")) date_col = i;
        if (close_col < 0 && strstr(f[i], "close") && !strstr(f[i], "prev")) close_col = i;
    }
    if (date_col < 0) date_col = 0;
    if (close_col < 0) {
        printf("Could not find a Close column in the header.\n");
        fclose(fp);
        return -1;
    }
    printf("Using column %d (\"%s\") as Close price\n", close_col, f[close_col]);

    int capacity = 100, n = 0;
    Price *arr = malloc(capacity * sizeof(Price));
    if (!arr) { fclose(fp); return -1; }

    while (fgets(line, sizeof line, fp)) {
        nf = split_csv(line, f);
        if (nf <= date_col || nf <= close_col) continue;   /* blank/short line */

        double close = parse_num(f[close_col]);
        if (close <= 0) continue;                          /* "-" or bad value */

        if (n == capacity) {                               /* grow the array */
            capacity *= 2;
            Price *tmp = realloc(arr, capacity * sizeof(Price));
            if (!tmp) { free(arr); fclose(fp); return -1; }
            arr = tmp;
        }
        trim(f[date_col]);
        strncpy(arr[n].date, f[date_col], 15);
        arr[n].date[15] = '\0';
        arr[n].key = date_key(arr[n].date);
        arr[n].close = close;
        n++;
    }
    fclose(fp);

    /* NSE gives newest first; the formulas need oldest first */
    if (n > 1 && arr[0].key > arr[n - 1].key) {
        for (int i = 0, j = n - 1; i < j; i++, j--) {
            Price t = arr[i]; arr[i] = arr[j]; arr[j] = t;
        }
        printf("Data was newest-first, so it was reversed to oldest-first.\n");
    }
    *out = arr;
    return n;
}

/* ---------- 2. Simple Moving Average ---------- */
void compute_sma(const Price *p, int n, int w, double *sma) {
    double sum = 0;
    for (int i = 0; i < n; i++) {
        sum += p[i].close;
        if (i >= w) sum -= p[i - w].close;
        sma[i] = (i >= w - 1) ? sum / w : NAN;
    }
}

/* ---------- 3. Exponential Moving Average ---------- */
void compute_ema(const Price *p, int n, int w, double *ema) {
    double alpha = 2.0 / (w + 1);
    ema[0] = p[0].close;
    for (int i = 1; i < n; i++)
        ema[i] = alpha * p[i].close + (1 - alpha) * ema[i - 1];
}

/* ---------- 4. Daily returns (n-1 values) ---------- */
void compute_returns(const Price *p, int n, double *ret) {
    for (int i = 1; i < n; i++)
        ret[i - 1] = (p[i].close - p[i - 1].close) / p[i - 1].close;
}

/* ---------- 5. Volatility (sample standard deviation) ---------- */
double std_dev(const double *x, int m) {
    double mean = 0, var = 0;
    for (int i = 0; i < m; i++) mean += x[i];
    mean /= m;
    for (int i = 0; i < m; i++) var += (x[i] - mean) * (x[i] - mean);
    return sqrt(var / (m - 1));
}

/* ---------- 6. Maximum drawdown ---------- */
double max_drawdown(const Price *p, int n) {
    double peak = p[0].close, maxdd = 0;
    for (int i = 1; i < n; i++) {
        if (p[i].close > peak) peak = p[i].close;
        double dd = (peak - p[i].close) / peak;
        if (dd > maxdd) maxdd = dd;
    }
    return maxdd;
}

/* ---------- Main ---------- */
int main(int argc, char *argv[]) {
    const char *file = (argc > 1) ? argv[1] : CSV_FILE;
    Price *prices = NULL;
    int n = load_csv(file, &prices);
    if (n < 3) { printf("Not enough data loaded.\n"); return 1; }
    printf("Loaded %d trading days (%s to %s)\n\n",
           n, prices[0].date, prices[n - 1].date);

    int w;
    printf("Enter moving average window (e.g. 20): ");
    if (scanf("%d", &w) != 1 || w < 2 || w > n) {
        printf("Invalid window.\n");
        free(prices);
        return 1;
    }

    double *sma = malloc(n * sizeof(double));
    double *ema = malloc(n * sizeof(double));
    double *ret = malloc((n - 1) * sizeof(double));
    if (!sma || !ema || !ret) { printf("Out of memory.\n"); return 1; }

    compute_sma(prices, n, w, sma);
    compute_ema(prices, n, w, ema);
    compute_returns(prices, n, ret);

    /* highest and lowest closing price */
    int hi = 0, lo = 0;
    for (int i = 1; i < n; i++) {
        if (prices[i].close > prices[hi].close) hi = i;
        if (prices[i].close < prices[lo].close) lo = i;
    }

    double vol = std_dev(ret, n - 1);

    printf("\nLast 10 days:\n");
    printf("%-12s %10s %10s %10s\n", "Date", "Close", "SMA", "EMA");
    for (int i = (n > 10 ? n - 10 : 0); i < n; i++)
        printf("%-12s %10.2f %10.2f %10.2f\n",
               prices[i].date, prices[i].close, sma[i], ema[i]);

    printf("\n===== SUMMARY =====\n");
    printf("Highest close : %.2f on %s\n", prices[hi].close, prices[hi].date);
    printf("Lowest close  : %.2f on %s\n", prices[lo].close, prices[lo].date);
    printf("Daily volatility      : %.4f%%\n", vol * 100);
    printf("Annualized volatility : %.2f%%\n", vol * sqrt(252) * 100);
    printf("Maximum drawdown      : %.2f%%\n", max_drawdown(prices, n) * 100);

    free(prices); free(sma); free(ema); free(ret);
    return 0;
}
