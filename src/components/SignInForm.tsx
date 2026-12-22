import { useState } from "react";
import { useLanguage } from "../hooks/useLanguage";
import { type AuthProblem } from "../types/auth";
import { sendPasswordReset, signIn } from "../utils/auth";

// Texts in "admin_login" that can appear under the fields
type Message = AuthProblem | "missing_details" | "missing_email" | "reset_sent";

const INPUT_CLASSES =
  "mt-1 mb-4 rounded border border-neutral-300 bg-white p-2 text-center";

function SignInForm() {
  const { language, getTranslation } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  // Runs one request at a time and shows how it ended
  const run = async (request: () => Promise<Message | null>) => {
    setIsBusy(true);
    setMessage(null);
    try {
      setMessage(await request());
    } catch (err) {
      console.error("The login request failed:", err);
      setMessage("failed");
    } finally {
      setIsBusy(false);
    }
  };

  // After a successful sign-in, AdminPage replaces this form
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim() || !password) return setMessage("missing_details");
    run(() => signIn(email.trim(), password));
  };

  const handleReset = () => {
    if (!email.trim()) return setMessage("missing_email");
    run(async () => {
      const problem = await sendPasswordReset(email.trim(), language);
      // Here the only wrong detail can be the way the email is written
      if (problem === "wrong_details") return "missing_email";
      return problem ?? "reset_sent";
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate // the browser's own messages ignore the site's language
      className="flex w-full max-w-[400px] flex-col"
    >
      <h1 className="mb-6 text-3xl font-bold">
        {getTranslation("admin_login.title")}
      </h1>

      <label htmlFor="email">{getTranslation("general.email")}</label>
      <input
        type="email"
        id="email"
        autoComplete="username"
        className={INPUT_CLASSES}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      <label htmlFor="password">{getTranslation("admin_login.password")}</label>
      <input
        type="password"
        id="password"
        autoComplete="current-password"
        className={INPUT_CLASSES}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />

      {message && (
        <p
          role={message === "reset_sent" ? "status" : "alert"}
          className={`mb-4 ${message === "reset_sent" ? "text-emerald-800" : "text-red-600"}`}
        >
          {getTranslation(`admin_login.${message}`)}
        </p>
      )}

      <button
        type="submit"
        disabled={isBusy}
        className="cursor-pointer bg-emerald-800 p-3 text-neutral-50 select-none hover:opacity-85 disabled:cursor-default disabled:opacity-60"
      >
        {getTranslation(isBusy ? "general.loading" : "admin_login.sign_in")}
      </button>
      <button
        type="button"
        disabled={isBusy}
        onClick={handleReset}
        className="mt-4 cursor-pointer p-2 underline hover:text-neutral-500 disabled:cursor-default disabled:opacity-60"
      >
        {getTranslation("admin_login.forgot_password")}
      </button>
    </form>
  );
}

export default SignInForm;
