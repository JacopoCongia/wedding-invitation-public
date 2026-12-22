import { useState, useEffect } from "react";
import { motion } from "motion/react";
import Header from "./Header";
import { useLanguage } from "../hooks/useLanguage";
import { fetchRsvps } from "../utils/rsvps";
import { firstLetterUppercase } from "../utils/firstLetterUppercase";

import { type Rsvp } from "../types/rsvp-form";

// Define the types for the CouplePage component
interface CouplePageProps {
  weddingId: string;
  onSignOut?: () => void; // left out in the demo, which has no login
}

function CouplePage({ weddingId, onSignOut }: CouplePageProps) {
  const { getTranslation } = useLanguage();
  const [rsvps, setRsvps] = useState<Rsvp[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const loadRsvps = async () => {
      try {
        const fetchedRsvps = await fetchRsvps(weddingId);
        // Newest first
        setRsvps(
          [...fetchedRsvps].sort(
            (a, b) => b.submittedAt.getTime() - a.submittedAt.getTime(),
          ),
        );
        setHasError(false);
      } catch (err) {
        console.error("Failed to fetch RSVPs:", err);
        setHasError(true);
      } finally {
        setLoading(false);
      }
    };

    loadRsvps();
  }, [weddingId]);

  // The database stores "regular"/"vegetarian"; show them in the current language
  const getMenuLabel = (menu: string) => {
    switch (menu) {
      case "regular":
        return getTranslation("guest_view.rsvp_regular_label");
      case "vegetarian":
        return getTranslation("guest_view.rsvp_vegetarian_label");
      default:
        return firstLetterUppercase(menu);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Header />
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">
            {getTranslation("couple_view.dashboard_title")}
          </h1>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="cursor-pointer px-4 py-2 underline hover:text-neutral-500"
            >
              {getTranslation("admin_login.sign_out")}
            </button>
          )}
        </div>

        {loading && <p>{getTranslation("general.loading")}</p>}

        {hasError && (
          <p className="text-red-500">
            {getTranslation("couple_view.load_error")}
          </p>
        )}

        {!loading && !hasError && (
          <div>
            {/* Stats for nerds */}
            <div className="mb-6 grid grid-cols-1 gap-4 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-4">
              {/* Total RSVPs card */}
              <div className="rounded-xl bg-fuchsia-50 p-4">
                <h3 className="font-semibold">
                  {getTranslation("couple_view.rsvp_count")}
                </h3>
                <p className="text-3xl font-bold">{rsvps.length}</p>
              </div>
              {/* Total Guests card */}
              <div className="rounded-xl bg-amber-50 p-4">
                <h3 className="font-semibold">
                  {getTranslation("couple_view.total_guests")}
                </h3>
                <p className="text-3xl font-bold">
                  {rsvps.reduce((total, rsvp) => {
                    if (rsvp.attendance) {
                      return total + 1 + rsvp.plusOnes.length;
                    }
                    return total;
                  }, 0)}
                </p>
              </div>
              {/* Total Regular Meals card */}
              <div className="rounded-xl bg-blue-50 p-4">
                <h3 className="font-semibold">
                  {getTranslation("couple_view.total_regular_meals")}
                </h3>
                <p className="text-3xl font-bold">
                  {rsvps.reduce((total, rsvp) => {
                    const mainReg = rsvp.menu === "regular" ? 1 : 0;
                    const plusReg = rsvp.plusOnes.filter(
                      (p) => p.menu === "regular",
                    ).length;
                    return total + mainReg + plusReg;
                  }, 0)}
                </p>
              </div>
              {/* Total Vegetarian Meals card */}
              <div className="rounded-xl bg-green-50 p-4">
                <h3 className="font-semibold">
                  {getTranslation("couple_view.total_vegetarian_meals")}
                </h3>
                <p className="text-3xl font-bold">
                  {rsvps.reduce((total, rsvp) => {
                    const mainVeg = rsvp.menu === "vegetarian" ? 1 : 0;
                    const plusVeg = rsvp.plusOnes.filter(
                      (p) => p.menu === "vegetarian",
                    ).length;
                    return total + mainVeg + plusVeg;
                  }, 0)}
                </p>
              </div>
            </div>
            {/* END Stats for nerds */}

            {rsvps.length === 0 ? (
              <p>{getTranslation("couple_view.no_rsvps")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full bg-neutral-50 text-nowrap">
                  <thead>
                    <tr className="bg-neutral-50">
                      <th className="px-4 py-3 text-left font-semibold">
                        {getTranslation("general.first_name")}
                      </th>
                      <th className="px-4 py-3 text-left font-semibold">
                        {getTranslation("general.last_name")}
                      </th>
                      <th className="px-4 py-3 text-left font-semibold">
                        {getTranslation("general.email")}
                      </th>
                      <th className="px-4 py-3 text-left font-semibold">
                        {getTranslation("couple_view.attending_column")}
                      </th>
                      <th className="px-4 py-3 text-left font-semibold">
                        {getTranslation("guest_view.rsvp_menu_label")}
                      </th>
                      <th className="px-4 py-3 text-left font-semibold">
                        {getTranslation(
                          "guest_view.rsvp_dietary_restrictions_label",
                        )}
                      </th>
                      <th className="px-4 py-3 text-left font-semibold">
                        {getTranslation("couple_view.plus_one_column")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rsvps.map((rsvp, index) => (
                      <tr
                        key={rsvp.id}
                        className={
                          index % 2 === 0 ? "bg-white" : "bg-neutral-50"
                        }
                      >
                        {/* Name */}
                        <td className="border-b border-neutral-100 px-4 py-3">
                          {firstLetterUppercase(rsvp.firstName)}
                        </td>
                        {/* Last Name */}
                        <td className="border-b border-neutral-100 px-4 py-3">
                          {firstLetterUppercase(rsvp.lastName)}
                        </td>
                        {/* Email */}
                        <td className="border-b border-neutral-100 px-4 py-3">
                          {rsvp.email}
                        </td>
                        {/* Attendance */}
                        <td className="border-b border-neutral-100 px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-1 text-xs font-medium ${
                              rsvp.attendance
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {rsvp.attendance
                              ? `✓ ${getTranslation("general.yes")}`
                              : `✗ ${getTranslation("general.no")}`}
                          </span>
                        </td>
                        {/* Menu */}
                        <td className="border-b border-neutral-100 px-4 py-3">
                          {rsvp.menu && (
                            <span
                              className={`rounded-full px-2 py-1 text-xs font-medium ${
                                rsvp.menu === "vegetarian"
                                  ? "bg-green-100 text-green-800"
                                  : "bg-blue-100 text-blue-800"
                              }`}
                            >
                              {getMenuLabel(rsvp.menu)}
                            </span>
                          )}
                        </td>
                        <td className="border-b border-neutral-100 px-4 py-3">
                          {rsvp.menu && rsvp.dietaryRestrictions && (
                            <span className="font-regular text-[0.9rem]">
                              {firstLetterUppercase(rsvp.dietaryRestrictions)}
                            </span>
                          )}
                        </td>
                        {/* Plus Ones */}
                        <td className="border-b border-neutral-100 px-4 py-3">
                          {rsvp.plusOnes.length > 0 ? (
                            <div className="space-y-3">
                              {rsvp.plusOnes.map((plusOne, idx) => (
                                <div key={idx} className="text-sm">
                                  {/* Plus One Name and Last Name */}
                                  <span className="font-medium">
                                    {firstLetterUppercase(plusOne.firstName)}{" "}
                                    {firstLetterUppercase(plusOne.lastName)}
                                  </span>
                                  {/* Plus One Menu */}
                                  <span
                                    className={`ml-2 rounded-full px-2 py-1 text-xs ${
                                      plusOne.menu === "vegetarian"
                                        ? "bg-green-100 text-green-800"
                                        : "bg-blue-100 text-blue-800"
                                    }`}
                                  >
                                    {getMenuLabel(plusOne.menu)}
                                  </span>
                                  {/* Plus One Dietary Restrictions */}
                                  <span>
                                    {plusOne.dietaryRestrictions && (
                                      <span className="font-regular ml-2 text-[0.8rem]">
                                        (
                                        {firstLetterUppercase(
                                          plusOne.dietaryRestrictions,
                                        )}
                                        )
                                      </span>
                                    )}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-sm text-gray-400">
                              {getTranslation("guest_view.rsvp_selection_none")}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default CouplePage;
