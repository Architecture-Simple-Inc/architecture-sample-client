/* eslint-disable @typescript-eslint/no-unused-vars */
import React, { useMemo, useState } from "react";
import ThumbprintButton from "../ThumbprintButton";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils"; // Assuming you have a cn utility from shadcn for class merging
import FieldError from "../FieldError";
import {
  CountrySelect,
  StateSelect,
  CitySelect,
} from "@/components/Common/LocationSelects";
import {
  validateAppointment,
  hasErrors,
  type ValidationErrors,
} from "@/utils/newProjectValidation";
import { toast } from "sonner";
import {
  useGetConsultationAvailabilityQuery,
  useGetOfficeHoursQuery,
} from "@/redux/api/adminDashboard/siteSettingsApi";

import {
  formatSlotLabel,
  isOpenDay,
  isWithinOfficeHours,
  parseTimeToMinutes,
  startOfDay,
  zonedMinutes,
  // WEEKDAY_LABELS,
  type OfficeHoursSetting,
} from "@/utils/scheduleSlots";

/** An appointment is an hour, where the studio keeps an hour to give. */
const SLOT_STEP_MINUTES = 60;

/** Finest grid the window is read on, so a :30 or :45 zone still lands on it. */
const PROBE_STEP_MINUTES = 5;

/**
 * How long a consultation runs on a day the studio opens: an hour, or the whole
 * window when the studio keeps one shorter than that.
 *
 * A fixed hour was the bug. Office hours of 23:00–23:30 leave no hour to put
 * anywhere, so every day produced an empty slot list, every date in the
 * calendar was disabled, and a client who had already picked a day could not
 * pick another — the whole month was greyed out with nothing saying why.
 */
const slotLengthFor = (officeHours?: OfficeHoursSetting | null): number => {
  const open = parseTimeToMinutes(officeHours?.start);
  const close = parseTimeToMinutes(officeHours?.end);
  if (open === null || close === null || close <= open) return SLOT_STEP_MINUTES;
  return Math.min(SLOT_STEP_MINUTES, close - open);
};

/**
 * The slots offered for `day`, labelled in the viewer's local time but limited
 * to the studio's opening window.
 *
 * Candidate starts are tested by converting their instant into studio time,
 * rather than reading the window as if it were local. That is what makes a
 * 1pm–8pm California window appear to a Dhaka client as 2am–9am local — the
 * same real hours, written in their clock — instead of showing 1pm–8pm Dhaka
 * and having the server reject every one of them.
 *
 * The candidates are anchored on the *window's* opening minute rather than on
 * the viewer's midnight, so a slot always lands on the edge of the window from
 * any zone. Stepping by the slot length from local midnight only lines up with
 * the window when the offset between the two clocks happens to be a multiple of
 * it, which is luck rather than design — and never true from a zone offset by
 * three quarters of an hour.
 */
const buildSlots = (
  day: Date | undefined,
  officeHours?: OfficeHoursSetting | null,
  busy: { start: Date; end: Date; blocking?: boolean }[] = [],
): string[] => {
  if (!day) return [];

  const dayStart = startOfDay(day);
  const step = slotLengthFor(officeHours);
  const open = parseTimeToMinutes(officeHours?.start);
  const close = parseTimeToMinutes(officeHours?.end);
  const hasWindow = open !== null && close !== null && close > open;

  // The offset between the two clocks, read once for the day rather than for
  // every candidate: an Intl conversion per five-minute step would be thousands
  // of them on each render of the calendar.
  const noon = new Date(dayStart.getTime() + 12 * 60 * 60 * 1000);
  const studioShift = (((zonedMinutes(noon) - 12 * 60) % 1440) + 1440) % 1440;

  const slots: string[] = [];

  for (let minutes = 0; minutes < 24 * 60; minutes += PROBE_STEP_MINUTES) {
    // Cheap arithmetic first — it rejects all but a handful of candidates
    // without touching the calendar machinery.
    if (hasWindow) {
      const studio = (minutes + studioShift) % 1440;
      if (studio < open || studio + step > close) continue;
      if ((studio - open) % step !== 0) continue;
    } else if (minutes % step !== 0) {
      continue;
    }

    const start = new Date(dayStart.getTime() + minutes * 60 * 1000);
    const end = new Date(start.getTime() + step * 60 * 1000);

    // The exact check on what survived. The arithmetic above assumes one offset
    // for the whole day, which a daylight-saving change breaks, and it says
    // nothing about which weekday the studio is on.
    if (!isWithinOfficeHours(start, step, officeHours)) continue;

    // Time blocked off in the Master Schedule, or taken by a confirmed meeting.
    // A tentative hold — a meeting nobody has answered yet — does not reserve
    // anything, which is how the rest of the app reads the same feed.
    if (busy.some((b) => b.blocking !== false && b.start < end && b.end > start))
      continue;

    slots.push(formatSlotLabel(minutes));
  }

  return slots;
};

/** How far ahead the wizard's calendar looks when fetching blocked time. */
const AVAILABILITY_WINDOW_DAYS = 120;

export default function ScheduleAppointmentSection({
  formData,
  updateFormData,
  goToNextSection,
  goToPreviousSection,
}: any) {
  // Date and time are derived straight from the parent's form data — the single
  // source of truth — so picking a time can never wipe the calendar's selection.
  const selectedDate = useMemo(
    () =>
      formData.appointmentDate ? new Date(formData.appointmentDate) : undefined,
    [formData.appointmentDate],
  );
  const selectedTime: string | null = formData.appointmentTime || null;
  const isInPerson = formData.appointmentType === "in-person";

  // 🆕 Owner unavailable dates (greyed out)
  const [unavailableDates] = useState<Date[]>(formData.unavailableDates || []);

  const [errors, setErrors] = useState<ValidationErrors>({});

  // Clear a field's error as soon as it's answered.
  const clearError = (name: string) =>
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });

  const handleDateSelect = (date: Date | undefined) => {
    if (!date) return;

    // If date is unavailable (greyed out), block selection
    const isUnavailable = unavailableDates.some(
      (d) => d.toDateString() === date.toDateString(),
    );
    if (isUnavailable) return;

    clearError("appointmentDate");
    updateFormData({
      appointmentDate: date.toISOString(),
      appointmentTime: null,
    });
  };

  const handleTimeSelect = (time: string) => {
    clearError("appointmentTime");
    updateFormData({ appointmentTime: time });
  };

  // The bookable window comes from the master schedule (Profile Settings →
  // Master Schedule), so the slots offered here can't contradict the hours the
  // studio actually keeps. The endpoint is public because this wizard is open
  // to visitors without an account.
  const { data: officeHoursResponse, isLoading: isLoadingOfficeHours } =
    useGetOfficeHoursQuery();
  const officeHours = officeHoursResponse?.data;

  // Time the studio has blocked off, or already committed. This wizard runs
  // before sign-up and before a manager is assigned, so it reads the public
  // consultation calendar rather than the authenticated availability endpoint
  // — without it, a day blocked in the Master Schedule still offered slots.
  const availabilityWindow = useMemo(() => {
    const from = startOfDay(new Date());
    const to = new Date(from);
    to.setDate(to.getDate() + AVAILABILITY_WINDOW_DAYS);
    return { from: from.toISOString(), to: to.toISOString() };
  }, []);

  const { data: busyResponse } =
    useGetConsultationAvailabilityQuery(availabilityWindow);

  const busyRanges = useMemo(
    () =>
      (busyResponse?.data ?? []).map((r) => ({
        start: new Date(r.start),
        end: new Date(r.end),
      })),
    [busyResponse],
  );

  // Recomputed per selected day: which local hours fall inside the studio's
  // window shifts with the date, since California and the viewer can cross
  // daylight-saving boundaries on different days.
  const availableTimes = useMemo(
    () => buildSlots(selectedDate, officeHours, busyRanges),
    [selectedDate, officeHours, busyRanges],
  );

  /**
   * A day the calendar must not accept: the office is closed that weekday, or
   * every slot on it is taken/blocked. Checked with the same `buildSlots` the
   * time list uses, so a greyed day and an empty time list can never disagree.
   */
  const isDayUnavailable = useMemo(
    () => (date: Date) => {
      if (!isOpenDay(date, officeHours)) return true;
      return buildSlots(date, officeHours, busyRanges).length === 0;
    },
    [officeHours, busyRanges],
  );

  /**
   * The first day in the booking window that can actually be taken.
   *
   * A calendar with every date disabled is indistinguishable from a broken one,
   * and a selection sitting on a closed day has no way out by clicking — every
   * other date is disabled too, so there is nothing to click. Knowing where the
   * next open day is turns both of those into something the page can say and
   * something the client can act on.
   */
  const firstOpenDate = useMemo(() => {
    const today = startOfDay(new Date());
    for (let i = 0; i < AVAILABILITY_WINDOW_DAYS; i++) {
      const day = new Date(today);
      day.setDate(day.getDate() + i);
      if (!isDayUnavailable(day)) return day;
    }
    return null;
  }, [isDayUnavailable]);

  /** The client is parked on a day that cannot be booked. */
  const selectedDayClosed = !!selectedDate && isDayUnavailable(selectedDate);

  // "Saturday and Sunday" — said up front, so someone booking in a week that is
  // entirely greyed out understands why rather than assuming the form is broken.
  // const openDaysLabel = useMemo(() => {
  //   const days = officeHours?.days;
  //   if (!days || days.length === 0 || days.length === 7) return "";
  //   const names = WEEKDAY_LABELS.filter((d) => days.includes(d.value)).map(
  //     (d) => d.label,
  //   );
  //   if (names.length === 1) return names[0];
  //   return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  // }, [officeHours]);

  const getAvailableTimes = (_date: Date | undefined) => availableTimes;

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    updateFormData({ [e.target.name]: e.target.value });
  };

  /** Every address control writes straight through to the parent's form data. */
  const handleMeetingField = (name: string, value: string) => {
    clearError(name);
    updateFormData({ [name]: value });
  };

  const handleMeetingCountryChange = (value: string) => {
    // A new country invalidates whichever state/city was picked under the old
    // one, the same way the client and project address blocks behave.
    clearError("meetingCountry");
    updateFormData({
      meetingCountry: value,
      meetingState: "",
      meetingCity: "",
    });
  };

  const EMPTY_MEETING_ADDRESS = {
    meetingStreetAddress: "",
    meetingAptSuiteUnit: "",
    meetingCity: "",
    meetingState: "",
    meetingZipCode: "",
  };

  const handleAppointmentTypeChange = (value: string) => {
    setErrors({});

    // The two types ask for different things, so switching clears whatever the
    // other one had collected — no stale address on a video call, and no slot
    // held against an in-person visit the studio still has to arrange.
    if (value === "in-person") {
      updateFormData({
        appointmentType: value,
        appointmentDate: null,
        appointmentTime: "",
      });
      return;
    }

    updateFormData({ appointmentType: value, ...EMPTY_MEETING_ADDRESS });
  };

  const handleNext = () => {
    // formData is the source of truth here — every field on this step writes
    // straight through to the parent rather than into a local draft.
    const validationErrors = validateAppointment(formData);
    setErrors(validationErrors);

    if (hasErrors(validationErrors)) {
      toast.error(
        "Please complete your appointment details before continuing.",
      );
      return;
    }

    goToNextSection();
  };

  return (
    <div>
      <div className="space-y-6">
        {/* Appointment type leads the step: it decides whether the rest of it
            asks for a calendar slot or an address, so asking anything else
            first would mean showing fields that may not apply. */}
        <div>
          <Label htmlFor="appointmentType" className="text-md font-semibold">
            Appointment Type{" "}
            <span className="text-red-500 font-semibold">*</span>
          </Label>
          <Select
            name="appointmentType"
            value={formData.appointmentType}
            onValueChange={handleAppointmentTypeChange}
          >
            <SelectTrigger id="appointmentType" className="mt-2 w-full">
              <SelectValue placeholder="Select appointment type" />
            </SelectTrigger>
            <SelectContent className="bg-white border border-gray-300">
              <SelectItem
                value="video-call"
                className="cursor-pointer hover:bg-gray-800 hover:text-white"
              >
                Video Call
              </SelectItem>
              <SelectItem
                value="in-person"
                className="cursor-pointer hover:bg-gray-800 hover:text-white"
              >
                In-person Meeting
              </SelectItem>
            </SelectContent>
          </Select>
          <FieldError message={errors.appointmentType} />
        </div>

        {/* In-person visits are arranged by the studio once it knows where it
            is going, so they pick an address instead of a slot. */}
        {isInPerson ? (
          <div className="space-y-4">
            <h2 className="text-md font-semibold">Meeting Address</h2>

            {/* Street | Apt | City | Zip */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-4">
                <Label htmlFor="meetingStreetAddress" className="text-xs">
                  Street Address{" "}
                  <span className="text-red-500 font-semibold">*</span>
                </Label>
                <Input
                  id="meetingStreetAddress"
                  name="meetingStreetAddress"
                  value={formData.meetingStreetAddress || ""}
                  onChange={(e) =>
                    handleMeetingField("meetingStreetAddress", e.target.value)
                  }
                  className="mt-1"
                  placeholder="Street address where we should meet"
                />
                <FieldError message={errors.meetingStreetAddress} />
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="meetingAptSuiteUnit" className="text-xs">
                  Apt / Suite / Unit
                </Label>
                <Input
                  id="meetingAptSuiteUnit"
                  name="meetingAptSuiteUnit"
                  value={formData.meetingAptSuiteUnit || ""}
                  onChange={(e) =>
                    handleMeetingField("meetingAptSuiteUnit", e.target.value)
                  }
                  className="mt-1"
                  placeholder="Optional"
                />
              </div>

              <div className="md:col-span-4">
                <Label htmlFor="meetingCity" className="text-xs">
                  City <span className="text-red-500 font-semibold">*</span>
                </Label>
                <div className="mt-1">
                  <CitySelect
                    id="meetingCity"
                    value={formData.meetingCity || ""}
                    onChange={(value) =>
                      handleMeetingField("meetingCity", value)
                    }
                  />
                </div>
                <FieldError message={errors.meetingCity} />
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="meetingZipCode" className="text-xs">
                  Zip Code / Postal code{" "}
                  <span className="text-red-500 font-semibold">*</span>
                </Label>
                <Input
                  id="meetingZipCode"
                  name="meetingZipCode"
                  value={formData.meetingZipCode || ""}
                  onChange={(e) =>
                    handleMeetingField("meetingZipCode", e.target.value)
                  }
                  className="mt-1"
                />
                <FieldError message={errors.meetingZipCode} />
              </div>
            </div>

            {/* State | Country */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6">
                <Label htmlFor="meetingState" className="text-xs">
                  State / Province{" "}
                  <span className="text-red-500 font-semibold">*</span>
                </Label>
                <div className="mt-1">
                  <StateSelect
                    id="meetingState"
                    country={formData.meetingCountry}
                    value={formData.meetingState || ""}
                    onChange={(value) =>
                      handleMeetingField("meetingState", value)
                    }
                  />
                </div>
                <FieldError message={errors.meetingState} />
              </div>

              <div className="md:col-span-6">
                <Label htmlFor="meetingCountry" className="text-xs">
                  Country <span className="text-red-500 font-semibold">*</span>
                </Label>
                <div className="mt-1">
                  <CountrySelect
                    id="meetingCountry"
                    value={formData.meetingCountry || ""}
                    onChange={handleMeetingCountryChange}
                  />
                </div>
                <FieldError message={errors.meetingCountry} />
              </div>
            </div>

            <p className="text-xs text-gray-500">
              We'll confirm a day and time with you by email once we've reviewed
              your project.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <Label
                htmlFor="appointmentDate"
                className="text-md font-semibold"
              >
                Select Date
              </Label>
              {/* Three things close a day, and all three are applied here so the
                calendar can never offer a date whose time list is empty:
                a weekday the office doesn't open, time blocked off in the
                Master Schedule, and dates already ruled out upstream. */}
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={handleDateSelect}
                disabled={[...unavailableDates, isDayUnavailable]}
                className="mt-2 border-0 rounded-none"
                modifiers={{
                  unavailable: [...unavailableDates, isDayUnavailable],
                }}
                modifiersClassNames={{
                  unavailable: "text-gray-400 opacity-50 line-through",
                }}
                showOutsideDays={false} // Hide previous/next month dates
              />
              <div className="text-xs text-gray-500 mt-2">
                Greyed out dates are closed or fully booked.
                {/* {openDaysLabel
                  ? `Greyed out dates are closed or fully booked.`
                  : "Greyed out dates indicate unavailability."} */}
              </div>

              {/* Two dead ends the calendar cannot describe on its own, because
                  in both of them every date the client could click is
                  disabled. */}
              {!isLoadingOfficeHours && !firstOpenDate ? (
                <p className="mt-2 rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                  The studio has no consultation times open in the next{" "}
                  {AVAILABILITY_WINDOW_DAYS} days. Choose{" "}
                  <span className="font-semibold">In-person Meeting</span> above
                  and we'll arrange a time with you by email.
                </p>
              ) : selectedDayClosed && firstOpenDate ? (
                <p className="mt-2 rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
                  That day is closed or fully booked.{" "}
                  <button
                    type="button"
                    onClick={() => handleDateSelect(firstOpenDate)}
                    className="font-semibold underline underline-offset-2 cursor-pointer"
                  >
                    Go to{" "}
                    {firstOpenDate.toLocaleDateString(undefined, {
                      weekday: "long",
                      month: "short",
                      day: "numeric",
                    })}
                  </button>
                  , the next day we're open.
                </p>
              ) : null}

              <FieldError message={errors.appointmentDate} />
            </div>

            <div>
              <Label
                htmlFor="appointmentTime"
                className="text-md font-semibold"
              >
                Select Time
              </Label>
              {!selectedDate ? (
                <p className="text-sm text-muted-foreground mt-2">
                  Available times will appear here once you select a date.
                </p>
              ) : isLoadingOfficeHours ? (
                <p className="text-sm text-muted-foreground mt-2">
                  Loading available times…
                </p>
              ) : getAvailableTimes(selectedDate).length === 0 ? (
                // The window can legitimately be too narrow for a whole hour, and
                // an empty grid would read as a broken form.
                <p className="text-sm text-muted-foreground mt-2">
                  No appointment times are open at the moment. Please contact us
                  to arrange a consultation.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
                  {getAvailableTimes(selectedDate).map((time) => (
                    <button
                      key={time}
                      type="button"
                      onClick={() => handleTimeSelect(time)}
                      className={cn(
                        "relative rounded-lg border-2 px-4 py-3 text-sm font-medium transition-all duration-200 cursor-pointer",
                        selectedTime === time
                          ? "border-gray-900 bg-gray-900 text-white shadow-lg"
                          : "border-gray-300 bg-white text-gray-700 hover:border-gray-500 hover:bg-gray-50 hover:shadow-sm",
                      )}
                    >
                      {time}
                    </button>
                  ))}
                </div>
              )}
              <FieldError message={errors.appointmentTime} />
            </div>

            {selectedDate && selectedTime && (
              <div>
                <h2 className="text-base font-medium mb-6">
                  Selected Appointment
                </h2>
                <p className="text-sm">
                  Date: {selectedDate.toDateString()} at {selectedTime}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <Label htmlFor="appointmentNotes" className="text-xs">
              Additional Notes for the Appointment
            </Label>
            <Textarea
              id="appointmentNotes"
              name="appointmentNotes"
              value={formData.appointmentNotes}
              onChange={handleInputChange}
              className="mt-1"
              rows={4}
              placeholder="Any specific topics you'd like to discuss or questions you have for the architect?"
            />
          </div>
        </div>
        <div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              // save current form data
              goToPreviousSection();
            }}
            className="cursor-pointer border-2 border-black hover:bg-gray-600 hover:border-gray-600 hover:text-white"
          >
            Previous
          </Button>
        </div>
        <div className="flex justify-center mt-8">
          <ThumbprintButton onClick={handleNext} text="Review & Confirm" />
        </div>
      </div>
    </div>
  );
}
