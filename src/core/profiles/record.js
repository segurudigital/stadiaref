// record: a record address, <tenant>-<type>-<number>, such as m4c-job-1042.
// A record address is not a data-ref. This profile only adds checks; it
// places nothing in a tier. The display form (M4C·JOB-1042) belongs to SDS.
//
// The number is a server sequence (one or more digits) or the HUB tracking
// form: a date YYMMDD (years 2000–2099), a hyphen, and five Crockford Base32
// symbols. Crockford is case-blind; the canonical form is lower case, so the
// symbols are 0-9 and a-z without i, l, o or u.
// 3.6.0 (STADIA-22) matches SDS's record-profile.json and its test vectors:
// the tenant is one segment of 2 to 12 letters and digits with at least one
// letter, and a sequence number has at most 12 digits.
// Uniqueness within a tenant and type is a property of the records, not of
// one address, so validate() does not check it.
export const RECORD_TYPES = ['job', 'enq', 'quo', 'prp', 'ord', 'dlv', 'fb', 'apv', 'rq', 'set', 'inv', 'ap'];
export const RESERVED_PREFIXES = ['hub', 'vulcan', 'sync', 'print'];

var TENANT = /^(?=[a-z0-9]*[a-z])[a-z0-9]{2,12}$/;
var SEQUENCE = /^[0-9]{1,12}$/;
var CROCKFORD5 = /^[0-9abcdefghjkmnpqrstvwxyz]{5}$/;

function listed(list, key) {
  return list.indexOf(key) !== -1;
}

function daysInMonth(year, month) {
  var leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

// A real calendar date. The year is 20YY.
function isYymmdd(value) {
  if (!/^[0-9]{6}$/.test(value)) return false;
  var year = 2000 + parseInt(value.slice(0, 2), 10);
  var month = parseInt(value.slice(2, 4), 10);
  var day = parseInt(value.slice(4, 6), 10);
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}

// { tenant, type, number } or { problem }.
function splitRecord(address) {
  var segs = address.split('-');
  var len = segs.length;
  if (len < 3) return { problem: 'not a record address (<tenant>-<type>-<number>)' };
  var number;
  var typeAt;
  var date = segs[len - 2];
  var tail = segs[len - 1];
  // A six-digit segment and five Crockford symbols is the tracking form,
  // whether or not the date is a real day.
  if (len >= 4 && /^[0-9]{6}$/.test(date) && CROCKFORD5.test(tail)) {
    if (!isYymmdd(date)) return { problem: 'malformed record number' };
    number = date + '-' + tail;
    typeAt = len - 3;
  } else if (/^[0-9]+$/.test(tail)) {
    if (!SEQUENCE.test(tail)) return { problem: 'malformed record number' };
    number = tail;
    typeAt = len - 2;
  } else {
    return { problem: 'malformed record number' };
  }
  if (typeAt < 1) return { problem: 'not a record address (<tenant>-<type>-<number>)' };
  var type = segs[typeAt];
  if (!listed(RECORD_TYPES, type)) return { problem: 'unknown record type' };
  // Reserved prefixes never start a record address, so they are never a tenant.
  if (listed(RESERVED_PREFIXES, segs[0])) return { problem: 'reserved prefix' };
  if (typeAt !== 1 || !TENANT.test(segs[0])) return { problem: 'malformed tenant (2 to 12 letters and digits, at least one letter)' };
  return { tenant: segs[0], type: type, number: number };
}

export const record = {
  name: 'record',
  classify: function () {
    return null;
  },
  validate: function (address) {
    var parts = splitRecord(address);
    return parts.problem ? [parts.problem] : [];
  },
  parse: function (address) {
    var parts = splitRecord(address);
    if (parts.problem) return null;
    return { tenant: parts.tenant, type: parts.type, number: parts.number };
  }
};
