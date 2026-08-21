(function () {
  var config = window.LIFE_CAL_SUPABASE_CONFIG || {};
  var supabaseUrl = config.supabaseUrl;

  var form = document.getElementById("newsletter-signup-form");
  var feedback = document.getElementById("signup-feedback");
  var submitButton = document.getElementById("signup-submit");

  if (!form) {
    return;
  }

  if (!supabaseUrl || supabaseUrl === "YOUR_SUPABASE_URL") {
    setFeedback("Signup is not configured yet. Add your Supabase URL in js/supabase-config.js.", true);
    submitButton.disabled = true;
    return;
  }

  var signupEndpoint = supabaseUrl.replace(/\/$/, "") + "/functions/v1/signup";

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    setFeedback("", false);

    if (!form.reportValidity()) {
      return;
    }

    // Get the Turnstile token (Cloudflare's widget populates a hidden input named cf-turnstile-response)
    var turnstileToken = "";
    if (window.turnstile && form.dataset.turnstileWidgetId) {
      turnstileToken = window.turnstile.getResponse(form.dataset.turnstileWidgetId) || "";
    } else {
      // Fallback: look for the hidden input the widget creates
      var tokenInput = form.querySelector('[name="cf-turnstile-response"]');
      turnstileToken = tokenInput ? tokenInput.value : "";
    }

    if (!turnstileToken) {
      setFeedback("Please wait a moment for the verification widget to load, then try again.", true);
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";

    var formData = new FormData(form);
    var payload = {
      first_name: cleanString(formData.get("first_name")),
      last_name: cleanString(formData.get("last_name")),
      email: cleanEmail(formData.get("email")),
      birth_date: formData.get("birth_date"),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      cf_turnstile_response: turnstileToken,
      website_url: cleanString(formData.get("website_url")) // honeypot
    };

    try {
      var response = await fetch(signupEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      var result = await response.json().catch(function () { return {}; });

      if (!response.ok) {
        throw new Error(result.error || "Something went wrong. Please try again.");
      }

      form.reset();
      // Reset the Turnstile widget so a fresh token is required for a new submission
      if (window.turnstile && form.dataset.turnstileWidgetId) {
        window.turnstile.reset(form.dataset.turnstileWidgetId);
      }
      setFeedback("Almost there. Check your inbox for a verification email and click the link to confirm your subscription.", false);
    } catch (error) {
      setFeedback((error && error.message) || "Something went wrong while saving your subscription.", true);
      if (window.turnstile && form.dataset.turnstileWidgetId) {
        window.turnstile.reset(form.dataset.turnstileWidgetId);
      }
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Join the newsletter";
    }
  });

  function cleanString(value) {
    return String(value || "").trim();
  }

  function cleanEmail(value) {
    return cleanString(value).toLowerCase();
  }

  function setFeedback(message, isError) {
    feedback.textContent = message;
    feedback.classList.toggle("is-error", Boolean(isError));
    feedback.classList.toggle("is-success", Boolean(message) && !isError);
  }
})();
