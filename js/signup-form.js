(function () {
  var config = window.LIFE_CAL_SUPABASE_CONFIG || {};
  var supabaseUrl = config.supabaseUrl;
  var supabaseAnonKey = config.supabaseAnonKey;
  var form = document.getElementById("newsletter-signup-form");
  var feedback = document.getElementById("signup-feedback");
  var submitButton = document.getElementById("signup-submit");

  if (!form) {
    return;
  }

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl === "YOUR_SUPABASE_URL") {
    setFeedback("Signup is not configured yet. Add your Supabase URL and anon key in js/supabase-config.js.", true);
    submitButton.disabled = true;
    return;
  }

  var supabaseClient = window.supabase.createClient(supabaseUrl, supabaseAnonKey);

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    setFeedback("", false);

    if (!form.reportValidity()) {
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
      marketing_consent: true,
      is_unsubscribed: false
    };

    try {
      var result = await supabaseClient.from("subscribers").insert(payload);

      if (result.error) {
        throw result.error;
      }

      form.reset();
      setFeedback("Almost there. Check your inbox for a verification email and click the link to confirm your subscription.", false);
    } catch (error) {
      if (error && error.code === "23505") {
        setFeedback("That email is already subscribed.", true);
      } else {
        setFeedback((error && error.message) || "Something went wrong while saving your subscription.", true);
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
