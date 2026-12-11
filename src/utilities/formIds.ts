/**
 * Payload `forms` record number for each hand-built enquiry form.
 *
 * Every enquiry is saved through /api/form-submissions, and Payload only
 * accepts a submission that points at an existing form record. These
 * records are created on production by
 * scripts/page-content/form-records.mts (which must use the same numbers),
 * the same way the SS site keeps FORM_IDS in utils/trackingConstants.ts.
 *
 * Plain constants with no imports: read by both the browser and the server.
 */
export const FORM_IDS = {
  appointment: 1,
  consultation: 2,
} as const

/** Book An Appointment: every field it saves, in order. */
export const APPOINTMENT_FIELD_NAMES = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'city',
  'country',
  'occupation',
  'groupSize',
  'visitDate',
  'timeSlot',
  'hearAboutUs',
  'queriesComments',
] as const

/**
 * Book An Appointment: the one-hour visit slots in the "Preferred Time
 * Slot" list, within the Museum's hours (10:00 AM to 7:30 PM). The form
 * shows exactly these and the spam hook accepts no other answer.
 */
export const APPOINTMENT_TIME_SLOTS = [
  '10:00 AM to 11:00 AM',
  '11:00 AM to 12:00 PM',
  '12:00 PM to 1:00 PM',
  '1:00 PM to 2:00 PM',
  '2:00 PM to 3:00 PM',
  '3:00 PM to 4:00 PM',
  '4:00 PM to 5:00 PM',
  '5:00 PM to 6:00 PM',
  '6:00 PM to 7:00 PM',
] as const

/** Book An Appointment: how far ahead the "Preferred Date" may be, in days. */
export const APPOINTMENT_MAX_DAYS_AHEAD = 90

/**
 * A calendar date in India (the Museum's time zone) as YYYY-MM-DD, the
 * shape a date box sends: today plus `daysAhead` days.
 */
export const indiaDate = (daysAhead = 0, now: Date = new Date()): string => {
  // India is UTC+5:30 all year, so shifting the clock gives India's date.
  const shifted = new Date(now.getTime() + (5.5 * 60 + daysAhead * 24 * 60) * 60 * 1000)
  return shifted.toISOString().slice(0, 10)
}

/**
 * Is this "Preferred Date" a real calendar date from today (India) up to
 * APPOINTMENT_MAX_DAYS_AHEAD days ahead? The form offers tomorrow onwards;
 * today is still accepted so a form opened just before midnight is not
 * refused. One extra day at the far end covers the same case.
 */
export const isValidVisitDate = (value: string, now: Date = new Date()): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return false
  return value >= indiaDate(0, now) && value <= indiaDate(APPOINTMENT_MAX_DAYS_AHEAD + 1, now)
}

/** Is this "Preferred Time Slot" one of the listed slots? */
export const isValidTimeSlot = (value: string): boolean =>
  (APPOINTMENT_TIME_SLOTS as readonly string[]).includes(value)

/** Personal Consultation: the fields before and after the optional upload. */
export const CONSULTATION_FIELDS_BEFORE_IMAGE = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'city',
  'country',
  'creation',
  'recipient',
  'timeline',
  'designIdea',
] as const
export const CONSULTATION_UPLOAD_FIELDS = [
  'referenceImage',
  'referenceImageName',
  'referenceImageNote',
] as const
export const CONSULTATION_FIELDS_AFTER_IMAGE = [
  'budget',
  'contactChannel',
  'additionalNotes',
] as const

/**
 * Book An Appointment: the answers the server insists on. The form itself
 * makes every box compulsory, the date and the time slot included. The
 * server does not insist on those two, so a page opened before they were
 * added can still send its enquiry; when they are sent, the spam hook
 * checks them (isValidVisitDate, isValidTimeSlot).
 */
export const APPOINTMENT_REQUIRED_FIELDS = APPOINTMENT_FIELD_NAMES.filter(
  (name) => name !== 'visitDate' && name !== 'timeSlot',
)

/** Personal Consultation: the compulsory answers (the starred boxes). */
export const CONSULTATION_REQUIRED_FIELDS = [
  'firstName',
  'email',
  'phone',
  'city',
  'country',
  'creation',
  'recipient',
  'timeline',
] as const

/**
 * The answers each hand-built form cannot be sent without. The spam hook
 * in src/plugins/index.ts refuses an enquiry where one is missing or only
 * spaces; the form components show a red line under the box first.
 */
export const FORM_REQUIRED_FIELDS: Readonly<Record<number, readonly string[]>> = {
  [FORM_IDS.appointment]: APPOINTMENT_REQUIRED_FIELDS,
  [FORM_IDS.consultation]: CONSULTATION_REQUIRED_FIELDS,
}

/**
 * The longest answer each field may hold, in characters, after spaces at
 * either end are removed. The spam hook refuses anything longer; the form
 * boxes stop typing at the same number (maxLength). Answers to the drop-down
 * lists are short option values.
 */
export const FIELD_MAX_LENGTH: Readonly<Record<string, number>> = {
  firstName: 100,
  lastName: 100,
  city: 100,
  country: 100,
  occupation: 100,
  groupSize: 30,
  visitDate: 10,
  timeSlot: 30,
  email: 254,
  phone: 30,
  creation: 100,
  recipient: 100,
  timeline: 100,
  budget: 100,
  contactChannel: 100,
  hearAboutUs: 2000,
  queriesComments: 2000,
  designIdea: 2000,
  additionalNotes: 2000,
  referenceImage: 200,
  referenceImageName: 200,
  referenceImageNote: 200,
  // Spam-protection markers: the trap box, the signed time pass and
  // Google's reCAPTCHA token (about 500 to 2,000 characters).
  _hp: 200,
  _t: 200,
  _rc: 4000,
}

/** Any other field (a form built in the CMS). */
export const OTHER_FIELD_MAX_LENGTH = 2000

/** The limit for one field. Own keys only, so 'constructor' gets no special number. */
export const maxLengthOf = (field: string): number =>
  Object.prototype.hasOwnProperty.call(FIELD_MAX_LENGTH, field)
    ? FIELD_MAX_LENGTH[field]
    : OTHER_FIELD_MAX_LENGTH

/**
 * The only field names each hand-built form may save (besides the spam
 * markers _hp and _t, which the spam hook strips). The spam hook in
 * src/plugins/index.ts refuses any other name for these forms, so nothing
 * can appear under a made-up or look-alike label in the team email. The
 * form components build their field lists from these same constants.
 */
export const FORM_FIELD_NAMES: Readonly<Record<number, readonly string[]>> = {
  [FORM_IDS.appointment]: APPOINTMENT_FIELD_NAMES,
  [FORM_IDS.consultation]: [
    ...CONSULTATION_FIELDS_BEFORE_IMAGE,
    ...CONSULTATION_UPLOAD_FIELDS,
    ...CONSULTATION_FIELDS_AFTER_IMAGE,
  ],
}
