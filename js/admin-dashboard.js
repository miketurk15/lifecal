(function () {
  var config = window.LIFE_CAL_SUPABASE_CONFIG || {};
  var supabaseUrl = config.supabaseUrl;
  var supabaseAnonKey = config.supabaseAnonKey;

  var authCard = document.getElementById("admin-auth-card");
  var dashboard = document.getElementById("admin-dashboard");
  var loginForm = document.getElementById("admin-login-form");
  var authFeedback = document.getElementById("admin-auth-feedback");
  var dataFeedback = document.getElementById("admin-data-feedback");
  var signoutButton = document.getElementById("admin-signout");
  var refreshButton = document.getElementById("refresh-subscribers");
  var exportButton = document.getElementById("export-subscribers");
  var searchInput = document.getElementById("subscriber-search");
  var tableBody = document.getElementById("subscriber-table-body");
  var subscriberCount = document.getElementById("subscriber-count");

  var allSubscribers = [];
  var searchDebounceTimer = null;

  if (!loginForm) {
    return;
  }

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl === "YOUR_SUPABASE_URL") {
    setFeedback(authFeedback, "Admin is not configured yet. Add your Supabase URL and anon key in js/supabase-config.js.", true);
    return;
  }

  var supabaseClient = window.supabase.createClient(supabaseUrl, supabaseAnonKey);

  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    setFeedback(authFeedback, "", false);

    if (!loginForm.reportValidity()) {
      return;
    }

    var formData = new FormData(loginForm);
    var email = String(formData.get("email") || "").trim();
    var password = String(formData.get("password") || "");

    try {
      var result = await supabaseClient.auth.signInWithPassword({
        email: email,
        password: password
      });

      if (result.error) {
        throw result.error;
      }

      loginForm.reset();
      await loadSubscribers();
    } catch (error) {
      setFeedback(authFeedback, (error && error.message) || "Unable to sign in.", true);
    }
  });

  signoutButton.addEventListener("click", async function () {
    await supabaseClient.auth.signOut();
    allSubscribers = [];
    renderSubscribers([]);
    showLoggedOutState();
  });

  refreshButton.addEventListener("click", function () {
    loadSubscribers();
  });

  exportButton.addEventListener("click", function () {
    exportSubscribers();
  });

  searchInput.addEventListener("input", function () {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(function () {
      renderSubscribers(filterSubscribers(searchInput.value));
    }, 200);
  });

  var initializedWithSession = false;

  supabaseClient.auth.onAuthStateChange(function (_event, session) {
    if (session) {
      if (!initializedWithSession) {
        showLoggedInState();
        loadSubscribers();
      }
    } else {
      initializedWithSession = false;
      showLoggedOutState();
    }
  });

  initialize();

  async function initialize() {
    var sessionResult = await supabaseClient.auth.getSession();
    if (sessionResult.data && sessionResult.data.session) {
      initializedWithSession = true;
      showLoggedInState();
      await loadSubscribers();
    } else {
      showLoggedOutState();
    }
  }

  async function loadSubscribers() {
    setFeedback(dataFeedback, "Loading subscribers...", false);

    var queryResult = await supabaseClient
      .from("subscribers")
      .select("public_id, first_name, last_name, email, birth_date, timezone, created_at")
      .order("created_at", { ascending: false });

    if (queryResult.error) {
      setFeedback(dataFeedback, queryResult.error.message || "Unable to load subscribers.", true);
      return;
    }

    allSubscribers = queryResult.data || [];
    subscriberCount.textContent = String(allSubscribers.length);
    renderSubscribers(filterSubscribers(searchInput.value));
    setFeedback(dataFeedback, allSubscribers.length ? "" : "No subscribers yet.", false);
  }

  function renderSubscribers(subscribers) {
    var fragment = document.createDocumentFragment();

    if (!subscribers.length) {
      var emptyRow = document.createElement("tr");
      var emptyCell = document.createElement("td");
      emptyCell.colSpan = 6;
      emptyCell.className = "admin-empty-state";
      emptyCell.textContent = "No matching subscribers.";
      emptyRow.appendChild(emptyCell);
      fragment.appendChild(emptyRow);
    } else {
      var fields = ["public_id", "email", "birth_date", "timezone", "created_at"];
      subscribers.forEach(function (subscriber) {
        var row = document.createElement("tr");

        var values = [
          subscriber.public_id || "",
          buildFullName(subscriber),
          subscriber.email || "",
          formatDate(subscriber.birth_date),
          subscriber.timezone || "",
          formatDateTime(subscriber.created_at)
        ];

        values.forEach(function (value) {
          var cell = document.createElement("td");
          cell.textContent = value;
          row.appendChild(cell);
        });

        fragment.appendChild(row);
      });
    }

    tableBody.replaceChildren(fragment);
  }

  function filterSubscribers(query) {
    var normalizedQuery = String(query || "").trim().toLowerCase();

    if (!normalizedQuery) {
      return allSubscribers;
    }

    return allSubscribers.filter(function (subscriber) {
      return [
        subscriber.public_id,
        subscriber.first_name,
        subscriber.last_name,
        subscriber.email,
        subscriber.timezone
      ].some(function (value) {
        return String(value || "").toLowerCase().indexOf(normalizedQuery) !== -1;
      });
    });
  }

  function exportSubscribers() {
    if (!allSubscribers.length) {
      setFeedback(dataFeedback, "There are no subscribers to export.", true);
      return;
    }

    var header = ["public_id", "first_name", "last_name", "email", "birth_date", "timezone", "created_at"];
    var rows = allSubscribers.map(function (subscriber) {
      return [
        subscriber.public_id,
        subscriber.first_name,
        subscriber.last_name,
        subscriber.email,
        subscriber.birth_date,
        subscriber.timezone,
        subscriber.created_at
      ].map(csvEscape).join(",");
    });

    var csv = [header.join(","), rows.join("\n")].join("\n");
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "life-cal-subscribers.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setFeedback(dataFeedback, "CSV exported.", false);
  }

  function buildFullName(subscriber) {
    return [subscriber.first_name, subscriber.last_name].filter(Boolean).join(" ");
  }

  function formatDate(value) {
    if (!value) {
      return "";
    }
    return new Date(value + "T00:00:00").toLocaleDateString();
  }

  function formatDateTime(value) {
    if (!value) {
      return "";
    }
    return new Date(value).toLocaleString();
  }

  function csvEscape(value) {
    var stringValue = String(value || "");
    return '"' + stringValue.replace(/"/g, '""') + '"';
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showLoggedInState() {
    authCard.classList.add("hidden");
    dashboard.classList.remove("hidden");
    signoutButton.classList.remove("hidden");
  }

  function showLoggedOutState() {
    authCard.classList.remove("hidden");
    dashboard.classList.add("hidden");
    signoutButton.classList.add("hidden");
    setFeedback(authFeedback, "", false);
    setFeedback(dataFeedback, "", false);
  }

  function setFeedback(element, message, isError) {
    element.textContent = message;
    element.classList.toggle("is-error", Boolean(isError));
    element.classList.toggle("is-success", Boolean(message) && !isError);
  }
})();
