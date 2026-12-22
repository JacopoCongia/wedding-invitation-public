import { motion } from "motion/react";
import { Link } from "wouter";
import { useLanguage } from "../hooks/useLanguage";
import { isDemoMode } from "../utils/site";
import Header from "./Header";

function NotFoundPage() {
  const { getTranslation } = useLanguage();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Header />
      <main className="flex min-h-[calc(100vh-60px)] flex-col items-center justify-center gap-6 bg-neutral-50 px-5 text-center text-neutral-700">
        <h1 className="great-vibes-font text-[3.2rem] leading-[1.2em] md:text-[4.5rem]">
          {getTranslation("not_found.title")}
        </h1>
        <p className="text-lg">{getTranslation("not_found.message")}</p>
        {isDemoMode() && (
          <Link
            href="/"
            className="bg-emerald-800 px-6 py-3 text-neutral-50 select-none hover:opacity-85"
          >
            {getTranslation("not_found.start_link")}
          </Link>
        )}
      </main>
    </motion.div>
  );
}

export default NotFoundPage;
