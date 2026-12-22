import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useLanguage } from "../hooks/useLanguage";
import { type AccessStatus } from "../types/auth";
import { signOut, watchAccess } from "../utils/auth";
import CouplePage from "./CouplePage";
import Header from "./Header";
import SignInForm from "./SignInForm";

interface AdminPageProps {
  weddingId: string;
}

const BUTTON_CLASSES =
  "cursor-pointer bg-emerald-800 px-6 py-3 text-neutral-50 select-none hover:opacity-85";

// Shows the dashboard only to this wedding's admins. The security rules are
// what really protects the RSVPs; this page only explains what's going on.
function AdminPage({ weddingId }: AdminPageProps) {
  const { getTranslation } = useLanguage();
  const [status, setStatus] = useState<AccessStatus>("checking");
  const [attempt, setAttempt] = useState(1);

  useEffect(() => watchAccess(weddingId, setStatus), [weddingId, attempt]);

  const tryAgain = () => {
    setStatus("checking");
    setAttempt((prev) => prev + 1);
  };

  if (status === "admin") {
    return <CouplePage weddingId={weddingId} onSignOut={signOut} />;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Header />
      <main className="flex min-h-[calc(100vh-60px)] flex-col items-center justify-center gap-6 bg-neutral-50 px-5 py-8 text-center text-neutral-700">
        {status === "checking" && (
          <p role="status">{getTranslation("general.loading")}</p>
        )}

        {status === "signed_out" && <SignInForm />}

        {status === "not_admin" && (
          <>
            <h1 className="text-3xl font-bold">
              {getTranslation("admin_login.not_admin_title")}
            </h1>
            <p className="max-w-[500px]">
              {getTranslation("admin_login.not_admin_message")}
            </p>
            <button type="button" onClick={signOut} className={BUTTON_CLASSES}>
              {getTranslation("admin_login.sign_out")}
            </button>
          </>
        )}

        {status === "unavailable" && (
          <>
            <p role="alert" className="max-w-[500px]">
              {getTranslation("admin_login.unavailable")}
            </p>
            <button type="button" onClick={tryAgain} className={BUTTON_CLASSES}>
              {getTranslation("admin_login.try_again")}
            </button>
          </>
        )}
      </main>
    </motion.div>
  );
}

export default AdminPage;
