// Two-letter US state codes plus DC, used for a vehicle's registration state.
export const US_STATE_CODES = Object.freeze(
  (
    'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO ' +
    'MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'
  ).split(' '),
);

// The model years the shop accepts, inclusive (PRD US-04).
export const MIN_MODEL_YEAR = 2000;
export const MAX_MODEL_YEAR = 2026;
