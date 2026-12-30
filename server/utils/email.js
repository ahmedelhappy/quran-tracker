// What counts as an email address, and the one form it is stored and looked up in.

// RFC 5321 caps a forward path at 254 characters; nothing longer is a real address.
const EMAIL_MAX_LENGTH = 254;

// Deliberately loose (something@label.label) and, above all, LINEAR. The pattern this
// replaced nested an optional separator inside a repeated group, so a string that did
// not match, like "aaaa…a!", had exponentially many ways to split: 33 characters froze
// the single-process API for ~4.5 s and every 2 more quadrupled it. Here a domain label
// cannot contain a dot, so every character has exactly one place it can match and a
// failure is found in one pass. It also accepts what the old one wrongly refused: "+tags"
// and TLDs longer than three letters (.info).
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

// Emails are stored trimmed and lower-cased (the setters in models/User.js), so every
// lookup, and every limit keyed on an address, must compare the same form. What is not a
// string never gets that far (the routes' type checks refuse it), but an absent field
// arrives as undefined.
const normalizeEmail = (raw) => (typeof raw === 'string' ? raw.trim().toLowerCase() : '');

module.exports = { EMAIL_MAX_LENGTH, EMAIL_PATTERN, normalizeEmail };
