(function () {
  "use strict";

  // ---------- Constants & state ----------
  const KEYS = {
    transactions: "ebv_transactions",
    categories: "ebv_categories",
    theme: "ebv_theme"
  };
  const DEFAULT_CATEGORIES = ["Food", "Transport", "Fun"];
  const PALETTE = [
    "#4f6df5", "#f5a14f", "#3fbf8f", "#e5589b",
    "#9b6df5", "#f5d04f", "#4fc3f5", "#e5484d"
  ];

  let transactions = load(KEYS.transactions, []);
  let categories = load(KEYS.categories, DEFAULT_CATEGORIES);
  let chart = null;

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const form = $("expense-form");
  const nameInput = $("item-name");
  const amountInput = $("item-amount");
  const categorySelect = $("item-category");
  const newCategoryInput = $("new-category");
  const errorEl = $("form-error");
  const totalEl = $("total-balance");
  const listEl = $("transaction-list");
  const listEmptyEl = $("list-empty");
  const sortSelect = $("sort-by");
  const chartWrap = document.querySelector(".chart-wrap");
  const themeToggle = $("theme-toggle");

  // ---------- Storage helpers ----------
  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* storage unavailable: app keeps working in memory */
    }
  }

  // ---------- Helpers ----------
  const formatter = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  });

  function colorFor(category) {
    const index = categories.indexOf(category);
    return PALETTE[(index === -1 ? 0 : index) % PALETTE.length];
  }

  function totalsByCategory() {
    return transactions.reduce((acc, t) => {
      acc[t.category] = (acc[t.category] || 0) + t.amount;
      return acc;
    }, {});
  }

  // ---------- Rendering ----------
  function renderCategories(selected) {
    categorySelect.innerHTML = "";
    categories.forEach((cat) => {
      const option = document.createElement("option");
      option.value = cat;
      option.textContent = cat;
      categorySelect.appendChild(option);
    });
    if (selected) categorySelect.value = selected;
  }

  function renderBalance() {
    const total = transactions.reduce((sum, t) => sum + t.amount, 0);
    totalEl.textContent = formatter.format(total);
  }

  function sortedTransactions() {
    const list = transactions.slice();
    switch (sortSelect.value) {
      case "amount-desc": return list.sort((a, b) => b.amount - a.amount);
      case "amount-asc": return list.sort((a, b) => a.amount - b.amount);
      case "category": return list.sort((a, b) => a.category.localeCompare(b.category));
      default: return list.sort((a, b) => b.id - a.id);
    }
  }

  function renderList() {
    listEl.innerHTML = "";
    const items = sortedTransactions();
    listEmptyEl.classList.toggle("hidden", items.length > 0);

    items.forEach((t) => {
      const li = document.createElement("li");

      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = colorFor(t.category);

      const info = document.createElement("div");
      info.className = "info";
      const name = document.createElement("div");
      name.className = "name";
      name.textContent = t.name;
      const cat = document.createElement("div");
      cat.className = "cat";
      cat.textContent = t.category;
      info.append(name, cat);

      const amount = document.createElement("span");
      amount.className = "amount";
      amount.textContent = formatter.format(t.amount);

      const del = document.createElement("button");
      del.type = "button";
      del.className = "delete-btn";
      del.textContent = "✕";
      del.setAttribute("aria-label", "Delete " + t.name);
      del.addEventListener("click", () => deleteTransaction(t.id));

      li.append(dot, info, amount, del);
      listEl.appendChild(li);
    });
  }

  function renderChart() {
    const totals = totalsByCategory();
    const labels = Object.keys(totals);
    const data = labels.map((l) => totals[l]);
    const hasData = labels.length > 0;
    chartWrap.classList.toggle("has-data", hasData);

    if (typeof Chart === "undefined") return; // CDN unavailable (offline)

    const textColor = getComputedStyle(document.body).getPropertyValue("--text").trim();
    const borderColor = getComputedStyle(document.body).getPropertyValue("--card").trim();

    if (!chart) {
      chart = new Chart($("category-chart"), {
        type: "pie",
        data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderColor: borderColor }] },
        options: {
          plugins: {
            legend: { position: "bottom", labels: { color: textColor } },
            tooltip: {
              callbacks: {
                label: (ctx) => " " + ctx.label + ": " + formatter.format(ctx.parsed)
              }
            }
          }
        }
      });
    }

    chart.data.labels = labels;
    chart.data.datasets[0].data = data;
    chart.data.datasets[0].backgroundColor = labels.map(colorFor);
    chart.data.datasets[0].borderColor = borderColor;
    chart.options.plugins.legend.labels.color = textColor;
    chart.canvas.style.display = hasData ? "block" : "none";
    chart.update();
  }

  function renderAll() {
    renderBalance();
    renderList();
    renderChart();
  }

  // ---------- Actions ----------
  function addTransaction(name, amount, category) {
    transactions.push({
      id: Date.now() + Math.floor(Math.random() * 1000),
      name: name,
      amount: amount,
      category: category
    });
    save(KEYS.transactions, transactions);
    renderAll();
  }

  function deleteTransaction(id) {
    transactions = transactions.filter((t) => t.id !== id);
    save(KEYS.transactions, transactions);
    renderAll();
  }

  function addCategory() {
    const value = newCategoryInput.value.trim();
    if (!value) return;
    const exists = categories.some((c) => c.toLowerCase() === value.toLowerCase());
    if (exists) {
      errorEl.textContent = "That category already exists.";
      return;
    }
    categories.push(value);
    save(KEYS.categories, categories);
    renderCategories(value);
    newCategoryInput.value = "";
    errorEl.textContent = "";
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    document.body.setAttribute("data-theme", theme);
    themeToggle.textContent = theme === "dark" ? "☀️" : "🌙";
    save(KEYS.theme, theme);
    if (chart) renderChart();
  }

  // ---------- Events ----------
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    const amount = parseFloat(amountInput.value);
    const category = categorySelect.value;

    if (!name || !amountInput.value || !category) {
      errorEl.textContent = "Please fill in all fields.";
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      errorEl.textContent = "Amount must be a number greater than 0.";
      return;
    }

    errorEl.textContent = "";
    addTransaction(name, amount, category);
    nameInput.value = "";
    amountInput.value = "";
    nameInput.focus();
  });

  $("add-category").addEventListener("click", addCategory);
  newCategoryInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addCategory();
    }
  });
  sortSelect.addEventListener("change", renderList);
  themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  // ---------- Init ----------
  const savedTheme = load(KEYS.theme, null);
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  renderCategories();
  applyTheme(savedTheme || (prefersDark ? "dark" : "light"));
  renderAll();
})();
