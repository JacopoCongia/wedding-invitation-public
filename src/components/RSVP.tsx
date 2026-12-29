import { useState } from "react";
import { motion } from "motion/react";
import { useLanguage } from "../hooks/useLanguage";
import { sendRsvp } from "../utils/rsvps";
import { isDemoMode } from "../utils/site";

import { type Invitation } from "../types/invitation";
import { type TranslationKey } from "../types/language";
import { type FormState } from "../types/rsvp-form";

interface RSVPProps {
  weddingId: string;
  inviteId: string;
  maxGuests: number; // the guest included
  // Called when sending shows that the invitation has changed meanwhile
  onInvitationChange: (invitation: Invitation) => void;
}

function RSVP({
  weddingId,
  inviteId,
  maxGuests,
  onInvitationChange,
}: RSVPProps) {
  const { getTranslation } = useLanguage();

  const [form, setForm] = useState<FormState>({
    firstName: "",
    lastName: "",
    email: "",
    attendance: null,
    menu: "",
    dietaryRestrictions: "",
    plusOnes: [],
  });
  // Errors only show after the first attempt to submit
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  // What went wrong while sending
  const [sendError, setSendError] = useState<TranslationKey | null>(null);

  // From 0 up to the seats left after the guest's own
  const plusOnesRadios = Array.from({ length: maxGuests }, (_, value) => ({
    id: `plusOnes-${value}`,
    value,
  }));

  // Handle changes for the main form fields
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    // Special handling for attendance to convert string to boolean
    if (name === "attendance") {
      const attendance = value === "true";
      setForm((prev) => ({
        ...prev,
        attendance,
        // These fields only apply to guests who are attending
        ...(!attendance && { menu: "", dietaryRestrictions: "", plusOnes: [] }),
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        [name]: value,
      }));
    }
  };

  // Handle changes for the plus ones
  const handlePlusOnesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newCount = parseInt(e.target.value, 10);
    setForm((prev) => {
      let plusOnes = [...prev.plusOnes];
      if (newCount > plusOnes.length) {
        // Add empty plus ones
        plusOnes = plusOnes.concat(
          Array.from({ length: newCount - plusOnes.length }, () => ({
            firstName: "",
            lastName: "",
            menu: "",
            dietaryRestrictions: "",
          })),
        );
      } else {
        // Remove extra plus ones
        plusOnes = plusOnes.slice(0, newCount);
      }
      return { ...prev, plusOnes };
    });
  };

  // Update one field of one plus one, leaving the others untouched
  const updatePlusOne = (
    idx: number,
    field: keyof FormState["plusOnes"][number],
    value: string,
  ) => {
    setForm((prev) => ({
      ...prev,
      plusOnes: prev.plusOnes.map((po, i) =>
        i === idx ? { ...po, [field]: value } : po,
      ),
    }));
  };

  // Validate the form fields
  const validateForm = (): Record<string, string> => {
    const newErrors: Record<string, string> = {};

    // Validate main guest info
    if (!form.firstName.trim()) {
      newErrors.firstName = getTranslation("guest_view.rsvp_validation_name");
    }
    if (!form.lastName.trim()) {
      newErrors.lastName = getTranslation(
        "guest_view.rsvp_validation_lastname",
      );
    }
    if (!form.email.trim()) {
      newErrors.email = getTranslation("guest_view.rsvp_validation_email");
    } else if (!/\S+@\S+\.\S+/.test(form.email)) {
      newErrors.email = getTranslation(
        "guest_view.rsvp_validation_email_invalid",
      );
    }
    if (form.attendance === null) {
      newErrors.attendance = getTranslation(
        "guest_view.rsvp_validation_attendance",
      );
    }

    // Validate conditional fields if attending
    if (form.attendance) {
      if (!form.menu)
        newErrors.menu = getTranslation("guest_view.rsvp_validation_menu");

      // Validate each plus one
      form.plusOnes.forEach((plusOne, index) => {
        if (!plusOne.firstName.trim()) {
          newErrors[`plusOneFirstName${index}`] = getTranslation(
            "guest_view.rsvp_validation_name",
          );
        }
        if (!plusOne.lastName.trim()) {
          newErrors[`plusOneLastName${index}`] = getTranslation(
            "guest_view.rsvp_validation_lastname",
          );
        }
        if (!plusOne.menu) {
          newErrors[`plusOneMenu${index}`] = getTranslation(
            "guest_view.rsvp_validation_menu",
          );
        }
      });
    }

    return newErrors;
  };

  // Recalculated on every render, so each error stays until its field is fixed
  const errors = hasTriedSubmit ? validateForm() : {};

  // Form submission handler
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setHasTriedSubmit(true);

    // If there are no errors, proceed with submission
    if (Object.keys(validateForm()).length === 0) {
      setIsSubmitting(true);
      setSendError(null);

      try {
        const result = await sendRsvp(form, weddingId, inviteId);
        if (result.status === "sent") {
          setIsSubmitted(true);
        } else {
          onInvitationChange(result);
          // Still open: keep what the guest typed, so they can try again
          if (result.status === "open") {
            const seatsLeft = result.maxGuests - 1;
            setSendError(
              form.plusOnes.length > seatsLeft
                ? "guest_view.rsvp_error_seats"
                : "guest_view.rsvp_error",
            );
            setForm((prev) => ({
              ...prev,
              plusOnes: prev.plusOnes.slice(0, seatsLeft),
            }));
          }
        }
      } catch (err) {
        console.error("Couldn't check whether the RSVP arrived:", err);
        setSendError("guest_view.rsvp_error_connection");
      }
      setIsSubmitting(false);
    }
  };

  // If the form is submitted, show a success message
  if (isSubmitted) {
    return (
      <div className="text-center text-[1.8rem] leading-12 whitespace-pre-line">
        <p role="status">{getTranslation("guest_view.rsvp_message_success")}</p>
      </div>
    );
  }

  // Render the RSVP form
  return (
    // Switched off while sending. It stays on the page, so that an error appears
    // where the guest is looking.
    <fieldset
      disabled={isSubmitting}
      className="flex w-[90%] min-w-0 items-center sm:w-[500px]"
    >
      <form
        onSubmit={handleSubmit}
        className="flex w-full flex-col text-center"
      >
        {/* First Name */}
        <label
          htmlFor="firstName"
          className={errors.firstName ? "text-red-500" : ""}
        >
          {errors.firstName
            ? errors.firstName
            : getTranslation("general.first_name")}
        </label>
        <input
          type="text"
          id="firstName"
          name="firstName"
          placeholder={getTranslation("guest_view.rsvp_name_placeholder")}
          className={`mt-1 mb-4 rounded bg-neutral-50 p-2 text-center text-neutral-700`}
          value={form.firstName}
          onChange={handleChange}
        />
        {/* END First Name */}
        {/* Last Name */}
        <label
          htmlFor="lastName"
          className={errors.lastName ? "text-red-500" : ""}
        >
          {errors.lastName
            ? errors.lastName
            : getTranslation("general.last_name")}
        </label>
        <input
          type="text"
          id="lastName"
          name="lastName"
          placeholder={getTranslation("guest_view.rsvp_lastname_placeholder")}
          className="mt-1 mb-4 rounded bg-neutral-50 p-2 text-center text-neutral-700"
          value={form.lastName}
          onChange={handleChange}
        />
        {/* END Last Name */}

        {/* Email */}
        <label htmlFor="email" className={errors.email ? "text-red-500" : ""}>
          {errors.email ? errors.email : getTranslation("general.email")}
        </label>
        <input
          type="email"
          id="email"
          name="email"
          placeholder={getTranslation("guest_view.rsvp_email_placeholder")}
          className="mt-1 mb-4 rounded bg-neutral-50 p-2 text-center text-neutral-700"
          value={form.email}
          onChange={handleChange}
        />
        {/* END Email */}
        {/* Attendance */}
        <label className={errors.attendance ? "text-red-500" : ""}>
          {errors.attendance
            ? errors.attendance
            : getTranslation("guest_view.rsvp_attending_label")}
        </label>
        <div
          className={`mt-1 mb-4 flex gap-3 text-center ${
            errors.attendance ? "rounded border-2 border-red-500 p-2" : ""
          }`}
        >
          <div className="flex flex-1 items-center">
            <label
              htmlFor="attendance-yes"
              className={`w-full cursor-pointer rounded py-2 font-[500] md:transition-colors ${
                form.attendance === true
                  ? "bg-teal-500 text-neutral-50"
                  : "bg-neutral-50 text-neutral-700"
              } hover:bg-teal-500 hover:text-neutral-50`}
            >
              {getTranslation("general.yes")}
            </label>
            <input
              type="radio"
              id="attendance-yes"
              name="attendance"
              value="true"
              checked={form.attendance === true}
              onChange={handleChange}
              className="hidden"
            />
          </div>
          <div className="flex flex-1 items-center">
            <label
              htmlFor="attendance-no"
              className={`w-full cursor-pointer rounded py-2 font-[500] md:transition-colors ${
                form.attendance === false
                  ? "bg-teal-500 text-neutral-50"
                  : "bg-neutral-50 text-neutral-700"
              } hover:bg-teal-500 hover:text-neutral-50`}
            >
              {getTranslation("general.no")}
            </label>
            <input
              type="radio"
              id="attendance-no"
              name="attendance"
              value="false"
              checked={form.attendance === false}
              onChange={handleChange}
              className="hidden"
            />
          </div>
        </div>
        {/* END Attendance */}
        {form.attendance && (
          <div>
            {/* Menu */}
            <label htmlFor="menu" className={errors.menu ? "text-red-500" : ""}>
              {errors.menu
                ? errors.menu
                : getTranslation("guest_view.rsvp_menu_label")}
            </label>
            <div
              className={`mt-1 mb-4 flex gap-3 text-center ${
                errors.menu ? "rounded border-2 border-red-500 p-2" : ""
              }`}
            >
              <div className="flex flex-1 items-center">
                <label
                  htmlFor="menu-regular"
                  className={`w-full cursor-pointer rounded py-2 font-[500] md:transition-colors ${
                    form.menu === "regular"
                      ? "bg-teal-500 text-neutral-50"
                      : "bg-neutral-50 text-neutral-700"
                  } hover:bg-teal-500 hover:text-neutral-50`}
                >
                  {getTranslation("guest_view.rsvp_regular_label")}
                </label>
                <input
                  type="radio"
                  id="menu-regular"
                  name="menu"
                  value="regular"
                  checked={form.menu === "regular"}
                  onChange={handleChange}
                  className="hidden"
                />
              </div>
              <div className="flex flex-1 items-center">
                <label
                  htmlFor="menu-vegetarian"
                  className={`w-full cursor-pointer rounded py-2 font-[500] md:transition-colors ${
                    form.menu === "vegetarian"
                      ? "bg-teal-500 text-neutral-50"
                      : "bg-neutral-50 text-neutral-700"
                  } hover:bg-teal-500 hover:text-neutral-50`}
                >
                  {getTranslation("guest_view.rsvp_vegetarian_label")}
                </label>
                <input
                  type="radio"
                  id="menu-vegetarian"
                  name="menu"
                  value="vegetarian"
                  checked={form.menu === "vegetarian"}
                  onChange={handleChange}
                  className="hidden"
                />
              </div>
              {/* END Menu */}
            </div>
            <div className="flex flex-col items-center">
              <label htmlFor="dietaryRestrictions">
                {getTranslation("guest_view.rsvp_dietary_restrictions_label")}
              </label>
              <input
                type="text"
                id="dietaryRestrictions"
                name="dietaryRestrictions"
                placeholder={getTranslation(
                  "guest_view.rsvp_dietary_restrictions_placeholder",
                )}
                className="mt-1 mb-4 w-full rounded bg-neutral-50 p-2 text-center text-neutral-700"
                value={form.dietaryRestrictions}
                onChange={handleChange}
              />
            </div>
            {/* Plus Ones */}
            {/* Render plus ones based on the number selected */}
            {maxGuests > 1 && (
              <>
                <label htmlFor="plusOnes" className="mt-2">
                  {getTranslation("guest_view.rsvp_plus_one_label")}
                </label>
                {/* Render the plus ones radio buttons (to add/remove plus ones) */}
                <div className="mt-1 mb-4 flex gap-2 text-center sm:gap-3">
                  {plusOnesRadios.map((radio) => (
                    <div key={radio.id} className="flex flex-1 items-center">
                      <label
                        htmlFor={radio.id}
                        className={`w-full cursor-pointer rounded py-2 font-[500] md:transition-colors ${
                          form.plusOnes.length === radio.value
                            ? "bg-teal-500 text-neutral-50"
                            : "bg-neutral-50 text-neutral-700"
                        } hover:bg-teal-500 hover:text-neutral-50`}
                      >
                        {radio.value}
                      </label>
                      <input
                        type="radio"
                        id={radio.id}
                        name="plusOnes"
                        value={radio.value}
                        checked={form.plusOnes.length === radio.value}
                        onChange={handlePlusOnesChange}
                        className="hidden"
                      />
                    </div>
                  ))}
                </div>
              </>
            )}
            {/* Render plus ones input fields */}
            {form.plusOnes.map((plusOne, idx) => (
              <div
                key={idx}
                className="mb-4 flex flex-col gap-2 border-b border-neutral-200 pb-4"
              >
                <h1>
                  {getTranslation("guest_view.rsvp_plus_one")} {idx + 1}
                </h1>
                {/* Plus one first name */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    name="firstName"
                    placeholder={
                      errors[`plusOneFirstName${idx}`]
                        ? errors[`plusOneFirstName${idx}`]
                        : getTranslation("general.first_name") + ` +${idx + 1}`
                    }
                    className={`w-full rounded bg-neutral-50 p-2 text-center text-neutral-700 ${
                      errors[`plusOneFirstName${idx}`] ? "text-red-500" : ""
                    }`}
                    value={plusOne.firstName}
                    onChange={(e) =>
                      updatePlusOne(idx, "firstName", e.target.value)
                    }
                  />
                  {/* Plus one last name */}
                  <input
                    type="text"
                    name="lastName"
                    placeholder={
                      errors[`plusOneLastName${idx}`]
                        ? errors[`plusOneLastName${idx}`]
                        : getTranslation("general.last_name") + ` +${idx + 1}`
                    }
                    className={`w-full rounded bg-neutral-50 p-2 text-center text-neutral-700 ${
                      errors[`plusOneLastName${idx}`] ? "text-red-500" : ""
                    }`}
                    value={plusOne.lastName}
                    onChange={(e) =>
                      updatePlusOne(idx, "lastName", e.target.value)
                    }
                  />
                </div>
                {/* Radio Button for the plus ones menu choice */}
                {errors[`plusOneMenu${idx}`] && (
                  <p className="mb-[-10px] text-red-500">
                    {errors[`plusOneMenu${idx}`]}
                  </p>
                )}
                <div
                  className={`mt-1 mb-4 flex gap-3 text-center ${
                    errors[`plusOneMenu${idx}`]
                      ? "rounded border-2 border-red-500 p-2"
                      : ""
                  }`}
                >
                  <div className="flex flex-1 items-center">
                    {/* Menu Regular Plus Ones */}
                    <label
                      htmlFor={`menu-regular-${idx}`}
                      className={`w-full cursor-pointer rounded py-2 font-[500] md:transition-colors ${
                        plusOne.menu === "regular"
                          ? "bg-teal-500 text-neutral-50"
                          : "bg-neutral-50 text-neutral-700"
                      } hover:bg-teal-500 hover:text-neutral-50`}
                    >
                      {getTranslation("guest_view.rsvp_regular_label")}
                    </label>
                    <input
                      type="radio"
                      id={`menu-regular-${idx}`}
                      name={`menu-${idx}`}
                      value="regular"
                      checked={plusOne.menu === "regular"}
                      onChange={(e) =>
                        updatePlusOne(idx, "menu", e.target.value)
                      }
                      className="hidden"
                    />
                  </div>
                  <div className="flex flex-1 items-center">
                    {/* Menu Vegetarian Plus Ones */}
                    <label
                      htmlFor={`menu-vegetarian-${idx}`}
                      className={`w-full cursor-pointer rounded py-2 font-[500] md:transition-colors ${
                        plusOne.menu === "vegetarian"
                          ? "bg-teal-500 text-neutral-50"
                          : "bg-neutral-50 text-neutral-700"
                      } hover:bg-teal-500 hover:text-neutral-50`}
                    >
                      {getTranslation("guest_view.rsvp_vegetarian_label")}
                    </label>
                    <input
                      type="radio"
                      id={`menu-vegetarian-${idx}`}
                      name={`menu-${idx}`}
                      value="vegetarian"
                      checked={plusOne.menu === "vegetarian"}
                      onChange={(e) =>
                        updatePlusOne(idx, "menu", e.target.value)
                      }
                      className="hidden"
                    />
                  </div>
                </div>
                {/* Dietary Restrictions PlusOnes */}
                <input
                  type="text"
                  id={`menu-dietary-restrictions-${idx}`}
                  name={`menu-dietary-restrictions-${idx}`}
                  value={plusOne.dietaryRestrictions}
                  placeholder={getTranslation(
                    "guest_view.rsvp_dietary_restrictions_placeholder",
                  )}
                  className={`w-full rounded bg-neutral-50 p-2 text-center text-neutral-700`}
                  onChange={(e) =>
                    updatePlusOne(idx, "dietaryRestrictions", e.target.value)
                  }
                />
                {/* End of Dietary Restrictions PlusOnes */}
              </div>
            ))}
            {/* End of plus ones selection */}
          </div>
        )}

        <p className="mt-4 text-left text-sm">
          {isDemoMode()
            ? getTranslation("guest_view.privacy_note_demo")
            : getTranslation("guest_view.privacy_note")}
          {!isDemoMode() &&
            maxGuests > 1 &&
            ` ${getTranslation("guest_view.privacy_note_plus_ones")}`}
        </p>

        {sendError && (
          <p role="alert" className="mt-4 text-red-500">
            {getTranslation(sendError)}
          </p>
        )}

        {/* Submit Form Button */}
        <motion.button
          initial={{ backgroundColor: "#F3F4F6" }}
          whileHover={{ backgroundColor: "#00BBA7", color: "#FFFFFF" }}
          type="submit"
          className="mt-7 cursor-pointer rounded bg-neutral-50 p-2 text-neutral-700"
        >
          {isSubmitting
            ? getTranslation("general.loading")
            : getTranslation("guest_view.submit_rsvp")}
        </motion.button>
      </form>
    </fieldset>
  );
}

export default RSVP;
